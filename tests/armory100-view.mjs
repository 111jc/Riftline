// Independent visual regression for the enlarged catalogue. The bundle lives
// in memory. This page never opens the user's game or touches its saves.
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const output=resolve(root,'tests/armory100-view');
await mkdir(output,{recursive:true});
const src=`
import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createGun,weapons} from './src/op-weapons.js';
import {createArms} from './src/op-arms.js';
import {setOperatorQuality} from './src/op-quality.js';
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
const gl=r.getContext();
r.toneMapping=T.ACESFilmicToneMapping;
const lost={count:0};r.domElement.addEventListener('webglcontextlost',e=>lost.count++);
const env=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.036).texture;
const scene=new T.Scene(),sun=new T.DirectionalLight(0xffeace,2.86),fill=new T.DirectionalLight(0xbfddeb,1.6);
sun.position.set(.42,.86,.27);fill.position.set(-.72,.52,-.47);
scene.add(sun,fill,new T.HemisphereLight(0xe9faff,0x928c71,1.5));
scene.environment=env;scene.environmentIntensity=.74;
const cam=new T.PerspectiveCamera(33,1,.012,10);
setOperatorQuality(3);
const rig=createArms(scene);
const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
function place(g,right){
  const box=new T.Box3().setFromObject(g),extent=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
  const eye=new T.Vector3(right?1:-1,right?.31:.148,right?.24:.05).normalize();
  const X=new T.Vector3(0,1,0).cross(eye).normalize(),Y=eye.clone().cross(X);
  let range=0;
  const tan=Math.tan(31*Math.PI/360);
  for(let k=0;k<8;k++){
    const p=new T.Vector3((k&1?.5:-.5)*extent.x,(k&2?.5:-.5)*extent.y,(k&4?.5:-.5)*extent.z);
    range=Math.max(range,p.dot(eye)+Math.max(Math.abs(p.dot(X))/cam.aspect,Math.abs(p.dot(Y)))/tan);
  }
  cam.fov=31;cam.position.copy(center).addScaledVector(eye,range*1.056);cam.lookAt(center);
}
window.sheet=async({cells,cols=4,width=464,height=254,quality=3})=>{
  r.setSize(width,height);cam.aspect=width/height;
  setOperatorQuality(quality);
  canvas.width=width*cols;canvas.height=height*Math.ceil(cells.length/cols);
  ctx.fillStyle='#4d5f68';ctx.fillRect(0,0,canvas.width,canvas.height);
  for(let i=0;i<cells.length;i++){
    const [id,mode,parts=[0,0,0,0,0],skin=0]=cells[i],s=weapons[id];
    let gun;
    if(mode==='stock'||mode==='right'){
      rig.update(0,{time:3,ads:0});rig.root.visible=false;
      gun=createGun(id,skin,parts);scene.add(gun);
      scene.background=new T.Color(0x657984);place(gun,mode==='right');
    }else{
      scene.background=new T.Color(0xb3bfc2);
      cam.fov=60;cam.position.set(0,0,0);cam.rotation.set(0,0,0);
      rig.set(id,skin,parts);rig.update(.016,{time:7.43,ammo:0,stock:150,ads:mode==='ads'?1:0,
        reload:mode==='reload'?.316:mode==='charge'?.768:0,inspect:mode==='inspect'?.45:0});
    }
    if(!i&&gun){
      const mat=gun.children[0].material.userData.gear,t=performance.now();
      while(!mat.gearScansReady.value&&performance.now()-t<3450)await new Promise(ok=>setTimeout(ok,24));
    }
    cam.updateProjectionMatrix();
    r.render(scene,cam);
    const x=i%cols*width,y=Math.floor(i/cols)*height;
    ctx.drawImage(r.domElement,x,y,width,height);
    ctx.fillStyle='#182832';ctx.fillRect(x,y,153,19);ctx.font='bold 13px monospace';
    ctx.fillStyle='#ecf7fa';ctx.fillText(id+' '+s.name+' '+parts.join(''),x+6,y+14);
    ctx.strokeStyle='#152834';ctx.strokeRect(x,y,width,height);
    if(gun)gun.userData.dispose();
  }
  return [canvas.toDataURL('image/jpeg',.932),lost.count,r.info.memory.geometries];
};
`;
const js=(await build({stdin:{contents:src,resolveDir:root},bundle:true,write:false,format:'iife'})).outputFiles[0].text;
const browser=await chromium.launch({channel:'msedge',headless:true});
const failures=[];
try{
  const page=await browser.newPage({viewport:{width:640,height:400}});
  // This isolated page has no input path. Also block capture before any
  // scripts run, in case the renderer imports a new module in the future.
  const disableCapture=()=>{
    for(const key of ['requestPointerLock','setPointerCapture']){
      Object.defineProperty(Element.prototype,key,{configurable:true,value:()=>undefined});
    }
  };
  await page.addInitScript(disableCapture);
  await page.evaluate(disableCapture);
  page.on('pageerror',e=>failures.push(e.stack));
  page.on('crash',()=>failures.push('page crash'));
  page.on('console',e=>{if(e.type()==='error')failures.push(e.text().slice(0,500));});
  await page.addScriptTag({content:js});
  const sheet=async(name,params)=>{
    const [url,lost,geos]=await page.evaluate(p=>window.sheet(p),params);
    assert.equal(lost,0);assert.deepEqual(failures,[]);
    await writeFile(resolve(output,name+'.jpg'),Buffer.from(url.split(',')[1],'base64'));
    console.log(name,params.cells.length,'views',geos,'live GPU geometries');
  };
  const configs=[[0,0,0,0,0],[1,1,1,1,1],[2,2,2,2,2],[3,3,3,3,3],[0,1,1,2,4]];
  for(const [lo,hi] of [[42,56],[57,66],[67,79],[80,92],[93,99]]){
    const ids=Array.from({length:hi+1-lo},(_,i)=>i+lo);
    await sheet('stock-'+lo,{cells:ids.map(i=>[i,'stock'])});
    if(process.argv.includes('--quick'))continue;
    for(const mode of ['hip','ads','reload'])await sheet(mode+'-'+lo,{cells:ids.map(i=>[i,mode])});
  }
  for(const ids of [[42,43,44],[0,6,16,28],[47,62,74,91],[39,59,80,98]]){
    await sheet('builds-'+ids[0],{cols:5,width:413,height:254,cells:ids.flatMap(i=>configs.map(c=>[i,'right',c]))});
    if(!process.argv.includes('--quick'))await sheet('scopes-'+ids[0],{cols:5,width:391,height:226,cells:ids.flatMap(i=>configs.map(c=>[i,'ads',c]))});
  }
  await sheet('featured',{cols:2,width:826,height:394,quality:5,cells:[42,43,44].flatMap(i=>[[i,'right'],[i,'hip']])});
  assert.deepEqual(failures,[]);
}finally{await browser.close();}
