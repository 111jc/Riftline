// Exercise the shipping file:// client using only its UI and saved state.
import {chromium} from 'playwright-core';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {V4_LIST} from '../src/v4/catalog.js';

const html=resolve(process.argv[2]||'断层行动.html');
const dir=process.env.V4_LIVE||'tests/v4-output/lead/release';
await mkdir(dir,{recursive:true});
const record={html,sha256:createHash('sha256').update(await readFile(html)).digest('hex'),
 screens:[],errors:[],network:[],checkpoints:[]};
const browser=await chromium.launch({channel:'msedge',headless:true,args:[
 '--disable-background-networking','--disable-renderer-backgrounding','--disable-background-timer-throttling',
 '--autoplay-policy=no-user-gesture-required','--enable-gpu','--mute-audio']});
const page=await browser.newPage({viewport:{width:1440,height:810},offline:true});
page.setDefaultTimeout(30000);
page.on('request',r=>{if(/^https?:/.test(r.url()))record.network.push(r.url())});
page.on('pageerror',e=>{console.error(e.message.slice(0,240));record.errors.push(e.stack?.slice(0,1500))});
page.on('console',m=>{if(m.type()==='error')record.errors.push(m.text().slice(0,600))});
const key=page.keyboard;
const press=async (code,ms=85)=>{await key.down(code);await page.waitForTimeout(ms);await key.up(code)};
const click=async (action,value)=>{
 const locator=page.locator('[data-act="'+action+'"]'+(value===undefined?'':'[data-val="'+value+'"]')).last();
 await locator.click();
};
const picture=async name=>{
 await page.waitForTimeout(150);
 await page.screenshot({path:join(dir,name+'.jpg'),quality:95});
 record.screens.push(name);
};
const enter=async act=>{
 const start=performance.now();
 await click(act);
 await page.waitForFunction(()=>document.querySelector('#screen').hidden&&!document.querySelector('#world').hidden,
  null,{timeout:135000});
 await page.waitForTimeout(310);
 (record.entryMs??=[]).push(Math.round(performance.now()-start));
};
const save=async name=>{
 await press('Escape');
 await page.waitForSelector('[data-act="saveLeave"]',{state:'visible'});
 const s=await page.evaluate(()=>JSON.parse(localStorage.getItem('riftline.checkpoint.1')));
 assert(s?.scalar?.time>0);
 record.checkpoints.push({name,actor:s.actor,mode:s.mode,map:s.map,weapon:s.active,pose:s.pose,
  ...s.stats,time:s.scalar.time,skill:s.skill?.id,stance:s.stance,duty:s.duty});
 await click('saveLeave');
 return s;
};
try{
 await page.addInitScript(()=>{
  window.__RIFTLINE_NO_CAPTURE__=true;
  if(location.protocol==='file:'&&!localStorage.getItem('riftline.local.v1'))
   localStorage.setItem('riftline.local.v1',JSON.stringify({music:0,sound:0,primary:43,map:4,quality:2,autoScale:0,level:1}));
 });
 await page.goto(pathToFileURL(html).href,{timeout:120000});
 assert.deepEqual(await page.evaluate(()=>[!!window.dev,navigator.onLine,location.protocol]),[false,false,'file:']);
 record.browser=browser.version();
 await picture('01-大厅');
 await click('dress');
 assert.equal(await page.locator('[data-act="dressActor"]').count(),15);
 for(const i of [2,14,1]){
  await click('dressActor',i);
  await page.waitForSelector('#viewer[aria-busy="false"]',{state:'attached'});
  await page.waitForTimeout(260);
  await picture('02-'+V4_LIST[i].id);
 }
 await press('Escape');await click('mode',3);
 await enter('play');
 await picture('03-训练');
 await press('F2');
 assert.equal(await page.locator('[data-act="trainGun"]').count(),164);
 await click('follow');
 await picture('04-跟拍');
 await key.down('w');await page.waitForTimeout(260);
 await press('Space');await picture('05-跳跃');await key.up('w');
 await page.waitForTimeout(960);
 await press('4');await page.waitForTimeout(470);await picture('06-投掷');
 await page.waitForTimeout(1500);
 await press('F2');
 await page.fill('#rangeSearch','M134');
 await click('trainGun',111);
 await page.waitForTimeout(420);await picture('07-转管');
 await press('z');await page.waitForTimeout(590);await picture('08-卧倒');
 await press('z');await page.waitForTimeout(620);
 await press('Backquote');await picture('09-第一人称');
 await page.mouse.move(681,390);
 await page.mouse.down();await page.waitForTimeout(970);await page.mouse.up();
 await press('r');await page.waitForTimeout(460);await picture('10-换弹');
 await press('x');await picture('11-技能');
 await press('t');await page.waitForTimeout(510);await picture('12-无人机');await press('t');
 const before=await save('训练退出');
 assert.equal(before.active,111);assert.equal(before.actor,1);assert(before.stats.shots>0);
 await enter('continueRun');await picture('13-训练恢复');
 const after=await save('训练恢复');
 assert.equal(after.actor,before.actor);assert.equal(after.active,before.active);
 assert(after.scalar.time>=before.scalar.time);
 await click('mode',4);await enter('play');
 await key.down('Shift');await key.down('w');await page.waitForTimeout(1200);
 await key.up('w');await key.up('Shift');await press('2');await page.waitForTimeout(450);
 await page.mouse.down();await page.waitForTimeout(300);await page.mouse.up();
 await picture('14-团队竞技');await press('x');await press('Tab',340);
 const duel=await save('团队竞技');
 assert.equal(duel.mode,4);assert.equal(duel.active,5);assert(duel.stats.shots>0);
 assert.equal(duel.actor,1);
 assert.equal(await page.evaluate(()=>navigator.onLine),false);
 assert.deepEqual(record.errors,[]);
 assert.deepEqual(record.network,[]);
 record.ok=true;
 console.log('Offline playable verified',record.screens.length,'screens, levels',record.entryMs);
}catch(error){
 console.error('Offline client failure',error.message.slice(0,540));
 await picture('failure').catch(()=>{});
 record.failure=error.stack;process.exitCode=1;
}finally{
 await browser.close();
 await writeFile(join(dir,'release.json'),JSON.stringify(record,null,2));
}
