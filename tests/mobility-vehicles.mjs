import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {createField} from '../src/field.js';
import {createFleet} from '../src/fleet.js';
import {vehiclePush} from '../src/field-contacts.js';
const scene=new Scene(),f=createField(scene,0,()=>{},0),fleet=createFleet(scene,f);
let rays=0,moves=0;
for(const car of fleet.cars){
 let worst=0,fail=0;
 for(let i=-90;i<=90;i++){
  const a=i*Math.PI/90+car.yaw,x=Math.sin(a),z=Math.cos(a),d=new Vector3(-x,0,-z);
  let extent=0;
  for(let y=.1;y<=1.84;y+=.097){
   const h=fleet.ray(car,new Vector3(car.pos.x+x*7,car.pos.y+y,car.pos.z+z*7),d,8);
   if(h?.dist)extent=Math.max(extent,7-h.dist);
   rays++;
  }
  if(!extent)continue;
  const hit=vehiclePush(car,car.pos.x+x*extent,car.pos.z+z*extent,car.pos.y,1.82);
  if(!hit){fail++;continue}
  const need=Math.hypot(hit.dx,hit.dz);worst=Math.max(worst,.309-need);
  let p=car.pos.clone().addScaledVector(d,-7.38);
  for(let j=0;j<89;j++){
   p.addScaledVector(d,.093);
   const push=vehiclePush(car,p.x,p.z,p.y,1.82);
   if(push){p.x+=push.dx;p.z+=push.dz;}
   assert.ok(Number.isFinite(p.x+p.z));
   const remains=vehiclePush(car,p.x,p.z,p.y,1.82,.18);
   if(remains&&Math.hypot(remains.dx,remains.dz)>.014){fail++;break}
   moves++;
  }
 }
 console.log('vehicle',car.kind,'misses',fail,'maximum clearance shortfall',worst.toFixed(3));
 assert.equal(fail,0);
 assert.ok(worst<.014);
}
const heli=fleet.cars[2],p=heli.pos,u=Math.sin(heli.yaw),v=Math.cos(heli.yaw);
assert.ok(vehiclePush(heli,p.x+u*4,p.z+v*4,p.y,1.82));
assert.equal(vehiclePush(heli,p.x+u*4,p.z+v*4,p.y,.585),null);
assert.equal(vehiclePush(heli,p.x+u*4,p.z+v*4,p.y+2.65,.585),null);
fleet.dispose();f.dispose();
console.log({rays,moves});
