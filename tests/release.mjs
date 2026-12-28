import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const browser=await chromium.launch({channel:'msedge',headless:true});
const p=await browser.newPage({viewport:{width:1600,height:900}});
const errors=[],requests=[];
p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,500));errors.push(m.text())}});
p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(new URL(r.url()).hostname)});
const click=(a,v)=>p.locator('[data-act="'+a+'"]'+(v===undefined?'':'[data-val="'+v+'"]')).first().click({timeout:6500});
const wait=n=>p.waitForTimeout(n);
const shot=async n=>p.screenshot({path:'tests/release/'+n+'.jpg',quality:94});
const start=async()=>{await click('play');await p.locator('#hud').waitFor({state:'visible',timeout:30000});await wait(800)};
await mkdir('tests/release',{recursive:true});
try{
 await p.goto(pathToFileURL(resolve('断层行动.html')).href);
 await wait(450);assert.equal(await p.evaluate(()=>!!window.dev),false);
 await shot('lobby');await click('armory');await click('kit',1);await wait(480);await shot('armory');
 await click('kit',0);await click('store');await wait(460);await shot('supply');
 await click('openCase');await wait(360);await shot('opening');await p.locator('[data-act=useReward]').waitFor({state:'visible',timeout:4500});await wait(900);await shot('reward');
 await click('store');await click('wallet');await click('topup',30);await wait(330);await shot('topup');await click('confirm');
 assert((await p.locator('.wallet').innerText()).includes('3,480'));
 await click('home');await click('help');await wait(270);await shot('guide');await click('close');
 await click('settings');await click('hints',0);await click('showFps',0);await click('close');
 await p.reload();await wait(350);assert((await p.locator('.wallet').innerText()).includes('3,480'));
 await start();assert(await p.evaluate(()=>!document.pointerLockElement));await shot('quarry');console.log('Insertion, pointer remains free');
 await p.mouse.move(15,5);await p.mouse.down();await wait(560);await p.mouse.up();await wait(270);await shot('fire');
 await p.keyboard.press('Escape');await wait(320);await shot('pause');await click('resume');await wait(600);
 await p.keyboard.press('Escape');await click('abort');await click('home');
 await click('mode',3);await click('zones');await click('map',1);await start();await shot('harbor');await p.keyboard.press('KeyT');await wait(920);await shot('drone');
 await p.keyboard.press('Escape');await click('abort');await wait(360);await shot('training');await click('home');
 await p.setViewportSize({width:1280,height:720});await wait(290);await shot('lobby720');
 await p.setViewportSize({width:1920,height:1080});await click('armory');await wait(290);await shot('armoryHD');
 console.log('WebGL',await p.evaluate(()=>document.getElementById('world').getContext('webgl2').getContextAttributes()));
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);console.log('Release tests pass. No remote requests.');
}catch(e){await shot('failed');throw e}
finally{await browser.close()}
