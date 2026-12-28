import {build} from 'esbuild';
import {mkdir,writeFile} from 'node:fs/promises';
import {background} from './background.mjs';
const path='tests/gait-out',file=path+'/blank.html';
await mkdir(path,{recursive:true});await writeFile(file,'<!doctype html><title>Movement verification</title>');
const label=process.argv[2]||'after';
const code=await build({bundle:true,write:false,format:'iife',stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three';
import {createEnemy,createOperator,createZombie,setOperatorQuality} from './src/operators.js';
const rows=[
 {label:'PATROL     0.85 m/s',v:.85,s:0,step:.166},
 {label:'STRAFE     0.95 m/s',v:0,s:.95,step:.142},
 {label:'BACK       1.40 m/s',v:-1.4,s:0,step:.127},
 {label:'RUSH       3.80 m/s',v:3.8,s:0,step:.084},
 {label:'RUNNER     4.55 m/s',v:4.55,s:0,step:.078,z:true},
 {label:'REMOTE     2.50 m/s',v:.92,s:-2.32,step:.104,remote:true}];
const W=236,H=285,cols=6;
setOperatorQuality(1);
window.compose=async()=>{
 const result=document.createElement('canvas');result.width=W*cols;result.height=H*rows.length;
 const c=result.getContext('2d');
 const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
 renderer.setSize(W,H);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.16;
 const cam=new T.PerspectiveCamera(40,W/H,.02,16);
 const s=new T.Scene();s.background=new T.Color(0x9aabb0);
 s.add(new T.HemisphereLight(0xeaf7ff,0xb08f75,1.76));
 for(const [x,y,z,p,k]of [[3.6,5,-3.1,2.98,0xffebca],[-4,3,3,2.72,0xb1dbff],[-1,2,-3,.85,0xe4efff]]){
  const d=new T.DirectionalLight(k,p);d.position.set(x,y,z);s.add(d);
 }
 const plane=new T.Mesh(new T.PlaneGeometry(60,60),new T.MeshStandardMaterial({color:0x434f53,roughness:.8}));
 plane.rotation.x=-Math.PI/2;plane.position.y=-.003;s.add(plane);
 const grid=new T.GridHelper(52,104,0x9ab0bb,0x7f9398);s.add(grid);
 for(let j=0;j<rows.length;j++){
  const cfg=rows[j],model=cfg.remote?createOperator(s,{actor:4,head:2,vest:2,suit:3},0):cfg.z?createZombie(s,1):createEnemy(s,j%3,j%2);
  const root=model.root,trans=new T.Vector3(cfg.s,0,-cfg.v),speed=Math.min(1,trans.length()/(cfg.remote?5:3.6));
  const view=cfg.s?new T.Vector3(1.36,1.14,-2.73):new T.Vector3(3.04,1.19,-.89);
  let frame=0;model.resetGait?.();
  for(let i=0;i<cols;i++){
   const last=Math.round((.735+cfg.step*i)*60);
   while(frame<last){
    frame++;root.position.addScaledVector(trans,1/60);
    model.update(1/60,{time:frame/60,speed,display:false,lean:cfg.remote?0:undefined});
   }
   cam.position.copy(root.position).add(view);cam.lookAt(root.position.x,.91,root.position.z);
   renderer.render(s,cam);
   c.drawImage(renderer.domElement,i*W,j*H);
   c.fillStyle='#122032';c.font='bold 13px monospace';if(i===0)c.fillText(cfg.label,9,j*H+21);
   c.fillStyle='#d0d6da';c.fillRect(i*W,j*H,W,1.4);
  }
  model.dispose();
 }
 renderer.dispose();return result.toDataURL('image/png');
}
`}});
await background(async({page,run})=>{
 await page.addScriptTag({content:code.outputFiles[0].text});
 const data=await run(()=>window.compose());
 await writeFile(path+'/'+label+'.png',Buffer.from(data.split(',')[1],'base64'));
},{file,width:640,height:450});

