import {chromium} from 'playwright-core';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'msedge',headless:true});
const p=await browser.newPage({viewport:{width:3840,height:2160}});
const errors=[],result=[];
p.on('pageerror',e=>{console.log(e.stack);errors.push(e.message)});
p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,1200));errors.push(m.text())}});
await mkdir('tests/final',{recursive:true});
try{
 await p.goto(pathToFileURL(resolve('tests/debug.html')).href);
 for(const map of [0,1]){
  await p.evaluate(map=>{dev.frozen=false;dev.menu();Object.assign(dev.p,{map,quality:1,autoScale:1,mode:3,hints:0,showFps:1});dev.menu()},map);
  await p.click('[data-act=play]');
  await p.waitForFunction(()=>dev.g&&!dev.loading,null,{timeout:90000});
  const detail=[];
  for(const q of [0,1,2,3,4,5,6]){
   const m=await p.evaluate(async q=>{
    const g=dev.g,r=dev.screen,inp=dev.inp;
    dev.frozen=true;
    Object.assign(dev.p,{quality:Math.min(q,5),autoScale:+(q!==6),resolution:100});
    g.pos.set(0,0,57);g.prevY=0;g.yaw=0;g.pitch=-.035;g.velocity.set(0,0,0);g.time=0;
    g.ammo.ammo=30;g.ammo.stock=150;g.reload=0;
    g.director.units.forEach((e,i)=>g.director.spawn(e,g.field.enemies[Math.floor(i*g.field.enemies.length/g.director.units.length)]));
    r.configure(g);
    await g.field.ready;
    dev.step(2);
    const samples=[];
    await new Promise(resolve=>{
     let elapsed=-3,stage=-1;
     dev.measure=(now,dt,g,s)=>{
      const phase=Math.floor(elapsed/4);
      if(elapsed>=8){
       dev.measure=null;inp.reset();dev.frozen=true;resolve();return
      }
      if(phase!==stage&&phase>=0){
       stage=phase;inp.down.clear();inp.fire=false;
       if(stage===0){inp.down.add('KeyW')}
       if(stage===1){inp.fire=true;inp.once.add('Digit4')}
      }
      if(elapsed>=0){
       samples.push([Number((dt*1000).toFixed(2)),s.width,s.height,s.calls,s.tris]);
       g.yaw=.31*Math.sin(elapsed*1.6)
      }
      elapsed+=dt;
     };
     dev.frozen=false;
    });
    return {samples,gpu:r.gpu,quality:r.grade.name,mem:r.r.info.memory.textures};
   },q);
   const ms=m.samples.map(a=>a[0]).sort((a,b)=>a-b);
   const size=m.samples.map(a=>a[1]);
   const summary={map,q,quality:m.quality,fps:+(ms.length*1000/ms.reduce((a,b)=>a+b,0)).toFixed(1),p95:ms[Math.floor(ms.length*.95)],p99:ms[Math.floor(ms.length*.99)],max:ms.at(-1),minWidth:Math.min(...size),maxWidth:Math.max(...size),textures:m.mem};
   console.log(JSON.stringify(summary));result.push({...summary,...m});
   await writeFile('tests/final/runs.json',JSON.stringify(result));
   if([1,3,5,6].includes(q)){
    await p.evaluate(()=>{const g=dev.g;dev.inp.reset();g.pos.set(0,0,57);g.prevY=0;g.velocity.set(0,0,0);g.pitch=-.035;g.yaw=0;g.reload=0;g.ammo.ammo=30;dev.step(10)});
    await p.screenshot({path:'tests/final/'+map+'-'+q+'.jpg',quality:92,timeout:30000})
   }
   assert.equal(errors.length,0);
  }
  await p.evaluate(()=>{document.exitPointerLock();dev.menu();dev.frozen=false});
 }
 console.log('All presets tested at 3840 x 2160, errors',errors.length);
}finally{await browser.close()}
