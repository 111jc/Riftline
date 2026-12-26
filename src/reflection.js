import * as T from 'three';

// Project a reflected view of the live port into the wet regions of the road.
// The oblique near plane removes objects below sea level. The same projection
// stays valid for a stationary puddle between updates of the reflection view.
const vert=`
  varying vec4 projected;
  uniform mat4 mirrorView;
`;
const frag=`
  varying vec4 projected;
  uniform sampler2D mirror;
  uniform float timeRain;
  uniform float reflectGain;
  vec2 ripple(vec2 v){
    vec2 cell=floor(v);
    float n=fract(sin(dot(cell,vec2(41.9,15.5)))*12948.12);
    vec2 diff=fract(v)-.5+vec2(.13,-.19)*(n*2.-1.);
    float t=fract(timeRain*(1.1+n)+n*36.);
    float r=length(diff),w=r-.25*t;
    return diff*sin(w*174.)*exp(-abs(w)*28.)*(1.-t);
  }
`;
const combine=`
  vec2 planarUv=projected.xy/projected.w*.5+.5;
  vec2 wobble=ripple(st*9.2)+ripple(st*14.61+.39);
  float pool=smoothstep(.27,.81,area.a+gravel.g*.21+road.r*.19);
  float moisture=clamp(.1+.81*pool+.09*wet,.0,1.);
  float fresnel=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
  vec2 distort=mapN.xy*.027+wobble*.068;
  vec2 at=clamp(planarUv+distort,vec2(.002),vec2(.998));
  vec3 reflected=texture2D(mirror,at).rgb;
  float boundary=clamp(23.*min(min(planarUv.x,planarUv.y),min(1.-planarUv.x,1.-planarUv.y)),0.,1.);
  float gloss=clamp((.24+.57*fresnel)*moisture*reflectGain*boundary,0.,.83);
  outgoingLight=mix(outgoingLight*(1.-.31*pool),reflected*vec3(.78,.9,.97),gloss);
  outgoingLight+=vec3(.044)*smoothstep(.035,.115,length(wobble))*pool;
`;

export class RoadReflection{
 constructor(g,factor,quality){
  this.g=g;this.factor=factor;this.q=quality;this.cam=new T.PerspectiveCamera();
  this.rt=new T.WebGLRenderTarget(8,8,{type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  this.floor=g.field.root.getObjectByName('Roadbed');
  this.water=g.field.root.getObjectByName('Breakwater');
  this.last=-1;
  const mat=this.floor.material,prior=mat.onBeforeCompile;
  this.u={mirrorView:{value:new T.Matrix4()},mirror:{value:this.rt.texture},timeRain:{value:0},reflectGain:{value:0}};
  this.oldHook=prior;this.oldKey=mat.customProgramCacheKey;
  mat.onBeforeCompile=(shader,r)=>{
   prior.call(mat,shader,r);
   Object.assign(shader.uniforms,this.u);
   shader.vertexShader=vert+shader.vertexShader.replace('#include <project_vertex>',
    'projected=mirrorView*modelMatrix*vec4(transformed,1.);\n#include <project_vertex>');
   shader.fragmentShader=frag+shader.fragmentShader.replace('#include <opaque_fragment>',combine+'\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey=()=>this.oldKey.call(mat)+'-puddles-v2';
  mat.needsUpdate=true;
 }
 size(w,h){this.rt.setSize(Math.max(64,Math.floor(w*this.factor)),Math.max(48,Math.floor(h*this.factor)));this.last=-1}
 draw(r){
  const {g,cam,rt,u}=this;
  u.timeRain.value=g.time;
  if(g.time-this.last<([0,0,0,.081,.046,.024][this.q])&&this.last>=0)return;
  const src=g.camera;
  cam.position.copy(src.position);cam.position.y*=-1;
  const ray=src.getWorldDirection(new T.Vector3());ray.y*=-1;
  cam.up.set(0,1,0).applyQuaternion(src.quaternion);cam.up.y*=-1;
  cam.lookAt(ray.add(cam.position));
  cam.near=src.near;cam.far=src.far;cam.fov=src.fov;cam.aspect=src.aspect;
  cam.updateMatrixWorld();cam.projectionMatrix.copy(src.projectionMatrix);
  u.mirrorView.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  const plane=new T.Plane(new T.Vector3(0,1,0),-.014).applyMatrix4(cam.matrixWorldInverse);
  const clip=new T.Vector4(...plane.normal.toArray(),plane.constant);
  const e=cam.projectionMatrix.elements;
  const corner=new T.Vector4(Math.sign(clip.x)/e[0],Math.sign(clip.y)/e[5],-1,(1+e[10])/e[14]);
  clip.multiplyScalar(2/clip.dot(corner));
  e[2]=clip.x;e[6]=clip.y;e[10]=1+clip.z-.001;e[14]=clip.w;
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  const shadows=r.shadowMap.needsUpdate,legs=g.legs.root.visible;
  const floor=this.floor.visible,water=this.water?.visible;
  const previous=r.getRenderTarget();
  try {
   r.shadowMap.needsUpdate=false;
   this.floor.visible=false;if(this.water)this.water.visible=false;
   g.legs.root.visible=false;
   r.setRenderTarget(rt);r.clear();r.render(g.scene,cam);
   this.last=g.time;u.reflectGain.value=1;
  } finally {
   // A failed reflection pass must not leave the recovered game looking
   // through an invisible floor or drawing into the discarded mirror.
   this.floor.visible=floor;if(this.water)this.water.visible=water;
   g.legs.root.visible=legs;r.shadowMap.needsUpdate=shadows;
   r.setRenderTarget(previous);
  }
 }
 dispose(){
  const m=this.floor.material;
  m.onBeforeCompile=this.oldHook;m.customProgramCacheKey=this.oldKey;m.needsUpdate=true;
  this.rt.dispose();
 }
}
