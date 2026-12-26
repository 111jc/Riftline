import assert from 'node:assert/strict';
import {PerspectiveCamera,Raycaster,Scene,Vector3} from 'three';
import {createFleet,createProp,setFleetQuality} from '../src/fleet.js';
import {buildPhysics} from '../src/field-physics.js';
import {createField} from '../src/field.js';

const finite=(v)=>assert.ok(v.toArray().every(Number.isFinite));
function run(fleet,car,frames,input={},fx=()=>{}){
  for(let i=0;i<frames;i++)fleet.update(1/60,car,input,fx);
  if(car){finite(car.pos);finite(car.muzzle);finite(car.velocity);}
}
function openGround(){
  const scene=new Scene(),field=buildPhysics(72,()=>0);
  field.vehicles=[[0,32,0],[-14,32,0],[15,32,0]];
  return {f:createFleet(scene,field),scene,field};
}

// Test meshes, movement, steering, damage and teardown against a synthetic
// obstacle course before checking the actual spawn locations on both maps.
{
  const {f,scene,field}=openGround();
  const [truck,quad,heli]=f.cars;
  const events=new Set(),fx=(p,n,k)=>{finite(p);finite(n);events.add(k);};
  field.add(0,2,11,13,4,.15);
  field.add(15,12,32,10,.5,10);
  for(const c of f.cars){
    const camera=new PerspectiveCamera(70,1,.05,200);
    c.root.updateMatrixWorld(true);camera.position.set(0,0,-55);camera.updateMatrixWorld(true);
    c.lod.update(camera);assert.equal(c.lod.getCurrentLevel(),1);
    camera.position.copy(c.pos);camera.updateMatrixWorld(true);
    c.lod.update(camera);assert.equal(c.lod.getCurrentLevel(),0);
    const snap=f.closest(c,c.pos.x,c.pos.z-10);
    assert.equal(snap.z,c.pos.z-c.half);
    for(let j=0;j<80;j++){
      const dir=j*2.399963;
      const origin=c.pos.clone().add(new Vector3(6*Math.cos(dir),j%5,6*Math.sin(dir)));
      const v=c.pos.clone().add(new Vector3(Math.cos(j*.41),c.height*(j%9)/9,1.4*Math.sin(j*.83))).sub(origin).normalize();
      const test=f.ray(c,origin,v,80);
      const check=new Raycaster(origin,v,.002,80).intersectObjects(c.targets.filter(m=>m.visible),false)[0];
      assert.ok(Math.abs((test?.dist??80)-(check?.distance??80))<.0005,'BVH hit distance');
      if(test){assert.ok(test.normal.dot(v)<.0001);assert.equal(test.target,c);finite(test.point);}
    }
  }
  run(f,truck,180,{forward:1,fire:true},fx);
  assert.ok(truck.pos.z>=11+truck.half+truck.radius&&truck.pos.z<14);
  assert.ok(truck.hp<truck.maxHp&&events.has('metal')&&events.has('dirt'));
  run(f,truck,90,{forward:-1},fx);assert.ok(truck.pos.z>17&&truck.speed<0);
  run(f,truck,37,{brake:true},fx);assert.equal(truck.speed,0);
  run(f,quad,52,{forward:1,strafe:1,yaw:1,pitch:-.2},fx);
  assert.ok(quad.yaw<-.64&&quad.pos.x>-13.9&&quad.rider.visible);
  run(f,heli,150,{ascend:1},fx);
  assert.ok(!quad.rider.visible&&heli.rpm>.98);
  assert.ok(heli.pos.y>=8&&heli.pos.y+heli.height<=11.751,'ceiling');
  run(f,heli,80,{ascend:0});const hold=heli.pos.y;run(f,heli,60,{});
  assert.ok(Math.abs(heli.pos.y-hold)<.015);
  run(f,heli,104,{forward:1,yaw:Math.PI/2},fx);assert.ok(heli.pos.x<4);
  run(f,heli,160,{ascend:1});assert.ok(heli.pos.y<=23.5&&heli.pos.y>20);
  heli.hp=0;run(f,null,180,{},fx);
  assert.ok(heli.dead&&heli.grounded&&heli.pos.y===0&&!heli.rotor.visible&&events.has('smoke'));
  f.dispose();assert.equal(scene.children.length,0);
}
for(const key of ['supply','c4','grenade','terminal','barrel','drone','beacon']){
  const a=createProp(key),b=createProp(key);
  assert.notEqual(a,b);a.userData.update?.(1.7);
  a.traverse(m=>{
    if(!m.geometry)return;
    for(const attribute of Object.values(m.geometry.attributes))assert.ok(attribute.array.every(Number.isFinite));
    assert.ok(m.geometry.index.array.every(i=>i<m.geometry.attributes.position.count));
  });
}
{
  const {f,scene}=openGround(),cam=new PerspectiveCamera(70,1,.05,250);
  const crate=createProp('supply'),barrel=createProp('barrel');
  scene.add(crate,barrel);
  const renderables=(obj,d)=>{
    scene.updateMatrixWorld(true);
    cam.position.copy(obj.position);cam.position.z+=d;cam.position.y+=1.5;cam.updateMatrixWorld(true);
    let count=0;
    obj.traverseVisible(m=>{
      if(m.isLOD)m.update(cam);
      if(m.isMesh)count+=m.geometry.index.count/3;
    });
    return count;
  };
  const low=[];
  for(const grade of [0,1,2,3,4,5,1,5]){
    assert.equal(setFleetQuality(grade),grade);
    const {cars}=f;
    const truck=renderables(cars[0].root,4),drum=renderables(barrel,2),box=renderables(crate,2);
    if(!grade)low.push(truck,drum,box);
    if(grade<3)assert.deepEqual([truck,drum,box],low);
    else{
      assert.ok(truck>low[0]&&drum>low[1]&&box>low[2]);
      assert.ok(renderables(cars[0].root,125)<1100);
    }
    run(f,cars[1],4,{strafe:.73,forward:1,yaw:.3});
    renderables(cars[1].root,3);
    const headset=cars[1].root.getObjectByName('Operator equipment');
    assert.equal(!!headset?.visible,grade>=4);
    crate.userData.open(.5);
    assert.ok(Math.abs(crate.getObjectByName('Hinged lid').rotation.x+.805)<.001);
  }
  scene.traverse(m=>{
    if(!m.geometry)return;
    for(const attribute of Object.values(m.geometry.attributes))assert.ok(attribute.array.every(Number.isFinite),m.name);
  });
  f.dispose();setFleetQuality(1);
}
for(const id of [0,1]){
  const s=new Scene(),field=createField(s,id),f=createFleet(s,field);
  const [truck,quad,heli]=f.cars;
  for(const c of [truck,quad]){
    const origin=c.pos.clone();
    run(f,c,65,{forward:1,yaw:c.yaw});
    assert.ok(c.pos.distanceTo(origin)>2.5,field.name+' spawn blocked');
  }
  run(f,heli,90,{ascend:1,yaw:heli.yaw});assert.ok(heli.pos.y>5);
  run(f,heli,90,{forward:1,ascend:1,yaw:0});assert.ok(heli.pos.z<45);
  f.dispose();field.dispose();
  console.log(field.name,'spawn, driving and takeoff passed');
}
console.log('Fleet geometry, 240 precise hit tests, collision, braking, steering, flight, wreck and teardown passed.');
