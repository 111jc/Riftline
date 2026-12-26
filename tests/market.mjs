import {chromium} from 'playwright-core';
import {resolve} from 'node:path';import {mkdir} from 'node:fs/promises';import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const browser=await chromium.launch({channel:'msedge',headless:true});const p=await browser.newPage({viewport:{width:1600,height:900}});await mkdir('tests/shop',{recursive:true});
const errors=[];p.on('pageerror',e=>{console.log(e.stack);errors.push(e.message)});p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,480));errors.push(m.text())}});
const wait=n=>p.waitForTimeout(n),shot=async name=>{await wait(400);await p.screenshot({path:'tests/shop/'+name+'.jpg',quality:94})};
const btn=(act,val)=>p.locator('[data-act="'+act+'"]'+(val===undefined?'':'[data-val="'+val+'"]')).first();
const click=(act,val)=>btn(act,val).click({timeout:8000});
const get=()=>p.evaluate(()=>dev.p);
try{
 await p.goto(pathToFileURL(resolve('tests/debug.html')).href);await shot('lobby');
 await click('qualityMenu');await click('quality',5);await shot('prefs');await click('close');
 await click('store');await shot('crates');await click('wallet');await shot('topup');await click('topup',648);await click('confirm');
 assert.equal((await get()).coins,65400);
 await click('category',1);await shot('gear');
 for(const i of [0,5,7]){await click('focus',i);await click('buygear');await click('checkoutgear')}
 await shot('inventory');assert.deepEqual((await get()).load,[0,5,7]);
 await click('category',2);await shot('cards');
 for(const i of [0,1,2]){await click('buycards',i);await click('checkoutcards',i);await click('daily',i)}
 const snap=await get();await click('daily',0);assert.equal(snap.coins,(await get()).coins);
 await click('season');await shot('pass');await click('buypasses',1);await click('checkoutpasses',1);await click('claimPass');
 await shot('claimed');assert.equal((await get()).redeemed.length,12);await click('category',4);await shot('log');
 await click('category',0);await click('crate',1);await click('openCase');await btn('useReward').waitFor();await shot('gearwin');await click('useReward');
 await click('category',4);const fileFuture=p.waitForEvent('download');await click('exportSave');
  const file=await fileFuture;const temp=await file.path();const restored=await get();
  await click('wallet');await click('topup',6);await click('confirm');
  assert.equal((await get()).coins,restored.coins+600);
  const choose=p.waitForEvent('filechooser');await click('importSave');await (await choose).setFiles({name:'save.json',mimeType:'application/json',buffer:await readFile(temp)});
  await click('restore');assert.deepEqual(await get(),restored);
 const after=await get();assert.equal(after.gear.length,4);
 await p.reload();assert.deepEqual(after,await get());await click('play');await p.waitForFunction(()=>dev.g&&!dev.loading,null,{timeout:48000});
 const actual=await p.evaluate(()=>[dev.g.maxArmor,dev.g.maxGrenades,dev.g.has(7)]);
 assert.deepEqual(actual,[115,5,true]);await p.keyboard.press('Digit6');await wait(420);assert.equal(await p.evaluate(()=>dev.g.drone.bomb),2);
 assert.deepEqual(errors,[]);console.log('Store, all memberships, pass, persistence, rewards and three equipped items passed.')
}catch(e){await shot('failure').catch(()=>{});throw e}finally{await browser.close()}
