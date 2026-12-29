// Compare the actual dynamic local-space gun surface with a full brute-force readback.
// This runs on isolated Three objects in Node, with no modifications to the active game.
import {Vector3,Matrix4} from 'three';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {options,ledger,select,weapons,save,round,describe,provenance} from './v4-qa-lib.mjs';
import {assemble} from '../src/v4/weapon-mechanism.js';
import {normalizeAttachments} from '../src/attachments.js';
import {setOperatorQuality} from '../src/op-quality.js';
const {minY}=await import(pathToFileURL(resolve(options.module||'src/v4/weapon-envelope.js')).href);
const {check,errors,finish}=ledger();
const result={provenance:provenance(),errors,assemblies:0,frames:0,vertices:0,peak:0};
const minimum=new Vector3(),measure=[],limit=[],full=[],standing=[];
function brute(m){
  m.root.updateMatrixWorld(true);
  let h=Infinity;
  m.root.traverseVisible(n=>{
    if(!n.isMesh)return;
    for(let a=n;a;a=a.parent)if(a.name==='Spent magazine')return;
    const a=n.geometry.attributes.position,e=n.matrixWorld.elements;
    result.vertices+=a.count;
    for(let k=0;k<a.count;k++)h=Math.min(h,a.getX(k)*e[1]+a.getY(k)*e[5]+a.getZ(k)*e[9]+e[13]);
  });
  return h;
}
const sets=[null,[1,1,1,1,1],[2,2,2,2,2],[3,3,3,3,4]];
setOperatorQuality(3);

for(const s of select(weapons,'id',options.guns))for(const parts of sets){
  const kit=normalizeAttachments(s,parts),m=assemble(s.id,0,kit);
  result.assemblies++;
  try{
    for(let i=0;i<12;i++){
      const name=i<3?'Rifle_Aim':i<6?'Rifle_Fire':'Reload',phase=i<3?.31:i<6?[.135,.275,.397][i-3]:[.14,.26,.38,.47,.8,.94][i-6];
      m.update(0,{clip:name,ammo:i>6?0:23,stock:9},{name,phase,armed:true,reloadProgress:name==='Reload'?phase:0});
      m.root.position.set(-.13,i===0?1.48:.267,.28);
      m.root.rotation.set(i===0?0:-1.4+2.75*(i%10)/10,2.78+.19*Math.sin(s.id*.37),.73*Math.sin(i+s.id*.21),'YXZ');
      let t=performance.now();
      const broad=minY(m,.13,minimum);
      (i?limit:standing).push((performance.now()-t)*1000);
      t=performance.now();const actual=minY(m,Infinity,minimum);measure.push((performance.now()-t)*1000);
      t=performance.now();const h=brute(m);full.push((performance.now()-t)*1000);
      const err=Math.max(Math.abs(broad-Math.min(.13,h)),Math.abs(actual-h),Math.abs(minimum.y-h));
      result.peak=Math.max(result.peak,err*1000);
      check(err<1e-6,'envelope readback',s.id,kit,i,broad,actual,minimum.y,h);
      result.frames++;
    }
  }finally{m.dispose()}
}
result.micros={coldStanding:describe(standing),limited:describe(limit),full:describe(measure),brute:describe(full)};
save('envelope.json',result,true);
console.log(result.frames,result.vertices,result.peak,result.micros);
finish();
