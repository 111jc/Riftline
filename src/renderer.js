import * as T from 'three';
import {installContextCleanup} from './field-recovery.js';
import sky from '../assets/sky.webp';
import storm from '../assets/storm.webp';
import {clamp} from './data.js';
import {grades,limits,startingScale} from './quality.js';
import {Film} from './film.js';
import {Weather,particles} from './weather.js';
import {RoadReflection} from './reflection.js';
import {setFleetQuality} from './fleet.js';
import {setOperatorQuality} from './operators.js';

const loader=new T.TextureLoader();
const skyMap=loader.load(sky),portSky=loader.load(storm);
for(const t of [skyMap,portSky]){t.colorSpace=T.SRGBColorSpace;t.mapping=T.EquirectangularReflectionMapping}
const daylight=new T.Vector3(.78,.62,-.32).normalize(),inverseView=new T.Quaternion();
export class Screen{
 constructor(canvas,p){
  this.profile=p;this.canvas=canvas;
  const r=this.r=new T.WebGLRenderer({canvas,alpha:true,antialias:p.quality>0,stencil:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
  installContextCleanup(r);
  r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;r.autoClear=false;r.info.autoReset=false;
  r.shadowMap.type=T.PCFShadowMap;
  const gl=r.getContext(),i=gl.getExtension('WEBGL_debug_renderer_info');
  this.gpu=i?gl.getParameter(i.UNMASKED_RENDERER_WEBGL):'WebGL2';
  this.canHDR=r.extensions.has('EXT_color_buffer_float');
  this.fps=60;this.scale=1;
 }
 clearPipeline(){
  this.film?.dispose();this.weather?.dispose();this.mirror?.dispose();this.local?.dispose();
  if(this.flakes){this.flakes.removeFromParent();this.flakes.material.dispose();this.flakes.geometry.dispose();this.flakes=null}
  this.film=this.weather=this.mirror=this.local=null;
 }
 configure(g){
  const reconfigure=this.g===g;
  this.g=g;this.clearPipeline();
  const r=this.r,p=this.profile;
  const q=this.quality=p.quality,conf=this.grade=grades[q];
  this.auto=p.autoScale;this.scale=1;this.resolution=p.resolution;this.elapsed=this.frames=0;this.warm=1.3;this.slow=0;this.fast=0;
  this.target=Math.min(conf.auto,limits[p.limit]||120);
  setFleetQuality(q);setOperatorQuality(q);g.field.setQuality?.(q);
  const cold=Number(g.cold),pro=q>=2&&this.canHDR;
  if(pro){
   this.weather=new Weather(g,q);
   this.film=new Film(conf,cold,q);
   if(conf.reflect&&g.field.theme==='port')this.mirror=new RoadReflection(g,conf.reflect,q);
  }
  if(g.snow&&!pro){this.flakes=particles(0,q,true);g.scene.add(this.flakes)}
  this.lightDir=pro?this.weather.sunDir:g.map===7?new T.Vector3(-.51,.87,.37).normalize():g.map===6?new T.Vector3(.44,.93,-.17).normalize():daylight;
  const env=pro?this.weather.env:cold?portSky:skyMap;
  if(!pro)g.scene.background=env;
  const scene=g.scene;
  scene.environment=g.handScene.environment=env;
  scene.environmentRotation.y=pro?.606-Math.atan2(this.lightDir.z,this.lightDir.x):scene.backgroundRotation.y;
  scene.environmentIntensity=pro?(cold?.76:.68):(cold?.88:.66);
  scene.fog.density=pro?(cold?.0062:.0038):(cold?.0105:.00685);
  scene.fog.color.setHex(cold?0x9fb1c3:0xd7c7b0);
  this.normalFog=scene.fog.density;this.fogColor=scene.fog.color.clone();this.smokeColor=new T.Color(0x858d92);
  const dir=g.sun;
  dir.position.copy(this.lightDir).multiplyScalar(170);
  dir.color.setHex(pro?(cold?0xffedd9:0xffd39a):(cold?0xe2eeff:0xffe0b2));
  dir.intensity=pro?(cold?2.24:4.55):(cold?1.89:3.61);
  if(g.snow){dir.intensity=2.95;dir.color.setHex(0xfff7e9);scene.fog.color.setHex(0xbccfdb);scene.fog.density=.0072}
  if(g.map===5){dir.intensity*=.78;scene.environmentIntensity*=.78}
  if(g.map===3){dir.intensity*=1.04;scene.fog.color.setHex(0xffd197);scene.fog.density=.0068}
  if(g.map===6){dir.intensity=pro?4.33:3.43;dir.color.setHex(0xffebbd);scene.fog.color.setHex(0xc2dacc);scene.fog.density=.011;scene.environmentIntensity=.61}
  if(g.map===7){dir.intensity=pro?4.38:3.64;dir.color.setHex(0xfff3da);scene.fog.color.setHex(0xc2d8eb);scene.fog.density=.0068;scene.environmentIntensity=.86}
  this.normalFog=scene.fog.density;this.fogColor.copy(scene.fog.color);
  dir.shadow.normalBias=pro?.024:.048;dir.shadow.bias=pro?-.000088:-.00018;
  dir.shadow.radius=pro?(cold?3.6:1.83):1.42;
  g.hemi.intensity=pro?(cold?1.15:.93):(cold?1.57:1.18);
  if(g.map===5)g.hemi.intensity*=.73;
  if(g.snow)g.hemi.intensity=1.27;
  if(g.map===6){g.hemi.intensity=1.37;g.hemi.groundColor.setHex(0x5e6745)}
  if(g.map===7){g.hemi.intensity=1.36;g.hemi.color.setHex(0xd6eaff);g.hemi.groundColor.setHex(0x9d9991)}
  g.handLight.color.copy(dir.color);g.handBase=dir.intensity*.94;
  g.handScene.environmentIntensity=pro?1.06:.95;
  r.setClearColor(0x9aa6ac,1);r.toneMappingExposure=cold?1.19:1.05;
  if(g.snow)r.toneMappingExposure=.98;
  r.shadowMap.enabled=true;r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=true;
  const size=Math.min(r.capabilities.maxTextureSize,conf.shadow);
  if(dir.shadow.mapSize.width!==size){dir.shadow.map?.dispose();dir.shadow.map=null}
  dir.shadow.mapSize.set(size,size);this.sunRev=-1;this.lastShadow=-9;
  this.scale=startingScale(q,this.auto,innerHeight*devicePixelRatio,this.resolution);
  this.headroom=0;this.slowFrames=0;
  this.resize();
  if(reconfigure)this.probe(g);
 }
 resize(){
  const {r,g,grade:conf}=this;
  if(!g)return;
  const w=innerWidth,h=innerHeight,aspect=w/h;
  const cap=conf.height;
  let base=Math.min(h*devicePixelRatio*conf.ratio,cap,Math.sqrt(cap*cap*1.78/aspect));
  base*=this.resolution/100;
  let rh=Math.max(180,Math.round(base*this.scale/2)*2),rw=Math.round(rh*aspect/2)*2;
  if(r.domElement.width!==rw||r.domElement.height!==rh)r.setSize(rw,rh,false);
  for(let cam of [g.camera,g.handCamera]){cam.aspect=aspect;cam.updateProjectionMatrix()}
  this.width=rw;this.height=rh;this.film?.size(rw,rh);this.mirror?.size(rw,rh);
 }
 lights(g){
  const {scene,handScene}=g,cold=!!g.cold;
  scene.fog=new T.FogExp2(cold?0x9fb1c3:0xd7c7b0,cold?.0105:.00685);
  scene.backgroundRotation.y=cold?2.81:1.75;
  scene.backgroundIntensity=cold?1.53:1.52;scene.backgroundBlurriness=.014;
  const hemi=g.hemi=new T.HemisphereLight(cold?0xc3daff:0xd5e6ff,cold?0x81888c:0xc69978,cold?1.57:1.18);
  let key=g.sun=new T.DirectionalLight(cold?0xe2eeff:0xffe0b2,cold?1.89:3.61);
  key.position.copy(daylight).multiplyScalar(170);key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-91,right:91,bottom:-91,top:91,near:12,far:320});key.shadow.camera.updateProjectionMatrix();
  scene.add(hemi,key,key.target);
  const light=g.handLight=key.clone();light.castShadow=false;light.intensity*=.96;
  g.handBase=light.intensity;g.handFactor=1;
  handScene.add(hemi.clone(),light);
  const edge=new T.DirectionalLight(0xc2dffd,1.14);edge.position.set(-3,2,-2);handScene.add(edge);
 }
 probe(g){
  if(this.quality===0||!skyMap.image||!this.canHDR)return;
  const r=this.r;
  const cube=new T.WebGLCubeRenderTarget(this.quality>=4?256:128,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const cam=new T.CubeCamera(.4,277,cube);
  cam.position.set(g.field.spawn[0],3.5,g.field.spawn[1]-8);
  const clear=r.autoClear,xr=r.xr.enabled,target=r.getRenderTarget();
  const face=r.getActiveCubeFace(),level=r.getActiveMipmapLevel();
  let gen;
  try{
   r.autoClear=true;cam.update(r,g.scene);r.autoClear=clear;
   gen=new T.PMREMGenerator(r);
   const next=gen.fromCubemap(cube.texture);
   this.local?.dispose();this.local=next;
   g.scene.environment=g.handScene.environment=next.texture;
   g.scene.environmentRotation.set(0,0,0);
  }finally{
   // CubeCamera changes the active cube face, XR and the current target.
   // Release temporary GPU allocations even if a face fails to draw.
   r.autoClear=clear;r.xr.enabled=xr;
   try{r.setRenderTarget(target,face,level)}
   finally{gen?.dispose();cube.dispose()}
  }
 }
 async warmup(g){
  // The first simulation step can request higher detail before the entry
  // frame. Wait for those swaps before Three captures its material set.
  // Its parallel shader poll cannot follow a disposed face material.
  await Promise.all([g.body?.pending,...(g.director?.actors||[]).map(e=>e.model.pending)]);
  const fx=g.fx,p=g.camera.position.clone().addScaledVector(g.aim,4),up=new T.Vector3(0,1,0);
  fx.burst(p,up,'metal',10);fx.burst(p,up,'concrete',6);
  fx.muzzle(p);fx.weapon(g.arms.muzzle,false);fx.update(.002);
  const chunks=g.field.root.getObjectByName('Fracture fragments');
  if(chunks)chunks.setColorAt(0,new T.Color(1,1,1));
  const lining=g.field.root.getObjectByName('Breach / fracture');
  const prime=lining&&!lining.visible&&lining.geometry.drawRange.count===0;
  // A zero-area triangle also exercises the depth and HDR variants on
  // drivers that defer the last compilation work to their first draw.
  if(prime){lining.visible=true;lining.geometry.setDrawRange(0,3)}
  const r=this.r;
  // Upload hidden wave variants before combat starts.
  const preview=[],seen=new Set();
  for(const e of g.director?.actors??[]){
   if(e.model.root.visible||seen.has(e.variant))continue;
   seen.add(e.variant);preview.push([e,e.pos.clone()]);
   e.model.root.visible=true;
   e.pos.copy(g.camera.position).addScaledVector(g.aim,5+e.variant);
   e.pos.y-=1.35;e.pos.x+=e.variant-1;
  }
  const warmSmoke=g.smoke&&!g.smoke.fields.length;
  if(warmSmoke){g.smoke.deploy(p,1.3);g.smoke.update(0)}
  if(g.body){
   g.body.root.visible=true;g.body.root.position.copy(p);g.body.root.position.y-=1.4;
   g.body.update(0,{time:0,display:true});
  }
  try{
   await Promise.all([r.compileAsync(g.scene,g.camera),r.compileAsync(g.handScene,g.handCamera)]);
   this.draw(g,0);
  }finally{
   if(prime){lining.visible=false;lining.geometry.setDrawRange(0,0)}
   if(warmSmoke){g.smoke.fields.length=0;g.smoke.update(0)}
   for(const [e,original] of preview){e.model.root.visible=false;e.pos.copy(original)}
   if(g.body)g.body.root.visible=false;
   if(preview.length||g.body){this.lastShadow=-10;r.shadowMap.needsUpdate=true}
   if(this.mirror)this.mirror.last=-1;
  }
  const cam=g.camera.clone();cam.rotation.y+=Math.PI;
  r.setViewport(0,0,256,144);
  try{r.clear();r.render(g.scene,cam)}
  finally{r.setViewport(0,0,this.width,this.height)}
  fx.update(3);this.frames=this.elapsed=0;
 }
 scaleFrame(dt){
  if(!dt)return;
  this.frames++;this.elapsed+=dt;this.warm-=dt;
  this.headroom=Math.max(0,this.headroom-dt);
  if(dt>1.64/this.target)this.slowFrames++;
  if(this.elapsed<.62)return;
  const hitchRate=this.slowFrames/this.frames;
  this.fps=Math.round(this.frames/this.elapsed);this.frames=this.elapsed=this.slowFrames=0;
  if(this.warm>0||!this.auto)return;
  const goal=this.target;
  this.slow=this.fps<goal*.95||hitchRate>.16?this.slow+1:0;
  this.fast=!this.headroom&&hitchRate<.035&&this.fps>=Math.min(59,goal*1.08,limits[this.profile.limit]||120)?this.fast+1:0;
  const before=this.scale;
  if(this.slow>=2){this.scale=clamp(this.scale-(this.fps<goal*.56?.13:.07),this.grade.min,1);this.slow=0;this.headroom=5.6}
  if(this.fast>=8){this.scale=Math.min(1,this.scale+.035);this.fast=0}
  if(this.scale!==before)this.resize();
 }
 draw(g,raw){
  const {r,profile:p}=this;
  if(p.quality!==this.quality)this.configure(g);
  else if(p.autoScale!==this.auto||p.resolution!==this.resolution){
   this.auto=p.autoScale;this.resolution=p.resolution;
   this.scale=startingScale(this.quality,this.auto,innerHeight*devicePixelRatio,this.resolution);
   this.slow=this.fast=this.slowFrames=this.elapsed=this.frames=this.headroom=0;this.resize()
  }
  this.target=Math.min(this.grade.auto,limits[p.limit]||120);
  this.scaleFrame(raw);
  const interval=this.grade.interval;
  const busy=g.car||g.drone;
  const refresh=this.quality>=2?Math.max(interval,busy?.079:.21):busy?.15:1.5;
  const t=g.time-this.lastShadow;
  if((g.field.revision!==this.sunRev&&t>Math.min(interval,.17))||t>refresh){
   r.shadowMap.needsUpdate=true;this.sunRev=g.field.revision;this.lastShadow=g.time;
  }
  r.info.reset();
  if(this.flakes){this.flakes.material.uniforms.time.value=g.time;const p=g.camera.position;this.flakes.visible=g.field.ceiling(p.x,p.z,p.y,.16)-p.y>14}
  this.weather?.update(g,raw);
  const opacity=g.smoke?.inside||0;
  g.scene.fog.density=this.normalFog+opacity*.18;
  g.scene.fog.color.copy(this.fogColor).lerp(this.smokeColor,opacity);
  const covered=!!g.smoke?.fields?.length;
  try{
   if(covered)g.smoke.coverActors?.();
   if(this.film){
    this.mirror?.draw(r);this.film.draw(r,g,this.lightDir);
   }else {
    r.clear();r.render(g.scene,g.camera);
    if(covered)g.smoke.basic?.draw(r,g);
   }
  }finally{if(covered)g.smoke.restoreActors?.()}
  if(!g.car&&!g.drone&&!g.following){
   const cover=g.field.ray(g.camera.position,this.lightDir,65);
   g.handFactor+=((cover?.box?.kind==='glass'?.54:cover?.14:1)-g.handFactor)*Math.min(raw*12,1);
   g.handLight.intensity=g.handBase*g.handFactor;
   g.handLight.position.copy(this.lightDir).applyQuaternion(inverseView.copy(g.camera.quaternion).invert());
   g.handScene.environmentRotation.y=g.scene.environmentRotation.y-g.yaw;
   r.clearDepth();r.render(g.handScene,g.handCamera);
  }
  this.calls=r.info.render.calls;this.tris=r.info.render.triangles;
 }
 clear(){this.g=null;this.clearPipeline();this.r.renderLists.dispose();this.r.setClearColor(0,0);this.r.clear()}
}
