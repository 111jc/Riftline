import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {mkdir} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const dir=resolve(root,'tests/fleet-out');
await mkdir(dir,{recursive:true});
const src=`
import * as T from 'three';
import {Screen} from './src/renderer.js';
import {createFleet,createProp} from './src/fleet.js';
import {createField} from './src/field.js';
const canvas=document.createElement('canvas');
document.body.append(canvas);
document.body.style.margin='0';
const scr=new Screen(canvas,{autoScale:0,quality:1,resolution:100,limit:1}),r=scr.r,gl=r.getContext();
console.log('GPU',scr.gpu);
const cam=new T.PerspectiveCamera(70,16/9,.05,500),aux=cam.clone();
let scene,field,fleet,g;
const up=new T.Vector3(0,1,0);
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const pixel=new Uint8Array(4);
function render(){
  r.info.reset();r.clear();r.render(scene,cam);
}
function sync(){gl.readPixels(280,280,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);}
window.map=async id=>{
  if(field){field.dispose();fleet.dispose();g.sun.shadow.dispose();scr.clear();scene.clear();}
  scene=new T.Scene();g={scene,handScene:new T.Scene(),camera:cam,handCamera:aux,map:id,time:0};
  scr.lights(g);
  field=g.field=createField(scene,id);
  const start=performance.now();
  fleet=createFleet(scene,field);
  console.log('map',id,'create ms',Math.round(performance.now()-start));
  await field.ready;
  scr.configure(g);
  for(const [type,points] of [['terminal',field.sites],['barrel',field.barrels],['supply',field.loot],['beacon',[field.exit]]]){
    for(const [x,z] of points){const prop=createProp(type);prop.position.set(x,0,z);scene.add(prop);}
  }
  scr.probe(g);r.shadowMap.needsUpdate=true;
  field.update(.016,1);fleet.update(.016);
  cam.position.set(0,1.67,57);cam.lookAt(0,1.67,0);render();sync();
};
window.view=(c,j)=>{
  const car=fleet.cars[c],p=car.pos;
  const aim=car.yaw;
  if(j===0){
    cam.position.copy(p).add(v([3.878,2.421,5.61][c],[1.62,1.46,1.826][c],[-3.624,-2.11,-4.493][c]));
    cam.lookAt(v(p.x,[1.14,.704,1.542][c],p.z+(c===2?1.2:0)));
  }else{
    for(let s=0;s<70;s++)fleet.update(1/60,car,{forward:0,ascend:c===2?1:0,yaw:aim,pitch:-.13,strafe:0,fire:false},()=>{});
    const anchor=p.clone().addScaledVector(up,car.height*(c===2?1.06:1.02));
    const pitch=-.13,offset=v(-Math.sin(aim)*Math.cos(pitch),Math.sin(pitch),-Math.cos(aim)*Math.cos(pitch)).multiplyScalar(-[6.42,4.1,10.75][c]);
    offset.y+=[1.3,.81,1.53][c];cam.position.copy(anchor).add(offset);cam.rotation.set(pitch,aim,0,'YXZ');
  }
  r.shadowMap.needsUpdate=true;render();sync();
  console.log('render',c,j,r.info.render.calls,r.info.render.triangles,p.toArray());
};
window.perf=()=>{
  cam.position.set(0,6,71);cam.lookAt(0,1,27);
  const saved=new Map();for(const o of scene.children)saved.set(o,o.visible);
  scene.background=null;scene.fog=null;
  for(const o of scene.children)if(!(o.isLight||fleet.cars.some(c=>o===c.root)))o.visible=false;
  const results=[];
  for(const z of [72,121]){
    cam.position.z=z;cam.lookAt(2,1.3,48);
    const run=()=>{
      for(let i=0;i<12;i++)render();sync();
      const t=performance.now();
      for(let i=0;i<140;i++)render();sync();
      results.push({z,calls:r.info.render.calls,triangles:r.info.render.triangles,ms:(performance.now()-t)/140});
    };
    run();run();
  }
  for(const [o,vis] of saved)o.visible=vis;
  return {size:[canvas.width,canvas.height],results};
};
`;
const p=await build({stdin:{contents:src,resolveDir:root},loader:{'.webp':'dataurl'},write:false,bundle:true,format:'iife'});
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1600,height:900}});
 page.on('console',e=>{console.log(e.text());if(e.type()==='error')process.exitCode=1;});
 page.on('pageerror',e=>{console.error(e);process.exitCode=1;});
 await page.addScriptTag({content:p.outputFiles[0].text});
 const quick=process.argv.includes('--quick');
 for(let map=0;map<(quick?1:2);map++){
  await page.evaluate(i=>window.map(i),map);
  for(let c=0;c<3;c++)for(let j=0;j<2;j++){
   await page.evaluate(([c,j])=>window.view(c,j),[c,j]);
   await page.screenshot({path:resolve(dir,'map-'+map+'-'+c+'-'+j+'.jpg'),quality:93});
  }
  if(!map)console.log(await page.evaluate(()=>window.perf()));
 }
}finally{await browser.close();}
