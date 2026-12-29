// Offline calibration of long stocks, mounted foregrips and prone carries.
// The generated corrections are additive, in millimetres and degrees.
// node tests/v4-weapon-brace.mjs --write    (uses local Workshop C++ kernel)
import {testRig} from './v4-weapon-rig.mjs';
import {armSolver} from '../src/v4/weapon-ik.js';
import {assemble} from '../src/v4/weapon-mechanism.js';
import {bracing} from '../src/v4/weapon-brace.js';
import {fitWeapon} from '../src/v4/weapon-fit.js';
import {createMotion} from '../src/v4/motion.js';
import {SurfaceProbe,MASK} from './v4-qa-scan.mjs';
import {intersection} from './v4-qa-observe.mjs';
import {weapons,options,select} from './v4-qa-lib.mjs';
import {normalizeAttachments} from '../src/attachments.js';
import {writeFileSync,mkdirSync,readFileSync} from 'node:fs';
const folder='tests/v4-output/weapon';mkdirSync(folder,{recursive:true});
const test=await testRig('near'),rig=test.rig;
const solver=armSolver(rig),motion=createMotion(rig);
let seed=47272;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const {round,min,max}=Math;
const samples=[
  [['Rifle_Aim',.31],['Rifle_Crouch',.9],['Rifle_Fire',.15]],
  [['Rifle_Prone',.98],['Rifle_Crawl',.41]],
  [['Rifle_Run',.26],['Rifle_WalkLeft',.62],['Rifle_RunBack',.53]]
];
const stocks=!!options.stocks;
const variants=stocks?Array.from({length:16},(_,i)=>[0,i>>2,i%4,0,0]):
  [null,[1,1,1,1,1],[2,2,2,2,2],[3,3,3,3,4]];
const eligible=select(weapons,'id',options.guns).filter(g=>g.proto!==5);
const all=[];
for(const spec of eligible){
  const used=new Set();
  for(const kit of variants){
    const parts=normalizeAttachments(spec,kit),code=stocks?4*parts[1]+parts[2]:parts[1];
    if(used.has(code))continue;
    used.add(code);
    if(stocks&&parts[1]===parts[2])continue;
    all.push({id:spec.id,parts,code,index:spec.id*(stocks?16:4)+code,
      base:stocks?bracing[spec.id*4+parts[1]]:null});
  }
}
const zero=[0,0,0,0,0];
function variantsOf(row,mode,stage){
  const before=row.scores?.[mode];
  const baseline=row.base?.[mode]||zero;
  if(stage===0)return [baseline];
  if(!before||stage===1&&before[0].cost<(stocks?380:115)||stage===2&&before.length===1)return [];
  if(stage===3&&before[0].cost<(stocks?840:410)||stage===4&&before[0].frames.length>1)return [];
  seed=row.index*1069+mode*1987+stage*8129;
  if(stage===2||stage===4)return [baseline,zero,...before.slice(0,9).map(r=>r.tuple)];
  if(stage===3){
    const list=[zero,before[0].tuple],bound=[125,120,100,35,mode===1?47:22];
    for(let i=0;i<44;i++){
      const start=before[0].tuple;
      list.push(start.map((v,k)=>round(max(-bound[k],min(bound[k],v+(rand()-.5)*[49,58,52,20,21][k])))));
    }
    return list;
  }
  const list=[baseline,zero];
  if(!mode){
    for(const x of [-42,-16,9,30])for(const yaw of [-30,-14,0])
      list.push([x,-5,11,yaw,0]);
    for(const x of [-18,3,21])for(const z of [20,39])list.push([x,0,z,0,0]);
  }else if(mode===1){
    for(const x of [-90,-49,-26,0,32])for(const y of [-46,9,55])
      list.push([x,y,16,0,0]);
    for(const y of [22,58,100])for(const yaw of [16,32])list.push([-48,y,-32,yaw,-24]);
  }else{
    for(const x of [-41,-22,0,16])for(const z of [12,36,59])list.push([x,8,z,0,0]);
  }
  const count=Number(options.n||(stocks?15:47));
  for(let i=0;i<count;i++){
    let x=round(rand()*110-68),y=round(rand()*105-54),z=round(rand()*70-17);
    let yaw=round(rand()*33-30),roll=round(rand()*31-15);
    if(mode===1){x-=23;y+=31;z-=21;yaw+=22;roll=round(rand()*72-44)}
    if(mode===2){x=round(x*.81);yaw=round(yaw*.55);roll=round(roll*.68)}
    list.push([x,y,z,yaw,roll]);
  }
  return list;
}
function rate(tag,row,labels){
  const {entry,mode,phase,angle,shift,tube,index}=tag;
  const hits=intersection(row,labels);
  const h={};
  for(const t of hits)h[t.kind]=(h[t.kind]||0)+t.len;
  const gap=h.stock?0:row.g?.[9][0]??0;
  const metric={gap,phase,angle,shift,...h};
  const {tuple}=entry;
  const [x,y,z,yaw,roll]=tuple;
  const safe=max(0,(h.stock||0)-56);
  let cost=Math.pow(safe,.85)*1.25+min(safe,120);
  cost+=1.5*(h.weapon||0)+6*(h.face||0)+6*(h.self||0);
  if(!tube&&mode!==2&&index!==135&&gap>0)
    cost+=max(0,gap-(mode===0?6:14))**1.35*1.45;
  cost+=max(0,angle-49)**2*1.6+max(0,shift-55)*.53;
  cost+=.009*x*x+.012*y*y+.005*z*z+.085*yaw*yaw+.082*roll*roll;
  entry.cost+=cost;
  entry.frames.push(metric);
}
let tested=0;
function probeBatch(rows,stage){
  const probe=new SurfaceProbe({rig});
  try{
    for(const row of rows){
      const {id,parts}=row;
      const choices=samples.map((_,mode)=>variantsOf(row,mode,stage));
      if(choices.every(s=>!s.length))continue;
      const m=assemble(id,0,parts),fit=fitWeapon(m);
      rig.body.add(m.root);rig.gun=m.root;rig.gunRig=m.gun;
      probe.gun();
      row.scores??=[];
      const brace=[null,null,null];
      fit.brace=brace;
      for(let mode=0;mode<choices.length;mode++){
        const pick=choices[mode];
        if(!pick.length)continue;
        const entries=row.scores[mode]=[];
        for(const tuple of pick){
          const entry={tuple,cost:0,frames:[]};
          brace[mode]=tuple;
          entries.push(entry);
          const poses=samples[mode];
          for(const [clip,phase] of (stage%2===1?poses.slice(0,1):poses)){
            const state={clip,phase,armed:true,melee:-1};
            solver.restore();
            const pose=motion.update(0,state);
            m.update(0,state,pose);solver.play(m,fit,pose,state);
            rig.root.updateMatrixWorld(true);
            const angle=max(solver.r.angle,solver.l.angle),shift=solver.shift*1000;
            const mask=MASK.GUN|MASK.BODY|(stage%2===0&&mode===0&&phase===.31?MASK.CONTACT:0);
            probe.add({entry,index:id,mode,phase,angle,shift,tube:fit.tube},mask);
            tested++;
          }
        }
        brace[mode]=null;
      }
      m.dispose();solver.restore();
    }
    if(probe.rows.length)probe.finish(rate);
  }finally{probe.close()}
  for(const row of rows)for(const r of row.scores)r.sort((a,b)=>a.cost-b.cost);
}
const started=performance.now();
const filename=folder+'/brace'+(stocks?'-stocks':'')+(options.guns?'-select':'')+'.json';
if(options.resume){
  const point=JSON.parse(readFileSync(filename,'utf8'));
  for(let i=0;i<all.length;i++){
    const data=point[i],row=all[i];
    if(row.id!==data.id||row.code!==data.code)throw Error('Mismatched checkpoint');
    row.initial=data.initial;row.scores=data.best.map(value=>[value]);
  }
}
for(let stage=options.resume?3:0;stage<5;stage++){
  for(let i=0;i<all.length;i+=24){
    probeBatch(all.slice(i,i+24),stage);
    console.log('brace',stage,min(i+24,all.length),'/',all.length,tested,'samples',round((performance.now()-started)*.001)+'s');
  }
  for(const row of all)if(!stage)row.initial=row.scores.map(r=>r[0]);
  writeFileSync(filename,JSON.stringify(all.map(({id,code,initial,scores})=>({id,code,initial,best:scores.map(s=>s[0])})),null,2));
}
motion.dispose();test.dispose();
const out=['// Calibrated shoulder placement by weapon × grip slot. Coordinates are',
  '// XYZ (millimetres), extra thorax yaw and receiver roll (degrees).',
  '// Runtime interpolates aim, low and carry corrections. Refit with',
    stocks?'// node tests/v4-weapon-brace.mjs --write --stocks':'// node tests/v4-weapon-brace.mjs --write',
  stocks?'export const stockBracing={':'export const bracing={'];
const stats=[0,0,0];
for(const row of all){
  const modes=row.scores.map((list,i)=>{
    const {tuple}=list[0];
    if(!tuple.some(Boolean))return null;
    stats[i]++;return tuple;
  });
  const changed=stocks?JSON.stringify(modes)!==JSON.stringify(row.base||[null,null,null]):modes.some(Boolean);
  if(changed)out.push('  '+row.index+':'+JSON.stringify(modes)+', // '+weapons[row.id].name+' · '+row.code);
}
console.log('Adjusted',stats);
out.push('};','');
if(options.write&&!options.guns)writeFileSync(stocks?'src/v4/weapon-brace-variants.js':'src/v4/weapon-brace.js',out.join('\n'));
