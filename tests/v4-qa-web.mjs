// Offline Edge: cycle real GPU draw resources in the acceptance build. The renderer
// and actor internals are read back without changing the user's browser profile.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {options,delivery,save,write,ledger,provenance,hash,csv,weapons,round,describe,range} from './v4-qa-lib.mjs';
import {V4_LIST} from '../src/v4/catalog.js';
const {check,warn,errors,warnings,finish}=ledger();
const file=resolve(options.page||join(delivery,'动作验收-V4.html'));
const passes=Number(options.passes||3),w=Number(options.width||960),h=Number(options.height||540);
const report={provenance:provenance(),file,htmlHash:hash(readFileSync(file)),passes,width:w,height:h,cycles:[],errors,warnings};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--disable-background-timer-throttling','--disable-background-networking','--enable-precise-memory-info']});
const context=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,offline:true,acceptDownloads:false});
const page=await context.newPage(),cdp=await context.newCDPSession(page);
page.on('pageerror',e=>errors.push(['browser',String(e.stack||e).slice(0,500)]));
page.on('console',m=>{if(m.type()==='error')errors.push(['console',m.text().slice(0,260)])});
page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(['external',r.url().slice(0,160)])});
const rows=[];
try{
  await page.goto(pathToFileURL(file).href+'?manual=1',{waitUntil:'load',timeout:120000});
  await page.waitForFunction(()=>window.v4Review?.ready,null,{timeout:90000});
  report.device=await page.evaluate(async()=>{
    const r=window.v4Review;await r.ready;
    const first=r.stats();
    return {ua:navigator.userAgent,gpu:first.gpu,gl:first.gl,actors:r.actors.length,actions:r.actions.length,weapons:r.weapons.length,initialMs:first.initialMs};
  });
  console.log(report.device);
  const memory=async()=>{
    await cdp.send('HeapProfiler.collectGarbage');
    const heap=await cdp.send('Runtime.getHeapUsage');
    const state=await page.evaluate(()=>{const r=window.v4Review,s=r.stats();return {meshes:s.memory.geometries,textures:s.memory.textures,
      programs:s.memory.programs,refs:s.assets.refs,assets:s.assets.bytes,scene:r.g.scene.children.length}});
    return {...state,heap:heap.usedSize,buffers:heap.backingStorageSize};
  };

  const steps=[];
  const risk=[0,3,5,7,14,23,28,39,43,47,59,60,79,87,110,111,112,114,115,119,129,133,161];
  // Each pass uses identical requests so a warm, bounded cache can settle.
  for(let actor=0;actor<V4_LIST.length;actor++){
    for(const [j,lod] of ['near','mid','far'].entries()){
      const clip=['Rifle_Aim','Rifle_Run','Reload'][(actor+j)%3];
      steps.push({actor,lod,clip,phase:[.31,.22,.56][j],weapon:risk[(actor*3+j)%risk.length],parts:j?[j,j,j,j,j]:null,skin:j,compare:false});
    }
    if([0,2,6].includes(actor))steps.push({actor,lod:'near',clip:'Rifle_Walk',weapon:43,phase:.52,parts:null,skin:0,compare:true});
  }
  if(options.allguns)for(let id=0;id<weapons.length;id++)steps.push({actor:0,lod:'near',clip:'Rifle_Aim',weapon:id,phase:.31,parts:null,skin:0,compare:false});
  if(options.allactions)for(let k=0;k<report.device.actions;k++)steps.push({actor:k%15,lod:'near',actionIndex:k,weapon:43,phase:.53,parts:null,skin:0,compare:false});
  steps.push({actor:0,lod:'near',clip:'Idle',weapon:43,phase:.12,parts:null,skin:0,compare:false});
  report.first=await memory();
  for(let pass=0;pass<passes;pass++){
    const before=performance.now(),first=rows.length;
    for(const option of steps){
      const reading=await page.evaluate(async({option,w,h})=>{
        const r=window.v4Review,begin=performance.now();
        if(option.actionIndex!==undefined)option.clip=r.actions[option.actionIndex].name;
        await r.configure({...option,quality:3,clean:true,width:w,height:h});
        const canvas=r.frame({phase:option.phase,clock:1,azimuth:.67,stationary:true});
        const s=r.stats(),m=r.model,switchAndDraw=performance.now()-begin;
        const snap={clip:m.pose.name,phase:m.pose.phase,actor:m.rig.entry.id,id:m.rig.gunRig.spec.id,
          lod:m.lod,refs:s.assets.refs,body:s.current.body,weaponFaces:s.current.weapon,
          draws:s.right?.calls,triangles:s.right?.triangles,ms:s.ms,switchMs:s.switchMs,switchAndDraw,
          meshes:s.memory.geometries,textures:s.memory.textures,programs:s.memory.programs,
          scene:r.g.scene.children.length,assets:s.assets.bytes,heap:s.heap,
          lost:r.screen.r.getContext().isContextLost(),width:canvas.width,height:canvas.height};
        if(option.compare){
          const a=r.model.rig.bones,b=r.original.rig.bones;
          let delta=0;
          for(const k of Object.keys(a)){
            const x=a[k].matrixWorld.elements,y=b[k].matrixWorld.elements;
            for(let i=0;i<16;i++)delta=Math.max(delta,Math.abs(x[i]-y[i]));
          }
          snap.compareDelta=delta;snap.original=s.reference.body;
        }
        return snap;
      },{option,w,h});

      rows.push({pass,request:option,compareDelta:null,original:null,...reading});
      check((option.clip==null||reading.clip===option.clip)&&Math.abs(reading.phase-option.phase)<1e-6&&reading.actor===V4_LIST[option.actor].id&&reading.id===option.weapon&&reading.lod===option.lod,'browser state',option,reading);
      check(!reading.lost&&reading.width===w&&reading.height===h&&reading.body>0,'invalid frame',option,reading);
      check(reading.refs===(option.compare?2:1),'dangling avatar reference',option,reading.refs);
      if(option.compare)check(reading.compareDelta<.0001&&reading.original>reading.body,'comparison mismatch',option,reading.compareDelta);
    }
    const cycleRows=rows.slice(first),end=await memory();
    const stats={pass,seconds:round((performance.now()-before)/1000),draws:cycleRows.length,afterGC:end,
      renderSubmitMs:describe(cycleRows.map(x=>x.ms)),configuredMs:describe(cycleRows.map(x=>x.switchMs)),
      textures:range(cycleRows.map(x=>x.textures)),meshes:range(cycleRows.map(x=>x.meshes)),
      programs:range(cycleRows.map(x=>x.programs)),scene:range(cycleRows.map(x=>x.scene))};
    report.cycles.push(stats);console.log('pass',stats);
    save('web.json',report,true);csv('web.csv',rows);
  }
  if(passes>=3){
    const a=report.cycles[1].afterGC,b=report.cycles.at(-1).afterGC;
    report.growth=Object.fromEntries(Object.keys(a).map(k=>[k,b[k]-a[k]]));
    const g=report.growth;
    warn(g.scene===0&&g.refs===0&&g.programs<=2&&g.meshes<=6&&g.textures<=6&&g.heap<16*1048576&&g.buffers<24*1048576,'check warm growth',g);
  }
  report.disposed=await page.evaluate(async()=>{
    const r=window.v4Review,model=r.model,screen=r.screen.r;
    r.dispose();await Promise.resolve();
    return {detached:!model.root.parent,hasModel:!!model.rig,textures:screen.info.memory.textures,geometries:screen.info.memory.geometries,canvasCount:document.querySelectorAll('canvas').length};
  });
  check(report.disposed.detached&&!report.disposed.hasModel,'actor not released',report.disposed);
}finally{await context.close();await browser.close();save('web.json',report,true)}
finish();
