// One headless browser and a small render target. This test changes graphics
// settings on an already loaded game, including the reflected render pass.
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const dir=resolve(root,'tests/fleet-out');
await mkdir(dir,{recursive:true});
const src=`
import * as T from 'three';
import {createFleet,createProp,setFleetQuality} from './src/fleet.js';
import sky from './assets/sky.webp';
import {buildPhysics} from './src/field-physics.js';
window.proof=async()=>{
  const scene=new T.Scene();
  const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  const camera=new T.PerspectiveCamera(50,960/640,.01,360);
  const gl=r.getContext(),pixel=new Uint8Array(4);
  const rt=new T.WebGLRenderTarget(480,320,{type:T.HalfFloatType,depthBuffer:true});
  r.setSize(960,640);r.toneMapping=T.ACESFilmicToneMapping;
  const skyTex=await new T.TextureLoader().loadAsync(sky);
  skyTex.colorSpace=T.SRGBColorSpace;skyTex.mapping=T.EquirectangularReflectionMapping;
  scene.background=scene.environment=skyTex;scene.environmentIntensity=1.;
  r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;
  const key=new T.DirectionalLight(0xffdfb1,3.55);
  key.position.set(10,12,4);key.castShadow=true;key.shadow.bias=-.000098;
  key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.008;
  scene.add(key,new T.HemisphereLight(0xd8efff,0x967557,1.01));
  const ground=new T.Mesh(new T.PlaneGeometry(140,140),new T.MeshStandardMaterial({color:0x71675a,roughness:.83}));
  ground.receiveShadow=true;ground.rotation.x=-Math.PI/2;scene.add(ground);
  const field=buildPhysics(72,()=>0);
  field.vehicles=[[0,0,0],[18,0,0],[-18,0,0]];
  const fleet=createFleet(scene,field);
  const barrel=createProp('barrel'),supply=createProp('supply');
  scene.add(barrel,supply);
  const pick=k=>{
    for(const c of fleet.cars)c.root.visible=c.kind===k;
    supply.visible=k==='supply';barrel.visible=k==='barrel';
  };
  const results=[],captures={};
  function point(x,y,z,a=0,b=1,c=0){
    camera.position.set(x,y,z);camera.lookAt(a,b,c);camera.updateMatrixWorld(true);
  }
  const draw=(grade,z,pass='main')=>{
    setFleetQuality(grade);
    point(0,2,z);
    camera.updateProjectionMatrix();
    if(pass==='mirror'){
      point(0,-2,z);camera.projectionMatrix.elements[6]=.02;
    }
    r.setRenderTarget(rt);r.render(scene,camera);
    const c=fleet.cars[0],t=r.info.render.triangles;
    results.push({grade,z,pass,level:c.lod.getCurrentLevel(),calls:r.info.render.calls,t});
  };
  pick(0);
  for(const q of [0,1,2,3,4,5,1,5]){
    draw(q,5);
    draw(q,108);
  }
  draw(5,46);draw(5,46,'mirror');
  camera.updateProjectionMatrix();
  await new Promise(ok=>setTimeout(ok,146));
  function save(key){
    r.setRenderTarget(null);r.render(scene,camera);gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    captures[key]=r.domElement.toDataURL('image/jpeg',.947);
  }
  pick(0);point(3.43,1.646,-4.29,0,1.16,.09);save('armour');
  pick('barrel');point(.529,.792,1.024,0,.437,0);save('barrel');
  pick('supply');point(.738,.991,1.041,0,.301,0);save('case');
  supply.userData.open(1);point(.421,1.446,1.192,0,.513,0);save('open');
  pick(1);const quad=fleet.cars[1];
  for(let i=0;i<46;i++)fleet.update(1/60,quad,{forward:1,strafe:.63,yaw:.1,pitch:.03});
  const p=quad.pos;point(p.x+1.69,1.221,p.z+1.836,p.x,.824,p.z);save('rider');
  pick(2);point(-12.39,2.55,-5.65,-18,1.622,1.11);save('flight');
  r.setRenderTarget(null);rt.dispose();skyTex.dispose();fleet.dispose();r.dispose();
  return {results,captures};
};
`;
const program=await build({stdin:{contents:src,resolveDir:root},loader:{'.webp':'dataurl'},write:false,bundle:true,format:'iife'});
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage({viewport:{width:960,height:640}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.stack));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.addScriptTag({content:program.outputFiles[0].text});
 const {results,captures}=await page.evaluate(()=>window.proof());
 for(const [name,data] of Object.entries(captures)){
   await writeFile(resolve(dir,'quality-'+name+'.jpg'),Buffer.from(data.split(',')[1],'base64'));
 }
 console.log(results);
 assert.deepEqual(errors,[]);
 for(const q of results){
   if(q.z===5)assert.equal(q.level,0);
   if(q.z===108)assert.equal(q.level,1);
 }
 assert.equal(results.at(-2).level,0);
 assert.equal(results.at(-1).level,1);
 assert.equal(results[2].t,results[12].t);
 assert.ok(results[10].t>results[2].t);
 console.log('All six profiles, HDR render target, zoom-independent test and reflected LOD passed.');
}finally{await browser.close();}
