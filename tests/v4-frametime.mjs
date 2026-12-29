// Measure presented offline matches. Count the HUD clear at the end of a
// real scene draw, not video frames, simulated ticks or unconstrained rAFs.
import {chromium} from 'playwright-core';
import {mkdir,writeFile,readFile,stat} from 'node:fs/promises';
import {cpus,totalmem} from 'node:os';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const file=resolve(process.argv[2]||'断层行动.html'),label=process.argv[3]||'v4';
const dir='tests/v4-output/lead/perf';
await mkdir(dir,{recursive:true});
const width=Number(process.env.WIDTH||1280),height=Number(process.env.HEIGHT||720);
const items=process.argv.slice(4).length?process.argv.slice(4):['4,1,8','4,3,8','7,2,6'];
const data={file,label,width,height,cpu:cpus()[0].model,logical:cpus().length,ram:totalmem(),
 bytes:(await stat(file)).size,sha256:createHash('sha256').update(await readFile(file)).digest('hex'),results:[],errors:[]};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--mute-audio',
 '--disable-background-networking','--disable-background-timer-throttling','--enable-precise-memory-info']});
data.browser=browser.version();
const clock=()=>performance.now();
try{
 for(const item of items){
  const [map,quality,teamSize]=item.split(',').map(Number);
  const p=await browser.newPage({viewport:{width,height},offline:true});
  p.on('pageerror',e=>data.errors.push(e.stack?.slice(0,1400)));
  p.on('console',m=>{if(m.type()==='error')data.errors.push(m.text().slice(0,520))});
  await p.addInitScript(config=>{
   window.__RIFTLINE_NO_CAPTURE__=true;
   const times=window.presentationTimes=[],steps=window.entryStages=[];
   const clear=CanvasRenderingContext2D.prototype.clearRect;
   CanvasRenderingContext2D.prototype.clearRect=function(x,y,w,h){
    if(this.canvas.id==='hud'&&!this.canvas.hidden)times.push(performance.now());
    return clear.call(this,x,y,w,h);
   };
   const observer=new MutationObserver(()=>{
    const label=document.getElementById('loadLabel')?.textContent;
    if(label&&label!==steps.at(-1)?.label)steps.push({label,t:performance.now()});
   });
   observer.observe(document,{childList:true,subtree:true,characterData:true});
   if(location.protocol==='file:')localStorage.setItem('riftline.local.v1',JSON.stringify(config));
   let seed=84251617;
   Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  },{mode:4,map,teamSize,actor:0,level:2,primary:43,secondary:5,quality,
     showFps:1,autoScale:0,resolution:100,hints:0,music:0,sound:0,teamGoal:60,limit:1});
  const start=clock();
  await p.goto(pathToFileURL(file).href,{timeout:120000});
  await p.waitForSelector('[data-act="play"]');
  assert.equal(await p.evaluate(()=>typeof window.dev),'undefined');
  const entering=clock();
  await p.locator('[data-act="play"]').first().click();
  await p.waitForFunction(()=>document.getElementById('screen').hidden&&!document.getElementById('world').hidden,null,{timeout:150000});
  const live=clock();
  const meta=await p.evaluate(()=>{
   const canvas=document.getElementById('world'),gl=canvas.getContext('webgl2');
   const ext=gl.getExtension('WEBGL_debug_renderer_info');
   return {gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'WebGL2',width:canvas.width,height:canvas.height,
     online:navigator.onLine,stages:window.entryStages,heapBefore:performance.memory.usedJSHeapSize};
  });
  await p.waitForTimeout(1800);
  await p.evaluate(()=>{presentationTimes.length=0});
  await p.keyboard.down('w');await p.keyboard.down('Shift');
  await p.waitForTimeout(1750);await p.keyboard.up('Shift');
  await p.mouse.move(width/2,height/2);
  await p.mouse.down();await p.waitForTimeout(1950);await p.mouse.up();
  await p.keyboard.up('w');await p.keyboard.press('r');await p.waitForTimeout(1700);
  await p.keyboard.press('x');await p.keyboard.down('d');await p.waitForTimeout(1150);
  await p.keyboard.up('d');await p.waitForTimeout(1500);
  const {stamps,heapAfter}=await p.evaluate(()=>({stamps:presentationTimes.slice(),heapAfter:performance.memory.usedJSHeapSize}));
  assert(stamps.length>30&&meta.online===false);
  const times=stamps.slice(1).map((v,i)=>v-stamps[i]).sort((a,b)=>a-b);
  const ms=q=>+times[Math.floor((times.length-1)*q)].toFixed(2);
  const fps=+(1000*times.length/(stamps.at(-1)-stamps[0])).toFixed(2);
  data.results.push({map,quality,teamSize,...meta,heapAfter,lobbyMs:Math.round(entering-start),
    entryMs:Math.round(live-entering),fps,p50:ms(.5),p95:ms(.95),p99:ms(.99),max:ms(1),times});
  console.log(label,item,meta.width,meta.height,'fps',fps,'p95 ms',ms(.95));
  await p.close();
 }
 assert.deepEqual(data.errors,[]);
}finally{
 await browser.close();
 await writeFile(join(dir,label+'.json'),JSON.stringify(data,null,2));
}
