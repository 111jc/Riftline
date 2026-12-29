import '../tools/v4/node-assets.mjs';
import {Group,Vector3,Quaternion} from 'three';
import {loadV4,cloneV4,releaseV4} from '../src/v4/assets.js';
import {createMotion} from '../src/v4/motion.js';
import {ACTION} from '../src/v4/motion-actions.js';
import {RAD,ankleHeight,loop,relative,sides} from '../src/v4/motion-ik.js';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const options=Object.fromEntries(process.argv.slice(2).map(s=>s.replace(/^--/,'').split('=')));
const output=options.out||'tests/v4-output/motion';
mkdirSync(output,{recursive:true});
const lod=options.lod||'near',base=options.base||'M01';
const template=await loadV4(base,lod),body=cloneV4(template),root=new Group(),axis=new Group(),bones={};
axis.rotation.y=Math.PI;root.add(axis);axis.add(body);
body.traverse(n=>{if(n.isBone)bones[n.name]=n});
const rig={root,body,bones,animations:template.animations,entry:{id:base},lod};
const motion=createMotion(rig),fps=Number(options.fps||120),dt=1/fps;
const point=new Vector3(),offset=new Vector3(),up=new Vector3(),footQ=new Quaternion(),toeQ=new Quaternion();
const groundAt=()=>0;
const round=x=>Math.round(x*1000)/1000;
function foot(side){
  const suffix=side<0?'R':'L';
  return {side,foot:bones['Foot'+suffix],toe:bones['Toe'+suffix],shin:bones['Shin'+suffix],
    thigh:bones['Thigh'+suffix],prior:new Vector3(),was:false,heel:false,lastQ:new Quaternion()};
}

function bootSamples(side){
  const mesh=body.getObjectByName('Boots'),{position,skinWeight,skinIndex}=mesh.geometry.attributes;
  const ids=[];
  for(let i=0;i<position.count;i++){
    if(position.getX(i)*side>0&&position.getY(i)<.051)ids.push(i);
  }
  const previous=new Float32Array(mesh.skeleton.boneMatrices.length);
  const v=new Vector3();
  function project(m,index,row){
    let value=0;
    v.fromBufferAttribute(position,index);
    for(let k=0;k<4;k++){
      const w=skinWeight.getComponent(index,k);
      if(!w)continue;
      const p=skinIndex.getComponent(index,k)*16+row;
      value+=w*(v.x*m[p]+v.y*m[p+4]+v.z*m[p+8]+m[p+12]);
    }
    return value;
  }
  function measure(){
    const current=mesh.skeleton.boneMatrices;
    let y=Infinity,lowest=-1;
    for(const i of ids){
      const h=project(current,i,1);
      if(h<y){y=h;lowest=i}
    }
    const drift=1000*Math.hypot(project(current,lowest,0)-project(previous,lowest,0),
      project(current,lowest,2)-project(previous,lowest,2));
    previous.set(current);
    return {drift,y:y*1000};
  }
  return {count:ids.length,measure};
}
const boots=body.getObjectByName('Boots').skeleton;
const probes=options.mesh==='1'?sides.map(bootSamples):null;

const results=[];
function run({name,speed,forward,strafe,crouch=0,ads=0,sprint=false,armed=true}){
  root.position.set(0,0,0);root.rotation.y=0;
  motion.reset();
  const feet=sides.map(foot);
  let planted=0,drift=0,worst=0,clearance=0,sink=0,twist=0,cycles=0,frequency=0;
  let p,previous;
  let surfaceTotal=0,surfaceWorst=0,surfaceMin=Infinity,surfaceMax=-Infinity;
  const n=fps*4;

  for(let i=0;i<n;i++){
    const travel=speed*dt;
    root.position.x+=strafe*travel;root.position.z-=forward*travel;
    p=motion.update(dt,{time:i*dt,physical:true,armed,melee:-1,travel,speed:speed/5,forward,strafe,crouch,
      ads,sprinting:sprint,aiming:ads>.3,aimPitch:0,lean:0,groundAt,eye:1.62-.61*crouch});
    const clip=ACTION[p.base];
    assert(clip?.stride>0,p.base+' missing stride');
    if(previous&&previous.phase>p.phase)cycles++;
    previous=p;
    const lead=clip.dx>0?-1:1;
    frequency+=travel/p.stride;
    if(probes){root.updateMatrixWorld(true);boots.update()}
    for(const f of feet){
      const u=loop(p.phase+(lead===f.side?0:.5));
      relative(f.foot,point,footQ);
      toeQ.copy(footQ).multiply(f.toe.quaternion);
      const height=point.y-ankleHeight(f.side,footQ,toeQ);
      const onGround=u<p.support;
      const heel=up.set(0,0,1).applyQuaternion(footQ).y>.0004;
      if(heel)offset.set(0,-.104,-.08).applyQuaternion(footQ);
      else{
        offset.set(0,-.067,.116).applyQuaternion(footQ);
        offset.add(up.set(0,-.037,.081).applyQuaternion(toeQ));
      }
      point.set(root.position.x-point.x-offset.x,0,root.position.z-point.z-offset.z);
      if(i>0)twist=Math.max(twist,f.lastQ.angleTo(f.thigh.quaternion)/RAD);
      f.lastQ.copy(f.thigh.quaternion);
      if(onGround&&probes){
        const sample=probes[f.side<0?0:1].measure();
        if(f.was){surfaceTotal+=sample.drift;surfaceWorst=Math.max(surfaceWorst,sample.drift)}
        surfaceMin=Math.min(surfaceMin,sample.y);surfaceMax=Math.max(surfaceMax,sample.y);
      }
      if(onGround){
        clearance=Math.max(clearance,height);
        if(f.was&&f.heel===heel){
          const d=point.distanceTo(f.prior)*1000;
          planted++;drift+=d;worst=Math.max(worst,d);
        }
      }
      sink=Math.max(sink,-height);
      f.prior.copy(point);f.heel=heel;f.was=onGround;
    }
  }

  results.push({name,clip:p.name,speed:round(speed),hz:round(frequency/4),cycles,planted,
    mesh:probes?round(surfaceTotal/(2*frequency)):null,maxStep:round(surfaceWorst),minY:round(surfaceMin),maxY:round(surfaceMax),
    perStep:round(drift/(2*frequency)),peak:round(worst),lift:round(clearance*1000),sink:round(sink*1000),turn:round(twist)});
}
const dirs={front:[1,0],back:[-1,0],left:[0,-1],right:[0,1],diagonal:[Math.SQRT1_2,Math.SQRT1_2]};
for(const [key,[forward,strafe]] of Object.entries(dirs)){
  const side=key==='left'||key==='right',back=key==='back';
  for(const [kind,speed,ads,sprint,crouch] of [
    ['walk',side?.73/1.1:back?.94/1.16:1.32/1.04,0,false,0],
    ['run',side?.995/.77:back?1.54/.8:2.31/.76,0,true,0],
    ['ads',2.93,1,false,0],['fast',4.94,0,false,0],['low',2.72,0,false,1],
    ['sprint',7.9,0,true,0]
  ]){
    if(kind==='sprint'&&(side||back))continue;
    run({name:key+'-'+kind,speed,forward,strafe,crouch,ads,sprint,armed:options.empty!=='1'});
  }
}
const report={results,base,lod,fps,vertices:probes?.map(p=>p.count)};
writeFileSync(output+'/'+(options.tag||'gait')+'.json',JSON.stringify(report,null,2));
console.table(results);
motion.dispose();body.getObjectByName('Boots').skeleton.dispose();releaseV4(base,lod);
