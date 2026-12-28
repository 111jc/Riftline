// End-to-end shortcuts driven by synthetic DOM events only. No system keys.
import {background} from './background.mjs';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
await mkdir('tests/v3',{recursive:true});
await background(async({page,run,action:a,snap})=>{
 const start=async()=>{
  await a('play');await page.waitForFunction(()=>dev.g&&!dev.loading,null,{timeout:60000});
  await run(()=>{
   dev.frozen=true;window.g=dev.g;window.i=dev.inp;window.step=dev.step;
   window.key=(code,on=true,options={})=>{
    const e=new KeyboardEvent(on?'keydown':'keyup',{code,cancelable:true,bubbles:true,...options});
    document.dispatchEvent(e);return e.defaultPrevented;
   };
   window.press=(code,n=0)=>{key(code);if(n)step(n);key(code,false)};
   g.intro=g.msgTime=0;
  });
 };
 const leave=async()=>{await run(()=>{press('Escape');dev.frozen=false});await a('saveLeave')};
 const type=(id,s)=>run(([id,s])=>{const box=document.getElementById(id);box.value=s;box.dispatchEvent(new Event('input',{bubbles:true}))},[id,s]);
 await a('dress');
 const skills=[];
 for(let j=0;j<6;j++){
  await a('dressActor',j);
  skills.push(await page.locator('.aptitude b').innerText());
 }
 assert.equal(new Set(skills).size,6);
 await snap('wardrobe31');await a('dressActor',0);await a('home');
 await a('armory');await type('searchWeapon','RPG-7');await a('weapon',119);await snap('launcher31');
 await type('searchWeapon','Beretta');assert.ok(await page.locator('[data-act=weapon]').count()>=3);await a('home');
 await a('mode',3);await start();
 await run(()=>{press('F1')});assert.equal(await page.locator('.manual').count(),1);await snap('keys31');
 await run(()=>press('F1'));assert.equal(await run(()=>dev.paused),false);
 const data=await run(()=>{
  const k=[g.time,key('Tab')];i.down.add('KeyW');step(19);i.down.delete('KeyW');
  k.push(g.time,dev.paused,g.scoreboard,document.getElementById('dialog').hidden);return k;
 });
 assert(data[1]&&data[2]>data[0]+.3&&!data[3]&&data[4]&&data[5]);
 await snap('live31');
 assert.equal(await run(()=>{key('Tab',false);return g.scoreboard}),false);
 await run(()=>press('F4'));assert(await run(()=>dev.paused&&!!document.querySelector('.packLayout')));await snap('pack31');
 await run(()=>press('Digit2'));assert(await run(()=>!dev.paused&&g.slot===1));
 await run(()=>{press('Digit1',15);press('Digit3',20)});assert.equal(await run(()=>g.melee.id),0);
 await run(()=>press('KeyV',32));assert(await run(()=>g.melee.id===dev.p.melee));
 await run(()=>{press('Digit1',29);press('Digit4',1);press('Digit5',1);press('Digit6',1)});
 assert.deepEqual(await run(()=>g.projectiles.map(p=>[!!p.smoke,!!p.mine])),[[false,false],[false,true],[true,false]]);
 await run(()=>{g.yaw=0;g.pitch=-.02;press('KeyT',18)});
 assert(await run(()=>!!g.drone&&g.body.root.visible));
 await run(()=>{press('KeyT',10);press('KeyX',1)});
 assert(await run(()=>!g.drone&&g.skill.ttl>0&&g.echo.ttl===0));
 await run(()=>press('KeyN',1));assert(await run(()=>g.echo.ttl>0));
 await run(()=>press('KeyM',1));assert(await run(()=>g.mapOpen));await run(()=>press('KeyM',1));
 await run(()=>press('F2'));assert.equal(await page.locator('[data-act=trainGun]').count(),164);await snap('range31');
 await a('rangeFamily',7);assert.equal(await page.locator('[data-act=trainGun]').count(),8);
 await type('rangeSearch','M134');assert.equal(await page.locator('[data-act=trainGun]').count(),1);await a('trainGun',111);
 assert(await run(()=>!dev.paused&&g.index===111));
 await run(()=>press('F2'));await a('rangeFamily',8);await a('trainGun',163);
 assert.equal(await run(()=>g.index),163);
 assert(await run(()=>{press('F3');return dev.hud.canvas.hidden}));
 assert(await run(()=>{key('Tab');const b=!dev.hud.canvas.hidden;key('Tab',false);return b&&dev.hud.canvas.hidden}));
 await run(()=>press('F3'));
 const guard=await run(()=>{
  const list=['Digit7','Digit8','Digit9','Digit0','KeyU','KeyI','KeyO','KeyP','KeyJ','KeyK','KeyL','F5','F6','F7','F8','F9','F10','F11','F12','Numpad3','KeyC'];
  const unrelated=list.filter(code=>key(code)||i.down.has(code)||i.once.has(code));
  return [unrelated,key('KeyW',true,{ctrlKey:true}),i.down.has('KeyW')];
 });
 assert.deepEqual(guard,[[],true,false]);
 await leave();
 await a('mode',4);await start();
 const kills=await run(()=>{
  const red=g.director.units[0],blue=g.director.allies[0];
  red.safety=blue.safety=0;g.director.damage(red,999,false,null,null,blue);
  key('Tab');step(4);return [red.deaths,blue.kills,g.director.points[1],g.stats.kills,g.scoreboard];
 });
 assert.deepEqual(kills,[1,1,1,0,true]);await snap('teamboard31');await run(()=>key('Tab',false));
 await leave();await a('mode',5);await start();
 await run(()=>{g.director.wave=1;g.director.horde.active=false;g.director.horde.next=10;press('F2')});
 assert.equal(await page.locator('[data-act=upgrade]').count(),3);await snap('wave31');
 await run(()=>press('Digit2'));assert(await run(()=>!dev.paused&&g.director.horde.upgrades[1]===1));
 console.log('Verified live Tab, team kills, context keys, 1–6, ability/echo, drone, weapon search, equipment, wave options and browser shortcut suppression');
})
