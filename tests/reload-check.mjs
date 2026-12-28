import * as T from 'three';
import assert from 'node:assert/strict';
import {createArms} from '../src/op-arms.js';
import {weapons} from '../src/op-weapons.js';
import {setOperatorQuality} from '../src/op-quality.js';
const scene=new T.Scene(),rig=createArms(scene);
const p=new T.Vector3(),lh=new T.Vector3(),rh=new T.Vector3(),last=new T.Vector3(),oldL=new T.Vector3();
let samples=0,worst=0,front=Infinity,closest=Infinity,magStep=0;
const problems=[];
for(const [i,s] of weapons.entries()){
  rig.set(i);
  const [left,right,weapon]=rig.root.children;
  const mag=weapon.getObjectByName('mag');
  const direct=['pump','tubeLoad','fixed','breach','launcher'].includes(s.action)&&!s.loadedRound;
  const sleeves=[left.children[0],right.children[0]];
  let minHand=Infinity,minView=Infinity,maxMove=0,maxMag=0,nearAt=0,lastVisible=false;
  for(let step=0;step<=200;step++){
    const f=step/200;
    rig.update(.01,{time:4+f,ammo:0,reload:f,stock:140});
    rig.root.updateMatrixWorld(true);
    lh.set(-.018,-.046,.002).applyMatrix4(left.matrixWorld);
    rh.set(.03,-.1,.039).applyMatrix4(right.matrixWorld);
    minHand=Math.min(minHand,lh.distanceTo(rh));
    if(step>0&&!direct){
      maxMove=Math.max(maxMove,oldL.distanceTo(lh));
      // A fired rocket is absent. Its replacement enters from the pouch
      // after a hidden interval, without a visible path between the two.
      if(mag.visible&&lastVisible)maxMag=Math.max(maxMag,last.distanceTo(mag.position));
    }
    last.copy(mag.position);oldL.copy(lh);lastVisible=mag.visible;
    for(const obj of [left,right,...sleeves,weapon,mag]){
      assert.ok(obj.matrixWorld.elements.every(Number.isFinite),s.name);
      if(obj===weapon||!obj.visible)continue;
      const a=obj.geometry.attributes.position;
      for(let j=step%15;j<a.count;j+=15){
        p.fromBufferAttribute(a,j).applyMatrix4(obj.matrixWorld);
        if(p.z<-.129||p.z>0)continue;
        const radial=Math.hypot(p.x,p.y);
        if(radial<minView){minView=radial;nearAt=f;}
      }
    }
    samples++;
  }
  if(minHand<.069||minView<.115||maxMove>.041||maxMag>.039)problems.push({name:s.name,minHand,minView,nearAt,maxMove,maxMag});
  closest=Math.min(closest,minHand);front=Math.min(front,minView);
  worst=Math.max(worst,maxMove);magStep=Math.max(magStep,maxMag);
  assert.ok(mag.position.length()<.0001||direct||s.action==='revolver',s.name);
  if(direct)assert.equal(mag.visible,false,s.name+' loose round');
}
console.table(problems);
console.log({samples,worst,front,closest,magStep});
assert.ok(front>.06&&closest>.045&&worst<.056&&magStep<.04);
for(const quality of [0,2,5,1]){
  setOperatorQuality(quality);
  rig.update(.016,{reload:.73});rig.root.updateMatrixWorld(true);
  rig.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
}
rig.dispose();assert.equal(scene.children.length,0);
