// Motion/LOD tests operate on real bone transforms and the accumulated
// swept trajectory. No keyboard or graphics context is created.
import assert from 'node:assert/strict';
import {Scene,Vector3,PerspectiveCamera,DirectionalLight} from 'three';
import {createEnemy,createZombie,createOperator} from '../src/operators.js';
import {Mission} from '../src/game.js';
import {normalize} from '../src/data.js';
import {ReplicaRoster} from '../src/net/replica.js';

const scene=new Scene(),cam=new PerspectiveCamera(68,16/9,.04,120);
function trial(label,model,hz,x,z,rotate=0){
 const root=model.root,step=1/hz,mesh=root.children[0],v=new Vector3(x,0,z);
 const legs=['bootL','bootR'].map(k=>root.getObjectByName(k)),points=[new Vector3(),new Vector3()];
 const arm=root.getObjectByName('lowerL'),elbow=new Vector3();
 let slip=0,travel=0,high=0,low=0,contact=0,poses=0,elbowRange=0;
 const min=new Vector3(Infinity,Infinity,Infinity),max=min.clone().negate();
 const prev=[new Vector3(),new Vector3()];
 let phase=0,last=false,peakVelocity=0;
 model.resetGait?.();
 for(let i=0;i<hz*5;i++){
  root.position.addScaledVector(v,step);root.rotation.y=rotate*i*step;
  const d=step*v.length();
  model.update(step,{time:i*step,speed:Math.min(1,v.length()/3.6),travel:d,display:false,
    lean:label==='remote'?0:undefined,aiming:true});
  root.updateMatrixWorld(true);
  cam.position.set(0,1.61,i>hz*3?81:6);mesh.onBeforeRender(null,scene,cam);
  if(i<hz*.6)continue;
  arm.getWorldPosition(elbow).sub(root.position);min.min(elbow);max.max(elbow);
  for(let j=0;j<2;j++){
   const p=points[j].set(0,-.111,0).applyMatrix4(legs[j].matrixWorld),o=prev[j];
   high=Math.max(high,p.y);low=Math.min(low,p.y);
   if(poses>2&&p.y<.013&&o.y<.013){
    contact++;travel+=d;slip+=Math.hypot(p.x-o.x,p.z-o.z);
   }
   if(poses>2)peakVelocity=Math.max(peakVelocity,o.distanceTo(p)*hz);
   o.copy(p);poses++;
  }
  if(points[0].y>.033&&!last)phase++;
  last=points[0].y>.033;
 }
 elbowRange=max.distanceTo(min);
 assert.ok(contact>poses*.14&&phase>=2,label+' no steps');
 assert.ok(low>-.012&&high>.045,label+' clearance '+[low,high]);
 assert.ok(elbowRange>.029,label+' frozen elbow');
 if(travel)assert.ok(slip/travel<.216,label+' '+hz+'Hz sliding '+slip/travel);
 if(hz===60)console.log(label,{slip:travel?+(slip/travel).toFixed(3):null,maxLift:+high.toFixed(3),cycles:phase,arm:+elbowRange.toFixed(3),peak:+peakVelocity.toFixed(2)});
 model.dispose();
}
for(const hz of [20,30,60,120,165]){
 for(const [label,x,z]of [['walk',0,-.85],['strafe',.9,0],['back',0,1.6],['run',0,-3.8],['diagonal',-1.7,-1.7]])
   trial(label,createEnemy(scene),hz,x,z);
 for(const [id,z]of [[0,-2.07],[1,-4.55],[2,-2.01]])trial('infected-'+id,createZombie(scene,id),hz,0,z);
 trial('remote',createOperator(scene,{actor:3,suit:2,head:2}),hz,2.4,0);
 trial('pivot',createEnemy(scene),hz,0,0,2.55);
}
assert.equal(scene.children.length,0);
const audio={play(){},motor(){},atmosphere(){}},screen={lights(g){g.sun=new DirectionalLight()},configure(){},clear(){}};
for(const mode of [3,4,8,0,5]){
 const g=new Mission(screen,normalize({map:0,mode,quality:0,teamSize:8}),audio);
 try{
  g.protection=9;let walk=0,bends=0,peak=0;
  for(let i=0;i<326;i++){
   const d=g.director;g.time+=1/60;g.deferPose=i%2===0;d.update(1/60);
   for(const e of d.actors){
    if(e.hp<=0||e.speed<.085||g.deferPose)continue;
    walk++;
    const left=e.model.root.getObjectByName('bootL'),right=e.model.root.getObjectByName('bootR');
    e.model.root.updateMatrixWorld(true);
    const dy=Math.abs(left.matrixWorld.elements[13]-right.matrixWorld.elements[13]);
    if(dy>.032)bends++;
    peak=Math.max(peak,dy);
    assert.ok(Number.isFinite(dy));
   }
  }
  assert.ok(walk>32&&bends/walk>.22&&peak>.055,'mode '+mode+' frozen');
  console.log('mission',mode,'moving samples',walk,'raised foot',Math.round(100*bends/walk)+'%');
 }finally{g.dispose()}
}
{
 const roster=new ReplicaRoster(),g={scene,rules:{health:100,armor:75}};
 let previous=0,high=0,low=9;
 for(let f=0;f<210;f++){
  if(f%2===0)roster.receive(g,{player:{id:'self',team:1},scoreboard:[{id:'target'}],actors:[
    {id:'target',team:0,actor:1,hp:100,armor:75,weapon:0,speed:.5,pos:[f*.036,0,0],yaw:0,pitch:0,lean:0,lastShot:0}]});
  roster.tick(1/60,f/60);
  const m=roster.actors[0].model,left=m.root.getObjectByName('bootL');
  const x=left.getWorldPosition(new Vector3()).x-m.root.position.x;
  if(f>45){assert.ok(Math.abs(x-previous)<.16);high=Math.max(high,x);low=Math.min(low,x)}
  previous=x;
 }
 assert.ok(high-low>.2);roster.dispose();
}
console.log('Gait trials passed: slow walk, reverse, strafing, sprint, turning, LOD, five live modes and snapshot interpolation.');

