// Exercise an actual offline production file using ordinary UI and input.
// The profile and end-of-round clock below are test fixtures. After launch
// only player controls drive the game. No dev handle or real browser profile.
import assert from 'node:assert/strict';
import {readFile,stat,mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve,basename} from 'node:path';
import {DirectionalLight} from 'three';
import {chromium} from 'playwright-core';
import {Mission} from '../src/game.js';
import {normalize,storeKey} from '../src/data.js';
import {saveCheckpoint} from '../src/checkpoint.js';
const file=resolve(process.argv[2]||'断层行动.html');
const out=resolve('tests/v4-output/missions/live');
const key='riftline.checkpoint.1';
await mkdir(out,{recursive:true});
const screen={lights:g=>{g.sun=new DirectionalLight()},configure(){},clear(){}};
const audio={play(){},motor(){},atmosphere(){}};
const p=normalize({mode:0,map:0,level:0,actor:0,suit:4,head:2,vest:3,chapter:2,unlocked:3,
 primary:43,secondary:5,music:0,sound:0,quality:1,limit:1,autoScale:0,resolution:80,
 room:{health:200,armor:120,bots:6},duties:{M01:58.5},runs:12,coins:615,gear:[1,2],load:[2]});
const seed={[storeKey]:JSON.stringify(p)};
globalThis.localStorage={setItem:(k,v)=>{seed[k]=v}};
const g=new Mission(screen,p,audio);
try{
 g.time=g.duration-10;
 for(const e of g.director.units)e.fire=90;
 assert.ok(saveCheckpoint(g,true));assert.ok(seed[key]);
}finally{g.dispose();delete globalThis.localStorage}
await writeFile(out+'/cross-role-fixture.json',JSON.stringify({actor:'M01',storage:seed},null,2));
const errors=[],meta=await stat(file);
const report={file:basename(file),size:meta.size,fileTimeUTC:meta.mtime.toISOString(),
 kind:'Offline production UI test with a prepared local profile and 10 seconds on the round clock',
 seed:{runs:p.runs,coins:p.coins,actor:p.actor,progress:p.duties.M01},errors,steps:[]};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-background-networking','--mute-audio','--autoplay-policy=no-user-gesture-required']});
let page;
try{
 report.browser=browser.version();
 const context=await browser.newContext({offline:true,acceptDownloads:true,viewport:{width:1280,height:720}});
 page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))});
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('External request to '+new URL(r.url()).origin)});
 await page.addInitScript(entries=>{
  window.__RIFTLINE_NO_CAPTURE__=true;
  if(location.protocol==='file:'&&localStorage.getItem('mission.test')===null){
   for(const [k,v] of Object.entries(entries))localStorage.setItem(k,v);
   localStorage.setItem('mission.test','1');
  }
 },seed);
 const state=async()=>page.evaluate(([store,key])=>({
  saved:JSON.parse(localStorage.getItem(store)),round:JSON.parse(localStorage.getItem(key))
 }),[storeKey,key]);
 const record=async label=>{
  const {saved:s,round:d}=await state();
  const row={label,actor:s.actor,progress:s.duties.M01,runs:s.runs,coins:s.coins,
   matchActor:d?.actor,unbanked:d?.duty?.value,skill:d?.skill?.id,time:d?.scalar.time};
  report.steps.push(row);console.log(JSON.stringify(row));return {s,d};
 };
 const capture=async label=>page.screenshot({path:out+'/'+label+'.jpg',quality:94,animations:'disabled'});
 const button=(a,n)=>page.locator('button[data-act="'+a+'"]'+(n===undefined?'':'[data-val="'+n+'"]')).first();
 const click=async(a,n)=>button(a,n).click({timeout:20000});
 const ready=async()=>{
  await page.waitForFunction(()=>!document.querySelector('#hud').hidden&&document.querySelector('#screen').hidden,null,{timeout:150000});
  assert.equal(await page.evaluate(()=>typeof window.dev),'undefined');
  assert.ok(await page.evaluate(()=>!document.getElementById('world').getContext('webgl2').isContextLost()));
 };
 const pause=async()=>{
  await page.keyboard.press('Escape');
  await button('saveLeave').waitFor({state:'visible',timeout:15000});
 };
 const changeActor=async id=>{
  await page.locator('nav button[data-act=dress]').click();
  await click('dressActor',id);
  await page.locator('.outfit [data-act=home]').click();
 };
 const resume=async()=>{await click('continueRun');await ready()};
 await page.goto(pathToFileURL(file).href,{timeout:150000});
 await button('continueRun').waitFor({state:'visible'});
 assert.equal(await page.evaluate(()=>navigator.onLine),false);
 await record('seed');
 await changeActor(14);
 assert.equal((await record('select another outfit in lobby')).s.actor,14);
 await resume();
 const active=await record('restored M01');
 assert.equal(active.d.actor,0);assert.equal(active.d.skill.id,0);
 await page.keyboard.down('ShiftLeft');await page.keyboard.down('KeyW');
 await page.keyboard.press('KeyX');await page.waitForTimeout(1240);
 await page.keyboard.up('KeyW');await page.keyboard.up('ShiftLeft');
 await capture('01-sprint');
 await page.keyboard.down('Tab');await page.waitForTimeout(420);await capture('02-live-duty');
 await page.keyboard.up('Tab');await pause();
 let progress=await record('pause before settlement');
 if(progress.d.duty.value<60){
  await click('resume');await page.keyboard.down('ShiftLeft');await page.keyboard.down('KeyW');
  await page.waitForTimeout(1650);await page.keyboard.up('KeyW');await page.keyboard.up('ShiftLeft');
  await pause();progress=await record('continue sprint on a slow GPU');
 }
 assert.equal(progress.d.duty.value,60);assert.equal(progress.s.duties.M01,58.5);
 assert.equal(progress.s.coins,615);assert.ok(progress.d.skill.cd>0);
 await click('saveLeave');await changeActor(13);
 await record('second operator change');
 await resume();
 const resumed=await record('resumed with pending reward');
 assert.equal(resumed.d.duty.value,60);assert.equal(resumed.d.actor,0);assert.equal(resumed.d.skill.id,0);
 await page.locator('.result .dutyResult').waitFor({state:'visible',timeout:135000});
 assert.match(await page.locator('.dutyResult').innerText(),/抢占先机.*首次完成.*60 行动币/);
 await capture('03-settled');
 const finish=await record('natural timer settlement');
 assert.equal(finish.d,null);assert.equal(finish.s.duties.M01,60);assert.equal(finish.s.duties.OP11,0);
 assert.equal(finish.s.runs,13);assert.equal(finish.s.coins,675);assert.equal(finish.s.ledger.length,1);
 assert.equal(finish.s.ledger[0].delta,60);assert.match(finish.s.ledger[0].title,/抢占先机/);
 assert.deepEqual([finish.s.chapter,finish.s.unlocked,finish.s.gear],[2,3,[1,2]]);
 await page.locator('.result [data-act=home]').click();
 await page.locator('nav [data-act=dress]').click();await page.waitForTimeout(900);
 assert.match(await page.locator('.dutyCard').innerText(),/奖励已领取/);
 await capture('04-award-status');
 await page.locator('nav [data-act=store]').click();await click('category',4);
 await capture('05-ledger');
 const [dl]=await Promise.all([page.waitForEvent('download'),click('exportSave')]);
 const payload=await readFile(await dl.path());
 assert.deepEqual(JSON.parse(payload.toString('utf8')).profile,finish.s);
 const [picker]=await Promise.all([page.waitForEvent('filechooser'),click('importSave')]);
 await picker.setFiles({name:'isolated-test-save.json',mimeType:'application/json',buffer:payload});
 await click('restore');
 const restored=await record('export/import');
 assert.equal(restored.s.duties.M01,60);assert.equal(restored.s.coins,675);assert.equal(restored.s.runs,13);
 await page.locator('nav [data-act=home]').click();
 await changeActor(7);
 await click('mode',3);await click('play');await ready();
 await page.keyboard.press('F2');await button('follow').waitFor({state:'visible'});
 assert.equal(await page.locator('[data-act=trainGun]').count(),164);
 await capture('06-training-range');await click('follow');await page.waitForTimeout(740);
 await page.keyboard.press('KeyX');await page.waitForTimeout(910);await capture('07-follow');
 await page.keyboard.press('F2');assert.match(await button('follow').innerText(),/切回第一人称/);
 await click('follow');await page.waitForTimeout(230);
 await page.keyboard.press('F2');await click('trainGun',111);await page.waitForTimeout(750);
 await capture('08-first-person');
 await pause();
 const practice=await record('training, no mission state');
 assert.equal(practice.d.actor,7);assert.equal(practice.d.duty,null);assert.equal(practice.d.active,111);
 await click('abort');await page.locator('.result').waitFor({state:'visible'});
 assert.equal(await page.locator('.dutyResult').count(),0);
 const end=await record('training finish');
 assert.equal(end.s.runs,13);assert.equal(end.s.coins,675);assert.equal(end.s.ledger.length,1);
 assert.equal(end.s.duties.OP01,0);assert.equal(end.s.duties.M01,60);
 assert.deepEqual(errors,[]);
 report.passed=true;
} catch(err){
 report.passed=false;report.failure=String(err.stack);
 if(page)await page.screenshot({path:out+'/failure.jpg',quality:91}).catch(()=>{});
 throw err;
} finally{
 await writeFile(out+'/audit.json',JSON.stringify(report,null,2));await browser.close();
}
console.log('Production offline mission, duty, HUD, actor, restore, ledger, export/import and training flow passed.');
