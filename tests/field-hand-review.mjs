// Isolated renderer only. No gameplay page, canvas input or focus API is used.
import {background} from './background.mjs';
import {build} from 'esbuild';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const small=process.argv.includes('--overview');
const tasks=process.argv.slice(2).filter(t=>!t.startsWith('--'));
const out='tests/field-hand-shots';
await mkdir(out,{recursive:true});
const source=`
import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createArms} from './src/op-arms.js';
import {weapons} from './src/op-weapons.js';
import {setOperatorQuality} from './src/op-quality.js';
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.setSize(${small?640:1120},${small?360:630});
const env=new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(),.025);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,16/9,.012,10);
const sun=new T.DirectionalLight(0xffe1bb,3.18);sun.position.set(.78,.61,-.32);
scene.add(sun,new T.HemisphereLight(0xd7e8ff,0xab9481,1.31));
scene.background=new T.Color(0x9ba9ad);scene.environment=env.texture;scene.environmentIntensity=.82;
const arms=createArms(scene);
window.handReview=async (request)=>{
 const [id,raw,view='fps',grade='3',part='0',ammo='0']=request.split('-');
 const index=+id;
 const pose=raw.startsWith('a')?'ads':raw.startsWith('i')?'inspect':'reload';
 const phase=Number(pose==='reload'?raw:raw.slice(1))*.01;
 setOperatorQuality(+grade);
 arms.set(index,0,[0,+part,0,0,0]);
 const start=performance.now(),m=arms.root.children[0].material.userData.gear;
 while(+grade>=2&&m.gearScansReady&&m.gearScansReady.value<.5&&performance.now()-start<2400)await new Promise(r=>setTimeout(r,16));
 const state={time:123.53,yaw:.12,ammo:+ammo,stock:60,ads:0,[pose]:phase};
 arms.update(.016,state);
 scene.updateMatrixWorld(true);
 const hand=arms.root.children[0],right=arms.root.children[1];
 const target=hand.userData.contact.clone().applyMatrix4(arms.root.matrixWorld);
 cam.fov=60;cam.position.set(0,0,0);cam.rotation.set(0,0,0);
 if(view==='hand'||view==='rear'||view==='side'||view==='right'){
   if(view==='right')target.copy(right.userData.contact).applyMatrix4(arms.root.matrixWorld);
   const dir=view==='rear'?[.263,.031,-.31]:view==='side'?[-.537,.07,-.012]:view==='right'?[.326,.123,.132]:[-.24,.124,.23];
   cam.fov=view==='side'?36:34;cam.position.set(...dir).add(target);cam.lookAt(target);
 }
 cam.updateProjectionMatrix();renderer.render(scene,cam);
 return renderer.domElement.toDataURL('image/webp',.92);
};
window.done=()=>{arms.dispose();env.dispose();renderer.dispose()};
`;
const built=await build({stdin:{contents:source,resolveDir:resolve('.')},define:{TEST:'true'},bundle:true,format:'iife',write:false,
 loader:{'.webp':'dataurl','.png':'dataurl','.jpg':'dataurl','.hdr':'binary'}});
await background(async({page,run})=>{
 await page.addScriptTag({content:built.outputFiles[0].text});
 for(const task of tasks.length?tasks:['0-0','0-17','0-27','0-49','0-58','0-65','0-79','0-91','5-0','43-0']){
   const result=await run(task=>window.handReview(task),task);
   if(!result.startsWith('data:image/webp;base64,'))throw Error('Image unavailable');
   await writeFile(out+'/'+task+'.webp',Buffer.from(result.split(',')[1],'base64'));
   console.log(task);
 }
 await run(()=>window.done());
},{file:'tests/field-hand-scene.html',width:1120,height:630});

