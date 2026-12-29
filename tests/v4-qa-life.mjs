// Concurrent actors, cancellation, clothing caches and continuous LOD changes.
import {Scene,PerspectiveCamera,Vector3} from 'three';
import {setOperatorQuality} from '../src/op-quality.js';
import {gunCacheStats} from '../src/op-weapons.js';
import {wardrobeStats,disposeIdleWardrobe} from '../src/v4/wardrobe.js';
import {options,runtime,ledger,provenance,save,csv,round,poseState,visible} from './v4-qa-lib.mjs';
import {checkpoint,seekError,bindingSummary,validateFrame} from './v4-qa-observe.mjs';
const {V4_LIST,V4_ACTIONS,v4Stats,disposeIdleV4,createV4Actor,projectedLOD}=await runtime();
const {check,warn,errors,warnings,finish}=ledger();
const expectedWardrobes=V4_LIST.length;
const scene=new Scene(),camera=new PerspectiveCamera(68,16/9,.02,200);
const state={physical:true,aiming:true,ads:1,armed:true,melee:-1,travel:0};
const report={provenance:provenance(),tests:[],races:[],automatic:[],errors,warnings};
const rows=[];
const cache=()=>{
  const g=gunCacheStats(),v=v4Stats(),w=wardrobeStats();
  return {scene:scene.children.length,refs:v.refs,pins:v.layers.reduce((s,l)=>s+l.pins,0),assetBytes:v.bytes,
    wardrobe:w.refs,wardrobeBytes:w.bytes,guns:g.active,leases:g.users,owned:g.ownedBytes,cpu:g.bytes,resident:g.resident};
};
const settled=async()=>{await Promise.resolve();await new Promise(done=>setImmediate(done));};
async function clear(tag){
  await settled();disposeIdleWardrobe();disposeIdleV4();await settled();
  if(globalThis.gc){globalThis.gc();await settled();globalThis.gc();await settled()}
  const c=cache(),mem=process.memoryUsage();
  report.tests.push({tag,...c,heap:mem.heapUsed,buffers:mem.arrayBuffers});
  check(!c.scene&&!c.refs&&!c.pins&&!c.assetBytes&&!c.wardrobe&&!c.wardrobeBytes&&!c.guns&&!c.leases&&!c.owned&&!c.resident,'leak',tag,c);
  check(c.cpu<=gunCacheStats().cpuBudget,'gun cache over budget',tag,c.cpu);
}
await clear('pre');
setOperatorQuality(3);
for(let pass=0;pass<Number(options.passes||3);pass++){
  const models=V4_LIST.map((e,i)=>createV4Actor(scene,{actor:i},[43,111,0,14,87,95][i%6],i%7,[2,2,2,2,2],{lod:'near'}));
  await Promise.all(models.map(m=>m.ready));
  const bones=new Set(),palettes=new Set(),tracked=[];
  for(const [i,m] of models.entries()){
    m.root.position.set(i*.87,0,-i*.13);m.root.rotation.y=i*.412;
    const action=V4_ACTIONS.find(a=>a.name===['Rifle_Aim','Reload','Grenade_Throw','Melee','Rifle_Run'][i%5]);
    m.update(0,poseState(action,.41));m.root.updateMatrixWorld(true);
    const sk=m.rig.body.getObjectByName('Boots').skeleton;
    bones.add(m.rig.bones.Hips);palettes.add(sk);
    tracked.push({snapshot:checkpoint(m),sk,gun:m.rig.gun});
  }
  check(bones.size===models.length&&palettes.size===models.length,'shared dynamic bones/palette');
  const active=cache();report.tests.push({tag:'live'+pass,...active});
  check(active.scene===15&&active.refs===15&&active.wardrobe===expectedWardrobes&&active.guns===15&&active.leases===15,'live counts',active);

  for(const lod of ['mid','far','near']){
    const t=performance.now();
    await Promise.all(models.map(m=>m.setLOD(lod)));
    const ms=round(performance.now()-t);
    for(const [i,m] of models.entries()){
      m.root.updateMatrixWorld(true);
      const d=seekError(tracked[i].snapshot,checkpoint(m));
      const a=validateFrame(m,bindingSummary(m));
      const row={pass,actor:V4_LIST[i].id,lod,clip:m.pose.name,maxShift:round(d,6),batchMs:ms,triangles:m.metrics().visibleTriangles};
      rows.push(row);
      check(m.lod===lod&&m.rig.entry.id===V4_LIST[i].id&&d<.001&&!a.bad,'pose/identity changed',row,a.bad);
      check(m.rig.gun===tracked[i].gun&&tracked[i].sk===m.rig.body.getObjectByName('Boots').skeleton,'rebuilt skeleton or gun',row);
      const activeKits=m.rig.body.children.filter(n=>n.name.startsWith('V4Kit_')&&n.visible);
      check(V4_LIST[i].original?!activeKits.length:!!activeKits.length,'lost mission kit',row);
    }
  }
  const race=models.map((m,i)=>[m.setLOD('far'),m.setLOD('mid'),m.setLOD('near'),m.setLOD(i%2?'mid':'far')]);
  await Promise.all(race.flat());
  for(const [i,m] of models.entries())check(m.lod===(i%2?'mid':'far'),'race winner',i,m.lod);
  report.races.push(cache());
  for(const m of models){m.dispose();m.dispose();}
  tracked.length=0;models.length=0;bones.clear();palettes.clear();
  await clear('released'+pass);
  console.log('pass',pass,report.tests.at(-1),errors.length+' errors');
}
const pending=[];
for(let i=0;i<15;i++){
  const m=createV4Actor(scene,{actor:i},i,0,null,{lod:'near'});
  pending.push(m.ready,m.setLOD('mid'),m.setLOD('far'));
  m.dispose();
}
check((await Promise.all(pending)).every(ok=>!ok),'cancelled promises unexpectedly activated');
await clear('cancelled');
const pos=new Vector3();
for(let q=0;q<6;q++){
  setOperatorQuality(q);
  const m=createV4Actor(scene,{actor:2},43,0,null,{camera,autoLOD:true});
  await m.ready;
  for(const [distance,fov] of [[90,68],[14,68],[5,68],[1.3,68],[12,68],[12,14],[90,68]]){
    camera.position.set(0,0,distance);camera.fov=fov;camera.updateProjectionMatrix();
    const predicted=projectedLOD(camera,pos,m.lod,q);
    const previous=m.lod;
    m.update(.016,{clip:'Rifle_Aim',phase:.33,armed:true});await m.pending;
    check(m.lod===previous,'manual inspection lost its requested detail',q,distance,fov);
    m.update(.016,state);await m.pending;
    check(m.lod===predicted,'auto LOD selection',q,distance,fov,predicted,m.lod);
    report.automatic.push({q,distance,fov,lod:m.lod});
  }
  const log=report.automatic.filter(x=>x.q===q),rank={near:0,mid:1,far:2};
  check(log[0].lod==='far'&&log[3].lod==='near'&&log.at(-1).lod==='far'&&rank[log[5].lod]<=rank[log[4].lod],'scope / distance',log);
  m.dispose();
}
await clear('final');
save('lifetime.json',report,true);csv('lod.csv',rows);finish();
