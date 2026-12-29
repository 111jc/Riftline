// Use the pre-migration source snapshot read-only. Save only synthetic games
// and accounts in a process-local map. No renderer or personal data is used.
// Run node tests/v4-missions-legacy.mjs [path-to-previous-src]
import assert from 'node:assert/strict';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
import {DirectionalLight} from 'three';
import {Mission} from '../src/game.js';
import {profile,normalize,save} from '../src/data.js';
import {saveCheckpoint,readCheckpoint,recoverCheckpoint} from '../src/checkpoint.js';
import {V4_IDS} from '../src/v4/catalog.js';
const source=resolve(process.argv[2]||'tests/v4-output/before/src');
const load=name=>import(pathToFileURL(join(source,name+'.js')));
const [{Mission:OldMission},oldData,oldRound]=await Promise.all([load('game'),load('data'),load('checkpoint')]);
const folder='tests/v4-output/missions';
await mkdir(folder,{recursive:true});
const screen={lights:g=>{g.sun=new DirectionalLight()},configure(){},clear(){}};
const audio={play(){},motor(){},atmosphere(){}};
const memory=new Map(),key='riftline.checkpoint.1';
globalThis.localStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
const report={source,coverage:'Read-only pre-migration game logic to current game logic; no render or personal saves',cases:[],failures:[]};
const maps=new Set(),chapters=new Set(),skills=new Set();
const cases=(actor,mode)=>{
 memory.clear();
 const chapter=actor%4;
 const map=mode===0?0:mode===6?chapter:mode===4?4:mode===8?5:(actor+mode)%8;
 maps.add(map);
 const old=oldData.normalize({map,actor,mode,quality:0,level:1,teamSize:4,teamGoal:20,room:{bots:6},
  head:actor+1,vest:actor%5,suit:actor+2,chapter,unlocked:3,runs:43,coins:1362,xp:4950,passXP:3600,
  gear:[2,3,7,8],load:[2,7,8],premium:1,redeemed:[2,3,4,5],cards:[1000,2000,-1],claims:[200,400,500],tickets:[1,2,7],
  owned:[1,431,442,1113,1192,1637],skin:Array.from({length:164},(_,i)=>({0:1,43:1,44:2,111:3,119:2,163:7}[i]||0)),
  primary:43,secondary:111,melee:3,savedKits:[{primary:43,secondary:111,melee:4,load:[3,8],mods:[1,2],parts:[[],[]]}],
  bindings:{KeyX:'KeyP',KeyC:'KeyC'},ledger:[{title:'旧版装备',time:'2026/12/28 12:00',delta:-120,balance:1362}]});
 assert.equal(oldData.save(old),true);
 const legacy=new OldMission(screen,old,audio);
 try{
  legacy.time=42.328;legacy.slot=1;legacy.ammo.ammo-=6;legacy.hp=54;legacy.armor=10;
  legacy.stats.loot=2;legacy.stats.shots=11;legacy.stats.hits=7;
  if(mode===0){
   const enemy=legacy.director.units[0];enemy.pos.copy(legacy.pos);enemy.pos.z-=6;enemy.safety=0;
   assert.ok(legacy.skill.start(),'v3 could not use skill '+actor);
   legacy.skill.update(.25);skills.add(actor);
  }
  if(mode===1){legacy.smoke.deploy(legacy.pos.clone(),4.3);legacy.throw('c4')}
  if(mode===4||mode===8)legacy.director.points=[4,7];
  if(mode===6){legacy.op.stage=1;legacy.sites[legacy.op.story.steps[0][0]].used=true;legacy.stats.intel=1;chapters.add(chapter)}
  if(mode===7){legacy.op.armed=0;legacy.op.fuse=9.2;legacy.op.defuse=.34;legacy.sites[0].used=true}
  assert.equal(oldRound.saveCheckpoint(legacy,true),true);
 }finally{legacy.dispose()}
 const d0=JSON.parse(memory.get(key));
 assert.equal(d0.actor,undefined);assert.equal(d0.duty,undefined);
 const p=profile(),{duties,...preserved}=p;
 assert.equal(Object.keys(duties).length,15);assert.ok(Object.values(duties).every(n=>n===0));
 assert.deepEqual(preserved,old,'all legacy profile fields should round trip');
 assert.equal(readCheckpoint({...p,actor:14}).actor,actor,'select the operator saved with the skill');
 assert.equal(readCheckpoint({...p,runs:p.runs+1}),null);
 const d=readCheckpoint(p);assert.equal(d.actor,actor);
 const current=new Mission(screen,p,audio);
 try{
  assert.ok(recoverCheckpoint(current,d));
  assert.equal(current.index,d0.active);
  assert.equal(current.body.root.userData.weapon,d0.active,'external body restores the active weapon');
  assert.equal(current.ammo.ammo,d0.ammo[d0.active].ammo);
  assert.equal(current.hp,d0.scalar.hp);assert.equal(current.armor,d0.scalar.armor);
  assert.deepEqual(current.stats,d0.stats);
  assert.equal(current.skill.id,actor);assert.equal(current.skill.ttl,d0.skill.ttl);
  assert.equal(current.duty.start,0);assert.equal(current.duty.value,0);
  assert.equal(current.duty.enabled,mode!==3);
  assert.equal(current.smoke.fields.length,d0.clouds.length);
  assert.equal(current.protection,0);assert.ok(current.director.actors.every(e=>!e.safety));
  if(current.op)assert.deepEqual(current.op.serialize(),d0.campaign);
  if(current.director.team)assert.deepEqual(current.director.points,d0.squad.points);
  if(current.director.horde)assert.deepEqual(current.director.horde.serialize(),d0.horde);
  if(mode===1){
   assert.ok(recoverCheckpoint(current,d));
   assert.equal(current.projectiles.filter(q=>q.mine).length,1);
   assert.equal(current.smoke.fields.length,d0.clouds.length);
  }
  assert.equal(saveCheckpoint(current,true),true);
  const d1=readCheckpoint(p);
  assert.equal(d1.actor,actor);
  if(mode!==3)assert.equal(d1.duty.key,V4_IDS[actor]);
  else assert.equal(d1.duty,null);
  assert.equal(save(p),true);
  assert.deepEqual(profile(),normalize(old));
  if(mode===0){
   const preSkill=structuredClone(d0);delete preSkill.skill;
   memory.set(key,JSON.stringify(preSkill));
   assert.equal(readCheckpoint({...p,actor:14}).actor,14);
   const malformed={...d0,actor:15,duty:{key:'invalid'}};
   memory.set(key,JSON.stringify(malformed));assert.equal(readCheckpoint(p),null);
  }
  report.cases.push({actor,v4:V4_IDS[actor],mode,map,chapter,activeWeapon:current.index,skillTime:current.skill.ttl,smoke:d0.clouds.length});
 }finally{current.dispose()}
};
for(let actor=0;actor<6;actor++){
 for(let mode=0;mode<9;mode++){
  try{cases(actor,mode)}
  catch(e){report.failures.push({actor,mode,reason:e.message,at:e.stack.split('\n').slice(0,6)});console.error(actor,mode,e.message.slice(0,680))}
 }
 console.log('legacy actor',actor,'checked 9 modes, passed to date',report.cases.length);
}
delete globalThis.localStorage;
Object.assign(report,{maps:maps.size,storyChapters:chapters.size,activeSkills:skills.size});
await writeFile(folder+'/legacy.json',JSON.stringify(report,null,2));
assert.deepEqual(report.failures,[]);assert.equal(report.cases.length,54);
assert.equal(maps.size,8);assert.equal(chapters.size,4);assert.equal(skills.size,6);
console.log('54 pre-V4 checkpoints and profiles passed, 6 active skills / 9 modes / 8 maps / 4 story chapters');
