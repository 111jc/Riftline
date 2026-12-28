import assert from 'node:assert/strict';
import * as T from 'three';
import {createArms,createEnemy,createGun,createLegs,setOperatorQuality} from '../src/operators.js';
import {weapons} from '../src/op-weapons.js';
import {checkRotary} from './op-bore-check.mjs';

const scene=new T.Scene(),arms=createArms(scene),legs=createLegs(scene);
const camera=new T.PerspectiveCamera(72,16/9,.012,200);
let maxTriangles=0;
for(let index=0;index<weapons.length;index++){
  const model=createGun(index,(index+1)%8);
  scene.add(model);
  const box=new T.Box3().setFromObject(model,true),size=box.getSize(new T.Vector3());
  assert.ok(size.z>.14&&size.z<1.7&&size.y>.125,model.name+' dimensions '+size.toArray());
  let triangles=0;
  model.traverse(node=>{
    if(!node.isMesh)return;
    triangles+=node.geometry.index.count/3;
    for(const attr of Object.values(node.geometry.attributes))assert.ok(attr.array.every(Number.isFinite));
  });
  maxTriangles=Math.max(maxTriangles,triangles);
  model.userData.dispose();
  for(let skin=0;skin<8;skin++){
    arms.set(index,skin);
    for(let i=0;i<30;i++){
      const f=i/29,state={time:5*f,ads:f,speed:1-f,
        pitch:-1.53,forward:1,strafe:0,crouch:0,slide:0,reload:skin===1?f:0,
        recoil:skin===2&&i%6===0?1:0,inspect:skin===3?f:0,stock:70,ammo:skin===4?0:5};
      arms.update(1/60,state);legs.update(1/60,state);
      assert.ok(arms.muzzle.toArray().every(Number.isFinite));
      assert.ok(Math.abs(arms.boreDir.length()-1)<1e-6);
      if(weapons[index].rotary)checkRotary(arms,weapons[index]);
    }
    if(weapons[index].rotary)checkRotary(arms,weapons[index],{ads:true});
    else assert.ok(Math.abs(arms.muzzle.x)<1e-6,model.name+' ADS centre');
    arms.root.updateMatrixWorld(true);
    arms.root.traverse(node=>assert.ok(node.matrixWorld.elements.every(Number.isFinite),model.name+' transform'));
  }
  if(weapons[index].scope!=='marksman'){
    const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,-1),.012,1.66);
    const blocked=ray.intersectObject(arms.root,true).filter(h=>h.object.visible&&h.object.name!=='Illuminated reflex collimator');
    assert.equal(blocked.length,0,model.name+' optics blocked by '+blocked.map(h=>h.object.name+' at '+h.distance.toFixed(3)).join(','));
  }
}
arms.dispose();legs.dispose();
for(let kind=0;kind<3;kind++){
  const actor=createEnemy(scene,kind),mesh=actor.root.children[0];
  assert.ok(mesh.isSkinnedMesh);
  actor.root.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(actor.root,true);
  assert.ok(bounds.max.y>1.76&&bounds.max.y<1.83);
  assert.ok(Math.abs(bounds.min.y)<.01);
  const near=mesh.geometry.index.count/3;
  const mock={getRenderTarget:()=>null};
  camera.position.z=50;mesh.onBeforeRender(mock,scene,camera);
  assert.ok(mesh.geometry.index.count/3<near*.5);
  camera.position.z=4;mesh.onBeforeRender(mock,scene,camera);
  assert.equal(mesh.geometry.index.count/3,near);
  for(let i=0;i<=60;i++){
    actor.update(1/60,{time:i/60,speed:i<30?1:0,death:Math.max(0,(i-30)/30)});
    assert.ok(actor.getMuzzle().toArray().every(Number.isFinite));
  }
  assert.ok(actor.getMuzzle().y<.12);
  actor.dispose();
}
assert.equal(scene.children.length,0);
console.log(weapons.length+' firearms, '+8*weapons.length+' finishes, 3 enemy rigs, LOD, motion and disposal passed. Max weapon triangles:',maxTriangles);
const hands=createArms(scene),body=createLegs(scene),enemy=createEnemy(scene,0),showcase=createGun(2,5);
scene.add(showcase);
const mesh=enemy.root.children[0],target=new T.WebGLRenderTarget(64,36,{type:T.HalfFloatType});
const offscreen={getRenderTarget:()=>target};
const sizes=[];
for(const quality of [0,1,2,3,4,5,1,5]){
  setOperatorQuality(quality);
  camera.position.z=72;mesh.onBeforeRender(offscreen,scene,camera);
  const far=mesh.geometry.index.count;
  camera.position.z=21;mesh.onBeforeRender(offscreen,scene,camera);
  const medium=mesh.geometry.index.count;
  camera.position.z=4;mesh.onBeforeRender(offscreen,scene,camera);
  assert.ok(mesh.geometry.index.count>far*2);
  if(quality===5)assert.ok(medium>far&&medium<mesh.geometry.index.count);
  hands.update(.016,{speed:1,time:24,nearWall:1});
  const blocked=hands.muzzle.clone();
  hands.update(.016,{speed:1,time:24,nearWall:0});
  assert.ok(blocked.distanceTo(hands.muzzle)>.075);
  let triangles=0;
  hands.root.traverse(n=>{if(n.isMesh)triangles+=n.geometry.index.count/3});
  sizes.push(triangles);
  scene.traverse(n=>{
    if(n.geometry?.attributes?.gear){
      assert.ok(n.geometry.attributes.position.array.every(Number.isFinite));
      assert.ok(n.geometry.attributes.normal.array.every(Number.isFinite));
    }
  });
}
assert.ok(sizes[0]===sizes[1]&&sizes[2]>sizes[1]&&sizes[4]>sizes[3]&&sizes[5]===sizes[7]&&sizes[6]===sizes[1]);
showcase.userData.dispose();hands.dispose();body.dispose();enemy.dispose();target.dispose();
assert.equal(scene.children.length,0);
console.log('Six quality levels, live changes, half-float LOD and near-wall pose passed.',sizes);
