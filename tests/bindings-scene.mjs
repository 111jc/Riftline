import assert from 'node:assert/strict';
import {background} from './background.mjs';
import {mkdir} from 'node:fs/promises';
await mkdir('tests/v3',{recursive:true});
await background(async({page,run,action,snap})=>{
 const key=(code,ctrlKey=false)=>run(([code,ctrlKey])=>{
  for(const type of ['keydown','keyup'])document.dispatchEvent(new KeyboardEvent(type,{code,ctrlKey,cancelable:true,bubbles:true}))
 },[code,ctrlKey]);
 const bind=(logical,physical)=>run(([l,p])=>{
  const btn=document.querySelector('[data-act=bind][data-code="'+l+'"]');
  if(!btn)throw Error(l);btn.click();
  for(const type of ['keydown','keyup'])document.dispatchEvent(new KeyboardEvent(type,{code:p,cancelable:true,bubbles:true}))
 },[logical,physical]);
 await action('settings');await action('keys');await snap('control32');
 assert.equal(await page.locator('[data-act=bind]').count(),36);
 const original=await run(()=>dev.p.bindings);
 assert.equal(original.KeyC,'ControlLeft');
 await bind('KeyC','KeyC');await bind('KeyR','KeyT');await bind('KeyF','KeyP');
 const load=await run(()=>dev.p.bindings);
 assert.equal(load.KeyC,'KeyC');assert.equal(load.KeyR,'KeyT');assert.equal(load.KeyT,'KeyR');assert.equal(load.KeyF,'KeyP');
 assert.equal(new Set(Object.values(load)).size,36);
 await snap('custom32');await page.reload();
 assert.deepEqual(await run(()=>dev.p.bindings),load);
 await action('mode',3);await action('play');await page.waitForFunction(()=>dev.g&&!dev.loading,null,{timeout:105000});
 await run(()=>{
  dev.frozen=true;
  window.g=dev.g;window.i=dev.inp;window.press=(code,down=true,ctrlKey=false)=>{
   const e=new KeyboardEvent(down?'keydown':'keyup',{code,cancelable:true,bubbles:true,ctrlKey});
   document.dispatchEvent(e);return e.defaultPrevented;
  };
  press('KeyC');dev.step(17)
 });
 assert.ok(await run(()=>g.crouch>.83&&i.key('KeyC')));
 await run(()=>{press('KeyC',false);dev.step(19);g.ammo.ammo=15;press('KeyT');press('KeyT',false);dev.step(9)});
 assert.ok(await run(()=>g.reload>0&&!g.drone));
 await key('Escape');await action('settings');await action('keys');await action('resetKeys');await action('keysDone');await action('close');await action('resume');
 assert.deepEqual(await run(()=>dev.p.bindings),original);
 const results=await run(()=>{
  i.reset();dev.step(126);
  const keys=[press('ControlLeft',true,true),press('KeyW',true,true)];
  const start=g.pos.clone();dev.step(20);
  const values=[i.key('KeyW'),i.key('KeyC'),g.crouch,g.pos.distanceTo(start)];
  press('KeyW',false,true);press('ControlLeft',false);dev.step(30);
  press('ShiftLeft');press('KeyW');dev.step(15);press('ControlLeft',true,true);dev.step(5);
  const slide=g.slide;
  press('KeyW',false,true);press('ShiftLeft',false,true);press('ControlLeft',false);dev.step(2);
  return {keys,values,slide,keysLeft:i.down.size};
 });
 console.log(results);
 assert.deepEqual(results.keys,[true,true]);assert.ok(results.values[0]&&results.values[1]&&results.values[2]>.85&&results.values[3]>.36);
 assert.ok(results.slide>0);assert.equal(results.keysLeft,0);
 await key('Escape');await action('settings');await action('keys');await action('safeCrouch');
 assert.equal(await run(()=>dev.p.bindings.KeyC),'KeyC');
 await action('resetKeys');await action('keysDone');await action('close');await action('resume');
 await run(()=>{dev.step(72);press('KeyC');dev.step(22);press('KeyC',false)});assert(await run(()=>g.crouch<.16&&!g.slide&&!i.key('KeyC')));
 console.log('Verified real settings, 36 actions, swap, save/load, physical Ctrl+W, slide, crouch and legacy C fallback');
},{width:1600,height:900})
