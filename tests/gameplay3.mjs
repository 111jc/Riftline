import {background} from './background.mjs';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('tests/v3',{recursive:true});
await background(async({page,run,action:a,snap})=>{
 const wait=()=>page.waitForFunction(()=>dev.g&&!dev.loading,null,{timeout:75000});
 const bind=async()=>run(()=>{window.g=dev.g;dev.frozen=true;window.i=dev.inp;window.step=dev.step;window.tap=(key,n=1)=>{i.once.add(key);step(n)};window.paint=()=>dev.hud.draw(g)});
 const search=v=>run(v=>{let el=document.querySelector('#searchWeapon');el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))},v);
 await a('zones');assert.equal(await page.locator('.zoneBoard button').count(),8);await snap('eight');await a('map',7);
 await a('allModes');await snap('modes');await a('mode',4);await a('rules');
 await a('teamSize',2);await a('teamGoal',2);await a('rule',41);await a('rule',52);await a('rule',60);await a('rule',1);await a('rule',31);
 await a('roomMap');await a('map',7);await a('roomLevel');await a('difficulty',3);await snap('create');await a('close');await snap('home3');
 await a('armory');await search('沙漠之鹰');await a('weapon',42);await snap('50');
 await search('M4-R');await a('weapon',43);await a('bench');await a('part',1);
 for(const slot of [1,2,3,4]){await a('partSlot',slot);await a('part',slot===4?3:1)}
 await snap('modded');await a('primary');await a('closeBench');await search('AWM');await a('weapon',44);await a('secondary');await snap('AWM');
 await a('blades');await a('blade',3);await a('equipBlade',3);await snap('butterfly');await a('inventory');await a('presetSave',1);
 await a('armory');await a('bench');await a('resetParts');await a('inventory');await a('presetApply',1);await a('home');
 await page.reload();
 assert.deepEqual(await run(()=>[dev.p.primary,dev.p.secondary,dev.p.melee,dev.p.room.health,dev.p.room.friendly,dev.p.teamSize,dev.p.teamGoal,dev.p.level,dev.p.parts[43]]),[43,44,3,150,.35,8,60,3,[1,1,1,1,3]]);
 await a('rules');await a('play');await wait();await bind();
 assert.deepEqual(await run(()=>[g.map,g.hp,g.maxArmor,g.rules.physics,g.gun.mag,g.field.destruction.destruction,g.director.actors.length]),[7,150,0,'flat',40,false,15]);
 await run(()=>{g.intro=0;step(4);paint()});await snap('city');
 const ff=await run(()=>{
  const e=g.director.allies[0];e.safety=0;const before=e.hp;
  g.director.damage(e,40);const dealt=before-e.hp;
  const stats=g.stats.kills,score=g.director.points.slice();
  g.director.damage(e,10000);
  const n=g.field.saveDamage().length;g.field.blast(g.pos,80,1000);
  return [Math.round(dealt),g.stats.kills-stats,g.director.points[0]-score[0],g.director.points[1]-score[1],g.field.saveDamage().length-n];
 });
 assert.deepEqual(ff,[14,0,0,0,0]);
 await run(()=>{i.aim=true;step(39);paint()});
 assert(await run(()=>!g.arms.root.visible&&g.ads>.9&&g.gun.magnified));await snap('scoped');
 await run(()=>{i.reset();tap('KeyV',31);paint()});assert(await run(()=>g.melee.id===3&&!g.arms.root.visible));await snap('blade3');
 await run(()=>{tap('Digit3',30);paint()});assert(await run(()=>g.melee.id===0));await snap('boxing');
 await run(()=>{tap('Digit2',31);i.aim=true;step(46);paint()});assert(await run(()=>g.index===44&&!g.arms.root.visible&&g.gun.magnified));await snap('sniper3');
 await run(()=>{i.reset();tap('Digit1',30);paint()});
 await run(()=>{dev.togglePause();dev.frozen=false});await a('saveLeave');await a('rules');await a('roomPreset',0);await a('close');await a('continueRun');await wait();await bind();
 assert(await run(()=>g.maxHp===150&&g.rules.friendly===.35&&g.rules.destruction===false));
 await run(()=>{dev.togglePause();dev.frozen=false});await a('saveLeave');await a('mode',3);await a('zones');await a('map',0);await a('rules');await a('roomPreset',0);await a('rule',81);await a('play');await wait();await bind();
 const sim=await run(()=>{
  for(const e of g.director.actors){e.fire=1000;e.hp=0;e.model.root.visible=false}
  const e=g.director.units[0];g.director.spawn(e,[0,55.7]);e.safety=0;e.fire=999;
  g.yaw=g.pitch=0;tap('KeyV',30);e.pos.set(0,0,55.7);e.clock=999;e.alarm=0;
  const update=g.director.update;g.director.update=()=>{}; // Hold a stationary target while measuring contact frames.
  const hp=e.hp;i.trigger=true;step(10);const dmg=hp-e.hp;
  i.reset();step(30);e.pos.set(0,0,55.7);i.aim=true;step(23);i.reset();
  const kill=e.hp===0;const heavyFrame=[g.melee.heavy,g.melee.hit,g.melee.contactTime,e.hp,e.pos.toArray(),g.aim.toArray()];
  g.director.update=update;tap('Digit1',24);
  const origin=g.pos.clone().set(-18.5,1.51,46),dir=g.pos.clone().set(0,0,-1);
  for(let j=0;j<18;j++){
   const h=g.field.ray(origin,dir,5);if(h)g.field.damage(h,34,dir);
  }
  step(1);
  const wall=g.field.ray(origin,dir,5);
  const move=(x,z,angle=0)=>{g.pos.set(x,0,z);g.velocity.set(0,0,0);g.yaw=angle;g.pitch=0;g.prevY=0;g.grounded=true;step(3)};
  move(-6.315,43.115);i.down.add('KeyW');i.down.add('ShiftLeft');tap('Space',15);const vault=g.mobility.kind;i.reset();step(65);const past=g.pos.z<42.9;
  move(-5.141,42,1.571);tap('Space',18);const mantle=g.mobility.kind;step(65);const top=g.pos.y;
  move(0,57);tap('KeyZ',32);tap('Digit3',26);paint();
  return {dmg,kill,heavyFrame,wall:!!wall,vault,past,mantle,top,prone:g.prone,melee:g.melee.id,ai:g.director.units.length};
 });
 console.log('simulation',sim);assert(sim.dmg>0&&sim.kill&&!sim.wall&&sim.vault==='vault'&&sim.past&&sim.mantle==='mantle'&&sim.top>.4&&sim.prone===1&&sim.ai===6);
 await snap('prone3');
 await run(()=>{dev.togglePause();dev.frozen=false});await a('saveLeave');await a('continueRun');await wait();await bind();
 const cp=await run(()=>[g.prone,g.melee.id,g.director.units.length,!g.field.ray(g.pos.clone().set(-18.5,1.51,46),g.pos.clone().set(0,0,-1),5)]);
 assert.deepEqual(cp,[1,0,6,true]);
 await run(()=>{tap('KeyZ',32);tap('Digit1',30);tap('KeyT',24);paint()});
 assert(await run(()=>g.body.root.visible&&g.drone));await snap('drone3');
 await run(()=>{dev.togglePause();dev.frozen=false});await a('saveLeave');await a('zones');await a('map',6);await a('play');await wait();await bind();
 await run(()=>{g.intro=0;step(14);paint()});await snap('jungle');
 assert(await run(()=>g.map===6&&g.field.boxes.length>1000));
 console.log('Map menu, room, attachments, save recovery, friendly fire, scopes, melee, movement and jungle passed');
})
