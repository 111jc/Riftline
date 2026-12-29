import '../tools/v4/node-assets.mjs';
import {Scene,Vector3,Quaternion} from 'three';
import {mkdirSync,writeFileSync} from 'node:fs';
import {createV4Actor} from '../src/v4/actor.js';
import {V4_IDS} from '../src/v4/catalog.js';
import {relative} from '../src/v4/motion-ik.js';
import {SurfaceProbe,MASK} from './v4-qa-scan.mjs';
import {intersection,skeletal} from './v4-qa-observe.mjs';
import {options} from './v4-qa-lib.mjs';
import assert from 'node:assert/strict';
const dir='tests/v4-output/motion/';
mkdirSync(dir,{recursive:true});
const actor=V4_IDS.indexOf(options.actor||'V4OP05'),gun=Number(options.gun??43);
assert(actor>=0);
const model=createV4Actor(new Scene(),{actor},gun,0,null,{lod:options.lod||'near'});
await model.ready;
const {rig,weapon}=model,b=rig.bones;
const probe=new SurfaceProbe(model);
probe.gun();
const list=(key,fallback)=>String(options[key]??fallback).split(',').map(Number);
const candidates=[];
for(const x of list('dx','0,-25,25,50'))for(const y of list('dy','0,-40,-80'))
for(const z of list('dz','0,-45,45'))for(const rotate of list('rotate','0,-.39,.39')){
  candidates.push({x,y,z,rotate,sample:[],peak:0,score:0,wrist:0,bad:0});
}
const states=[];
const base={physical:true,armed:true,aiming:true,ads:1,crouch:1,melee:-1,aimPitch:0};

if(options.mode==='entry'){
  for(const [prone,eye] of [[.14,.847],[.3,.756],[.37,.671],[.55,.573],[.65,.521],[.75,.47]]){
    states.push({...base,prone,eye});
  }
}else{
  for(const phase of [0,.125,.25,.375,.5,.625,.75,.875]){
    states.push({...base,prone:1,eye:.426,forward:1,speed:.27,locomotionSpeed:1.2,crawlCycle:phase*2*Math.PI});
  }
  for(const aimPitch of list('pitch','0,-.18,.18'))states.push({...base,prone:1,eye:.426,aimPitch});
}
const temp=new Vector3(),rotation=new Quaternion();
try{
  for(const [j,state] of states.entries()){
    model.update(0,state);weapon.restore();
    const socket=b.Carbine.position.clone(),clavicle=b.ClavicleL.quaternion.clone();
    relative(b.Chest,temp,rotation);rotation.invert();
    for(const [i,c] of candidates.entries()){
      weapon.restore();
      b.Carbine.position.copy(socket).add(temp.set(c.x,c.y,c.z).multiplyScalar(.001).applyQuaternion(rotation));
      b.ClavicleL.quaternion.copy(clavicle);b.ClavicleL.rotateY(c.rotate);
      weapon.update(0,state,model.pose);model.root.updateMatrixWorld(true);
      const k=skeletal(model),wrist=Math.max(k.wristR,k.wristL);
      c.wrist=Math.max(c.wrist,wrist);
      probe.add({i,j},MASK.BODY+MASK.GUN);
    }
    weapon.restore();
    b.Carbine.position.copy(socket);b.ClavicleL.quaternion.copy(clavicle);
  }
  probe.finish(({i,j},surface,labels)=>{
    const c=candidates[i];
    const hits=intersection(surface,labels).filter(h=>!['hand','stock','mag'].includes(h.kind));
    if(hits.length)c.bad++;
    let cost=0;
    for(const h of hits){
      const mul=h.kind==='face'?3:h.kind==='self'?2:1;
      cost+=h.len*mul;
      c.peak=Math.max(c.peak,h.len);
    }
    c.score+=cost;c.sample.push(Math.round(cost));
  });
}finally{probe.close();model.dispose()}

function value(c){return c.score+Math.max(0,c.wrist-55)**2+c.bad*10+
  Math.hypot(c.x,c.y,c.z)*.102+Math.abs(c.rotate)*7}
candidates.sort((a,b)=>value(a)-value(b));
writeFileSync(dir+(options.tag||'fits')+'.json',JSON.stringify({actor,gun,states,candidates},null,2));
console.table(candidates.slice(0,10).map(({sample,...row})=>({...row,score:row.score.toFixed(1),wrist:row.wrist.toFixed(1),sample:sample.join('/')})));
