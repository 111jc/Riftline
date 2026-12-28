// CPU regression for the actual Mission projectile integrator and all level
// colliders. Model detail must never become a new obstacle or gameplay input.
import assert from 'node:assert/strict';
import {Scene,Vector3,PerspectiveCamera,Box3} from 'three';
import {createField,FIELD_LAYOUT} from '../src/field.js';
import {createProp,disposeProps} from '../src/fleet-props.js';
import {setFleetQuality} from '../src/fleet-quality.js';
import {Mission} from '../src/game.js';

const camera=new PerspectiveCamera(65,16/9,.038,510);
function visible(root,quality,distance){
 setFleetQuality(quality);camera.position.set(0,0,distance);camera.updateMatrixWorld(true);
 root.updateMatrixWorld(true);
 const parts=[];
 root.traverseVisible(m=>{
  if(m.isLOD)m.update(camera);
  if(m.isMesh)parts.push(m);
 });
 return parts;
}
const nearSize=(parts)=>{
 const bounds=new Box3();for(const part of parts)bounds.expandByObject(part,true);
 return [...bounds.min.toArray(),...bounds.max.toArray()];
};
const definitions=[
 ['grenade','Fragmentation grenade','Field equipment | enamel and lettering',652,4500],
 ['c4','Remote charge','Field equipment | stitched case',838,2000]
];
const owned=new Set();
for(const [id,name,detail,baseTriangles,extraLimit] of definitions){
 const a=createProp(id),clone=createProp(id);
 const base=visible(a,0,.9),close=visible(a,5,.9);
 assert.equal(base.length,1);assert.equal(base[0].name,name);
 assert.equal(base[0].geometry.index.count/3,baseTriangles);
 assert.equal(close.length,2);assert.equal(close[1].name,detail);
 const trim=close[1].geometry;
 assert(trim.index.count/3>300&&trim.index.count/3<=extraLimit);
 assert.equal(close[1].castShadow,false);assert.equal(close[1].material,base[0].material);
 assert(trim.attributes.uv.array.some(v=>v>0),'Missing printed markings');
 for(const [slot,attribute] of Object.entries(trim.attributes)){
  assert(attribute.array.every(Number.isFinite),id+' '+slot);
  assert.equal(attribute.count,trim.attributes.position.count);
 }
 assert(trim.index.array.every(i=>i<trim.attributes.position.count));
 const coarseBox=nearSize(base),fineBox=nearSize(close);
 assert(fineBox.every((v,i)=>Math.abs(v-coarseBox[i])<.002),'Trim extends more than 2 mm past shell');
 for(const q of [0,1,2,3,4,5,1,5]){
  const current=visible(a,q,.7);
  assert.equal(current.length,q<3?1:2);
  assert.equal(current[0].geometry,base[0].geometry);
  assert.deepEqual(visible(a,q,45).map(m=>m.name),[name]);
 }
 const second=visible(clone,5,.9);
 assert.notEqual(second[1],close[1]);assert.equal(second[1].geometry,trim);
 owned.add(trim);
 console.log(id,baseTriangles,'base +',trim.index.count/3,'near-detail triangles');
}

function simulate(field,scene,type,direction,dropped){
 const origin=new Vector3(field.spawn[0],dropped?5.2:1.62,field.spawn[1]);
 const history=[],events=[];
 const g={scene,field,projectiles:[],fleet:{cars:[]},camera:{position:origin},aim:direction,
  grenades:2,charges:2,smokes:2,mine:null,has:()=>false,msg(){},audio:{play(){}},
  smoke:{deploy:p=>events.push(['smoke',...p.toArray()])},
  explode:(p,radius,damage)=>events.push(['blast',...p.toArray(),radius,damage])};
 const toss=()=>Mission.prototype.throw.call(g,type,dropped);
 toss();
 assert.equal(g.projectiles.length,1);
 const q=g.projectiles[0];let stuck=false;
 for(let step=0;step<151&&g.projectiles.length;step++){
  if(q.mine&&step===121)toss();
  Mission.prototype.explosives.call(g,1/60);
  history.push([...q.pos.toArray(),...q.velocity.toArray(),...q.root.quaternion.toArray(),q.stuck,q.life]);
  if(q.stuck)stuck=true;
 }
 assert.equal(g.projectiles.length,0);assert.equal(q.root.parent,null);
 assert.equal(events.length,1);assert.equal(events[0][0],type==='smoke'?'smoke':'blast');
 if(q.mine){assert(stuck);assert.equal(g.mine,null);assert.deepEqual(events[0].slice(-2),[8.75,460])}
 if(type==='grenade')assert.deepEqual(events[0].slice(-2),[6.65,254]);
 return [history,events,g.grenades,g.charges,g.smokes];
}
function level(map,quality){
 setFleetQuality(quality);
 const scene=new Scene(),field=createField(scene,map,()=>{},quality);
 try{
  const snapshot=()=>field.boxes.map(b=>[b.id,b.kind,b.x0,b.y0,b.z0,b.x1,b.y1,b.z1,b.maxHp,b.hull?.faces.length||0]);
  const before=snapshot(),revision=field.revision,result=[];
  const originalChildren=scene.children.length;
  for(const [type,dx,dy,dropped] of [
   ['grenade',.21,.025,false],['grenade',0,0,true],['smoke',-.35,-.02,false],['c4',.02,-.28,false]
  ]){
   result.push(simulate(field,scene,type,new Vector3(dx,dy,-1).normalize(),dropped));
  }
  assert.equal(scene.children.length,originalChildren);
  assert.equal(field.revision,revision);assert.deepEqual(snapshot(),before);
  return {before,result};
 }finally{field.dispose()}
}
let colliders=0,flights=0;
for(const [map,layout] of FIELD_LAYOUT.entries()){
 const low=level(map,0),high=level(map,5);
 assert.deepEqual(high.before,low.before,layout.name+' collision drift');
 assert.deepEqual(high.result,low.result,layout.name+' projectile drift');
 colliders+=low.before.length;flights+=low.result.length*2;
}
const released=new Set();
for(const geo of owned)geo.addEventListener('dispose',()=>released.add(geo));
disposeProps();assert.equal(released.size,owned.size);
setFleetQuality(1);
console.log(FIELD_LAYOUT.length,'maps,',colliders,'colliders,',flights,'trajectories verified across graphics presets.');

