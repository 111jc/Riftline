// A staged training reel recorded directly from the local game + its audio mix.
import {chromium} from 'playwright-core';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {writeFile,mkdir} from 'node:fs/promises';
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:810}});
await mkdir('tests/recording',{recursive:true});
page.on('pageerror',e=>console.log('error',e.stack));
page.on('console',e=>{if(e.type()!=='warning')console.log(e.text().slice(0,300))});
await page.exposeFunction('saveRecording',async(id,data)=>writeFile('tests/recording/feel-'+id+'.webm',Buffer.from(data,'base64')));
try{
 await page.addInitScript(()=>{let seed=21471;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)});
 await page.goto(pathToFileURL(resolve('tests/debug.html')).href);
 for(const id of [0]){
  await page.evaluate(map=>{dev.menu();Object.assign(dev.p,{map,mode:3,level:0,sound:75,music:0,hints:0,showFps:0,quality:4,autoScale:0,resolution:88});dev.menu()},id);
  await page.click('[data-act="play"]');
  await page.waitForFunction(()=>dev.g&&!dev.loading,null,{timeout:90000});
  await page.evaluate(async id=>{
   const {inp,g,screen,hud}=dev;
   dev.frozen=true;
   const canvas=document.createElement('canvas');
   canvas.width=1440;canvas.height=810;
   const ctx=canvas.getContext('2d',{alpha:false});
   const stream=canvas.captureStream(30);
   const dest=g.audio.ctx.createMediaStreamDestination();
   const compressor=g.audio.ctx.createDynamicsCompressor();
   g.audio.mix.connect(compressor).connect(dest);
   stream.addTrack(dest.stream.getAudioTracks()[0]);
   const media=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8,opus',videoBitsPerSecond:11000000,audioBitsPerSecond:128000});
   const chunks=[];
   media.ondataavailable=e=>chunks.push(e.data);
   const saved=new Promise(resolve=>{media.onstop=async()=>{
    const reader=new FileReader();
    reader.onload=async()=>{await window.saveRecording(id,reader.result.split(',')[1]);resolve()};
    reader.readAsDataURL(new Blob(chunks,{type:'video/webm'}));
   }});
   const once=new Set();
   function trigger(key,at,start,action){if(at>=start&&!once.has(key)){once.add(key);action()}}
   function hold(key,when){if(when)inp.down.add(key);else inp.down.delete(key)}
   const tap=k=>inp.once.add(k);
   const smooth=(a,b,t)=>{const x=Math.max(0,Math.min(1,(t-a)/(b-a)));return x*x*(3-2*x)};
   const a=g.director.units[2],b=g.director.units[0],c=g.director.units[1];
   for(let e of g.director.units){e.hp=0;e.model.root.visible=e.shade.visible=false}
   g.director.spawn(a,[.2,46]);g.director.spawn(b,[3.4,42]);g.director.spawn(c,[-2.42,40]);
   for(const e of [a,b,c]){e.fire=99;e.model.root.rotation.y=e.yaw=Math.PI}
   const next=()=>new Promise(r=>requestAnimationFrame(r));
   const trackTarget=(e,h,f)=>{
    const diff=e.pos.clone().sub(g.camera.position);diff.y+=h;
    const pitch=Math.atan2(diff.y,Math.hypot(diff.x,diff.z)),yaw=Math.atan2(-diff.x,-diff.z);
    const sens=.0021*(1-g.ads*.35);
    inp.dx+=(g.yaw+g.kick.drift-yaw)*f/sens;
    inp.dy+=(g.pitch+g.kick.rise-pitch)*f/sens;
   };
   function update(t){
    inp.aim=t>.45&&t<5.77;
    for(const unit of [a,b,c])if(unit.hp===0&&g.time-unit.died>1.96)unit.model.root.visible=unit.shade.visible=false;
    if(t<2.47&&a.hp>0)trackTarget(a,1.16,.27);
    for(const n of [1.02,1.29,1.56,1.82,2.1])trigger(n,t,n,()=>inp.trigger=true);
    if(t>2.47&&t<3.81&&b.hp>0)trackTarget(b,1.64,.095+.28*smooth(2.47,3.12,t));
    trigger('head',t,3.29,()=>inp.trigger=true);
    if(t>3.86&&t<5.37&&c.hp>0)trackTarget(c,1.11,.118+.28*smooth(3.86,4.52,t));
    inp.fire=t>4.71&&t<5.08||t>6.1&&t<7.63;
    if(t>5.39&&t<6.1){
     const f=smooth(5.39,6.1,t);g.yaw=.14+.58*f;g.pitch=-.04-.019*f;
    }
    trigger('reload',t,8.08,()=>tap('KeyR'));
   }
   const draw=(delta)=>{
    const steps=Math.ceil(delta/.021);
    for(let j=0;j<steps;j++){g.step(delta/steps,inp);inp.next()}
    screen.draw(g,delta);hud.draw(g);
    ctx.drawImage(screen.canvas,0,0,canvas.width,canvas.height);
    ctx.drawImage(hud.canvas,0,0,canvas.width,canvas.height)
   };
   draw(.016);await next();media.start();
   let start=performance.now(),last=start,frames=0;
   while(true){
    const n=await next(),dt=Math.min(.075,Math.max(.001,(n-last)/1000)),t=(n-start)/1000;last=n;
    update(t);draw(dt);frames++;
    if(t>(10.25))break;
   }
   console.log(JSON.stringify({frames,hp:g.hp,car:g.car?.kind,kills:g.stats.kills,destruction:g.field.revision}));
   media.stop();await saved;stream.getTracks().forEach(t=>t.stop());g.audio.mix.disconnect(compressor);compressor.disconnect();
   document.exitPointerLock();dev.menu();dev.frozen=false;
  },id);
 }
}finally{await browser.close()}

