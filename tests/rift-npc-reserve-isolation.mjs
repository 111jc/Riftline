import * as T from 'three';import {Gait} from '../src/op-gait.js';import {setOperatorQuality} from '../src/op-quality.js';import assert from 'node:assert/strict';
const off=await import('../src/op-enemy.js?flat-readonly-off'),on=await import('../src/op-enemy.js?flat-readonly-on');
let disableReserve=false;const pose0=Gait.prototype.pose;Gait.prototype.pose=function(...a){if(disableReserve&&a.length>=6)a[5]=0;return pose0.apply(this,a)};
const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),names=['body','head','aim','upperL','upperR','lowerL','lowerR'],dt=1/60;
const sm=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const motion=t=>{const i=Math.min(3,Math.floor(t/2)),u=sm((t-2*i-.5)/1.5),a=(i+u)*Math.PI/2;return[1.6*Math.sin(a),-1.6*Math.cos(a),.35*Math.sin(t*.9)]};
const max={root:0,rotation:0,upper:0,angle:0,read:0,hip:0,foot:0};let count=0;
for(const q of [0,5])for(const kind of [0,1,2]){
 setOperatorQuality(q);const a=off.createEnemy(new T.Scene(),kind),b=on.createEnemy(new T.Scene(),kind),p=V();
 try{
  for(let i=0;i<540;i++){
   const t=i*dt,[vx,vz,yaw]=motion(t),[mx,mz]=motion(Math.max(0,t-dt/2));p.x+=mx*dt;p.z+=mz*dt;
   const state={time:t,display:false,lean:0,aiming:true,travel:Math.hypot(mx,mz)*dt,speed:Math.min(1,Math.hypot(vx,vz)/3.6),crouch:0,terrainVisual:false};
   a.root.position.copy(p);b.root.position.copy(p);a.root.rotation.y=b.root.rotation.y=yaw;
   disableReserve=true;a.update(dt,state);disableReserve=false;b.update(dt,state);a.root.updateMatrixWorld(true);b.root.updateMatrixWorld(true);
   max.root=Math.max(max.root,a.root.position.distanceTo(p),b.root.position.distanceTo(p));max.rotation=Math.max(max.rotation,a.root.quaternion.angleTo(b.root.quaternion));
   for(const n of names){const l=a.root.getObjectByName(n),r=b.root.getObjectByName(n);max.upper=Math.max(max.upper,l.getWorldPosition(V()).distanceTo(r.getWorldPosition(V())));max.angle=Math.max(max.angle,l.getWorldQuaternion(Q()).angleTo(r.getWorldQuaternion(Q())))}
   max.read=Math.max(max.read,a.getMuzzle(V()).distanceTo(b.getMuzzle(V())));
   max.hip=Math.max(max.hip,a.root.getObjectByName('hip').position.distanceTo(b.root.getObjectByName('hip').position));
   for(const n of ['bootL','bootR'])max.foot=Math.max(max.foot,a.root.getObjectByName(n).getWorldPosition(V()).distanceTo(b.root.getObjectByName(n).getWorldPosition(V())));
   count++;
  }
 }finally{a.dispose();b.dispose()}
}
setOperatorQuality(1);console.log(JSON.stringify({cases:6,frames:count,max}));
assert.ok(max.hip>.020&&max.hip<.035&&max.root<1e-9&&max.upper<1e-7&&max.read<1e-7&&max.angle<1e-6&&max.rotation<1e-6);