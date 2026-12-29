// Cheap analytic integration of up to four smoke volumes. Both rendering
// paths clip to the visible world before drawing the first person rig.
// In HDR the result replaces haze, bloom and SSAO, so the depth of a hidden
// body cannot leave a second silhouette on top of already opaque smoke.
import * as T from 'three';
import {turbulence} from './atmosphere.js';
import {squash} from './smoke-logic.js';
export {squash};
export const maxClouds=4;
export const volumeCode=`
uniform int smokeCount;
uniform vec4 smokeCenters[4];
uniform vec4 smokeFade;
uniform sampler2D smokeNoise;
uniform float smokeTime;
vec4 smokeRay(vec3 eye,vec3 ray,float farLimit,out float front){
 front=1.e4;
 vec3 k=vec3(1.,${squash},1.);
 vec3 v=ray*k;
 float inv=1./dot(v,v);
 float optical=0.;
 vec3 tone=vec3(0.);
 float weight=0.;
 for(int i=0;i<4;i++){
  if(i>=smokeCount)break;
  vec4 zone=smokeCenters[i];
  float r=zone.w*1.11;
  vec3 off=(zone.xyz-eye)*k;
  float mid=dot(off,v)*inv;
  vec3 nearAxis=off-v*mid;
  float chord=r*r-dot(nearAxis,nearAxis);
  if(chord<=0.||r<.005)continue;
  float halfSpan=sqrt(chord*inv);
  float a=max(.0,mid-halfSpan),b=mid+halfSpan;
  float segment=min(b,farLimit)-a;
  if(segment<=.0)continue;
  // Stable, world-anchored tones: sampling position never follows a hidden
  // depth discontinuity. The surface ripples but the core has no holes.
  vec3 p=eye+ray*(a+min(.81,(b-a)*.22))-zone.xyz;
  vec2 drift=vec2(.008,-.016)*smokeTime;
  vec2 u=p.xz*vec2(.075,.052)+p.y*vec2(.023,.088);
  vec2 n=textureLod(smokeNoise,u+drift+zone.xz*.02,0.).rg;
  vec2 f=textureLod(smokeNoise,u*2.19+vec2(.126*n.x,.083*n.y)-drift*.74,0.).rg;
  vec3 localEdge=(eye+ray*max(0.,mid)-zone.xyz)/max(.1,r);
  vec2 tuv=localEdge.xz*vec2(.22,.18)+localEdge.y*vec2(.037,.266);
  vec2 billow=textureLod(smokeNoise,tuv+drift*.54+f.r*.039,0.).rg;
  float ripple=(billow.x-.5)*.61+(n.x-.49)*.25+(f.x-.5)*.166;
  float crossSection=chord/(r*r);
  float fill=smoothstep(.097,.63,crossSection+ripple);
  fill=max(fill,smoothstep(.37,.82,crossSection));
  float amount=segment*smokeFade[i]*fill*(.84+.30*f.r);
  if(amount<=.0005)continue;
  float above=clamp(.5+p.y/(r*1.45),0.,1.);
  float light=clamp(.035+.72*above+.51*(n.x-.51)+.35*(f.r-.49)+.18*(billow.r-.52)+.074*(n.y-.5),.028,.95);
  vec3 shade=mix(vec3(.056,.071,.085),vec3(.493,.522,.524),light);
  float influence=min(amount,1.2)/(.74+.23*a);
  tone+=shade*influence;weight+=influence;optical+=amount;
  front=min(front,a+min(.53,segment*.24));
 }
 // Close the core completely. Residual contrast would otherwise become
 // visible through a scope or against strongly backlit backgrounds.
 float alpha=mix(1.-exp(-1.89*optical),1.,smoothstep(.6,1.05,optical));
 return vec4(tone/max(.00001,weight),alpha);
}
`;
export function volumeUniforms(){
 return {smokeCount:{value:0},smokeCenters:{value:Array.from({length:maxClouds},()=>new T.Vector4())},
  smokeFade:{value:new T.Vector4()},smokeTime:{value:0},smokeNoise:{value:turbulence()}};
}
export function writeVolumes(uniforms,smoke,time){
 let count=0;
 if(smoke?.fields)for(const cloud of smoke.fields){
  if(!cloud.r||cloud.fade<=0)continue;
  uniforms.smokeCenters.value[count].set(cloud.center.x,cloud.center.y,cloud.center.z,cloud.r);
  uniforms.smokeFade.value.setComponent(count,cloud.fade);
  if(++count===maxClouds)break;
 }
 uniforms.smokeCount.value=count;
 uniforms.smokeTime.value=time;
 return count;
}
// On basic tiers there is no screen-space lighting target. Depth-test the
// volume entry against the existing framebuffer, without allocating a second
// full resolution color and depth target or reading pixels back to the CPU.
export class BasicSmokePass{
 constructor(){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const uniforms=this.uniforms={...volumeUniforms(),projectionRange:{value:new T.Vector2()},cameraFrame:{value:null},frustum:{value:new T.Vector2()}};
  const mat=new T.ShaderMaterial({
   uniforms,transparent:true,depthTest:true,depthWrite:false,
   vertexShader:`varying vec2 ndc;
    void main(){ndc=position.xy;gl_Position=vec4(ndc,0.,1.);}`,
   fragmentShader:volumeCode+`
    uniform vec2 projectionRange,frustum;
    uniform mat4 cameraFrame;
    varying vec2 ndc;
    void main(){
     vec3 v=normalize(vec3(ndc*frustum,-1.));
     float entry;
     vec4 haze=smokeRay(cameraFrame[3].xyz,mat3(cameraFrame)*v,800.,entry);
     if(haze.a<.0001)discard;
     float n=projectionRange.x,f=projectionRange.y,z=max(n,-entry*v.z);
     gl_FragDepth=clamp(f*(z-n)/((f-n)*z),0.,1.);
     gl_FragColor=haze;
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`
  });
  this.scene=new T.Scene();this.mesh=new T.Mesh(geo,mat);
  this.mesh.frustumCulled=false;this.scene.add(this.mesh);
 }
 draw(r,g){
  const c=g.camera,u=this.uniforms;
  if(!writeVolumes(u,g.smoke,g.time))return;
  u.projectionRange.value.set(c.near,c.far);u.cameraFrame.value=c.matrixWorld;
  u.frustum.value.set(1/c.projectionMatrix.elements[0],1/c.projectionMatrix.elements[5]);
  r.render(this.scene,c);
 }
 dispose(){this.mesh.geometry.dispose();this.mesh.material.dispose();this.scene.clear()}
}
