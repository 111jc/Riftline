import {Scene,Vector3} from 'three';
import assert from 'node:assert/strict';
import {createField} from '../src/field.js';
import {jungleStream,jungleWidth,jungleWater} from '../src/field-jungle.js';
const scene=new Scene(),field=createField(scene,6);
assert.equal(field.theme,'jungle');
const down=new Vector3(0,-1,0);
const up=new Vector3(0,1,0);
const surfaces=field.root.getObjectByName('Terrain · river').geometry.attributes.position;
for(let i=0;i<surfaces.count;i++){
  const x=surfaces.getX(i),z=surfaces.getZ(i);
  assert(Math.abs(Math.abs(z-jungleStream(x))-jungleWidth(x))<.00005);
  assert(Math.abs(surfaces.getY(i)-.04)<.00001);
}
let banks=0;
for(let x=-67;x<68;x+=.94)for(const k of [-1.04,-.96,.37,.96,1.04]){
  const z=jungleStream(x)+k*jungleWidth(x);
  const h=field.ray(new Vector3(x,.298,z),down,.37);
  assert(h);
  if(h.box)continue;
  banks++;
  assert.equal(h.kind,jungleWater(x,z)?'water':'dirt');
  assert.equal(h.point.y,h.kind==='water'?.04:0);
}
assert(banks>550);
const p=new Vector3(0,1,jungleStream(0));
const deck=field.ray(p,up,3.5),steam=field.ray(p,down,1);
assert.equal(deck.kind,'wood');assert.equal(steam.kind,'water');
assert.equal(steam.dist,.96);
assert.equal(steam.exitDist,.96);
assert.equal(field.ray(p,down,.95),null);
let covered=0;
for(const a of field.teams[0])for(const b of field.teams[1]){
  const d=new Vector3(b[0]-a[0],0,b[1]-a[1]);
  if(field.ray(new Vector3(a[0],1.51,a[1]),d.clone().normalize(),d.length()))covered++;
}
assert.equal(covered,field.teams[0].length*field.teams[1].length);
field.blast(deck.point,4.31,273);field.update(.016,.016);
assert(deck.box.dead,'main crossing should yield to a charge');
const history=field.saveDamage();
assert(history.length);
const count=field.boxes.length;
for(const q of [5,1,2,3,4,0,5]){
  await field.setQuality(q);field.update(.016,q+2);
  assert(deck.box.dead&&!deck.box.spans);
  assert.equal(field.boxes.length,count);
}
field.dispose();
const copy=createField(scene,6,undefined,5);
copy.loadDamage(JSON.parse(JSON.stringify(history)));
assert.equal(copy.boxes[deck.box.id].dead,true);
assert.equal(copy.ray(p,up,3.5),null);
assert.equal(copy.ray(p,down,1).kind,'water');
copy.dispose();assert.equal(scene.children.length,0);
console.log({banks,covered,solids:count,saved:history.length});
