import {background} from './background.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
await mkdir('tests/v3',{recursive:true});
const results=[];
const width=Number(process.env.RIFT_WIDTH||1920),height=Number(process.env.RIFT_HEIGHT||1080),autoScale=Number(process.env.RIFT_AUTO??1);
const legacy=process.env.RIFT_BASELINE==='1',label=process.env.RIFT_RUN||'measured';
await background(async({page,run,action})=>{
 const maps=process.argv.slice(2).length?process.argv.slice(2).map(s=>s.split(',').map(Number)):[[7,1],[6,1],[7,3],[6,3]];
 for(const [map,quality] of maps){
  await run(([map,quality,autoScale])=>{dev.menu();dev.frozen=false;Object.assign(dev.p,{quality,map,autoScale,limit:1,mode:4,level:2,teamSize:8,teamGoal:60,primary:43,sound:45,music:0,showFps:1,hints:0});dev.menu()},[map,quality,autoScale]);
  await action('play');await page.waitForFunction(()=>dev.g&&!dev.loading,null,{timeout:85000});
  const res=await run(legacy=>new Promise((resolve,reject)=>{
   let start,prior,blast=false,smoke=false,grenade=false;
   const frames=[],g=dev.g,s=dev.screen,inp=dev.inp;
   const guard=setTimeout(()=>reject(Error('benchmark timeout')),30000);
   dev.measure=(now,delta)=>{
    if(!start)start=now;
    let elapsed=(now-start)/1000;
    if(elapsed>=3)frames.push([now-prior,s.width,s.height,s.calls,s.tris,g.ballistics.active.length,performance.now()-now]);
    prior=now;
    if(elapsed>=13||g.end){
     clearTimeout(guard);dev.frozen=true;dev.measure=null;inp.reset();
     const sorted=frames.map(row=>row[0]).sort((a,b)=>a-b);
     resolve({gpu:s.gpu,name:g.field.name,quality:s.grade.name,frameCount:frames.length,over33:sorted.filter(v=>v>33.4).length,over50:sorted.filter(v=>v>50.1).length,ms99:+sorted[Math.floor(sorted.length*.99)].toFixed(2),ms95:+sorted[Math.floor(sorted.length*.95)].toFixed(2),fps:+(1000*frames.length/sorted.reduce((a,b)=>a+b,0)).toFixed(1),minWidth:Math.min(...frames.map(x=>x[1])),maxWidth:Math.max(...frames.map(x=>x[1])),shots:g.stats.shots,peak:g.ballistics.peak,dropped:g.ballistics.dropped,draws:Math.max(...frames.map(x=>x[3])),triangles:Math.max(...frames.map(x=>x[4])),timer:g.time});
     return
    }
    if(elapsed>1&&elapsed<5)inp.down.add('KeyW');else inp.down.clear();
    if(elapsed>4&&!smoke){inp.once.add(legacy?'Digit4':'Digit6');smoke=true}
    if(elapsed>6&&!grenade){inp.once.add(legacy?'Digit3':'Digit4');grenade=true}
    if(elapsed>8&&!blast){g.explode(g.pos.clone().add(g.aim.clone().multiplyScalar(9)),5.2,248);blast=true}
    if(elapsed>9&&!g.ammo.ammo)inp.once.add('KeyR');
    inp.fire=elapsed>3.5;g.yaw=Math.sin(elapsed*.72)*.76;g.pitch=-.042;
   }
  }),legacy);
  Object.assign(res,{width,height,autoScale});results.push(res);console.log(res);assert(res.shots>0&&res.dropped===0);
  await writeFile('tests/v3/performance-'+label+'.json',JSON.stringify(results,null,2))
 }
},{file:process.env.RIFT_FILE||'tests/debug.html',width,height});

