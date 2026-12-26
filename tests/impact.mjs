import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'msedge',headless:true});
const path='tests/impact';await mkdir(path,{recursive:true});
const p=await browser.newPage({viewport:{width:1600,height:900}});
const errors=[];
p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,190));console.log(errors.at(-1))}});
const run=fn=>p.evaluate(fn);
const shot=async name=>{await p.waitForTimeout(64);await p.screenshot({path:path+'/'+name+'.jpg',quality:96})};
try{
 await p.goto(pathToFileURL(resolve('tests/debug.html')).href);
 await run(()=>{Object.assign(dev.p,{map:0,mode:3,hints:0,showFps:0,quality:3,shake:0});dev.menu()});
 await p.locator('[data-act=play]').click();await p.waitForFunction(()=>dev.g&&!dev.loading,null,{timeout:55000});
 await run(()=>{
  dev.frozen=true;
  const g=window.g=dev.g,i=window.i=dev.inp;window.s=dev.step;window.logs=[];
  const play=g.audio.play.bind(g.audio);g.audio.play=(key,...args)=>{logs.push(key);play(key,...args)};
  window.e=g.director.units[0];
  window.resetEnemy=(d=11)=>{g.director.spawn(e,[0,57-d]);e.clock=99;e.los=true;e.fire=999;};
  window.aim=(h=1.18)=>{
   const d=e.pos.clone().sub(g.camera.position);d.y+=h;
   g.yaw=Math.atan2(-d.x,-d.z)-g.kick.drift;g.pitch=Math.atan2(d.y,Math.hypot(d.x,d.z))-g.kick.rise;
  };
  window.trigger=(h=1.18)=>{aim(h);i.trigger=true;s(1);return [g.impacts.current?.kind,e.hp,e.armor,g.impacts.current?.amount,logs.at(-1)]};
  resetEnemy();i.aim=true;s(23);
 });
 const first=await run(()=>trigger());console.log('plate',first);assert.equal(first[0],'plate');assert.equal(first[4],'plate');
 await shot('plate');
 const second=await run(()=>{s(7);const item=trigger();s(3);return item});console.log('crack',second);assert.equal(second[0],'crack');assert.equal(second[2],0);assert.equal(second[3],68);await shot('crack');
 const third=await run(()=>{s(5);const item=trigger();s(4);return item});console.log('down',third);assert.equal(third[0],'down');assert.equal(third[1],0);await shot('down');
 await run(()=>{s(47);resetEnemy();s(4)});
 const head=await run(()=>{const hit=trigger(1.64);s(4);return hit});
 console.log('head',head);assert.equal(head[0],'finish');await shot('head');
 await run(()=>{i.reset();g.select(g.loadout.indexOf(3));s(38);resetEnemy(3.5);g.clearKick();logs.length=0;trigger(1.24);s(3)});
 const pellet=await run(()=>({popups:g.impacts.list.length,notes:logs.filter(x=>['hit','bodyHit','crack','down','crit','plate','finish'].includes(x)).length}));
 console.log('pellets',pellet);assert.equal(pellet.notes,1);assert.equal(pellet.popups,1);await shot('pellets');
 const pattern=await run(()=>{
  const result=[];
  for(const aimDown of [false,true]){
   g.select(0);g.clearKick();i.reset();s(32);g.ammo.ammo=30;g.pitch=0;g.yaw=0;g.fireCD=0;
   const angles=[];i.fire=true;
   const trace=g.trace.bind(g);g.trace=(o,d,...args)=>{angles.push(d.y);return trace(o,d,...args)};
   for(let n=0;n<100;n++){
    if(aimDown)i.dy=(g.kick.rise/.0021);
    g.step(1/60,i);i.next()
   }
   g.trace=trace;const rise=g.kick.rise;const peak=Math.max(...angles);
   i.fire=false;s(80);
   result.push({shots:30-g.ammo.ammo,peak,rise,final:g.kick.rise,base:g.pitch})
  }
  return result
 });
 console.log('pattern',pattern);
 assert(pattern[0].shots>=19&&pattern[0].rise>.04&&pattern[1].rise<.02&&pattern[0].peak>pattern[1].peak);
 assert(Math.abs(pattern[0].final)<.0001);
 assert.deepEqual(errors,[]);
 console.log('Impact and recoil tests passed');
}finally{await browser.close()}

