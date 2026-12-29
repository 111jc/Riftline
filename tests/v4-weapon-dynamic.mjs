// Profile high-angle and manipulation poses with the same triangle scanner
// as the independent acceptance matrix. This utility never edits the game.
import {testRig} from './v4-weapon-rig.mjs';
import {SurfaceProbe,MASK} from './v4-qa-scan.mjs';
import {intersection} from './v4-qa-observe.mjs';
import {weapons,options,select} from './v4-qa-lib.mjs';
import {writeFileSync,mkdirSync} from 'node:fs';
const folder='tests/v4-output/weapon';mkdirSync(folder,{recursive:true});
const test=await testRig(options.lod||'near',true,options.base||'M01');
const {rig,weapon}=test;
const poses=(options.clips||'Reload,Switch,Rifle_Pitch').split(',');
const steps=Number(options.steps||14);
const ids=select(weapons,'id',options.guns);
const parts=(options.kit||'00000').split('').map(Number);
const rows=[];
const started=performance.now();
for(let i=0;i<ids.length;i+=18){
  const batch=ids.slice(i,i+18);
  const probe=new SurfaceProbe({rig});
  try{
    for(const spec of batch){
      weapon.setWeapon(spec.id,0,parts);
      probe.gun();
      for(const clip of poses){
        for(let j=0;j<=steps;j++){
          const phase=j/steps;
          const met=test.sample(clip,phase,{ammo:0,stock:18});
          const tag={id:spec.id,name:spec.name,clip,phase:+phase.toFixed(4),muzzleY:+met.muzzle[1].toFixed(3),
            angleL:+met.angleL.toFixed(2),angleR:+met.angleR.toFixed(2),shift:+met.shift.toFixed(3)};
          probe.add(tag,MASK.GUN|MASK.BODY|(options.contact?MASK.CONTACT:0));
        }
      }
    }
    probe.finish((tag,row,labels)=>{
      const hits=intersection(row,labels);
      for(const h of hits)tag[h.kind]=+(h.len+(tag[h.kind]||0)).toFixed(3);
      tag.hits=hits.filter(h=>h.len>8);
      rows.push(tag);
    });
  }finally{probe.close()}
  console.log(i+batch.length,'/',ids.length,rows.length,Math.round(.001*(performance.now()-started))+'s');
}
test.dispose();
writeFileSync(folder+'/dynamic-'+(options.tag||'baseline')+'.json',JSON.stringify(rows));
for(const clip of poses){
  const checks=rows.filter(r=>r.clip===clip);
  for(const k of ['face','self','weapon','stock']){
    const bad=checks.filter(r=>r[k]>8).sort((a,b)=>b[k]-a[k]);
    console.log(clip,k,bad.length,'/',checks.length,'>300',bad.filter(r=>r[k]>300).length,
      bad.slice(0,6).map(r=>r.id+'@'+r.phase+'='+Math.round(r[k])).join(' '));
  }
}

