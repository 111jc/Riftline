import assert from 'node:assert/strict';
import {Group,Box3,Vector3,ShaderLib} from 'three';
import {park} from '../src/field-city-cars.js';
import {createMeshBuilder} from '../src/field-mesh.js';
import {buildPhysics} from '../src/field-physics.js';
import {makeSurfaces} from '../src/field-surface.js';
import {createDestruction} from '../src/field-break.js';

const surfaces=makeSurfaces(0,7);
const models=[
  ['sedan',1.92,4.56,1.49,1.121,-.131,6],
  ['taxi',1.92,4.56,1.67,1.121,.617,6],
  ['van',2.16,5.46,2.50,1.58,-1.413,3],
  ['bus',2.56,10.8,3.32,1.62,-2.045,18]
];
const center=new Vector3(18,0,21),up=new Vector3(0,1,0);
const counter={vehicles:0,windows:0,triangles:{}};
function scene(){
  const g=createMeshBuilder(surfaces.atlas.rects),root=new Group();
  const physics=buildPhysics(128,()=>0);
  return {g,root,surfaces,physics};
}
for(let turn=-1;turn<3;turn++){
  const yaw=turn*Math.PI/2;
  const delta=(x,y,z)=>new Vector3(x,y,z).applyAxisAngle(up,yaw);
  const point=(x,y,z)=>delta(x,y,z).add(center);
  for(const [kind,width,length,height,glassY,glassZ,panes] of models){
    const ctx=scene(),{g,root,physics}=ctx;
    const chassis=park(ctx,center.x,center.z,kind,yaw);
    const meshes=g.finish(root,surfaces.materials),bounds=new Box3();
    assert.equal(meshes.length,6);
    let triangles=0;
    for(const m of meshes){
      if(!m.name.endsWith('grime'))bounds.expandByObject(m);
      const {geometry}=m;
      for(const attribute of Object.values(geometry.attributes))assert.ok(attribute.array.every(Number.isFinite));
      assert.ok(geometry.index.array.every(i=>i<geometry.attributes.position.count));
      triangles+=geometry.index.count/3;
    }
    assert.ok(triangles<(kind==='bus'?4300:3300),kind+' triangle count '+triangles);
    counter.triangles[kind]=triangles;
    const size=bounds.getSize(new Vector3());
    assert.ok(Math.abs(bounds.min.y)<.001&&Math.abs(size.y-height)<.003);
    assert.ok(Math.abs(size.x-(turn%2?length:width))<.037);
    assert.ok(Math.abs(size.z-(turn%2?width:length))<.037);
    const glass=physics.boxes.filter(b=>b.kind==='glass');
    assert.equal(glass.length,panes);
    counter.vehicles++;counter.windows+=panes;
    const damage=createDestruction(root,physics,()=>{},surfaces.atlas,surfaces.bank.sandy_gravel_02);
    const dir=delta(1,0,0),start=point(-4,glassY,glassZ);
    const left=physics.ray(start,dir,9);
    assert.equal(left?.kind,'glass');
    assert.equal(damage.damage(left,34,dir),true);
    assert.equal(glass.filter(b=>b.dead).length,1);
    const right=physics.ray(start,dir,9);
    assert.equal(right?.kind,'glass');
    assert.ok(right.dist-left.dist>1.2);
    assert.equal(damage.damage(right,34,dir),true);
    assert.equal(physics.ray(start,dir,9),null);
    const person=point(-4,0,0);
    physics.move(person,dir.x*7,dir.z*7);
    assert.ok(person.clone().sub(center).dot(dir)<-1.15);
    const bumper=physics.ray(point(0,.565,-9),delta(0,0,1),12);
    assert.equal(bumper?.box,chassis);
    assert.equal(damage.damage(bumper,36,delta(0,0,1)),false);
    assert.ok(chassis.hp<chassis.maxHp&&chassis.hp>chassis.maxHp*.95);
    damage.blast(point(0,.433,0),3.5,715);damage.update(.016);
    assert.ok(physics.boxes.every(b=>b.dead));
    assert.ok(meshes.every(m=>!m.geometry.index.array.some(Boolean)),kind+' unsupported mesh');
    assert.equal(physics.floor(center.x,center.z,8,.17),0);
    assert.equal(damage.saveDamage().length,physics.boxes.length);
    damage.dispose();
    root.traverse(m=>m.geometry?.dispose());
  }
}
// In a single terrain sector, the number of draws is independent of traffic.
const fleet=scene();
for(let i=0;i<16;i++)park(fleet,10+i%4*13,12+Math.floor(i/4)*16,models[i%4][0],i*Math.PI/2);
const shared=fleet.g.finish(fleet.root,surfaces.materials);
assert.equal(shared.length,6);
for(const q of [0,1,2,5]){
  const shader={...ShaderLib.standard,uniforms:{}};
  surfaces.detail.q=q;
  surfaces.materials.trafficPaint.onBeforeCompile(shader);
  assert.equal(!!shader.uniforms.roadSpray,q>=2);
  assert.equal(shader.fragmentShader.includes('float roadDust'),q>=2);
  assert.equal(shader.vertexShader.includes('fleetPoint=position'),q>=2);
}
console.log({...counter,drawsFor16:shared.length});
