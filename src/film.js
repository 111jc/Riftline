import {volumeCode,volumeUniforms,writeVolumes} from './smoke-volume.js';
import * as T from 'three';

// All lighting is evaluated in scene-linear half float buffers. A small depth-aware
// lighting buffer holds ambient occlusion, shaft visibility and eye-space depth.
const vertex=`
varying vec2 tex;
void main(){
 tex=uv;gl_Position=vec4(position.xy,0.,1.);
}`;
const common=`
#include <common>
#include <packing>
varying vec2 tex;
uniform sampler2D zTex;
uniform vec2 sizeInv,frustum,planes;
uniform mat4 cameraFrame;
uniform vec3 sun;
uniform float harbor;
float distanceAt(vec2 here){
 float z=textureLod(zTex,here,0.).x;
 return -perspectiveDepthToViewZ(z,planes.x,planes.y);
}
vec3 viewAt(vec2 here,float d){
 return vec3((here*2.-1.)*frustum,-1.)*d;
}
float noise12(vec2 st){return fract(52.982*.99999*fract(dot(st,vec2(.06711056,.00583715))));}
`;
const indirect=common+`
uniform sampler2D shadow;
uniform mat4 lightVP;
uniform float spread;
vec3 axisAt(vec2 at,vec2 d,vec3 mid){
 vec3 l=mid-viewAt(at-d,distanceAt(at-d));
 vec3 r=viewAt(at+d,distanceAt(at+d))-mid;
 return abs(l.z)<abs(r.z)?l:r;
}
float occ(vec3 p,float seed){
 if(-p.z>93.)return 1.;
 vec3 n=normalize(cross(axisAt(tex,vec2(sizeInv.x,0.),p),axisAt(tex,vec2(0.,sizeInv.y),p)));
 float radius=clamp(-p.z*.041+.55,.4,2.38);
 float reach=min(.13,radius/(-2.*p.z*frustum.y));
 float a=seed*6.2831853;
 vec2 delta=vec2(cos(a),sin(a));float shade=0.;
 for(int i=0;i<OCC_COUNT;i++){
  float k=(float(i)+.54)/float(OCC_COUNT);
  float dist=(.055+.945*k*k)*reach;
  vec2 q=tex+delta*vec2(sizeInv.x/sizeInv.y,1.)*dist;
  vec3 diff=viewAt(q,distanceAt(q))-p;
  float len=length(diff);
  float w=max(0.,1.-len/radius);
  float hemi=max(0.,dot(n,diff)/max(.0005,len)-(.046+.0017*(-p.z)));
  shade+=hemi*w*w;
  delta=mat2(-.737369,.67549,-.67549,-.737369)*delta;
 }
 shade*=spread*(1.-smoothstep(44.,91.,-p.z))/float(OCC_COUNT);
 return max(.27,exp(-shade));
}
float shaft(vec3 d,float n){
 vec3 start=(lightVP*vec4(cameraFrame[3].xyz,1.)).xyz;
 vec3 slope=(lightVP*vec4(d,0.)).xyz;
 float amount=0.;
 for(int i=0;i<FOG_COUNT;i++){
  float f=(float(i)+n)/float(FOG_COUNT);
  vec3 loc=start+f*slope;
  vec4 packedDepth=textureLod(shadow,loc.xy,0.);
  float light=step(loc.z-.0003,unpackRGBAToDepth(packedDepth));
  float above=max(0.,cameraFrame[3].y+d.y*f);
  light*=exp(-.052*above);
  amount+=light;
 }
 return amount/float(FOG_COUNT);
}
void main(){
 float dist=distanceAt(tex);
 vec3 p=viewAt(tex,dist);
 vec3 d=mat3(cameraFrame)*p;
 float seed=noise12(gl_FragCoord.xy);
 float visibility=shaft(d*min(1.,68./length(d)),fract(seed+.29));
 gl_FragColor=vec4(occ(p,seed),visibility,dist,1.);
}`;

const soften=`
varying vec2 tex;
uniform sampler2D src;
uniform vec2 axis;
void main(){
 vec4 c=texture2D(src,tex);
 vec2 s=c.rg; float sum=1.;
 for(int i=-2;i<=2;i++){
  if(i==0)continue;
  vec3 z=texture2D(src,tex+axis*float(i)).rgb;
  float delta=abs(z.b-c.b);
  float weight=exp(-abs(float(i))*.23-delta/(.08+c.b*.033));
  s+=z.rg*weight;sum+=weight;
 }
 gl_FragColor=vec4(s/sum,c.b,1.);
}`;
const scatter=`
varying vec2 tex;
uniform sampler2D src;
uniform vec2 pixel;
uniform float first;
void main(){
 vec3 a=texture2D(src,tex+pixel*vec2(-1.,-1.)).rgb;
 vec3 b=texture2D(src,tex+pixel*vec2(1.,-1.)).rgb;
 vec3 c=texture2D(src,tex+pixel*vec2(-1.,1.)).rgb;
 vec3 d=texture2D(src,tex+pixel*vec2(1.,1.)).rgb;
 vec3 col=(a+b+c+d+4.*texture2D(src,tex).rgb)*.125;
 if(first>.5){
  float v=max(max(col.r,col.g),col.b);
  col*=smoothstep(.57,1.67,v);
 }
 gl_FragColor=vec4(min(col,vec3(6.)),1.);
}`;
const output=common+volumeCode+`
uniform sampler2D colorTex,shading,glow0,glow1,glow2,glow3,glow4;
uniform float ev,glare,vignette,aoWeight,scattering,grade,weather;
uniform vec2 sunUV,lightInv;
uniform float sunVisible;
float Y(vec3 a){return dot(a,vec3(.299,.587,.114));}
vec3 resolved(vec3 c){
 vec3 n=texture2D(colorTex,tex+vec2(0.,sizeInv.y)).rgb;
 vec3 s=texture2D(colorTex,tex-vec2(0.,sizeInv.y)).rgb;
 vec3 e=texture2D(colorTex,tex+vec2(sizeInv.x,0.)).rgb;
 vec3 w=texture2D(colorTex,tex-vec2(sizeInv.x,0.)).rgb;
 vec3 avg=(n+s+e+w)*.25;
 vec4 l=vec4(Y(n),Y(s),Y(e),Y(w));
 float hi=max(max(l.x,l.y),max(l.z,l.w));
 float lo=min(min(l.x,l.y),min(l.z,l.w));
 float v=Y(c);
 float range=max(v,hi)-min(v,lo);
 if(range<.054+hi*.18)return max(vec3(0.),c+(c-avg)*.195);
 vec2 gradient=vec2(l.z-l.w,l.x-l.y);
 vec2 tangent=vec2(-gradient.y,gradient.x)/(length(gradient)+.00001);
 vec3 aa=texture2D(colorTex,tex+tangent*sizeInv*.68).rgb;
 aa+=texture2D(colorTex,tex-tangent*sizeInv*.68).rgb;
 float subpix=clamp(abs(v-Y(avg))/range,0.,1.);
 return mix(mix(c,avg,.18*subpix),aa*.5,.49*smoothstep(.09,.5,range));
}
vec2 lightFilter(float z){
 vec3 mainV=texture2D(shading,tex).rgb;
 vec2 s=mainV.rg*.22;float total=.22;
 for(int i=0;i<4;i++){
   vec2 d=vec2(i%2==0?-.5:.5,i<2?-.5:.5);
   vec3 tap=texture2D(shading,tex+lightInv*d).rgb;
   float weight=1./(1.+abs(tap.z-z)*20./(.65+z*.22));
   s+=tap.xy*weight;total+=weight;
 }
 return s/total;
}
void main(){
 float depth=distanceAt(tex);
 vec3 view=viewAt(tex,depth);
 vec3 dir=normalize(mat3(cameraFrame)*view);
 float sunCos=clamp(dot(sun,dir),0.,1.);
 float ground=1.-smoothstep(274.,485.,depth);
 vec3 hdr=resolved(texture2D(colorTex,tex).rgb);
 vec2 li=lightFilter(depth);
 hdr*=mix(1.,li.x,ground*aoWeight);
 float distanceM=min(length(view),157.);
 float h=exp(-max(0.,cameraFrame[3].y+dir.y*distanceM*.55)*.075);
 float density=mix(.0065,.0105,harbor);
 float fog=1.-exp(-distanceM*density*h);
 float facing=.18+.45*pow(sunCos,5.)+1.72*pow(sunCos,23.);
 vec3 lightCol=mix(vec3(1.,.68,.34),vec3(.63,.77,.85),harbor);
 vec3 dusk=mix(vec3(.37,.303,.221),vec3(.31,.42,.53),harbor);
 vec3 haze=dusk*.76+lightCol*facing*li.g;
 hdr=mix(hdr,haze,fog*ground*scattering);
 vec3 glow=texture2D(glow0,tex).rgb*.23+texture2D(glow1,tex).rgb*.23;
 #if STEPS > 2
 glow+=texture2D(glow2,tex).rgb*.22;
 #endif
 #if STEPS > 3
 glow+=texture2D(glow3,tex).rgb*.22;
 #endif
 #if STEPS > 4
 glow+=texture2D(glow4,tex).rgb*.23;
 #endif
 float bright=exp(-max(0.,1.-sunCos)*17.);
 hdr+=glow*glare;
 hdr+=lightCol*(bright*.133+pow(sunCos,130.)*.63)*sunVisible*(1.-harbor*.64);
 if(smokeCount>0){
  float entry;
  vec4 plume=smokeRay(cameraFrame[3].xyz,dir,length(view),entry);
  hdr=mix(hdr,plume.rgb,plume.a);
 }
 vec2 fromCenter=tex-.5;
 float edge=smoothstep(.05,.54,dot(fromCenter,fromCenter));
 hdr*=1.-edge*vignette;
 // Shadow and highlight tints are applied before tone mapping.
 float luma=Y(hdr);
 vec3 shadowTint=mix(vec3(.88,.975,1.08),vec3(.85,.98,1.12),harbor);
 vec3 sunny=vec3(1.08,1.025,.96);
 hdr*=mix(shadowTint,mix(sunny,vec3(.98,1.015,1.045),harbor),smoothstep(.03,.69,luma));
 hdr=mix(vec3(Y(hdr)),hdr,grade);
 hdr=max(vec3(0.),hdr)*ev;
 gl_FragColor=vec4(hdr,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor.rgb=clamp(gl_FragColor.rgb*1.045-.022+vec3((noise12(gl_FragCoord.xy)-.5)*.0065),0.,1.);
}`;
function target(depth=false){
 const rt=new T.WebGLRenderTarget(8,8,{type:T.HalfFloatType,format:T.RGBAFormat,depthBuffer:depth,stencilBuffer:false,magFilter:T.LinearFilter,minFilter:T.LinearFilter});
 if(depth)rt.depthTexture=new T.DepthTexture(8,8,T.UnsignedIntType);
 return rt;
}
function shader(code,uniforms,defines={}){
 return new T.ShaderMaterial({vertexShader:vertex,fragmentShader:code,defines,transparent:false,blending:T.NoBlending,depthTest:false,depthWrite:false,uniforms});
}
const val=value=>({value});
const vec2=()=>val(new T.Vector2());
export class Film{
 constructor(conf,map,quality){
  this.c=conf;this.quality=quality;
  const quad=new T.BufferGeometry();
  quad.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  quad.setAttribute('uv',new T.Float32BufferAttribute([0,0,2,0,0,2],2));
  this.scene=new T.Scene();this.cam=new T.Camera();
  this.quad=new T.Mesh(quad,null);this.quad.frustumCulled=false;this.scene.add(this.quad);
  this.main=target(true);this.occlusion=target();this.tmp=target();
  this.mips=Array.from({length:conf.glow},()=>target());
  const all=this.values={...volumeUniforms(),sizeInv:vec2(),lightInv:vec2(),frustum:vec2(),planes:vec2(),
   zTex:val(this.main.depthTexture),colorTex:val(this.main.texture),shading:val(this.occlusion.texture),
   cameraFrame:val(null),lightVP:val(null),sun:val(null),shadow:val(null),sunUV:vec2(),
   spread:val(5.15),sunVisible:val(0),harbor:val(map),weather:val(0),
   ev:val(map?1.03:1.04),grade:val(map?.83:.87),vignette:val(.37),glare:val(map?.123:.17),
   aoWeight:val(.94),scattering:val(quality===2?.61:.84)
  };
  for(let i=0;i<5;i++)all['glow'+i]=val(this.mips[i]?.texture??null);
  this.indirect=shader(indirect,all,{OCC_COUNT:conf.ao,FOG_COUNT:conf.rays});
  this.blur=shader(soften,{src:val(null),axis:vec2()});
  this.scatter=shader(scatter,{src:val(null),pixel:vec2(),first:val(0)});
  this.composite=shader(output,all,{STEPS:conf.glow});
 }
 size(w,h){
  this.main.setSize(w,h);this.values.sizeInv.value.set(1/w,1/h);
  // The depth-guided bilateral filter keeps the contact shadow edges sharp.
  const scale=this.quality===5?.66:.5;
  const mw=Math.ceil(w*scale),mh=Math.ceil(h*scale);
  this.occlusion.setSize(mw,mh);this.tmp.setSize(mw,mh);
  this.values.lightInv.value.set(1/mw,1/mh);
  this.mips.forEach((m,i)=>m.setSize(Math.ceil(w/(4<<i)),Math.ceil(h/(4<<i))));
 }
 draw(r,g,daylight){
  // Restore the caller's framebuffer if an interrupted pass would leave a
  // half-float target bound while the game switches back to a basic profile.
  const previous=r.getRenderTarget();
  try{this.renderPasses(r,g,daylight)}
  finally{if(r.getRenderTarget()!==previous)r.setRenderTarget(previous)}
 }
 renderPasses(r,g,daylight){
  const v=this.values,c=g.camera;
  r.setRenderTarget(this.main);r.clear();r.render(g.scene,c);
  const pass=(target,material)=>{
   r.setRenderTarget(target);this.quad.material=material;
   if(!target)r.clear();
   r.render(this.scene,this.cam);
  };
  v.frustum.value.set(1/c.projectionMatrix.elements[0],1/c.projectionMatrix.elements[5]);v.planes.value.set(c.near,c.far);
  v.cameraFrame.value=c.matrixWorld;v.lightVP.value=g.sun.shadow.matrix;
  v.shadow.value=g.sun.shadow.map?.texture??null;v.sun.value=daylight;
  const sun=g.field.ray(c.position,daylight,170);
  v.sunVisible.value+=.12*((sun?0:1)-v.sunVisible.value);
  pass(this.occlusion,this.indirect);
  const a=this.blur.uniforms;
  a.src.value=this.occlusion.texture;a.axis.value.set(v.lightInv.value.x,0);pass(this.tmp,this.blur);
  a.src.value=this.tmp.texture;a.axis.value.set(0,v.lightInv.value.y);pass(this.occlusion,this.blur);
  let last=this.main;
  for(let i=0;i<this.mips.length;i++){
   const b=this.scatter.uniforms;b.first.value=i===0?1:0;b.src.value=last.texture;
   b.pixel.value.set(1.16/last.width,1.16/last.height);
   last=this.mips[i];pass(last,this.scatter);
  }
  writeVolumes(v,g.smoke,g.time);
  pass(null,this.composite);
 }
 dispose(){
  for(let rt of [this.main,this.tmp,this.occlusion,...this.mips,this.blur,this.scatter,this.indirect,this.composite,this.quad.geometry])rt.dispose();
 }
}
