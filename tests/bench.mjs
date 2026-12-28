import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {writeFile,mkdir} from 'node:fs/promises';
const browser=await chromium.launch({channel:'msedge',headless:true});
const width=Number(process.argv[2]||1920),quality=Number(process.argv[3]??1),trial=process.argv[4]||'today';
const p=await browser.newPage({viewport:{width,height:Math.round(width*9/16)}});
await mkdir('tests/out',{recursive:true});
const result={width,quality,trial,scenes:[]};
p.on('pageerror',e=>console.log(e.stack));p.on('console',m=>{if(m.type()==='error')console.log('FAIL',m.text().slice(0,340))});
try{
 await p.goto(pathToFileURL(resolve('tests/debug.html')).href);
 for(const i of [0,1]){
  await p.evaluate(([i,q])=>{Object.assign(dev.p,{quality:q,map:i,mode:3,showFps:1,hints:0,autoScale:1});dev.menu()},[i,quality]);
  let now=Date.now();await p.click('[data-act=play]');await p.waitForFunction(()=>window.dev?.g&&!dev.loading,null,{timeout:35000});
  const load=Date.now()-now;await p.waitForTimeout(2800);
  const data=await p.evaluate(async()=>{
   const result={gpu:dev.screen.gpu,samples:[]};
   await new Promise(resolve=>{
    let time=0,stage=-1;
    dev.measure=(now,dt,g,r)=>{
     const cur=Math.floor(time/5);
     if(cur===4){dev.measure=null;dev.inp.reset();resolve();return}
     const {inp}=dev;
     if(cur!==stage){
      stage=cur;
      if(cur===1)inp.down.add('KeyW');
      if(cur===2){inp.down.clear();inp.fire=true;inp.once.add('Digit4');}
      if(cur===3){inp.fire=false;g.pos.copy(g.fleet.cars[2].pos);g.car=g.fleet.cars[2];g.pitch=-.54;inp.down.add('Space');inp.down.add('KeyW')}
     }
     if(cur===1)g.yaw=.39*Math.sin(time*2);
     if(cur===2)g.yaw=Math.sin(time*3)*.48;
     if(cur===3)g.yaw+=dt*.28;
     result.samples.push([cur,Math.round(dt*10000)/10,r.width,r.height,r.calls,r.tris]);
     time+=dt;
    }
   });
   return result;
  });
  const report={id:i,load,seconds:data.samples.reduce((a,t)=>a+t[1],0)/1000,phases:[]};
  result.gpu=data.gpu;
  for(const phase of [0,1,2,3,'all']){
   const timings=data.samples.filter(s=>s[0]===phase||phase==='all');
   const ms=timings.map(s=>s[1]).sort((a,b)=>a-b);
   const mean=ms.reduce((a,t)=>a+t,0)/ms.length;
   const values={phase,fps:+(1000/mean).toFixed(1),p50:ms[Math.floor(ms.length*.5)],p95:ms[Math.floor(ms.length*.95)],p99:ms[Math.floor(ms.length*.99)],max:ms.at(-1),over50ms:ms.filter(t=>t>50).length,range:[Math.min(...timings.map(s=>s[2])),Math.max(...timings.map(s=>s[2]))]};
   report.phases.push(values)
  }
  console.log(JSON.stringify(report));result.scenes.push({...report,samples:data.samples});
  await p.evaluate(()=>{document.exitPointerLock();dev.menu()});
 }
 await writeFile('tests/out/bench-'+width+'-'+quality+'-'+trial+'.json',JSON.stringify(result));
}finally{await browser.close()}

