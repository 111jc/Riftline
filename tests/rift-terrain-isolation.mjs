import {Gait} from '../src/op-gait.js';const pose0=Gait.prototype.pose;let disableReserve=false;Gait.prototype.pose=function(...args){if(disableReserve&&args.length>=6)args[5]=0;return pose0.apply(this,args)};

import * as T from 'three'; import {createField} from '../src/field.js'; import {setOperatorQuality} from '../src/op-quality.js'; import assert from 'node:assert/strict';
const baseline=await import('../src/op-enemy.js?real-ground-baseline'),candidate=await import('../src/op-enemy.js?real-ground-candidate');
const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),dt=1/60;
const torso=['body','head','aim','upperL','upperR','lowerL','lowerR'],legs=['bootL','bootR'];
function compare(a,b){
 a.root.updateMatrixWorld(true);b.root.updateMatrixWorld(true);
 let upper=0,angle=0,foot=0;
 for(const name of torso){let l=a.root.getObjectByName(name),r=b.root.getObjectByName(name);upper=Math.max(upper,l.getWorldPosition(V()).distanceTo(r.getWorldPosition(V())));angle=Math.max(angle,l.getWorldQuaternion(Q()).angleTo(r.getWorldQuaternion(Q())))}
 for(const name of legs)foot=Math.max(foot,a.root.getObjectByName(name).getWorldPosition(V()).distanceTo(b.root.getObjectByName(name).getWorldPosition(V())));
 return {upper,angle,foot,read:a.getMuzzle(V()).distanceTo(b.getMuzzle(V())),rotation:a.root.quaternion.angleTo(b.root.quaternion)};
}
const fixtures=[{map:2,label:'snow',start:[-23,0,-38],endX:-15,vx:1.1},{map:7,label:'stairs',start:[-24.26,0,0],endX:-15.49,vx:1.28}];
const rows=[];
for(const f of fixtures){
 const fieldScene=new T.Scene(),field=createField(fieldScene,f.map,()=>{},0);
 try{
   // Generate one authoritative path, and replay it unchanged into paired
   // rigs whose internal model seeds are identical.
   let p=new T.Vector3(...f.start),path=[];
   for(let step=0;step<1800&&p.x<f.endX-.004;step++){
     const old=p.clone();
     field.move(p,Math.min(f.vx*dt,f.endX-p.x),0,.305,1.79,.44);
     p.y=Math.max(field.floor(p.x,p.z,p.y+.04,.3),p.y-7*dt);
     const travel=Math.hypot(p.x-old.x,p.z-old.z);
     path.push({pos:p.clone(),travel});
   }
   console.log('ROUTE '+JSON.stringify({label:f.label,count:path.length,end:p.toArray()}));
   assert.ok(path.length>100&&p.x>=f.endX-.025,'route did not reach endpoint');
   for(const kind of [0,1,2])for(const quality of [0,5]){
     setOperatorQuality(quality);const sa=new T.Scene(),sb=new T.Scene(),a=baseline.createEnemy(sa,kind),b=candidate.createEnemy(sb,kind);
     let qOff=0,qOn=0,max={root:0,upper:0,angle:0,foot:0,read:0,rotation:0};
     const ga=(x,z,top)=>{qOff++;return field.floor(x,z,top,.002)},gb=(x,z,top)=>{qOn++;return field.floor(x,z,top,.002)};
     try{
       for(let i=0;i<path.length;i++){
         const {pos,travel}=path[i],state={time:i*dt,speed:Math.min(1,travel*60/3.6),travel,display:false,lean:0};
         a.root.position.copy(pos);b.root.position.copy(pos);a.root.rotation.y=b.root.rotation.y=-Math.PI/2;
         disableReserve=true;a.update(dt,{...state,groundAt:ga,terrainVisual:false});
         disableReserve=false;b.update(dt,{...state,groundAt:gb,terrainVisual:true,terrainRevision:field.revision});
         max.root=Math.max(max.root,a.root.position.distanceTo(pos),b.root.position.distanceTo(pos));
         const c=compare(a,b);for(const [name,value] of Object.entries(c))max[name]=Math.max(max[name],value);
       }
       const row={map:f.map,label:f.label,kind,quality,frames:path.length,qOff,qOn,max};rows.push(row);console.log(JSON.stringify(row));
       assert.equal(qOff,0);assert.ok(qOn>0&&max.foot>.005);
       assert.ok(max.root<1e-9&&max.upper<1e-7&&max.read<1e-7&&max.angle<1e-6&&max.rotation<1e-6);
     }finally{a.dispose();b.dispose();}
   }
 }finally{field.dispose()}
}
setOperatorQuality(1);
const sum={cases:rows.length,frames:rows.reduce((s,r)=>s+r.frames,0),qOff:rows.reduce((s,r)=>s+r.qOff,0),qOn:rows.reduce((s,r)=>s+r.qOn,0),max:{}};
for(const k of ['root','upper','angle','foot','read','rotation'])sum.max[k]=Math.max(...rows.map(r=>r.max[k]));
console.log('SUMMARY '+JSON.stringify(sum));
