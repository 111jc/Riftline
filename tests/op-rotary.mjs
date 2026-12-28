// CPU-only projection and moving-geometry regression. All coordinates are
// measured on the unmodified gameplay camera, including live quality swaps.
import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera,Vector3} from 'three';
import {createArms,setOperatorQuality} from '../src/operators.js';
import {muzzleInWorld} from '../src/muzzle.js';
import {Effects} from '../src/effects.js';
import {weapons} from '../src/op-weapons.js';
import {checkRotary} from './op-bore-check.mjs';

const scene=new Scene(),hands=new Scene(),arms=createArms(hands),spec=weapons[111];
const camera=new PerspectiveCamera(73,16/9,.038,510),handCamera=new PerspectiveCamera(60,16/9,.012,5);
const effects=new Effects(scene,hands,camera,{quality:3});
const point=new Vector3(),projected=new Vector3(),axis=new Vector3(),front=new Vector3(0,0,1);
let count=0,vertices=0,minRadius=Infinity,maxProjectionError=0;
for(const quality of [0,1,2,3,4,5]){
  setOperatorQuality(quality);
  for(const optic of [0,1,2]){
    const seen=new Set();
    arms.set(111,quality,[0,0,0,0,optic]);
    const support=arms.root.getObjectByName('Support | field watch');
    const trigger=arms.root.getObjectByName('Trigger | grip');
    let ammo=180,active=-1,flashes=0;
    for(let i=0;i<108;i++){
      const ads=Math.max(0,Math.min(1,(i-24)/60));
      const state={time:i/60,ads,ammo,stock:100,speed:.47,strafe:Math.sin(i*.085)*.43,
        swayX:.23*Math.sin(i*.09),swayY:.19*Math.sin(i*.068),recoil:Math.exp(-(1+i%3)*13/60)};
      arms.update(1/60,state);
      // Mission.fire updates the pose a second time without moving the clock.
      if(i%3===0){
        effects.weapon(arms.muzzle,ads>.7,1.38,arms.boreDir);
        state.recoil=1;state.ammo=--ammo;
        arms.update(0,state);
      }
      effects.update(1/60);
      const port=checkRotary(arms,spec);
      if(i%3===0){
        // At 1200 RPM the next physical bore arrives every three 60 Hz
        // simulation steps. A fixed emitter can pass a radius check alone.
        if(active>=0)assert.equal(port,(active+1)%6,'skipped firing socket');
        active=port;seen.add(port);
      }else assert.equal(port,active,'flash jumped barrel between discharges');
      count++;
      camera.fov=73-26*ads;camera.position.set(.1,1.62,-5.3);
      camera.rotation.set(-.211,.272,-.083,'YXZ');
      camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
      point.copy(arms.muzzle).project(handCamera);
      muzzleInWorld(projected,arms.muzzle,handCamera,camera).project(camera);
      const error=Math.hypot((point.x-projected.x)*960,(point.y-projected.y)*540);
      maxProjectionError=Math.max(error,maxProjectionError);
      assert.ok(error<.001);
      if(effects.jets.visible){
        flashes++;
        assert.ok(effects.jets.position.distanceTo(arms.muzzle)<1e-7);
        axis.copy(front).applyQuaternion(effects.jets.quaternion);
        assert.ok(axis.distanceTo(arms.boreDir)<1e-6);
      }
      if(i%4!==0)continue;
      for(const mesh of [support,support.children[0],trigger,trigger.children[0]]){
        // getVertexPosition evaluates the active morph targets, rather than
        // inspecting an unused rest mesh or the hand pivot alone.
        for(let j=0;j<mesh.geometry.attributes.position.count;j+=9){
          mesh.getVertexPosition(j,point);point.applyMatrix4(mesh.matrixWorld);
          if(point.z>-.012)continue;
          point.project(handCamera);vertices++;
          minRadius=Math.min(minRadius,Math.hypot(point.x*960,point.y*540));
        }
      }
    }
    assert.equal(seen.size,6,'all firing sockets must participate');
    assert.ok(flashes>=36,'missing visual feedback at discharge');
  }
}
assert.ok(minRadius>180,'support arm obscures the reticle');
assert.ok(vertices>500000);
arms.dispose();effects.dispose();
console.log({rotaryPoses:count,vertices,minRadius,maxProjectionError});
