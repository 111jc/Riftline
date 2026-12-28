import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
await mkdir('tests/v2',{recursive:true});
const b=await chromium.launch({channel:'msedge',headless:true});
const p=await b.newPage({viewport:{width:3840,height:2160}});
const measurements=[],errors=[];
p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
p.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID')){errors.push(m.text().slice(0,350));console.log(errors.at(-1))}});
try{
 await p.goto(pathToFileURL(resolve('tests/debug.html')).href,{timeout:75000});
 for(const [map,mode,q] of [[4,4,3],[5,8,3],[2,5,3],[3,7,3],[4,4,1],[2,5,1]]){
  await p.evaluate(([map,mode,q])=>{dev.frozen=false;dev.menu();Object.assign(dev.p,{map,mode,quality:q,level:2,teamSize:8,resolution:100,autoScale:1,sound:35,showFps:1,hints:0});dev.menu()},[map,mode,q]);
  await p.click('[data-act=play]');await p.waitForFunction(()=>dev.g&&!dev.loading,null,{timeout:78000});
  const data=await p.evaluate(async ()=>{
   const g=dev.g,s=dev.screen,m=[],inp=dev.inp;let start=null,prior,thrown=false,grenade=false;
   await new Promise(resolve=>{
    dev.measure=(now,raw)=>{
     if(!start)start=now;const t=(now-start)/1000;
     if(t>=3)m.push([now-prior,s.width,s.height,s.calls,s.tris,g.director.alive]);
     prior=now;
     if(t>=15||g.end){dev.measure=null;dev.frozen=true;inp.reset();resolve();return}
     if(t>=2&&t<6)inp.down.add('KeyW');else inp.down.clear();
     if(t>5&&!thrown){inp.once.add('Digit6');thrown=true}
     if(t>9&&!grenade){inp.once.add('Digit4');grenade=true}
     inp.fire=t>7&&t<13;g.yaw=Math.sin(t*.94)*.53;
    }
   });
   document.exitPointerLock();return {m,gpu:s.gpu,name:g.field.name,quality:s.grade.name}
  });
  const x=data.m.map(a=>a[0]).sort((a,b)=>a-b),widths=data.m.map(a=>a[1]);
  const stats={map,mode,q,name:data.name,quality:data.quality,fps:+(1000*x.length/x.reduce((a,b)=>a+b,0)).toFixed(1),p95:+x[Math.floor(x.length*.95)].toFixed(2),p99:+x[Math.floor(x.length*.99)].toFixed(2),max:+x.at(-1).toFixed(1),min:Math.min(...widths),width:Math.max(...widths)};
  measurements.push({...stats,...data});console.log(JSON.stringify(stats));
  await writeFile('tests/v2/performance.json',JSON.stringify(measurements));assert(!errors.length)
 }
}finally{await b.close()}
