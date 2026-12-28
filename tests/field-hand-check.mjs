import assert from 'node:assert/strict';
import * as T from 'three';
import {weapons} from '../src/op-weapons.js';
import {createArms} from '../src/op-arms.js';
import {setOperatorQuality} from '../src/op-quality.js';

const scene=new T.Scene(),a=createArms(scene),[left,right]=a.root.children;
const pos=new T.Vector3(),inv=new T.Quaternion(),wrist=new T.Vector3(),last=new T.Vector3();
const visibleMags=new Set(),maxima=[];
let checks=0;
const near=(p,q,description,tol=1e-5)=>assert(p.distanceTo(q)<tol,description+' '+p.distanceTo(q));
const marker=(node,contact,out)=>out.copy(contact).sub(node.position).applyQuaternion(inv.copy(node.quaternion).invert());
function verify(hand,index,time){
  const d=hand.userData;
  near(wrist.copy(d.wrist).applyQuaternion(hand.quaternion).add(d.contact),hand.position,'wrist lock '+index+'@'+time);
  near(wrist.setFromMatrixPosition(hand.matrixWorld),pos.setFromMatrixPosition(hand.children[0].matrixWorld),'detached cuff '+index);
  assert(Math.abs(wrist.distanceTo(d.elbow)-.27)<.00001,'forearm length drift '+index);
  const w=hand.morphTargetInfluences;
  assert(w.every(v=>v>=-1e-6&&v<=1.000001)&&w.reduce((n,v)=>n+v,0)<1.00001);
  assert(hand.matrixWorld.elements.every(Number.isFinite)&&hand.children[0].matrixWorld.elements.every(Number.isFinite));
}
function run(index,grip=0,addon=0){
 a.set(index,0,[0,grip,0,addon,0]);
 const s=weapons[index],rig=a.root.children[2];
 const mag=rig.getObjectByName('mag'),used=rig.getObjectByName('Spent magazine'),bolt=rig.getObjectByName('bolt');
 const reference=new T.Vector3();
 let locked=false,travel=0,at;
 for(let k=0;k<=160;k++){
   const t=k/160;
   a.update(.012,{reload:t,time:3.21,ammo:0,stock:12});
   a.root.updateMatrixWorld(true);verify(left,index,t);verify(right,index,t);
   const d=left.position.distanceTo(last);if(k&&d>travel){travel=d;at=t}
   last.copy(left.position);
   if(used.visible)visibleMags.add(s.name);
   const q=left.userData.contact;
   const shell=['pump','tubeLoad','fixed','launcher','breach'].includes(s.action);
   if(s.action==='revolver'){
      if(t>.435&&t<.698){
        const loader=rig.getObjectByName('loader');
        assert(loader.visible);
        pos.set(0,-.011,.024).applyMatrix4(loader.matrix).applyMatrix4(mag.matrix);
        near(pos,q,'speed-loader contact '+index+'@'+t);
      }
   }else if(shell?mag.visible&&t>.194&&t<.732:t>=(s.action==='belt'?.211:.168)&&t<.319||t>.443&&t<.639){
     assert(mag.visible,'invisible held magazine '+index);
     marker(mag,q,pos);
     if(locked)near(pos,reference,'sliding hand '+index+'@'+t);
     else {reference.copy(pos);locked=true}
     checks++;
   }
   if(s.action==='bolt'&&t>.795&&t<.928){
     const knob=pos.fromArray(s.handleXYZ??[62,-31,s.hiltZ+4]).multiplyScalar(.001).applyMatrix4(bolt.matrix);
     near(knob,right.userData.contact,'bolt contact '+index+'@'+t);
   }
   if(!k||k===160){
     assert(!used.visible,'old magazine left in view');
     if(!shell&&s.action!=='revolver')near(mag.position,pos.setScalar(0),'failed seat '+index);
   }
 }
 maxima.push([+travel.toFixed(4),s.name,at,grip]);
}
for(let i=0;i<weapons.length;i++)if(weapons[i])run(i);
for(const ix of [0,3,11,12,16,17,34,43,47,60,65,84,88])for(const g of [1,2,3])run(ix,g,2);
for(const q of [5,1,4,3,2,0,5]){
 setOperatorQuality(q);
 for(const id of [0,5,7,14,43,44,60,81,90]){
   a.set(id);
   for(const t of [.07,.26,.53,.78,.81,.888]){
     a.update(.015,{time:4,reload:t,ammo:0,stock:17});a.root.updateMatrixWorld(true);
     verify(left,id,t);verify(right,id,t);
   }
 }
 for(const hand of [left,right]){
   for(const key of ['normal','position'])for(const attr of hand.geometry.morphAttributes[key]){
     assert.equal(attr.count,hand.geometry.attributes[key].count);
     assert(attr.array.every(Number.isFinite));
   }
 }
}
a.dispose();assert.equal(scene.children.length,0);setOperatorQuality(1);
console.log('Continuous grip contact samples',checks,'magazine exchange models',visibleMags.size);
console.log('Maximum wrist displacements per 1/160 reload interval',maxima.sort((a,b)=>b[0]-a[0]).slice(0,12));

