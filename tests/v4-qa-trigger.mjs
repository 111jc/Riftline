// Independent tip constraint: compare the unmodified trigger, pull and straight-index poses with a generated candidate.
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {assemble} from '../src/v4/weapon-mechanism.js';
import {fitWeapon} from '../src/v4/weapon-fit.js';
import {Vector3} from 'three';
import {options,ledger,workshop,round,save,describe,weapons,csv,select} from './v4-qa-lib.mjs';
const {check,warn,errors,warnings,finish}=ledger();
const {refineGrip}=await import(pathToFileURL(resolve(options.table||'src/v4/weapon-fingers.js')).href);
const points=Object.fromEntries(workshop.joints.map(j=>[j.name,new Vector3(...j.rest_mm)]));
const blade=['Hand.R','Index1.R','Index2.R','Index3.R'];
function position(shape){
  const d=shape.offset.clone().multiplyScalar(1000);
  const q=shape.rot.clone();
  for(let k=0;k<3;k++){
    const offset=points[blade[k+1]].clone().sub(points[blade[k]]);
    d.add(offset.applyQuaternion(q));
    q.multiply(shape.finger[k]);
  }
  return d.add(points['Index3.R'].clone().sub(points['Index2.R']).setLength(20).applyQuaternion(q));
}
const rows=[];
for(const {id,name} of select(weapons,'id',options.guns)){
  const m=assemble(id,0,null);
  try{
    const a=fitWeapon(m,true,false);
    const b=refineGrip(id,0,a.shapeR,a.shapeL,a.trigger,a.hold.clone(),a.holdQ.clone());
    const entry={id,name,aim:round(position(a.shapeR).distanceTo(position(b.shapeR)),6),pull:null,safe:null};
    if(a.trigger){
      entry.pull=round(position(a.trigger.pull).distanceTo(position(b.trigger.pull)),6);
      entry.safe=round(position(a.trigger.safe).distanceTo(position(b.trigger.safe)),6);
    }
    check(entry.aim<.02&&entry.safe<.001,'trigger constraints',entry);
    warn(entry.pull<.15,'pull tip drift',entry);
    rows.push(entry);
  }finally{m.dispose()}
}
const report={aim:describe(rows.map(x=>x.aim)),pull:describe(rows.map(x=>x.pull)),safe:describe(rows.map(x=>x.safe)),errors,warnings};
console.log(report);save('trigger-fit.json',report,true);csv('trigger-fit.csv',rows);finish();

