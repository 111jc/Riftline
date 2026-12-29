// Recover a fully depleted medic next to a real supply crate. Generate the
// empty stock through successful casts, not by calling the inventory setter.
// Browser mode uses the actual offline client with F, X and the pause menu.
import assert from 'node:assert/strict';
import {mkdir,writeFile,stat} from 'node:fs/promises';
import {resolve,basename} from 'node:path';
import {pathToFileURL} from 'node:url';
import {DirectionalLight} from 'three';
import {chromium} from 'playwright-core';
import {Mission} from '../src/game.js';
import {Controls} from '../src/input.js';
import {normalize,storeKey} from '../src/data.js';
import {saveCheckpoint,readCheckpoint,recoverCheckpoint} from '../src/checkpoint.js';
import {missionFor} from '../src/v4/missions.js';
const file=process.argv.find(a=>a.endsWith('.html'));
const out='tests/v4-output/missions/'+(file?'medical-live':'medical-logic');
await mkdir(out,{recursive:true});
const roundKey='riftline.checkpoint.1',rows=[];
const report={setup:'Start after normal depletion near a real crate, controlled position, no enemies, no autoheal. Task already paid.',rows};
const screen={lights:g=>{g.sun=new DirectionalLight()},configure(){},clear(){}},audio={play(){},motor(){},atmosphere(){}};
function place(g){
 const {field,skill}=g;
 for(const [index,box] of g.supplies.entries())for(let i=0;i<12;i++){
  const a=i*Math.PI/6;
  g.pos.copy(box.pos);g.pos.x+=1.79*Math.cos(a);g.pos.z+=1.79*Math.sin(a);
  g.pos.y=field.floor(g.pos.x,g.pos.z,box.pos.y+.3,.309);
  g.yaw=Math.atan2(-Math.cos(a),-Math.sin(a));g.eyePos.copy(g.pos);g.eyePos.y+=g.eye;
  const before=g.pos.clone();field.move(g.pos,0,0,.309,1.82,.43);
  if(g.pos.distanceTo(before)>.02)continue;
  g.interaction();
  if(g.action?.target===box&&skill.placement(false))return index;
 }
 throw Error('No accessible medical test crate');
}
function fixture(actor){
 const task=missionFor(actor),p=normalize({actor,mode:0,quality:1,resolution:78,autoScale:0,sound:0,music:0,
  map:0,room:{bots:6,regen:false},duties:{[task.key]:task.goal},coins:675,runs:13});
 const seed={[storeKey]:JSON.stringify(p)};
 globalThis.localStorage={getItem:k=>seed[k]??null,setItem:(k,v)=>{seed[k]=v},removeItem:k=>{delete seed[k]}};
 const g=new Mission(screen,p,audio);
 try{
  const s=g.skill;assert.equal(s.uses,actor===1?3:4);
  for(let i=0;i<s.maxUses;i++){
   g.hp=20;
   assert.equal(s.start(),true);
   s.update(s.cooldown+.01);g.time+=s.cooldown+.01;
   assert.equal(s.uses,s.maxUses-1-i);
  }
  g.hp=35;g.lastHurt=g.time;
  assert.ok(s.depleted);assert.equal(s.start(),false);
  for(const e of g.director.units)e.hp=0;
  const crate=place(g);
  assert.ok(saveCheckpoint(g,true));
  assert.equal(readCheckpoint(p).skill.uses,0);
  return {seed,crate,p,task,maxUses:s.maxUses};
 }finally{g.dispose()}
}
function verify(step,d,crate,uses,loot){
 assert.equal(d.skill.uses,uses,step+' stock');
 assert.equal(d.stats.loot,loot,step+' crate count');
 assert.equal(d.boxes[crate],loot>0,step+' crate flag');
 return {step,uses,loot,hp:d.scalar.hp,ttl:d.skill.ttl,cooldown:d.skill.cd};
}
function simulate({p,crate,maxUses,task}){
 const log={key:task.key,maxUses,crate,steps:[]};
 const input=new Controls();
 const tap=(g,key)=>{input.press(key);g.simulate(.02,input);input.next();input.release(key)};
 const record=(g,step,uses,loot)=>{
  assert.ok(saveCheckpoint(g,true));
  log.steps.push(verify(step,readCheckpoint(p),crate,uses,loot));
 };
 for(let i=0;i<3;i++){
  const g=new Mission(screen,p,audio);
  try{
   assert.ok(recoverCheckpoint(g,readCheckpoint(p)));
   if(i===0){
    tap(g,'KeyX');record(g,'empty',0,0);assert.equal(g.hp,35);
    tap(g,'KeyF');record(g,'collected',1,1);
   }else if(i===1){
    tap(g,'KeyF');record(g,'same crate after resume',1,1);
    tap(g,'KeyX');record(g,'use recovered charge',0,1);assert.ok(g.hp>35);
   }else{
    assert.ok(g.skill.depleted);
    tap(g,'KeyF');record(g,'depleted and resumed',0,1);
    assert.ok(g.skill.ttl>0);assert.equal(g.skill.resupply(),false);
   }
  }finally{g.dispose()}
 }
 return log;
}
async function play(browser,{seed,crate,maxUses,task}){
 const context=await browser.newContext({offline:true,viewport:{width:1152,height:648}});
 const page=await context.newPage(),log={key:task.key,maxUses,crate,steps:[]},errors=[];
 await writeFile(out+'/'+task.key+'-fixture.json',JSON.stringify({actor:task.key,storage:seed},null,2));
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,320))});
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network request '+new URL(r.url()).origin)});
 await page.addInitScript(obj=>{
  window.__RIFTLINE_NO_CAPTURE__=true;
  if(location.protocol==='file:')for(const [k,v] of Object.entries(obj))localStorage.setItem(k,v);
 },seed);
 const click=a=>page.locator('[data-act="'+a+'"]').first().click({timeout:18000});
 const resume=async()=>{
  await click('continueRun');
  await page.waitForFunction(()=>!document.querySelector('#hud')?.hidden&&document.querySelector('#screen')?.hidden,null,{timeout:120000});
 };
 const capture=name=>page.screenshot({path:out+'/'+task.key+'-'+name+'.jpg',quality:94,animations:'disabled'});
 const tap=async code=>{await page.keyboard.press(code);await page.waitForTimeout(450)};
 const record=async(step,uses,loot)=>{
  await page.keyboard.press('Escape');await page.locator('[data-act=saveLeave]').waitFor({state:'visible'});
  const [p,d]=await page.evaluate(([store,key])=>[JSON.parse(localStorage.getItem(store)),JSON.parse(localStorage.getItem(key))],[storeKey,roundKey]);
  log.steps.push(verify(step,d,crate,uses,loot));
  assert.equal(p.coins,675);assert.equal(p.runs,13);
  return d;
 };
 try{
  await page.goto(pathToFileURL(resolve(file)).href,{timeout:120000});
  assert.equal(await page.evaluate(()=>navigator.onLine),false);
  assert.equal(await page.evaluate(()=>typeof window.dev),'undefined');
  await resume();await tap('KeyX');await capture('empty');
  assert.equal((await record('empty',0,0)).scalar.hp,35);
  await click('resume');await tap('KeyF');await capture('resupplied');await record('collected',1,1);
  await click('saveLeave');await resume();await tap('KeyF');
  await record('same crate after resume',1,1);
  await click('resume');await tap('KeyX');await capture('used');
  const treated=await record('use recovered charge',0,1);
  assert.ok(treated.scalar.hp>35);assert.ok(treated.skill.cd>0);
  await click('saveLeave');await resume();await tap('KeyF');
  await record('depleted and resumed',0,1);
  assert.deepEqual(errors,[]);
  return log;
 }catch(e){
  await capture('failure').catch(()=>{});throw Error(task.key+' '+e.message+' '+errors);
 }finally{await context.close()}
}
let browser;
if(file){
 const meta=await stat(file);
 browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--disable-background-networking']});
 Object.assign(report,{browser:browser.version(),file:basename(file),size:meta.size,fileTimeUTC:meta.mtime.toISOString()});
}
try{
 for(const actor of [1,12]){
  const data=fixture(actor);
  const row=browser?await play(browser,data):simulate(data);
  rows.push(row);console.log(JSON.stringify(row));
 }
 report.passed=true;
}finally{
 delete globalThis.localStorage;
 await browser?.close();
 await writeFile(out+'/audit.json',JSON.stringify(report,null,2));
}
