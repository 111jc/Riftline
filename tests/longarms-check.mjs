import assert from 'node:assert/strict';
import * as T from 'three';
import {longarms} from '../src/op-longarms.js';
import {weapons,gunGeometry,createGun} from '../src/op-weapons.js';
import {createArms} from '../src/op-arms.js';
import {setOperatorQuality} from '../src/op-quality.js';

const ids=Object.keys(longarms).map(Number);
assert.deepEqual(ids,[15,16,17,18,19,26,27,28,29]);
const counts=[];
const forward=new T.Vector3(0,0,-1);
const meshMaterial=new T.MeshBasicMaterial({side:T.DoubleSide});
for(const id of ids){
  const s=weapons[id],tiers=[];
  assert.ok(s.end<s.hand&&s.hand<s.front&&s.muzzle<s.end);
  for(const tier of [0,1,2]){
    const parts=gunGeometry(id,tier);
    const list=Object.values(parts);
    for(const part of ['body','mag','bolt','optic'])assert.ok(parts[part]?.index?.count>18);
    assert.equal(!!parts.pump,id===28);
    for(const g of list){
      const n=g.attributes.position.count;
      assert.ok(g.index.array.every(i=>i>=0&&i<n));
      assert.ok(g.attributes.gear.count===n&&g.attributes.uv.count===n);
      for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite));
    }
    const b=parts.body.boundingBox;
    assert.ok(Math.abs(s.muzzle-b.min.z*1000)<=2.2,s.name+' muzzle position');
    const group=list.map(g=>new T.Mesh(g,meshMaterial));
    for(const [x,y] of [[0,0],[.26,0],[-.26,0],[0,.26],[0,-.26]]){
      const o=new T.Vector3(x*s.radius*.001,(s.sight+y*s.radius)*.001,s.adsZ*.001);
      const ray=new T.Raycaster(o,forward,0,2);
      assert.equal(ray.intersectObjects(group,false).length,0,s.name+' sight line');
    }
    const triangles=list.reduce((sum,g)=>sum+g.index.count/3,0);
    assert.ok(triangles<60000);tiers.push(triangles);
  }
  assert.ok(tiers[0]<tiers[1]&&tiers[1]<tiers[2],s.name+' progressive geometry');
  counts.push([s.name,...tiers]);
}
const scene=new T.Scene(),arms=createArms(scene);
for(const id of ids){
  arms.set(id,id%8);
  for(const level of [0,3,5,1]){
    setOperatorQuality(level);
    for(const reload of [0,.21,.4,.67,.86,1]){
      arms.update(1/60,{time:41+reload,reload,ads:reload===0?1:0,ammo:4});
      assert.ok(arms.muzzle.toArray().every(Number.isFinite));
      if(id===28){
        const cover=arms.root.getObjectByName('pump');
        const {min,max}=cover.geometry.boundingBox;
        cover.updateMatrix();
        const seam=new T.Vector3(0,min.y,min.z);
        const catchPoint=new T.Vector3(0,min.y,max.z);
        if(reload===.4){
          // Longer lids need less angular travel. Check the physical lift
          // and hinge contact instead of assuming a fixed opening angle.
          assert.ok(cover.rotation.x<0,'cover opens upwards');
          assert.ok(seam.distanceTo(seam.clone().applyMatrix4(cover.matrix))<.012,'cover detached from hinge');
          assert.ok(catchPoint.clone().applyMatrix4(cover.matrix).y-catchPoint.y>.13,'belt latch clearance');
        }else if(reload===1){
          assert.ok(Math.abs(cover.rotation.x)<1e-6&&cover.position.length()<1e-6,'cover seated');
        }
      }
    }
  }
  const view=createGun(id);
  assert.equal(view.getObjectByName('mag').visible,id!==26);
  view.userData.dispose();
}
arms.dispose();meshMaterial.dispose();
console.table(counts);
console.log('Nine models, 27 geometry sets, 135 clear sight rays and complete rig changes passed.');
