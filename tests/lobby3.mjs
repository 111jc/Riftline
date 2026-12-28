import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const b=await chromium.launch({headless:true,channel:'msedge'}),p=await b.newPage({viewport:{width:1440,height:810}}),errs=[];
p.on('pageerror',e=>{errs.push(e.message);console.log(e.stack)});
p.on('console',m=>{if(m.type()==='error'){errs.push(m.text().slice(0,280));console.log(errs.at(-1))}});
await mkdir('tests/v3',{recursive:true});
const el=(a,v)=>p.locator('[data-act="'+a+'"]'+(v==null?'':'[data-val="'+v+'"]')).first();
const click=(a,v)=>el(a,v).click({timeout:6000});
const shot=async s=>{await p.waitForTimeout(430);await p.screenshot({path:'tests/v3/'+s+'.jpg',quality:92})};
const read=fn=>p.evaluate(fn);
try{
 await p.goto(pathToFileURL(resolve('tests/debug.html')).href);
 await shot('lobby');await click('mode',4);await click('rules');await shot('room');
 await click('teamSize',2);await click('teamGoal',2);await click('rule',41);await click('rule',52);
 await click('roomMap');await shot('maps');await click('map',0);await click('roomLevel');await click('difficulty',3);
 await click('close');await click('armory');await shot('armory');
 await p.fill('#searchWeapon','沙漠之鹰');await click('weapon',42);await shot('deagle');await click('family',0);
 await p.fill('#searchWeapon','M4-R');await click('weapon',43);await click('bench');await click('part',1);await click('partSlot',3);await click('part',1);await click('partSlot',4);await click('part',3);
 await shot('bench');await click('primary');await click('blades');await click('blade',3);await click('equipBlade',3);await shot('knife');
 await click('inventory');await shot('inventory');await click('presetSave',1);
 await p.reload();assert.deepEqual(await read(()=>[dev.p.primary,dev.p.melee,dev.p.room.health,dev.p.room.friendly,dev.p.teamSize,dev.p.teamGoal,dev.p.level,dev.p.parts[43]]),[43,3,150,.35,8,60,3,[1,0,0,1,3]]);
 await p.setViewportSize({width:1280,height:720});await click('rules');await p.locator('#dialog [data-act="play"]').click();await p.waitForFunction(()=>dev.g&&!dev.loading,null,{timeout:85000});
 await shot('spawn');
 console.log('M4-R',await read(()=>[dev.g.gun.name,dev.g.gun.velocity,dev.g.gun.mag,dev.g.hp,dev.g.director.actors.length]));
 await p.keyboard.press('9');await shot('melee');await p.keyboard.press('0');await shot('empty');
 await p.keyboard.press('z');await shot('prone');
 assert.deepEqual(errs,[]);console.log('UI & loadouts OK')
} catch(e){await shot('fail');throw e}finally{await b.close()}
