import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';import assert from 'node:assert/strict';
const b=await chromium.launch({channel:'msedge',headless:true});
const p=await b.newPage({viewport:{width:1536,height:864}});
await mkdir('tests/zones',{recursive:true});
const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,500));console.log(errors.at(-1))}});
try{
 await p.goto(pathToFileURL(resolve('tests/debug.html')).href,{timeout:72000});
 for(let id of [2,3,4,5,0,1]){
  await p.evaluate(id=>{document.exitPointerLock();dev.frozen=false;dev.menu();Object.assign(dev.p,{map:id,mode:3,quality:5,resolution:86,autoScale:0,sound:0,hints:0,showFps:0});dev.menu()},id);
  await p.click('[data-act=play]');await p.waitForFunction(()=>dev.g&&!dev.loading,null,{timeout:78000});
  await p.evaluate(()=>{dev.frozen=true;dev.step(14)});
  await p.screenshot({path:'tests/zones/game-'+id+'.jpg',quality:96});
  for(let j=0;j<5;j++){
   const data=await p.evaluate(j=>{
    const g=dev.g,c=g.camera,s=dev.screen,z=g.field.spawn[1];
    const [x,y,zz,px,py]=[[0,3,z,-.068,0],[.12*z,10,.94*z,-.27,.12],[-.34*z,8,.51*z,-.19,-.59],[.65*z,17,.45*z,-.39,.66],[0,17,-z,-.38,3.141]][j];
    g.drone={};g.legs.root.visible=false;c.position.set(x,y,zz);c.rotation.set(px,py,0,'YXZ');c.fov=54;c.updateProjectionMatrix();c.updateMatrixWorld();
    g.time+=.16;s.draw(g,0);
    return s.canvas.toDataURL('image/webp',.92).split(',')[1];
   },j);
   await writeFile('tests/zones/zone-'+id+'-'+j+'.webp',Buffer.from(data,'base64'));
  }
  console.log(id,await p.evaluate(()=>{dev.g.drone=null;return [dev.g.field.name,dev.g.field.boxes.length,dev.screen.calls]}))
 }
 assert.deepEqual(errors,[]);
}finally{await b.close()}
