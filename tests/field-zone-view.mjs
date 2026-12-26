// One isolated Edge process, fixed viewpoints, no continuous animation.
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
const shots='tests/field-zone-shots';
await mkdir(shots,{recursive:true});
const ids=process.argv.slice(2).filter(v=>/^\d$/.test(v)).map(Number);
const quick=process.argv.includes('--quick');
const src=`
import * as T from 'three';
import {Screen} from './src/renderer.js';
import {createField,FIELD_LAYOUT} from './src/field.js';
const canvas=document.createElement('canvas');
document.body.style.margin='0';document.body.append(canvas);
canvas.style.cssText='width:100vw;height:100vh;display:block';
const profile={quality:1,autoScale:false,limit:0,resolution:100};
const renderer=new Screen(canvas,profile);
console.log('Device',renderer.gpu);
let game;
function release() {
 if(!game)return;
 game.sun.shadow.dispose();game.field.dispose();game.scene.clear();game.handScene.clear();renderer.clear();game=null;
}
window.startMap=async id=>{
 release();profile.quality=1;profile.resolution=100;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(71,16/9,.038,510);
 const f=createField(scene,id,undefined,1);await f.ready;
 const cold=['snow','port'].includes(f.theme);
 game={field:f,scene,camera,cold,snow:f.theme==='snow',map:id,time:2.1,
  handScene:new T.Scene(),handCamera:new T.PerspectiveCamera(60,16/9,.012,5),drone:true,legs:{root:new T.Group()},yaw:0};
 renderer.lights(game);renderer.configure(game);
 console.log('start',id,f.name);
};
window.grade=async q=>{
 profile.quality=q;profile.resolution=q===5?74:100;
 renderer.configure(game);await game.field.ready;
};
window.look=cam=>{
 const [x,y,z,tx,ty,tz,explode]=cam;
 game.camera.position.set(x,y,z);game.camera.lookAt(tx,ty,tz);game.camera.updateMatrixWorld(true);
 game.time+=.12;
 if(explode)game.field.blast(new T.Vector3(...explode),6.7,249);
 game.field.update(.016,game.time);
 renderer.draw(game,.016);
 console.log('q',profile.quality,'calls',renderer.calls,'triangles',renderer.tris,'GPU textures',renderer.r.info.memory.textures);
};
window.release=release;
`;
const built=await build({stdin:{contents:src,resolveDir:resolve('.')},write:false,bundle:true,format:'iife',define:{TEST:'true'},
  loader:{'.webp':'dataurl','.hdr':'binary','.png':'dataurl','.jpg':'dataurl','.wav':'dataurl','.mp3':'dataurl'}});
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:1120,height:630}});
let ok=true;
page.setDefaultTimeout(50000);
page.on('pageerror',e=>{console.log(e.stack);ok=false});
page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|context lost|overflow/i.test(m.text()))ok=false;console.log(m.type(),m.text().slice(0,3000))});
const points={
 2:[[0,1.68,57,0,2.2,-6],[-2,5,32,-2,7,-19],[13,1.69,-11,28,4,-33],[-16,1.68,28,-31,3,12],[-10,5.9,-.3,-4,7,-31],[0,71,82,0,0,0],[18,1.65,42,22,3,24,[20,2,34]]],
 3:[[0,1.68,52,2,2.5,12],[-6,1.7,27,4,3,1],[-30,1.68,-10,-32,4,-32],[33,1.68,-1,30,4,-27],[5,6.95,-1,-3,7,-23],[0,65,76,0,0,0],[0,1.72,44,3,3,35,[5,2,36]]],
 4:[[0,1.68,35,0,2.21,0],[5.71,1.68,21,0,4,-1],[-17.3,1.68,11,2,3,0],[-1,6.04,11,0,5.28,-17],[20,1.7,23,15,4,-5],[0,52,49,0,0,0],[23,1.63,-16,30,3,-10,[27,2,-11]]],
 5:[[0,1.68,33,0,2.48,0],[5.6,1.68,20,0,4,0],[-13,1.7,4,0,3,0],[-17,6.04,9,1,4,-3],[9,1.68,-25,-2,3,0],[0,41,53,0,0,0],[29,1.65,18,31,2,6,[31,2,10]]]
};
try{
 await page.addScriptTag({content:built.outputFiles[0].text});
 for(const id of ids.length?ids:[2,3,4,5]){
  await page.evaluate(id=>window.startMap(id),id);
  for(const q of [1,5]){
    if(q!==1)await page.evaluate(q=>window.grade(q),q);
    const view=points[id];
    for(let j=0;j<view.length;j++){
      if(q===1&&j>0)continue;
      if(quick&&j>1&&j!==3)continue;
      await page.evaluate(p=>window.look(p),view[j]);
      await page.screenshot({path:shots+'/'+id+'-'+q+'-'+j+'.jpg',quality:94});
    }
  }
  if(!ok)throw Error('Map shader error '+id);
 }
 await page.evaluate(()=>window.release());
}finally{await browser.close();}
if(!ok)process.exitCode=1;

