import {chromium} from 'playwright-core';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('tests/v2',{recursive:true});
const b=await chromium.launch({channel:'msedge',headless:true});
const p=await b.newPage({viewport:{width:1600,height:900}});
const errs=[];p.on('pageerror',e=>{errs.push(e.message);console.log(e.stack)});
p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,530));errs.push(m.text().slice(0,140))}});
const run=fn=>p.evaluate(fn),wait=t=>p.waitForTimeout(t),shot=async n=>{await wait(340);await p.screenshot({path:'tests/v2/'+n+'.jpg',quality:95})};
const click=(a,v)=>p.locator('[data-act="'+a+'"]'+(v===undefined?'':'[data-val="'+v+'"]')).first().click({timeout:11000});
try{
 await p.goto(pathToFileURL(resolve('tests/debug.html')).href,{timeout:70000});
 await shot('home');await click('allModes');await shot('modes');
 await click('mode',6);await shot('chapters');await click('chapter',0);await shot('campaign');
 await click('mode',4);await click('rules');await click('teamSize',2);await click('teamGoal',2);await shot('rules');await click('close');
 await click('zones');await shot('zones');await click('map',2);await click('levels');await click('difficulty',4);
 await click('settings');await click('driveMode',0);await click('pointerGuard',2);await shot('prefs');await click('close');
 await click('dress');await shot('wardrobe');
 await click('dressActor',4);await click('style',4);await click('dressTab',1);await click('style',4);await click('dressTab',2);await click('style',7);await shot('wear');
 const box=await p.locator('#viewer').boundingBox();await p.mouse.move(box.x+50,box.y+200);await p.mouse.down();await p.mouse.move(box.x+312,box.y+200,{steps:15});await p.mouse.up();await shot('back');
 await click('inventory');await click('presetSave',0);await shot('inv');await click('lockerTab',1);await shot('equip');await click('lockerTab',2);await shot('skins');
 await click('armory');await click('family',1);await shot('smgs');await click('weapon',33);await click('primary');await click('inventory');await click('presetApply',0);await wait(280);
 await p.reload();assert.deepEqual(await run(()=>[dev.p.actor,dev.p.suit,dev.p.head,dev.p.vest,dev.p.primary,dev.p.level,dev.p.map,dev.p.mode,dev.p.teamSize,dev.p.teamGoal]),[4,4,7,4,0,4,2,4,8,60]);
 await click('quit');await shot('quit');await click('close');await click('help');await shot('manual');
 assert.deepEqual(errs,[]);console.log('All UI paths, 360° drag and persistence passed')
}catch(e){await shot('ui-error');throw e}finally{await b.close()}
