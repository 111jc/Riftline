// One isolated Edge process, fixed viewpoints, no continuous animation.
import {background} from './background.mjs';
import {build} from 'esbuild';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const shots='tests/field-zone-shots';
await mkdir(shots,{recursive:true});
const ids=process.argv.slice(2).filter(v=>/^\d$/.test(v)).map(Number);
const quick=process.argv.includes('--quick');
const plants=process.argv.includes('--plants');
const city=process.argv.includes('--city-card');const cards=city||process.argv.includes('--canopy-card');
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
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(${cards?61:71},16/9,.038,510);
 const f=createField(scene,id,undefined,1);await f.ready;
 const cold=['snow','port'].includes(f.theme);
 game={field:f,scene,camera,cold,snow:f.theme==='snow',map:id,time:2.1,
  handScene:new T.Scene(),handCamera:new T.PerspectiveCamera(60,16/9,.012,5),drone:true,legs:{root:new T.Group()},yaw:0};
 renderer.lights(game);renderer.configure(game);
 console.log('start',id,f.name);
};
window.grade=async q=>{
 profile.quality=q;profile.resolution=q===5?${cards?100/1.35:74}:100;
 renderer.configure(game);await game.field.ready;
};
window.look=cam=>{
 const [x,y,z,tx,ty,tz,explode,shots]=cam;
 game.camera.position.set(x,y,z);game.camera.lookAt(tx,ty,tz);game.camera.updateMatrixWorld(true);
 game.time+=.12;
 if(shots){
   for(const [a,b,c,n] of shots) {
     const o=new T.Vector3(a,b,c),d=new T.Vector3(0,0,-1);
     for(let i=0;i<n;i++) {
       const hit=game.field.ray(o,d,2.5);
       if(!hit)break;
       game.field.damage(hit,34,d);
     }
   }
   for(let j=0;j<40;j++)game.field.update(.017,game.time+=.017);
 }
 if(explode){
   const [x,y,z,r=6.7,power=249]=explode;
   game.field.blast(new T.Vector3(x,y,z),r,power);
   for(let j=0;j<90;j++)game.field.update(.017,game.time+=.017);
 }
 game.field.update(.016,game.time);
 renderer.draw(game,.016);
 console.log('q',profile.quality,'calls',renderer.calls,'triangles',renderer.tris,'GPU textures',renderer.r.info.memory.textures);
 if(${cards}){
   if(canvas.width!==960||canvas.height!==540)throw Error('Unexpected frame size '+canvas.width+'x'+canvas.height);
   return canvas.toDataURL('image/webp',.911);
 }
};
window.release=release;
`;
const built=await build({stdin:{contents:src,resolveDir:resolve('.')},write:false,bundle:true,format:'iife',define:{TEST:'true'},
  loader:{'.webp':'dataurl','.hdr':'binary','.png':'dataurl','.jpg':'dataurl','.wav':'dataurl','.mp3':'dataurl'}});
let ok=true;
await background(async({page})=>{
  // The harness installs the input isolation before this renderer is loaded.
  await page.evaluate(()=>{HTMLElement.prototype.focus=()=>{window.captureAttempts.push('element focus')}});
page.setDefaultTimeout(50000);
page.on('pageerror',e=>{console.log(e.stack);ok=false});
page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|context lost|overflow/i.test(m.text()))ok=false;console.log(m.type(),m.text().slice(0,3000))});
const points={
 6:[
   [0,1.68,61,0,3.31,28],[1,1.65,40,1,4.83,1],[-3.3,1.63,6,-24,3.48,3],
   [0,4.92,9.3,.16,5.23,-20],[-18.2,1.71,25,-18,4.11,14],[-36,1.76,-4.21,-73,7.24,3.47],
   [5.33,1.73,-8,1,3.07,-22],[41,4.22,-35.62,25,3.21,-35.1],[-.5,54,73,-.5,0,-12],
   [0,1.7,-61,0,3.44,-23],[-30,1.68,20,-42,2.7,19],
   [26.3,1.64,11.8,31.4,3.62,5.1],[42.72,1.63,31,41,2.43,21,[42.21,1.41,22.4,4.45,156]]
 ],
 0:[
   [-18.5,1.51,42.74,-18.5,1.51,42.15,null,[[-18.5,1.51,43,1],[-18.23,1.51,43,8],[-18.77,1.51,43,18]]],
   [-18.5,1.51,42.64,-18.5,1.51,42.15,null,[[-18.5,1.51,43,17],[-18.43,1.53,43,18]]],
   [-18.5,1.49,41.27,-18.5,1.51,41.82],
   [-6.3,.65,43.32,-6.3,.65,42.61,null,[[-6.3,.65,43,2],[-6.52,.65,43,1]]],
   [-27,1.41,36.8,-27,1.41,36.22,null,[[-27,1.41,37,3],[-26.89,1.53,37,2],[-27.2,1.35,37,1]]],
   [-16.8,1.57,45.74,-17.08,1.54,42.174,[-17.08,1.54,42.174,5.36,216]],
   [-18.83,1.55,43.16,-17.98,1.38,42.15],
   [-17.14,1.58,38.8,-16.9,1.51,42.1]
 ],
 2:[[0,1.68,57,0,2.2,-6],[-2,5,32,-2,7,-19],[13,1.69,-11,28,4,-33],[-16,1.68,28,-31,3,12],[-10,5.9,-.3,-4,7,-31],[0,71,82,0,0,0],[18,1.65,42,22,3,24,[20,2,34]]],
 3:[[0,1.68,52,2,2.5,12],[-6,1.7,27,4,3,1],[-30,1.68,-10,-32,4,-32],[33,1.68,-1,30,4,-27],[5,6.95,-1,-3,7,-23],[0,65,76,0,0,0],[0,1.72,44,3,3,35,[5,2,36]]],
 4:[[0,1.68,35,0,2.21,0],[5.71,1.68,21,0,4,-1],[-17.3,1.68,11,2,3,0],[-1,6.04,11,0,5.28,-17],[20,1.7,23,15,4,-5],[0,52,49,0,0,0],[23,1.63,-16,30,3,-10,[27,2,-11]]],
 5:[[0,1.68,33,0,2.48,0],[5.6,1.68,20,0,4,0],[-13,1.7,4,0,3,0],[-17,6.04,9,1,4,-3],[9,1.68,-25,-2,3,0],[0,41,53,0,0,0],[29,1.65,18,31,2,6,[31,2,10]]]
};
if(cards)points[6]=[
  [-3.21,1.87,6.2,-24,3.54,2.81],[-39.3,1.88,-5.12,-73,6.32,3.44],
  [-31.11,2.49,-3.78,.34,4.47,1.93],[-2.4,2.25,-.8,-30.3,3.04,-2.1],
  [-52,2.41,9.32,-76,7.31,3.14],[-31,3.71,-18.25,-21,4.72,13.6],
  [-5,1.47,3,-36,3.1,-4],[-21,3.23,9,-6,4.1,-2],
  [0,1.55,59,1,4.41,32],[10.6,1.55,3.7,.8,3.46,1.02],
  [-43,1.46,-2,-73,6.1,2.87],[-31.6,2.46,-6,-17,3.6,13.4],
  [2.1,1.44,40.2,3.24,5.41,2.1],[0,4.91,10.1,.3,4.71,-19],
  [-13.4,1.53,4.9,-35,4.12,-1.9],[-3.68,1.65,8.8,-14.41,4.55,6.23],
  [-16,2.73,2.37,-38,4.5,-1.42],[-14.83,1.44,3.68,-41,5.36,-3.43],
  [-11.71,2.63,3.41,-36,3.91,-1.72],[-26.34,3.64,-3.78,-16,4.76,14.53],
  [-19,8.51,-12.79,-12.47,3.54,15.52],[6.3,11.4,-16.2,-20.2,1.3,7.2],
  [15.45,10.86,18.19,-18.76,3.41,-2.66],[-35.19,9.55,-13.8,-25.6,3.43,7.3],
  [-25.02,6.83,25.18,-16.1,4.24,2.91],[-14.6,5.94,19.41,-7.46,3.48,-14.4],
  [10.61,1.41,2.9,-4.1,3.62,-1.9],[-5.44,2.41,6.22,-26.36,4.9,.23]
];
points[7]=[
 [0,1.66,51,1,3.4,21],[3.7,1.68,27,-6,4.5,1],[-2.21,2.1,24,9,4.6,0],
 [1,1.68,11,-4,4,-6],[-9,5.82,0,8,3,22],[-12,1.65,7,11,3.4,1],
 [29,1.55,13,13,4,-14],[28,2.1,-12,-1,5,6],[-17,1.64,18,-9,2.1,10],
 [1,10.5,29,-8,4,0],[-23,11,10,0,3,0],[34,16,33,0,4,2],
 [0,1.74,-25,1,5,4],[4.1,3.33,21,-11,4,9],[-6.2,1.76,-7,12,4,-16],
 [2.3,2.8,26,-13,5.42,2]
];
 if(plants)Object.assign(points,{
   0:[[-9,1.66,59,-16,2.5,54],[12,1.64,55,19,2.57,48],[-49,1.6,34,-57,3.91,6]],
   1:[[-14,1.62,65,-21,2.49,63],[20,1.63,54,23,2.621,62]],
   2:[[0,1.63,57,-14,4.12,41],[-6.3,1.61,48,-12,3.2,45],[32,2.1,54,46,4.83,44]],
   3:[[-9,1.63,50,-16,4.14,47],[1.3,1.69,23,9,3.21,8],[9,3.1,37,15,6.73,47]],
   6:[[0,1.68,61,0,3.31,28],[-11.71,2.63,3.41,-36,3.91,-1.72],[1,1.66,39,1,6.83,2],
     [15.45,10.86,18.19,-18.76,3.41,-2.66],[-12,1.67,-4.92,-17,7.81,1.36]],
   7:[[0,1.64,30,8,3.41,28],[-2,1.67,15,-8,3.88,10],[14,2.6,-2,20,3.53,-6]]
 });
 await page.addScriptTag({content:built.outputFiles[0].text});
 for(const id of cards?[city?7:6]:ids.length?ids:[2,3,4,5]){
  await page.evaluate(id=>window.startMap(id),id);
  for(const q of id===0&&!plants?[3]:[1,5]){
    if(q!==1)await page.evaluate(q=>window.grade(q),q);
    const view=points[id];
    for(let j=0;j<view.length;j++){
      if(q===1&&j>0)continue;
      if(quick&&j>1&&j!==3)continue;
      const image=await page.evaluate(p=>window.look(p),view[j]);
      if(cards){
        if(!image.startsWith('data:image/webp;base64,'))throw Error('WebP export unavailable');
        await writeFile(shots+(city?'/city-':'/canopy-')+q+'-'+j+'.webp',Buffer.from(image.split(',')[1],'base64'));
      }else await page.screenshot({path:shots+'/'+(plants?'plant-':'')+id+'-'+q+'-'+j+'.jpg',quality:94});
    }
  }
  if(!ok)throw Error('Map shader error '+id);
 }
 await page.evaluate(()=>window.release());
},{file:'tests/field-hand-scene.html',width:cards?960:1120,height:cards?540:630});
if(!ok)process.exitCode=1;

