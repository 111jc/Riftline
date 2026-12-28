// Compare slow frames without recording user input. Pass e.g. 7,3 or 6,1.
import {background} from './background.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
await mkdir('tests/v3',{recursive:true});
const label=process.env.RIFT_RUN||'measured';
await background(async({page,run,action})=>{
 for(const spec of process.argv.slice(2).length?process.argv.slice(2):['7,3']){
  const [map,quality]=spec.split(',').map(Number);
  await run(([map,quality])=>{
   dev.menu();dev.frozen=false;Object.assign(dev.p,{quality,map,autoScale:1,limit:1,mode:4,level:2,teamSize:8,teamGoal:60,primary:43,sound:45,music:0,showFps:1,hints:0});dev.menu()
  },[map,quality]);
  await action('play');await page.waitForFunction(()=>dev.g&&!dev.loading,null,{timeout:85000});
  const data=await run(exp=>new Promise((resolve,reject)=>{
   const g=dev.g,s=dev.screen,inp=dev.inp,r=s.r,guard=setTimeout(()=>reject(Error('timeout')),45000);
   const frames=[],changes=[],known=new Set(r.info.programs),slow=[],profile={},restore=[],observer=new PerformanceObserver(list=>{
    for(const row of list.getEntries())slow.push([+(row.startTime-start).toFixed(1),row.duration,row.name])
   });
   const time=(obj,key,name=key)=>{
    const fn=obj[key];if(!fn)return;
    obj[key]=function(...args){
     const at=performance.now();const value=fn.apply(this,args);
     profile[name]=(profile[name]||0)+performance.now()-at;return value
    };
    restore.push(()=>obj[key]=fn);
   };
   let start,prev,smoke=false,blast=false,grenade=false;
   if(exp==='nohud')dev.hud.draw=()=>{};
   if(exp==='nosmoke')smoke=true;
   if(exp==='one')g.ammo.ammo=1;
   if(exp==='prefill'){const a=g.ammo.ammo;g.ammo.ammo=0;dev.hud.draw(g);g.ammo.ammo=a}
   if(exp==='silent')g.audio.play=()=>{};
   if(exp==='nomove')g.move=()=>{};
   observer.observe({entryTypes:['longtask']});
   for(const [o,k,n] of [[g,'simulate','step'],[s,'draw','GPU submit'],[dev.hud,'draw','HUD'],[g.director,'update','bots'],[g.fx,'update','fx'],[g.field,'update','field'],[g,'view'],[g,'move'],[g.ballistics,'update','ballistics'],[g,'explode'],[g,'throw'],[g,'fire'],[g.audio,'play']])time(o,k,n);
   dev.measure=(now,delta)=>{
    if(!start)start=now;
    const age=now-start;
    const frame={t:+age.toFixed(1),delta:+(now-(prev||now)).toFixed(1),work:+(performance.now()-now).toFixed(1),programs:r.info.programs.length,geo:r.info.memory.geometries,tex:r.info.memory.textures,tri:s.tris,draw:s.calls,shots:g.stats.shots,revision:g.field.revision};
    for(const k in profile){if(profile[k]>=.06)frame[k]=+profile[k].toFixed(1);profile[k]=0}
    for(const p of r.info.programs)if(!known.has(p)){
     known.add(p);
     const nodes=[];for(const scene of [g.scene,g.handScene])scene.traverse(o=>{
      if(o.material&&r.properties.get(o.material).currentProgram===p)nodes.push([o.name,o.material.type,o.material.side,o.material.vertexColors])
     });
     changes.push({at:frame.t,id:p.id,name:p.name,key:p.cacheKey.slice(0,114),nodes:nodes.slice(0,6)})
    }
    frames.push(frame);prev=now;
    if(age>(exp?8100:13000)||g.end){
     clearTimeout(guard);observer.disconnect();for(const fn of restore)fn();dev.frozen=true;dev.measure=null;inp.reset();resolve({frames,slow,changes});return;
    }
    if(age>1000&&age<5000)inp.down.add('KeyW');else inp.down.clear();
    if(age>4000&&!smoke){inp.once.add('Digit6');smoke=true}
    if(age>6000&&!grenade){inp.once.add('Digit4');grenade=true}
    if(age>8000&&!blast){g.explode(g.pos.clone().add(g.aim.clone().multiplyScalar(9)),5.2,248);blast=true}
    if(age>9000&&!g.ammo.ammo)inp.once.add('KeyR');
    if(exp==='reserve')g.ammo.ammo=30;
    inp.fire=age>3500&&exp!=='noshoot';g.yaw=Math.sin(age*.00072)*.76;g.pitch=-.042
   }
  }),process.env.RIFT_PROBE||'');
  assert(data.frames.length>100);
  await writeFile('tests/v3/trace-'+map+'-'+quality+'-'+label+'.json',JSON.stringify(data));
  const slow=data.frames.filter(f=>f.work>=32||f.delta>=34);
  console.log('only new programs',JSON.stringify(data.changes).slice(-990));console.log({map,quality,slow:data.slow,n:slow.length,worst:slow.sort((a,b)=>b.work-a.work).slice(0,3)});
 }
},{file:process.env.RIFT_FILE||'tests/debug.html',width:1920,height:1080});