import {chromium} from 'playwright-core';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const folder=resolve(process.env.V4_FRAMES||'tests/v4-output/assets/final');
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--enable-precise-memory-info','--js-flags=--expose-gc']});
try{
  const page=await browser.newPage({offline:true,viewport:{width:640,height:480}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(join(folder,'control.html')).href);
  const cycles=[];
  for(let i=0;i<24;i++){
    const result=await page.evaluate(async i=>{
      const a=window.assetsAudit,t=performance.now();
      for(const lod of ['far','mid','near','original']){
        for(const base of ['M01','OP01','OP05'])await a.record({base,lod,w:320,h:384,clip:'RunLeft',phase:(.13*i)%1});
      }
      const memoryBefore={...a.renderer.info.memory},refs=a.v4Stats().refs;
      const {after,memory}=a.clear();
      await new Promise(r=>requestAnimationFrame(r));
      globalThis.gc?.();await new Promise(r=>requestAnimationFrame(r));
      globalThis.gc?.();
      return {memoryBefore,refs,after,memory,elapsed:performance.now()-t,heap:performance.memory?.usedJSHeapSize};
    },i);
    result.heap=await page.evaluate(async()=>{
      await new Promise(r=>requestAnimationFrame(r));
      globalThis.gc?.();
      return performance.memory?.usedJSHeapSize;
    });
    cycles.push(result);
    console.log(i,result.refs,result.memoryBefore,result.memory,result.heap);
    assert.equal(result.refs,12);
    assert.equal(result.after.bytes,0);
    assert.equal(result.after.refs,0);
  }
  await writeFile(join(folder,'lifetime.json'),JSON.stringify({cycles,errors},null,2));
  for(const r of cycles)assert.deepEqual(r.memory,cycles[0].memory);
  assert.equal(errors.length,0);
}finally{await browser.close()}

