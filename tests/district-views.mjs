// Fixed camera comparison using the game's real WebGL renderer, independent
// of any game profile, input listeners or saved game state.
import {background} from './background.mjs';
import {build} from 'esbuild';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const out='tests/district-proof';
await mkdir(out,{recursive:true});
await writeFile(out+'/empty.html','<!doctype html><meta charset="utf-8"><title>District visual checks</title>');
const group=process.argv.includes('--before')?'before':'after';
const shots={
 6:{
  entry:[0,1.71,51.3,.1,3.1,44.9],
  bridge:[.36,4.88,9.74,0,4.23,-5.2],
  shore:[-3.21,1.87,6.2,-24,3.54,2.81],
  fallback:[-31.11,2.49,-3.78,.34,4.47,1.93],
  shop:[-16.3,1.71,47.41,-20.96,2.65,40.27],
  path:[-18.2,1.69,25,-18,3.44,14],
  wall:[-17.24,2.22,41.24,-18.41,1.87,40.4],
  room:[-18.7,2.36,39.6,-23.26,1.83,36.5],
  inner:[1.55,2.51,-20,6.48,2.73,-23.8],
  east:[37.72,1.79,15.41,43.62,1.74,19.96],
  camp:[12.26,3.12,31.77,18.55,3.14,38.45],
  deck:[-22.37,2.25,41.15,-20.8,.78,40.32],
  bank:[-36.1,1.48,-2.75,-31.8,1.1,-3.82],
  air:[-30.42,10.22,23.32,-14.73,3.91,14.06]
 },
 7:{
  spawn:[0,1.68,51,0,3,25],
  advert:[1,1.59,38.15,0,1.36,33.45],
  transit:[14.94,1.59,40.27,15.44,1.73,35.6],
  road:[-2.21,2.1,24,9,4.6,0],
  station:[.89,1.7,11.22,-3.72,3.24,-6.7],
  overpass:[-9,6.34,.2,6.9,5.5,1.2],
  main:[3.7,1.68,27,-6,4.5,1],
  store:[-14.8,1.66,30.77,-17.3,2.05,25.86],
  glass:[-9.4,1.67,13.14,-11.7,1.98,16.64],
  counter:[17.15,1.64,19.9,20.74,1.43,17.74],
  hall:[-16.77,1.62,22.86,-18.83,2.04,13.91],
  back:[27.74,1.62,20.6,24.04,2.11,16.24],
  roof:[18.1,6.15,24.41,13.29,5.3,19.66],
  tower:[32.45,1.71,-17.33,39.07,2.79,-19.52],
  air:[-23,11,10,0,3,0]
 }
};
const code=`
import * as T from 'three';
import {Screen} from './src/renderer.js';
import {createField} from './src/field.js';
HTMLElement.prototype.focus=()=>window.captureAttempts.push('element focus');
const canvas=document.createElement('canvas');document.body.style.margin='0';document.body.append(canvas);
const profile={quality:1,autoScale:false,limit:0,resolution:100};
const screen=new Screen(canvas,profile);let game;
const disposed=[];
const close=()=>{if(!game)return;game.sun.shadow.dispose();game.field.dispose();game.scene.clear();game.handScene.clear();screen.clear();game=null;};
window.launchDistrict=async id=>{
 close();
 const scene=new T.Scene(),field=createField(scene,id,undefined,1);
 await field.ready;
 game={field,scene,map:id,camera:new T.PerspectiveCamera(65,16/9,.038,510),handCamera:new T.PerspectiveCamera(60,16/9,.012,5),
 handScene:new T.Scene(),drone:true,cold:false,snow:false,legs:{root:new T.Group()},time:2.4,yaw:0};
 profile.quality=1;profile.resolution=100;screen.lights(game);screen.configure(game);
 profile.quality=5;profile.resolution=100/1.35;
 screen.configure(game);await field.ready;
 return {device:screen.gpu,width:canvas.width,height:canvas.height};
};
window.lookDistrict=async p=>{
 const [x,y,z,u,v,w]=p;
 game.camera.position.set(x,y,z);game.camera.lookAt(u,v,w);game.camera.updateMatrixWorld(true);
 game.field.update(.016,game.time);screen.draw(game,.016);
 const result={calls:screen.calls,triangles:screen.tris,textures:screen.r.info.memory.textures};
 if(screen.r.getContext().isContextLost())throw Error('WebGL lost');
 result.picture=canvas.toDataURL('image/webp',.951);
 return result;
};
window.clearDistrict=close;
`;
const js=(await build({stdin:{contents:code,resolveDir:resolve('.')},write:false,bundle:true,format:'iife',define:{TEST:'true'},
  loader:{'.webp':'dataurl','.hdr':'binary','.png':'dataurl','.jpg':'dataurl','.wav':'dataurl','.mp3':'dataurl'}})).outputFiles[0].text;
const stats={};
await background(async({page,run})=>{
 page.setDefaultTimeout(65000);
 await page.addScriptTag({content:js});
 for(const id of [6,7]){
  const s=await run(id=>window.launchDistrict(id),id);console.log(id,s);
  assert.equal(s.width,960);assert.equal(s.height,540);
  let first=true;
  for(const [key,p] of Object.entries(shots[id])){
    if(first){await run(p=>window.lookDistrict(p),p);first=false;}
    const {picture,...data}=await run(p=>window.lookDistrict(p),p);
    const name=id+'-'+key;
    stats[name]=data;
    if(!picture.startsWith('data:image/webp;base64,'))throw Error('No shot');
    await writeFile(out+'/'+group+'-'+name+'.webp',Buffer.from(picture.split(',')[1],'base64'));
  }
  await run(()=>window.clearDistrict());
 }
 await writeFile(out+'/'+group+'-stats.json',JSON.stringify(stats,null,2));
 console.log(group,Object.keys(stats).length,'fixed views');
},{file:out+'/empty.html',width:960,height:540});
