import {chromium} from 'playwright-core';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdir} from 'node:fs/promises';
const width=Number(process.argv[2]||1440),ver=process.argv[3]||'one';
const browser=await chromium.launch({channel:'msedge',headless:true});
const p=await browser.newPage({viewport:{width,height:Math.round(width*.5625)}});
const path='tests/grades/'+ver;
const bad=[];
p.on('console',m=>{if(m.type()==='error'||m.type()==='warning'){console.log(m.type(),m.text().slice(0,1300));if(m.type()==='error')bad.push(m.text())}});
p.on('pageerror',e=>{console.log(e.stack);bad.push(e.message)});
await mkdir(path,{recursive:true});
const wait=t=>p.waitForTimeout(t);
const shot=async n=>p.screenshot({path:path+'/'+n+'.jpg',quality:96});
try{
 await p.goto(pathToFileURL(resolve('tests/debug.html')).href);
 for(const i of [0,1]){
  await p.evaluate(i=>{dev.frozen=false;dev.menu();Object.assign(dev.p,{mode:0,map:i,quality:5,sound:0,music:0,hints:0,showFps:0,autoScale:0});dev.menu()},i);
  await p.click('[data-act=play]');
  await p.waitForFunction(()=>dev.g&&!dev.loading,null,{timeout:50000});
  await p.evaluate(()=>{dev.frozen=true;window.g=dev.g;window.s=dev.screen;dev.step(24)});
  for(let q of [5,1,0,2,3,4,5]){
   const info=await p.evaluate(q=>{dev.p.quality=q;dev.step(3);return [s.width,s.height,s.calls,s.tris,s.r.info.memory.textures]},q);
   await wait(65);console.log('grade',i,q,info);await shot('g'+i+'-'+q);
   if(bad.length)throw Error('WebGL errors');
  }
  const sites=i?[[3,0,35,-.22,-.115],[-12,0,39,.73,-.14],[3,16,13,-.52,-.42]]:[[-6,0,45,.67,-.12],[5,0,36,-.63,0],[3,17,33,.16,-.38]];
  for(let j=0;j<sites.length;j++){
   await p.evaluate(([x,y,z,yaw,pitch])=>{g.pos.set(x,y,z);g.prevY=y;g.yaw=yaw;g.pitch=pitch;dev.step(5)},sites[j]);
   await wait(95);await shot('g'+i+'-view'+j)
  }
  await p.evaluate(()=>{document.exitPointerLock();dev.menu()})
 }
 console.log('quality test passed')
}finally{await browser.close()}
