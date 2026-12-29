import {testRig} from './v4-weapon-rig.mjs';
import {createMotion} from '../src/v4/motion.js';
import {SurfaceProbe,MASK} from './v4-qa-scan.mjs';
import {intersection} from './v4-qa-observe.mjs';
import {weapons,options,select} from './v4-qa-lib.mjs';
import {writeFileSync,mkdirSync} from 'node:fs';
const folder='tests/v4-output/weapon';mkdirSync(folder,{recursive:true});
const test=await testRig('near',false,options.base||'M01');
const {rig,weapon}=test,motion=createMotion(rig);
const poses=(options.poses||'stand,prone,crouch').split(',');
const angles=(options.angles||'0,-.32,-.55,-.75,-1.2,-1.51,.63,1.1').split(',').map(Number);
const ids=select(weapons,'id',options.guns);
const parts=(options.kit||'00000').split('').map(Number);
const rows=[];
for(let i=0;i<ids.length;i+=20){
  const batch=ids.slice(i,i+20);
  const probe=new SurfaceProbe({rig});
  try{
    for(const spec of batch){
      weapon.setWeapon(spec.id,0,parts);
      probe.gun();
      for(const mode of poses){
        const low=mode==='prone'||mode==='crawl';
        motion.reset();
        for(const pitch of angles){
          const state={physical:true,armed:true,time:1.5,ads:1,aiming:true,melee:-1,aimPitch:pitch,
            prone:low?1:0,eye:low?.38:mode==='crouch'?1.1:1.62,crouch:mode==='crouch'?1:0,
            speed:mode==='crawl'?.23:0,forward:1,groundAt:()=>0};
          weapon.restore();
          const pose=motion.update(0,state);
          weapon.update(0,state,pose);rig.root.updateMatrixWorld(true);
          const met=weapon.metrics();
          probe.add({id:spec.id,name:spec.name,mode,pitch,limit:+met.groundLimit.toFixed(2),
            y:+met.muzzle[1].toFixed(3),angleL:+met.angleL.toFixed(1),angleR:+met.angleR.toFixed(1)},MASK.GUN|MASK.BODY);
        }
      }
    }
    probe.finish((tag,row,labels)=>{
      const hits=intersection(row,labels);
      for(const h of hits){
        const k=/head|face|comms|goggle|respirator|helmet/i.test(h.a)?'face':h.kind;
        tag[k]=+(h.len+(tag[k]||0)).toFixed(3);
      }
      tag.hits=hits;
      rows.push(tag);
    });
  }finally{probe.close()}
}
motion.dispose();test.dispose();
writeFileSync(folder+'/live-'+(options.tag||'baseline')+'.json',JSON.stringify(rows));
for(const mode of poses){
  const checks=rows.filter(r=>r.mode===mode);
  for(const k of ['face','self','weapon','stock']){
    const bad=checks.filter(r=>r[k]>8).sort((a,b)=>b[k]-a[k]);
    console.log(mode,k,bad.length,'/',checks.length,'>300',bad.filter(r=>r[k]>300).length,
      bad.slice(0,6).map(r=>r.id+'@'+r.pitch+'='+Math.round(r[k])).join(' '));
  }
}

