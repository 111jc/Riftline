// Every operator and equipment combination is instantiated. Compare the
// actual projectile intersection, AI target and player movement methods.
import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {actors,suits,heads,vests} from '../src/op-actors.js';
import {V4_IDS} from '../src/v4/catalog.js';
import {normalize} from '../src/data.js';
import {createOperator} from '../src/op-actor.js';
import {Mission} from '../src/game.js';
import {Mobility} from '../src/mobility.js';
import {buildPhysics} from '../src/field-physics.js';
const scene=new Scene(),enemy={team:0},src=new Vector3(),dir=new Vector3();
const eyes=[1.62,1.01,.426],heights=[1.82,1.12,.585];
const clear=buildPhysics(20,()=> 'dirt');
function gate(width,ceiling){
 const f=buildPhysics(20,()=> 'dirt');
 f.bound=20;
 if(width)for(const s of [-1,1])f.add(s*(width+.32),1,-.9,.64,2,.84);
 if(ceiling)f.add(0,ceiling+.22,-.9,2,.44,.84);
 return f;
}
const narrow=gate(.307),wide=gate(.311),low=heights.map(h=>gate(null,h-.008)),tall=heights.map(h=>gate(null,h+.012));
const g={state:{},pos:new Vector3(),eyePos:new Vector3(),velocity:new Vector3(),gun:{move:1},melee:{active:false},
 props:[],fleet:{cars:[]},rules:{friendly:0},director:{actors:[],units:[],allies:[]},barrels:[],supplies:[],
 yaw:0,pitch:0,slideCd:0,heal:0,ads:0,walkTime:0,lastStep:0,audio:{play(){}},has:()=>false,time:0};
g.mobility=new Mobility(g);
let sets=0,shots=0,passes=0;
function setup(i,f){
 g.field=f;g.pos.set(0,0,0);g.eye=eyes[i];g.eyePos.set(0,g.eye,0);g.prevY=0;
 g.velocity.set(0,0,-[4.94,2.72,1.59][i]);g.grounded=true;g.slide=g.sprint=0;g.sprinting=false;g.crouch=i?1:0;
 g.mobility.reset();g.mobility.probeDelay=9;
 if(i===2){g.mobility.down=true;g.prone=g.mobility.phase=1;}
}
function advance(i,f,pass){
 setup(i,f);
 const keys={axis:k=>+(k==='KeyW'),tap:()=>false,key:k=>k==='KeyW'||k==='KeyC'&&i===1};
 for(let step=0;step<14;step++)Mission.prototype.move.call(g,keys,.032);
 if(pass)assert.ok(g.pos.z<-.56,'passage '+[sets,i,g.pos.z]);
 else assert.ok(g.pos.z>-.46,'blocked '+[sets,i,g.pos.z]);
 passes++;
}
function hit(i,eye,yaw){
 const x=Math.cos(yaw),z=-Math.sin(yaw);dir.set(-Math.sin(yaw),0,-Math.cos(yaw));
 const balls=[[eye*.43,.35],[eye*.76,.34],[eye,.25]];
 for(const y of [eye*.43,eye*.76,eye,eye+.22,eye+.251]){
  let r2=0;
  for(const [center,r] of balls)r2=Math.max(r2,r*r-(y-center)**2);
  const r=Math.sqrt(r2);
  for(const delta of [-.00017,.00017]){
   src.set(x*(r+delta),y,z*(r+delta)).addScaledVector(dir,-4);
   const h=Mission.prototype.trace.call(g,src,dir,8,enemy);
   if(r&&delta<0)assert.ok(h?.kind==='player'&&h.target===g,'miss '+[sets,i,y,r]);
   else assert.equal(h,null,'larger radius '+[sets,i,y,r]);
   shots++;
  }
 }
}
// Check the six pre-V4 slots and all new entries before expanding the same
// passage, target and hit tests over all fifteen outfits.
const legacy=['M01','OP02','V4OP05','OP04','OP03','OP08'];
assert.equal(legacy.length,6);
for(const [actor,id] of legacy.entries()){
 const p=normalize({actor,head:7,vest:4,suit:7});
 assert.deepEqual([V4_IDS[p.actor],p.actor,p.head,p.vest,p.suit],[id,actor,7,4,7]);
}
assert.equal(actors.length,15);
assert.equal(new Set(actors).size,15);
assert.equal(V4_IDS.length,15);
assert.equal(new Set(V4_IDS).size,15);
for(let actor=0;actor<actors.length;actor++){
 for(let head=0;head<heads.length;head++)for(let vest=0;vest<vests.length;vest++)for(let suit=0;suit<suits.length;suit++){
  const profile=g.profile={actor,head,vest,suit};
  const body=g.body=createOperator(scene,profile,0,0);
  assert.deepEqual(body.root.userData.appearance,profile);
  for(let i=0;i<3;i++){
   setup(i,clear);
   body.update(1/60,{time:sets*.103,crouch:g.crouch,prone:g.prone,aimPitch:.15});
   const t=Mission.prototype.targetPos.call(g);
   assert.ok(Math.abs(t.y-g.eye*.79)<1e-7&&t.x===0&&t.z===0);
   for(const yaw of [0,Math.PI*.5,sets*.341])hit(i,g.eye,yaw);
   advance(i,narrow,false);advance(i,wide,true);advance(i,low[i],false);advance(i,tall[i],true);
  }
  body.dispose();sets++;
 }
}
assert.equal(scene.children.length,0);
console.log({operators:actors.length,sets,shots,passages:passes,standingRadius:.309,heights});

