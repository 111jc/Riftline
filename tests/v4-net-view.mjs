// End-to-end local arena check. Use --release for the real minified build.
// node tools/build.mjs --arena --test --out=tests/v4-output/net/arena-debug.html
// node tools/build.mjs --arena --out=tests/v4-output/net/arena.html
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright-core';
import {startHost} from '../server/host.mjs';
import {V4_IDS} from '../src/v4/catalog.js';
const debug=!process.argv.includes('--release'),mode=debug?4:8;
const base='tests/v4-output/net/',path=base+(debug?'arena-debug.html':'arena.html');
const out=base+(debug?'debug/':'release/');
await mkdir(out,{recursive:true});
const html=await readFile(path);
const host=await startHost({map:0,mode,teamSize:2,hz:30,html,rules:{health:60,armor:0,respawn:.85}});
const browser=await chromium.launch({channel:'msedge',headless:true,args:[
 '--disable-background-networking','--mute-audio','--disable-renderer-backgrounding',
 '--disable-background-timer-throttling','--autoplay-policy=no-user-gesture-required'
]});
const errors=[],view={width:1280,height:720},clients=[];
const report={entry:path,debug,mode,map:0,renderer:browser.version(),resolution:view,bytes:html.length,
 note:'Loopback only. The test host places the players at known level coordinates. Movement and combat use client inputs.',
 clients:[],checks:[],photos:[],errors};
async function waitFor(check,description,limit=6500){
 const start=performance.now();
 while(!check()){
  if(performance.now()>start+limit)throw Error('Timed out: '+description);
  await delay(14);
 }
}
async function connect(actor,primary){
 const page=await browser.newPage({viewport:view});
 clients.push(page);
 page.setDefaultTimeout(10000);
 page.on('pageerror',e=>errors.push(e.message.slice(0,320)));
 page.on('console',m=>{
  if(m.type()==='error'||/INVALID_OPERATION|WebGL: CONTEXT_LOST|GL_INVALID/i.test(m.text())){
   const text=m.text().slice(0,320);errors.push(text);console.error(text);
  }
 });
 await page.route(/^https?:\/\//,r=>new URL(r.request().url()).origin===host.origin?r.continue():r.abort());
 await page.addInitScript(()=>{
  window.__RIFTLINE_NO_CAPTURE__=true;window.captureAttempts=[];
  for(const key of ['requestPointerLock','setPointerCapture','requestFullscreen']){
   Object.defineProperty(Element.prototype,key,{value(){window.captureAttempts.push(key);return Promise.resolve()}});
  }
  window.focus=()=>window.captureAttempts.push('focus');
 });
 await page.goto(host.origin+'/#seat='+host.issueTicket(),{timeout:60000,waitUntil:'load'});
 assert.equal(await page.locator('#actor option').count(),15);
 assert.equal(await page.locator('#primary option').count(),164);
 assert.equal(await page.locator('#secondary option').count(),164);
 await page.selectOption('#actor',String(actor));
 await page.selectOption('#quality','2');
 await page.selectOption('#primary',String(primary));
 await page.selectOption('#secondary','5');
 const started=performance.now();
 await page.click('#join');
 await page.waitForFunction(()=>document.getElementById('screen').hidden||
  document.querySelector('.arenaCard h1')?.textContent!=='团队作战',null,{timeout:88000});
 const status=await page.evaluate(()=>{
  const gl=document.getElementById('world').getContext('webgl2');
  const ext=gl?.getExtension('WEBGL_debug_renderer_info');
  return {entered:document.getElementById('screen').hidden,
   failure:document.getElementById('screen').hidden?'':document.querySelector('.arenaCard h1')?.textContent,
   gl:gl?.getError(),gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null,
   debug:!!window.riftTest,fragmentCleared:!location.hash,
   gameActor:window.riftTest?.game.body?.rig?.entry.id};
 });
 assert(status.entered,JSON.stringify(status));assert.equal(status.gl,0);assert.equal(status.debug,debug);
 assert(status.fragmentCleared);
 if(debug)assert.equal(status.gameActor,V4_IDS[actor]);
 const info={actor,id:V4_IDS[actor],primary,joinMs:Math.round(performance.now()-started),...status};
 report.clients.push(info);console.log('Entered',info);
 return page;
}
async function photo(page,name){
 await page.screenshot({path:out+name+'.jpg',quality:94,type:'jpeg',timeout:30000});
 report.photos.push(name);
}
async function remote(page){
 if(!debug)return;
 return page.evaluate(async()=>{
  const g=window.riftTest.game,d=g.director;
  await d.whenReady();
  const e=[...d.players.values()][0],m=e?.model;
  if(!m)return null;
  await m.pending;
  const z=m.metrics();
  const route=e.pose.climb?{
   tuck:e.pose.climbTuck,depth:e.pose.climbDepth,angle:e.pose.climbEdgeAngle,dot:e.pose.climbEdgeDot,
   start:e.pose.climbStartY,landing:e.pose.climbLandingY,endReach:e.pose.climbEndReach}:null;
  return {id:z.actor,visible:m.root.visible,lod:z.lod,weapon:z.id,clip:z.clip,
   phase:z.phase,muzzle:z.muzzle,direction:z.direction,triangles:z.visibleTriangles,draws:z.draws,route,
   peerAlive:!!e.visible,appearance:m.rig.entry.id,bones:new Set(Object.values(m.rig.bones)).size,
   skillReady:g.skill.ready,skillActive:g.skill.ttl,remote:g.remote,
   eye:g.eyePos.toArray(),contacts:[z.errorR,z.errorL],activeQuest:g.duty?.enabled||false};
 });
}

try{
 const first=debug?12:13,second=debug?14:8;
 const a=await connect(first,43),b=await connect(second,debug?111:47);
 const [pa,pb]=[...host.arena.players.values()];
 assert.equal(pa.actor,first);assert.equal(pb.actor,second);
 assert.notEqual(pa.team,pb.team);
 const place=async(x,z,distance=4.6,dx=0)=>{
  const vx=x+dx,vz=z+distance;
  assert(host.arena.field.floor(vx,vz,2,.4)<.01,'observer requires clear ground');
  assert(host.arena.field.ceiling(vx,vz,.04,.38)>1.9,'observer requires standing clearance');
  pa.spawn(vx,vz);pb.spawn(x,z);
  assert(host.arena.visible(pa,pb));assert(host.arena.visible(pb,pa));
  if(debug)await a.waitForFunction(()=>window.riftTest.game.director.units[0]?.model.rig);
  await delay(535);
 };
 await place(0,57);
 const capture=await remote(a),peer=await remote(b);
 if(debug){
  for(const [view,id,gun] of [[capture,second,pb.weapon],[peer,first,pa.weapon]]){
   assert(view.remote&&view.peerAlive&&view.visible&&!view.skillReady&&!view.skillActive&&!view.activeQuest);
   assert.equal(view.id,V4_IDS[id]);assert.equal(view.bones,70);
   assert.equal(view.appearance,V4_IDS[id]);assert.equal(view.weapon,gun);
   assert(view.triangles>1000);assert(view.muzzle.every(Number.isFinite));
  }
  report.views=[capture,peer];console.log('Live poses',capture,peer);
 }
 await photo(a,'01-peer');await photo(b,'02-peer');
 await a.keyboard.down('Tab');await delay(150);await photo(a,'03-team');await a.keyboard.up('Tab');
 report.checks.push('two unique V4 loadouts joined, scoreboard visible');
 const initial=pa.pos.clone();
 await a.keyboard.down('KeyA');await waitFor(()=>initial.distanceTo(pa.pos)>.21,'strafe');await a.keyboard.up('KeyA');
 await delay(320);
 assert(initial.distanceTo(pa.pos)>.21);
 await b.keyboard.press('KeyX');await b.keyboard.press('Digit4');await b.keyboard.press('Digit3');
 await delay(270);assert.equal(pb.shots,0);assert.equal(pb.slot,0);assert.equal(host.arena.blasts.length,0);
 if(debug){
  const state=await b.evaluate(()=>{
   const g=window.riftTest.game;
   return [g.skill.ready,g.skill.ttl,g.melee.active,g.projectiles.length,g.following||false];
  });
  assert.deepEqual(state,[false,0,false,0,false]);
 }
 report.checks.push('movement accepted, disabled actions inactive');
 await place(0,57);
 await b.keyboard.press('Digit2');await waitFor(()=>pb.slot===1,'sidearm');
 await delay(450);
 if(debug)assert.equal((await remote(a)).weapon,5);
 // Fire one sidearm shot with spawn protection active on the bystander.
 pa.protection=3;
 await b.mouse.move(640,380);await b.mouse.click(640,380);
 await waitFor(()=>pb.shots>0,'sidearm fired');
 await b.keyboard.press('KeyR');await waitFor(()=>pb.reload>0,'reload');
 await delay(260);
 if(debug){
  const state=await remote(a);
  report.reload=state;assert.equal(state.clip,'Reload');
 }
 await photo(a,'04-reload');
 await waitFor(()=>!pb.reload&&pb.ammo===pb.gun.mag,'reload complete');
 await b.keyboard.press('Digit1');await waitFor(()=>pb.slot===0,'primary weapon');
 report.checks.push('switch, shoot, reload, return to primary');
 // New positions are server-owned. The rendered clients must converge.
 await place(0,57);
 await b.keyboard.press('Space');
 await waitFor(()=>pb.pos.y>.32,'jump');
 await delay(85);await photo(a,'05-jump');
 await waitFor(()=>pb.grounded,'landing');
 await b.keyboard.down('KeyQ');await waitFor(()=>pb.lean<-.93,'lean left');
 await delay(155);
 if(debug){const state=await remote(a);report.lean=state;assert.equal(state.clip,'Rifle_LeanLeft')}
 await photo(a,'06-lean');await b.keyboard.up('KeyQ');
 await b.keyboard.press('KeyZ');await waitFor(()=>pb.prone>.995,'prone');
 await delay(220);
 if(debug){
  const state=await remote(a);report.prone=state;assert.equal(state.clip,'Rifle_Prone');
  assert(await a.evaluate(()=>!window.riftTest.game.cursor?.target),'no health bar when aiming above prone body');
 }
 await photo(a,'07-prone');await b.keyboard.press('KeyZ');
 await waitFor(()=>pb.prone===0,'get up');await delay(280);
 report.checks.push('jump, lean, prone, get up');


 if(debug){
  for(const [name,x,z,height,dx,dz] of [['Climb',-7.685,43.4,2.2968,3.5,.5],['Vault',-7,37.3,0,-4,-1]]){
   // A legal ground-level side view keeps the foreground crates and road
   // sign clear of the traversal path. Only the inspection angle is staged.
   await place(x,z,dz,dx);
   await a.evaluate(([yaw,pitch])=>{
    const g=window.riftTest.game;g.yaw=yaw;g.pitch=pitch;
   },[Math.atan2(dx,dz+(height?.67:1.09)),height?.1:-.085]);
   await b.evaluate(()=>{const g=window.riftTest.game;g.yaw=0;g.pitch=0});
   await waitFor(()=>Math.abs(pb.yaw)<.01,'scripted inspection angle');
   // At this distance the route solver accepts Space without held movement.
   await b.keyboard.press('Space');
   await waitFor(()=>pb.climb>0,'begin '+name);
   const plan=pb.mobility.plan;
   await a.waitForFunction(n=>window.riftTest.game.director.units[0]?.model.pose?.name===n,name);
   await waitFor(()=>pb.climb>.34||pb.grounded,'phase '+name);
   const snap=await remote(a);assert.equal(snap.clip,name);
   assert.equal(snap.route.tuck,plan.tuck);
   for(const [key,value] of Object.entries({depth:Math.min(4,plan.depth),start:plan.start.y,landing:plan.stop.y,
    angle:plan.edgeAngle,dot:plan.edgeDot,endReach:plan.length-plan.ledge})){
    assert(Math.abs(snap.route[key]-value)<.001,'remote ledge '+key);
   }
   report[name]=snap;await photo(a,'08-'+name);
   await waitFor(()=>pb.grounded&&pb.climb===0,'finish '+name);
   assert(Math.abs(pb.pos.y-height)<.002);
  }
  report.checks.push('actual quarry mantle and vault in server simulation and remote rig');
 }
 await place(0,57);
 if(debug){
  await a.evaluate(()=>{const g=window.riftTest.game;g.yaw=0;g.pitch=0});
  await b.evaluate(()=>{const g=window.riftTest.game;g.yaw=Math.PI;g.pitch=0});
 }
 await delay(230);
 await a.mouse.move(640,380);
 await a.mouse.down({button:'right'});await waitFor(()=>pa.ads>.85,'ADS');
 pa.protection=pb.protection=0;
 const kills=pa.kills,deaths=pb.deaths;
 await a.mouse.down({button:'left'});
 await waitFor(()=>pa.kills>kills,'server kill');
 await a.mouse.up({button:'left'});await a.mouse.up({button:'right'});
 assert.equal(pb.deaths,deaths+1);assert.equal(pa.kills,kills+1);
 if(debug){
  await a.waitForFunction(()=>Array.from(window.riftTest.game.director.players.values())[0]?.model.pose?.name==='Down');
  const down=await remote(a);assert.equal(down.peerAlive,false);
  report.down=down;
 }
 await delay(95);await photo(a,'09-hit');
 await waitFor(()=>pb.hp>0&&!pb.respawn,'respawn');
 report.checks.push('server-authorized kill, respawn');
 for(const p of clients){
  const check=await p.evaluate(()=>{
   const gl=document.getElementById('world').getContext('webgl2');
   return [window.captureAttempts,!!document.pointerLockElement,gl.getError(),gl.isContextLost(),window.localStorage.length];
  });
  assert.deepEqual(check,[[],false,0,false,0]);
 }
 await a.keyboard.press('Escape');await a.click('#leave');
 await waitFor(()=>host.arena.players.size===1,'disconnect');
 if(debug){
  await b.waitForFunction(()=>window.riftTest.game.director.players.size===0);
 }
 await b.keyboard.press('Escape');await b.click('#leave');
 await waitFor(()=>host.arena.players.size===0,'all left');
 report.checks.push('no pointer capture, no profile writes, WebGL error-free, peer disposal');
 report.host=host.stats;
 assert.deepEqual(errors,[]);
 console.log('PASS',report.checks);
 report.passed=true;
}catch(err){
 report.passed=false;
 report.failure=err.message;console.error('Failure',err.message,host.stats);
 for(const [i,p] of clients.entries()){
  if(p.isClosed())continue;
  await photo(p,'error-'+i).catch(()=>{});
  const diagnostic=await p.evaluate(()=>({
   screen:document.getElementById('screen')?.innerText?.slice(0,225),
   hidden:document.getElementById('screen')?.hidden,
   actors:window.riftTest?.game.director.actors.length,
   hp:window.riftTest?.game.hp,debug:!!window.riftTest
  })).catch(()=>null);
  console.error(diagnostic);
 }
 throw err;
}finally{
 await writeFile(out+'result.json',JSON.stringify(report,null,2)+'\n');
 await browser.close();await host.close();
}

