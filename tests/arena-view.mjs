import {chromium} from 'playwright-core';
import {startHost} from '../server/host.mjs';
import {readFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
const out='tests/v3';
await mkdir(out,{recursive:true});
const host=await startHost({map:4,mode:4,teamSize:2,html:await readFile('tests/arena-debug.html'),rules:{health:60,armor:0}});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-background-networking','--mute-audio','--disable-renderer-backgrounding','--disable-background-timer-throttling','--autoplay-policy=no-user-gesture-required']});
const errors=[];
try{
 const clients=[];
 for(let j=0;j<2;j++){
  const p=await browser.newPage({viewport:{width:1152,height:648}});
  clients.push(p);
  p.on('pageerror',e=>{errors.push(e.stack);console.log('Page error',e.message.slice(0,214))});
  p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,240));console.log(errors.at(-1))}});
  await p.addInitScript(()=>{
   window.__RIFTLINE_NO_CAPTURE__=true;window.attempts=[];
   for(const k of ['setPointerCapture','requestPointerLock','requestFullscreen'])Element.prototype[k]=()=>{window.attempts.push(k);return Promise.resolve()};
   window.focus=()=>window.attempts.push('focus');
  });
  await p.goto(host.origin+'/#seat='+host.issueTicket());
  await p.evaluate(i=>{
   document.querySelector('#actor').value=i?'1':'2';
   document.querySelector('#quality').value='1';
   document.querySelector('#join').click()
  },j);
  await p.waitForFunction(()=>window.riftTest||document.querySelector('.arenaCard h1')?.innerText!=='团队作战',null,{timeout:48000});
  const start=await p.evaluate(()=>window.riftTest?.session.hello?.id||document.querySelector('.arenaCard h1')?.innerText);
  console.log('client ready',j,start);assert.equal(start,'p'+(j+1));
 }
 const [a,b]=clients;
 await b.waitForFunction(()=>riftTest.session.last?.scoreboard.length===2);
 const [pa,pb]=[...host.arena.players.values()];
 const event=(p,code,down)=>p.evaluate(([k,d])=>document.dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:k,bubbles:true,cancelable:true})),[code,down]);
 const initial=pa.pos.clone();
 await event(a,'KeyW',true);await a.waitForTimeout(360);await event(a,'KeyW',false);await a.waitForTimeout(190);
 assert.ok(initial.distanceTo(pa.pos)>.14);
 await event(b,'Tab',true);await b.waitForFunction(()=>riftTest.game.scoreboard);
 const tick=host.arena.tick;
 await b.screenshot({path:out+'/net-team.jpg',quality:91});await event(b,'Tab',false);
 assert.ok(host.arena.tick>=tick);
 const field=host.arena.field;
 let pair;
 for(let z=27;z>=-23&&!pair;z-=1)for(let x=-9;x<=9;x+=1){
  if([0,1,2,3,4,5,6].some(i=>field.floor(x,z-i,2,.47)>.03||field.ceiling(x,z-i,.1,.47)<1.93))continue;
  if(field.ray(new Vector3(x,1.62,z),new Vector3(0,0,-1),6.6))continue;
  pair=[x,z];break
 }
 assert.ok(pair);
 pa.spawn(...pair);pb.spawn(pair[0],pair[1]-6);pa.protection=pb.protection=0;
 await a.waitForFunction(()=>riftTest.game.director.units.length===1&&riftTest.game.director.units[0].model.root.visible);
 await a.waitForTimeout(310);
 await a.screenshot({path:out+'/net-duel.jpg',quality:91});
 await a.evaluate(()=>{const d=riftTest;d.game.yaw=0;d.game.pitch=0;d.inp.aim=true;d.inp.trigger=d.inp.fire=true});
 await a.waitForFunction(()=>riftTest.session.last?.player.kills>0,null,{timeout:5000});
 await a.evaluate(()=>{riftTest.inp.fire=riftTest.inp.aim=false});
 await b.waitForFunction(()=>riftTest.session.last?.player.deaths>0,null,{timeout:5000});
 assert.equal(pa.kills,1);assert.equal(pb.deaths,1);assert.equal(host.arena.points[1],1);
 await a.screenshot({path:out+'/net-confirmed.jpg',quality:91});
 await b.waitForFunction(()=>riftTest.game.hp>0&&riftTest.game.stats.deaths===1);
 for(const p of clients){
  const state=await p.evaluate(()=>[riftTest.game.director.points,window.attempts,!!document.pointerLockElement,!!riftTest.session.last]);
  assert.deepEqual(state,[[0,1],[],false,true]);
 }
 await event(a,'Escape',true);await a.evaluate(()=>document.querySelector('#leave').click());
 await b.waitForFunction(()=>riftTest.session.last?.scoreboard.length===1);
 assert.equal(host.arena.players.size,1);
 console.log('Two browser clients: movement, tab, visible body, hit, score, death, respawn, disconnect, no pointer capture',host.stats);
 assert.deepEqual(errors,[]);
}finally{await browser.close();await host.close()}
