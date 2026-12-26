import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const b=await chromium.launch({channel:'msedge',headless:true});
const p=await b.newPage({viewport:{width:1440,height:810}});
const errors=[];p.on('pageerror',e=>{console.log(e.stack);errors.push(e.message)});
const press=k=>p.keyboard.press(k),wait=t=>p.waitForTimeout(t),run=fn=>p.evaluate(fn),s=n=>p.evaluate(n=>dev.step(n),n);
const shot=async name=>{await wait(320);await p.screenshot({path:'tests/'+name+'.jpg',quality:94})};
try{
 await p.goto(pathToFileURL(resolve('tests/debug.html')).href);
 await p.click('[data-act=mode][data-val="3"]');await p.click('[data-act=play]');
 await p.waitForFunction(()=>dev.g&&!dev.loading,null,{timeout:65000});await run(()=>{dev.frozen=true;window.g=dev.g});
 for(const aim of [false,true]){
  if(aim)await p.mouse.down({button:'right'});
  for(const k of ['q','e']){
   await p.keyboard.down(k);await s(25);assert(await run(()=>Math.abs(g.lean)>.9&&!g.drone&&!g.car));
   await p.mouse.down();await s(2);await p.mouse.up();await p.keyboard.up(k);await s(22);
   assert(await run(()=>Math.abs(g.lean)<.01));
  }
  if(aim)await p.mouse.up({button:'right'})
 }
 assert(await run(()=>g.stats.shots>=4));console.log('hip and ADS lean-fire in both directions');
 await press('2');await s(20);assert(await run(()=>g.index===dev.p.secondary));
 await press('Tab');await shot('backpack');assert(await run(()=>dev.paused&&!!document.querySelector('.packPanel')));
 await press('1');await s(20);assert(await run(()=>g.index===dev.p.primary&&!dev.paused));
 await press('3');await s(1);assert(await run(()=>g.projectiles.length===1));
 await press('4');await s(1);assert(await run(()=>g.projectiles.at(-1).smoke));
 await press('5');await s(20);assert(await run(()=>!!g.mine));await press('5');await s(1);assert(await run(()=>!g.mine));
 await press('6');await s(10);assert(await run(()=>!!g.drone));await press('6');await s(1);assert(await run(()=>!g.drone));
 await run(()=>{g.hp=42;g.lastHurt=g.time});await press('7');await s(1);assert(await run(()=>g.heal>0));await press('8');await s(2);assert(await run(()=>g.echo.ttl>0));
 await press('F1');await shot('bindings');await press('F1');
 await press('F3');assert(await run(()=>dev.hud.canvas.hidden));await press('F3');
 await p.keyboard.down('F4');await s(2);assert(await run(()=>g.scoreboard));await p.keyboard.up('F4');
 await press('F6');assert(await run(()=>JSON.parse(localStorage.getItem('riftline.checkpoint.1')).stats.shots>0));
 await press('F7');assert(await run(()=>!dev.p.showFps));
 await press('F8');assert(await run(()=>g.audio.muted));await press('F8');
 await press('F9');await s(1);assert(await run(()=>g.mapOpen));await press('F9');await s(1);
 await press('F10');await wait(150);assert(await run(()=>!!document.querySelector('.prefs')));await press('Escape');
 await run(()=>{const c=g.fleet.cars[0];g.pos.copy(c.pos);g.pos.x+=1.9;g.velocity.set(0,0,0);dev.step(5)});
 await press('e');await s(1);assert(await run(()=>!g.car));await press('f');await s(2);assert(await run(()=>!!g.car));await press('f');await s(1);assert(await run(()=>!g.car));
 assert.deepEqual(errors,[]);console.log('Backpack, 1–8, function keys and F interaction passed')
}finally{await b.close()}
