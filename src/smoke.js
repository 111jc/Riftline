import * as T from 'three';
import {clamp} from './data.js';
import {turbulence} from './atmosphere.js';
const vec=new T.Vector3(),diff=new T.Vector3();
const vertex=`
attribute vec4 puff;
attribute vec4 state;
varying vec2 plane;
varying vec4 cover;
void main(){
 vec4 p=modelViewMatrix*vec4(puff.xyz,1.);
 float a=state.y,cs=cos(a),sn=sin(a);
 plane=mat2(cs,sn,-sn,cs)*position.xy*2.;
 p.xy+=position.xy*puff.w;
 cover=state;cover.x*=smoothstep(.2,puff.w*.45,-p.z);
 gl_Position=projectionMatrix*p;
}`;
const fragment=`
uniform sampler2D noiseMap;
uniform float clock;
varying vec2 plane;
varying vec4 cover;
void main(){
 float sq=dot(plane,plane);
 if(sq>1.)discard;
 vec2 q=plane*.39+vec2(cover.z,cover.z*.63);
 vec2 n=texture2D(noiseMap,q+vec2(.024,-.03)*clock).rg;
 vec2 m=texture2D(noiseMap,q*1.62+vec2(-.045,-.009)*clock+.1*n).rg;
 float density=clamp((n.r*.64+m.r*.36-.19)*2.71,.0,1.);
 float edge=1.-smoothstep(.02,.95,sq+(n.r-.5)*.23);
 vec3 shade=mix(vec3(.085,.1,.112),vec3(.49,.52,.51),clamp(.34+(n.g-.38)*.3+cover.w*.47+m.r*.24,.08,.99));
 gl_FragColor=vec4(shade,edge*density*cover.x);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export class Smoke {
 constructor(g){
  this.g=g;this.fields=[];this.inside=0;
  const geo=new T.InstancedBufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3));
  geo.setIndex([0,1,2,2,3,0]);
  this.centers=new T.InstancedBufferAttribute(new Float32Array(112*4),4);
  this.state=new T.InstancedBufferAttribute(new Float32Array(112*4),4);
  geo.setAttribute('puff',this.centers);geo.setAttribute('state',this.state);
  const uniforms={clock:{value:0},noiseMap:{value:turbulence()}};
  const mat=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:false});
  const m=this.mesh=new T.Mesh(geo,mat);m.frustumCulled=false;m.visible=false;m.renderOrder=4;g.scene.add(m);
 }
 deploy(p,age=0){
  if(this.fields.length>=4)this.fields.shift();
  const origin=p.clone(),center=p.clone();
  this.fields.push({origin,center,age,fade:0,r:0});
  if(!age)this.g.audio.play('mist',0,p,this.g.camera.position,this.g.yaw)
 }
 opacity(a,b){
  if(!this.fields.length)return 0;
  diff.subVectors(b,a);const len=diff.length();if(len<.01)return 0;diff.divideScalar(len);
  let density=0;
  for(const s of this.fields){
   vec.subVectors(s.center,a);const t=vec.dot(diff);
   if(t<-s.r||t>len+s.r)continue;
   const radius=Math.sqrt(Math.max(0,s.r*s.r-vec.lengthSq()+t*t));
   density+=Math.max(0,Math.min(len,t+radius)-Math.max(0,t-radius))*s.fade*.73
  }
  return clamp(density);
 }
 blocks(a,b){return this.opacity(a,b)>.68}
 update(dt){
  const g=this.g,now=g.time;
  let used=0;
  this.inside=0;
  for(let j=this.fields.length-1;j>=0;j--){
   const s=this.fields[j];s.age+=dt;
   if(s.age>13){this.fields.splice(j,1);continue}
   const t=s.age,spread=1-Math.exp(-2.04*t);
   s.fade=Math.min(1,t*3,(13-t)*.31);s.r=spread*4.13;
   s.center.copy(s.origin);s.center.y+=1.29*spread;s.center.x-=.074*t;
   const dist=g.camera.position.distanceTo(s.center);
   this.inside=Math.max(this.inside,clamp((s.r-dist)*.62)*s.fade);
   const n=g.profile.quality<2?14:dist<5?18:26;
   for(let i=0;i<n;i++){
    let theta=i*2.39996+t*.046,rad=spread*(i%5)*.75;
    const h=(.29+.15*(i%6)+.16*Math.sin(i*.84+t*.82));
    const x=s.center.x+Math.sin(theta)*rad,y=s.origin.y+.08+spread*(h*2.51),z=s.center.z+Math.cos(theta)*rad;
    const size=(.5+spread*5.35)*(1+.17*Math.sin(i*11+t*.43));
    this.centers.setXYZW(used,x,y,z,size);
    this.state.setXYZW(used++,s.fade*(i<6?1.1:.84),theta+.055*t*Math.sin(i),i*3.877+j*.431,h)
   }
  }
  this.mesh.visible=used>0;
  if(used){
   this.mesh.geometry.instanceCount=used;this.mesh.material.uniforms.clock.value=now;
   this.centers.needsUpdate=this.state.needsUpdate=true;
  }
 }
 dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose()}
}
