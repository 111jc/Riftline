// Quantify hand-object locking during a reload, independently of the closest
// surface check. Follow the mag, loose cartridge or speedloader as it moves.
import assert from 'node:assert/strict';
import {Matrix4,Vector3,Scene} from 'three';
import {mkdir,writeFile} from 'node:fs/promises';
import {createArms} from '../src/op-arms.js';
import {setOperatorQuality} from '../src/op-quality.js';
import {weapons} from '../src/op-weapons.js';
import {skin} from '../src/op-glove-data.js';
import {V4_LIST} from '../src/v4/catalog.js';

const output='tests/v4-output/firstperson';
await mkdir(output,{recursive:true});
const short=process.argv.includes('--sample');
const scene=new Scene(),inverse=new Matrix4(),matrix=new Matrix4(),point=new Vector3();
const rounded=v=>Number(v.toFixed(7));
// One interior palm point and a sample of all five fingertips.
const vertices=[0,7,10,13,16,19].map(bone=>{
  for(let i=0;i<skin.length;i+=8)if(skin[i]===bone&&skin[i+4]>221)return i/8;
  throw Error('No vertex for hand bone '+bone);
});
const report={quality:3,stepsPerReload:120,vertices,poses:0,contactSamples:0,
  mountDriftMm:0,vertexDriftMm:0,details:[],guns:weapons.length,kits:short?1:V4_LIST.length};
const risky=[0,3,5,7,11,14,20,26,28,33,37,38,43,44,55,59,64,84,87,105,110,111,
  112,113,114,115,116,117,118,119,129,133,139,142,145,149,151,161];
const ref=Array.from({length:vertices.length+1},()=>new Vector3());
function run(arms,item,attachments){
  arms.set(item.id,0,attachments);
  const [h,,body]=arms.root.children;
  const revolver=item.action==='revolver';
  const shell=['pump','tubeLoad','fixed','launcher','breach'].includes(item.action);
  const feed=body.getObjectByName(revolver?'loader':'mag');
  let anchorMm=0,vertexMm=0,compared=0,locked=false,carries=0;
  for(let j=0;j<=report.stepsPerReload;j++){
    const t=j/report.stepsPerReload;
    arms.update(.012,{reload:t,time:3+t,ammo:0,stock:120});report.poses++;
    arms.root.updateMatrixWorld(true);
    // Avoid the approach and open-finger release. For a tubular weapon
    // the visible segment recurs once per shell (or paired shells).
    const contact=feed.visible&&(revolver?t>.446&&t<.676:shell?t>.207&&t<.684:
      (t>(item.action==='belt'||item.id===4?.22:.177)&&t<.312)||(t>.456&&t<.627));
    if(!contact){locked=false;continue}
    inverse.copy(feed.matrixWorld).invert();
    matrix.multiplyMatrices(inverse,h.matrixWorld);
    for(let i=0;i<ref.length;i++){
      if(i)h.getVertexPosition(vertices[i-1],point).applyMatrix4(matrix);
      else point.copy(h.userData.contact).applyMatrix4(arms.root.matrixWorld).applyMatrix4(inverse);
      if(!locked){ref[i].copy(point);continue}
      const delta=point.distanceTo(ref[i])*1000;
      if(i)vertexMm=Math.max(vertexMm,delta);
      else anchorMm=Math.max(anchorMm,delta);
    }
    if(locked)compared++;else carries++;
    locked=true;
  }
  assert.ok(compared>0,'no paired feed sample '+item.id);
  report.contactSamples+=compared;
  report.mountDriftMm=Math.max(report.mountDriftMm,anchorMm);
  report.vertexDriftMm=Math.max(report.vertexDriftMm,vertexMm);
  return {gun:item.id,name:item.name,kit:attachments.join(''),applied:body.userData.attachments.join(''),
    compared,carries,anchorMm:rounded(anchorMm),vertexMm:rounded(vertexMm)};
}
setOperatorQuality(report.quality);
for(const {id,index} of short?[V4_LIST[0]]:V4_LIST){
  const entry={id,checks:[]},arms=createArms(scene,{actor:index});
  try{
    for(const w of weapons)entry.checks.push(run(arms,w,[0,0,0,0,0]));
    for(const n of risky)for(const grip of [1,2,3])entry.checks.push(run(arms,weapons[n],[0,grip,0,2,0]));
  }finally{arms.dispose()}
  report.details.push(entry);
  console.log('Reload locks',id,entry.checks.length,'checks');
}
setOperatorQuality(1);
report.mountDriftMm=rounded(report.mountDriftMm);
report.vertexDriftMm=rounded(report.vertexDriftMm);
const all=report.details.flatMap(e=>e.checks);
console.log({...report,details:all.length});
console.table(all.sort((a,b)=>b.vertexMm-a.vertexMm).slice(0,8));
await writeFile(output+(short?'/drift-sample.json':'/drift.json'),JSON.stringify(report,null,2));
assert.ok(report.mountDriftMm<.01);
assert.ok(report.vertexDriftMm<.5);
