// Fixed-view regression, deterministic snow and dust, no game controls.
import {background} from './background.mjs';
import {build} from 'esbuild';
import {writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
const args=process.argv.slice(2),name=args.find(a=>/^[a-z]+$/.test(a))||'sample';
const ids=args.filter(a=>/^[2345]$/.test(a)).map(Number);
const out='tests/field-yard/'+name;
await mkdir(out,{recursive:true});
const cameras={
 2:[[0,1.69,57,0,3.36,11],[21,1.68,43,25.33,3.11,34],[29,1.7,-14,29,3.74,-26],[-17,1.69,24,-28,3.01,18],[5,1.7,9,-1,3.6,0],[-6,5.98,-.3,-2,5.23,-34],[3.5,1.58,42,3,1.54,36],[37.05,17,25.65,13.56,2.3,-4.27,54],[22,10.7,7.5,7,4.3,-17,54],[-14.4,7.1,19.2,-2,4.61,-21,56],[21.6,1.64,33,26.2,2.23,24]],
 3:[[0,1.67,52,2,3.1,36],[1.2,1.68,43,2,3.7,36],[-7.15,1.65,26.3,-16,3.1,22],[-24,1.66,14,-30,2.21,16.62],[3,1.68,21,8,2.15,15],[-2,1.68,6.83,0,2.8,-1],[-29,1.63,-18,-32,3.9,-29],[33.8,17,23.4,13.5,4.26,-1.7,54],[13.9,9.1,20.56,-4,3.2,1,54],[.24,6.92,0,1,4.63,-25,54],[-16.7,1.66,20.54,-20.6,2.17,22.16]],
 4:[[0,1.69,35,0,4.71,0],[6.2,1.64,21.7,0,4.7,8],[14,1.68,10,11,2.89,4.7],[-8.6,1.7,4.2,0,3.45,5.65],[.1,6.02,10.8,-.13,5.94,-8],[-4.2,1.66,1,5.6,1.63,.33],[26,1.72,18,31,2.21,10.8],[-11.9,8,17.85,5.64,1.8,-8.3,54],[12.3,8.11,16.55,-7,4.8,1.7,54],[23.25,17,15.75,2,3,-11.7,54],[-28,1.63,-3.12,-31.4,2.35,-8]],
 5:[[0,1.7,33,0,3.52,16],[2.41,1.67,28,-.53,2.7,22.4],[5.89,1.69,23.9,8.22,2.3,19.24],[-5.24,1.64,8.73,.13,3.7,0],[5.81,1.67,4.77,5,1.96,0],[12.1,1.76,10.5,17,3.8,5.11],[2.64,6.74,24,0,4.36,0,54],[.54,8.31,26,0,2.94,-.46,54],[-17.11,6.1,8.85,-1.54,4.5,0,54],[16,11,18.7,0,5.4,-.3,54],[15.28,1.65,26.87,13.62,1.5,23.81]]
};
cameras[2][1]=[27.71,1.71,39.32,25.69,3.01,34];
cameras[3][4]=[2.63,1.73,17.9,9.12,2.18,15.33];
cameras[4][5]=[9.42,1.67,1.18,5.6,1.48,.4];
cameras[2].push([16.7,2.63,39.8,23,3.48,28.9,57],[18,7.4,3.17,-1.55,6.17,-24.41,58],[10.3,6.52,.1,26.4,6.81,-31.3,58]);
cameras[3].push([-38.1,2.44,26.44,-27,2.78,13.33,62],[-19.61,5.27,32.75,6.61,2.69,9.4,55],[13,8.92,27.62,-5.12,4.88,3.23,58]);
cameras[4].push([4.34,2.2,4.16,7.6,3.18,.4,62],[8.4,6.92,12.1,-4.44,5.59,4.8,55],[-13.2,6.41,4.63,4.38,5.87,-8.14,58]);
cameras[5].push([13.35,2.11,20.62,8.35,1.68,19.3,58],[11.45,4.31,11.74,1.32,3.17,.45,58],[-9.91,7.8,16.42,-.77,4.17,-1.1,54]);
const source=`
import * as T from 'three';
import {Screen} from './src/renderer.js';
import {createField} from './src/field.js';
let seed=4639113;
Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
const canvas=document.createElement('canvas');document.body.append(canvas);
const profile={quality:1,autoScale:false,resolution:100,limit:0};
const screen=new Screen(canvas,profile);
let game;
window.zoneStart=async id=>{
  seed=id*3817;
  profile.quality=1;profile.resolution=100;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(68,16/9,.038,510);
  const field=createField(scene,id,undefined,1);
  await field.ready;
  game={field,scene,camera,cold:field.theme==='port'||field.theme==='snow',snow:field.theme==='snow',time:3.2,drone:true,map:id,handScene:new T.Scene(),handCamera:new T.PerspectiveCamera(60,16/9,.012,5),legs:{root:new T.Group()},yaw:0};
  screen.lights(game);screen.configure(game);return screen.gpu;
};
window.grade=async q=>{
  profile.quality=q;profile.resolution=100/[1,1,1,1.07,1.17,1.35][q];
  screen.configure(game);await game.field.ready;
};
window.review=pose=>{
  const [x,y,z,u,v,w,fov=68]=pose,camera=game.camera;
  camera.position.set(x,y,z);camera.lookAt(u,v,w);camera.fov=fov;
  camera.updateMatrixWorld(true);camera.updateProjectionMatrix();
  game.time+=.167;game.field.update(.0167,game.time);screen.draw(game,.0167);
  const r=screen.r,stats=[screen.tris,screen.calls,r.info.memory.textures,r.getContext().getError()];
  return {stats,data:canvas.toDataURL('image/webp',.932)};
};
window.release=()=>{
  game.sun.shadow.dispose();game.field.dispose();game.scene.clear();game.handScene.clear();screen.clear();game=null;
};
`;
const built=await build({stdin:{contents:source,resolveDir:resolve('.')},bundle:true,format:'iife',write:false,
 define:{TEST:'true',GUN_ICONS:'{}'},loader:{'.webp':'dataurl','.png':'dataurl','.jpg':'dataurl','.hdr':'binary','.mp3':'dataurl'}});
await background(async({page,run})=>{
 await page.addScriptTag({content:built.outputFiles[0].text});
 const stats={};
 for(const id of ids.length?ids:[2,3,4,5]){
   console.log('Map',id,await run(id=>window.zoneStart(id),id));
   for(const q of [1,3,5]){
     if(q!==1)await run(q=>window.grade(q),q);
     const rows=stats[id+'-'+q]=[];
     for(const [j,camera] of cameras[id].entries()){
       if(q===1&&j>1||q===3&&![0,1,3,6].includes(j))continue;
       const frame=await run(c=>window.review(c),camera);
       if(frame.stats[3])throw Error('GL error '+frame.stats);
       rows.push([j,...frame.stats]);
       await writeFile(out+'/'+id+'-'+q+'-'+j+'.webp',Buffer.from(frame.data.split(',')[1],'base64'));
     }
     console.log(id,q,rows.length,'fixed views',rows[0]);
   }
   if(id===2&&args.includes('--all')){
     for(const q of [0,1,2,3,4,5]){
       await run(q=>window.grade(q),q);
       const frame=await run(c=>window.review(c),cameras[2][2]);
       const bytes=Buffer.from(frame.data.split(',')[1],'base64');
       if(frame.stats[3]||bytes.length<48000)throw Error('Hangar failed at '+q);
       await writeFile(out+'/2-'+q+'-2.webp',bytes);
       console.log('Hangar',q,bytes.length,'WebGL error',frame.stats[3]);
     }
   }
   await run(()=>window.release());
 }
 await writeFile(out+'/stats.json',JSON.stringify(stats));
},{file:'tests/field-hand-scene.html',width:1088,height:612})

