// Character-space diagnostics and world-space sole contacts for forward running.
// node tests/v4-run-test.mjs --speed=3.2 --clip=Run --trace
import '../tools/v4/node-assets.mjs';
import {Group,Vector3,Quaternion} from 'three';
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {loadV4,cloneV4,releaseV4,disposeIdleV4} from '../src/v4/assets.js';
import {bindMotion} from '../src/v4/motion-sampler.js';
import {createIK,relative,RAD,loop} from '../src/v4/motion-ik.js';
import {runningCycle} from '../src/v4/motion-running.js';
import {createRun} from '../src/v4/motion-run.js';
const options=Object.fromEntries(process.argv.slice(2).map(s=>[...s.replace(/^--/,'').split('='),true].slice(0,2)));
const physical=!!options.physical,live=physical||!!options.stage;
const root=new Group();
const actor=Number(options.actor||0),base=actor===2?'OP05':actor===6?'OP01':'M01';
const lod=options.lod||'near',output=options.out||'tests/v4-output/run';
mkdirSync(output,{recursive:true});
let rig,dispose,update;
if(live){
  const {createV4Actor}=await import('../src/v4/actor.js');
  const model=createV4Actor(root,{actor},Number(options.weapon||43),0,null,{lod});
  await model.ready;rig=model.rig;
  update=(dt,s)=>{model.update(dt,s);return model.pose;};
  dispose=()=>model.dispose();
}else{
  const {scene,animations}=await loadV4(base,lod);
  const axis=new Group(),body=cloneV4({scene}),bones={};
  root.add(axis);axis.rotation.y=Math.PI;axis.add(body);
  body.traverse(n=>{if(n.isBone)bones[n.name]=n;});
  rig={root,body,bones,animations,entry:{id:base},lod};

  const tracks=bindMotion(rig),ik=createIK(rig),run=createRun(rig,ik,tracks);
  update=(dt,s)=>{
    tracks.resetBind();
    tracks.sample(s.clip,s.phase);
    const p={base:s.clip,basePhase:s.phase,phase:s.phase,armed:s.armed,explicit:true,
      stride:s.stride,support:s.support,aim:false};
    if(!s.sourceMotion)run.apply(p,s,dt);
    return p;
  };
  dispose=()=>{body.getObjectByName('Boots').skeleton.dispose();releaseV4(base,lod);};
}
const {body,bones:b}=rig;
const mesh=body.getObjectByName('Boots'),a=mesh.geometry.attributes;
const point=new Vector3(),quaternion=new Quaternion(),q2=new Quaternion();
const xyz=name=>relative(b[name],new Vector3(),quaternion);
const unit=(name,x,y,z)=>{
  relative(b[name],point,q2);return new Vector3(x,y,z).applyQuaternion(q2);
};
const angle=(lo,mid,hi)=>180-lo.clone().sub(mid).angleTo(hi.clone().sub(mid))/RAD;
const deg=x=>x/RAD;
const mm=x=>x*1000;
const mag=(a,b)=>Math.hypot(a,b);
const round=x=>Math.round(1000*x)/1000;
const sum=a=>a.reduce((x,y)=>x+y,0);
const avg=a=>sum(a)/a.length;
function sole(side){
  const ids=[],pos=a.position,si=a.skinIndex,sw=a.skinWeight;
  for(let i=0;i<pos.count;i++)if(pos.getX(i)*side>0&&pos.getY(i)<.052)ids.push(i);
  const previous=new Float32Array(mesh.skeleton.boneMatrices.length);
  function project(m,i,row){
    let f=0;
    for(let j=0;j<4;j++){
      const v=sw.getComponent(i,j);
      if(!v)continue;
      const p=si.getComponent(i,j)*16+row;
      f+=v*(pos.getX(i)*m[p]+pos.getY(i)*m[p+4]+pos.getZ(i)*m[p+8]+m[p+12]);
    }
    return f;
  }

  let was=false;
  return contact=>{
    let min=Infinity,heel=min,ball=min,toe=min,low;
    const m=mesh.skeleton.boneMatrices;
    for(const id of ids){
      const y=mm(project(m,id,1)),z=pos.getZ(id);
      if(y<min){min=y;low=id;}
      if(z<-.035)heel=Math.min(heel,y);
      if(z>=.085&&z<.165)ball=Math.min(ball,y);
      if(z>.17)toe=Math.min(toe,y);
    }
    const slip=was&&contact?mm(mag(project(m,low,0)-project(previous,low,0),project(m,low,2)-project(previous,low,2))):0;
    was=contact;previous.set(m);
    return {min,heel,ball,toe,slip};
  };
}
const data=[];
for(const clip of options.clip?[options.clip]:['Run','Rifle_Run'])for(const speed of (options.speed?[+options.speed]:options.raw||options.stage?[0]:[0,4.94,7.9])){
  const armed=clip.startsWith('Rifle_'),T=armed?.76:.72;
  const {stride,support}=speed?runningCycle(speed):{stride:2.31,support:.325};
  const n=+(options.samples||144),dt=(speed?stride/speed:T)/n,frames=[];
  const soleL=sole(1),soleR=sole(-1);
  for(let i=physical?-n:0;i<=n;i++){
    rig.root.position.z=-stride*(i-(physical?1:0))/n;
    const state={armed,melee:-1,speed:1,time:(i+n)*dt,forward:1,sprinting:speed>6,physical,
      locomotionSpeed:speed||stride/T,travel:stride/n,sourceMotion:!!options.raw,stride,support};
    if(!physical){state.clip=clip;state.phase=i/n;}
    const p=update(dt,state);
    if(i<0)continue;
    const phase=p.basePhase??p.phase;
    root.updateMatrixWorld(true);mesh.skeleton.update();
    const l=soleL(phase<support),r=soleR(loop(phase+.5)<support);

    const thigh=xyz('ThighL'),shin=xyz('ShinL'),ankle=xyz('FootL'),arm=xyz('UpperArmL'),fore=xyz('ForearmL'),wrist=xyz('HandL');
    const hip=xyz('Hips'),neck=xyz('Neck'),head=xyz('Head'),tilt=neck.clone().sub(hip);
    const boot=unit('FootL',0,0,1);
    const values={phase,hip:mm(hip.y),tilt:deg(Math.atan2(tilt.z,tilt.y)),head:mm(head.y),knee:angle(thigh,shin,ankle),thigh:deg(Math.atan2(shin.z-thigh.z,thigh.y-shin.y)),
      az:mm(ankle.z),ay:mm(ankle.y),boot:deg(Math.atan2(-boot.y,boot.z)),toeBend:deg(-b.ToeL.rotation.x),ground:l.min,heel:l.heel,ball:l.ball,slip:l.slip,groundR:r.min,slipR:r.slip,
      elbow:angle(arm,fore,wrist),hand:mm(wrist.z-hip.z),wrist:mm(wrist.y-hip.y),liftR:mm(xyz('FootR').y),cross:Math.sign((ankle.z-xyz('FootR').z)*(wrist.z-xyz('HandR').z))};
    assert(Object.values(values).every(Number.isFinite));
    frames.push(Object.fromEntries(Object.entries(values).map(([k,x])=>[k,round(x)])));
  }
  const summary={clip,speed,stepHz:round(2/(n*dt)),stride,support,perStepSlip:round(sum(frames.map(f=>f.slip+f.slipR))/2),
    full:round(avg(frames.filter(f=>f.phase<support).map(f=>+(f.heel<2&&f.ball<2)))),
    flight:round(avg(frames.map(f=>+(Math.min(f.ground,f.groundR)>3)))),contra:round(avg(frames.map(f=>+(f.cross<0))))};
  for(const k of ['hip','tilt','head','knee','thigh','boot','ground','slip','elbow','hand']){
    const values=frames.map(x=>x[k]);
    summary[k]=[Math.min(...values),Math.max(...values)];
  }

  console.log(JSON.stringify(summary));
  if(options.trace)console.table(frames.filter((f,i)=>!(i%(+options.step||6))));
  data.push({summary,frames});
}
writeFileSync(join(output,(options.tag||'measure')+'.json'),JSON.stringify(data,null,2));
dispose();disposeIdleV4();

