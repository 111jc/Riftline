import {cpus,platform} from 'node:os';
import {digest} from './glb.mjs';
import {chromium} from 'playwright-core';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const directory=resolve(process.env.V4_FIELD||'tests/v4-output/assets/field-final');
await mkdir(directory,{recursive:true});
const pagePath=process.env.V4_REVIEW||'D:/断层行动/V4实机验收/动作验收.html';
const manifest=JSON.parse(await readFile('assets/v4/manifest.json','utf8'));
const pageHash=digest(await readFile(pagePath)),machine={platform:platform(),cpu:cpus()[0].model,logical:cpus().length};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--disable-background-timer-throttling','--enable-precise-memory-info']});
try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,300));});
  await page.goto(pathToFileURL(resolve(pagePath)).href+'?manual=1');
  await page.evaluate(()=>window.v4Review.ready);
  const boot=await page.evaluate(()=>v4Review.stats());
  if(boot.assets.layers.find(x=>x.lod==='near')?.glbBytes!==manifest.tiers.near.bytes)throw Error('Rebuild inspection page with latest GLBs');
  const report={pagePath,pageHash,machine,browser:browser.version(),boot,errors,runs:[]};
  console.log(boot.gpu,'initial ms',boot.initialMs);
  const tiers=['original','near','mid','far'];
  const repeat=Number(process.env.V4_REPEAT||3);
  const frames=Number(process.env.V4_SAMPLES||40);
  for(const count of [1,8])for(let pass=0;pass<repeat;pass++){
    for(const lod of pass%2?tiers.slice().reverse():tiers){
      const {preview,...sample}=await page.evaluate(async({lod,count,frames})=>{
        const r=window.v4Review,started=performance.now();
        await r.configure({actor:0,weapon:43,skin:0,parts:null,clean:true,compare:false,map:4,quality:3,width:1280,height:720,lod,clip:'Rifle_Walk',stationary:true});
        const switchMs=performance.now()-started;
        const {screen,g}=r,stage=screen.view,gl=screen.r.getContext();
        const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
        const others=[];
        for(let i=1;i<count;i++){
          const m=await stage.createModel(lod);
          m.root.position.copy(g.origin);
          m.root.position.x+=(i<=3?-i:i-3)*.89;
          m.root.position.z+=i%2?.18:0;
          m.root.visible=true;
          others.push(m);
        }
        const draw=(i)=>{
          const phase=i/frames;
          for(let j=0;j<others.length;j++)others[j].update(0,{clip:'Rifle_Walk',weaponId:43,armed:true,phase:(phase+.116*(j+1))%1});
          return r.frame({phase,clock:phase*1.04,azimuth:count===1?.59:.04,elevation:.065,distance:count===1?3.57:6.39,fov:36,target:[count===1?0:.445,.96,-.02]});
        };
        const raf=()=>new Promise(ok=>requestAnimationFrame(ok));
        for(let i=0;i<8;i++){draw(i);await raf();}
        const preview=draw(5).toDataURL('image/png');
        const cpu=[],gpu=[],intervals=[],queries=[];
        let previous=0;
        for(let i=0;i<frames;i++){
          await raf();
          const time=performance.now();
          if(previous)intervals.push(time-previous);
          previous=time;
          const query=ext?gl.createQuery():null;
          if(ext)gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
          const t=performance.now();
          draw(i);cpu.push(performance.now()-t);
          if(ext){gl.endQuery(ext.TIME_ELAPSED_EXT);queries.push(query);}
        }
        if(ext)for(let i=0;i<90&&!gl.getQueryParameter(queries.at(-1),gl.QUERY_RESULT_AVAILABLE);i++)await raf();
        const disjoint=ext&&gl.getParameter(ext.GPU_DISJOINT_EXT);
        for(const query of queries){
          if(!disjoint&&gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE))gpu.push(gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6);
          gl.deleteQuery(query);
        }
        // A fence after the entire batch avoids attributing vsync to the GPU.
        const stats=r.stats(),pixel=new Uint8Array(4);
        const fence=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
        const batch=ext?gl.createQuery():null;
        fence();
        const startBatch=performance.now();
        if(ext)gl.beginQuery(ext.TIME_ELAPSED_EXT,batch);
        for(let i=0;i<frames;i++)draw(i);
        if(ext)gl.endQuery(ext.TIME_ELAPSED_EXT);
        fence();
        const batchWallMs=(performance.now()-startBatch)/frames;
        if(ext)for(let j=0;j<70&&!gl.getQueryParameter(batch,gl.QUERY_RESULT_AVAILABLE);j++)await raf();
        const batchGpuMs=ext&&!gl.getParameter(ext.GPU_DISJOINT_EXT)&&gl.getQueryParameter(batch,gl.QUERY_RESULT_AVAILABLE)?
          gl.getQueryParameter(batch,gl.QUERY_RESULT)/1e6/frames:null;
        if(ext)gl.deleteQuery(batch);
        for(const m of others)m.dispose();
        return {preview,batchWallMs,batchGpuMs,switchMs,cpu,gpu,intervals,disjoint,stats};
      },{lod,count,frames});
      if(!pass)await writeFile(join(directory,'field-'+count+'-'+lod+'.png'),Buffer.from(preview.split(',')[1],'base64'));
      const median=x=>x.slice().sort((a,b)=>a-b)[Math.floor(x.length/2)];
      console.log(count,pass,lod,sample.stats.current,sample.stats.right,'batch',sample.batchWallMs,sample.batchGpuMs,'gpu',median(sample.gpu),'cpu',median(sample.cpu),'raf',median(sample.intervals));
      report.runs.push({count,pass,lod,...sample});
      await writeFile(join(directory,'timings.json'),JSON.stringify(report,null,2));
    }
  }
  if(errors.length)throw Error(errors.join(','));
}finally{await browser.close()}

