import assert from 'node:assert/strict';
import {Vector3,Scene} from 'three';
import {createField,FIELD_LAYOUT} from '../src/field.js';
import {randomSequence} from '../src/field-mesh.js';
import {createServerField} from '../src/server-field.js';
const rng=randomSequence(314159);
assert.throws(()=>createServerField(-1));
assert.throws(()=>createServerField('2'));
for(const [id,layout] of FIELD_LAYOUT.entries()){
 const world=createField(new Scene(),id,undefined,0),host=createServerField(id);
 try{
  assert.equal(world.boxes.length,host.boxes.length);
  const xz=()=>layout.bound*1.94*(rng()-.5);
  for(let n=0;n<1200;n++){
   const o=new Vector3(xz(),rng()*5+.03,xz()),d=new Vector3(rng()-.5,rng()-.5,rng()-.5).normalize();
   const a=world.ray(o,d,125),b=host.ray(o,d,125);
   assert.equal(a?.kind,b?.kind);
   assert.equal(a?.material,b?.material);
   assert.equal(a?.box?.id,b?.box?.id);
   if(a){assert.ok(Math.abs(a.dist-b.dist)<1e-7);assert.ok(a.normal.distanceTo(b.normal)<1e-7)}
   assert.ok(Math.abs(world.floor(o.x,o.z,6,.309)-host.floor(o.x,o.z,6,.309))<1e-7);
   const to=o.clone();world.move(o,d.x,d.z,.309,1.82,.43);host.move(to,d.x,d.z,.309,1.82,.43);
   assert.ok(o.distanceTo(to)<1e-7)
  }
  console.log(id,layout.name,'1200 ray, height and motion samples matched');
 }finally{world.dispose();host.dispose()}
}
