import {background} from './background.mjs';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('tests/v3',{recursive:true});
await background(async({page,run,action:a,snap})=>{
 const monitor=()=>run(()=>{
  window.stats={osc:0,buff:[]};
  const old=AudioBufferSourceNode.prototype.start,osc=OscillatorNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(...args){stats.buff.push([this.buffer.duration,...args.slice(1)]);return old.apply(this,args)};
  OscillatorNode.prototype.start=function(...args){stats.osc++;return osc.apply(this,args)};
 });
 await monitor();await a('settings');await snap('settings3');await a('feedback');await snap('mix');
 const summary=()=>page.locator('.mixSummary strong').innerText();
 assert.equal(await summary(),'C3SSOOO + V01 · 短尾');
 await run(()=>{stats.buff=[];stats.osc=0});
 await a('mixOnce');await page.waitForTimeout(100);
 const c3=await run(()=>stats.buff);
 assert(c3.some(row=>Math.abs(row[0]-21.6)<.003&&row[1]===0));
 await a('mixAll');await page.waitForTimeout(5980);
 const mix=await run(()=>stats);
 console.log('Default sequence',mix.osc,mix.buff.length);
 assert(mix.osc>12&&!mix.buff.some(row=>Math.abs(row[0]-1.50958)<.001));
 for(let n=0;n<6;n++){
  await a('mixEvent',n);
  await a('mixSound',n);
 }
 await a('mixTail',2);await a('mixVisual',5);
 await run(async()=>{
  const field=document.getElementById('mixFile'),dt=new DataTransfer();
  const samples=new Int16Array(1244);
  const h=new DataView(samples.buffer);
  const txt=(o,t)=>{for(const [i,x] of [...t].entries())h.setUint8(o+i,x.charCodeAt(0))};
  txt(0,'RIFF');h.setUint32(4,h.byteLength-8,true);txt(8,'WAVEfmt ');h.setUint32(16,16,true);
  h.setUint16(20,1,true);h.setUint16(22,1,true);h.setUint32(24,24000,true);h.setUint32(28,48000,true);h.setUint16(32,2,true);h.setUint16(34,16,true);
  txt(36,'data');h.setUint32(40,h.byteLength-44,true);samples[154]=16000;
  dt.items.add(new File([samples.buffer],'test.wav',{type:'audio/wav'}));field.files=dt.files;field.dispatchEvent(new Event('change',{bubbles:true}));
 });
 await page.waitForFunction(()=>dev.p.feedback.slots[5]===16,null,{timeout:7000});
 await page.reload();await monitor();await a('settings');await a('feedback');
 assert.deepEqual(await run(()=>dev.p.feedback.slots),[0,1,2,3,4,16]);
 assert((await summary()).includes('V06 · 长尾'));
 await a('mixEvent',5);await a('mixClear');await a('mixFactory');
 assert.equal(await summary(),'C3SSOOO + V01 · 短尾');
 await a('mixEvent',1);
 for(const code of [6,10,15]){
  await run(()=>stats.buff=[]);
  await run(code=>{const s=document.querySelector('#mixOther');s.value=code;s.dispatchEvent(new Event('change',{bubbles:true}))},code);
  await page.waitForFunction(()=>stats.buff.some(x=>Math.abs(x[0]-19.8)<.003),null,{timeout:7000});
 }
 await a('mixFactory');await a('close');await a('close');
 assert.equal(await run(()=>dev.p.feedback.volume),100);
 console.log('Audio selection, import, retention, erase and factory recall passed.');
})

