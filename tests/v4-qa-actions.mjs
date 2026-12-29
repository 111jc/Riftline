// Live model, not a GLB-only reader. Replay every source key and all listed added sample times.
// node tests/v4-qa-actions.mjs [--actors=M01,OP05] [--samples=9] [--actions=Rifle_Run] [--deliver]
import {Scene} from 'three';
import {gzipSync} from 'node:zlib';
import {setOperatorQuality} from '../src/op-quality.js';
import {gunCacheStats} from '../src/op-weapons.js';
import {options,select,runtime,sourceGLB,save,csv,provenance,ledger,checkLists,weapons,write,poseState,round,hash,range,visible} from './v4-qa-lib.mjs';
import {inspectGun,receiverFrame,validateFrame,bindingSummary,intersection,contacts,mergeHits,skeletal,compareKeys,footwear,checkpoint,seekError,actorSnapshot} from './v4-qa-observe.mjs';
import {SurfaceProbe,MASK} from './v4-qa-scan.mjs';
const {V4_LIST,V4_ACTIONS,createV4Actor,v4Stats,disposeIdleV4,sampleTraversal}=await runtime();
const {wardrobeStats,disposeIdleWardrobe}=await import('../src/v4/wardrobe.js');
const {check,warn,errors,warnings,finish}=ledger();
const lod=options.lod||'near',gunId=Number(options.gun??43);
const sourceMotion=options.sourceMotion===true;
const climbHeight=options.height==null?1.76:Number(options.height);
const report={provenance:provenance(),lod,gunId,sourceMotion,climbHeight,actors:[],errors,warnings};
const source=sourceGLB();
const actors=select(V4_LIST,'id',options.actors),actions=select(V4_ACTIONS.filter(a=>!sourceMotion||source.clips.some(c=>c.name===a.name)),'name',options.actions);
const stageFor=(name,phase)=>sampleTraversal(name,phase,name==='Climb'?{climbHeight}:{});
const rows=[],support=[],events=[],fixtures=[],signatures=new Set();
checkLists(check);
setOperatorQuality(Number(options.quality||3));
function arrange(action,model,phase){
  const stage=stageFor(action.name,phase);
  model.root.position.set(0,stage?.y??(action.name==='Glove'?.016:0),stage?.z??0);
  model.update(0,poseState(action,phase,{sourceMotion,climbHeight:stage?.height}));model.root.updateMatrixWorld(true);
}
function saveReport(){
  save('actions.json',report,true);
  csv('actions.csv',rows);
  csv('footsteps.csv',support);
  csv('action-hits.csv',events);
  csv('fixture.csv',fixtures);
}
for(const e of actors){
  const start=performance.now(),actor=e.id,scene=new Scene();
  const model=createV4Actor(scene,{actor:e.index},gunId,0,null,{lod,autoLOD:false});
  await model.ready;
  check(model.rig.entry.id===actor&&model.lod===lod,'model mismatch',actor,lod);
  arrange(V4_ACTIONS.find(a=>a.name==='Idle'),model,.12);
  const snapshot=actorSnapshot(model),appearance=hash(JSON.stringify(snapshot.map(m=>m.geometry)));
  check(!signatures.has(appearance),'duplicate visible mesh collection',actor);
  signatures.add(appearance);
  const details={actor,appearance,snapshot,sourceFrames:0,extraFrames:0,actions:0,pairTests:0,probes:0,meshSamples:0};
  const scan=new SurfaceProbe(model),byName=new Map(),groups=new Map(),frames=[];
  details.surfaces=scan.summary;
  scan.gun();
  const runtimeSource=model.rig.animations,grenade=model.rig.body.getObjectByName('GrenadeProp');
  try{
    for(const action of actions){
      const clip=action.name,base=source.clips.find(a=>a.name===clip);
      if(base){
        const received=runtimeSource.find(x=>x.name===clip);
        check(received?.tracks.length===base.tracks.length&&base.tracks.every(t=>received.tracks.some(s=>s.name===t.name)),'missing live track',actor,clip);
      }
      const samples=Number(options.samples??action.frames);
      const row={actor,clip,kind:action.kind,source:!!base,sourceMotion,height:clip==='Climb'?climbHeight:null,frames:0,gripFrames:0,visibleGun:0,visibleProp:0,visibleTool:0,
        bound:0,bad:0,qError:0,muzzle:0,ikLeft:0,ikRight:0,knee:0,elbow:0,wrist:0,stretch:0,inverted:0,seek:0,
        minBoot:Infinity,bootAt:0,maxAir:-Infinity,minBody:Infinity,bodyAt:0,peak:0,bodyClashes:0,kitClashes:0,palmClashes:0,gunClashes:0,headClashes:0,stockClashes:0,
        bodyPeak:0,kitPeak:0,gunPeak:0,leg:0,upper:0,arm:0,prop:0,hips:0,cloth:0,scale:0,translation:0};
      rows.push(row);byName.set(clip,row);details.actions++;
      arrange(action,model,0);
      const bindings=bindingSummary(model);
      row.bound=bindings.targets.size;
      check(row.bound===77,'runtime target count',actor,clip,row.bound);
      check(!bindings.nodes.some(x=>x.isMesh&&x.name.startsWith('Carbine')&&visible(x)),'V4 prop visible',actor,clip);
      let verifyAt=Math.floor(samples*.4),reference;

      for(let i=0;i<samples;i++){
        const phase=i/(samples-1),tag={actor,clip,phase:round(phase,7),id:gunId,parts:'00000'};
        arrange(action,model,phase);
        if(i===verifyAt)reference=checkpoint(model);
        const status=validateFrame(model,bindings),bones=skeletal(model);
        if(base)details.sourceFrames++;else details.extraFrames++;
        row.frames++;
        if(status.bad){row.bad++;check(false,'invalid runtime matrix',tag,status.bad);continue}
        row.qError=Math.max(row.qError,status.maxQuaternionError);
        row.knee=Math.max(row.knee,bones.kneeR,bones.kneeL);
        row.elbow=Math.max(row.elbow,bones.elbowR,bones.elbowL);
        row.wrist=Math.max(row.wrist,bones.wristR,bones.wristL);
        row.stretch=Math.max(row.stretch,bones.maxLength);
        row.inverted+=+(bones.invertedR||bones.invertedL);
        const pose=model.pose;
        check(pose.name===clip&&Math.abs(pose.phase-phase)<1e-7,'wrong seek',tag,pose.name,pose.phase);
        const armed=visible(model.rig.gun);
        row.visibleGun+=+armed;row.visibleProp+=+visible(grenade);row.visibleTool+=+visible(model.rig.tool);
        if(base&&samples===base.frames){
          const diff=compareKeys(base,bindings,i);
          for(const key in diff)row[key]=Math.max(row[key],diff[key]);
        }
        let gun;
        if(armed){
          const observed=inspectGun(model);
          row.muzzle=Math.max(row.muzzle,observed.muzzleError);
          row.ikLeft=Math.max(row.ikLeft,observed.targetErrorL);
          row.ikRight=Math.max(row.ikRight,observed.targetErrorR);
          gun={receiver:receiverFrame(model),l:observed.targetErrorL,r:observed.targetErrorR,port:observed.port,muzzle:observed.muzzleError,angle:observed.aimAngle,
            left:observed.motionL,right:observed.motionR};
        }
        if(clip==='Grenade_Throw')check(visible(grenade)===(phase<.8)&&!armed,'grenade visibility (source preview)',tag);
        const probe=armed&&(samples<24||i%Math.max(1,Math.floor((samples-1)/15))===0||i===samples-1);
        const mask=MASK.BODY+(armed?MASK.GUN:0)+(probe?MASK.CONTACT:0);
        scan.add(frames.length,mask,stageFor(clip,phase));frames.push({...tag,bones,gun});
      }

      arrange(action,model,verifyAt/(samples-1));
      row.seek=round(seekError(reference,checkpoint(model)),5);
      check(row.seek!=null&&row.seek<.02,'absolute seek changed',actor,clip,row.seek);
      check(row.qError<.001&&!row.bad&&row.muzzle<.1,'transforms or muzzle',actor,clip,row.qError,row.muzzle);
      if(base){
        check(row.visibleGun===(action.armed?samples:0),'wrong firearm visibility',actor,clip,row.visibleGun);
        if(sourceMotion&&samples===base.frames)warn(row.leg<.01&&row.hips<.02,'explicit lower body differs from source',actor,clip,row.leg,row.hips);
      }
      if(action.melee>0)check(row.visibleTool===samples,'missing melee item',actor,clip,row.visibleTool);
      warn(!row.inverted&&row.wrist<92&&row.stretch<1,'limb review',actor,clip,row.inverted,row.wrist,row.stretch);
      for(const k of ['qError','leg','upper','arm','prop','hips','cloth','scale','translation'])row[k]=round(row[k],7);
      if(!options.fast)support.push(...footwear(model,action,{sourceMotion}));
    }
    scan.finish((idx,surface,labels,mask)=>{
      const frame=frames[idx],{actor,clip,phase,id,parts}=frame,row=byName.get(clip),hits=intersection(surface,labels,frame.gun?.receiver);
      frame.floor=surface.floor;frame.roof=surface.roof;frame.pairs=surface.pairs;frame.hits=hits;
      if(surface.fixture){
        frame.fixture=[];
        for(const [j,inside,depth,gap,top] of surface.fixture){
          const p=labels[j],name=p.type+'/'+p.label;
          const item={actor,clip,phase,name,inside,depth,gap,top};
          fixtures.push(item);frame.fixture.push(item);
        }
      }
      if(mask&MASK.CONTACT){frame.contact=contacts(surface,hits,weapons[gunId].proto===5);row.gripFrames++;details.probes++}
      details.meshSamples++;details.pairTests+=surface.pairs;
      const boot=Math.min(surface.floor[0],surface.floor[1]);
      if(boot<row.minBoot){row.minBoot=boot;row.bootAt=phase}
      row.maxAir=Math.max(row.maxAir,boot);
      if(surface.floor[5]<row.minBody){row.minBody=surface.floor[5];row.bodyAt=phase}
      row.peak=Math.max(row.peak,surface.roof);
      mergeHits(groups,{actor,clip,phase,id,parts},hits);
      const set=new Set(hits.map(h=>h.kind));
      row.bodyClashes+=+(set.has('self')||set.has('boots'));
      row.kitClashes+=+set.has('equipment');
      row.palmClashes+=+set.has('palms');
      row.gunClashes+=+set.has('weapon');
      row.headClashes+=+set.has('face');
      row.stockClashes+=+set.has('stock');
      for(const h of hits){
        if(h.kind==='self'||h.kind==='boots')row.bodyPeak=Math.max(row.bodyPeak,h.len);
        if(h.kind==='equipment')row.kitPeak=Math.max(row.kitPeak,h.len);
        if(h.kind==='weapon'||h.kind==='face')row.gunPeak=Math.max(row.gunPeak,h.len);
      }
    });

    events.push(...groups.values());
    write('action-frames/'+actor+'.json.gz',gzipSync(JSON.stringify({actor,lod,gunId,frames})));
  }finally{scan.close();model.dispose();}
  await Promise.resolve();
  const c=gunCacheStats(),w=wardrobeStats();
  details.disposed={scene:scene.children.length,v4:v4Stats().refs,wardrobe:w.refs,gun:c.users,privateBytes:c.ownedBytes};
  check(Object.values(details.disposed).every(x=>x===0),'resource release',actor,details.disposed);
  details.seconds=round((performance.now()-start)/1000);
  report.actors.push(details);
  console.log(actor,details.sourceFrames+' source + '+details.extraFrames+' added',details.pairTests+' pairs',details.seconds+'s',errors.length+' errors');
  saveReport();
}
disposeIdleWardrobe();disposeIdleV4();
report.cold={wardrobe:wardrobeStats(),v4:v4Stats(),gun:gunCacheStats()};
saveReport();finish();
