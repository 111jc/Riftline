// Controlled end-of-round checks for every V4 mission. Each test starts one
// contribution short with a time-limited local save. The weapon, opponent
// positions, health and ammo are fixtures, not results from human matches.
// Use --simulate for the same inputs under Node, or pass a non-debug HTML
// for offline rendered checks using only normal mouse/keyboard and menu UI.
import assert from 'node:assert/strict';
import {mkdir,stat,writeFile,readFile} from 'node:fs/promises';
import {resolve,basename} from 'node:path';
import {pathToFileURL} from 'node:url';
import {DirectionalLight} from 'three';
import {chromium} from 'playwright-core';
import {Mission} from '../src/game.js';
import {normalize,storeKey,profile} from '../src/data.js';
import {Controls} from '../src/input.js';
import {saveCheckpoint,readCheckpoint,recoverCheckpoint} from '../src/checkpoint.js';
import {operatorMissions} from '../src/v4/missions.js';
import {operatorSkills} from '../src/operator-skill-data.js';

const simulate=process.argv.includes('--simulate')||!process.argv.some(a=>a.endsWith('.html'));
const file=resolve(process.argv.find(a=>a.endsWith('.html'))||'断层行动.html');
const dir=resolve('tests/v4-output/missions/'+(simulate?'scripted-finals':'played-finals'));
const only=process.argv.find(a=>a.startsWith('--only='))?.slice(7).split(',');
const fixtures=process.argv.find(a=>a.startsWith('--fixtures='))?.slice(11);
const screen={lights:g=>{g.sun=new DirectionalLight()},configure(){},clear(){}};
const audio={play(){},motor(){},atmosphere(){}};
const checkpointKey='riftline.checkpoint.1';
const duration=6.5;
const report={test:simulate?'fixed-step Node game simulation':'offline production game, Edge, normal UI input',
  setup:'Per-operator saves with 1 unit outstanding, 6.5 seconds left, 1 or 2 staged live guards, no dev API',
  results:[],errors:[]};
await mkdir(dir,{recursive:true});
const wanted=operatorMissions.filter(row=>!only||only.includes(row.key));
assert.ok(wanted.length);
async function replaySeed(m){
 const raw=JSON.parse(await readFile(resolve(fixtures,m.key+'.json'),'utf8'));
 assert.equal(raw.actor,m.key);
 const profileText=raw.storage[storeKey],roundText=raw.storage[checkpointKey];
 const p=JSON.parse(profileText),d=JSON.parse(roundText);
 assert.deepEqual([p.actor,d.actor,p.duties[m.key],d.duty.key,d.duty.value],[m.id,m.id,m.goal-1,m.key,m.goal-1]);
 return {[storeKey]:profileText,[checkpointKey]:roundText};
}
function prepare(m){
 const actor=m.id,shield=[2,8,14].includes(actor);
 const p=normalize({mode:0,map:0,actor,level:shield?3:0,primary:43,secondary:5,
   quality:1,resolution:78,sound:0,music:0,hints:1,showFps:0,limit:1,autoScale:0,
   duties:{[m.key]:m.goal-1},runs:80+actor,coins:615,bindings:{KeyC:'KeyC'},
   room:{health:200,armor:120,bots:6,enemyHP:1.8,regen:false}});
 const seed={[storeKey]:JSON.stringify(p)};
 globalThis.localStorage={setItem:(k,v)=>{seed[k]=v},getItem:k=>seed[k]??null,removeItem:k=>{delete seed[k]}};
 const g=new Mission(screen,p,audio);
 try{
  g.time=g.duration-duration;g.pitch=actor===4?-.29:-.032;
  if(actor===1||actor===12)g.hp=125;
  if(actor===6)g.ammo.ammo-=9;
  const z=(actor===14?6:actor===9?-16:-6);
  g.director.units.forEach((e,i)=>{
   if(i>=(shield?2:1)){e.hp=0;return}
   e.pos.copy(g.pos);e.pos.z+=z;e.pos.x+=shield?(i?1.1:-1.1):0;e.yaw=actor===14?0:Math.PI;
   e.alarm=8;e.fire=1.6;e.nextGrenade=g.time+16;
  });
  assert.equal(g.duty.value,m.goal-1);
  assert.ok(saveCheckpoint(g,true));
  assert.ok(seed[checkpointKey]);
  return {seed,p};
 }finally{g.dispose()}
}
const controls=id=>id===0?['ShiftLeft','KeyW']:id===4?['KeyW']:id===10?['KeyC','KeyW']:id===9?['Mouse2']:[];
function check(m,s){
 assert.equal(s.actor,m.id);
 assert.equal(s.runs,81+m.id,'single result');
 assert.equal(s.ledger.length,1,'single ledger entry');
 assert.equal(s.ledger[0].delta,s.coins-615);
 assert.ok(s.ledger[0].title.includes(m.name),'mission reward appears in the same settlement');
 assert.equal(s.duties[m.key],m.goal,'real last contribution');
 for(const k of Object.keys(s.duties))if(k!==m.key)assert.equal(s.duties[k],0,'cross-role progress');
 assert.equal(s.coins,615+m.reward+12*s.kills,'no duplicate or lost reward');
 return {key:m.key,mission:m.name,skill:operatorSkills[m.id].name,input:[...controls(m.id),'KeyX',...(m.id===6?['KeyR']:[])],
   startingValue:m.goal-1,finished:s.duties[m.key],reward:m.reward,allCoins:s.ledger[0].delta,result:s.ledger[0].title};
}
function runSimulation(m,p){
 const g=new Mission(screen,p,audio);
 try{
  const d=readCheckpoint(p);assert.ok(recoverCheckpoint(g,d));
  const input=new Controls(p.bindings);
  for(const code of controls(m.id))input.press(code);
  input.press('KeyX');
  if(m.id===6)input.press('KeyR');
  for(let i=0;i<440&&!g.end;i++){
   if(i===100)input.reset();
   g.simulate(1/60,input);input.next();
  }
  assert.ok(g.end);
  assert.equal(g.end.duty.reward,m.reward,m.key+' progress '+g.duty.value+' / '+m.goal);
  return check(m,profile());
 }finally{g.dispose()}
}
async function runClient(browser,m,seed){
 const context=await browser.newContext({offline:true,viewport:{width:1152,height:648}});
 const page=await context.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,360))});
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network request '+new URL(r.url()).origin)});
 await page.addInitScript(values=>{
  window.__RIFTLINE_NO_CAPTURE__=true;
  if(location.protocol==='file:')for(const [k,v] of Object.entries(values))localStorage.setItem(k,v);
 },seed);
 const capture=part=>page.screenshot({path:dir+'/'+m.key+'-'+part+'.jpg',quality:92,animations:'disabled'});
 try{
  await page.goto(pathToFileURL(file).href,{timeout:120000});
  assert.equal(await page.evaluate(()=>navigator.onLine),false);
  assert.equal(await page.evaluate(()=>typeof window.dev),'undefined');
  await page.locator('button[data-act=continueRun]').click();
  await page.waitForFunction(()=>!document.querySelector('#hud')?.hidden&&document.querySelector('#screen')?.hidden,null,{timeout:120000});
  for(const code of controls(m.id)){
   if(code==='Mouse2')await page.mouse.down({button:'right'});
   else await page.keyboard.down(code);
  }
  await page.keyboard.press('KeyX');
  if(m.id===6)await page.keyboard.press('KeyR');
  await page.waitForTimeout(1550);
  for(const code of controls(m.id)){
   if(code==='Mouse2')await page.mouse.up({button:'right'});
   else await page.keyboard.up(code);
  }
  await page.waitForTimeout(550);
  await capture('active');
  await page.locator('.dutyResult').waitFor({state:'visible',timeout:95000});
  await capture('settled');
  const text=await page.locator('.dutyResult').innerText();
  assert.ok(text.includes(m.name)&&text.includes('首次完成'),m.key+' '+text);
  const s=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),storeKey);
  assert.deepEqual(errors,[]);
  return check(m,s);
 }catch(e){
  await capture('error').catch(()=>{});
  throw Error(e.message+' '+errors.join(' | '));
 }finally{await context.close()}
}
let browser;
if(!simulate){
 const meta=await stat(file);
 await mkdir(dir+'/fixtures',{recursive:true});
 browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--disable-background-networking']});
 Object.assign(report,{browser:browser.version(),file:basename(file),size:meta.size,fileTimeUTC:meta.mtime.toISOString()});
}
try{
 for(const m of wanted){
  try{
   const {seed,p}=fixtures&&!simulate?{seed:await replaySeed(m)}:prepare(m);
   if(!simulate)await writeFile(dir+'/fixtures/'+m.key+'.json',JSON.stringify({actor:m.key,storage:seed},null,2));
   const result=simulate?runSimulation(m,p):await runClient(browser,m,seed);
   report.results.push(result);
   console.log(m.key,result.mission,result.reward,result.result);
  }catch(err){
   const row={key:m.key,error:err.message};report.errors.push(row);
   console.error(row);
  }finally{
   delete globalThis.localStorage;
   await writeFile(dir+'/audit'+(only?'-'+wanted.map(x=>x.key).join('-'):'')+'.json',JSON.stringify(report,null,2));
  }
 }
}finally{await browser?.close()}
assert.deepEqual(report.errors,[]);
assert.equal(report.results.length,wanted.length);
console.log(report.results.length+' / '+wanted.length+' actual final contributions and one-time settlements passed');
