import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera,Vector3} from 'three';
import {mkdir,writeFile} from 'node:fs/promises';
import {V4_LIST} from '../src/v4/catalog.js';
import {viewGeometryStats} from '../src/v4/firstperson.js';
import {createArms} from '../src/op-arms.js';
import {createMeleeModel,Melee} from '../src/melee.js';
import {weapons,gunCacheStats} from '../src/op-weapons.js';
import {setOperatorQuality} from '../src/op-quality.js';
import {checkRotary} from './op-bore-check.mjs';
import {muzzleInWorld} from '../src/muzzle.js';

const scene=new Scene(),eye=new PerspectiveCamera(73,16/9,.038,510),hands=new PerspectiveCamera(60,16/9,.012,5);
const p=new Vector3(),q=new Vector3(),gun=weapons.find(w=>w.rotary);
const report={gun:gun.name,projection:[1920,1080],poses:0,shots:0,sampledVertices:0,
  minRadiusPx:Infinity,maxProjectionErrorPx:0,qualityChanges:0,perKit:[]};
const outputs='tests/v4-output/firstperson';
await mkdir(outputs,{recursive:true});
for(const {id,index:actor} of V4_LIST){
  const appearance={actor},a=createArms(scene,appearance),second=createArms(scene,appearance);
  const m=new Melee(scene,appearance),preview=createMeleeModel(0,0,appearance);
  scene.add(preview);
  const [left,right]=a.root.children;
  const entry={id,minRadiusPx:Infinity,retired:0};
  report.perKit.push(entry);
  try{
    let oldTier;
    for(const quality of [0,1,2,3,4,5,1]){
      const before=left.children[0].geometry,old=entry.retired;
      if(oldTier!==undefined&&oldTier!==Math.floor(quality/2)){
        before.addEventListener('dispose',()=>entry.retired++);
      }
      setOperatorQuality(quality);report.qualityChanges++;
      if(oldTier!==undefined&&oldTier!==Math.floor(quality/2)){
        assert.equal(entry.retired,old+1,'stale quality tier');
      }
      oldTier=Math.floor(quality/2);
      // Simultaneous gun, melee rig, second gun and armoury preview must
      // never dispose one another's active vertex buffers.
      const parts=viewGeometryStats();
      assert.equal(parts.length,3);
      assert.equal(parts.find(x=>x.key.startsWith('sleeves/')).users,3);
      assert.equal(parts.find(x=>x.key.startsWith('grip/')).users,2);
      assert.equal(parts.find(x=>x.key.startsWith('melee/')).users,2);
      for(const [i,h] of [left,right].entries()){
        assert.equal(h.geometry,second.root.children[i].geometry);
        assert.equal(h.children[0].geometry,m.hands.limbs[i].arm.geometry);
        assert.equal(m.hands.limbs[i].hand.geometry,preview.children[i].geometry);
        assert.equal(preview.children[i].material.userData.viewKit,id);
      }
      for(const optic of [0,1,2]){
        a.set(gun.id,quality,[0,0,0,0,optic]);
        let ammo=180,last=-1;
        const seen=new Set();
        for(let i=0;i<108;i++){
          const ads=Math.max(0,Math.min(1,(i-24)/60));
          const state={time:i/60,ads,ammo,stock:100,speed:.47,strafe:Math.sin(i*.085)*.43,
            swayX:.23*Math.sin(i*.09),swayY:.19*Math.cos(i*.068),recoil:Math.exp(-(1+i%3)*13/60)};
          a.update(1/60,state);
          if(i%3===0){state.recoil=1;state.ammo=--ammo;a.update(0,state)}
          const port=checkRotary(a,gun);
          if(i%3===0){
            if(last!==-1)assert.equal(port,(last+1)%6,'skipped rotary bore');
            seen.add(port);last=port;report.shots++;
          }else assert.equal(port,last,'rotary flash changed bore between shots');
          report.poses++;
          eye.fov=73-26*ads;eye.position.set(.1,1.62,-5.3);
          eye.rotation.set(-.211,.272,-.083,'YXZ');eye.updateProjectionMatrix();eye.updateMatrixWorld(true);
          p.copy(a.muzzle).project(hands);
          muzzleInWorld(q,a.muzzle,hands,eye).project(eye);
          const error=Math.hypot((p.x-q.x)*960,(p.y-q.y)*540);
          report.maxProjectionErrorPx=Math.max(report.maxProjectionErrorPx,error);
          assert.ok(error<.001,'muzzle projection');
          if(i%4)continue;
          for(const mesh of [left,right,left.children[0],right.children[0]]){
            for(let j=0;j<mesh.geometry.attributes.position.count;j+=9){
              mesh.getVertexPosition(j,p);p.applyMatrix4(mesh.matrixWorld);
              if(p.z>-.012)continue;
              p.project(hands);report.sampledVertices++;
              entry.minRadiusPx=Math.min(entry.minRadiusPx,Math.hypot(p.x*960,p.y*540));
            }
          }
        }
        assert.equal(seen.size,6,'all six rotating firing points');
      }
    }
  }finally{
    a.dispose();m.dispose();
    assert.equal(viewGeometryStats().length,3);
    second.dispose();assert.equal(viewGeometryStats().length,1);
    preview.userData.dispose();assert.equal(viewGeometryStats().length,0);
    assert.equal(scene.children.length,0);
  }
  assert.ok(entry.minRadiusPx>180,id+' reticle');
  report.minRadiusPx=Math.min(report.minRadiusPx,entry.minRadiusPx);
}
setOperatorQuality(1);await Promise.resolve();
report.cacheAfter=gunCacheStats();
assert.equal(report.cacheAfter.active,0);assert.equal(report.cacheAfter.resident,0);
await writeFile(outputs+'/rotary.json',JSON.stringify(report,null,2));
console.log({...report,perKit:report.perKit.length});
