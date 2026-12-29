// Local file tests use an isolated browser profile and never capture the cursor.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {mkdir,readFile,stat} from 'node:fs/promises';
import {match} from '../duel/match.mjs';
import assert from 'node:assert/strict';
const root='tests/duel-view';await mkdir(root,{recursive:true});
const b=await chromium.launch({headless:true,channel:'msedge',args:['--disable-background-networking','--mute-audio','--autoplay-policy=no-user-gesture-required']});
const errors=[];
try{
 const p=await b.newPage({viewport:{width:1376,height:774},acceptDownloads:true});
 p.on('pageerror',e=>errors.push(e.message));
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Unexpected network request')});
 await p.addInitScript(()=>{for(const k of ['requestPointerLock','setPointerCapture','requestFullscreen'])Element.prototype[k]=()=>{throw Error('pointer capture')}});
 const click=id=>p.locator('#'+id).click();
 const shot=name=>p.screenshot({path:root+'/'+name+'.jpg'});
 const save=async(id,path)=>{
  const promise=p.waitForEvent('download',{timeout:12000});await click(id);
  await (await promise).saveAs(root+'/'+path);
 };
 const go=async()=>{
  await click('go');await p.waitForFunction(()=>!document.getElementById('go').disabled,null,{timeout:45000});
 };
 await p.goto(pathToFileURL('duel-output/断层行动-观战台.html').href);
 await p.locator('#play').waitFor({state:'visible',timeout:60000});
 await shot('studio');await click('trainingBtn');await shot('paper');await click('close');
 await p.keyboard.press('KeyV');await p.keyboard.press('ArrowRight');
 await p.waitForTimeout(400);await shot('audit');await p.keyboard.press('KeyV');
 await click('race');await p.locator('#map').selectOption('4');await p.locator('#pairs').selectOption('3');
 const players=[];
 for(const [letter,name] of [['A','falcon'],['B','bastion']]){
  const path='duel/players/'+name+'.js';await p.locator('#file'+letter).setInputFiles(path);
  players.push({name,code:await readFile(path,'utf8')});
 }
 await shot('race');await go();
 assert(!await p.locator('#modal').isVisible(),await p.locator('#progress').textContent());
 await click('library');await save('save','round.rift.json');await save('audit','round.audit.json');await click('close');
 const doc=JSON.parse(await readFile(root+'/round.rift.json','utf8'));
 const other=match(players,{map:4,pairs:3});assert.deepEqual(doc.score,other.score);
 assert.equal(doc.hash,other.hash,'Node and browser must agree');console.log('Worker and Node replay',doc.hash);
 await p.keyboard.press('Space');await p.waitForTimeout(2100);await p.keyboard.press('Space');
 for(const key of ['Digit1','Digit2','Digit3','Digit4','Digit5','KeyG']){
  await p.keyboard.press(key);await p.waitForTimeout(160);
  if(key==='Digit3'){
   await p.keyboard.down('KeyW');await p.mouse.move(500,270);await p.mouse.down();
   await p.mouse.move(560,285,{steps:8});await p.mouse.up();await p.keyboard.up('KeyW');
  }
  await shot(key);
 }
 await click('dataBtn');await shot('report');await click('close');
 await p.keyboard.press('KeyR');await p.waitForTimeout(1800);
 const req=p.waitForEvent('download',{timeout:12000});await p.keyboard.press('KeyR');
 await (await req).saveAs(root+'/record.webm');assert((await stat(root+'/record.webm')).size>1024);
 await click('library');await p.locator('#load').setInputFiles(root+'/round.rift.json');
 await p.locator('#modal').waitFor({state:'hidden'});await click('library');assert(await p.locator('#audit').isDisabled());
 await p.locator('#loadAudit').setInputFiles(root+'/round.audit.json');
 await p.locator('#modal').waitFor({state:'hidden'});await click('library');assert(!await p.locator('#audit').isDisabled());await click('close');
 await click('race');await p.locator('#pairs').selectOption('1');await click('league');
 await p.locator('#pool').setInputFiles([
  {name:'one.js',mimeType:'text/javascript',buffer:Buffer.from(players[0].code)},
  {name:'two.js',mimeType:'text/javascript',buffer:Buffer.from(players[1].code)},
  {name:'three.js',mimeType:'text/javascript',buffer:Buffer.from('function think(s){return {forward:true,yaw:s.zoneYaw||0,fire:true}}')}
 ]);
 await click('tournament');await p.waitForFunction(()=>!document.getElementById('tournament').disabled,null,{timeout:60000});
 assert.equal(await p.locator('#standings tr[data-r]').count(),3,await p.locator('#leagueInfo').textContent());
 await shot('standings');await save('saveLeague','table.json');await p.locator('#standings tr[data-r]').first().click();
 await p.locator('#modal').waitFor({state:'hidden'});
 await click('race');await p.locator('#fileA').setInputFiles({name:'stall.js',mimeType:'text/javascript',buffer:Buffer.from('function think(){for(;;){}}')});await go();
 assert((await p.locator('#progress').textContent()).includes('未完成'));
 assert.deepEqual(errors,[]);console.log('PASS: offline app, isolated workers, six cameras, seek, audit, training, recording, hung contestant, no cursor lock');
}finally{await b.close()}
