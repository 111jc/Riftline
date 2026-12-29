// Deterministic integration checks independent of the browser or graphics device.
import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera,Vector3} from 'three';
import {mkdir,writeFile} from 'node:fs/promises';
import '../tools/v4/node-assets.mjs';
import {disposeIdleV4,v4Stats} from '../src/v4/assets.js';
import {installOperators} from '../src/v4/bridge.js';
import {createV4Actor,projectedLOD} from '../src/v4/actor.js';
import {createOperator} from '../src/operators.js';
import {V4_LIST} from '../src/v4/catalog.js';
import {wardrobeStats,disposeIdleWardrobe} from '../src/v4/wardrobe.js';
import {V4_ACTIONS} from '../src/v4/motion.js';
installOperators(createV4Actor);
const dir='tests/v4-output/lead';
await mkdir(dir,{recursive:true});
const camera=new PerspectiveCamera(72,16/9,.03,250),scene=new Scene(),rows=[],errors=[];
const now=()=>performance.now(),v=new Vector3();
const report={rows,errors};
function assertRig(model){
 const rig=model.rig;
 assert.equal(rig.animations.length,39);
 assert.equal(new Set(Object.values(rig.bones)).size,70);
 const sk=new Set();
 model.root.updateMatrixWorld(true);
 model.root.traverse(n=>{
  if(n.isSkinnedMesh)sk.add(n.skeleton);
  if(n.isMesh&&n.name.startsWith('Carbine'))assert(!n.visible,'original weapon');
  assert(n.matrixWorld.elements.every(Number.isFinite),n.name+' transform');
 });
 assert.equal(sk.size,1);
 for(const key of ['Trousers','Sleeves','Yoke']){
  const geo=rig.body.getObjectByName(key);
  const count=geo.geometry.morphAttributes.position.length;
  assert.equal(geo.morphTargetDictionary.Bend_R,0);
  assert.equal(geo.morphTargetDictionary.Bend_L,1);
  assert(count>=2);
  if(rig.entry.original&&rig.lod==='original'||key==='Trousers')assert.equal(count,2);
  else if(rig.lod!=='original')assert(count>=8,'missing shoulder and elbow responses');
  assert.equal(geo.geometry.morphAttributes.normal.length,count);
  assert.equal(geo.morphTargetInfluences.length,count);
  assert(geo.morphTargetInfluences.every(Number.isFinite));
 }
}
const from=now();
for(const entry of V4_LIST){
 const mark=now();
 const model=createOperator(scene,{actor:entry.index},0,0,null,{lod:'near'});
 const row={id:entry.id,tiers:[]};rows.push(row);
 try{
  await model.ready;
  assert.equal(model.rig.entry,entry);row.initMs=now()-mark;
  assertRig(model);
  model.root.position.set(-3,.13,-5);model.root.rotation.y=1.012;
  for(const move of V4_ACTIONS){
   const phase=.378;
   model.update(0,{clip:move.name,phase});
   assert.equal(model.pose.name,move.name);
   assert.equal(model.pose.phase,phase);
   assertRig(model);
   const m=model.metrics();
   assert.equal(m.visible,move.armed,move.name);
   assert(model.getMuzzle(v).toArray().every(Number.isFinite));
  }
  row.actions=V4_ACTIONS.length;
  model.update(0,{clip:'Rifle_Walk',phase:.61});
  const head=model.rig.bones.Head,gun=model.rig.gun,gunTip=model.getMuzzle().clone();
  const orig=head.getWorldPosition(new Vector3());
  for(const lod of ['near','mid','far','original','near']){
   const t=now();
   await model.setLOD(lod);
   row.tiers.push({lod,swapMs:now()-t,triangles:model.metrics().visibleTriangles});
   assertRig(model);
   assert.equal(model.rig.lod,lod);
   assert.equal(model.rig.bones.Head,head);
   assert.equal(model.rig.gun,gun);
   assert.equal(model.pose.phase,.61);
   assert(model.getMuzzle(v).distanceTo(gunTip)<1e-6);
   assert(head.getWorldPosition(v).distanceTo(orig)<1e-6);
  }
  console.log(entry.id,'actions',row.actions,'triangles',row.tiers.map(t=>t.triangles));
 }catch(error){
  errors.push({id:entry.id,error:error.stack});console.error(entry.id,error.stack);
 }finally{model.dispose();model.dispose()}
}
// Dispose while decode is pending and deliberately issue stale requests.
const jobs=[];
for(let i=0;i<60;i++){
 const model=createV4Actor(scene,{actor:i%15},i%6,0,null,{lod:'far'});
 jobs.push(model.ready,model.setLOD('near'),model.setLOD('original'),model.setLOD('mid'));
 model.dispose();
}
await Promise.all(jobs);
assert.equal(scene.children.length,0);
const zero=new Vector3();
camera.position.z=15;
assert.equal(projectedLOD(camera,zero,'far',3),'far');
camera.fov=14;camera.updateProjectionMatrix();
assert.equal(projectedLOD(camera,zero,'far',3),'near');
camera.fov=72;camera.position.z=5.5;camera.updateProjectionMatrix();
assert.equal(projectedLOD(camera,zero,'near',3),'near');
assert.equal(projectedLOD(camera,zero,'mid',3),'mid');
report.cached={assets:v4Stats(),wardrobe:wardrobeStats()};
assert.equal(report.cached.assets.refs,0);assert.equal(report.cached.wardrobe.refs,0);
disposeIdleWardrobe();disposeIdleV4();
report.after={assets:v4Stats(),wardrobe:wardrobeStats()};
report.elapsedMs=now()-from;
await writeFile(dir+'/integration.json',JSON.stringify(report,null,2));
assert.equal(report.after.assets.bytes+report.after.wardrobe.bytes,0);
assert.deepEqual(errors,[]);
console.log(rows.length+' actors, '+V4_ACTIONS.length+' poses, 4 tiers, 240 concurrent load/dispose requests, 0 retained cache bytes.');
