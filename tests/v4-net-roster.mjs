// One real Edge view, fifteen real loopback peers. Only this test controls
// the host's spawn coordinates. No real account, external connection or upload.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {WebSocket} from 'ws';
import {startHost} from '../server/host.mjs';
import {Session,socketTransport} from '../src/session.js';
import {V4_IDS} from '../src/v4/catalog.js';

const base='tests/v4-output/net/',out=base+'roster/';
await mkdir(out,{recursive:true});
const html=await readFile(base+'arena-debug.html');
const host=await startHost({map:0,mode:4,teamSize:8,hz:30,html}),sockets=[],errors=[];
const report={kind:'Edge, one rendered 3D viewport + 15 loopback WebSocket seats',map:0,mode:4,hz:30,
 controlledSpawns:true,settings:{width:1600,height:900,quality:2},errors,cycles:[]};
const browser=await chromium.launch({channel:'msedge',headless:true,args:[
 '--disable-background-networking','--mute-audio','--disable-renderer-backgrounding',
 '--disable-background-timer-throttling','--autoplay-policy=no-user-gesture-required']});
const guns=[43,1,111,59,77,3,47,0,87,2,7,114,12,124,163];
const projection=(i,actions=false)=>({
 key:k=>actions&&k===(['KeyQ','KeyE','KeyC',null,null])[i%5],
 tap:k=>actions&&k===(i%5===3?'Space':i%5===4?'KeyZ':null),
 aim:actions&&i%2===1,fire:false,trigger:false,wheel:0});
const xFor=i=>(i-7)*1.04;
const yawFor=i=>Math.atan2(xFor(i),-7.4);
async function waitFor(ok){
 const limit=performance.now()+16000;
 while(!ok()){if(performance.now()>limit)throw Error('Loopback roster timeout');await delay(24)}
}
const page=await browser.newPage({viewport:{width:report.settings.width,height:report.settings.height}});
page.setDefaultTimeout(30000);
page.on('pageerror',e=>errors.push(e.message.slice(0,300)));
page.on('console',m=>{if(m.type()==='error'||/INVALID_OPERATION|GL_INVALID|WebGL: CONTEXT_LOST/i.test(m.text())){
 const s=m.text().slice(0,320);errors.push(s);console.error(s)
}});
async function openPeers(){
 const clients=[];
 await page.evaluate(()=>{
  const g=window.riftTest.game,r=g.screen.r;
  const clock=window.joinClock={start:performance.now(),last:performance.now(),gaps:[],running:true,
   calls:[],programs:new Set(r.info.programs.map(p=>p.id)),restore:[],slow:[]};
  if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
   const observer=new PerformanceObserver(list=>{
    for(const e of list.getEntries())clock.slow.push({start:e.startTime-clock.start,duration:e.duration});
   });
   observer.observe({entryTypes:['longtask']});clock.restore.push(()=>observer.disconnect());
  }
  for(const [obj,key] of [[g.director,'receive'],[g.director,'tick'],[g.screen,'draw'],[r,'render'],[g,'view']]){
   const fn=obj[key];
   obj[key]=function(...args){
    const begin=performance.now(),result=fn.apply(this,args),duration=performance.now()-begin;
    if(duration>12)clock.calls.push({key,begin:begin-clock.start,duration,count:g.director.actors.length});
    return result;
   };
   clock.restore.push(()=>obj[key]=fn);
  }
  function check(){
   const now=performance.now();clock.gaps.push(now-clock.last);clock.last=now;
   if(clock.running)requestAnimationFrame(check);
  }
  requestAnimationFrame(check);
 });
 for(let i=0;i<15;i++){
  const ws=new WebSocket(host.url,{origin:host.origin});ws.on('error',()=>{});sockets.push(ws);
  await once(ws,'open');
  const s=new Session();
  assert(s.connect(socketTransport(ws),host.issueTicket(),{actor:i,primary:guns[i],secondary:5}));
  clients.push(s);
 }
 await waitFor(()=>clients.every(s=>s.last?.scoreboard.length===16));
 const viewer=host.arena.players.get('p1');
 viewer.spawn(0,61);
 for(const [i,s] of clients.entries()){
  const p=host.arena.players.get(s.hello.id);p.spawn(xFor(i),53.6);
  assert(host.arena.visible(viewer,p));
  s.push(projection(i),yawFor(i),0);
 }
 await page.waitForFunction(()=>window.riftTest?.game.director.actors.length===15);
 await page.evaluate(async()=>{
  const d=riftTest.game.director;
  await d.whenReady();
  await Promise.all(d.actors.map(e=>e.model.pending));
 });
 await delay(870);
 return clients;
}
async function state(){
 return page.evaluate(()=>{
  const g=window.riftTest.game,d=g.director,screen=g.screen,r=screen.r,gl=r.getContext();
  const roots=[];g.scene.traverse(o=>{if(o.userData?.v4)roots.push(o.userData.v4)});
  const actors=d.actors.map(e=>{
   const m=e.model,z=m.metrics(),pos=e.pos.clone();pos.y+=1;pos.project(g.camera);
   return {id:z.actor,gun:z.id,lod:z.lod,visible:m.root.visible&&m.rig.body.visible,onScreen:Math.abs(pos.x)<1&&Math.abs(pos.y)<1&&pos.z>0&&pos.z<1,
    clip:z.clip,triangles:z.visibleTriangles,draws:z.draws,mask:m.root.userData.team,
    wristError:[z.errorR,z.errorL],muzzle:z.muzzle,errors:m.root.userData.assetError};
  });
  return {actors,roots,heading:document.getElementById('screen').hidden?'':document.querySelector('h1')?.textContent,
   webgl:gl.getError(),contextLost:gl.isContextLost(),width:screen.width,height:screen.height,
   quality:screen.quality,renderer:{...r.info.memory,programs:r.info.programs?.length},
   scene:{triangles:r.info.render.triangles,calls:r.info.render.calls},playerCount:d.players.size,
   reserved:d.prepared.spares.size};
 });
}
async function measure(){
 return page.evaluate(async()=>{
  const times=[],t0=performance.now();let last=t0;
  const g=riftTest.game,sizes=new Set();
  while(times.length<90&&performance.now()-t0<10000){
   await new Promise(requestAnimationFrame);
   const now=performance.now();times.push(now-last);last=now;
   sizes.add(g.screen.width+'x'+g.screen.height);
  }
  const sorted=[...times].sort((a,b)=>a-b);
  return {samples:times.length,elapsedMs:last-t0,approxPresentHz:times.length*1000/(last-t0),
   p50ms:sorted[Math.floor(.5*times.length)],p95ms:sorted[Math.floor(.95*times.length)],
   sizes:[...sizes],note:'rAF intervals on a shared machine, not a recording rate or isolated GPU benchmark'};
 });
}

try{
 await page.route(/^https?:\/\//,r=>new URL(r.request().url()).origin===host.origin?r.continue():r.abort());
 await page.addInitScript(()=>{window.__RIFTLINE_NO_CAPTURE__=true});
 await page.goto(host.origin+'/#seat='+host.issueTicket(),{timeout:60000});
 await page.selectOption('#quality',String(report.settings.quality));
 await page.click('#join');await page.waitForFunction(()=>window.riftTest?.game?.body?.rig,null,{timeout:90000});
 report.version=browser.version();
 report.gpu=await page.evaluate(()=>{
  const gl=riftTest.game.screen.r.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
  return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
 });
 report.before=await state();
 await page.keyboard.press('F3');
 for(let cycle=0;cycle<2;cycle++){
  const peers=await openPeers(),live=await state();
  const entry=await page.evaluate(()=>{
   const c=window.joinClock;c.running=false;
   for(const restore of c.restore)restore();
   const programs=window.riftTest.game.screen.r.info.programs.filter(p=>!c.programs.has(p.id))
    .map(p=>({id:p.id,name:p.name,key:p.cacheKey.slice(-165)}));
   return {elapsedMs:performance.now()-c.start,frames:c.gaps.length,largestGapMs:Math.max(...c.gaps),
    calls:c.calls,slow:c.slow,programs};
  });
  const row={live,entry,hostAtJoin:{...host.stats}};report.cycles.push(row);
  assert.equal(live.actors.length,15);assert.equal(live.playerCount,15);
  assert.equal(live.reserved,0);
  assert.equal(live.webgl,0);assert(!live.contextLost);
  assert.deepEqual(live.actors.map(v=>v.id).sort(),[...V4_IDS].sort());
  for(const v of live.actors){
   assert.equal(v.gun,guns[V4_IDS.indexOf(v.id)]);
   assert(v.visible&&v.onScreen&&!v.errors&&v.triangles>1000);
   assert(v.muzzle.every(Number.isFinite));
  }
  if(!cycle)await page.screenshot({path:out+'all-15.jpg',quality:96});
  row.present=await measure();
  if(!cycle){
   for(const [i,s] of peers.entries())s.push(projection(i,true),yawFor(i),0);
   const refresh=setInterval(()=>{
    for(const [i,s] of peers.entries())s.push({...projection(i,true),tap:()=>false},yawFor(i),0);
   },65);
   try{
    await delay(330);
    row.moving=await state();
    await page.screenshot({path:out+'mixed-actions.jpg',quality:96});
   }finally{clearInterval(refresh)}
  }
  for(const s of peers)s.close();
  await waitFor(()=>host.arena.players.size===1);
  await page.waitForFunction(()=>window.riftTest?.game?.director?.players.size===0);
  row.after=await state();
  assert.equal(row.after.actors.length,0);
  assert.deepEqual(row.after.roots,report.before.roots,'stale remote roots');
  console.log('Cycle',cycle+1,'frame timing',row.present,'resources',live.renderer,'after',row.after.renderer);
 }
 await page.keyboard.press('Escape');await page.click('#leave');
 await waitFor(()=>host.arena.players.size===0);
 assert.equal(await page.evaluate(()=>localStorage.length),0);
 assert.deepEqual(errors,[]);
 assert.equal(host.stats.slow,0);
 assert.equal(host.stats.invalid,0);
 report.host=host.stats;
 report.passed=true;
}catch(err){
 report.passed=false;report.failure=err.message;
 report.host={...host.stats,players:host.arena.players.size};
 console.log('Host failure status',report.host);
 await page.screenshot({path:out+'error.jpg',quality:92}).catch(()=>{});
 throw err;
}finally{
 await writeFile(out+'result.json',JSON.stringify(report,null,2)+'\n');
 for(const ws of sockets)ws.terminate();
 await browser.close();await host.close();
}
