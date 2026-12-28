// Pure Node pose measurements. No renderer, socket or device controls.
import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {createOperator} from '../src/op-actor.js';
import {actors} from '../src/op-actors.js';
import {Arena} from '../src/net/arena.js';
import {buildPhysics} from '../src/field-physics.js';
import {ReplicaRoster} from '../src/net/replica.js';
import {encodeKeys} from '../src/input-bits.js';

const v=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const scene=new Scene(),turn=Math.PI/8;
let poses=0,headError=0,stanceError=0,feetError=0,aimError=0,chestError=0,gripReach=0;
for(let actor=0;actor<actors.length;actor++){
 const op=createOperator(scene,{actor,head:actor%2?7:2,vest:actor%5,suit:actor});
 const bone=k=>op.root.getObjectByName(k);
 const head=bone('head'),body=bone('body'),gun=bone('weapon'),boots=[bone('bootL'),bone('bootR')];
 const arms=['L','R'].map(k=>[bone('upper'+k),bone('palm'+k)]);
 const pose=(lean,crouch,aimPitch,speed)=>{
  op.update(0,{lean,crouch,aimPitch,speed,display:false,time:.344});
  op.root.updateMatrixWorld(true);
  for(const [upper,palm] of arms)gripReach=Math.max(gripReach,upper.position.distanceTo(palm.position));
  const origin=gun.getWorldPosition(v());
  return {head:head.localToWorld(v(0,.127,-.018)),chest:body.localToWorld(v(0,.23,0)),origin,
   muzzle:op.getMuzzle(),direction:gun.localToWorld(v(0,0,-1)).sub(origin).normalize(),
   feet:boots.map(b=>b.getWorldPosition(v()))};
 };
 for(const weapon of [0,5,23,4,119]){
  op.setWeapon(weapon);
  for(const yaw of [0,.73,-Math.PI/2,Math.PI])for(const crouch of [0,1])for(const pitch of [-1.25,-.46,0,.61,1.32]){
   op.root.rotation.y=yaw;
   const right=v(Math.cos(yaw),0,-Math.sin(yaw));
   const wanted=v(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
   for(const speed of [0,.74]){
    const rest=pose(0,crouch,pitch,speed);
    for(const lean of [-1,.38,1,-.57,0]){
     const sample=pose(lean,crouch,pitch,speed);
     const offset=right.clone().multiplyScalar(.39*lean);offset.y=-.09*Math.abs(lean);
     const error=k=>sample[k].clone().sub(rest[k]).distanceTo(offset);
     headError=Math.max(headError,error('head'));
     chestError=Math.max(chestError,Math.abs(sample.chest.clone().sub(rest.chest).dot(right)-.39*.54*lean));
     if(Math.abs(pitch)<.01&&!speed)stanceError=Math.max(stanceError,Math.abs(sample.head.y-(1.62-.61*crouch+offset.y)));
     assert.ok(error('origin')<1e-6&&error('muzzle')<.009);
     aimError=Math.max(aimError,sample.direction.angleTo(wanted));
     feetError=Math.max(feetError,...sample.feet.map((p,i)=>p.distanceTo(rest.feet[i])));
     poses++;
    }
   }
  }
 }
 op.dispose();
}
console.log({poses,headError,chestError,stanceError,aimError,feetError,gripReach});
assert.ok(headError<1e-7&&chestError<.025&&stanceError<.03);
assert.ok(aimError<1e-6&&feetError<1e-7&&gripReach<.625);
assert.equal(scene.children.length,0);

const field=Object.assign(buildPhysics(30,()=> 'dirt'),{bound:30,teams:[[[0,0]],[[0,-10]]]});
const a=new Arena({field,hz:30,mode:4,random:()=>0,rules:{armor:0,physics:'instant'}});
const me=a.join('local'),other=a.join('other');
assert.equal(a.snapshot(me.id).player.hitTakenDir,null);
for(let i=-8;i<8;i++){
 const theta=i*turn+.132;
 me.spawn(0,0);other.spawn(10*Math.sin(theta),-10*Math.cos(theta));
 me.protection=0;other.protection=0;
 assert.equal(a.snapshot(me.id).player.hitTakenDir,null);
 a.input(other.id,{yaw:Math.atan2(other.pos.x,other.pos.z),pitch:0,fire:true,trigger:true});
 a.step();
 const state=a.snapshot(me.id).player,spectator=a.snapshot(other.id).actors.find(p=>p.id===me.id);
 assert.equal(state.hitTakenTick,a.tick);assert.ok(state.hitTakenAmount>0);
 assert.ok(Math.abs(state.hitTakenDir-i*turn)<.00006);
 assert.ok(spectator&&!('hitTakenDir' in spectator));
 assert.equal(a.snapshot(other.id).player.hitTakenDir,null);
}
me.spawn(0,0);
a.damage({author:other,origin:me.pos.clone(),weapon:other.gun},me,false,1);
assert.equal(a.snapshot(me.id).player.hitTakenDir,null);
me.spawn(0,0);
a.damage({author:other,origin:v(.001,0,5),weapon:other.gun},me,false,1);
const rear=a.snapshot(me.id).player.hitTakenDir;
me.spawn(0,0);
a.damage({author:other,origin:v(-.001,0,5),weapon:other.gun},me,false,1);
assert.equal(a.snapshot(me.id).player.hitTakenDir,rear,'signed pi must not create two sectors');
me.spawn(0,6);other.spawn(0,-6);
field.add(-2.79,1.5,3,6.05,3,.28,'concrete');
const roster=new ReplicaRoster(),game={scene,rules:a.rules};
assert.equal(a.snapshot(other.id).actors.length,0);
const keys=encodeKeys({key:k=>k==='KeyE'},'key');
for(let i=0;i<14;i++){
 a.input(me.id,{keys,yaw:0,pitch:.37});a.step();
 const s=a.snapshot(other.id);roster.receive(game,s);roster.tick(1/30,s.t);
}
const shown=roster.players.get(me.id);
assert.ok(shown?.visible);
const live=shown.model.root,skull=live.getObjectByName('head'),weapon=live.getObjectByName('weapon');
assert.ok(Math.abs(skull.localToWorld(v(0,.127,-.018)).x-me.eyePos.x)<.025);
assert.ok(weapon.localToWorld(v(0,0,-1)).sub(weapon.getWorldPosition(v())).normalize().angleTo(v(0,Math.sin(.37),-Math.cos(.37)))<.0001);
roster.dispose();
a.dispose();
console.log('All 16 incoming sectors, no-bearing fallback, recipient privacy and respawn reset passed.');

