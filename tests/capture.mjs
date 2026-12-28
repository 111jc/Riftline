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
await page.exposeFunction('saveRecording',async(id,data)=>writeFile('tests/recording/'+id+'.webm',Buffer.from(data,'base64')));
try{
 await page.addInitScript(()=>{let seed=21471;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)});
 await page.goto(pathToFileURL(resolve('tests/debug.html')).href);
 for(const id of [0,1]){
  await page.evaluate(map=>{dev.menu();Object.assign(dev.p,{map,mode:3,level:0,sound:75,music:0,hints:0,showFps:0,quality:5,autoScale:0,resolution:80});dev.menu()},id);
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
   const target=g.director.units[0];
   function track(e,weight){
    const dir=e.pos.clone().sub(g.camera.position);dir.y+=1.47;
    const pitch=Math.atan2(dir.y,Math.hypot(dir.x,dir.z)),yaw=Math.atan2(-dir.x,-dir.z);
    g.pitch+=weight*(pitch-g.pitch);g.yaw+=weight*(yaw-g.yaw)
   }
   const next=()=>new Promise(r=>requestAnimationFrame(r));
   function update(t){
    if(id===0){
     hold('KeyW',t<1.92||t>3.58&&t<5.4||t>11.17);
     hold('ShiftLeft',t>.32&&t<1.79);
     trigger('slide',t,1.08,()=>tap('KeyC'));
     if(t<1.92){g.pitch=-.01-.1*Math.sin(t*1.58);g.yaw=.058*Math.sin(t*1.45)}
     inp.aim=t>1.91&&t<3.26;
     if(t>1.76&&t<3.22&&target.hp>0)track(target,smooth(1.76,2.25,t)*.29);
     inp.fire=t>2.48&&t<2.93;
     trigger('reload',t,3.36,()=>tap('KeyR'));
     if(t>3.35&&t<5.65){g.yaw=.165+.34*smooth(3.35,5.17,t);g.pitch=-.04+.09*Math.cos(3*(t-3.5))}
     trigger('breach',t,5.65,()=>{
      inp.reset();g.pos.set(-17.9,0,48.3);g.velocity.set(0,0,0);g.yaw=0;g.pitch=.146;g.prevY=0;g.eye=1.62;
     });
     if(t>=5.65) {
      g.pitch=.136-.14*smooth(6.1,7.1,t)-.068*smooth(9.45,11.6,t);
      g.yaw=-.036+.052*smooth(8.3,10.6,t);
      hold('KeyS',t>7.68&&t<8.53);
      trigger('sonar',t,6.1,()=>tap('KeyN'));
      trigger('charge',t,7.16,()=>tap('Digit5'));
      trigger('boom',t,9.06,()=>tap('Digit5'));
     }
    }else{
     trigger('dmr',t,0,()=>g.select(g.loadout.indexOf(20)));
     hold('KeyW',t<1.46||t>=6.5);
     if(t<1.24){g.pitch=-.035+.072*Math.sin(t*2.41);g.yaw=-.039*Math.sin(t*1.62)}
     if(t>1.17&&t<3.06&&target.hp>0)track(target,.25);
     inp.aim=t>1.65&&t<3.58;
     trigger('pull',t,2.68,()=>{inp.trigger=true});
     hold('ShiftLeft',t>1.96&&t<2.77);
     trigger('heli',t,4.27,()=>{
      const h=g.fleet.cars[2];g.pos.copy(h.pos);g.pos.x+=2;g.yaw=h.yaw;g.pitch=-.08;tap('KeyF')
     });
     hold('Space',t>4.54&&t<8.62);
     if(t>4.34){
      g.pitch=-.08-.41*smooth(4.62,7.56,t);
      g.yaw=-.74*smooth(4.48,8.94,t);
      inp.fire=t>9.5&&t<10.74;
     }
    }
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
    if(t>(id?11.75:12.93))break;
   }
   console.log(JSON.stringify({frames,hp:g.hp,car:g.car?.kind,kills:g.stats.kills,destruction:g.field.revision}));
   media.stop();await saved;stream.getTracks().forEach(t=>t.stop());g.audio.mix.disconnect(compressor);compressor.disconnect();
   document.exitPointerLock();dev.menu();dev.frozen=false;
  },id);
 }
}finally{await browser.close()}
