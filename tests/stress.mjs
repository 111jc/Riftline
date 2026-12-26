import {chromium} from 'playwright-core';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
await mkdir('tests/stability',{recursive:true});
const b=await chromium.launch({headless:true,channel:'msedge'});
const p=await b.newPage({viewport:{width:1920,height:1080}});
const errors=[],results=[];let aborted=false;
p.on('crash',()=>{errors.push('renderer crash');aborted=true});
p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
p.on('console',m=>{if(m.type()==='error'){console.log('error',m.text().slice(0,390));errors.push(m.text().slice(0,100))}});
p.on('close',()=>{if(!aborted)console.log('test tab closed')});
try{
 await p.goto(pathToFileURL(resolve('tests/debug.html')).href,{timeout:85000});
 await p.evaluate(()=>{window.rlost=0;document.querySelector('#world').addEventListener('webglcontextlost',()=>window.rlost++)});
 for(let i=0;i<4;i++){
  await p.evaluate(i=>{
   Object.assign(dev.p,{quality:[3,5,3,1][i],autoScale:1,map:i%2,mode:3,sound:10,hints:0});
   dev.menu()
  },i);
  await p.click('[data-act=play]',{timeout:15000});await p.waitForFunction(()=>dev.g&&!dev.loading,null,{timeout:85000});
  const a=await p.evaluate(async i=>{
   const g=dev.g,s=dev.screen,{inp}=dev;let next=0,rounds=0,frames=0;
   const deadline=performance.now()+32000;
   const counts={shots:0,objects:0,ride:[],step:0};
   while(g.time<12&&performance.now()<deadline&&!dev.paused){
    await new Promise(r=>requestAnimationFrame(r));
    frames++;
    if(g.time>=next){
     const car=g.fleet.cars[rounds%3];
     if(rounds<3){g.car=car;counts.ride.push(car.kind);g.pos.copy(car.pos);g.yaw=car.yaw;g.pitch=-.22}
     else if(g.car)g.leave(true);
     if(rounds>=3)g.select((rounds*7)%g.loadout.length);
     inp.down.clear();
     if(rounds<3)inp.down.add('KeyW');
     if(rounds===2)inp.down.add('Space');
     next=g.time+2;rounds++;
    }
    if(Math.floor(g.time*5)>counts.step){
     counts.step++;
     let a=g.barrels[counts.step%g.barrels.length];
     if(a.alive)g.blowBarrel(a);
     else g.explode(g.pos.clone().addScaledVector(g.aim,8+Math.sin(counts.step)*3),6.45,260);
     inp.trigger=true;
    }
    inp.fire=true;g.yaw+=.018;
    if(![g.pos.x,g.pos.y,g.pos.z,g.camera.position.y].every(Number.isFinite))throw Error('nonfinite pose')
   }
   counts.frames=frames;counts.t=g.time;counts.shots=g.stats.shots;counts.objects=g.field.revision;
   counts.lost=window.rlost;counts.memory={...s.r.info.memory};counts.particles=[g.fx.chips.length,g.fx.sprites.filter(q=>q.visible).length];counts.paused=dev.paused;
   counts.heap=performance.memory?.usedJSHeapSize;
   inp.reset();document.exitPointerLock();dev.menu();return counts;
  },i);
  console.log(JSON.stringify(a));results.push(a);
  assert(a.t>=11.9&&!a.paused&&!a.lost&&a.shots>0&&a.objects>0);assert.equal(errors.length,0);
 }
 await writeFile('tests/stability/stress.json',JSON.stringify({results,errors},null,2));
}finally{aborted=true;await b.close()}
