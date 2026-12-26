// Local, network-free visual review of equipment and vehicles.
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const dir=resolve(root,'tests/fleet-out');
const args=process.argv.slice(2).filter(s=>!s.startsWith('--grade'));
const grade=Number(process.argv.find(s=>s.startsWith('--grade'))?.slice(7)??1);
const vehicles=args.includes('vehicles');
const isolated=args.includes('isolated');
await mkdir(dir,{recursive:true});
const pack=await build({stdin:{contents:`
import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createProp} from './src/fleet-props.js';
import {setFleetQuality} from './src/fleet-quality.js';
setFleetQuality(${grade});
${isolated?["import {buildRover} from './src/fleet-rover.js';",args.includes('1')?"import {buildQuad} from './src/fleet-quad.js';":"",args.includes('2')?"import {buildHeli} from './src/fleet-heli.js';":""].join(' '):vehicles?"import {createFleet} from './src/fleet.js';":''}
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
const s=new T.Scene();
s.background=new T.Color(0x9fb5c3);
renderer.setSize(1100,780);renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
const cam=new T.PerspectiveCamera(35,1100/780,.01,100);
const env=new T.PMREMGenerator(renderer);
s.environment=env.fromScene(new RoomEnvironment(),.03).texture;
s.environmentIntensity=1.;
s.add(new T.HemisphereLight(0xc9e5ff,0xbaa993,1.45));
const key=new T.DirectionalLight(0xffe7c7,2.6);
key.position.set(5.2,7.6,3.8);key.castShadow=true;
key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.00012;
Object.assign(key.shadow.camera,{top:6,left:-6,right:6,bottom:-6,near:.4,far:28});
key.shadow.camera.updateProjectionMatrix();
s.add(key);
const floor=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshStandardMaterial({color:0x968979,roughness:.91}));
floor.receiveShadow=true;floor.rotation.x=-Math.PI/2;s.add(floor);
const hidden=[];
let subject;
const vehicles=${isolated?"{cars:[buildRover(),"+(args.includes('1')?"buildQuad()":"null")+","+(args.includes('2')?"buildHeli()":"null")+"],update(_,c){if(c?.rider)c.rider.visible=true}}":vehicles?"createFleet(s,{vehicles:[[0,0,0],[0,0,0],[0,0,0]],bound:400,move:(q,x,z)=>{q.x+=x;q.z+=z},floor:()=>0,ceiling:()=>Infinity,ray:()=>null})":"null"};
if(vehicles)for(const c of vehicles.cars)if(c){s.add(c.root);c.root.visible=false;}
window.take=(key1,view)=>{
 if(subject){if(typeof subject==='string')s.remove(s.getObjectByName(subject));else subject.root.visible=false;}
 let obj;
 if(typeof key1==='number'){
   subject=vehicles.cars[key1];obj=subject.root;obj.visible=true;
   if(view===1)for(let i=0;i<72;i++)vehicles.update(1/60,subject,{forward:0,strafe:0,ascend:0,yaw:.25,pitch:.02,brake:false,fire:false},()=>{});
 }else{subject=key1;obj=createProp(key1);s.add(obj);}
 const bounds=new T.Box3().setFromObject(obj);
 const center=bounds.getCenter(new T.Vector3());
 const size=bounds.getSize(new T.Vector3());const d=Math.max(size.x,size.y,size.z);
 const dir=typeof key1==='string'?[.53,.44,1]:
    (view===1?[-.72,.46,1.1]:view===2?[.007,.68,1.23]:[.82,.38,-1]);
 floor.position.y=bounds.min.y-.004;
 cam.position.set(...dir).normalize().multiplyScalar(d*(key1===2?1.32:typeof key1==='number'?1.46:1.93)).add(center);
 cam.lookAt(center);
 renderer.render(s,cam);
 console.log(String(key1),JSON.stringify(size.toArray()),JSON.stringify(renderer.info.render));
 return renderer.domElement.toDataURL();
};
`,resolveDir:root,loader:'js'},bundle:true,write:false,format:'iife'});
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1100,height:780}});
 const errors=[];
 page.on('console',x=>{console.log(x.text());if(x.type()==='error')errors.push(x.text());});
 page.on('pageerror',x=>{console.error(x);errors.push(String(x));});
 await page.addScriptTag({content:pack.outputFiles[0].text});
 await page.evaluate(k=>window.take(k,0),vehicles?0:'barrel');
 await page.waitForTimeout(180);
 const choices=vehicles?[0,1,2]:['supply','beacon','barrel','terminal','grenade','drone','c4'];
 for(const k of choices){
  if(args.some(x=>x!=='vehicles')&&!args.includes(String(k)))continue;
  for(let j=0;j<(vehicles?3:1);j++){
   const url=await page.evaluate(([k,j])=>window.take(k,j),[k,j]);
   await writeFile(resolve(dir,(grade===1?'':'grade'+grade+'-')+k+'-'+j+'.png'),Buffer.from(url.split(',')[1],'base64'));
  }
 }
 if(errors.length)process.exitCode=1;
}finally{await browser.close();}
