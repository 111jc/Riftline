import {background} from './background.mjs';
import {startHost} from '../server/host.mjs';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const options={width:896,height:504};
function warnings(page){
 const records=[];
 page.on('console',m=>{
   if(/INVALID_OPERATION|GL_INVALID|not belong|context lost|context restored/i.test(m.text())){
     console.log(m.type(),m.text().slice(0,170));records.push(m.text());
   }
 });
 return ()=>assert.equal(records.some(v=>/INVALID_OPERATION|GL_INVALID|not belong/i.test(v)),false);
}
if(!process.argv.includes('--arena-only'))await background(async({page,run})=>{
 const check=warnings(page);
 page.setDefaultTimeout(90000);
 await page.waitForFunction(()=>window.dev&&dev.p);
 const menu=await run(()=>({page:dev.page,layout:document.getElementById('screen').innerText.length}));
 console.log('Main entry',menu);assert(menu.layout>20);
 await run(async()=>{
   Object.assign(dev.p,{quality:3,autoScale:0,mode:3,map:6,hints:0,showFps:0});
   dev.menu();await dev.play();
 });
 await page.waitForFunction(()=>dev.g&&!dev.loading);
 const before=await run(()=>{
   const g=dev.g;
   g.hp=71;
   g.field.blast(g.pos.clone().set(-20,2.1,41),5.6,239);
   return {map:g.map,broken:g.field.boxes.filter(v=>v.dead).length};
 });
 for(const q of [3,5]){
  const start=await run(async q=>{
   const g=dev.g;
   if(dev.paused)dev.togglePause();
   dev.p.quality=q;dev.screen.configure(g);await g.field.ready;dev.step();
   const gl=dev.screen.r.getContext();
   const ext=gl.getExtension('WEBGL_lose_context');
   const result={quality:dev.screen.quality,code:gl.getError()};
   window.contextExercise=ext;ext.loseContext();return result;
  },q);
  assert.equal(start.code,0);
  await page.waitForFunction(()=>dev.paused&&document.getElementById('dialog').innerText.includes('显卡连接中断'));
  await run(()=>window.contextExercise.restoreContext());
  await page.waitForFunction(()=>document.querySelector('[data-act=resume]')&&dev.screen.quality<=1);
  const after=await run(()=>{
   const gl=dev.screen.r.getContext(),g=dev.g;
   const state={quality:dev.screen.quality,code:gl.getError(),lost:gl.isContextLost(),map:g.map,
     broken:g.field.boxes.filter(v=>v.dead).length};
   dev.step();state.next=gl.getError();return state;
  });
  console.log('Main reset',start,after);
  assert.equal(after.code,0);assert.equal(after.next,0);assert(!after.lost);assert(after.quality<=1);
  assert.equal(before.map,after.map);assert.equal(before.broken,after.broken);
 }
 check();
},{...options,file:'tests/debug.html'});

if(!process.argv.includes('--main-only')){
 await mkdir('tests/v3',{recursive:true});await writeFile('tests/v3/entry-empty.html','<!doctype html>');
 const host=await startHost({mode:4,map:4,teamSize:2,html:await readFile('tests/arena-debug.html')});
 try{
  await background(async({page,run})=>{
   const check=warnings(page);
   page.setDefaultTimeout(90000);
   await page.goto(host.origin+'/#seat='+host.issueTicket(),{waitUntil:'load'});
   await page.waitForFunction(()=>document.getElementById('join')?.onclick);
   const title=await run(()=>{
      const title=document.querySelector('h1').textContent;
      document.getElementById('quality').value='2';
      document.getElementById('join').onclick();return title;
   });
   await page.waitForFunction(()=>window.riftTest?.game&&riftTest.session.last);
   const state=await run(()=>{
     const gl=document.getElementById('world').getContext('webgl2');
     const result={code:gl.getError(),map:riftTest.game.map,players:riftTest.session.last.scoreboard.length};
     gl.getExtension('WEBGL_lose_context').loseContext();return result;
   });
   await page.waitForFunction(()=>document.querySelector('h1')?.textContent.includes('显示设备已断开'));
   const end=await run(()=>({title:document.querySelector('h1').textContent,hidden:document.getElementById('world').hidden}));
   assert.equal(state.code,0);assert(state.players===1&&end.hidden);
   console.log('Arena entry',title,state,end);check();
  },{...options,file:'tests/v3/entry-empty.html'});
 }finally{await host.close()}
}

