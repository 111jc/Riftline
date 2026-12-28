import {chromium} from 'playwright-core';
import {resolve} from 'node:path';import {mkdir} from 'node:fs/promises';import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {familyOf,displayOrder} from '../src/arsenal.js';import {weapons} from '../src/data.js';
const browser=await chromium.launch({channel:'msedge',headless:true});
const p=await browser.newPage({viewport:{width:1600,height:900}});await mkdir('tests/arms',{recursive:true});
const errs=[];p.on('pageerror',e=>{console.log(e.stack);errs.push(e.message)});
p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,800));errs.push(m.text())}});
const run=fn=>p.evaluate(fn);
const wait=n=>p.waitForTimeout(n);
const shot=async n=>{await wait(72);await p.screenshot({path:'tests/arms/'+n+'.jpg',quality:93,timeout:30000})};
const locator=(act,val)=>p.locator('[data-act="'+act+'"]'+(val===undefined?'':'[data-val="'+val+'"]')).first();
const click=(act,val)=>locator(act,val).click({timeout:15000});
try{
 await p.goto(pathToFileURL(resolve('tests/debug.html')).href,{timeout:90000});
 await click('armory');
 for(const k of displayOrder){
  await click('family',k);const list=weapons.filter(w=>familyOf(w)===k);
  assert.equal(await p.locator('[data-act=weapon]').count(),list.length);
  await shot('family'+k)
 }
 await click('family',6);await click('weapon',22);await click('primary');
 await click('family',5);await click('weapon',7);await click('secondary');await shot('revolver');
 assert.deepEqual(await run(()=>[dev.p.primary,dev.p.secondary]),[22,7]);
 await click('settings');await click('hints',0);await click('showFps',0);await click('close');
 await click('family',6);await click('weapon',21);await click('trial');await p.waitForFunction(()=>dev.g&&!dev.loading,null,{timeout:75000});
 assert.deepEqual(await run(()=>[dev.g.mode,dev.g.index,dev.p.primary,dev.p.secondary,dev.p.mode]),[3,21,22,7,0]);
 await p.keyboard.press('F2');await locator('trainGun',20).waitFor();
 assert.equal(await p.locator('[data-act=trainGun]').count(),weapons.length);await wait(300);await shot('locker');
 await click('trainGun',20);await wait(400);
 assert.equal(await run(()=>dev.g.index),20);
 await run(()=>{dev.frozen=true;dev.p.sound=0;window.g=dev.g;window.inp=dev.inp;window.step=dev.step;});
 for(const [i,w] of weapons.entries()){
  const stats=await p.evaluate(i=>{
   inp.reset();g.pitch=-.046;g.yaw=-.029;g.select(g.loadout.indexOf(i));step(32);
   return {id:g.index,name:g.gun.name,mag:g.ammo.ammo,finite:g.arms.muzzle.toArray().every(Number.isFinite)}
  },i);
  assert.equal(stats.id,i);assert.equal(stats.mag,w.mag);assert.equal(stats.name,w.name);assert(stats.finite);
  await shot('hip-'+i);
  await run(()=>{inp.aim=true;step(34)});
  if(w.base===2){
   const result=await run(()=>{const f=g.camera.fov;inp.down.add('ShiftLeft');inp.once.add('KeyY');step(17);const out=[g.camera.fov>f,g.steady];inp.down.clear();inp.once.add('KeyY');step(19);return out});
   assert.deepEqual(result,[true,true])
  }
  if([7,14,17,20,22,23,26,27,28].includes(i))await shot('optic-'+i);
  const shotInfo=await run(()=>{
   const before=g.stats.shots;inp.trigger=true;step(16);
   return {ammo:g.ammo.ammo,shots:g.stats.shots-before,ads:g.ads,hits:g.stats.hits}
  });
  assert.equal(shotInfo.ammo,w.mag-(w.burst||1));assert.equal(shotInfo.shots,(w.burst||1)*(w.pellets||1));
  if(w.bolt){assert(shotInfo.ads<.2);await shot('bolt-'+i)}
  await run(()=>{inp.aim=false;step(94);inp.once.add('KeyR');step(Math.round(g.gun.reload*30))});
  if([7,14,17,20,27,28].includes(i))await shot('reload-'+i);
  const after=await run(()=>{step(Math.round(g.gun.reload*30)+5);return g.ammo.ammo});
  assert.equal(after,w.mag);assert.equal(errs.length,0);console.log(i,w.name,shotInfo.shots)
 }
 await run(()=>{dev.frozen=false});await p.keyboard.press('F2');await wait(310);await p.keyboard.press('F2');await wait(330);assert.equal(await run(()=>dev.paused),false);
 assert.deepEqual(errs,[]);console.log('Live range: all 164 guns and catalog controls verified')
}catch(e){await shot('failure').catch(()=>{});throw e}finally{await browser.close()}
