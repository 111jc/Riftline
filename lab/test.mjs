import {background} from '../tests/background.mjs';
import assert from 'node:assert/strict';
await background(async({page,run,snap})=>{
 await run(()=>{const start=AudioBufferSourceNode.prototype.start;window.log=[];AudioBufferSourceNode.prototype.start=function(...args){log.push(this.buffer.duration);return start.apply(this,args)}});
 const tap=s=>run(s=>document.querySelector(s).click(),s);
 assert.equal(await page.locator('#styles button').count(),10);
 await snap('preview3');
 await tap('#replay');await page.waitForFunction(()=>log.some(n=>n>21&&n<22),null,{timeout:15000});
 for(let i=0;i<6;i++){
  for(let n=1;n<=5;n++){await tap('#row'+i+' button:nth-of-type('+n+')');await page.waitForTimeout(35)}
 }
 for(let i=1;i<=10;i++){await tap('#styles button:nth-of-type('+i+')');await page.waitForTimeout(45)}
 await tap('#pin');await tap('#oldTab');
 for(let n=1;n<=12;n++){await tap('#soundList button:nth-of-type('+n+')');await page.waitForTimeout(45)}
 assert(!await run(()=>log.some(n=>n>1.5&&n<1.6)));
 await tap('#gunOnly');await page.waitForTimeout(180);assert(await run(()=>log.some(n=>n>1.5&&n<1.6)));
 await tap('#flip');await tap('#triple');await page.waitForTimeout(710);assert(await run(()=>log.some(n=>n>21&&n<22)));
 console.log(await page.locator('#selected').innerText(),await run(()=>log.length));
},{file:'命中反馈试验场.html'});
