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
await page.exposeFunction('saveRecording',async(id,data)=>writeFile('tests/recording/v2-'+id+'.webm',Buffer.from(data,'base64')));
try{
 await page.addInitScript(()=>{let seed=21471;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)});
 await page.goto(pathToFileURL(resolve('tests/debug.html')).href);
 for(const id of (process.argv[2]?[Number(process.argv[2])]:[0,1,2,3])){
  await page.evaluate(map=>{dev.menu();Object.assign(dev.p,{map:map+2,mode:[3,7,4,5][map],level:1,actor:map+1,suit:[3,0,4,2][map],head:3,primary:[35,33,30,39][map],vest:3,sound:75,music:0,hints:0,showFps:0,quality:4,autoScale:0,resolution:88});dev.menu()},id);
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
   const next=()=>new Promise(r=>requestAnimationFrame(r));
   const aimAt=(e,response=.29)=>{
    const v=e.pos.clone().sub(g.camera.position);v.y+=e.zombie&&e.variant===2?1.82:1.34;
    const scale=.0021*(1-g.ads*.35);
    const yaw=Math.atan2(-v.x,-v.z),pitch=Math.atan2(v.y,Math.hypot(v.x,v.z));
    inp.dx+=(g.yaw+g.kick.drift-yaw)*response/scale;
    inp.dy+=(g.pitch+g.kick.rise-pitch)*response/scale;
   };
   if(id===1){
    const a=g.director.units[0];g.director.spawn(a,[.56,42.5]);a.fire=99;
   }
   if(id===2){
    g.director.spawn(g.director.units[0],[3,23]);g.director.units[0].fire=4;
    g.director.spawn(g.director.allies[0],[-2.6,31]);
   }
   if(id===3){
    const d=g.director,h=d.horde;d.wave=3;h.begin();h.queue=[];h.spawnAt=25;
    const list=[0,1,2,3,d.units.length-1];
    for(const [j,n]of list.entries()){
     const e=d.units[n];d.spawn(e,[[-.8,20],[3.8,18.5],[-4.7,19.2],[2.45,23.6],[.82,16.5]][j]);
     e.hp=e.maxHp=e.variant===2?440:90;e.maxArmor=e.armor=e.variant===2?60:0;e.fleshMax=e.hp-e.armor;
     e.mark=e.pos.clone();e.check=5;e.yaw=3.14;e.model.root.rotation.y=3.14;
    }
    g.pos.z=28;g.yaw=.05;g.pitch=-.055
   }
   function update(t){
    const d=g.director;
    if(id===0){
     hold('KeyW',t>.18&&t<1.34);
     if(t<1.52){g.yaw=-.14*smooth(.15,1.5,t);g.pitch=-.068+.105*smooth(.34,1.5,t)}
     trigger('drone',t,1.48,()=>tap('Digit6'));
     if(t>2.08){g.pitch=-.84-.13*smooth(2.1,4,t)+.57*smooth(4,6,t);g.yaw=-.14+.27*smooth(2.7,5.82,t)}
     hold('Space',t>3.72&&t<4.84);
     hold('KeyW',t>4.77)
    }else if(id===1){
     const e=d.units[0];inp.aim=t>.58&&t<2.82;
     hold('KeyE',t>.81&&t<2.59);
     if(t>.4&&e.hp>0)aimAt(e,.51);
     inp.fire=t>1.64&&t<2.28;
     if(t>=2.86){
      g.pitch=-.28*smooth(2.86,3.47,t)+.21*smooth(3.75,4.87,t);
      g.yaw=-.14+.074*smooth(3.5,4.6,t);
      trigger('smoke',t,3.61,()=>tap('KeyT'));hold('KeyW',t>4.44);
     }
    }else if(id===2){
     hold('KeyW',t<1.48||t>3.75);hold('KeyD',t<.84);hold('ShiftLeft',t<.84);
     const e=d.units[0];if(t>.86&&e.hp>0)aimAt(e);
     inp.aim=t>1.25&&t<3.12;
     inp.fire=t>1.91&&t<2.85;
     if(t>3.13){g.yaw=-.46+.54*smooth(3.13,5.4,t);g.pitch=-.13+.23*smooth(3.13,5.29,t)}
    }else{
     const e=d.units.filter(a=>a.hp>0).sort((a,b)=>a.pos.distanceTo(g.pos)-b.pos.distanceTo(g.pos))[0];
     if(t>.72&&e)aimAt(e,.26);
     hold('KeyS',t>1.1&&t<2.07);
     inp.fire=t>1.28&&t<6.22&&!!e;
     trigger('echo',t,3.7,()=>tap('KeyX'))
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
    if(t>([6.4,6.49,5.97,6.72][id]))break;
   }
   console.log(JSON.stringify({frames,hp:g.hp,car:g.car?.kind,kills:g.stats.kills,destruction:g.field.revision}));
   media.stop();await saved;stream.getTracks().forEach(t=>t.stop());g.audio.mix.disconnect(compressor);compressor.disconnect();
   document.exitPointerLock();dev.menu();dev.frozen=false;
  },id);
 }
}finally{await browser.close()}

