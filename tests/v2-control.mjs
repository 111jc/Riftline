import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
const b=await chromium.launch({channel:'msedge',headless:true});
const p=await b.newPage({viewport:{width:1280,height:720}});
const errors=[];
p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,220));console.log(errors.at(-1))}});
const click=(k,v)=>p.locator('[data-act="'+k+'"]'+(v===undefined?'':'[data-val="'+v+'"]')).last().click({timeout:17500});
const run=f=>p.evaluate(f),delay=n=>p.waitForTimeout(n),game=()=>p.waitForFunction(()=>dev.g&& !dev.loading,null,{timeout:65000});
const snap=async n=>{await delay(220);await p.screenshot({path:'tests/v2/'+n+'.jpg',quality:91})};
try{
 await p.goto(pathToFileURL(resolve('tests/debug.html')).href,{timeout:55000});
 await click('updates');await snap('updates');await click('close');
 await click('mode',3);await click('zones');await click('map',3);await click('play');await game();await delay(360);
 assert(await run(()=>!document.pointerLockElement));
 const before=await run(()=>dev.g.yaw);
 await run(()=>{for(let i=0;i<14;i++)document.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',isPrimary:true,movementX:3,movementY:1}))});await delay(230);
 const after=await run(()=>dev.g.yaw);
 console.log('simulated movement',before,after);assert(Math.abs(after-before)>.01&&Math.abs(after-before)<.3);
 await run(()=>{document.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',isPrimary:true,movementX:2097,movementY:-1200}))});
 await delay(160);assert.equal(after,await run(()=>dev.g.yaw));
 await p.keyboard.down('w');await delay(330);await p.keyboard.up('w');assert.equal(after,await run(()=>dev.g.yaw));
 await p.mouse.down({button:'right'});await p.keyboard.down('q');await delay(370);assert(await run(()=>!dev.g.drone&&dev.g.lean<-.8));
 await p.keyboard.up('q');await p.mouse.up({button:'right'});await p.keyboard.press('KeyT');await delay(920);
 assert(await run(()=>!!dev.g.drone&&dev.g.body.root.visible));await snap('droneReal');
 await p.keyboard.press('KeyT');await p.keyboard.press('Escape');await click('saveLeave');await snap('continue');await click('continueRun');await game();
 assert.equal(await run(()=>dev.g.map),3);await p.keyboard.press('Escape');await click('abort');await click('home');
 for(const id of [4,5,6,7,8]){
  if(id===6){await click('allModes');await click('mode',6);await click('chapter',0)}
  else {await click('allModes');await click('mode',id)}
  await click('play');await game();
  const before=await run(()=>{
   const g=dev.g,d=g.director;
   if(d.team)d.points[1]=7;
   if(d.horde){dev.step(176);d.horde.upgrades=[2,1,1]}
   if(g.op&&g.mode===6)g.op.stage=1;
   if(g.op&&g.mode===7){g.op.armed=0;g.op.fuse=24}
   return [g.mode,g.map,d.points[1],d.horde?.upgrades,g.op?.stage,g.op?.armed,d.actors.length]
  });
  await p.keyboard.press('Escape');await click('saveLeave');await click('continueRun');await game();
  const after=await run(()=>{const g=dev.g,d=g.director;return [g.mode,g.map,d.points[1],d.horde?.upgrades,g.op?.stage,g.op?.armed,d.actors.length]});
  assert.deepEqual(after,before);console.log('restore',id,after);
  await p.keyboard.press('Escape');await click('abort');await click('home');
 }
 assert.deepEqual(errors,[]);console.log('Mouse filtering, lean, drone and new-mode snapshots passed')
}catch(e){await snap('control-failed');throw e}
finally{await b.close()}
