import assert from 'node:assert/strict';
import {background} from './background.mjs';
await background(async({run,page})=>{
 const n=await run(async()=>{
  let total=0;
  for(const tab of Array.from(document.querySelectorAll('nav button'),b=>b.textContent)){
   Array.from(document.querySelectorAll('nav button')).find(b=>b.textContent===tab).click();
   const options=[...document.querySelectorAll('.choice button')].map(b=>b.textContent);
   for(const label of options){
    Array.from(document.querySelectorAll('.choice button')).find(b=>b.textContent===label).click();
    const a=document.querySelector('#a'),b=document.querySelector('#b');
    await Promise.all([a.decode(),b.decode()]);
    if(a.naturalWidth!==b.naturalWidth||a.naturalHeight!==b.naturalHeight||a.naturalWidth<620)throw Error(label);
    for(const pos of [0,50,100]){
     document.querySelector('[data-at="'+pos+'"]').click();
     if(document.querySelector('#slider').value!==String(pos))throw Error('split');
    }
    total++;
   }
  }
  document.querySelector('nav button').click();
  return total
 });
 const hasPair=await run(()=>!!document.querySelector('#duel'));
 assert.equal(n,hasPair?21:18);
 if(hasPair){
  await run(async()=>{
   const section=document.getElementById('duel'),video=section.querySelector('video');
   section.open=true;
   await video.play();
  });
  await page.waitForFunction(()=>document.querySelector('#duel video').currentTime>.16);
  assert.equal(await run(()=>{const video=document.querySelector('#duel video');video.pause();return video.videoWidth}),1600);
  await run(()=>document.getElementById('duel').open=false);
 }
 await page.screenshot({path:'tests/v3/report.jpg',quality:91});
 console.log(n,'pairs and all slider controls verified');
},{file:'dist/实机对比.html',width:1230,height:880});