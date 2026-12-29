// Feed actual 30 Hz Arena snapshots to the same 60 Hz ReplicaRoster as the
// online game. No renderer here. The browser smoke case is v4-net-view.mjs.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {Scene,PerspectiveCamera,Vector3} from 'three';
import {Arena,bodyDistance} from '../src/net/arena.js';
import {ReplicaRoster} from '../src/net/replica.js';
import {pack,fromServer} from '../src/net/protocol.js';
import {installOperators} from '../src/v4/bridge.js';
import {V4_IDS} from '../src/v4/catalog.js';
import {setOperatorQuality} from '../src/op-quality.js';
import {encodeKeys} from '../src/input-bits.js';
import {buildPhysics} from '../src/field-physics.js';
import {weapons} from '../src/gun-data.js';
import {disposeIdleV4,v4Stats} from '../src/v4/assets.js';

const legacy=process.argv.includes('--legacy');
const displayHz=Number(process.argv.find(x=>x.startsWith('--hz='))?.slice(5)??60);
assert([30,60,90,120,180,240].includes(displayHz));
let workload;
if(!legacy){
 await import('../tools/v4/node-assets.mjs');
 const {createV4Actor}=await import('../src/v4/actor.js');
 installOperators(createV4Actor);
 workload=await import('../src/v4/wardrobe.js');
}
const output='tests/v4-output/net/';
await mkdir(output,{recursive:true});
const tally={mode:legacy?'legacy controls':'V4 visual projection',renderer:'Node/Three.js transforms, no GPU',
 serverHz:30,presentationHz:displayHz,frames:0,matrixChecks:0,shots:0,lods:new Set(),clips:new Set(),rows:[]};
const motionErrors=new Map();
function traceHead(e){
 // Distinguish the displayed root smoothing lag from the pose's offset
 // against the server's head sphere in that moving coordinate system.
 const name=e.model.pose.name;
 if(!motionErrors.has(name))motionErrors.set(name,{samples:[],outside:0,worst:null,worldOutside:0,worldMax:0,rootLag:0});
 const data=motionErrors.get(name);
 const dist=e.headAnchor.distanceTo(e.eyePos);
 data.samples.push(dist);if(dist>.25)data.outside++;
 const raw=new Vector3().fromArray(e.state.eyePos).distanceTo(e.headAnchor);
 if(raw>.25)data.worldOutside++;
 data.worldMax=Math.max(data.worldMax,raw);data.rootLag=Math.max(data.rootLag,e.pos.distanceTo(e.target));
 if(!data.worst||dist>data.worst.metres)data.worst={metres:dist,id:e.model.rig.entry.id,phase:e.model.pose.phase,
  offset:e.headAnchor.clone().sub(e.eyePos).toArray().map(round),speed:e.pose.locomotionSpeed,eye:e.pose.eye};
}
const bits=(...keys)=>encodeKeys({key:k=>keys.includes(k)},'key');
const guns=[43,1,111,59,77,3,47,0,87,2,7,114,12,124,163];
const round=n=>Math.round(n*1e4)/1e4;
function simulation(actor){
 const field=Object.assign(buildPhysics(55,()=> 'dirt'),{bound:55,teams:[[[0,1]],[[6,1]]]});
 const arena=new Arena({field,teamSize:8,hz:tally.serverHz,mode:4,rules:{physics:'instant',regen:false},random:()=>0});
 const subject=arena.join('actor',{actor,primary:guns[actor],secondary:5}),observer=arena.join('viewer');
 const scene=new Scene(),camera=new PerspectiveCamera(67,16/9,.03,250);
 camera.position.copy(observer.eyePos);camera.lookAt(subject.eyePos);camera.updateMatrixWorld();
 const flashes=[],roster=new ReplicaRoster();
 const game={scene,camera,director:roster,field,rules:arena.rules,yaw:0,
  fx:{muzzle(point,model){
   assert(point.toArray().every(Number.isFinite));assert(point.distanceTo(model.getMuzzle())<1e-5);
   flashes.push(point.clone());
  }},audio:{play(){}}};
 const row={id:V4_IDS[actor],gun:weapons[subject.weapon].name,clips:new Set(),frames:0,peakJump:0,
  maxJumpHeadHeight:0,shots:0,pose:{},direction:{},flags:new Set()};
 const expect=(value,key)=>{if(value)row.flags.add(key)};
 const receive=()=>roster.receive(game,fromServer(pack('snapshot',arena.tick,arena.snapshot(observer.id))).payload);
 const model=()=>roster.players.get(subject.id)?.model;
 async function draw(){
  receive();await roster.whenReady();
  for(let j=0;j<displayHz/tally.serverHz;j++){
   const dt=1/displayHz;
   roster.tick(dt,arena.time+j*dt);
   const e=roster.players.get(subject.id),m=e?.model;
   if(!m?.root.visible)continue;
   await m.pending;
   m.root.updateMatrixWorld(true);
   assert(!m.root.userData.assetError);
   if(!legacy){
    assert.equal(m.rig.entry.id,row.id);
    assert.equal(m.rig.animations.length,39);
    assert.equal(m.root.userData.weapon,subject.weapon);
    const bones=new Set(Object.values(m.rig.bones));
    assert.equal(bones.size,70);
    for(const bone of bones){
     assert(bone.matrixWorld.elements.every(Number.isFinite),row.id+' '+bone.name);
     tally.matrixChecks++;
    }
    assert(m.pose?.name);assert(Number.isFinite(m.pose.phase));
    tally.lods.add(m.lod);row.clips.add(m.pose.name);tally.clips.add(m.pose.name);
    if(e.visible)traceHead(e);
    if(e.pose.airborne&&e.visible){
     const head=m.rig.bones.Head.getWorldPosition(new Vector3());
     row.maxJumpHeadHeight=Math.max(row.maxJumpHeadHeight,head.y-e.pos.y);
    }
   }
   const p=e.pose;
   assert.equal(p.weaponId,e.weapon);assert.equal(p.physical,true);
   if(e.visible){
    expect(p.reloadProgress>0,'reload');expect(p.switchProgress>0,'switch');
    expect(p.shoot>0,'fire');expect(p.slide>0,'slide');expect(p.airborne&&p.jump>0,'jump');
    expect(p.prone>.99,'prone');expect(p.prone>.95&&p.travel>.001,'crawl');
    expect(p.crouch>.95&&p.prone<.01&&p.travel>.001&&!p.slide,'crouch-walk');
    expect(p.climb>0&&!p.vault,'climb');expect(p.climb>0&&p.vault,'vault');
    expect(p.hit>0,'hit');expect(p.lean<-.9,'lean-left');expect(p.lean>.9,'lean-right');
    if(p.airborne)row.peakJump=Math.max(row.peakJump,e.pos.y);
    if(p.climb){
     const height=p.ledgeHeight+e.pos.y;
     const plan=subject.mobility.plan;
     assert.equal(p.climbTuck,!!plan.tuck);
     assert(Math.abs(p.climbDepth-plan.depth)<.001);
     assert(Math.abs(p.climbStartY-plan.start.y)<.001);
     assert(Math.abs(p.climbLandingY-plan.stop.y)<.001);
     assert(Math.abs(p.climbEndReach-(plan.length-plan.ledge))<.001);
     assert(Math.abs(p.climbEdgeDot-plan.edgeDot)<.0001);
     assert(Math.abs(p.climbEdgeAngle-plan.edgeAngle)<.0001);
     if(!legacy)for(const key of ['climbTuck','climbDepth','climbStartY','climbLandingY',
      'climbEdgeAngle','climbEdgeDot','climbEndReach']){
      assert.equal(m.pose[key],p[key],key+' did not reach the active animation');
     }
     assert(Math.abs(height-p.climbHeight)<.001);
     assert(Math.abs(e.pos.z-p.grabDistance)<.001);
    }
   }
   tally.frames++;row.frames++;
  }
 }
 async function step(ticks,keys=[],tap='',rest={}){
  for(let n=0;n<ticks;n++){
   arena.input(subject.id,{yaw:0,pitch:0,keys:bits(...keys),tap:!n&&tap?bits(tap):0,...rest});
   arena.step();await draw();
  }
 }
 function eyes(name){
  if(legacy)return;
  const m=model(),head=m.rig.bones.Head;
  const eye=head.localToWorld(new Vector3(0,.062,.085));
  const center=head.localToWorld(new Vector3(0,.074,.018));
  const e=roster.players.get(subject.id);
  assert(e.headAnchor.distanceTo(center)<1e-5);
  const cursor=point=>roster.cursor(observer.eyePos,point.clone().sub(observer.eyePos).normalize(),130);
  assert.equal(cursor(e.eyePos)?.target?.id,e.id);
  assert.equal(cursor(center)?.target?.id,e.id,'visual head should be aimable');
  const hit={player:null,head:false};
  const ray=center.clone().sub(observer.eyePos).normalize();
  bodyDistance(subject,observer.eyePos,ray,130,Infinity,hit,field,observer.eyePos);
  assert.equal(hit.player?.id,e.id,'server body query through the rendered head missed');
  if(name.startsWith('prone')||name.startsWith('crouch')){
   const standing=e.pos.clone();standing.y+=1.62;
   assert.notEqual(cursor(standing)?.target?.id,e.id,'reticle above a low stance');
  }
  const offset=eye.clone().sub(subject.eyePos);
  const gun=m.metrics(),aim=new Vector3(0,Math.sin(subject.pitch),-Math.cos(subject.pitch));
  assert(gun.visible&&gun.muzzle.every(Number.isFinite));
  const angle=new Vector3().fromArray(gun.direction).angleTo(aim);
  row.pose[name]={clip:m.pose.name,eyeOffset:offset.toArray().map(round),
   centerOffset:center.clone().sub(subject.eyePos).toArray().map(round),boreErrorDegrees:round(angle*180/Math.PI),
   groundLimitDegrees:round(gun.groundLimit),groundLift:round(gun.groundLift),muzzleY:round(gun.muzzle[1]),
   rWristMM:round(gun.errorR*1000),lWristMM:round(gun.errorL*1000),
   toHeadCenter:round(center.distanceTo(subject.eyePos)),target:subject.eyePos.toArray().map(round)};
 }
 return {arena,subject,observer,roster,game,scene,camera,field,flashes,row,draw,step,eyes,model};
}

setOperatorQuality(3);
for(let actor=0;actor<15;actor++){
 const ctx=simulation(actor);
 const {arena:a,subject:p,observer:v,roster,scene,camera,field,flashes,row,draw,step,eyes,model}=ctx;
 try{
  const ads={ads:true};
  async function verify(name,keys,tap=''){
   await step(25,keys,tap,ads);eyes(name);
   if(!legacy)for(const pitch of [-.7,.7,0]){
    await step(7,keys,'',{...ads,pitch});if(pitch)eyes(name+' '+pitch);
   }
  }
  await verify('aim',[]);
  const original=model();
  await verify('left',['KeyQ']);
  await verify('right',['KeyE']);
  await verify('crouch',['KeyC']);
  await verify('crouchLeft',['KeyC','KeyQ']);
  await verify('crouchRight',['KeyC','KeyE']);
  await step(15,['KeyC','KeyW']);
  await verify('prone',[],'KeyZ');
  await step(21,['KeyW']);
  await step(28,[],'KeyZ');
  for(const key of ['KeyA','KeyD','KeyS','KeyW']){
   await step(18,[key],'',ads);
   const e=roster.players.get(p.id);
   const {forward,strafe}=e.pose;
   row.direction[key]=[round(forward),round(strafe)];
   assert(({KeyW:forward,KeyS:-forward,KeyA:-strafe,KeyD:strafe})[key]>.98);
  }
  await step(14,['KeyW','ShiftLeft']);await step(27,['KeyW'],'KeyC');
  await step(18);await step(30,[],'Space');assert(row.peakJump>.95);
  if(!legacy)assert(row.maxJumpHeadHeight<2.05,'physical jump doubled');
  // The shooter is now clear of the viewer. Fire, perform a reload and use
  // the secondary. None of these view calls can author a projectile.
  await step(10,[],'',ads);await step(1,[],'',{...ads,trigger:true});
  assert.equal(p.shots,1);
  await step(11);await step(Math.ceil(p.gun.reload*a.hz)+5,[],'KeyR');
  assert.equal(p.ammo,p.gun.mag);
  await step(17,[],'Digit2');assert.equal(p.weapon,5);
  await step(1,[],'',{...ads,trigger:true});await step(7);
  assert.equal(p.shots,2);assert.equal(flashes.length,p.shots);
  tally.shots+=p.shots;row.shots=p.shots;
  p.protection=0;a.damage({author:v,weapon:v.gun,origin:v.eyePos,position:v.eyePos},p,false,6,12);await step(8);
  // Both paths come from the real Mobility solver, not assigned clip names.
  for(const vault of [false,true]){
   p.spawn(0,1);v.spawn(6,1);
   const h=vault?.91:2.2968,depth=vault?.34:2.3;
   const box=field.add(0,h/2,-depth/2,3,h,depth);
   await step(14);await step(1,['KeyW'],'Space');await step(41);
   assert(p.grounded);assert(Math.abs(p.pos.y-(vault?0:h))<.001);box.dead=true;
  }
  p.spawn(0,1);await step(12);
  const wall=field.add(3,1.6,1,.3,3.2,10);
  const aim=p.eyePos.clone().sub(v.eyePos).normalize();
  assert(!roster.cursor(v.eyePos,aim,130)?.target,'cover must hide a cursor target before a new packet');
  await step(1);assert.equal(roster.units.length,0);assert.equal(model().root.visible,false);
  wall.dead=true;
  assert(!roster.cursor(v.eyePos,aim,130)?.target,'hidden peer must wait for a new visible packet');
  await step(1);assert.equal(roster.cursor(v.eyePos,aim,130)?.target?.id,p.id);
  assert.equal(model(),original);assert.equal(model().root.visible,true);
  assert.equal(roster.players.get(p.id).pose.travel,0,'clear gait on reacquisition');
  p.protection=0;
  a.damage({author:v,origin:v.eyePos,position:v.eyePos,weapon:v.gun},p,true,5,500);
  await draw();await step(7);
  assert.equal(roster.units.length,0);assert(roster.players.get(p.id).falling);
  await step(33);assert.equal(roster.units.length,1);assert(p.hp>0);
  assert(!roster.players.get(p.id).falling);
  if(!legacy){
   const live=model(),bones=live.rig.bones,gun=live.weapon;
   for(const [distance,lod] of [[45,'far'],[9,'mid'],[3,'near'],[90,'far']]){
    camera.position.set(p.pos.x,p.pos.y+1.25,p.pos.z+distance);
    await step(2);
    assert.equal(live.lod,lod);assert.equal(live.weapon,gun);assert.equal(live.rig.bones,bones);
   }
  }
  const expected=['reload','switch','fire','slide','jump','prone','crawl','crouch-walk','climb','vault','hit','lean-left','lean-right'];
  for(const key of expected)assert(row.flags.has(key),row.id+' missing '+key);
  if(!legacy)for(const key of ['Rifle_Aim','Rifle_LeanLeft','Rifle_LeanRight','Rifle_Crouch','Rifle_CrouchLeft',
   'Rifle_CrouchRight','Rifle_CrouchWalk','Rifle_Prone','Rifle_Crawl','Rifle_GetUp','Rifle_Run',
   'Rifle_Slide','Rifle_Jump','Rifle_Fire','Reload','Switch','Climb','Vault','Down']){
   assert(row.clips.has(key),row.id+' did not sample '+key);
  }
  row.flags=[...row.flags];row.clips=[...row.clips];
  row.peakJump=round(row.peakJump);row.maxJumpHeadHeight=round(row.maxJumpHeadHeight);
  tally.rows.push(row);
  a.leave(p.id);await draw();assert.equal(roster.players.size,0);
  assert.equal(scene.children.length,0,'remote player leaked after a disconnect');
 }finally{
  roster.dispose();a.dispose();
 }
}
tally.clips=[...tally.clips];tally.lods=[...tally.lods];
if(!legacy){
 workload.disposeIdleWardrobe();disposeIdleV4();
 tally.after={layers:v4Stats(),wardrobe:workload.wardrobeStats()};
 assert.equal(tally.after.layers.refs,0);assert.equal(tally.after.wardrobe.refs,0);
 const poses=tally.rows.flatMap(r=>Object.entries(r.pose).map(([name,z])=>({id:r.id,name,...z})));
 const limited=poses.filter(z=>z.groundLimitDegrees>0);
 tally.contacts={
  samples:poses.length,overHeadRadius:poses.filter(p=>p.toHeadCenter>.25).length,
  maxBoreErrorDegrees:Math.max(...poses.map(p=>p.boreErrorDegrees)),
  limited:limited.length,ordinary:poses.length-limited.length,
  maxOrdinaryDegrees:Math.max(...poses.filter(z=>!z.groundLimitDegrees).map(z=>z.boreErrorDegrees)),
  maxResidualDegrees:Math.max(...poses.map(z=>Math.abs(z.boreErrorDegrees-z.groundLimitDegrees))),
  minMuzzleY:Math.min(...poses.map(z=>z.muzzleY)),
  limitedPoses:limited.map(p=>({id:p.id,pose:p.name,limit:p.groundLimitDegrees,measured:p.boreErrorDegrees,
   lift:p.groundLift,muzzleY:p.muzzleY})),
  maxWristMM:Math.max(...poses.map(p=>Math.max(p.rWristMM,p.lWristMM))),
  worstCenter:poses.sort((a,b)=>b.toHeadCenter-a.toHeadCenter)[0]
 };
 tally.motionCenter={};
 for(const [clip,{samples,outside,worst,worldOutside,worldMax,rootLag}] of motionErrors){
  samples.sort((a,b)=>a-b);
  tally.motionCenter[clip]={frames:samples.length,outside,p50:round(samples[Math.floor(samples.length*.5)]),
   p95:round(samples[Math.floor(samples.length*.95)]),max:round(worst.metres),worldOutside,worldMax:round(worldMax),
   rootLag:round(rootLag),worst};
 }
}
const {rows,motionCenter,...summary}=tally;
await writeFile(output+(legacy?'legacy-poses':'poses')+(displayHz===60?'':'-'+displayHz)+'.json',JSON.stringify(tally,null,2)+'\n');
console.log(summary);
if(!legacy){
 assert.equal(tally.contacts.overHeadRadius,0);
 // A physical low-pose clearance adjustment is not a sighting success.
 // Keep the raw deviation, and independently test both ordinary alignment
 // and the size and effect of every reported ground-contact correction.
 assert(tally.contacts.maxOrdinaryDegrees<.1);
 assert(tally.contacts.maxResidualDegrees<.1);
 assert(tally.contacts.minMuzzleY>=0);
 for(const [clip,row] of Object.entries(tally.motionCenter)){
  assert.equal(row.outside,0,clip+' projected head offset');
  assert.equal(row.worldOutside,0,clip+' world-space head offset');
  assert(row.rootLag<=.0951,clip+' interpolation lag');
 }
 for(const p of tally.contacts.limitedPoses){
  assert.equal(p.pose,'prone -0.7');
  assert(p.lift>0&&p.muzzleY>=.014&&p.muzzleY<.09);
 }
 assert(tally.contacts.maxWristMM<4);
}
