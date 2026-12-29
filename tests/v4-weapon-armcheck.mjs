// Swing/twist decomposition and frame discontinuity audit on the live
// skeleton, including arm roll, sleeve helpers and all 30 phalanges.
import {testRig} from './v4-weapon-rig.mjs';
import {V4_ACTIONS} from '../src/v4/motion-actions.js';
import {relative} from '../src/v4/motion-ik.js';
import {bindMotion} from '../src/v4/motion-sampler.js';
import {Vector3,Quaternion} from 'three';
import {mkdirSync,writeFileSync} from 'node:fs';
import {weapons} from '../src/op-weapons.js';
import assert from 'node:assert/strict';
const args=process.argv.slice(2),flags=Object.fromEntries(args.filter(a=>a.startsWith('--')).map(a=>a.includes('=')?a.slice(2).split('='):[a.slice(2),true]));
const selection=args.filter(a=>/^\d+$/.test(a)).map(Number);
const ids=selection.length?selection:flags.all?weapons.map(s=>s.id):[43,0,5,3,4,12,28,59,65,79,89,100,110,111,112,114,115,117,118,119,122,139,151];
const kit=(flags.kit||'00000').split('').map(Number);
const test=await testRig('near',true),{rig,weapon}=test,b=rig.bones,m=bindMotion(rig);
const deg=180/Math.PI,rows=[];
const {abs,acos,atan2,min,max}=Math;
const n=v=>Number(v.toFixed(3));
const Q=()=>new Quaternion(),V=()=>new Vector3();
const temp=V(),axis=V(),base=V(),mid=V(),end=V(),q=Q(),prev=Q();
const angle=n=>2*acos(min(1,abs(n.quaternion.w)))*deg;
const roll=(n,axis)=>{
  const q=n.quaternion,sign=q.w<0?-1:1;
  return 2*atan2((q.x*axis.x+q.y*axis.y+q.z*axis.z)*sign,abs(q.w))*deg;
};
const chains=['R','L'].map(side=>{
  const clav=b['Clavicle'+side],arm=b['UpperArm'+side],elbow=b['Forearm'+side],wrist=b['Hand'+side],sleeve=b['SleeveTwist'+side];
  const fingers=['Index','Middle','Ring','Pinky','Thumb'].flatMap(name=>[1,2,3].map(k=>b[name+k+side]));
  const nodes=[clav,arm,elbow,wrist,sleeve,...fingers];
  return {side,clav,arm,elbow,wrist,sleeve,fingers,nodes,old:nodes.map(Q),seg:wrist.position.clone().normalize()};
});
function update(record,labels,metric,value,index){
  if(!(value>=0&&Number.isFinite(value)))throw Error('Non-finite '+metric);
  if(record[metric]==null||record[metric]<value){record[metric]=value;labels[metric]=index;}
}
for(const id of ids){
  weapon.setWeapon(id,0,kit);
  for(const a of V4_ACTIONS){
    if(flags.clip&&!flags.clip.split(',').includes(a.name))continue;
    if(flags.raw&&!['source','check'].includes(a.kind))continue;
    if(!a.armed&&!(flags.unarmed&&id===ids[0]))continue;
    weapon.setMelee(a.melee);
    const result=chains.map(c=>({id,name:weapons[id].name,side:c.side,clip:a.name,max:{},at:{}}));
    const count=flags.dense?a.frames-1:Number(flags.steps||18);
    for(let i=0;i<=count;i++){
      const phase=i/count;
      if(flags.raw){weapon.restore();m.resetBind();m.sample(a.name,phase);rig.root.updateMatrixWorld(true)}
      else test.sample(a.name,phase,{ammo:0,stock:18,melee:a.melee});
      for(let j=0;j<2;j++){
        const {side,clav,arm,elbow,wrist,sleeve,fingers,nodes,old,seg}=chains[j],r=result[j];
        const measured=(metric,value,extra=side)=>update(r.max,r.at,metric,value,n(phase)+'/'+extra);
        relative(arm,base,q);relative(elbow,mid,q);relative(wrist,end,q);
        measured('stretch',max(abs(base.distanceTo(mid)-.291),abs(mid.distanceTo(end)-.256))*1000);
        measured('shoulder',angle(clav));
        measured('upper',angle(arm));
        measured('elbow',angle(elbow));
        measured('wrist',temp.copy(seg).applyQuaternion(wrist.quaternion).angleTo(seg)*deg);
        measured('roll',abs(roll(wrist,seg)));
        measured('upperRoll',abs(roll(arm,seg)));
        measured('foreRoll',abs(roll(elbow,seg)));
        measured('sleeve',angle(sleeve));
        for(const finger of fingers)measured('finger',angle(finger),finger.name);
        for(let k=0;k<nodes.length;k++){
          const d=nodes[k];
          measured('scale',max(abs(d.scale.x-1),abs(d.scale.y-1),abs(d.scale.z-1)));
          if(i){
            const gap=old[k].angleTo(d.quaternion)*deg;
            if(k===4)measured('helperStep',gap,d.name);
            measured(k<5?'step':'digitStep',gap,d.name);
          }
          old[k].copy(d.quaternion);
        }
      }
    }
    for(const row of result){
      for(const k in row.max)row.max[k]=n(row.max[k]);
      rows.push(row);
    }
  }
}
test.dispose();
const folder='tests/v4-output/weapon';mkdirSync(folder,{recursive:true});
writeFileSync(folder+'/arms-'+(flags.tag||'base')+'.json',JSON.stringify(rows));
for(const side of ['R','L']){
  const group=rows.filter(r=>r.side===side);
  for(const k of ['stretch','shoulder','upper','elbow','wrist','roll','upperRoll','foreRoll','sleeve','finger','scale','step','digitStep']){
    group.sort((a,b)=>b.max[k]-a.max[k]);
    console.log(side,k,group.slice(0,4).map(r=>r.id+'@'+r.clip.replace('Rifle_','')+' '+r.at[k]+'='+r.max[k]).join('  '));
  }
}
assert(rows.every(r=>r.max.stretch<.01&&r.max.scale===0));

