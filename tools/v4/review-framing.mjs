// CPU check of the public auto camera against skinned samples. This is a
// projection audit, not a substitute for inspecting the live WebGL frames.
import './node-assets.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import * as T from 'three';
import {V4_ACTIONS} from '../../src/v4/motion-actions.js';
import {sampleTraversal} from '../../src/v4/motion-traversal.js';
import {createV4Actor} from '../../src/v4/actor.js';
import {placeCamera,buildEnvelope} from '../../src/v4/review-camera.js';
import {setOperatorQuality} from '../../src/op-quality.js';

const all=process.argv.includes('--all');
const ids=all?Array.from({length:15},(_,i)=>i):[0,8,14];
const phases=all?20:10;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.023,510);
const v=new T.Vector3(),p=new T.Vector3(),matrix=new T.Matrix4();
const shots=[0,.66,-Math.PI/2,Math.PI].flatMap(azimuth=>[1.57,.775].map(aspect=>
  ({azimuth,aspect,elevation:azimuth===.66?.095:.08})));
const samples=[];
let total=0;
function fill(model){
  let n=0;
  model.root.traverseVisible(m=>{
    if(!m.isMesh||m.name.startsWith('GrenadeProp'))return;
    const count=m.geometry.attributes.position.count;
    const step=Math.max(1,Math.ceil(count/(m.isSkinnedMesh?210:55)));
    for(let i=0;i<count;i+=step){
      const item=samples[n]??={v:new T.Vector3()};
      m.getVertexPosition(i,item.v).applyMatrix4(m.matrixWorld);
      item.name=m.name;total++;n++;
    }
  });
  return n;
}
function consider(model,move,phase,shot,n,row){
  camera.aspect=shot.aspect;
  const dist=placeCamera(camera,model,move,phase,move.armed,shot);
  row.minDistance=Math.min(row.minDistance,dist);row.maxDistance=Math.max(row.maxDistance,dist);
  matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  for(let i=0;i<n;i++){
    const item=samples[i];
    p.copy(item.v).applyMatrix4(matrix);
    if(!Number.isFinite(p.x+p.y+p.z))throw Error('Non-finite projection');
    const margin=(1-Math.max(Math.abs(p.x),Math.abs(p.y)))*.5;
    if(margin<row.margin){
      row.margin=margin;row.item=item.name;row.phase=phase;row.pos=[p.x,p.y,p.z];row.point=item.v.toArray();
    }
  }
}
const rows=[];
setOperatorQuality(3);
for(const actor of ids){
  const model=createV4Actor(scene,{actor},43,0,null,{lod:'near'});
  await model.ready;
  for(const move of V4_ACTIONS){
    const records=shots.map(shot=>({actor:model.rig.entry.id,clip:move.name,azimuth:shot.azimuth,aspect:shot.aspect,minDistance:99,maxDistance:0,margin:1}));
    model.setMelee(move.melee);
    const envelope=buildEnvelope(model,move,{armed:move.armed,melee:move.melee});
    for(const shot of shots)shot.envelope=envelope;
    for(let i=0;i<=phases;i++){
      const phase=i/phases,tr=sampleTraversal(move.name,phase);
      model.root.position.set(tr?.x??0,tr?.y??0,tr?.z??0);
      model.root.updateMatrixWorld(true);
      model.update(0,{clip:move.name,phase,melee:move.melee,armed:move.armed});
      model.root.updateMatrixWorld(true);
      const n=fill(model);
      shots.forEach((shot,j)=>consider(model,move,phase,shot,n,records[j]));
    }
    for(const row of records)row.span=row.maxDistance/row.minDistance-1;
    rows.push(...records);
  }
  model.dispose();
}
const dir='tests/v4-output/review';
await mkdir(dir,{recursive:true});
const summary={actorCount:ids.length,samples:total,projectedPoints:total*shots.length,
  views:shots.length,clips:V4_ACTIONS.length,phases:phases+1,minMargin:Math.min(...rows.map(r=>r.margin)),
  clipped:rows.filter(r=>r.margin<0).length,lowMargin:rows.filter(r=>r.margin<.018).length};
await writeFile(dir+'/framing.json',JSON.stringify({summary,rows}));
const fields=r=>[r.actor,r.clip,r.aspect,r.azimuth.toFixed(2),r.item,r.phase,r.margin.toFixed(3),r.span.toFixed(3)];
console.log(summary);
console.table(rows.sort((a,b)=>a.margin-b.margin).slice(0,15).map(fields));
console.table(rows.sort((a,b)=>b.span-a.span).slice(0,12).map(fields));
