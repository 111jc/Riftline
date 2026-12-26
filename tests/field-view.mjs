// Offline map-only rendering check. Run with Node from the project directory.
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
const quality=Number(process.argv.find(v=>v.startsWith('--quality='))?.split('=')[1]??1);
const output='tests/field-shots'+(quality===1?'':'-'+quality);
await mkdir(output,{recursive:true});
const src=`
import * as T from 'three';
import {createField} from './src/field.js';
import sky from './assets/sky.webp';
import storm from './assets/storm.webp';
import {Weather} from './src/weather.js';
import {RoadReflection} from './src/reflection.js';
import {Film} from './src/film.js';
import {grades} from './src/quality.js';
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
renderer.setSize(1280,720);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
renderer.shadowMap.autoUpdate=false;
renderer.toneMapping=T.ACESFilmicToneMapping;
document.body.style.margin='0';document.body.append(renderer.domElement);
const gl=renderer.getContext();
console.log(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL));
let scene,cam,f,weather,reflections,film,game;
window.start=async id=>{
  if(reflections){reflections.dispose();reflections=null;}
  weather?.dispose();film?.dispose();
  if(f)f.dispose();
  scene=new T.Scene(),cam=new T.PerspectiveCamera(72,1280/720,.055,500);
  game={scene,handScene:new T.Scene(),map:id,profile:{quality:${quality}},legs:{root:new T.Group()},camera:cam,time:0};
  const env=await new T.TextureLoader().loadAsync(id?storm:sky);
  env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.SRGBColorSpace;
  scene.background=scene.environment=env;scene.backgroundIntensity=1.52;
  scene.backgroundRotation.y=scene.environmentRotation.y=id?2.81:1.75;scene.backgroundBlurriness=.016;
  scene.environmentIntensity=id?.78:.66;
  scene.fog=new T.FogExp2(id?0x9fb1c3:0xd7c7b0,id?.0092:.0062);
  const key=game.sun=new T.DirectionalLight(id?0xfaf6f4:0xffd6a2,id?2.13:3.97);
  key.position.set(.78,.62,-.32).normalize().multiplyScalar(170);key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-91,right:91,bottom:-91,top:91,near:12,far:320});key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias=-.00010;key.shadow.normalBias=.025;
  scene.add(key,key.target,new T.HemisphereLight(id?0xc3daff:0xd5e6ff,id?0x81888c:0xc69978,id?1.22:1.09));
  if(${process.argv.includes('--raking')}) game.sun.position.set(.78,.6,-.27).normalize().multiplyScalar(144);
  game.sun.shadow.mapSize.set(2048,2048);
  renderer.toneMappingExposure=id?1.15:1.07;
  const start=performance.now();
  f=createField(scene,id,undefined,${quality});await f.ready;renderer.shadowMap.needsUpdate=true;
  if(${process.argv.includes('--full')&&quality>=2}){
    const q=${quality};
    game.field=f;
    weather=new Weather(game,q);
    scene.environment=weather.env;
    scene.environmentRotation.y=.606-Math.atan2(weather.sunDir.z,weather.sunDir.x);
    key.position.copy(weather.sunDir).multiplyScalar(170);
    key.color.setHex(id?0xffedd9:0xffd39a);key.intensity=id?2.24:4.55;
    scene.fog.density=id?.0062:.0038;
    film=new Film(grades[q],id,q);film.size(1280,720);
    if(id&&q>=3){reflections=new RoadReflection(game,.4,q);reflections.size(1280,720);}
  }
  console.log(f.name,'constructed + decoded ms',Math.round(performance.now()-start));
};
window.switchGrade=async q=>{
  await f.setQuality(q);renderer.shadowMap.needsUpdate=true;renderer.render(scene,cam);
  console.log('quality',q,'textures',renderer.info.memory.textures,'geometries',renderer.info.memory.geometries);
};
window.look=([x,y,z,tx,ty,tz,blast,advance=0])=>{
  if(blast){f.blast(new T.Vector3(...blast),6.5,260);renderer.shadowMap.needsUpdate=true;}
  for(let i=0;i<=advance;i++)f.update(.016,1+.016*i);
  cam.position.set(x,y,z);cam.lookAt(tx,ty,tz);
  if(film){
    game.time+=.5;cam.updateMatrixWorld();weather.update(game,.05);
    reflections?.draw(renderer);film.draw(renderer,game,weather.sunDir);
  }else{
    renderer.render(scene,cam);console.log(renderer.info.render.calls,'calls',renderer.info.render.triangles,'triangles');
  }
};
window.bench=async()=>{
  const t=[],start=performance.now();let prev=start;
  for(let i=0;i<125;i++){
    await new Promise(requestAnimationFrame);
    cam.position.set(Math.sin(i/14)*4,1.7,53-i*.28);cam.lookAt(0,1,-25);
    f.update(1/60,i/60);renderer.render(scene,cam);
    const now=performance.now();if(i>10)t.push(now-prev);prev=now;
  }
  t.sort((a,b)=>a-b);console.log('frame p50/p95',t[Math.floor(t.length*.5)].toFixed(2),t[Math.floor(t.length*.95)].toFixed(2),'ms');
};
`;
const code=(await build({stdin:{contents:src,resolveDir:resolve('.')},write:false,bundle:true,loader:{'.webp':'dataurl','.hdr':'binary'},format:'iife'})).outputFiles[0].text;
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:1280,height:720}});
page.on('pageerror',e=>{console.error(e.stack);process.exitCode=1;});
page.on('console',m=>{console.log(m.type(),m.text().slice(0,2900));if(m.type()==='error')process.exitCode=1;});
try{
  await page.addScriptTag({content:code});
  for(let i=0;i<2;i++){
    await page.evaluate(i=>window.start(i),i);
    const points=[
      [0,1.66,57,0,1.55,0],
      [9,1.68,42,-17,3,28],
      [-4,2,25,12,3,-6],
      [0,55,98,0,0,0],
      [33,1.68,8,31,5,-25],
      [-29,5.75,-2,4,4,-13],
      [18,1.66,23,24,2,29],
      i?[15,1.65,45,18,2,35,[14,1.8,37]]:[-17,1.65,49,-14,2,39,[-17,1.8,42]],
      i?[15,1.65,42,18,2,35,null,165]:[-16,1.65,45,-14,2,39,null,165],
      i?[64,1.61,18,87,4,-6]:[21,1.63,39,20,3,25],
      i?[-61,1.72,-55,-40,10,-101]:[-10,1.7,-49,-25,9,-62],
      i?[17,1.71,8,-4,2,-31]:[-22,1.66,16,-30,2,5],
      [0,1.61,54,-1,0,50],
      [8,1.61,55,14,.25,51],
      i?[14,1.78,40,18,2,37]:[-21,1.66,25,-25,2.4,20],
      i?[30,1.8,36,19,5,19]:[-61,1.61,5,-73,6,-20],
      i?[64,4,35,83,2,3]:[2,1.7,34,-8,5,23]
    ];
    for(let j=0;j<points.length;j++) {
      if(process.argv.includes('--quick')&&!(i?[0,10,14,16]:[0,1,14,16]).includes(j))continue;
      await page.evaluate(v=>window.look(v),points[j]);
      await page.screenshot({path:output+'/'+i+'-'+j+'.jpg',quality:95});
    }
    if(process.argv.includes('--switch'))for(const q of [1,0,2,3,4,5,2,1])await page.evaluate(q=>window.switchGrade(q),q);
    if(process.argv.includes('--bench'))await page.evaluate(()=>window.bench());
  }
}finally{await browser.close();}

