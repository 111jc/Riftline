import {testRig} from './v4-weapon-rig.mjs';
import {createMotion} from '../src/v4/motion.js';
import {weapons,gunCacheStats} from '../src/op-weapons.js';
import {Vector3,Matrix4} from 'three';
import {writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const test=await testRig('near'),{rig,weapon}=test,motion=createMotion(rig);
const point=new Vector3(),last=new Vector3(),muzzle=new Vector3();
const rows=[];
function minimum(){
  let lowest=Infinity;
  rig.gun.traverseVisible(n=>{
    if(!n.isMesh)return;
    const p=n.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      point.fromBufferAttribute(p,i).applyMatrix4(n.matrixWorld);
      lowest=Math.min(lowest,point.y);
    }
  });
  return lowest;
}
function step(state){
  weapon.restore();const pose=motion.update(1/60,state);weapon.update(1/60,state,pose);
  rig.root.updateMatrixWorld(true);return weapon.metrics();
}
for(const s of weapons){
  for(const kit of [null,[1,1,1,1,1]]){
    const initial=gunCacheStats();
    motion.reset();weapon.reset();weapon.setWeapon(s.id,1,kit);
    const elevation=kit?.087:0;
    rig.root.rotation.y=s.id*.86;
    rig.root.position.set(4,1.3,-2.79);
    let taps=0;
    const live={physical:true,armed:true,aiming:true,time:1.72,ammo:5,groundAt:()=>{taps++;return rig.root.position.y+elevation}};
    const start=step(live),node=rig.gun;
    assert.equal(start.visible,true);assert.equal(start.armed,true);
    last.fromArray(start.muzzle);
    let peak=0;
    const stable=gunCacheStats().active;
    const before=taps;
    for(let k=1;k<=45;k++){
      const s=step({physical:true,time:1.72+k/60,death:Math.min(k/39,1)});
      assert(s.dropped&&s.visible&&!s.armed);
      assert.equal(node,rig.gun);assert.equal(gunCacheStats().active,stable);
      muzzle.fromArray(s.muzzle);
      const d=muzzle.distanceTo(last);
      if(k===1)assert(d<1e-5,'first frame pop '+d);
      if(k>39)assert(d<1e-6,'settled weapon moved');
      peak=Math.max(peak,d);
      last.copy(muzzle);
    }
    assert.equal(taps-before,5);
    const ground=minimum()-rig.root.position.y-elevation;
    assert(Math.abs(ground-.004)<.002,'end contact '+s.id+' '+ground);
    const unarmed=step({clip:'Down',phase:.51,armed:false});
    assert(!unarmed.visible&&!unarmed.armed&&!unarmed.dropped);
    motion.reset();weapon.reset();
    const again=step(live);
    assert(again.visible&&again.armed&&!again.dropped);
    assert(muzzle.fromArray(again.muzzle).distanceTo(last)>.05);
    rows.push({id:s.id,name:s.name,kit,ground,peak});
  }
}
test.dispose();motion.dispose();
const cache=gunCacheStats();
assert(!cache.users&&!cache.active&&!cache.ownedBytes);
mkdirSync('tests/v4-output/weapon',{recursive:true});
writeFileSync('tests/v4-output/weapon/drop.json',JSON.stringify({rows,cache},null,2));
console.log(rows.length,'armed deaths + respawns, final floor gap mm',
  Math.min(...rows.map(r=>r.ground))*1000,Math.max(...rows.map(r=>r.ground))*1000,
  'max muzzle displacement / frame',Math.max(...rows.map(r=>r.peak)),cache);

