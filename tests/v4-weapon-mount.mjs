// Fit stock placement to actual deformed V4 surfaces. Run from the game root.
// The scanner uses the original Workshop triangle kernel via v4-qa-scan.
// Reproducible single-process search, no changes to stock meshes or gameplay.
import {Vector3,Quaternion} from 'three';
import {testRig} from './v4-weapon-rig.mjs';
import {armSolver} from '../src/v4/weapon-ik.js';
import {assemble} from '../src/v4/weapon-mechanism.js';
import {fitWeapon} from '../src/v4/weapon-fit.js';
import {bindMotion} from '../src/v4/motion-sampler.js';
import {ACTION} from '../src/v4/motion-actions.js';
import {SurfaceProbe,MASK} from './v4-qa-scan.mjs';
import {intersection} from './v4-qa-observe.mjs';
import {weapons,options,select} from './v4-qa-lib.mjs';
import {writeFileSync,mkdirSync} from 'node:fs';

const folder='tests/v4-output/weapon';mkdirSync(folder,{recursive:true});
const test=await testRig('near',false,options.base||'M01'),rig=test.rig;
const solver=armSolver(rig),tracks=bindMotion(rig),cov=new Map();
const candidates=select(weapons,'id',options.guns).filter(g=>g.proto!==5&&![110,111,125].includes(g.id));
let seed=9146;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const round=Math.round;
const poseList=[['Rifle_Aim',.31],['Rifle_Crouch',.9],['Rifle_Fire',.15]];
const yAxis=new Vector3(0,1,0),roll=new Quaternion();
function aimVariants(m,fit){
  seed=89473+m.spec.id*311;
  const list=[[0,0,0,0,0,0]];
  for(let z=-48;z<=4;z+=4)list.push([0,0,z,0,0,0]);
  const broad=fit.drum||fit.tube||[117,113,139,80,38,3].includes(m.spec.id);
  for(let i=0;i<(broad?104:14);i++){
    const x=round(rand()*(broad?69:28)-(broad?49:20));
    const y=round(rand()*(broad?74:24)-(broad?55:13));
    const z=round(rand()*(broad?82:45)-(broad?56:42));
    const dz=broad&&fit.support==='cradle'?round(rand()*56-7):0;
    const dx=fit.drum&&fit.support==='cradle'?-round(rand()*8):0;
    const yaw=fit.drum?round(rand()*28-10):0;
    list.push([x,y,z,dz,dx,yaw]);
  }
  return list;
}
function rate(tag,row,labels){
  const {id,phase,tuple,angle,shift,tube}=tag;
  const hits=intersection(row,labels);
  const h={};
  for(const t of hits)h[t.kind]=(h[t.kind]||0)+t.len;
  const gap=h.stock?0:row.g?.[9][0]??0;
  const contact=h.hand?0:row.g?.[1][0]??0;
  const metric={gap,phase,angle,shift,...h};
  const safe=Math.max(0,(h.stock||0)-36);
  let score=safe*.8+Math.min(safe,120)*1.1;
  score+=2*(h.weapon||0)+4*(h.face||0)+4*(h.self||0);
  if(![157,159,124,33,62].includes(id))score+=(h.mag||0)*.8;
  if(!tube&&id!==135)score+=Math.max(0,gap-2)**1.5*2;
  score+=Math.max(0,contact-2)*44+Math.max(0,angle-42)**2*.45+shift*.3;
  const [x,y,z,dz,dx,yaw]=tuple;
  score+=.007*x*x+.012*y*y+.001*z*z+.01*dz*dz+.04*dx*dx+.023*yaw*yaw;
  const byGun=cov.get(id),entry=byGun.get(tuple);
  entry.cost+=score*(phase===.31?1:phase===.15?.41:.69);
  entry.frames.push(metric);
}
const started=performance.now();
for(let batch=0;batch<candidates.length;batch+=15){
  const probe=new SurfaceProbe({rig});
  try{
    for(const {id} of candidates.slice(batch,batch+15)){
      const m=assemble(id,0,null),fit=fitWeapon(m,false);
      const ofs=fit.offset.clone(),at=fit.hold.clone(),rot=fit.holdQ.clone();
      rig.body.add(m.root);rig.gun=m.root;rig.gunRig=m.gun;
      probe.gun();
      const t=aimVariants(m,fit);
      const stats=new Map();cov.set(id,stats);
      for(const tuple of t){
        const [x,y,z,dz,dx,yaw]=tuple;
        stats.set(tuple,{tuple,cost:0,frames:[]});
        fit.offset.set(x*.001,y*.001,z*.001).add(ofs);
        fit.hold.set(dx*.001,0,dz*.001).add(at);
        fit.holdQ.copy(rot).premultiply(roll.setFromAxisAngle(yAxis,yaw*Math.PI/180));
        for(const [clip,phase] of poseList){
          const state={clip,phase},pose={...ACTION[clip],phase};
          solver.restore();tracks.resetBind();tracks.sample(clip,phase);
          m.update(0,state,pose);solver.play(m,fit,pose,state);
          rig.root.updateMatrixWorld(true);
          const angle=Math.max(solver.r.angle,solver.l.angle),shift=solver.shift*1000;
          probe.add({id,phase,tuple,angle,shift,tube:fit.tube},MASK.GUN|MASK.BODY|MASK.CONTACT);
        }
      }
      m.dispose();solver.restore();
    }
    probe.finish(rate);
  }finally{probe.close()}
  const data=Object.fromEntries([...cov].map(([id,items])=>{
    const all=[...items.values()].sort((a,b)=>a.cost-b.cost);
    return [id,{initial:[...items.values()][0],best:all.slice(0,4)}];
  }));
  writeFileSync(folder+'/mount-fit'+(options.guns?'-select':'')+'.json',JSON.stringify(data,null,2));
  console.log('Fit',cov.size,'/',candidates.length,Math.round((performance.now()-started)*.001)+'s');
}
test.dispose();
const rows=[...cov].map(([id,items])=>({id,...[...items.values()].sort((a,b)=>a.cost-b.cost)[0]}));
for(const r of rows.slice().sort((a,b)=>b.cost-a.cost).slice(0,12))console.log(r.id,round(r.cost),r.tuple);
if(!options.guns&&options.write){
  const out=['// Shoulder and fore-end corrections measured by tests/v4-weapon-mount.mjs.',
    '// mm XYZ translation, mm support Z/X, support yaw in degrees. M01 base.',
    'export const seats={'];
  for(const {id,tuple} of rows)if(tuple.some(Boolean))out.push('  '+id+':['+tuple.join(',')+'], // '+weapons[id].name);
  out.push('};','');writeFileSync('src/v4/weapon-seat.js',out.join('\n'));
}

