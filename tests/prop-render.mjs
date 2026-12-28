// Isolated WebGL verification for optional high-detail equipment. A blank
// local page, muted renderer, no pointer acquisition, focus or synthetic input.
import {build} from 'esbuild';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {background} from './background.mjs';
const dir=resolve('tests/prop-render'),file=resolve(dir,'scene.html');
await mkdir(dir,{recursive:true});
await writeFile(file,'<!doctype html><meta charset="utf-8"><title>Equipment verification</title>');
const source=`
import * as T from 'three';
import {createProp,disposeProps} from './src/fleet-props.js';
import {setFleetQuality} from './src/fleet-quality.js';
import {disposeFinish} from './src/fleet-forge.js';
import {OperatorSkills} from './src/operator-skills.js';
import {buildPhysics} from './src/field-physics.js';
const width=640,height=480;
const renderer=new T.WebGLRenderer({antialias:true,alpha:false});
renderer.setSize(width,height,false);
renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(48,width/height,.003,135);
scene.background=new T.Color(0x1d2b35);
const a=new T.DirectionalLight(0xffedd7,3.1),b=new T.DirectionalLight(0xaddfff,2.25);
a.position.set(-1,3,2);b.position.set(2,1,-2);
scene.add(new T.HemisphereLight(0xf1faff,0xd3bc9e,1.3),a,b);
const gl=renderer.getContext(),raw=new Uint8Array(width*height*4);
function paint(){
 renderer.render(scene,cam);gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,raw);
 if(gl.getError()||gl.isContextLost())throw Error('WebGL failure');
 return {calls:renderer.info.render.calls,faces:renderer.info.render.triangles};
}
function skill(id){
 const field=buildPhysics(40,()=> 'metal');field.bound=40;
 const g={scene,handScene:new T.Scene(),field,mode:0,hp:50,maxHp:100,profile:{actor:id},
  camera:cam,eye:1.62,grounded:true,pos:new T.Vector3(),yaw:0,pitch:0,director:{units:[],allies:[]}};
 const unit=new OperatorSkills(g);
 if(!unit.start())throw Error('Deployment failed');
 unit.update(.44);return unit;
}
window.check=async()=>{
 if(!window.__RIFTLINE_NO_CAPTURE__||document.pointerLockElement)throw Error('Isolation guard');
 const rows=[];
 for(const [name,dist,actor] of [['grenade',.198],['c4',.354],['drone',.868],['sentry',.796,5],['care',.82,1]]){
  setFleetQuality(0);
  const unit=actor?skill(actor):null,root=unit?null:createProp(name);
  if(unit)unit.visual.lines.mesh.visible=false;
  if(root){scene.add(root);root.userData.update?.(.44)}
  const focus=unit?unit.origin.clone():new T.Vector3();
  if(actor===1)focus.y+=.21;
  const side=actor===5?-1:1;
  cam.position.copy(focus).add(new T.Vector3(.34*dist,.28*dist,side*dist));
  cam.lookAt(focus);
  const low=paint(),baseline=raw.slice();
  setFleetQuality(5);
  if(unit){unit.draw(0);unit.visual.lines.mesh.visible=false}else root.userData.update?.(.44);
  paint();await new Promise(ok=>setTimeout(ok,65));
  const high=paint();
  let changed=0,covered=0;
  for(let k=0;k<raw.length;k+=4){
   if(Math.abs(raw[k]-baseline[k])+Math.abs(raw[k+1]-baseline[k+1])+Math.abs(raw[k+2]-baseline[k+2])>=15)changed++;
   if(Math.abs(raw[k]-raw[0])+Math.abs(raw[k+1]-raw[1])+Math.abs(raw[k+2]-raw[2])>=20)covered++;
  }
  setFleetQuality(1);
  if(unit){unit.draw(0);unit.visual.lines.mesh.visible=false}else root.userData.update?.(.44);
  const back=paint();let displaced=0;
  for(let k=0;k<raw.length;k+=4){
   if(Math.abs(raw[k]-baseline[k])+Math.abs(raw[k+1]-baseline[k+1])+Math.abs(raw[k+2]-baseline[k+2])>=15)displaced++;
  }
  rows.push({name,low,high,back,changed,covered,displaced});
  if(unit)unit.dispose();else root.removeFromParent();
 }
 disposeProps();disposeFinish();renderer.dispose();
 return rows;
};`;
const pack=await build({stdin:{contents:source,resolveDir:process.cwd()},bundle:true,format:'iife',write:false});
await background(async({page,run})=>{
 await page.addScriptTag({content:pack.outputFiles[0].text});
 const rows=await run(()=>window.check());
 assert.equal(rows.length,5);
 for(const r of rows){
  console.log(r.name,r.low,'=>',r.high,'changed pixels',r.changed);
  assert.deepEqual(r.low,r.back,r.name+' failed to return to the low model');
  assert(r.displaced<=r.covered*.001,r.name+' shifted after switching quality');
  assert(r.high.faces>r.low.faces&&r.high.calls<=7,r.name);
  assert(r.covered>1600&&r.changed>200,r.name+' has no visible detail');
 }
 await writeFile(resolve(dir,'check.json'),JSON.stringify(rows,null,2));
},{file,width:640,height:480});

