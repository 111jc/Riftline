import {chromium} from 'playwright-core';
import {resolve} from 'node:path';import {mkdir} from 'node:fs/promises';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const b=await chromium.launch({channel:'msedge',headless:true});
const p=await b.newPage({viewport:{width:1440,height:810}});await mkdir('tests/v2',{recursive:true});
const errors=[];
p.on('pageerror',e=>{console.log(e.stack);errors.push(e.message)});p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,900));console.log(errors.at(-1))}});
const run=fn=>p.evaluate(fn),wait=n=>p.waitForTimeout(n);
const shot=async id=>{await wait(150);await p.screenshot({path:'tests/v2/'+id+'.jpg',quality:93})};
const click=act=>p.locator('[data-act="'+act+'"]').first().click({timeout:16000});
async function start(mode,map=0,level=1,chapter=0){
 await p.evaluate(([mode,map,level,chapter])=>{document.exitPointerLock();dev.frozen=false;dev.menu();Object.assign(dev.p,{mode,map,level,chapter,teamGoal:20,teamSize:6,quality:3,hints:0,showFps:0,sound:0,music:0,actor:4,suit:4,head:3,vest:4});dev.menu()},[mode,map,level,chapter]);
 await click('play');await p.waitForFunction(()=>dev.g&&!dev.loading,null,{timeout:80000});
 await run(()=>{
  dev.frozen=true;
  const g=window.g=dev.g;window.inp=dev.inp;window.d=g.director;window.s=dev.step;
  window.fast=(n,immune=false)=>{for(let i=0;i<n&&!g.end;i++){if(immune){g.hp=100;g.armor=75}g.step(1/30,inp);inp.next()}};
  window.tap=(key,n=1)=>{inp.once.add(key);s(n)};
  window.near=(pos,dx=1.24,dz=.73)=>{g.pos.copy(pos);g.pos.x+=dx;g.pos.z+=dz;g.velocity.set(0,0,0);g.prevY=g.pos.y;g.yaw=Math.atan2(dx,dz);g.pitch=0;inp.reset();s(3)};
  window.reset=()=>{g.pos.set(g.field.spawn[0],0,g.field.spawn[1]);g.yaw=0;g.pitch=-.05;inp.reset();s(2)};
  s(18)
 });
 console.log('started',mode,map,await run(()=>g.field.name))
}
try{
 await p.addInitScript(()=>{let seed=71713;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)});
 await p.goto(pathToFileURL(resolve('tests/debug.html')).href,{timeout:90000});
 await start(3,0);
 await run(()=>{inp.aim=true;inp.down.add('KeyQ');tap('KeyQ',33)});
 assert(await run(()=>g.lean<-.94&&!g.drone&&g.camera.position.x<g.pos.x-.34));await shot('left');
 await run(()=>{inp.down.clear();inp.down.add('KeyE');tap('KeyE',32)});
 assert(await run(()=>g.lean>.94&&g.camera.position.x>g.pos.x+.34));await shot('right');
 await run(()=>{inp.reset();s(26);tap('Digit6',72)});
 assert(await run(()=>g.drone&&g.body.root.visible&&g.body.root.position.distanceTo(g.pos)<.02));await shot('drone');
 await run(()=>{tap('Digit6');reset();g.pitch=-.38;s(2);tap('KeyT',133);g.pitch=-.17;s(2)});
 assert(await run(()=>g.smoke.fields.length>0&&g.smoke.blocks(g.camera.position,g.smoke.fields[0].center)));await shot('smoke');
 await run(()=>fast(470));assert.equal(await run(()=>g.smoke.fields.length),0);
 await start(4,Number(process.argv[2]||0),2);
 await shot('team');assert.deepEqual(await run(()=>[d.allies.length,d.units.length]),[5,6]);
 await run(()=>{g.protection=0;g.hurt(500,g.pos)});assert(await run(()=>g.respawn>0&&d.points[0]===1));
 await run(()=>s(59));assert(await run(()=>g.hp>0&&g.respawn===0));
 const team=await run(()=>{fast(4500);return {t:g.time,points:d.points,deaths:g.stats.deaths,end:g.end?.reason,live:d.alive}});
 console.log('team',team);assert(team.points[1]>0&&team.points[0]>1);
 if(!team.end)await run(()=>{d.points[1]=20;fast(1)});assert(await run(()=>g.end!==null));
 await start(8,Number(process.argv[3]||1),2);
 const score=await run(()=>{near(g.sites[0].pos);fast(104,true);return d.points[1]});console.log('hot',score);assert(score>0);
 await run(()=>{s(2)});await shot('hot');
 assert(await run(()=>{fast(1400,true);return d.zone===1}));
 await start(5,2,2);await run(()=>{fast(237,true);s(2)});await shot('horde');
 const h=await run(()=>{const initial=d.horde.pending;let hit=false;for(let i=0;i<660;i++){fast(1,true);if(g.hp<100||g.armor<75){hit=true;break}}s(2);return {initial,t:g.time,hit,remaining:d.horde.pending}});
 console.log('zombies',h);await shot('contact');assert(h.hit);
 await run(()=>{for(const e of d.units)if(e.hp>0)d.damage(e,9999);s(6)});await shot('upgrade');
 const waves=await run(()=>{let bosses=false;for(let j=0;j<3600&&!g.end;j++){
  if(!d.horde.active&&d.wave&&!d.horde.picked)d.horde.upgrade(d.wave%3);
  for(const e of d.units)if(e.hp>0){if(e.variant===2)bosses=true;d.damage(e,9999)}
  fast(1,true)
 }return {bosses,win:g.end?.win,wave:d.wave,upgrades:d.horde.upgrades}});
 console.log('waves',waves);assert(waves.win&&waves.bosses&&waves.wave===8);
 await start(7,3,3);
 await run(()=>{near(g.sites[1].pos);tap('KeyF')});
 assert.equal(await run(()=>g.op.armed),1);await shot('sabotage');
 await run(()=>{for(const e of d.units)if(e.hp>0)d.damage(e,9999);fast(890,true)});assert(await run(()=>g.end?.win));
 for(const map of [0,1,2,3]){
  await start(6,map,1,map);await shot('chapter'+map);
  const out=await run(()=>{
   const path=[];
   for(let i=0;i<2;i++){
    const site=g.sites[g.op.target];if(!site)break;
    near(site.pos);path.push([g.op.target,g.action?.type]);tap('KeyF',2);
    fast(690,true)
   }
   near(g.exit.pos);fast(112,true);return {path,end:g.end?.win,unlocked:g.profile.unlocked}
  });console.log('story',out);assert(out.end);
 }
 assert.deepEqual(errors,[]);console.log('All V2 combat modes passed');
}catch(e){await shot('mode-error').catch(()=>{});throw e}
finally{await b.close()}
