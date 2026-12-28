// No DOM or device input. Drive the same movement method used in a match.
import assert from 'node:assert/strict';
import {Mission} from '../src/game.js';import {Scene,Vector3} from 'three';import {createField} from '../src/field.js'; import {Mobility} from '../src/mobility.js';
function setup(field,x,z,yaw=0,y=0){
 const g={field,pos:new Vector3(x,y,z),yaw,pitch:0,grounded:true,velocity:new Vector3(),eyePos:new Vector3(x,y+1.62,z),eye:1.62,prevY:y,time:0,ads:0,slide:0,slideCd:0,crouch:0,sprint:0,sprinting:false,heal:0,walkTime:0,lastStep:0,gun:{move:1},melee:{active:false},has:()=>false,audio:{play(){}},state:{},props:[],fleet:{cars:[]},msg(t){this.message=t}};
 for(const [group,type,width,height] of [[field.sites,'terminal',.86,1.68],[[field.exit],'beacon',1.1,2.3],[field.loot,'supply',1.18,.63],[field.barrels,'barrel',.59,.89]])for(const [x,z] of group)g.props.push({type,pos:new Vector3(x,field.floor(x,z,.25,.15),z),alive:true,width,height});
 g.mobility=new Mobility(g);return g;
}
function walk(g,jump=false,hz=60,sprint=false){
 const dt=1/hz;g.time+=dt;
 Mission.prototype.move.call(g,{tap:k=>jump&&k==='Space',key:k=>k==='KeyW'||(sprint&&k==='ShiftLeft'),axis:(a,b)=>+(a==='KeyW')},dt);
}
const fmt=p=>p.toArray().map(v=>+v.toFixed(3));

const m=new Scene(),f=createField(m,0,()=>{},0);
let routes=0;
const advance=(g,hz,s,run=false)=>{for(let i=0;i<hz*s;i++)walk(g,false,hz,run)};
function safe(g,hz,expectedY,kind,run=false){
 walk(g,true,hz,run);
 for(let i=0;!g.mobility.climbing&&i<hz*.63;i++)walk(g,false,hz,run);
 assert.equal(g.mobility.kind,kind,'no route at '+fmt(g.pos)+' '+hz+' Hz, '+g.message);
 let n=0;
 const p=g.mobility.plan;
 while(g.mobility.climbing){
  const before=g.eyePos.clone();
  walk(g,false,hz,run);
  assert.ok(g.eyePos.distanceTo(before)<17/hz+.026,'camera jump');
  const {x,y,z}=g.pos;
  for(const b of p.solids){
   if(b.dead||y>=b.y1-.003||g.eyePos.y+.134<=b.y0)continue;
   const r=Math.hypot(Math.max(b.x0-x,0,x-b.x1),Math.max(b.z0-z,0,z-b.z1));
   assert.ok(r>=.307,'wall clipping at '+fmt(g.pos));
  }
  assert.ok(++n<hz*1.65);
 }
 assert.ok(g.grounded);
 assert.ok(Math.abs(g.pos.y-expectedY)<.001,fmt(g.pos)+' vs '+expectedY);
 assert.ok(g.pos.distanceTo(p.stop)<1e-6);
 routes++;
}
for(const hz of [20,30,60,120,240]){
 for(const [x,z,h,kind,run=false] of [
  [-6.315,45,1.1484,'mantle'],[-7.685,45,2.2968,'mantle'],[-32,51,2.59,'mantle'],
  [-7,38,0,'vault'],[-6.315,45,0,'vault',true],[-13,39,0,'vault']
 ]){
  const g=setup(f,x,z);
  advance(g,hz,.9,run);safe(g,hz,h,kind,run);
  if(h===2.2968){
   g.yaw=Math.PI/2;advance(g,hz,.39);
   safe(g,hz,4.38,'mantle');
  }
 }
 for(const [x,z,h] of [[-7.685,45,2.2968],[-32,51,2.59],[-32,49.49,2.59]]){
  const g=setup(f,x,z);safe(g,hz,h,'mantle');
 }
 const window=setup(f,-11.5,45);
 advance(window,hz,.9);walk(window,true,hz);advance(window,hz,1.22);
 assert.match(window.message,/玻璃/);
 assert.ok(!window.mobility.climbing&&window.pos.z>42.2&&window.pos.y<1.05);
 const plain=setup(f,0,57);walk(plain,true,hz);
 assert.ok(!plain.mobility.climbing&&plain.velocity.y>5,'ordinary jump');
}
const dir=new Vector3(0,0,-1),glass=f.ray(new Vector3(-11.5,1.45,43),dir,2);
assert.equal(glass.kind,'glass');assert.ok(f.damage(glass,90,dir));
for(const hz of [20,30,60,120,240]){
 const g=setup(f,-11.5,45);advance(g,hz,.9);safe(g,hz,0,'vault');
 assert.ok(g.pos.z<41.58);
}
f.dispose();
console.log(routes+' contact, approach, airborne grab, roof, resupply vault and window routes via Mission.move passed.');

