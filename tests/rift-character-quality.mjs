// Independent visual QA for character presentation only. No production files are written.
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tag = process.argv[2] || 'baseline';
if(!/^[a-zA-Z0-9_-]+$/.test(tag)) throw Error('Use ASCII tag.');
const out = process.argv[3] ? resolve(process.argv[3]) : join(tmpdir(), 'rift-character-quality',tag);
const replay = process.argv[4];
await mkdir(out,{recursive:true});
const content = await build({
  absWorkingDir:root,bundle:true,write:false,format:'iife',
  stdin:{resolveDir:root,contents:`
import * as T from 'three';
import {createOperator,createEnemy,setOperatorQuality} from './src/operators.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
const V=()=>new T.Vector3(), keys=['hip','body','head','upperL','upperR','lowerL','lowerR','palmL','palmR','legL','legR','shinL','shinR','bootL','bootR'];
const rounded=x=>+x.toFixed(6), vec=x=>x.toArray().map(rounded);
const distance=(x,y)=>Math.hypot(...x.map((v,i)=>v-y[i]));
const state=(k={},t=1)=>({time:t,display:false,speed:0,lean:0,crouch:0,prone:0,death:0,climb:0,...k});
const cases=[
 {id:'L',title:'LEANNING LEFT',k:'lean',value:-1},
 {id:'R',title:'LEANNING RIGHT',k:'lean',value:1},
 {id:'crouch',title:'CROUCH',k:'crouch',value:1},
 {id:'prone',title:'PRONE',k:'prone',value:1},
 {id:'stand',title:'PRONE TO STAND',k:'prone',value:1,reverse:true},
 {id:'death',title:'FALL',k:'death',value:1}
];
function sample(m,box=false){
 m.root.updateMatrixWorld(true);
 const bones = {};
 for(const key of keys){const bone=m.root.getObjectByName(key); if(bone)bones[key]=vec(bone.getWorldPosition(V()));}
 if(!Object.values(bones).flat().every(Number.isFinite))throw Error('Non-finite joint position');
 if(!box)return {bones};
 const body=m.root.getObjectByProperty('isSkinnedMesh',true);
 const bounds=new T.Box3().setFromObject(body||m.root,true);
 return {bones,meshBounds:[vec(bounds.min),vec(bounds.max)]};
}
function pose(c,t){return state({[c.k]:c.value*(c.reverse?1-t:t)},1+t)}
function runMotion(c,dt,actor=0){
 const s=new T.Scene,m=createOperator(s,{actor,head:2,vest:2,suit:actor});
 const frames=[];
 m.update(0,pose(c,0));frames.push(sample(m,true));
 const n=Math.round(1/dt);
 for(let i=1;i<=n;i++){m.update(dt,pose(c,i/n));frames.push(sample(m,i===n))}
 m.dispose();if(s.children.length)throw Error('Scene leak');
 let maxStep=0,maxBone='',maxIndex=0;
 for(let i=1;i<frames.length;i++)for(const k of Object.keys(frames[i].bones)){
  const d=distance(frames[i].bones[k],frames[i-1].bones[k]);
  if(d>maxStep){maxStep=d;maxBone=k;maxIndex=i;}
 }
 return {frames,maxStep:rounded(maxStep),maxBone,maxIndex};
}
function direct(c,t,actor=0){
 const s=new T.Scene,m=createOperator(s,{actor,head:2,vest:2,suit:actor});
 m.update(0,pose(c,t));const f=sample(m,true);m.dispose();return f;
}
function compare(a,b){let err=0;for(const k of Object.keys(a.bones))if(b.bones[k])err=Math.max(err,distance(a.bones[k],b.bones[k]));return err}
function evalMetrics(){
 const records=[];
 setOperatorQuality(2);
 for(const actor of [0,2,4])for(const c of cases){
  const fine=runMotion(c,1/60,actor),coarse=runMotion(c,.05,actor);
  let cadence=0,seek=0;
  for(let i=0;i<=20;i++)cadence=Math.max(cadence,compare(fine.frames[i*3],coarse.frames[i]));
  for(const t of [0,.25,.5,.75,1])seek=Math.max(seek,compare(fine.frames[Math.round(t*60)],direct(c,t,actor)));
  const start=fine.frames[0],end=fine.frames.at(-1);
  records.push({actor,case:c.id,fineMaxStep_m:fine.maxStep,maxBone:fine.maxBone,maxFrame:fine.maxIndex,coarseMaxStep_m:coarse.maxStep,
    cadenceMax_m:rounded(cadence),directSeekMax_m:rounded(seek),start,end,
    headOffset_m:end.bones.head.map((v,i)=>rounded(v-start.bones.head[i])),
    footMaxDisplacement_m:rounded(Math.max(...['bootL','bootR'].map(k=>distance(start.bones[k],end.bones[k]))))});
 }
 const npc=[];
 for(const variant of [0,1,2]){
  const s=new T.Scene,m=createEnemy(s,variant,variant%2);
  const stages=[];
  for(let i=0;i<=60;i++){m.update(i?1/60:0,state({death:i/60},1+i/60));if(i%15===0)stages.push({time:i/60,...sample(m,true)})}
  m.dispose();npc.push({variant,stages});
 }
 return {records,npc};
}
function makeStage(){
 const s=new T.Scene;s.background=new T.Color(0xa1aab0);
 s.add(new T.HemisphereLight(0xeaf7ff,0xb08f75,1.55));
 for(const [x,y,z,p,c] of [[3.6,5,-3.1,2.83,0xffebca],[-4,3,3,3.7,0xb1dbff],[-1,2,-3,.83,0xe4efff]]){const d=new T.DirectionalLight(c,p);d.position.set(x,y,z);s.add(d);}
 const floor=new T.Mesh(new T.PlaneGeometry(16,16),new T.MeshStandardMaterial({color:0x535d61,roughness:.83}));floor.rotation.x=-Math.PI/2;floor.position.y=-.003;s.add(floor);
 const grid=new T.GridHelper(8,16,0x697980,0x80898f);s.add(grid);return s;
}
async function storyboard(){
 setOperatorQuality(4);
 const w=430,h=430,cols=4,rows=8;
 const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(w,h);
 r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.12;
 const environment=new RoomEnvironment();const pmrem=new T.PMREMGenerator(r);const env=pmrem.fromScene(environment,.03);
 const stage=makeStage();stage.environment=env.texture;stage.environmentIntensity=.7;
 const c=new T.PerspectiveCamera(37,w/h,.02,30);
 const out=document.createElement('canvas');out.width=w*cols;out.height=h*rows;const dst=out.getContext('2d');
 const cells=[];
 // Same actor, fixed camera poses. Last two rows exercise three NPC variants at two fall stages.
 const model=createOperator(stage,{actor:0,head:2,vest:2,suit:0});
 let n=0;
 function tile(model,title,k,view,t){
  model.update(0,state(k,t));model.root.updateMatrixWorld(true);
  const angle=view==='front'?0:view==='side'?Math.PI/2:Math.PI/4;
  const dead=(k.death||0)>.5 || (k.prone||0)>.5;
  c.position.set(3.45*Math.sin(angle),dead?1.74:1.25,-3.45*Math.cos(angle));
  c.lookAt(0,dead?.42:.91,dead?-.27:0);
  r.render(stage,c);const x=n%cols*w,y=Math.floor(n/cols)*h;
  dst.drawImage(r.domElement,x,y);dst.fillStyle='#142533';dst.fillRect(x,y,w,27);
  dst.fillStyle='#fff';dst.font='bold 15px sans-serif';dst.fillText(title+' | '+view,x+9,y+19);
  cells.push({title,view,triangles:r.info.render.triangles,drawCalls:r.info.render.calls});n++;
 }
 const poses=[['STAND',{}],['LEFT',{lean:-1}],['RIGHT',{lean:1}],['CROUCH',{crouch:1}],['PRONE 50%',{prone:.5}],['PRONE',{prone:1}],['FALL 25%',{death:.25}],['FALL 50%',{death:.5}],['FALL 75%',{death:.75}],['FALL END',{death:1}],['LEFT CROUCH',{lean:-1,crouch:1}],['RIGHT CROUCH',{lean:1,crouch:1}]];
 for(const [title,k] of poses)for(const view of ['front','side'])tile(model,title,k,view,1.4);
 model.dispose();
 for(const [variant,frac]of [[0,.5],[0,1],[1,.5],[1,1],[2,.5],[2,1]]){
  const npc=createEnemy(stage,variant,0);
  tile(npc,'NPC '+variant+' FALL '+frac,{death:frac},'quarter',1.4);npc.dispose();
 }
 // One close view for each extreme lean, with armor and waist visible.
 const close=createOperator(stage,{actor:0,head:2,vest:2,suit:0});
 for(const value of [-1,1])tile(close,'LEAN DETAIL '+value,{lean:value},'quarter',1.4);close.dispose();
 env.dispose();environment.dispose();pmrem.dispose();r.dispose();
 return {image:out.toDataURL('image/png').split(',')[1],cells};
}
window.runQA=async()=>({metrics:evalMetrics(),story:await storyboard()});
`}});
const browser=await chromium.launch({headless:true,channel:'msedge',
 args:['--disable-background-networking','--mute-audio','--autoplay-policy=no-user-gesture-required']});
try{
 const page=await browser.newPage({viewport:{width:1240,height:700}});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e.stack||e)));
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('unexpected network: '+r.url())});
 await page.addInitScript(()=>{
   for(const x of ['requestPointerLock','setPointerCapture','requestFullscreen'])Element.prototype[x]=()=>{throw Error('unexpected pointer capture')};
 });
 await page.goto('about:blank');
 await page.addScriptTag({content:content.outputFiles[0].text});
 const result=await page.evaluate(()=>window.runQA());
 await writeFile(join(out,'storyboard.png'),Buffer.from(result.story.image,'base64'));
 delete result.story.image;
 let replayQA=null;
 if(replay){
   await page.goto(pathToFileURL(resolve(replay)).href+'#export');
   await page.waitForFunction(()=>window.riftExport, null, {timeout:120000});
   replayQA=await page.evaluate(()=>{const x=window.riftExport;
      x.setMode('orbit');const r=x.rounds[0];
      const t=r[2],frames=[];
      for(const v of [Math.max(r[1],t-.5),t,Math.min(r[3],t+.28),t,Math.max(r[1],t-.5)]){
        frames.push({time:v,data:x.renderAt(v,1/60,true)});
      }
      return {round:r,total:x.total,gpu:x.gpu,size:x.size,frames};});
   for(let i=0;i<replayQA.frames.length;i++){const f=replayQA.frames[i],v=Buffer.from(f.data,'base64');await writeFile(join(out,'replay-'+i+'.jpg'),v);f.sha256=createHash('sha256').update(v).digest('hex');delete f.data;}
 }
 const report={tag,testedUtc:new Date().toISOString(),inputSource:root,metrics:result.metrics,story:result.story,replay:replayQA,errors};
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify({out,rows:report.metrics.records.length,npc:report.metrics.npc.length,errors,topSteps:report.metrics.records.map(x=>[x.actor,x.case,x.fineMaxStep_m,x.cadenceMax_m,x.directSeekMax_m]),replay:replayQA?.frames.map(x=>[x.time,x.sha256])}));
 if(errors.length)process.exitCode=1;
}finally{await browser.close()}
