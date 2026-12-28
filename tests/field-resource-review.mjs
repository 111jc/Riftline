// Profile only the FPS renderer. There are no game/keyboard/mouse listeners.
import {background} from './background.mjs';
import {build} from 'esbuild';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const root='tests/field-profiles';
const label=process.argv[2]||'scratch';
if(!/^[a-z0-9-]+$/.test(label))throw Error('Invalid test label');
await mkdir(root,{recursive:true});
const code=`
import * as T from 'three';
import {createField,prepareFieldTextures} from './src/field.js';
import {Screen} from './src/renderer.js';
const canvas=document.createElement('canvas');document.body.append(canvas);
const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:false,powerPreference:'high-performance'});
// Observe allocations by exact GL internal format, including mip storage.
// Numbers deliberately exclude driver scratch, the swapchain and browser UI.
const live=new Map(),bound=new Map(),formats={},loads=[];
let slot=0;
const table={
 [gl.R8]:1,[gl.RG8]:2,[gl.RGB8]:3,[gl.SRGB8]:3,[gl.RGBA8]:4,[gl.SRGB8_ALPHA8]:4,
 [gl.R16F]:2,[gl.RG16F]:4,[gl.RGBA16F]:8,[gl.RGBA32F]:16,[gl.DEPTH_COMPONENT16]:2,
 [gl.DEPTH_COMPONENT24]:4,[gl.DEPTH_COMPONENT32F]:4,[gl.RGBA]:4,[gl.RGB]:3,[gl.RED]:1,[gl.RG]:2
};
const key=k=>k===gl.TEXTURE_CUBE_MAP?slot*2+1:slot*2;
function watch(name,cb){
 const real=gl[name].bind(gl);gl[name]=(...a)=>{cb(...a);return real(...a)};
}
watch('activeTexture',value=>slot=value-gl.TEXTURE0);
watch('bindTexture',(target,t)=>bound.set(key(target),t));
watch('deleteTexture',t=>live.delete(t));
watch('texStorage2D',(target,levels,format,w,h)=>{
 const t=bound.get(key(target)),factor=target===gl.TEXTURE_CUBE_MAP?6:1;
 let n=0;for(let j=0;j<levels;j++)n+=Math.max(1,w>>j)*Math.max(1,h>>j);
 live.set(t,{w,h,format,n:n*factor*(table[format]||4)});
});
const realLoad=T.TextureLoader.prototype.load;
T.TextureLoader.prototype.load=function(...args){
 const t=realLoad.apply(this,args);loads.push(t);
 return t;
};
const profile={quality:1,autoScale:false,limit:0,resolution:100};
const screen=new Screen(canvas,profile);
let game=null,pose;
const mib=n=>+(n/1048576).toFixed(2);
const sample=()=>{
  const imgs=new Set(loads.map(t=>t.image).filter(o=>o?.width));
  const tex=[...live.values()];
  const memory=tex.reduce((sum,v)=>sum+v.n,0);
  const all={};for(const o of tex){const k=o.format.toString(16);all[k]=(all[k]||0)+o.n}
  return {count:tex.length,glMiB:mib(memory),images:imgs.size,decodedMiB:mib([...imgs].reduce((n,o)=>n+4*o.width*o.height,0)),
   r8:mib(all[gl.R8.toString(16)]||0),rg8:mib(all[gl.RG8.toString(16)]||0),textures:screen.r.info.memory.textures};
};
window.begin=async id=>{
 if(game){
   game.sun.shadow.dispose();game.field.dispose();game.scene.clear();game.handScene.clear();screen.clear();game=null;
 }
 if(id<0)return sample();
 await prepareFieldTextures();
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(71,16/9,.038,510),field=createField(scene,id,undefined,1);
 await field.ready;
 const cold=['snow','port'].includes(field.theme);
 game={field,scene,camera,cold,snow:field.theme==='snow',map:id,time:2.1,handScene:new T.Scene(),handCamera:new T.PerspectiveCamera(60,16/9,.012,5),drone:true,legs:{root:new T.Group()},yaw:0};
 camera.position.set(field.spawn[0],1.68,field.spawn[1]);
 camera.lookAt(field.spawn[0],3.56,field.spawn[1]-33);camera.updateMatrixWorld(true);
 profile.quality=1;screen.lights(game);screen.configure(game);
 return screen.gpu;
};
const output=new Uint8Array(4);
window.cullTest=([x,y,z,u,v,w,enabled])=>{
 const root=game.field.root;
 const manager=root.getObjectByName('Canopy visibility');
 if(!manager)throw Error('Missing tree visibility selector');
 manager.autoUpdate=enabled;
 for(const mesh of root.children){
   if(!mesh.name.startsWith('Flora / '))continue;
   mesh.userData.select??=mesh.onBeforeRender;
   mesh.onBeforeRender=enabled?mesh.userData.select:()=>{};
 }
 game.camera.position.set(x,y,z);game.camera.lookAt(u,v,w);game.camera.updateMatrixWorld(true);
 game.time=4;
};
function drain(){gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,output)}
function draw(){game.time+=.0167;game.field.update(.0167,game.time);screen.draw(game,.0167)}
window.surge=async()=>{
  const before=sample();
  for(const q of [5,0,4,1,3,2,0,5]){
    profile.quality=q;screen.configure(game);
    // Deliberately render before the high-detail image promises settle.
    draw();drain();
    if(gl.getError())throw Error('GL error switching to '+q);
  }
  await game.field.ready;draw();drain();
  const extension=gl.getExtension('WEBGL_lose_context');
  if(!extension)throw Error('Context loss extension unavailable');
  await new Promise((resolve,reject)=>{
    const watchdog=setTimeout(()=>reject(Error('Context recovery timeout')),12000);
    canvas.addEventListener('webglcontextrestored',()=>{clearTimeout(watchdog);resolve()},{once:true});
    canvas.addEventListener('webglcontextlost',e=>{
      e.preventDefault();live.clear();bound.clear();setTimeout(()=>extension.restoreContext(),84);
    },{once:true});
    extension.loseContext();
  });
  await new Promise(r=>requestAnimationFrame(r));
  const reported=gl.getError();
  console.log('Immediately after context restoration, before new GL commands',reported,gl.isContextLost());
  // Match the game's recovery path. It deliberately starts at balanced
  // quality after a driver reset before allowing later quality changes.
  for(const q of [1,5,1,4,0]){
    profile.quality=q;screen.configure(game);
    const configureError=gl.getError();if(configureError)throw Error('GL configure '+q+' error '+configureError);
    await game.field.ready;draw();drain();
    const renderError=gl.getError();if(renderError)throw Error('GL render '+q+' error '+renderError);
  }
  return {before,restored:sample(),frames:screen.tris,code:gl.getError()};
};
window.profileGrade=async q=>{
 if(q!==profile.quality){profile.quality=q;screen.configure(game);await game.field.ready}
 for(let i=0;i<3;i++)draw();
 drain();
 const batches=[];
 for(let j=0;j<5;j++){
   const start=performance.now();
   for(let i=0;i<4;i++)draw();
   drain();batches.push(+((performance.now()-start)/4).toFixed(3));
 }
 const image=canvas.toDataURL('image/webp',.903);
 return {image,metric:{id:game.map,q,...sample(),draws:screen.calls,tris:screen.tris,batches,
  ms:batches.slice().sort((a,b)=>a-b)[2],error:gl.getError()}};
};
`;
const built=await build({stdin:{contents:code,resolveDir:resolve('.')},bundle:true,write:false,format:'iife',
 define:{TEST:'true'},loader:{'.webp':'dataurl','.png':'dataurl','.jpg':'dataurl','.hdr':'binary'}});
const compare=process.argv.includes('--frustum');
const seq=process.argv.slice(3).filter(p=>!p.startsWith('--'));
const rows=[];
await background(async({page,run})=>{
  let warnings=0;
  page.on('console',msg=>{
    if(/GL_INVALID|context|program|WebGL/i.test(msg.text())&&warnings++<12)
      console.log('WebGL',msg.text().slice(0,320));
  });
  await page.addScriptTag({content:built.outputFiles[0].text});
  for(const plan of seq.length?seq:['6:1050','0:150','2:15']){
    const [id,grades]=plan.split(':');
    console.log('Device',await run(id=>window.begin(id),+id));
    for(const q of grades){
      const {image,metric}=await run(q=>window.profileGrade(q),+q);
      rows.push(metric);console.log(metric);
      await writeFile(root+'/'+label+'-'+id+'-'+q+'.webp',Buffer.from(image.split(',')[1],'base64'));
      if(metric.error)throw Error('WebGL error '+metric.error);
    }
    if(compare){
      const angles=[[4.4,1.6,-6,17,2.1,-14],[0,4.96,1.8,-28,4.6,17],[2,15,24,0,.18,-6]];
      for(const [j,pose] of angles.entries())for(const before of [1,0]){
        await run(p=>window.cullTest(p),[...pose,!before]);
        const {image,metric}=await run(q=>window.profileGrade(q),+grades.at(-1));
        rows.push({...metric,before,angle:j});
        console.log('Frame',j,before?'all':'culled',metric.ms,metric.tris);
        await writeFile(root+'/'+label+'-sweep-'+j+'-'+before+'.webp',Buffer.from(image.split(',')[1],'base64'));
      }
    }
    if(process.argv.includes('--restore')&&id===seq[0].split(':')[0])
      for(let j=0;j<(process.argv.includes('--twice')?2:1);j++)console.log('Recovery',j+1,await run(()=>window.surge()));
    console.log('released',await run(()=>window.begin(-1)));
  }
},{file:'tests/field-hand-scene.html',width:896,height:504});
await writeFile(root+'/'+label+'.json',JSON.stringify(rows,null,2));

