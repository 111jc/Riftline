import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--disable-background-timer-throttling']});
const page=await browser.newPage({viewport:{width:1600,height:900}});
await mkdir('tests/out',{recursive:true});
let errors=[];
page.on('console',m=>{if(m.type()==='error'||m.type()==='warning'){console.log(m.type(),m.text().slice(0,1800));if(m.type()==='error')errors.push(m.text())}});
page.on('pageerror',e=>{errors.push(e.message);console.log('FAIL',e.stack)});
const run=f=>page.evaluate(f);
const shot=async name=>page.screenshot({path:'tests/out/'+name+'.jpg',quality:92,timeout:9000});
const wait=t=>page.waitForTimeout(t);
const click=async(a,v)=>page.locator('[data-act="'+a+'"]'+(v===undefined?'':'[data-val="'+v+'"]')).first().click({timeout:5000});
const stats=async()=>console.log(await run(()=>{const {g,screen:r}=dev;return {gpu:r.gpu,paused:dev.paused,t:g?.time,health:g?.hp,alive:g?.director.alive,tri:r.tris,calls:r.calls,fps:r.fps,res:[r.width,r.height],textures:r.r?.info.memory.textures,lock:!!document.pointerLockElement}}));
const start=async()=>{
 await click('play');await page.waitForFunction(()=>window.dev?.g&&!dev.loading,null,{timeout:25000});await wait(700);await stats();
}
try{
 await page.goto(pathToFileURL(resolve('tests/debug.html')).href);await wait(460);await shot('menu');
 await click('armory');await wait(700);await shot('armory');await click('store');await wait(650);await shot('store');
 await click('openCase');await wait(400);await shot('item');
 assert.equal(await run(()=>dev.p.coins),480);await click('useReward');await click('home');
 await click('settings');await wait(300);await shot('options');await click('close');await click('help');await wait(300);await shot('controls');await click('close');
 await start();await shot('spawn');await wait(3100);await stats();await shot('spawn2');
 await page.keyboard.down('w');await page.keyboard.down('Shift');await wait(1700);await shot('sprint');await page.keyboard.up('Shift');await page.keyboard.up('w');await stats();
 await run(()=>{dev.g.pitch=-1.39});await wait(200);await shot('feet');
 await run(()=>{dev.g.pitch=0});await page.mouse.down({button:'right'});await wait(400);await shot('aim');await page.mouse.up({button:'right'});
 await page.keyboard.press('m');await wait(200);await shot('map');await page.keyboard.press('m');
 await page.keyboard.press('g');await wait(2250);await shot('boom');await stats();
 await page.keyboard.press('Escape');await wait(400);await shot('pause');await stats();
 await run(()=>{dev.menu()});await click('zones');await click('map',1);await click('mode',3);await start();await shot('port');await wait(3500);await stats();
 assert.deepEqual(errors,[]);console.log('Smoke OK');
}catch(e){await shot('failure').catch(()=>{});throw e}finally{await browser.close()}

