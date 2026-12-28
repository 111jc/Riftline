import {background} from './background.mjs';
import {build} from 'esbuild';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
await mkdir('tests/glove',{recursive:true});await writeFile('tests/glove/blank.html','<!doctype html>');
const code=`
import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {buildGlove} from './src/op-glove.js';
import {Batch} from './src/op-geometry.js';
import {finish,dress} from './src/op-finish.js';
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=.98;
const scene=new T.Scene();
scene.background=new T.Color(0x778892);
scene.environment=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.02).texture;
scene.environmentIntensity=.75;scene.add(new T.HemisphereLight(0xffffff,0xb9ac8e,1.38));
const light=new T.DirectionalLight(0xffecde,2.7);light.position.set(-.5,1,1);scene.add(light);
let mat=finish();dress(mat,{suit:0});
const w=470,h=410,cv=document.createElement('canvas'),c=cv.getContext('2d');
r.setSize(w,h);
window.draw=poses=>{
 cv.width=w*3;cv.height=h*poses.length;
 poses.forEach((pose,j)=>{
 const batch=new Batch(false,2,true);
 const s=['fist','knife','trigger'].includes(pose)?1:-1;
 buildGlove(batch,s,pose,{curl:pose==='guard'?.56:undefined});
 const mesh=new T.Mesh(batch.bake(),mat);scene.add(mesh);
 const box=new T.Box3().setFromObject(mesh),center=box.getCenter(new T.Vector3()),extent=box.getSize(new T.Vector3());
 const size=Math.max(...extent.toArray())*.64;
 const cam=new T.OrthographicCamera(-size*w/h,size*w/h,size,-size,.01,8);
 for(const [i,xyz] of [[s,.35,.51],[-s,.14,-.34],[s*.25,.88,1.34]].entries()){
 cam.position.set(...xyz).normalize().add(center);cam.lookAt(center);
 r.render(scene,cam);c.drawImage(r.domElement,w*i,h*j);c.fillStyle='white';c.font='16px monospace';c.fillText(pose,w*i+8,h*j+22)
 }
 mesh.removeFromParent();mesh.geometry.dispose()
 });
 return cv.toDataURL('image/jpeg',.96);
};
`;
const pack=await build({stdin:{contents:code,resolveDir:resolve('.')},bundle:true,write:false,format:'iife'});
await background(async({page,run})=>{
 await page.addScriptTag({content:pack.outputFiles[0].text});
 for(const names of [['knife','fist','guard','climb'],['trigger','support','mag','pinch','pistol','vertical']]){
 const url=await run(names=>window.draw(names),names);
 await writeFile('tests/glove/'+names[0]+'.jpg',Buffer.from(url.split(',')[1],'base64'));
 }
},{file:'tests/glove/blank.html'});
