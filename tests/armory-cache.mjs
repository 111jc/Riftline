import {strict as assert} from 'node:assert';
import {Scene} from 'three';
import {gunGeometry,buildGun,createGun,weapons,gunCacheStats} from '../src/op-weapons.js';
import {finish} from '../src/op-finish.js';
import {setOperatorQuality} from '../src/op-quality.js';
import {createArms} from '../src/op-arms.js';
import {gearTier} from '../src/op-quality.js';

const stats=gunCacheStats;
const empty=[0,0,0,0,0],kit=[2,2,3,1,3];
const samples=[];
function check(n){
  const s=stats();
  assert.equal(s.active,n);assert.equal(s.users,n);
  assert.ok(s.ownedBytes>=0);
  assert.ok(s.bytes<=s.cpuBudget);
  assert.ok(s.resident<=s.gpuBudget);
  if(n===0)assert.equal(s.ownedBytes,0);
  return s;
}
for(const q of [0,3,5]){
  setOperatorQuality(q);
  const scene=new Scene(),hands=createArms(scene);
  // A character and the range may use the same mesh simultaneously.
  const actor=createGun(43,2),receiver=actor.getObjectByName('body').geometry;
  let evicted=0;
  receiver.addEventListener('dispose',()=>evicted++);
  scene.add(actor);
  const annotated=finish();
  const x=buildGun(0,annotated,[0,0,0,0,1]);
  const y=buildGun(0,annotated,empty);
  assert.equal(x.body.geometry,y.body.geometry);
  x.release();x.release();annotated.dispose();annotated.dispose();check(2);
  let built;
  for(let pass=0;pass<4;pass++){
    const start=performance.now(),now=stats();
    for(const w of weapons){
      hands.set(w.id,(pass+w.id)%8,pass%2?kit:empty);
      hands.update(.013,{time:pass+1,ammo:w.capacity});
      const basis=check(2);
      const preview=createGun(w.id,1,pass%2?empty:kit);
      const seen=preview.getObjectByName('body').geometry;
      assert.equal(seen.attributes.position.array.constructor,Float32Array);
      const plain=gunGeometry(w.id,gearTier(q));
      assert.ok(plain.body.attributes.gear.isFloat16BufferAttribute);
      if(pass%2===0)assert.equal(plain.body,hands.root.getObjectByName('body').geometry);
      const extra=gunGeometry(w.id,gearTier(q),kit);
      if(extra!==plain){extra.dispose();extra.dispose();}
      check(3);preview.userData.dispose();preview.userData.dispose();
      const after=check(2);
      assert.equal(after.ownedBytes,basis.ownedBytes);
      assert.equal(evicted,0);
    }
    const end=stats();
    samples.push({q,pass,ms:Math.round(performance.now()-start),builds:end.builds-now.builds,
      hits:end.hits-now.hits,entries:end.entries,cpuMiB:+(end.bytes/1048576).toFixed(1),gpuMiB:+(end.resident/1048576).toFixed(1)});
    if(pass===0)built=end.builds;
    else assert.equal(end.builds,built,'all resolved meshes should remain CPU-resident on a single quality tier');
  }
  actor.userData.dispose();
  hands.dispose();
  await Promise.resolve();
  assert.equal(evicted,1);
  assert.equal(scene.children.length,0);
  const parked=check(0);assert.equal(parked.resident,0);
  // A change of quality after teardown must not revive any lost rig.
  setOperatorQuality(q===0?5:0);
  assert.equal(stats().builds,parked.builds);
}
console.table(samples);
console.log('Weapon leases, pinned users, quality callbacks and idle GPU release passed.');
