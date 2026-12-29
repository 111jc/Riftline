// Exercise only the newly extracted local static files. No platform pages.
import {background} from '../../tests/background.mjs';
import {local,pkg,build} from './serve.mjs';
import assert from 'node:assert/strict';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {writeFile} from 'node:fs/promises';
const here=dirname(fileURLToPath(import.meta.url)),work=join(here,'work'),start=join(work,'blank.html');
await writeFile(start,'<!doctype html><title>isolated local test</title>');
const srv=await local(),external=[],problems=[],result={sha256:pkg.sha256};
try{
 await background(async({page})=>{
  await page.route('**/*',route=>{
   const url=route.request().url();
   if(url.startsWith(srv.origin+'/')||url.startsWith('data:')||url.startsWith('blob:'))return route.continue();
   external.push(url);return route.abort();
  });
  page.on('pageerror',e=>{problems.push(e.message);console.log('page:',e.message.slice(0,600))});
  page.on('console',m=>{if(m.type()==='error'){problems.push(m.text());console.log('console:',m.text().slice(0,400))}});
  await page.addInitScript(()=>{
   const report=window.__audioTest={waves:[],errors:0,played:[],music:false};
   const decode=BaseAudioContext.prototype.decodeAudioData;
   BaseAudioContext.prototype.decodeAudioData=function(...args){
    const p=decode.apply(this,args);if(this instanceof AudioContext)p.then(b=>report.waves.push(+b.duration.toFixed(3)),()=>report.errors++);return p;
   };
   const trigger=AudioBufferSourceNode.prototype.start;
   AudioBufferSourceNode.prototype.start=function(...args){
    if(this.buffer&&report.played.length<500)report.played.push(+this.buffer.duration.toFixed(3));
    return trigger.apply(this,args);
   };
   const play=HTMLMediaElement.prototype.play;
   HTMLMediaElement.prototype.play=function(...args){
    this.addEventListener('playing',()=>report.music=true,{once:true});return play.apply(this,args);
   };
  });
  await page.goto(srv.origin+'/check',{waitUntil:'domcontentloaded'});
  const child=()=>page.frames().find(f=>f.url()===srv.origin+'/toy/rl400/index.html');
  for(let j=0;!child()&&j<200;j++)await page.waitForTimeout(25);
  let f=child();assert(f,'Missing local iframe');
  const run=(fn,data)=>f.evaluate(fn,data);
  const wait=(fn,timeout=30000)=>f.waitForFunction(fn,undefined,{timeout});
  const click=(act,val=null)=>run(([act,val])=>{
   const rows=[...document.querySelectorAll('button[data-act="'+act+'"]')];
   const b=rows.filter(b=>val===null||b.dataset.val===String(val)).at(-1);
   if(!b||b.disabled)throw Error('No button '+act+'/'+val);b.click();
  },[act,val]);
  const tap=code=>run(code=>{
   for(const name of ['keydown','keyup'])document.dispatchEvent(new KeyboardEvent(name,{code,cancelable:true,bubbles:true}));
  },code);
  const snap=async name=>page.screenshot({path:join(work,name+'.jpg'),quality:90});
  const noInputs=async()=>assert(await run(()=>!!window.__RIFTLINE_NO_CAPTURE__&&window.captureAttempts.length===0&&!document.pointerLockElement));
  const ready=async()=>{
   await wait(()=>document.querySelector('#world')&&!document.getElementById('hud').hidden&&document.getElementById('screen').hidden,100000);
   await page.waitForTimeout(350);
   return run(()=>{
    const gl=document.getElementById('world').getContext('webgl2');
    if(!gl||gl.isContextLost())throw Error('No gameplay WebGL2 context');
    return [gl.drawingBufferWidth,gl.drawingBufferHeight];
   });
  };
  const saved=()=>run(()=>JSON.parse(localStorage.getItem('riftline.local.v1')));
  const cp=()=>run(()=>JSON.parse(localStorage.getItem('riftline.checkpoint.1')));
  await wait(()=>document.querySelector('.lobby'),25000);
  result.version=await run(()=>document.querySelector('meta[name="riftline-version"]').content);
  assert.equal(result.version,'4.0.0');assert(await run(()=>typeof window.dev==='undefined'&&!document.querySelector('a[href],[data-act=quit],[data-act=updates]')));
  console.log('Loaded production',result.version,'in local sandbox');
  await snap('lobby');
  await click('credits');await wait(()=>document.getElementById('toyLegal').textContent.includes('RetroFleshed'));
  assert(await run(()=>document.getElementById('toyLegal').textContent.includes('MITNC-1.0')));await click('close');
  await click('wallet');assert(await run(()=>!/[¥￥]|充值/.test(document.getElementById('dialog').innerText)));
  await click('topup',6);await click('confirm',6);
  result.coins=(await saved()).coins;assert.equal(result.coins,1200);
  await click('settings');await click('quality',3);await click('feedback');
  await wait(()=>window.__audioTest.waves.length>=6,15000);
  await click('mixEvent',0);await click('mixGun',0);await click('mixOnce',0);
  await wait(()=>window.__audioTest.played.includes(21.6)&&window.__audioTest.played.includes(1.51),7000);
  await click('mixBurst');await page.waitForTimeout(980);
  result.audio=await run(()=>window.__audioTest);
  console.log('Audio',result.audio.waves,result.audio.errors,result.audio.music,result.audio.played.length);
  assert.equal(result.audio.errors,0);assert(result.audio.music);
  assert(result.audio.waves.includes(21.6)&&result.audio.played.length>0);
  await click('close');await click('close');
  await click('armory');
  result.guns=0;
  for(let i=0;i<9;i++){
   await click('family',i);
   result.guns+=await run(()=>document.querySelectorAll('[data-act=weapon]').length);
  }
  assert.equal(result.guns,164);await click('blades');
  result.melee=await run(()=>document.querySelectorAll('[data-act=blade]').length);
  assert.equal(result.melee,10);await click('home');await click('mode',3);await click('zones');
  result.maps=await run(()=>document.querySelectorAll('[data-act=map]').length);assert.equal(result.maps,8);
  await click('map',7);assert.equal((await saved()).map,7);
  await click('play');result.draw=await ready();
  await snap('training');await tap('F2');
  await wait(()=>document.querySelectorAll('[data-act=trainGun]').length===164);
  await wait(()=>[...document.querySelectorAll('#rangeCards img')].every(n=>n.complete&&n.naturalWidth>0));
  await click('trainGun',111);await page.waitForTimeout(850);
  await tap('Escape');await click('saveLeave');await wait(()=>document.querySelector('[data-act=continueRun]'));
  const initial=await cp();assert.equal(initial.map,7);assert.equal(initial.active,111);
  console.log('Map and training ready',result.maps,result.guns,result.melee,initial.active);
  await noInputs();
  await page.reload({waitUntil:'domcontentloaded'});
  for(let j=0;!child()&&j<200;j++)await page.waitForTimeout(25);
  f=child();assert(f);await wait(()=>document.querySelector('[data-act=continueRun]'));
  assert.equal((await saved()).coins,1200);
  assert.equal((await saved()).quality,3);
  await click('continueRun');result.restoredDraw=await ready();
  await tap('Escape');await click('saveLeave');await wait(()=>document.querySelector('.lobby'));
  const restored=await cp();
  assert.equal(restored.active,111);assert.equal(restored.map,7);assert.equal(restored.mode,3);
  assert(restored.scalar.time>=initial.scalar.time);result.restored={map:restored.map,mode:restored.mode,weapon:restored.active};
  console.log('Restored',result.restored);
  // Decode the remaining optional hit variants without playing or saving them.
  result.banks=await run(async names=>{
   const c=new OfflineAudioContext(1,1,32000);const durations=[];
   for(const n of names){
    const b=await c.decodeAudioData(await (await fetch('./'+n)).arrayBuffer());
    durations.push(+b.duration.toFixed(3));
   }
   return durations;
  },Object.keys(build.files).filter(n=>n.endsWith('.flac')));
  assert.equal(result.banks.length,13);assert(result.banks.every(d=>d===21.6||d===19.8));
  result.images=await run(async names=>{
   let pixels=0;
   for(const n of names){
    const image=await createImageBitmap(await (await fetch('./'+n)).blob());
    pixels+=image.width*image.height;image.close();
   }
   return {decoded:names.length,pixels};
  },Object.keys(build.files).filter(n=>n.startsWith('images/')));
  assert.equal(result.images.decoded,Object.keys(build.files).filter(n=>n.startsWith('images/')).length);
  await noInputs();
  assert.deepEqual(problems,[]);assert.deepEqual(srv.missing,[]);assert.deepEqual(external,[]);
  result.requestedFiles=srv.seen.size;
  assert.equal(result.requestedFiles,pkg.files,'A packaged file was never requested');
  assert(Object.keys(build.files).filter(n=>n.endsWith('.bin')).every(n=>srv.seen.has(n)));
  result.browser=await run(()=>navigator.userAgent);
 },{file:start,width:1280,height:720});
 result.passed=true;result.missing=srv.missing;result.externalRequests=external;result.captureAttempts=0;
 await writeFile(join(work,'smoke.json'),JSON.stringify(result,null,2));
 console.log('Passed local sandboxed static game. No external requests.');
}finally{srv.close()}

