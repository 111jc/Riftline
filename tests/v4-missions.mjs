// Local-only integration checks. These execute the actual Mission, OperatorSkills,
// save/restore and settlement code; enemy placements and results are scripted.
// Run from the Riftline project with node tests/v4-missions.mjs.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {DirectionalLight} from 'three';
import {Mission} from '../src/game.js';
import {Controls} from '../src/input.js';
import {saveCheckpoint,readCheckpoint,recoverCheckpoint} from '../src/checkpoint.js';
import {normalize,profile,save,storeKey} from '../src/data.js';
import {actors,outfit} from '../src/op-actors.js';
import {operatorSkills} from '../src/operator-skill-data.js';
import {V4_IDS} from '../src/v4/catalog.js';
import {operatorMissions,missionFor,OperatorDuty,bankedDuty} from '../src/v4/missions.js';

const out='tests/v4-output/missions';
await mkdir(out,{recursive:true});
const memory=new Map(),screen={lights(g){g.sun=new DirectionalLight()},configure(){},clear(){}};
const audio={play(){},motor(){},atmosphere(){}};
globalThis.localStorage={
 setItem:(k,v)=>memory.set(k,v),getItem:k=>memory.get(k)??null,removeItem:k=>memory.delete(k)
};
const record={type:'Offline scripted game-logic checks, no render, no user profile',operators:[]};
const near=(a,b,tag='tolerance')=>assert.ok(Math.abs(a-b)<1e-5,tag+' '+a+' vs '+b);
const keys=['M01','OP02','V4OP05','OP04','OP03','OP08','V4OP01','OP01','OP05','OP06','OP07','OP09','OP10','OP11','OP12'];
assert.deepEqual(V4_IDS,keys);
for(const names of [actors,operatorSkills.map(s=>s.name),operatorMissions.map(s=>s.name)]){
 assert.equal(names.length,15);assert.equal(new Set(names).size,15);
}
for(const actor of [NaN,Infinity,-1,15,35,{},'1',1.01])assert.equal(normalize({actor}).actor,0);
for(let actor=0;actor<15;actor++){
 assert.equal(normalize({actor}).actor,actor);assert.equal(outfit({actor}).actor,actor);
 assert.equal(missionFor(actor).key,keys[actor]);assert.equal(missionFor(keys[actor]).id,actor);
 assert.ok(missionFor(actor).desc.includes(operatorSkills[actor].name));
}
for(let actor=0;actor<6;actor++){
 const old=normalize({actor,suit:7,head:5,vest:4,gear:[5,2,7],load:[5,7],chapter:2,unlocked:3,
   coins:1083,runs:32,boxes:17,owned:[1,36],skin:[1,0,0,6],primary:3,secondary:5,
   cards:[0,0,-1],tickets:[3,1,2],passXP:800,redeemed:[2,3],xp:4670,kills:213,
   savedKits:[{primary:3,secondary:5,melee:1,parts:[[],[]],load:[5,7],mods:[1,0]}]});
 const raw=structuredClone(old);delete raw.duties;
 assert.deepEqual(normalize(JSON.parse(JSON.stringify(raw))),old);
 assert.equal(old.actor,actor);
}
const bad=normalize({duties:{M01:1e30,OP03:-1,OP06:1.4,OP11:'1',OP01:NaN,OP04:3,extra:5}});
assert.equal(bad.duties.OP04,3);assert.equal(Object.keys(bad.duties).length,15);
assert.equal(Object.values(bad.duties).reduce((a,b)=>a+b),3);
const dto=actor=>({profile:normalize({actor}),mode:0,skill:{id:actor,ttl:1},pos:{x:0,z:0},grounded:true,hp:100});
for(const actor of [0,1,3,4,6,10,13]){
 for(const extra of [{remote:true},{mode:3},{mode:-1},{mode:8,trial:0}]){
  const g={...dto(actor),...extra},d=new OperatorDuty(g);
  d.credit(d.spec.event,1);d.update(.01);assert.equal(d.value,0);assert.equal(d.settle(),null);
 }
}
for(const actor of [0,10]){
 const g=dto(actor),d=new OperatorDuty(g);
 g.sprinting=actor===0;g.crouch=actor===10?1:0;
 d.update(.02);g.pos.x+=20;d.update(.02);d.credit(d.spec.event,400);
 for(const [k,v] of [['slide',1],['car',{}],['drone',{}],['prone',1],['grounded',false],['hp',0],['respawn',1],['mobility',{climbing:true}]]){
  const prev=g[k];g[k]=v;g.pos.z+=.1;d.update(.02);g[k]=prev;
 }
 assert.equal(d.value,0);g.pos.z+=.1;d.update(.02);near(d.value,.1);
}
{
 const g=dto(1),d=new OperatorDuty(g);
 for(const n of [-1,0,NaN,Infinity,1e30,'30',null])d.credit('heal',n);
 g.skill.ttl=0;d.credit('heal',3);g.skill.ttl=1;
 d.credit('block',76);assert.equal(d.value,0);
 for(let i=0;i<7500;i++)d.credit('heal',.01);
 assert.equal(d.value,75);
 const before=d.save();
 for(const extra of [{key:'OP10'},{start:1},{value:100},{value:-.001},{v:2},{run:1}]){
  d.load({...before,...extra});assert.equal(d.value,0);
 }
 d.load(before);d.load(before);assert.equal(d.value,75);
 assert.equal(d.settle().reward,60);assert.equal(d.settle(),null);
 const d2=new OperatorDuty(g);d2.load(before);assert.equal(d2.settle().reward,0);
}
record.migration='six legacy actors and outfits, chapters, ledger fields, inventory, cosmetics, pass, loadout';
record.safety='no remote, training, trial, wrong event, malformed data, unsupported actor, teleports or duplicate claims';

// Force one target into a known unobstructed line of sight at the spawn.
// Attack cooldowns are frozen to isolate the measured skill.
function setUp(g,id,spawn){
 g.pos.copy(spawn);g.eye=1.62;g.eyePos.copy(spawn);g.eyePos.y+=g.eye;
 g.grounded=true;g.yaw=0;g.pitch=id===4?-.29:-.035;g.velocity.set(0,0,0);
 g.sprinting=false;g.slide=g.prone=g.crouch=0;g.state.speed=0;g.ads=id===9?1:0;
 g.hp=id===1||id===12?25:g.maxHp;g.armor=g.maxArmor;g.lastHurt=g.time;
 // Let the previous cast finish before replacing the target. Some effects
 // (the drone and healing beacon) can complete an objective in this interval.
 for(let j=0;j<480&&g.skill.ttl>0;j++)g.skill.update(1/30);
 g.skill.update(g.skill.cooldown+.1);
 g.smoke.update(20);g.duty.update(.01);
 const [e,...rest]=g.director.units;
 for(const unit of rest)unit.hp=0;
 e.pos.copy(spawn);e.pos.z-=id===9?14:6;e.hp=e.maxHp;e.armor=e.maxArmor;
 e.safety=0;e.fire=180;e.brace=0;e.los=true;e.speed=.5;e.model.root.visible=true;
 return e;
}
function exercise(g,spawn){
 const {skill,duty}=g,id=skill.id,e=setUp(g,id,spawn);
 if(duty.complete)return false;
 const start=duty.value;
 if(id===1||id===12)g.hp=25;
 assert.ok(skill.start(),id+' use failed '+g.message);
 assert.equal(skill.start(),false,'second use rejected');
 const input=new Controls();
 switch(id){
  case 0:case 10:{
   input.down.add('KeyW');input.down.add(id===0?'ShiftLeft':'KeyC');
   for(let i=0;i<68;i++){g.simulate(1/60,input);input.next()}
   assert.ok(g.pos.distanceTo(spawn)>.25,'actual travel');
   break;
  }
  case 1:case 12:{
   const hp=g.hp;
   for(let k=0;k<186;k++)skill.update(1/60);
   assert.ok(g.hp>hp);
   near(duty.value,Math.min(duty.spec.goal,start+g.hp-25),'real healing');break;
  }
  case 2:case 8:case 14:{
   const from=g.pos.clone();from.z+=id===14?6:-6;
   const back=g.pos.clone();back.z+=id===14?-6:6;
   const incoming=20,baseline=duty.value;
   g.hurt(incoming,back);assert.equal(duty.value,baseline,'wrong angle');
   for(let i=0;i<4&&skill.ttl>0;i++){
    const before=g.hp+g.armor,prior=duty.value;
    g.hurt(incoming,from);
    const blocked=incoming-(before-g.hp-g.armor);
    near(duty.value,Math.min(duty.spec.goal,prior+blocked),'real protection');
   }
   break;
  }
  case 3:assert.ok(e.brace>0);break;
  case 4:{
   assert.equal(duty.value,start,'casting smoke alone is not cover');
   const pending=duty.save();duty.load(pending);assert.ok(duty.pendingSmoke);
   g.smoke.update(1.2);
   for(let i=0;i<80;i++){
    g.pos.z-=.08;g.eyePos.z-=.08;duty.update(1/60);
   }
   assert.equal(duty.value,start+1,'one cover credit per wall');break;
  }
  case 5:{
   const hp=e.hp;
   for(let i=0;i<180;i++)skill.update(1/60);
   assert.ok(e.hp<hp);near(duty.value,Math.min(duty.spec.goal,start+(hp-e.hp)/skill.spec.damage),'real sentry hits');
   break;
  }
  case 6:{
   g.ammo.ammo-=3;g.startReload();assert.ok(g.reload>0);
   for(let i=0;i<240&&g.reload;i++){g.simulate(1/60,input);input.next()}
   assert.equal(g.ammo.ammo,g.gun.mag);assert.equal(duty.value,start+1);
   skill.reloaded();assert.equal(duty.value,start+1,'single fast reload');break;
  }
  case 7:case 9:case 11:case 13:{
   const fire=e.fire;
   for(let k=0;k<70;k++)skill.update(1/60);
   assert.equal(duty.value,start+1,'one credit per target in a cast');
   if(id===13)assert.ok(e.fire>fire);
   else assert.ok(skill.known.has(e.id));
   break;
  }
 }
 assert.ok(duty.value>start,keys[id]+' no effective credit in '+g.message);
 return true;
}
for(const spec of operatorMissions){
 const id=spec.id,p=normalize({actor:id,mode:0,map:0,quality:0,chapter:1,unlocked:2,runs:12});
 memory.clear();save(p);
 const g=new Mission(screen,p,audio),spawn=g.pos.clone();
 try{
  assert.equal(g.duty.spec,spec);
  assert.equal(g.skill.id,id);
  exercise(g,spawn);
  const first=g.duty.value;
  assert.ok(first<spec.goal,'partial progression for save tests');
  assert.equal(bankedDuty(p),0);assert.equal(bankedDuty(profile()),0);
  assert.ok(saveCheckpoint(g,true));
  const d=readCheckpoint(p);
  assert.equal(d.actor,id);near(d.duty.value,first);
  assert.equal(readCheckpoint({...p,actor:(id+1)%15}).actor,id,'checkpoint retains operator');
  const old={...d};delete old.duty;delete old.actor;
  memory.set('riftline.checkpoint.1',JSON.stringify(old));
  assert.equal(readCheckpoint(p).actor,id);
  memory.set('riftline.checkpoint.1',JSON.stringify(d));
  const same={...d,actor:(id+1)%15};assert.equal(recoverCheckpoint(g,same),false);
  for(let i=0;i<3;i++){
   assert.ok(recoverCheckpoint(g,d));
   near(g.duty.value,first);
   assert.equal(g.smoke.fields.length,d.clouds.length,'smoke restore idempotency');
  }
  let casts=1;
  while(!g.duty.complete&&casts<30){if(exercise(g,spawn))casts++}
  assert.equal(g.duty.value,spec.goal,'reached '+spec.key);
  assert.ok(saveCheckpoint(g,true));
  const full=readCheckpoint(p);
  assert.equal(bankedDuty(p),0,'no early bank');
  assert.equal(g.duty.settled,false);
  assert.ok(recoverCheckpoint(g,full));assert.equal(g.duty.value,spec.goal);
  const before=p.coins,total=60+g.stats.bounty+40*g.stats.intel+10*g.stats.loot;
  g.finish(false,'脚本验证结算');
  assert.equal(g.end.duty.reward,60);
  assert.equal(p.coins,before+total);
  assert.equal(p.ledger.length,1);assert.equal(p.ledger[0].delta,total);
  assert.ok(p.ledger[0].title.includes(spec.name));
  assert.equal(p.runs,13);assert.equal(p.chapter,1);assert.equal(p.unlocked,2);
  assert.equal(bankedDuty(p),spec.goal);assert.equal(bankedDuty(profile()),spec.goal);
  assert.equal(readCheckpoint(p),null);
  assert.equal(recoverCheckpoint(g,full),false);
  const final=memory.get(storeKey);
  g.finish(true,'重复结算');assert.equal(memory.get(storeKey),final);
  assert.equal(g.duty.settle(),null);
  const imported=normalize(JSON.parse(final));
  const again=new OperatorDuty({...dto(id),profile:imported});again.load(full.duty);
  assert.equal(again.settle().reward,0);
  assert.equal(imported.coins,before+total);
  const row={actor:id,key:spec.key,skill:g.skill.spec.name,mission:spec.name,goal:spec.goal,
    afterFirstCast:first,castsToGoal:casts,restores:4,reward:g.end.duty.reward,repeatReward:0};
  record.operators.push(row);
  console.log(JSON.stringify(row));
 }finally{g.dispose()}
}
// Carry real partial healing into the following matches with a freshly
// normalized profile. Keep the previous campaign chapter and equipment.
memory.clear();
let p=normalize({actor:12,quality:0,chapter:2,unlocked:3,mode:6,gear:[2],load:[2],coins:440,map:2});
for(let i=0;i<3;i++){
 const g=new Mission(screen,p,audio);
 try{
  g.hp=10;
  assert.ok(g.skill.start());
  for(let n=0;n<120;n++)g.skill.update(1/60);
  g.finish(false,'局间存档测试');
  p=profile();
  near(bankedDuty(p),Math.min(missionFor(12).goal,(i+1)*36));
  assert.equal(p.coins,i===0?440:500);assert.equal(p.load[0],2);
  assert.equal(p.chapter,2);assert.equal(p.unlocked,3);assert.equal(p.runs,i+1);
 }finally{g.dispose()}
}
record.campaign='Three completed scripted rounds, two partial contributions, one reward, no overwrite';
delete globalThis.localStorage;
await writeFile(out+'/logic.json',JSON.stringify(record,null,2));
console.log('15/15 Mission + OperatorSkills progress, save, restore, claim and legacy migration checks passed.');
