// Pick a compact cross-body carry for a run. Reject severe chest, limb,
// thigh and sight intersections against the deformed M01 outer surfaces.
import {testRig} from './v4-weapon-rig.mjs';
import {armSolver} from '../src/v4/weapon-ik.js';
import {assemble} from '../src/v4/weapon-mechanism.js';
import {fitWeapon} from '../src/v4/weapon-fit.js';
import {createMotion} from '../src/v4/motion.js';
import {SurfaceProbe,MASK} from './v4-qa-scan.mjs';
import {intersection,skeletal} from './v4-qa-observe.mjs';
import {weapons,options,select} from './v4-qa-lib.mjs';
import {writeFileSync,mkdirSync} from 'node:fs';

const folder='tests/v4-output/weapon';mkdirSync(folder,{recursive:true});
const test=await testRig('near'),rig=test.rig;
const solver=armSolver(rig),motion=createMotion(rig);
const all=select(weapons,'id',options.guns).filter(s=>s.proto!==5&&![110,111,112,114,115,118,119].includes(s.id)).map(s=>({id:s.id}));
const {round,min,max,abs}=Math;
let seed=86;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const baseline=[-12,6,-22,26,4,-6];
const preferred=[-18,29,-9,23,5,-5];
function candidates(row,stage){
  if(stage===1)return [baseline,preferred,...row.values.slice(0,6).map(x=>x.params)];
  seed=3645*row.id+120;
  const choices=[baseline,preferred];
  for(const yaw of [13,20,26,31])for(const z of [-32,-8,19,42])
    choices.push([-11,28,z,yaw,5,-8]);
  for(let i=0;i<42;i++){
    choices.push([round(random()*70-55),round(random()*72-11),round(random()*78-38),
      round(random()*22+12),round(random()*15-3),round(random()*24-18)]);
  }
  return choices;
}
const samples=[
  [['Rifle_Run',.24],['Rifle_RunLeft',.65]],
  [['Rifle_Run',0],['Rifle_Run',.26],['Rifle_Run',.51],['Rifle_Run',.75],
    ['Rifle_RunBack',.86],['Rifle_RunLeft',.38],['Rifle_RunRight',.285]]
];
function fit({data,armL,armR,wristL,wristR,phase,clip,shift},row,labels){
  const hits=intersection(row,labels),h={};
  for(const item of hits)h[item.kind]=(h[item.kind]||0)+item.len;
  const [x,y,z,yaw,pitch,roll]=data.params;
  const over=max(0,58-armL,armL-83),rear=max(0,53-armR,armR-108);
  const bend=max(0,wristL-44,wristR-40);
  let penalty=(h.self||0)*4+(h.weapon||0)*.47+(h.face||0)*6+max(0,(h.stock||0)-31)*.46;
  penalty+=over**2*1.2+rear**2*.7+bend**2*.97+max(0,shift-8);
  penalty+=.065*(armL-70)**2+.045*(armR-88)**2;
  penalty+=.34*(yaw-25)**2+.013*(y-28)**2+.007*(x+10)**2+.008*(z+14)**2+.112*(roll+6)**2+.105*(pitch-4)**2;
  data.cost+=penalty;data.frames.push({phase,clip,armL,armR,wristL,wristR,shift,...h});
}
let total=0;
const start=performance.now();
for(let stage=0;stage<2;stage++){
  for(let i=0;i<all.length;i+=15){
    const batch=all.slice(i,i+15),probe=new SurfaceProbe({rig});
    try{
      for(const row of batch){
        const m=assemble(row.id,0,null),setup=fitWeapon(m);
        rig.body.add(m.root);rig.gun=m.root;rig.gunRig=m.gun;
        probe.gun();
        const choices=candidates(row,stage);
        row.values=[];
        for(const params of choices){
          const data={params,cost:0,frames:[]};row.values.push(data);
          setup.carry=params;
          for(const [clip,phase] of samples[stage]){
            const state={clip,phase,armed:true,melee:-1};
            solver.restore();
            const pose=motion.update(0,state);
            m.update(0,state,pose);solver.play(m,setup,pose,state);
            rig.root.updateMatrixWorld(true);
            const {elbowL,elbowR,wristL,wristR}=skeletal({rig});
            probe.add({data,armL:elbowL,armR:elbowR,wristL,wristR,phase,clip,shift:solver.shift*1000},MASK.GUN|MASK.BODY);
            total++;
          }
        }
        m.dispose();solver.restore();
      }
      probe.finish(fit);
    }finally{probe.close()}
    for(const row of batch){
      if(stage===1)row.initial=row.values[0];
      row.values.sort((a,b)=>a.cost-b.cost);
    }
    console.log(stage,i+batch.length,'/',all.length,total,'samples',round(.001*(performance.now()-start))+'s');
  }
}
motion.dispose();test.dispose();
const out=['// Chest-relative run correction: XYZ (mm), extra yaw/pitch/roll (degrees).',
  '// Fit with node tests/v4-weapon-carry.mjs --write.',
  'export const carries={'];
for(const row of all)out.push('  '+row.id+':['+row.values[0].params.join(',')+'], // '+weapons[row.id].name);
out.push('};','');
writeFileSync(folder+'/carry'+(options.guns?'-select':'')+'.json',JSON.stringify(all.map(r=>({id:r.id,initial:r.initial,best:r.values[0]})),null,2));
if(options.write&&!options.guns)writeFileSync('src/v4/weapon-carry.js',out.join('\n'));
