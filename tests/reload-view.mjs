// Isolated low-resolution hand-rig review. No application bundle is written.
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const dir=resolve(root,'tests/reload-review');
await mkdir(dir,{recursive:true});
const src=`
import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {weapons} from './src/op-weapons.js';
import {createArms} from './src/op-arms.js';
import {setOperatorQuality} from './src/op-quality.js';
setOperatorQuality(1);
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
const w=372,h=209;
r.setSize(w,h);r.toneMapping=T.ACESFilmicToneMapping;
const env=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.05).texture;
const scene=new T.Scene(),sun=new T.DirectionalLight(0xffe0bb,3.3),bounce=new T.DirectionalLight(0xabcdef,1.59);
sun.position.set(.48,.84,.37);bounce.position.set(-.68,.47,-.47);
scene.add(sun,bounce,new T.HemisphereLight(0xd7eaff,0xaaa497,1.43));
scene.environment=env;scene.environmentIntensity=.61;scene.background=new T.Color(0x8b9eaa);
const cam=new T.PerspectiveCamera(60,w/h,.012,5),rig=createArms(scene);
window.review=(ids,frames)=>{
 const cv=document.createElement('canvas');cv.width=w*frames.length;cv.height=h*ids.length;
 const c=cv.getContext('2d');
 for(let j=0;j<ids.length;j++){
   const i=ids[j];rig.set(i);
   for(let k=0;k<frames.length;k++){
     const f=frames[k];
     rig.update(.016,{time:5+f,reload:f,ammo:0,stock:90});
     r.render(scene,cam);
     const x=k*w,y=j*h;
     c.drawImage(r.domElement,x,y,w,h);
     c.fillStyle='#1c2327';c.fillRect(x,y,125,23);c.font='bold 15px monospace';c.fillStyle='#eee';
     c.fillText(weapons[i].name+' / '+Math.round(100*f),x+6,y+17);c.strokeStyle='#24353e';c.strokeRect(x,y,w,h);
   }
 }
 return cv.toDataURL('image/jpeg',.925);
};
`;
const program=await build({stdin:{contents:src,resolveDir:root},bundle:true,format:'iife',write:false});
const browser=await chromium.launch({headless:true,channel:'msedge'});
try{
 const page=await browser.newPage({viewport:{width:410,height:240}});
 page.on('pageerror',e=>{console.error(e);process.exitCode=1;});
 page.on('console',m=>{if(m.type()==='error'){console.log(m.text());process.exitCode=1;}});
 await page.addScriptTag({content:program.outputFiles[0].text});
 const sets=[[0,1,2,4,5,7],[3,14,17,20,27,28],[9,22,30,33,34,39],[10,15,18,23,37,41],
   [6,8,11,12,13,16],[19,21,24,25,26,29],[31,32,35,36,38,40]];
 for(const [k,ids] of sets.entries()){
   const pixels=await page.evaluate(ids=>window.review(ids,[.13,.235,.33,.527,.674,.777]),ids);
   await writeFile(resolve(dir,'sheet-'+k+'.jpg'),Buffer.from(pixels.split(',')[1],'base64'));
   console.log(ids.map(String).join(' '));
 }
}finally{await browser.close();}
