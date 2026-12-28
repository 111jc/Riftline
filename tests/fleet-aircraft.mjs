// No GPU, graphics context, desktop input or web session required.
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildPhysics} from '../src/field-physics.js';
import {createProp,disposeProps} from '../src/fleet-props.js';
import {setFleetQuality} from '../src/fleet-quality.js';
import {OperatorSkills} from '../src/operator-skills.js';

const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const cam=new T.PerspectiveCamera(68,16/9,.038,510);
function count(root,distance=1){
 root.updateMatrixWorld(true);
 cam.position.copy(root.position);cam.position.z+=distance;cam.updateMatrixWorld(true);
 if(root.isLOD)root.update(cam);
 const box=new T.Box3(),pt=vec(),geos=new Set();let calls=0,faces=0;
 root.traverseVisible(m=>{
  assert(m.matrixWorld.elements.every(Number.isFinite));
  if(!m.isMesh)return;
  const g=m.geometry;
  calls++;faces+=(g.index?.count||g.attributes.position.count)/3;geos.add(g);
  assert(g.index?.array.every(i=>i<g.attributes.position.count)??true);
  for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite),m.name);
  for(let n=0;n<g.attributes.position.count;n++)box.expandByPoint(pt.fromBufferAttribute(g.attributes.position,n).applyMatrix4(m.matrixWorld));
 });
 const dims=box.getSize(vec());
 return {calls,faces,geos,size:dims.toArray().map(v=>+v.toFixed(4))};
}
function simulate(actor,q){
 setFleetQuality(q);
 const field=buildPhysics(80,()=> 'metal');field.bound=80;
 const enemy={id:0,pos:vec(2,0,-9),hp:250,maxHp:250,team:0};
 const scene=new T.Scene(),g={scene,handScene:new T.Scene(),camera:cam,hp:36,maxHp:100,mode:0,
  pos:vec(),yaw:0,pitch:0,eye:1.62,grounded:true,profile:{actor},field,smoke:{blocks:()=>false},
  director:{units:[enemy],allies:[],damage(e,n){e.hp-=n}},audio:null};
 const skill=g.skill=new OperatorSkills(g);
 assert(skill.start());
 const root=skill.visual.device;
 for(let j=0;j<300;j++){
  skill.update(1/60);
  if(root.isLOD&&j%30===0)count(root);
 }
 const stats=count(root),result=[enemy.hp,g.hp,skill.shots,skill.ttl,skill.cd];
 assert.equal(stats.calls,q===1?1:actor===5?7:1);
 if(q===1){
  const old=root.matrixWorld.clone();
  setFleetQuality(5);skill.draw(0);
  const promoted=skill.visual.device;
  assert.notEqual(promoted,root);
  assert.equal(promoted.low,root);
  assert(count(promoted).faces>stats.faces);
  assert.equal(count(promoted,50).faces,stats.faces);
  assert(root.matrixWorld.equals(old),'Far fallback changed deployed pose');
  setFleetQuality(0);skill.draw(0);
  assert.equal(count(promoted).faces,stats.faces);
  assert(root.matrixWorld.equals(old),'Low preset changed deployed pose');
 }
 if(q>1){
  assert(root.high&&root.high.visible);assert(stats.faces<22000);
  const far=count(root,40);assert(far.calls===1&&far.faces<stats.faces);
  setFleetQuality(0);assert.equal(count(root).calls,1);
  setFleetQuality(5);assert.equal(count(root).faces,stats.faces);
  if(actor===5){
   const fans=root.rotors.map(o=>o.rotation.y),z=root.gimbal.position.z;
   assert.equal(fans.length,4);assert(z>.087&&z<=.094);
   root.userData.update(6.2,-.23,.121);
   assert(root.gimbal.position.z<.094&&root.gimbal.rotation.x>0);
   assert(root.rotors.every((o,j)=>o.rotation.y!==fans[j]));
   assert.deepEqual(root.rotors.map(o=>o.userData.direction),[1,-1,-1,1]);
  }
  const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
  root.high.children[0].material.onBeforeCompile(shader);
  assert(shader.fragmentShader.includes('float filament='));
 }
 console.log('Actor',actor,'quality',q,'calls',stats.calls,'triangles',stats.faces,'bounds',stats.size);
 skill.dispose();assert.equal(scene.children.length,0);
 return result;
}
for(const actor of [1,5])assert.deepEqual(simulate(actor,1),simulate(actor,5));
setFleetQuality(0);
const recon=createProp('drone');
recon.userData.update(.1);
const low=count(recon);
assert.equal(recon.high,null);assert.equal(low.calls,5);
setFleetQuality(5);
recon.userData.update(.82);
const detailed=count(recon),clone=createProp('drone');
clone.userData.update(2.2);const next=count(clone);
assert.equal(detailed.calls,7);assert(detailed.faces>10000&&detailed.faces<=22000);
assert(detailed.size[0]>.8&&detailed.size[0]<.84&&detailed.size[1]<.29&&detailed.size[2]<.784);
assert([...detailed.geos].every(g=>next.geos.has(g)));
assert.notEqual(recon.rotors[0].rotation.y,clone.rotors[0].rotation.y);
assert.equal(count(recon,44).faces,low.faces);
setFleetQuality(1);assert.equal(count(recon).calls,5);
setFleetQuality(5);assert.equal(count(recon).faces,detailed.faces);
const disposed=new Set();
for(const g of detailed.geos)g.addEventListener('dispose',()=>disposed.add(g));
disposeProps();assert.equal(disposed.size,detailed.geos.size);
console.log('Recon: low',low.faces,'close',detailed.faces,'bounds',detailed.size,'shared and disposed',disposed.size);

