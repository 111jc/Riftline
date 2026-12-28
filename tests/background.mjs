import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
export async function background(fn,{file='tests/debug.html',width=1440,height=810}={}){
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-background-networking','--mute-audio','--autoplay-policy=no-user-gesture-required']});
 const errors=[];
 try{
  const page=await browser.newPage({viewport:{width,height}});
  page.on('pageerror',e=>errors.push(e.stack));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,440))});
  await page.addInitScript(()=>{
   window.__RIFTLINE_NO_CAPTURE__=true;
   window.captureAttempts=[];
   for(const key of ['requestPointerLock','setPointerCapture','requestFullscreen']){
    Object.defineProperty(Element.prototype,key,{value(){window.captureAttempts.push(key);return Promise.resolve()}});
   }
   window.focus=()=>{window.captureAttempts.push('focus')};
  });
  await page.goto(pathToFileURL(resolve(file)).href);
  const run=(f,v)=>page.evaluate(f,v);
  const action=async(name,value)=>run(([act,val])=>{
   const btn=[...document.querySelectorAll('[data-act="'+act+'"]')].filter(n=>val===null||n.dataset.val===String(val)).at(-1);
   if(!btn||btn.disabled)throw Error('Unavailable '+act+' '+val);
   btn.click();
  },[name,value??null]);
  const snap=async name=>{await page.waitForTimeout(350);await page.screenshot({path:'tests/v3/'+name+'.jpg',quality:94})};
  await fn({page,run,action,snap});
  assert.deepEqual(await run(()=>window.captureAttempts),[]);
  assert(await run(()=>!document.pointerLockElement));
  assert.deepEqual(errors,[]);
  console.log('No focus or pointer capture attempts.');
 }finally{await browser.close()}
}

