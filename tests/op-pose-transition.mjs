// Render-only continuity/grounding regression for the procedural full-body rig.
import assert from 'node:assert/strict';
import {Scene,Vector3,Box3} from 'three';
import {createOperator,setOperatorQuality} from '../src/operators.js';
import {poseLayers} from '../src/op-pose.js';

const scene=new Scene(),v=new Vector3(),bounds=new Box3();
const keys=['hip','abdomen','body','head','upperL','lowerL','palmL','upperR','lowerR','palmR','legL','shinL','bootL','legR','shinR','bootR'];
const smooth=x=>x*x*(3-2*x);
const fullDead=poseLayers({prone:1,climb:1,crouch:1,death:1});
assert.equal(fullDead.fall,1);
assert.equal(fullDead.prone,0);assert.equal(fullDead.climb,0);assert.equal(fullDead.locomotion,0);
assert.equal(poseLayers({prone:NaN,climb:-1,death:Infinity}).locomotion,1);
function capture(model){
  model.root.updateMatrixWorld(true);
  return keys.map(k=>{
    const bone=model.root.getObjectByName(k);
    assert.ok(bone,k+' is missing');
    const p=bone.getWorldPosition(new Vector3());
    assert.ok(p.toArray().every(Number.isFinite),k+' is invalid');
    return p;
  });
}
function pose(model,dt,t,extra){
  model.update(dt,{time:t,display:false,lean:0,pitch:0,aimPitch:0,crouch:0,prone:0,climb:0,death:0,...extra});
  return capture(model);
}
let tested=0,maxSpeed=0,maxWristHeight=0,maxItemGround=0,maxPenetration=0,maxBodyHeight=0;
setOperatorQuality(0);
for(let id=0;id<6;id++){
  const model=createOperator(scene,{actor:id,head:0,vest:id%3,suit:id%4},0,0);
  // These normalized channels are the public actor interface used by the
  // live and replay views. The test changes visuals only.
  const scenarios=[
    ['side-to-centre',p=>({lean:Math.sin(p*Math.PI*2)})],
    ['stance',p=>({crouch:Math.sin(p*Math.PI)})],
    ['lower-and-rise',p=>({crouch:Math.sin(p*Math.PI),prone:smooth(Math.sin(p*Math.PI))})],
    ['crossing',p=>({climb:p,crouch:Math.sin(p*Math.PI)*.45})],
    ['collapse',p=>({death:p,crouch:.27*(1-p)})]
  ];
  for(const hz of [20,60]){
    const duration=1.35,frames=Math.round(duration*hz),dt=1/hz;
    for(const [label,values] of scenarios){
      const first=pose(model,0,0,values(0));let prev=first;
      for(let i=1;i<=frames;i++){
        const p=i/frames,next=pose(model,dt,i*dt,values(p));
        const speeds=next.map((n,j)=>n.distanceTo(prev[j])/dt),speed=Math.max(...speeds);
        maxSpeed=Math.max(maxSpeed,speed);
        assert.ok(speed<11,actorName(id)+' '+label+' '+hz+'Hz p='+p.toFixed(4)+' '+keys[speeds.indexOf(speed)]+' discontinuity '+speed.toFixed(3)+'m/s');
        prev=next;
      }
      tested++;
    }
  }
  // An absolute seek must not inherit the previous fall, crouch or slide pose.
  const state={lean:.62,crouch:.42,prone:0,speed:.31};
  const reference=pose(model,0,8.8,state);
  pose(model,0,13.2,{death:.81});
  pose(model,0,1.8,{prone:.92,crouch:1});
  const after=pose(model,0,8.8,state);
  assert.ok(after.every((p,i)=>p.distanceTo(reference[i])<1e-7),'seek depends on previous pose');
  pose(model,0,14,{death:1});
  for(const label of ['palmL','palmR']){
    const y=model.root.getObjectByName(label).getWorldPosition(v).y-model.root.position.y;
    maxWristHeight=Math.max(maxWristHeight,y);
    assert.ok(y>-.025&&y<.21,label+' end-pose floating '+y.toFixed(3));
  }
  const mesh=model.root.getObjectByProperty('isSkinnedMesh',true);
  let minY=Infinity,maxY=-Infinity;
  for(let vertex=0;vertex<mesh.geometry.attributes.position.count;vertex++){
    const y=mesh.getVertexPosition(vertex,v).applyMatrix4(mesh.matrixWorld).y-model.root.position.y;
    minY=Math.min(minY,y);maxY=Math.max(maxY,y);
  }
  maxPenetration=Math.max(maxPenetration,-minY);maxBodyHeight=Math.max(maxBodyHeight,maxY);
  assert.ok(minY>=-.015,'body cloth/gear penetrates ground '+minY.toFixed(3));
  assert.ok(maxY<.60,'settled body too high '+maxY.toFixed(3));
  const item=model.root.getObjectByName('weapon');
  bounds.setFromObject(item);
  const ground=bounds.min.y-model.root.position.y;
  maxItemGround=Math.max(maxItemGround,Math.abs(ground));
  assert.ok(ground>-.025&&ground<.06,actorName(id)+' carried item off floor '+ground.toFixed(3));
  model.dispose();
}
function actorName(id){return 'actor '+id;}
assert.equal(scene.children.length,0);
console.log({transitionScenarios:tested,maxBoneSpeed:+maxSpeed.toFixed(3),maxWristHeight:+maxWristHeight.toFixed(3),maxItemGroundOffset:+maxItemGround.toFixed(3),maxPenetration:+maxPenetration.toFixed(3),maxBodyHeight:+maxBodyHeight.toFixed(3)});
