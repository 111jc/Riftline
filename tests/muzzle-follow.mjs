// Paired-lens projections and short-lived world muzzle attachments.
import assert from 'node:assert/strict';
import {Scene,Vector3,PerspectiveCamera} from 'three';
import {Effects} from '../src/effects.js';
import {createEnemy,createOperator} from '../src/operators.js';
import {muzzleInWorld} from '../src/muzzle.js';
const scene=new Scene(),hands=new Scene(),game=new PerspectiveCamera(72,16/9,.038,510),weapon=new PerspectiveCamera(60,16/9,.012,5);
const fx=new Effects(scene,hands,game,{quality:5});
const local=new Vector3(),out=new Vector3(),p0=new Vector3(),p1=new Vector3();
let projections=0,poses=0;
for(const ratio of [4/3,16/9,21/9]){
 weapon.aspect=game.aspect=ratio;weapon.updateProjectionMatrix();
 for(const lens of [11,20,36,72,90]){
  game.fov=lens;game.updateProjectionMatrix();
  for(let n=0;n<90;n++){
   local.set(.18*Math.cos(n),.13*Math.sin(n*.2),-.42-.007*n);
   game.position.set(n*.52,1.79+n*.008,67-n);game.rotation.set(Math.cos(.1*n),n*.63,Math.sin(n)*.29,'YXZ');game.updateMatrixWorld();
   p0.copy(local).project(weapon);
   p1.copy(muzzleInWorld(out,local,weapon,game)).project(game);
   assert(Math.hypot(p1.x-p0.x,p1.y-p0.y)<1e-9);projections++;
  }
 }
}
const actors=[...[0,1,2].map(k=>createEnemy(scene,k,0)),createOperator(scene,{actor:2,suit:4,vest:2,head:0},43)];
for(const model of actors){
 model.root.visible=true;model.root.position.set(.12,0,-3.46);model.update(1/60,{time:1,display:false,speed:.56,shoot:0});
 const start=model.getMuzzle();fx.muzzle(start,model);
 const sprite=fx.sprites.find(q=>q.anchor===model);
 for(let n=0;n<3;n++){
  model.root.position.x+=.079;model.root.rotation.y+=.076;
  model.update(1/90,{time:1+n/90,speed:.75,shoot:1,aimPitch:.2,lean:.25,display:false});
  fx.update(1/90);
  assert(sprite.visible);assert(sprite.position.distanceTo(model.getMuzzle())<1e-6);poses++;
 }
 assert(sprite.position.distanceTo(start)>.03);
 fx.update(.65);assert(!sprite.visible);assert.equal(sprite.anchor,null);
 fx.muzzle(start,model);model.root.visible=false;fx.update(1/60);
 assert(!fx.sprites.some(q=>q.anchor===model));model.dispose();
}
for(const dt of [1/15,1/30,1/60,1/120]){
 fx.weapon(local.set(.17,-.1,-.9),false,1,new Vector3(.12,.08,-1).normalize());fx.update(dt);
 assert(fx.jets.visible&&fx.flash.visible&&fx.flash.material.depthTest&&fx.jets.material.depthTest);
 fx.update(1);assert(!fx.jets.visible&&!fx.flash.visible&&fx.glint.intensity===0);
}
fx.dispose();
assert(!hands.children.length);
console.log({projections,anchoredShots:poses,flashes:'ok'});
