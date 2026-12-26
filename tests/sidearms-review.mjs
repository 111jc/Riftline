// Compact 3x3 visual regression plates in a single WebGL context.
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {resolve} from 'node:path';
const src=`
import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createGun} from './src/op-weapons.js';
import {createArms} from './src/op-arms.js';
import {setOperatorQuality} from './src/op-quality.js';
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
const w=592,h=332;
r.setSize(3*w,3*h);r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.02;
const env=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.025).texture;
document.body.style.margin='0';document.body.append(r.domElement);
r.setScissorTest(true);setOperatorQuality(5);
function stage(){
  const s=new T.Scene();
  s.environment=env;s.environmentIntensity=.83;
  const main=new T.DirectionalLight(0xffe3b9,3.05);main.position.set(.51,.6,.29);
  const fill=new T.DirectionalLight(0xf1f7ff,1.82);fill.position.set(-.64,.49,-.42);
  s.add(main,fill,new T.HemisphereLight(0xe8f4ff,0xb4a38e,1.63));
  return s;
}
const samples=[];
for(let id=6;id<=14;id++){
  const object=createGun(id,0),s=stage();s.add(object);
  const b=new T.Box3().setFromObject(object),d=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3());
  const w0=Math.max(d.z,d.y*w/h);
  const a=stage(),arms=createArms(a);arms.set(id,0);
  samples.push({s,a,object,arms,d,c,w0,id});
}
window.viewPlate=mode=>{
  samples.forEach(({s,a,object,arms,d,c,w0,id},j)=>{
    const catalog=mode==='profile'||mode==='angle';
    const cam=new T.PerspectiveCamera(catalog?25:60,w/h,.009,10);
    const scene=catalog?s:a;
    if(catalog){
      cam.position.set(...(mode==='angle'?[-1,.44,.67]:[-1,.13,-.02])).normalize().multiplyScalar(w0*(mode==='angle'?1.44:1.51)).add(c);
      cam.lookAt(c);scene.background=new T.Color(j%2?0x889aa0:0x96a5ab);
    }else{
      arms.update(.017,{ads:mode==='ads'?1:0,time:4.5,inspect:mode==='inspect'?.37:0,reload:mode==='reload'?.31:0});
      scene.background=new T.Color(j%2?0x6f7e84:0x95a4ab);
    }
    const x=j%3*w,y=(2-Math.floor(j/3))*h;
    r.setViewport(x,y,w,h);r.setScissor(x,y,w,h);r.render(scene,cam);
  });
};
`;
const code=(await build({stdin:{contents:src,resolveDir:resolve('.')},write:false,bundle:true,format:'iife'})).outputFiles[0].text;
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const p=await browser.newPage({viewport:{width:1776,height:996}});
 p.on('console',m=>{if(m.type()==='error'){console.log(m.text());process.exitCode=1;}});
 p.on('pageerror',e=>{console.log(e);process.exitCode=1;});
 await p.addScriptTag({content:code});
 for(const mode of ['profile','angle','hip','ads','inspect','reload']){
   await p.evaluate(m=>window.viewPlate(m),mode);
   await p.screenshot({path:'tests/sidearms-'+mode+'.jpg',quality:94});console.log('ok',mode);
 }
}finally{await browser.close();}

