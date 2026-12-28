import * as T from 'three';
import {Atmosphere} from './atmosphere.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import mineLight from '../assets/evening_road_01_puresky.hdr';
import portLight from '../assets/kloppenheim_01_puresky.hdr';

// Scenes may briefly overlap during a restart or quality change. Share the
// exact RGBE decode, but never keep two inactive GPU skies and PMREM chains.
const skies=[];
function readHDR(id){
 if(skies[id])return skies[id].texture;
 const file=id?portLight:mineLight;
 const source=file.byteOffset===0&&file.byteLength===file.buffer.byteLength?
  file.buffer:file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength);
 const data=new HDRLoader().parse(source);
 const t=new T.DataTexture(data.data,data.width,data.height,T.RGBAFormat,data.type);
 t.mapping=T.EquirectangularReflectionMapping;t.colorSpace=T.LinearSRGBColorSpace;
 t.wrapS=T.RepeatWrapping;t.flipY=true;
 t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;
 skies[id]={texture:t,users:0,timer:0,version:0};
 return t;
}
function retireSky(id){
 const slot=skies[id];
 const version=++slot.version;
 // Configuring another grade of the same mission is synchronous. Let
 // that next owner reacquire this exact texture without another upload.
 queueMicrotask(()=>{
  if(slot.users||slot.version!==version)return;
  slot.texture.dispose();slot.texture.needsUpdate=true;
  // Retain at most one recently used CPU decode for a quick undo.
  for(let i=0;i<skies.length;i++){
   const other=skies[i];
   if(i===id||!other||other.users||!other.timer)continue;
   clearTimeout(other.timer);skies[i]=null;
  }
  slot.timer=setTimeout(()=>{
   if(!slot.users&&slot.version===version&&skies[id]===slot)skies[id]=null;
  },3200);
  slot.timer.unref?.();
 });
}
export function prefetchHDR(id){
 id=Number(!!id);
 const texture=readHDR(id),slot=skies[id];
 if(!slot.users){clearTimeout(slot.timer);slot.timer=0;retireSky(id)}
 return texture;
}
const skyVertex=`
varying vec3 vDir;
void main(){
 vDir=position;
 gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
 gl_Position.z=gl_Position.w*.9999998;
}`;
const skyFragment=`
#include <common>
varying vec3 vDir;
uniform sampler2D skyData;
uniform float harbor;
uniform float midday;
uniform vec3 sunDir;
void main(){
 vec3 d=normalize(vDir);
 float h=asin(clamp(d.y,-1.,1.));
 float u=atan(d.z,d.x)-atan(sunDir.z,sunDir.x)+.606;
 float elevation=asin(sunDir.y);
 float k=mix(.171,.058,harbor);
 float height=h-(elevation-k)*(1.-smoothstep(.31,1.41,h))*(1.-midday*.95);
 vec2 uv=vec2(u*RECIPROCAL_PI2+.5,height*RECIPROCAL_PI+.5);
 vec3 col=texture2D(skyData,uv).rgb;
 col*=mix(vec3(.62,.66,.74),vec3(.56,.63,.72),harbor);
 float r=length(sunDir-d);
 float disc=1.-smoothstep(.0072,.009,r);
 vec3 forwardScatter=vec3(1.,.74,.38)*(.020/(.013+r*r)+12.*disc);
 col+=forwardScatter*(1.-.94*harbor);
 vec3 horizon=mix(vec3(.76,.62,.46),vec3(.49,.55,.63),harbor);
 col=mix(horizon,col,smoothstep(-.092,.12,h));
 if(midday>.0){
  float sky=clamp(d.y*1.6,0.,1.);
  vec3 clearDay=mix(vec3(.74,.87,.98),vec3(.082,.355,.77),sqrt(sky));
  float vapor=smoothstep(.515,1.7,col.b)*.71;
  vec3 daylight=mix(clearDay,vec3(1.2),vapor)+vec3(1.,.96,.82)*(.013/(.004+r*r)+22.*disc);
  col=mix(col,daylight,midday);
 }
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

// Camera-relative particles in a repeating world-space volume. Reprojection
// follows actual camera travel so dust and rain remain anchored through turns.
export function particles(map,q,snow=false){
 const count=snow?[390,680,1350,2000,3400,5200][q]:map?[0,0,0,1850,3650,5400][q]:[0,0,0,1050,1670,2650][q];
 const arrays=new Float32Array(count*(map?6:3)),seeds=new Float32Array(arrays.length/3);
 let seed=86231,rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 for(let i=0,k=0;i<count;i++){
  let x=rnd(),y=rnd(),z=rnd();
  for(let j=0;j<(map?2:1);j++,k++){
   arrays[k*3]=x;arrays[k*3+1]=y;arrays[k*3+2]=z;seeds[k]=j;
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(arrays,3));geo.setAttribute('tip',new T.BufferAttribute(seeds,1));
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:map?T.NormalBlending:T.AdditiveBlending,
  uniforms:{time:{value:0},wind:{value:1}},
  defines:{WET:map,SNOW:snow?1:0},
  vertexShader:`
   varying float strength;uniform float time,wind;attribute float tip;
   void main(){
    vec3 d=vec3(32.,16.,32.);
    #if WET == 1
     vec3 v=vec3(.74,-17.,.2);float altitude=.08;
    #else
     #if SNOW == 1
     vec3 v=vec3(-1.72,-1.87,.31)*(.62+position.z*.6);float altitude=.05;
     #else
     vec3 v=vec3(-1.5,.09,.41)*(.5+position.z*.52);float altitude=.21;
     #endif
    #endif
    vec3 pos=mod(position*d+v*time-cameraPosition+d*.5,d)-d*.5;
    #if WET == 1
     pos+=v*(tip*.021);
    #else
     pos.y+=sin(time*.9+position.x*819.)*.32;
    #endif
    float h=pos.y+cameraPosition.y;
    float z=length(pos);
    strength=wind*smoothstep(altitude,.4,h)*smoothstep(.86,3.1,z)*(1.-smoothstep(11.,16.,z));
    #if WET == 1
     strength*=.065*(.31+tip)*(.4+position.z);
    #else
     strength*=.21*(.8+.2*sin(time*1.14+position.y*96.));
    #endif
    gl_Position=projectionMatrix*viewMatrix*vec4(pos+cameraPosition,1.);
    gl_PointSize=clamp(14./max(.5,z),1.3,6.8);
    #if SNOW == 1
     gl_PointSize=clamp(25./max(.5,z),1.6,9.);
     strength*=3.47;
    #endif
   }`,
  fragmentShader:`
   varying float strength;
   void main(){
    #if WET == 1
     gl_FragColor=vec4(.62,.78,1.,strength);
    #else
     float a=clamp(1.-length(gl_PointCoord-.5)*2.,0.,1.);
     #if SNOW == 1
      gl_FragColor=vec4(.93,.98,1.,strength*a);
     #else
      gl_FragColor=vec4(.96,.72,.42,strength*a);
     #endif
    #endif
   }`
 });
 const mesh=map?new T.LineSegments(geo,m):new T.Points(geo,m);
 mesh.frustumCulled=false;mesh.renderOrder=7;return mesh;
}
export class Weather{
 constructor(g,q){
  this.skyIndex=Number(!!g.cold);
  const sky=readHDR(this.skyIndex),slot=skies[this.skyIndex];
  clearTimeout(slot.timer);slot.timer=0;slot.users++;slot.version++;
  this.scene=g.scene;
  this.sunDir=(g.map===7?new T.Vector3(-.51,.87,.37):g.map===6?new T.Vector3(.44,.93,-.17):g.snow?new T.Vector3(.28,.51,-.85):g.cold?new T.Vector3(-.612,.175,-.815):new T.Vector3(.551,.323,-.771)).normalize();
  const m=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
   vertexShader:skyVertex,fragmentShader:skyFragment,
   uniforms:{midday:{value:g.map===7?1:g.map===6?.64:0},skyData:{value:sky},harbor:{value:Number(g.cold)},sunDir:{value:this.sunDir}}});
  this.dome=new T.Mesh(new T.SphereGeometry(405,40,18),m);
  this.dome.renderOrder=40;this.dome.frustumCulled=false;
  this.scene.add(this.dome);this.scene.background=null;
  this.env=sky;
  if(q>=3||g.snow){this.specks=particles(Number(g.cold&&!g.snow),q,g.snow);this.scene.add(this.specks);this.air=new Atmosphere(g,q);this.air.update(0)}
  this.last=-1;
 }
 update(g,dt){
  if(!this.specks)return;
  this.air.update(g.time);
  if(this.last<g.time){
   const p=g.camera.position;
   this.interior=g.field.ceiling(p.x,p.z,p.y,.19)-p.y<13;
   this.last=g.time+.12;
  }
  const u=this.specks.material.uniforms;u.time.value=g.time;
  u.wind.value+=((this.interior?0:1)-u.wind.value)*Math.min(dt*11,1);
 }
 dispose(){
  if(this.disposed)return;
  this.disposed=true;
  this.air?.dispose();
  for(const m of [this.specks,this.dome])if(m){this.scene.remove(m);m.material.dispose();m.geometry.dispose()}
  if(--skies[this.skyIndex].users===0)retireSky(this.skyIndex);
 }
}
