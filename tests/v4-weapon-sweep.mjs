import {testRig} from './v4-weapon-rig.mjs';
import {weapons,gunCacheStats} from '../src/op-weapons.js';
import {V4_ACTIONS} from '../src/v4/motion-actions.js';
import {Vector3} from 'three';
import {writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';

const full=process.argv.includes('--full'),lod=process.argv.find(a=>a.startsWith('--lod='))?.slice(6)||'near';
const test=await testRig(lod,full);
const actions=V4_ACTIONS.filter(a=>a.armed&&(full||a.name==='Reload'||a.kind==='source'));
const selected=process.argv.slice(2).filter(n=>/^\d+$/.test(n)).map(Number);
const cases=selected.length?selected:weapons.map(s=>s.id);
const sets=process.argv.includes('--parts')?['00000','11111','22222','33333','22224','33314']:['00000'];
const output={full,lod,actions:actions.map(a=>a.name),sets,cases:[],samples:0,maxError:0,worst:[]};
function peak(o,key,value,clip,phase){
  if(!o[key]||o[key][0]<value)o[key]=[value,clip,phase];
}
const temp=new Vector3(),trigger=new Vector3(),support=new Vector3(),dir=new Vector3();
const all=Object.values(test.rig.bones);
for(const id of cases){
  const spec=weapons[id];
  for(const kit of sets){
    const row={id,name:spec.name,kit};output.cases.push(row);
    test.weapon.setWeapon(id,id%7,kit.split('').map(Number));
    const {gun,gunRig}=test.rig;
    assert.equal(gun.name,spec.name);
    assert.equal(gunRig.spec.id,id);
    for(const a of actions){
      const count=a.name==='Reload'?64:a.name==='Rifle_Fire'?20:5;
      for(let i=0;i<=count;i++){
        const phase=i/count,m=test.sample(a.name,phase),err=Math.max(m.errorR,m.errorL);
        assert(m.armed&&m.visible&&m.id===id);
        output.samples++;
        assert.ok(Number.isFinite(err)&&[...m.muzzle,...m.direction,m.angleR,m.angleL].every(Number.isFinite));
        if(!i)for(const n of all)assert.ok(n.matrixWorld.elements.every(Number.isFinite));
        const moving=(a.name==='Reload'||a.name==='Rifle_Fire');
        if(!moving){
          const muzzle=gun.localToWorld(temp.set(0,(gunRig.spec.muzzleY??(spec.proto===5?2:0))*.001,gunRig.spec.muzzle*.001));
          const error=muzzle.distanceTo(test.weapon.getMuzzle(new Vector3()));
          peak(row,'muzzle',error,a.name,phase);
          if(a.name==='Rifle_Aim'&&!i){
            gun.worldToLocal(trigger.fromArray(m.wristR));gun.worldToLocal(support.fromArray(m.wristL));
          }
          const r=gun.worldToLocal(temp.fromArray(m.wristR)).distanceTo(trigger);
          const l=gun.worldToLocal(temp.fromArray(m.wristL)).distanceTo(support);
          peak(row,'drift',Math.max(l,r),a.name,phase);
        }
        peak(row,'error',err,a.name,phase);
        peak(row,moving?'workR':'r',m.angleR,a.name,phase);
        peak(row,moving?'workL':'l',m.angleL,a.name,phase);
        peak(row,moving?'reloadShift':'shift',m.shift,a.name,phase);
        if(a.name==='Rifle_Aim'&&!i)row.aim={angle:[m.angleR,m.angleL],gap:m.stockGap,slide:m.slide,style:m.kind,axis:m.direction};
        output.maxError=Math.max(output.maxError,err);
      }
    }
  }
}
test.dispose();
output.cache=gunCacheStats();assert.equal(output.cache.users,0);assert.equal(output.cache.active,0);
assert.equal(output.cache.ownedBytes,0);
const dirName='tests/v4-output/weapon';mkdirSync(dirName,{recursive:true});
const key=(full?'full':'baseline')+(sets.length>1?'-parts':'')+'-'+lod+(selected.length?'-select':'');
writeFileSync(dirName+'/'+key+'.json',JSON.stringify(output,null,2));
console.log(key,output.cases.length,'assemblies',output.samples,'samples',output.cache);
for(const k of ['error','muzzle','drift','r','l','workR','workL','shift','reloadShift']){
  output.cases.sort((a,b)=>b[k][0]-a[k][0]);
  console.log(k,output.cases.slice(0,5).map(r=>[r.id,Number(r[k][0].toFixed(7)),r[k][1],r[k][2]]));
}
assert(output.maxError<.00005,'Wrist solve outside 0.05 mm');
assert(output.cases.every(r=>r.muzzle[0]<1e-6),'Muzzle not following barrel');
assert(output.cases.every(r=>r.drift[0]<.00005),'Moving contact drift over 0.05 mm');
