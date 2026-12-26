import {chromium} from 'playwright-core';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'msedge',headless:true});
const p=await browser.newPage({viewport:{width:1600,height:900}});
const errs=[];
p.on('pageerror',e=>{console.log(e.stack);errs.push(e.message)});
p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,1600));errs.push(m.text())}});
await mkdir('tests/verify',{recursive:true});
const run=fn=>p.evaluate(fn);
const shot=async id=>{await p.waitForTimeout(90);await p.screenshot({path:'tests/verify/'+id+'.jpg',quality:94})};
const check=async (fn,name)=>{const ok=await run(fn);assert.ok(ok,name);console.log('OK',name)};
async function start(mode,map=0){
 await p.evaluate(async ([mode,map])=>{
  if(document.pointerLockElement)document.exitPointerLock();
  dev.frozen=false;dev.menu();Object.assign(dev.p,{mode,map,hints:0,quality:1,primary:0,secondary:5});dev.menu()
 },[mode,map]);
 await p.click('[data-act=play]');await p.waitForFunction(()=>dev.g&&!dev.loading,null,{timeout:24000});
 await run(()=>{
  dev.frozen=true;
  window.g=dev.g;window.inp=dev.inp;
  window.step=dev.step;
  window.tap=(key,n=1)=>{inp.once.add(key);step(n)};
  window.near=(pos,dx=1.3,dz=.6)=>{g.pos.copy(pos);g.pos.x+=dx;g.pos.z+=dz;g.velocity.set(0,0,0);g.prevY=g.pos.y;g.yaw=Math.atan2(dx,dz);g.pitch=0;inp.reset();step(2)};
  window.aim=(pos,y=0)=>{const d=pos.clone().sub(g.camera.position);d.y+=y;g.pitch=Math.atan2(d.y,Math.hypot(d.z,d.x));g.yaw=Math.atan2(-d.x,-d.z);g.rise=g.drift=g.shake=0;step(1)};
 });
}
try{
 await p.goto(pathToFileURL(resolve('tests/debug.html')).href);
 await run(()=>{dev.handle('wallet');dev.handle('topup',6);dev.handle('confirm',6);dev.handle('store');dev.handle('openCase')});
 await check(()=>dev.p.coins===1080&&dev.p.owned.length===1,'wallet and case');
 await p.reload();await check(()=>dev.p.coins===1080&&dev.p.owned.length===1,'persistent storage');
 await start(3);
 await run(()=>{step(60)});await shot('ready');
 await check(()=>{tap('Space',18);return g.pos.y>.7},'jump');
 await check(()=>{step(66);return g.grounded&&g.pos.y===0},'land');
 await check(()=>{inp.down.add('KeyW');inp.down.add('ShiftLeft');step(20);tap('KeyC',10);return g.slide>0&&g.crouch>.6},'slide');await shot('slide');
 await run(()=>{inp.reset();step(60);g.pitch=-1.496;step(12)});await shot('boots');
 await check(()=>{g.pitch=.015;g.select(g.loadout.indexOf(2));step(22);inp.aim=true;step(20);return g.index===2&&g.ads>.96},'DMR optic');await shot('dmr');
 await check(()=>{inp.aim=false;tap('Digit1',27);inp.trigger=true;step(2);return g.ammo.ammo===29},'fire');
 await check(()=>{tap('KeyR',46);return g.reload>0},'magazine');await shot('reload');
 await check(()=>{step(90);return !g.reload&&g.ammo.ammo===30},'reload complete');
 await check(()=>{tap('KeyV');return !g.ammo.auto},'fire mode');
 await check(()=>{tap('Digit6',65);return g.drone&&g.drone.pos.y>2},'flight');await shot('recon');
 await check(()=>{inp.trigger=true;step(2);return g.projectiles.length===1&&!g.drone.bomb},'drone strike');
 await check(()=>{tap('Digit6',82);return g.drone===null&&g.projectiles.length===0},'return');
 await check(()=>{g.hp=60;tap('KeyH',104);return g.hp>90},'heal');
 await check(()=>{near(g.supplies[0].pos);tap('KeyF');return g.supplies[0].used&&g.armor>60},'supply');
 await check(()=>{near(g.barrels[1].pos,0,4);aim(g.barrels[1].pos,.51);inp.aim=true;step(32);inp.trigger=true;step(9);inp.trigger=true;step(3);return !g.barrels[1].alive},'barrel');await shot('barrel');
 await run(()=>{inp.reset();step(90);near(g.pos.clone().set(-18,0,46),0,0);g.yaw=0;g.pitch=-.02;step(2);window.rev=g.field.revision});await shot('before');
 await check(()=>{tap('KeyX',61);return g.echo.ttl>0&&g.echo.mesh.count>0},'structure scan');await shot('scan');
 await check(()=>{tap('Digit5',52);return g.mine?.stuck},'C4 stick');
 await check(()=>{tap('Digit5',8);return !g.mine&&g.field.revision>rev+5},'C4 breach');await shot('blast');
 await run(()=>step(180));await shot('after');
 await check(()=>{const e=g.director.units[0];g.director.spawn(e,[0,46]);near(e.pos,0,7);inp.aim=true;step(22);aim(e.pos,1.63);inp.trigger=true;step(1);return e.hp===0&&g.stats.heads>0},'headshot');
 await run(()=>{step(5)});await shot('headshot');
 for(const id of [0,1,2]){
  let info=await p.evaluate(i=>{
   const v=g.fleet.cars[i];near(v.pos,1.98,0);tap('KeyF',2);
   const entered=g.car===v;
   const start=v.pos.clone();inp.down.add(i===2?'Space':'KeyW');step(i===2?164:73);
   return {entered,delta:v.pos.distanceTo(start),y:v.pos.y}
  },id);
  console.log('vehicle',id,info);assert(info.entered&&info.delta>1);await shot('car'+id);
  await run(()=>{inp.reset();if(g.car?.kind===2){inp.down.add('ControlLeft');step(265);inp.reset()}tap('KeyF',4)});
  await check(()=>!g.car,'exit vehicle '+id)
 }
 await check(()=>{inp.reset();const a=g.fleet.cars[0];a.hp=0;step(3);return a.dead&&a.exploded},'wreck');
 await run(()=>{const n=dev.p.coins;g.finish(true,'演练');if(n!==dev.p.coins)throw Error('training rewards')});
 await start(0,1);
 await check(()=>{for(let i=0;i<2;i++){near(g.sites[i].pos);tap('KeyF')}return g.stats.intel===2},'capture data');
 await check(()=>{near(g.exit.pos);step(190);dev.finish();return g.end?.win&&dev.p.wins===1&&g.end.coins>=185},'successful extraction');
 await shot('result');
 await start(1,0);
 await check(()=>{for(const e of g.director.units)g.director.damage(e,999);step(1);return g.end?.win&&g.stats.kills>8},'elimination');
 await start(2,1);
 await check(()=>{near(g.sites[0].pos);tap('KeyF');return g.director.wave===1},'defend start');
 await check(()=>{for(let i=0;i<3;i++){for(const e of g.director.units)if(e.hp>0)g.director.damage(e,400);step(440)}return g.end?.win&&g.director.wave===3},'defend finish');
 await start(0,0);
 await check(()=>{g.hurt(500,g.pos);return g.hp===0&&g.end&&!g.end.win},'failure');
 assert.equal(errs.length,0);console.log('All integration tests completed')
}catch(e){await shot('failure').catch(()=>{});console.error(await run(()=>({state:dev.g&&[dev.g.pos,dev.g.car?.kind,dev.g.end,dev.g.action?.type,dev.g.aim,dev.g.stats,dev.g.health,dev.g.field.revision]})));throw e}
finally{await browser.close()}

