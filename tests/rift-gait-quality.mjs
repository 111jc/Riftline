/**
 * Riftline locomotion acceptance probe. Pure Node / Three.js geometry;
 * no WebGL, pointer control, file writes or production source mutation.
 *
 * node tests/rift-gait-quality.mjs --ref=ea3580a0281c6a621db6c22a202757760cb8eebc --report-only
 * node tests/rift-gait-quality.mjs
 * Add --full for all six operators, three NPC variants and quality 0/5;
 * --hz=60 for a focused rerun. --json emits full structured results.
 * Exit 1 for unmet gate; --report-only keeps baseline runs non-blocking
 * without changing the failure classification or thresholds.
 */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {Scene,Vector3,PerspectiveCamera} from 'three';

const args=process.argv.slice(2);
const opt=(name)=>args.find(x=>x.startsWith(name+'='))?.slice(name.length+1);
const flag=name=>args.includes(name);
const rootDir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const git=(...cmd)=>execFileSync('git',cmd,{cwd:rootDir,maxBuffer:128*1024*1024});
const ref=opt('--ref');
const commit=ref ? git('rev-parse','--verify',ref+'^{commit}').toString().trim() : null;
const gitSource=new Map();
function projectSource(file){
 const rel=path.relative(rootDir,file).split(path.sep).join('/');
 return rel.startsWith('src/') ? rel : null;
}
if(commit){
 registerHooks({
  load(url,context,nextLoad){
   if(url.startsWith('file:')){
    const rel=projectSource(fileURLToPath(url));
    if(rel){
     if(!gitSource.has(rel))gitSource.set(rel,git('show',commit+':'+rel));
     return {format:'module',source:gitSource.get(rel),shortCircuit:true};
    }
   }
   return nextLoad(url,context);
  }
 });
}
const [{Gait},{createEnemy},{createOperator},{setOperatorQuality}]=await Promise.all([
 import('../src/op-gait.js'),
 import('../src/op-enemy.js'),
 import('../src/op-actor.js'),
 import('../src/op-quality.js')
]);
assert.ok(typeof Gait.prototype.target==='function'&&typeof Gait.prototype.sample==='function',
 'Gait diagnostic adapter needs a review if the implementation changes');

// No changes to pose values or return values: the wrappers read the planned
// contact phase and the original lock decision before geometry is measured.
const diagnostics=new WeakMap();
const sample=Gait.prototype.sample,target=Gait.prototype.target;
Gait.prototype.sample=function(...a){
 const stepping=sample.apply(this,a);
 diagnostics.set(this.root,{stepping,feet:[]});
 return stepping;
};
const wrap01=x=>((x%1)+1)%1;
Gait.prototype.target=function(side,foot,idleX,idleF,amplitude,drag){
 const val=target.call(this,side,foot,idleX,idleF,amplitude,drag);
 const u=wrap01(this.phase+(side<0?.5:0));
 const w=amplitude*this.weight;
 const rel=u/this.duty;
 const grounded=rel>=0&&rel<1;
 // Central 10–90% of authored contact phase: excludes foot roll at
 // landing and toe-off by phase, never by measured displacement or y.
 // Loss/reacquisition of the lock DOES NOT exclude a stable frame or split
 // a continuous stable segment. The weight limit merely distinguishes
 // gait's explicitly unloaded start/stop blend from full bearing.
 const stable=grounded&&rel>=.1&&rel<=.9&&w>.8&&!this.preview;
 const meta=diagnostics.get(this.root);
 if(meta)meta.feet[side<0?0:1]={u,duty:this.duty,w,grounded,stable,
   locked:!!foot.locked,anchorX:foot.x,anchorZ:foot.z,toe:foot.toe,lift:foot.lift};
 return val;
};

const GATE=Object.freeze({
 penetrationP95:.005,penetrationMax:.015,hoverMax:.012,
 stableSlipP95:.10,stableSegmentTravelMax:.03,
 minimumPairs:5,minimumSegments:2,
});
const fpsList=opt('--hz') ? opt('--hz').split(',').map(Number) : [20,30,60,120,165];
assert.ok(fpsList.every(x=>Number.isInteger(x)&&x>=20&&x<=240),'invalid --hz');
const full=flag('--full'),qualities=full?[0,5]:[1];
const models=full ?
 [...Array.from({length:3},(_,i)=>({id:'npc'+i,make:s=>createEnemy(s,i,0)})),
  ...Array.from({length:6},(_,i)=>({id:'operator'+i,make:s=>createOperator(s,{actor:i,suit:i,head:2})}))]
 : [{id:'npc0',make:s=>createEnemy(s,0,0)},
    {id:'operator3',make:s=>createOperator(s,{actor:3,suit:2,head:2})}];

const sm=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const blend=(a,b,u)=>a+(b-a)*sm(u);
const TAU=Math.PI*2;
const steady=(vx,vz)=>()=>[vx,vz,0];
const scenarios=[
 {id:'stand',duration:5,kind:'stand',motion:steady(0,0)},
 {id:'walk',duration:8,kind:'walk',motion:steady(0,-.85)},
 {id:'run',duration:8,kind:'walk',motion:steady(0,-3.8)},
 {id:'strafe',duration:8,kind:'walk',motion:steady(.9,0)},
 {id:'back',duration:8,kind:'walk',motion:steady(0,1.6)},
 {id:'diagonal',duration:8,kind:'walk',motion:steady(-1.7,-1.7)},
 {id:'pivot',duration:8,kind:'walk',motion:t=>[0,0,t*2.55]},
 {id:'direction',duration:9,kind:'transition',motion:t=>{
   // Continuous smooth turns: forward -> right -> backward -> left -> forward.
   const i=Math.min(3,Math.floor(t/2)),u=sm((t-2*i-.5)/1.5);
   const angle=(i+u)*Math.PI/2;
   return [1.6*Math.sin(angle),-1.6*Math.cos(angle),.35*Math.sin(t*.9)];
 }},
 {id:'start-stop',duration:10,kind:'transition',motion:t=>{
   const speed=t<1?0:t<1.6?blend(0,1.6,(t-1)/.6):
    t<3.6?1.6:t<4.2?blend(1.6,0,(t-3.6)/.6):
    t<5.8?0:t<6.4?blend(0,1.3,(t-5.8)/.6):
    t<8.4?1.3:t<9?blend(1.3,0,(t-8.4)/.6):0;
   return [0,-speed,0];
 }},
];
const wanted=opt('--case')?.split(',');
const runs= wanted ? scenarios.filter(x=>wanted.includes(x.id)) : scenarios;
assert.ok(runs.length>0&&(!wanted||runs.length===wanted.length),'unknown --case');
const vec=new Vector3();
const mm=x=>Math.round(x*1e6)/1e6;
const percentile=(a,p)=>a.length?[...a].sort((x,y)=>x-y)[Math.round((a.length-1)*p)]:null;
const max=a=>a.length?Math.max(...a):null;

function outsole(mesh){
 const g=mesh.geometry,p=g.getAttribute('position'),ix=g.getAttribute('skinIndex'),sw=g.getAttribute('skinWeight');
 assert.ok(p&&ix&&sw,'missing skinned vertex data');
 const names=mesh.skeleton.bones.map(b=>b.name);
 return ['bootL','bootR'].map(name=>{
  const bone=names.indexOf(name);
  assert.ok(bone>=0,'missing '+name);
  const ids=[];
  for(let i=0;i<p.count;i++){
   const keys=[ix.getX(i),ix.getY(i),ix.getZ(i),ix.getW(i)];
   const weights=[sw.getX(i),sw.getY(i),sw.getZ(i),sw.getW(i)];
   if(keys.reduce((s,v,j)=>s+(v===bone?weights[j]:0),0)>=.8)ids.push(i);
  }
  assert.ok(ids.length>=10,'missing sole geometry '+name);
  const floor=Math.min(...ids.map(i=>p.getY(i)));
  // Base/toe geometry may be split or have duplicate seam vertices.
  // Deduplicate by actual bind position; reject insufficient physical sole.
  const unique=new Map();
  for(const i of ids){
   if(p.getY(i)>floor+.024)continue;
   const key=[p.getX(i),p.getY(i),p.getZ(i)].map(a=>Math.round(a*1e5)).join(',');
   if(!unique.has(key))unique.set(key,i);
  }
  const sole=[...unique.values()];
  const ring=sole.filter(i=>p.getY(i)<=floor+.004);
  const span=ring.length?Math.max(...ring.map(i=>p.getZ(i)))-Math.min(...ring.map(i=>p.getZ(i))):0;
  assert.ok(sole.length>=8&&ring.length>=4&&span>.09, name+' insufficient sole ring: '+[sole.length,ring.length,span]);
  // Anchor lies at the bind ankle's vertical projection onto the actual
  // bottom ring. A stationary foot may lawfully rotate around that point;
  // the outsole centroid will move during such rotation even with no slide.
  // Find a finite barycentric interpolation of three sole vertices enclosing
  // the projection, independent of observed motion. Retain centroid as a
  // diagnostic so an allowed pivot is not confused with centroid drift.
  const ankle=new Vector3().setFromMatrixPosition(mesh.skeleton.boneInverses[bone].clone().invert()).applyMatrix4(mesh.bindMatrix.clone().invert());
  let anchor=null,score=-Infinity;
  for(let a=0;a<ring.length;a++)for(let b=a+1;b<ring.length;b++)for(let c=b+1;c<ring.length;c++){
   const i=ring[a],j=ring[b],k=ring[c];
   const x0=p.getX(i),z0=p.getZ(i),x1=p.getX(j),z1=p.getZ(j),x2=p.getX(k),z2=p.getZ(k);
   const den=(z1-z2)*(x0-x2)+(x2-x1)*(z0-z2);
   if(Math.abs(den)<1e-10)continue;
   const w0=((z1-z2)*(ankle.x-x2)+(x2-x1)*(ankle.z-z2))/den;
   const w1=((z2-z0)*(ankle.x-x2)+(x0-x2)*(ankle.z-z2))/den;
   const w2=1-w0-w1;
   const min=Math.min(w0,w1,w2);
   if(min>=-1e-6&&min>score){score=min;anchor=new Map([[i,w0],[j,w1],[k,w2]])}
  }
  assert.ok(anchor,name+' bind ankle projection lies outside sole contact ring; inspect actual sole geometry');
  return {sole,ring:new Set(ring),anchor,floor,span};
 });
}
function shoe(mesh,spec){
 let low=Infinity,high=-Infinity,x=0,y=0,z=0,cx=0,cz=0,n=0;
 for(const i of spec.sole){
  mesh.getVertexPosition(i,vec).applyMatrix4(mesh.matrixWorld);
  assert.ok(Number.isFinite(vec.x)&&Number.isFinite(vec.y)&&Number.isFinite(vec.z),'invalid skinned world vertex');
  low=Math.min(low,vec.y);high=Math.max(high,vec.y);
  if(spec.ring.has(i)){cx+=vec.x;cz+=vec.z;n++}
  const w=spec.anchor.get(i);if(w!==undefined){x+=w*vec.x;y+=w*vec.y;z+=w*vec.z;}
 }
 return {low,high,x,y,z,cx:cx/n,cz:cz/n};
}
const stats=()=>({samples:0,dynamicSamples:0,restSamples:0,stanceSamples:0,swingFrames:0,edgeFrames:0,
 blendFrames:0,unlocked:0,relockInStable:0,segments:0,segmentsWithPairs:0,
 dynamicPairs:0,restPairs:0,penetration:[],hover:[],anchorHover:[],vel:[],centroidVel:[],segmentTravel:[],segmentNet:[],
 peakYawTravel:0,live:null,previous:null,peakHover:null,peakVelocity:null,peakSegment:null,
 dynamicCycles:0,priorPhase:null,maxLift:0});
function finishSegment(st){
 if(st.live){
  const r=st.live;
  st.segments++;if(r.pairs>0)st.segmentsWithPairs++;
  st.segmentTravel.push(r.travel);st.segmentNet.push(r.maxNet);
  if(!st.peakSegment||r.travel>st.peakSegment.travel)st.peakSegment={...r};
 }
 st.live=null;st.previous=null;
}
function stableMeasure(st,point,meta,kind,i,dt){
 const t=i*dt;
 if(!st.live||st.live.kind!==kind||st.previous?.frame!==i-1)finishSegment(st);
 if(!st.live)st.live={kind,firstFrame:i,lastFrame:i,travel:0,maxNet:0,pairs:0,originX:point.x,originZ:point.z};
 st.samples++;st[kind==='dynamic'?'dynamicSamples':'restSamples']++;
 const hovering=Math.max(0,point.low);st.hover.push(hovering);st.anchorHover.push(Math.max(0,point.y));
 if(!st.peakHover||hovering>st.peakHover.value)st.peakHover={value:hovering,frame:i,t};
 if(st.previous){
  const dx=point.x-st.previous.x,dz=point.z-st.previous.z;
  const d=Math.hypot(dx,dz);
  const net=Math.hypot(point.x-st.live.originX,point.z-st.live.originZ),speed=d/dt;
  st.vel.push(speed);st.centroidVel.push(Math.hypot(point.cx-st.previous.cx,point.cz-st.previous.cz)/dt);st.live.travel+=d;st.live.maxNet=Math.max(st.live.maxNet,net);st.live.pairs++;
  st[kind==='dynamic'?'dynamicPairs':'restPairs']++;
  if(!st.peakVelocity||speed>st.peakVelocity.value)st.peakVelocity={value:speed,frame:i,t,kind};
  if(kind==='dynamic'&&meta&&st.previous.meta?.locked&&meta.locked&&
   Math.hypot(meta.anchorX-st.previous.meta.anchorX,meta.anchorZ-st.previous.meta.anchorZ)>.0001)st.relockInStable++;
 }
 st.live.lastFrame=i;
 if(kind==='dynamic'&&!meta.locked)st.unlocked++;
 st.previous={...point,meta,frame:i};
}
function finishFoot(st,scenario){
 finishSegment(st);
 const n=st.vel.length;
 const summary={
  stableFrames:st.samples,dynamicFrames:st.dynamicSamples,restFrames:st.restSamples,
  stanceFrames:st.stanceSamples,swingFrames:st.swingFrames,phaseEdgeFrames:st.edgeFrames,
  unloadingBlendFrames:st.blendFrames,unlockedStableFrames:st.unlocked,relocksWithinStable:st.relockInStable,
  segments:st.segments,segmentsWithPairs:st.segmentsWithPairs,dynamicPairs:st.dynamicPairs,restPairs:st.restPairs,
  measuredSlipPairs:n,cycles:st.dynamicCycles,maxLift:st.maxLift,
  penetrationP95:percentile(st.penetration,.95),penetrationMax:max(st.penetration),
  hoverMax:max(st.hover),anchorHoverMax:max(st.anchorHover),centroidSlipP95:percentile(st.centroidVel,.95),stableSlipP95:percentile(st.vel,.95),
  stableSlipMax:max(st.vel),stableSegmentTravelMax:max(st.segmentTravel),stableSegmentNetMax:max(st.segmentNet),
  peakHover:st.peakHover,peakVelocity:st.peakVelocity,peakSegment:st.peakSegment,
 };
 const fails=[];
 function gate(name){
  const v=summary[name];
  if(v===null||!Number.isFinite(v))fails.push(name+': missing data');
  else if(v>GATE[name]+1e-10)fails.push(name+': '+mm(v)+' > '+GATE[name]);
 }
 for(const n of ['penetrationP95','penetrationMax','hoverMax','stableSlipP95','stableSegmentTravelMax'])gate(n);
 if(n<GATE.minimumPairs)fails.push('insufficient consecutive stable contact pairs ('+n+')');
 if(scenario.kind!=='stand'&&(st.dynamicPairs<GATE.minimumPairs||st.segmentsWithPairs<GATE.minimumSegments))
  fails.push('insufficient moving stable contact evidence');
 if(scenario.kind!=='stand'&&st.dynamicCycles<3)fails.push('fewer than three observed gait cycles');
 return {...summary,failures:fails};
}
function trial(modelDef,scenario,hz,q){
 const scene=new Scene();setOperatorQuality(q);const model=modelDef.make(scene),root=model.root;
 const mesh=root.children.find(x=>x.isSkinnedMesh);
 assert.ok(mesh&&mesh.skeleton,'missing character skinned mesh');
 // LOD must remain fixed within a trial. Different quality/LOD trials are
 // deliberate and never compared using stale vertex IDs.
 if(typeof mesh.onBeforeRender==='function'&&modelDef.id.startsWith('npc')){
  const cam=new PerspectiveCamera(72,16/9,.04,120);cam.position.set(0,1.6,q===0?80:4);
  mesh.onBeforeRender(null,scene,cam);
 }
 const geometry=mesh.geometry,soles=outsole(mesh),feet=[stats(),stats()];
 const dt=1/hz;let lastYaw=0,restSince=0,frame=0,targetFrames=0,movingFrames=0;
 let priorHip=null,priorBody=null,hipPeak=0,bodyPeak=0;
 model.resetGait?.();
 for(let i=0;i<Math.round(scenario.duration*hz);i++){
  const t=i*dt, [vx,vz,yaw]=scenario.motion(t),[mx,mz]=scenario.motion(Math.max(0,t-dt/2));
  const yawRate=Math.abs(Math.atan2(Math.sin(yaw-lastYaw),Math.cos(yaw-lastYaw)))/dt;
  const speed=Math.hypot(vx,vz);
  root.position.x+=mx*dt;root.position.z+=mz*dt;root.rotation.y=yaw;lastYaw=yaw;
  const rest=speed<.015&&yawRate<.025;restSince=rest?restSince+dt:0;
  model.update(dt,{time:t,display:false,lean:0,aiming:true,travel:Math.hypot(mx,mz)*dt,speed:Math.min(1,speed/3.6),crouch:0});
  root.updateMatrixWorld(true);
  assert.equal(mesh.geometry,geometry,'geometry unexpectedly changed during stable LOD');
  const hip=root.getObjectByName('hip'),body=root.getObjectByName('body');
  if(i>=Math.ceil(.5*hz)){
   frame++;
   if(priorHip)hipPeak=Math.max(hipPeak,hip.position.distanceTo(priorHip)/dt/60);
   if(priorBody)bodyPeak=Math.max(bodyPeak,body.quaternion.angleTo(priorBody)/dt/60*180/Math.PI);
   if(speed>.35||yawRate>1)movingFrames++;
   const meta=diagnostics.get(root);
   if(meta?.stepping&&meta.feet.length===2&&meta.feet[0]&&meta.feet[1])targetFrames++;
   for(let f=0;f<2;f++){
    const st=feet[f],foot=shoe(mesh,soles[f]),m=meta?.feet[f];
    st.penetration.push(Math.max(0,-foot.low));st.maxLift=Math.max(st.maxLift,foot.low);
    if(m&&meta.stepping){
     if(st.priorPhase!==null&&m.u<st.priorPhase-.5)st.dynamicCycles++;
     st.priorPhase=m.u;
     if(m.grounded)st.stanceSamples++;else st.swingFrames++;
     if(m.grounded&&!m.stable) (m.w<=.8?st.blendFrames++:st.edgeFrames++);
    }else st.priorPhase=null;
    if(m?.stable&&meta.stepping)stableMeasure(st,foot,m,'dynamic',i,dt);
    else if(restSince>=.5&&!meta?.stepping)stableMeasure(st,foot,null,'rest',i,dt);
    else finishSegment(st);
   }
  }
  priorHip=hip.position.clone();priorBody=body.quaternion.clone();
 }
 const output={model:modelDef.id,name:root.name,scenario:scenario.id,hz,q,frames:frame,
  sampledFeet:soles.map(x=>({soleVertices:x.sole.length,ringVertices:x.ring.size,ringSpan:x.span,anchorVertices:x.anchor.size})),
  movingFrames,targetFrames,hipPeakEquivalent60:hipPeak,bodyAnglePeakEquivalent60:bodyPeak,
  feet:feet.map(s=>finishFoot(s,scenario))};
 if(scenario.kind!=='stand'&&movingFrames>0&&targetFrames<.9*movingFrames)
  output.instrumentationFailure='missing gait phase coverage for moving frames';
 model.dispose();assert.equal(scene.children.length,0,'model disposal left scene nodes');
 return output;
}

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const keys=['src/op-gait.js','src/op-rig.js','src/op-actor.js','src/op-actor-body.js','src/op-geometry.js','src/op-enemy.js'];
const startHashes=Object.fromEntries(keys.map(k=>[k,sha(commit?(gitSource.get(k)??git('show',commit+':'+k)):readFileSync(path.join(rootDir,k)))]));
const rows=[];
for(const q of qualities)for(const hz of fpsList)for(const sc of runs)for(const m of models)rows.push(trial(m,sc,hz,q));
const endHashes=Object.fromEntries(keys.map(k=>[k,sha(commit?(gitSource.get(k)??git('show',commit+':'+k)):readFileSync(path.join(rootDir,k)))]));
const unchanged=Object.keys(startHashes).every(k=>startHashes[k]===endHashes[k]);
const failures=rows.flatMap(r=>r.feet.flatMap((f,i)=>f.failures.map(reason=>({model:r.model,q:r.q,hz:r.hz,scenario:r.scenario,foot:i===0?'L':'R',reason}))).concat(r.instrumentationFailure?[{model:r.model,q:r.q,hz:r.hz,scenario:r.scenario,reason:r.instrumentationFailure}]:[]));
if(!unchanged)failures.push({reason:'source changed during worktree trial; rerun against a stable source'});
const result={
 schema:'rift-gait-quality-v1',generatedUtc:new Date().toISOString(),
 source:commit?'git:'+commit:'worktree',hashes:startHashes,sourceUnchangedDuringRun:unchanged,
 gate:GATE,decision:failures.length?'FAIL':'PASS',rows,failures,
 note:'Stable contact follows authored middle phase, independent of measured height/velocity. Swing, phase edges and unloaded blending are separately counted. A fixed barycentric contact anchor at the bind ankle projection is measured from actual deformed sole vertices. Ring centroid slip is separately retained to distinguish legal yaw pivots from translation. Static rest is scored after 0.5s of no requested root motion and no gait step. Report-only changes exit code, never result. No video/terrain/visual AAA claim.',
};
if(flag('--json'))console.log(JSON.stringify(result,null,2));
else{
 console.log('Source',result.source,'rows',rows.length,'decision',result.decision,'failures',failures.length,'UTC',result.generatedUtc);
 for(const r of rows){
  const f=r.feet.map(f=>[
   'pairs='+f.measuredSlipPairs,'p95='+mm(f.stableSlipP95??NaN),'drift='+mm(f.stableSegmentTravelMax??NaN),
   'hover='+mm(f.hoverMax??NaN),'penetration='+mm(f.penetrationMax??NaN),'cycles='+f.cycles,
   'fails='+f.failures.length
  ].join(' '));
  if(r.hz===60||fpsList.length===1)console.log(r.model,r.scenario,r.hz+'Hz',r.q,'L',f[0],'R',f[1]);
 }
 for(const f of failures.slice(0,25))console.log('FAIL',f.model??'',f.scenario??'',f.hz??'',f.foot??'',f.reason);
 if(failures.length>25)console.log('... '+(failures.length-25)+' more; use --json for all evidence');
}
if(failures.length&&!flag('--report-only'))process.exitCode=1;

