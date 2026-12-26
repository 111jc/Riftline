// Five views of every weapon share a single small isolated WebGL context.
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),dir=resolve(root,'tests/longarms-out');
const expansion=process.argv.includes('--expansion');
const selection=expansion?Array.from({length:12},(_,i)=>i+30):[15,16,17,18,19,26,27,28,29];
await mkdir(dir,{recursive:true});
const code=`
import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createGun,weapons} from './src/op-weapons.js';
import {createArms} from './src/op-arms.js';
import {setOperatorQuality} from './src/op-quality.js';
setOperatorQuality(5);
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
const w=594,h=330;
renderer.setSize(w,h);renderer.toneMapping=T.ACESFilmicToneMapping;
const scene=new T.Scene();
const sun=new T.DirectionalLight(0xffe8bf,2.71);
sun.position.set(.56,.85,.41);
const bounce=new T.DirectionalLight(0xc5e1ff,1.55);
bounce.position.set(-.66,.54,-.61);
scene.add(sun,bounce,new T.HemisphereLight(0xd9ebff,0x928470,1.41));
scene.environment=new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(),.02).texture;
scene.environmentIntensity=.86;
const canvas=document.createElement('canvas');
canvas.width=3*w;canvas.height=${Math.ceil(selection.length/3)}*h;
const ctx=canvas.getContext('2d');
const ids=${JSON.stringify(selection)};
const cam=new T.PerspectiveCamera(32,w/h,.005,6);
const arms=createArms(scene);
window.sheet=async mode=>{
  const side=mode==='catalog'||mode==='right';
  for(let j=0;j<ids.length;j++){
    const id=ids[j],s=weapons[id];let gun;
    const t=performance.now();
    if(side){
      arms.root.visible=false;
      scene.background=new T.Color(0x667780);
      gun=createGun(id);scene.add(gun);
      const b=new T.Box3().setFromObject(gun),size=b.getSize(new T.Vector3()),center=b.getCenter(new T.Vector3());
      cam.fov=31;
      const dir=new T.Vector3(mode==='right'?1:-1,.22,mode==='right'?.46:.072).normalize();
      const axisX=new T.Vector3(0,1,0).cross(dir).normalize(),axisY=dir.clone().cross(axisX);
      const tan=Math.tan(cam.fov*Math.PI/360);
      let offset=0;
      for(let j=0;j<8;j++){
        const p=new T.Vector3((j&1?.5:-.5)*size.x,(j&2?.5:-.5)*size.y,(j&4?.5:-.5)*size.z);
        const extent=Math.max(Math.abs(p.dot(axisX))/cam.aspect,Math.abs(p.dot(axisY)));
        offset=Math.max(offset,p.dot(dir)+extent/tan);
      }
      cam.position.copy(dir).multiplyScalar(offset*1.076).add(center);
      cam.lookAt(center);
    }else{
      scene.background=new T.Color(0xa7b8bc);
      cam.fov=60;cam.position.set(0,0,0);cam.rotation.set(0,0,0);
      arms.set(id);arms.update(1/60,{time:10.5,ads:mode==='ads'?1:0,inspect:mode==='inspect'?.42:0,reload:mode==='reload'?.32:0});
    }
    cam.updateProjectionMatrix();
    if(j===0&&gun){
      const u=gun.children[0].material.userData.gear;
      while(!u.gearScansReady.value&&performance.now()-t<3000)await new Promise(ok=>setTimeout(ok,25));
    }
    renderer.render(scene,cam);
    const x=j%3*w,y=Math.floor(j/3)*h;
    ctx.drawImage(renderer.domElement,x,y,w,h);
    ctx.fillStyle='#112029';ctx.fillRect(x,y,119,27);
    ctx.fillStyle='white';ctx.font='bold 16px monospace';ctx.fillText(s.name,x+9,y+20);
    ctx.strokeStyle='#273038';ctx.lineWidth=2;ctx.strokeRect(x,y,w,h);
    if(gun)gun.userData.dispose();
  }
  return canvas.toDataURL('image/jpeg',.934);
};
`;
const js=(await build({stdin:{contents:code,resolveDir:root},bundle:true,write:false,format:'iife'})).outputFiles[0].text;
const browser=await chromium.launch({headless:true,channel:'msedge'});
try{
 const page=await browser.newPage({viewport:{width:640,height:360}});
 page.on('pageerror',err=>{console.error(err);process.exitCode=1;});
 page.on('console',msg=>{if(msg.type()==='error'){console.log(msg.text());process.exitCode=1;}});
 await page.addScriptTag({content:js});
 for(const name of ['catalog','hip','ads','reload','right']){
   const img=await page.evaluate(key=>window.sheet(key),name);
   await writeFile(resolve(dir,(expansion?'expansion-':'')+name+'.jpg'),Buffer.from(img.split(',')[1],'base64'));
   console.log(name,'pass');
 }
}finally{await browser.close();}
