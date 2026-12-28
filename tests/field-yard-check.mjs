import * as T from 'three';
import {createField} from '../src/field.js';
import {createHash} from 'node:crypto';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const root='tests/field-yard',label=process.argv[2]||'after',out={};
await mkdir(root,{recursive:true});
const ref=label==='before'?null:JSON.parse(await readFile(new URL('./field-yard-reference.json',import.meta.url),'utf8'));
const sign=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const physical=f=>sign(f.boxes.map(b=>[b.id,b.kind,b.maxHp,b.x0,b.x1,b.y0,b.y1,b.z0,b.z1,b.above?.id,...(b.supports||[]).map(q=>q.id)]));
for(const id of [2,3,4,5]){
 const scene=new T.Scene(),f=createField(scene,id),signature=physical(f);
 const row=out[id]={name:f.name,signature,boxes:f.boxes.length,tiers:[]};
 if(ref)assert.equal(signature,ref[id].signature,'collision owner changed for '+f.name);
 for(const q of [0,1,2,3,4,5,0,5]){
   await f.setQuality(q);assert.equal(physical(f),signature);
   let tris=0,calls=0;
   f.root.traverseVisible(n=>{
     if(!n.isMesh)return;
     const g=n.geometry;
     if(q===0||q===5)for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite));
     if(q===5&&n.name.startsWith('Terrain · ')&&g.attributes.normal){
       const a=g.attributes.normal.array;
       for(let j=0;j<a.length;j+=3)
         if(a[j]*a[j]+a[j+1]*a[j+1]+a[j+2]*a[j+2]<.5)
           throw Error('Invalid environment-probe normal on '+n.name+' in '+f.name);
     }
     if(n.isInstancedMesh&&!n.count)return;
     const count=Math.min(g.index?.count||g.attributes.position.count,g.drawRange.count);
     tris+=(n.isInstancedMesh?n.count:1)*count/3;calls++;
   });
   if(row.tiers[q])assert.deepEqual([tris,calls],row.tiers[q]);
   else row.tiers.push([tris,calls]);
 }
 const v=new T.Vector3();
 for(let z=-f.bound+4;z<f.bound;z+=11.23)for(let x=-f.bound+5;x<f.bound;x+=10.32)f.blast(v.set(x,2.31,z),6.81,244);
 f.update(.016,.1);
 const dead=f.boxes.filter(b=>b.dead);
 assert(dead.length);assert(dead.every(b=>!b.spans));
 const broken=row.dead=sign(dead.map(b=>b.id));
 if(ref)assert.equal(broken,ref[id].dead,'destruction owner changed '+f.name);
 for(const q of [1,4,5]){
    await f.setQuality(q);assert(dead.every(b=>!b.spans));
    assert.equal(physical(f),signature);
 }
 f.dispose();assert.equal(scene.children.length,0);
 console.log(id,f.name,'collision',signature.slice(0,12),'dead',dead.length,
   'tiers',row.tiers.map(([n,c],i)=>ref?'+ '+(n-ref[id].tiers[i][0])+' tris / '+(c-ref[id].tiers[i][1])+' draws':[n,c]));
}
await writeFile(root+'/'+label+'-colliders.json',JSON.stringify(out,null,2));

