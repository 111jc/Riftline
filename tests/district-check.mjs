import {Scene,Vector3} from 'three';
import {createHash} from 'node:crypto';
import {writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createField} from '../src/field.js';
const base='tests/district-proof';
mkdirSync(base,{recursive:true});
const before=process.argv.includes('--before'),metrics={};
// Baseline sampled before the visual pass. A source checkout does not need
// the local screenshot directory or access to a desktop to run this test.
const originals={
 6:{hash:'86d23ad602b42a40d049de4ee1cc36edcbab39ed6fa3b3e1a22d93ee55bdc11a',
   nodes:[54,54,58,63,67,69],faces:[594216,594216,599722,610580,648074,658087]},
 7:{hash:'1f3d5005e138adfe43e9d0cfe4ad5f6b76c6a9b9125c0d46fd872da7460e3f27',
   nodes:[56,56,56,61,62,62],faces:[309863,309863,309863,322163,344835,344835]}
};
const digest=o=>createHash('sha256').update(JSON.stringify(o)).digest('hex');
function profile(f){
 const hash=digest(f.boxes.map(b=>[b.id,b.x0,b.y0,b.z0,b.x1,b.y1,b.z1,b.kind,b.maxHp,b.supports?.map(x=>x.id)]));
 const output={hash,boxes:f.boxes.length,paths:f.paths.length,grades:{}};
 return output;
}
function measure(f){
 let nodes=0,faces=0,bytes=0;
 f.root.traverse(m=>{
  if(!m.isMesh)return;
  const g=m.geometry;nodes++;
  faces+=Math.round((g.index?.count??g.attributes.position.count)/3)*(m.isInstancedMesh?m.count:1);
  bytes+=g.index?.array.byteLength||0;
  for(const a of Object.values(g.attributes))bytes+=a.array.byteLength;
  if(m.parent.name.startsWith('Field detail ')){
   for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite),m.name);
   assert(g.index.array.every(i=>i<g.attributes.position.count));
  }
 });
 const owners=f.boxes.filter(b=>b.spans?.some(s=>s.level>1)).length;
 return {nodes,faces,bytes,owners};
}
for(const id of [6,7]){
 const scene=new Scene(),field=createField(scene,id,()=>{},1);
 const result=metrics[id]=profile(field);
 let created=0,dropped=0,lastMap=null;
 for(const q of [0,1,2,3,4,5,1,4,2,5]){
  await field.setQuality(q);
  assert.equal(profile(field).hash,result.hash);
  const label=field.root.getObjectByName('Terrain · districtType');
  if(!before){
   if(q<2){assert(!label);assert.equal(dropped,created);}
   else if(label?.material?.map!==lastMap){
    assert.ok(label?.material?.map);
    lastMap=label.material.map;created++;
    lastMap.addEventListener('dispose',()=>dropped++);
   }
  }
  const data=measure(field);
  if(result.grades[q])assert.deepEqual(data,result.grades[q],'quality restore '+id+' '+q);
  result.grades[q]=data;
 }
 const target=id===6?new Vector3(-17.5,2,40.5):new Vector3(-16,2,26);
 const captured=[];
 for(const box of field.boxes){
  if(!box.spans||!box.maxHp)continue;
  if(Math.abs((box.x0+box.x1)*.5-target.x)<3&&Math.abs((box.z0+box.z1)*.5-target.z)<3)
   captured.push({box,spans:box.spans.filter(s=>s.level>=2)});
 }
 const n=field.blast(target,6.8,560);
 field.update(.05,3);
 assert(n>0);
 let removed=0;
 for(const {box,spans} of captured)if(box.dead)for(const span of spans){
  assert(span.b.index.array.subarray(span.start,span.end).every(e=>e===0),'orphaned detail '+box.id);
  removed++;
 }
 if(!before)assert(removed>0,'missing linked trim');
 await field.setQuality(1);await field.setQuality(5);
 for(const {box} of captured)if(box.dead)assert(!box.spans?.length,'resurrected owner');
 if(!before){
  assert.equal(dropped,created);
  const t=field.root.getObjectByName('Terrain · districtType').material.map;
  assert.notEqual(t,lastMap);created++;t.addEventListener('dispose',()=>dropped++);
 }
 result.removed=removed;
 field.dispose();assert.equal(scene.children.length,0);
 assert.equal(dropped,created,'district map disposal');
}
if(!before){
 for(const id of [6,7]){
  const a=originals[id],b=metrics[id];
  assert.equal(a.hash,b.hash,'unchanged physical world');
  for(let q=0;q<=5;q++){
    const m=b.grades[q],n={faces:a.faces[q],nodes:a.nodes[q]};
    console.log(id,q,m.faces,n.faces,'added',m.faces-n.faces,'batches',m.nodes-n.nodes,'nodes',m.nodes,'linked spans removed',b.removed);
    if(q<=1)assert(m.faces-n.faces<1600&&m.nodes===n.nodes);
    assert(m.nodes-n.nodes<=22);
  }
 }
}
writeFileSync(base+'/'+(before?'before':'after')+'-check.json',JSON.stringify(metrics,null,2));
console.log('Collision fingerprint, quality restoration and destruction passed');
