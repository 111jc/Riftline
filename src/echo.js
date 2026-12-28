import * as T from 'three';
import {clamp} from './data.js';

// The scanner projects the same damage cells used for impacts and traversal.
// One draw call, with depth testing so the grid respects roofs and intact walls.
export class Echo{
 constructor(g){
  this.g=g;this.charge=1;this.ttl=0;this.rev=g.field.revision;this.scanned=[];this.hits=new Set();
  this.center=new T.Vector3();
  this.material=new T.ShaderMaterial({
   vertexShader:`
    varying vec2 cell;
    varying vec3 hue;
    varying float dist;
    uniform vec3 origin;
    void main(){
      vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
      dist=length(world.xyz-origin);
      cell=uv;hue=instanceColor;
      gl_Position=projectionMatrix*viewMatrix*world;
    }`,
   fragmentShader:`
    uniform float radius;
    uniform float fade;
    varying vec2 cell;
    varying vec3 hue;
    varying float dist;
    void main(){
      float r=radius-dist;
      if(r<0.0)discard;
      vec2 side=min(cell,1.-cell);
      float edge=1.0-smoothstep(.001,.015,min(side.x,side.y));
      float line=smoothstep(.72,1.,sin(gl_FragCoord.y*1.047));
      float lead=1.-smoothstep(.02,1.25,r);
      float pulse=.07+.05*line+.49*edge+.49*lead;
      gl_FragColor=vec4(hue+lead*.55,fade*pulse*(1.-smoothstep(23.,29.,dist)));
    }`,
   transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1.5,
   uniforms:{radius:{value:0},origin:{value:this.center},fade:{value:0}}
  });
  this.mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),this.material,1100);
  this.mesh.setColorAt(0,new T.Color(1,1,1));
  this.mesh.frustumCulled=false;this.mesh.visible=false;this.mesh.count=0;this.mesh.renderOrder=4;
  g.scene.add(this.mesh);
 }
 start(){
  const g=this.g;
  if(this.charge<1||this.ttl>0||g.drone)return;
  this.charge=0;this.ttl=5;this.center.copy(g.pos);this.hits.clear();
  this.mesh.visible=true;this.rebuild();g.audio.play('scan');
  g.msg('断层回声  ·  青色可击穿，琥珀色为承重或受损构件',2.7);
 }
 rebuild(){
  const obj=new T.Object3D(),c=new T.Color(),m=this.mesh;
  m.count=0;
  for(const b of this.g.field.boxes){
   if(b.dead||!b.maxHp||b.kind==='glass')continue;
   obj.position.set((b.x0+b.x1)/2,(b.y0+b.y1)/2,(b.z0+b.z1)/2);
   if(obj.position.distanceToSquared(this.center)>900)continue;
   obj.scale.set(b.x1-b.x0+.063,b.y1-b.y0+.035,b.z1-b.z0+.063);
   obj.updateMatrix();
   m.setMatrixAt(m.count,obj.matrix);
   const critical=!!(b.group&&b.y0<1.25||b.hp<b.maxHp||b.supports);
   if(critical)c.setRGB(1,.52,.12);else c.setRGB(.16,.95,.89);
   m.setColorAt(m.count,c);if(++m.count===1100)break;
  }
  m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;
 }
 update(dt,tap){
  const g=this.g,rev=g.field.revision;
  if(tap)this.start();
  if(rev!==this.rev){
   const broken=rev-this.rev;this.rev=rev;
   this.charge=clamp(this.charge+Math.min(.46,broken*.085));
   if(this.ttl>0)this.rebuild();
  }
  if(this.ttl<=0){this.charge=clamp(this.charge+dt/(g.mode===3?5:24));return}
  this.ttl=Math.max(0,this.ttl-dt);this.mesh.visible=!!this.ttl;
  const range=(5-this.ttl)*22;
  this.material.uniforms.radius.value=range;
  this.material.uniforms.fade.value=clamp(this.ttl*1.3)*.89;
  for(const e of g.director.units){
   const d=e.pos.distanceTo(this.center);
   if(d<range&&d<(g.has(2)?36:28)&&e.hp>0&&!this.hits.has(e)&&!g.smoke?.obscures?.(g.camera.position,e)){
    this.hits.add(e);e.spot=g.has(2)?11.5:6.5;g.audio.play('ping',0,e.pos,g.camera.position,g.yaw);
   }
  }
 }
 dispose(){this.mesh.geometry.dispose();this.mesh.dispose();this.material.dispose()}
}
