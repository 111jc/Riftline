// Run a complete extraction on foot from the actual insertion point.
// Follow a clearance grid. Aim, shoot and interact through the in-game controls.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:1280,height:720}});
await page.addInitScript(()=>{let seed=71;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)});
page.on('pageerror',e=>console.log(e.message));
try{
 await page.goto(pathToFileURL(resolve('tests/debug.html')).href);
 for(const map of [0,1]){
  await page.evaluate(map=>{dev.menu();Object.assign(dev.p,{map,level:1,mode:0,sound:0,music:0});dev.menu()},map);
  await page.click('[data-act=play]');await page.waitForFunction(()=>dev.g&&!dev.loading);
  const result=await page.evaluate(()=>{
   const {inp,g}=dev;dev.frozen=true;
   const S=289,R=144,a=g.pos,step=()=>{g.step(1/60,inp);inp.next()};
   const id=(x,z)=>(R+Math.round(2*z))*S+R+Math.round(2*x);
   const toX=n=>(n%S-R)*.5,toZ=n=>(Math.floor(n/S)-R)*.5;
   const walls=new Uint8Array(S*S);
   function wall(x,z,w,d,gap){
    let x0=Math.max(0,Math.ceil(R+2*(x-gap))),x1=Math.min(S-1,Math.floor(R+2*(w+gap)));
    for(let j=Math.max(0,Math.ceil(R+2*(z-gap)));j<=Math.min(S-1,R+2*(d+gap));j++)walls.fill(1,j*S+x0,j*S+x1+1)
   }
   for(const b of g.field.boxes)if(!b.dead&&b.y0<1.85&&b.y1>.28)wall(b.x0,b.z0,b.x1,b.z1,.69);
   for(const b of g.props)wall(b.pos.x,b.pos.z,b.pos.x,b.pos.z,.76+b.width*.48);
   for(const b of g.fleet.cars)wall(b.pos.x,b.pos.z-b.half,b.pos.x,b.pos.z+b.half,b.radius+.66);
   const runs=[];
   for(const station of [g.sites[0],g.sites[1],g.exit]){
    const goal=station.pos,origin=id(a.x,a.z);
    const Q=[origin],prev=new Int32Array(S*S);prev[origin]=origin;
    const path=[];
    for(let k=0;k<Q.length;k++){
     let u=Q[k],x=toX(u),z=toZ(u);
     if(Math.hypot(x-goal.x,z-goal.z)<2.48){while(u!==origin){path.push(u);u=prev[u]}break}
     if(Math.abs(x)>70||Math.abs(z)>70)continue;
     for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
      const j=u+dx+S*dz;
      if(prev[j]||walls[j]||walls[u+dx]||walls[u+S*dz])continue;
      prev[j]=u;Q.push(j)
     }
    }
    path.reverse();
    inp.down.add('KeyW');inp.down.add('ShiftLeft');
    let i=0,stalled=0;
    for(let k=0;k<3000&&!g.end&&i<path.length;k++){
     let nearest=24,focus=null;
     for(const e of g.director.units)if(e.hp>0){
      const v=e.pos.clone().sub(g.camera.position);v.y+=1.60;
      const d=v.length();
      if(d<nearest&&g.trace(g.camera.position,v.clone().normalize(),d+1)?.target===e){nearest=d;focus=v}
     }
     if(g.hp<48&&!g.heal&&g.meds&&!focus)inp.once.add('KeyH');
     if(focus){
      inp.down.clear();inp.aim=true;
      g.yaw=Math.atan2(-focus.x,-focus.z);g.pitch=Math.atan2(focus.y,Math.hypot(focus.x,focus.z));
      inp.fire=g.ads>.9;step();continue;
     }else{
      if(g.ammo.ammo<9&&!g.reload)inp.once.add('KeyR');
      inp.fire=inp.aim=false;inp.down.add('KeyW');inp.down.add('ShiftLeft');
     }
     const x=toX(path[i]),z=toZ(path[i]);
     if(Math.hypot(a.x-x,a.z-z)<.38){i++;stalled=0;continue}
     if(++stalled>120)break;
     inp.dx=0;g.yaw=Math.atan2(a.x-x,a.z-z);step()
    }
    inp.reset();for(let n=0;n<12;n++)step();
    if(station!==g.exit){inp.once.add('KeyF');step()}else for(let n=0;n<190;n++)step();
    runs.push({route:[i,path.length],position:a.toArray().map(x=>x.toFixed(2)),hp:g.hp,time:g.time,data:g.stats.intel,kills:g.stats.kills,win:g.end?.win});
    if(g.end)break
   }
   document.exitPointerLock();
   return runs
  });
  console.log(map,result);assert.ok(result.at(-1).win);await page.evaluate(()=>{dev.menu();dev.frozen=false});
 }
}finally{await browser.close()}
