// Full mission simulation. The screen is a no-op and input consists of
// plain action states. No client events, browser, audio device or user save.
import assert from 'node:assert/strict';
import {DirectionalLight} from 'three';
import {Mission} from '../src/game.js';
import {normalize} from '../src/data.js';
import {saveCheckpoint,readCheckpoint,recoverCheckpoint} from '../src/checkpoint.js';
import {operatorSkills} from '../src/operator-skills.js';

const memory=new Map();
Object.defineProperty(globalThis,'localStorage',{value:{
 setItem:(k,v)=>memory.set(k,v),getItem:k=>memory.get(k),removeItem:k=>memory.delete(k)
},configurable:true});
const screen={lights(g){g.sun=new DirectionalLight()},configure(){},clear(){}};
const audio={play(){},motor(){},atmosphere(){}};
const input={key:()=>false,tap:()=>false,axis:()=>0,dx:0,dy:0,wheel:0};
const activate={...input,tap:k=>k==='KeyX'};
for(const spec of operatorSkills){
 const profile=normalize({map:0,mode:0,quality:0,actor:spec.id,head:spec.id,vest:spec.id%5});
 const g=new Mission(screen,profile,audio),skill=g.skill;
 try{
  const enemy=g.director.units[0];
  enemy.pos.copy(g.pos);enemy.pos.z-=6;enemy.safety=0;enemy.fire=30;enemy.model.root.visible=true;
  const hp=enemy.hp;g.hp=35;g.armor=0;g.slideCd=1.63;g.lastHurt=g.time;
  g.step(1/60,activate);
  assert.equal(skill.id,spec.id);assert.ok(skill.ttl>0,spec.name+' '+g.message);
  assert.equal(g.echo.ttl,0);
  for(let i=0;i<39;i++)g.step(1/60,input);
  assert.ok(g.skill.visual?.lines?.mesh);
  switch(spec.id){
   case 0:assert.equal(g.slideCd,0);assert.equal(skill.move,1.28);break;
   case 1:assert.ok(g.hp>38);break;
   case 2:g.hurt(10,enemy.pos);assert.ok(Math.abs(g.hp-32)<.0001);assert.equal(skill.pool,68);break;
   case 3:assert.ok(enemy.brace>1.66&&enemy.fire>0);break;
   case 4:assert.ok(g.smoke.fields.length>=2&&g.smoke.fields.length<=3);break;
   case 5:assert.ok(enemy.hp<hp);assert.equal(skill.shots,15);break;
  }
  const clouds=g.smoke.fields.length;
  assert.ok(saveCheckpoint(g,true));
  const saved=readCheckpoint(profile),seconds=g.skill.ttl;
  assert.ok(saved?.skill?.ttl>0);g.skill.reset();g.smoke.fields.length=0;
  assert.ok(recoverCheckpoint(g,saved));assert.equal(g.skill.ttl,seconds);
  assert.equal(g.smoke.fields.length,clouds);
  if(spec.id===3)assert.ok(enemy.brace>0);
  g.step(.017,input);assert.ok(g.skill.ttl<seconds);
  console.log(spec.name,seconds.toFixed(3),'s restored',skill.detail);
 }finally{g.dispose()}
}
delete globalThis.localStorage;
