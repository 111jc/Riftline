// Probe arena preloading without a GPU. Geometry is generated from source in
// Node. The browser test separately exercises the packed production archive.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {Scene,PerspectiveCamera} from 'three';
import '../tools/v4/node-assets.mjs';
import {installOperators} from '../src/v4/bridge.js';
import {createV4Actor} from '../src/v4/actor.js';
import {v4Stats,disposeIdleV4} from '../src/v4/assets.js';
import {wardrobeStats,disposeIdleWardrobe} from '../src/v4/wardrobe.js';
import {V4_IDS} from '../src/v4/catalog.js';
import {gunCacheStats} from '../src/op-weapons.js';
import {setOperatorQuality} from '../src/op-quality.js';
import {ReplicaRoster} from '../src/net/replica.js';
import {Arena} from '../src/net/arena.js';
import {buildPhysics} from '../src/field-physics.js';
const levels=[{level:0,size:1},{level:2,size:8},{level:4,size:8}];
const results=[];
function game(){
 const scene=new Scene(),camera=new PerspectiveCamera(72,16/9,.05,250);
 const field=Object.assign(buildPhysics(55,()=> 'dirt'),{
  bound:55,teams:[[[0,5]],[[4,-5]]],sites:[[0,0],[10,0],[20,0]]});
 const arena=new Arena({mode:4,field,hz:30,teamSize:8});
 const director=new ReplicaRoster();
 camera.position.set(0,1.62,5);
 return {scene,camera,arena,field,director,index:43,rules:arena.rules,profile:{quality:2,actor:0}};
}
function stats(){
 const assets=v4Stats(),wardrobe=wardrobeStats(),guns=gunCacheStats();
 return {refs:assets.refs,wardrobe:wardrobe.refs,heads:wardrobe.faces?.heads||0,
  guns:guns.active,arrays:assets.bytes+wardrobe.bytes,owned:guns.ownedBytes};
}
async function clean(g){
 g.director.dispose();g.arena.dispose();await Promise.resolve();
 disposeIdleWardrobe();disposeIdleV4();
 assert.equal(g.scene.children.length,0);
 assert.deepEqual(stats(),{refs:0,wardrobe:0,heads:0,guns:0,arrays:0,owned:0});
}
{
 const g=game();await g.director.prepared.stage(g,8);assert.equal(g.scene.children.length,0);await clean(g);
}
installOperators(createV4Actor);
{
 const g=game(),stage=g.director.prepared.stage(g,8);
 g.director.dispose();await stage;g.director.prepared.unstage();
 await clean(g);
}
for(const {level,size} of levels){
 setOperatorQuality(level);
 const g=game(),d=g.director,prepare=d.prepared;
 g.profile.quality=level;
 try{
  const start=performance.now();await prepare.stage(g,size);
  const stageMs=performance.now()-start;
  assert.equal(d.players.size,0);assert.equal(d.actors.length,0);
  assert.equal(g.arena.players.size,0);
  assert.equal(g.scene.children.length,prepare.spares.size+prepare.samples.length);
  const reserve=new Map(prepare.spares);
  const stageUsage=stats();
  prepare.unstage();
  assert.equal(g.scene.children.length,0);
  const warmUsage=stats();
  const peer=g.arena.join('self');
  for(let i=0;i<size*2-1;i++){
   const p=g.arena.join('client'+i,{actor:i,primary:(i*11)%164});
   p.spawn((i-7)*1.04,-2.4);
  }
  g.arena.step();
  const full=g.arena.snapshot(peer.id);
  assert.equal(full.actors.length,size*2-1);
  const entered=performance.now();d.receive(g,full);await d.whenReady();
  d.tick(1/60,g.arena.time);
  await Promise.all(d.actors.map(e=>e.model.pending));
  const projectionMs=performance.now()-entered;
  let reused=0;
  for(const e of d.actors){
   assert.equal(e.model.rig.entry.id,V4_IDS[e.state.actor]);
   assert.equal(e.model.root.userData.weapon,e.state.weapon);
   assert.equal(e.model.root.userData.team,e.state.team);
   assert.equal(e.model.root.parent,g.scene);
   assert.equal(e.model.metrics().id,e.state.weapon);
   if(reserve.has(e.state.actor)){
    assert.equal(e.model,reserve.get(e.state.actor));reused++;
   }
  }
  if(size===8)assert.equal(reused,15);
  prepare.release();
  assert.equal(prepare.spares.size,0);assert.equal(stats().refs,size*2-1);
  results.push({level,size,reused,stageMs,projectionMs,stageUsage,warmUsage,active:stats()});
 }finally{await clean(g)}
}
await mkdir('tests/v4-output/net',{recursive:true});
await writeFile('tests/v4-output/net/entry.json',JSON.stringify({results,after:stats()},null,2)+'\n');
console.table(results.map(({level,size,reused,stageMs,projectionMs,warmUsage,active})=>({
 level,size,reused,stageMs:Math.round(stageMs),projectionMs:Math.round(projectionMs),
 reserveMiB:+(warmUsage.arrays/1048576).toFixed(1),liveMiB:+(active.arrays/1048576).toFixed(1)
})));
