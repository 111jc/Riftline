import * as T from 'three';
import assert from 'node:assert/strict';
import {createField} from '../src/field.js';
const scene=new T.Scene(),rows=[];
for(const id of [0,1,2,3,6,7]){
 const f=createField(scene,id);
 const meshes=f.root.children.filter(o=>o.name.startsWith('Flora / '));
 assert(meshes.length>0,f.name+' missing instanced planting');
 const owner=f.boxes.filter(b=>b.tree);
 const totals=()=>meshes.reduce((n,m)=>n+m.count*m.geometry.drawRange.count/3,0);
 const n=totals();
 for(const m of meshes){
   assert(m.count>0&&m.count<=m.instanceMatrix.count);
   assert(m.geometry.attributes.position.count>90);
   assert(m.geometry.attributes.normal.array.every(Number.isFinite));
   assert(m.geometry.index.array.every(i=>i<m.geometry.attributes.position.count));
   assert(m.instanceMatrix.array.every(Number.isFinite));
   assert(m.instanceColor.array.every(Number.isFinite));
 }
 for(const b of owner)assert(b.hull&&b.kind==='wood'&&b.noCut,'no trunk hull '+id);
 if(id!==3)assert(owner.length>=4);
 for(const q of [0,2,3,4,5])await f.setQuality(q);
 const hi=totals();assert(hi>n);
 let saved;
 if(owner.length){
   const a=owner[1],b=owner.at(-1);
   const slot=a.tree.index;
   f.damage({box:a,kind:'wood',point:new T.Vector3(a.x0,a.y0+.18,a.z0),normal:new T.Vector3(1,0,0)},9999,new T.Vector3(-1,0,0));
   f.update(.016,1);
   assert(a.dead&&a.tree.index===-1&&b.tree.index===slot,'stale owner slot '+id);
   const keys=owner.filter(b=>!b.dead).map(b=>b.tree.index);
   assert.equal(new Set(keys).size,keys.length,'instance aliased');
   await f.setQuality(1);assert(totals()<n);
   saved=JSON.parse(JSON.stringify(f.saveDamage()));
 }
 rows.push([id,owner.length,n,hi]);
 f.dispose();assert.equal(scene.children.length,0);
 if(saved){
   const other=createField(scene,id);
   other.loadDamage(saved);other.update(.015,3);
   const check=other.boxes[owner[1].id];
   assert(check.dead&&check.tree.index===-1);other.dispose();
 }
}
console.log('Map, interactive trees, medium and maximum vegetation triangles');
console.table(rows);

