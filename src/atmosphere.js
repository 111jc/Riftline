import * as T from 'three';

let density;
export function turbulence(){
 if(density)return density;
 // A periodic, five-octave density field. Gradients are encoded alongside the
 // density so the smoke can have a directional sun-facing edge.
 const size=256,noise=new Float32Array(size*size),img=new Uint8Array(size*size*4);
 let seed=214;const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 for(let k=3;k<9;k++){
  const n=1<<k,freq=n/size,weight=.38*Math.pow(.59,k-3);
  const tile=Float32Array.from({length:n*n},rnd);
  const sample=(x,y)=>tile[(x%n)+(y%n)*n],ease=x=>x*x*(3-2*x);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const a=Math.floor(x*freq),b=Math.floor(y*freq);
   const s=ease(x*freq-a),t=ease(y*freq-b);
   noise[x+y*size]+=weight*((1-t)*((1-s)*sample(a,b)+s*sample(a+1,b))+t*((1-s)*sample(a,b+1)+s*sample(a+1,b+1)));
  }
 }
 for(let i=0;i<size*size;i++){
  img[4*i]=Math.min(255,noise[i]*285);
  img[4*i+1]=Math.min(255,Math.max(0,127+(noise[i]-noise[(i+510)%65536])*775));
  img[4*i+2]=rnd()*255;img[4*i+3]=255;
 }
 density=new T.DataTexture(img,size,size,T.RGBAFormat);
 density.wrapS=density.wrapT=T.RepeatWrapping;density.magFilter=T.LinearFilter;density.minFilter=T.LinearMipMapLinearFilter;density.generateMipmaps=true;density.needsUpdate=true;
 return density;
}
const vertex=`
 varying vec2 v;varying float opacity,seed,scale;
 attribute vec3 center;attribute vec4 props;
 uniform float time;
 void main(){
  vec4 p=modelViewMatrix*vec4(center,1.);
  opacity=props.z;seed=props.w;scale=props.x;
  float a=seed*3.732+.074*time;
  v=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*2.;
  p.xy+=position.xy*props.xy;
  opacity*=smoothstep(1.,6.,-p.z);
  gl_Position=projectionMatrix*p;
 }`;
const fragment=`
 varying vec2 v;varying float opacity,seed,scale;
 uniform float time,harbor;uniform sampler2D densityTex;
 void main(){
  vec2 f=v*.34+seed;
  vec2 advect=vec2(.017,-.013)*time;
  vec2 a=texture2D(densityTex,f+advect).rg;
  vec2 b=texture2D(densityTex,f*1.62+advect.yx*.52).rg;
  float thick=.56*a.r+.44*b.r;
  float falloff=1.-smoothstep(.02,1.,length(v));
  float alpha=opacity*falloff*smoothstep(.265,.68,thick);
  vec3 tanCloud=mix(vec3(.31,.211,.12),vec3(.85,.595,.349),.36*a.y+.32*b.y+.28);
  vec3 steam=mix(vec3(.105,.101,.092),vec3(.66,.615,.56),.43*a.y+.42*b.y+.1);
  vec3 fog=vec3(.39,.49,.58);
  gl_FragColor=vec4(mix(mix(tanCloud,steam,step(seed,1.)),fog,harbor),alpha);
 }`;
export class Atmosphere{
 constructor(g,q){
  this.g=g;this.q=q;
  this.chimneys=g.cold?[]:g.field.boxes.filter(b=>b.y1>20&&b.maxHp===424);
  const n=180,geo=new T.InstancedBufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3));
  geo.setIndex([0,1,2,2,3,0]);
  this.xyz=new T.InstancedBufferAttribute(new Float32Array(n*3),3);
  this.props=new T.InstancedBufferAttribute(new Float32Array(n*4),4);
  geo.setAttribute('center',this.xyz);geo.setAttribute('props',this.props);
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:vertex,fragmentShader:fragment,
   uniforms:{time:{value:0},harbor:{value:Number(g.cold)},densityTex:{value:turbulence()}}});
  const mesh=this.mesh=new T.Mesh(geo,material);mesh.frustumCulled=false;mesh.renderOrder=2;g.scene.add(mesh);
  this.clouds=[];
  const nPlumes=g.cold?16:26;
  for(let i=0;i<nPlumes;i++){
   const x=Math.sin(i*13.57)*66,z=64-i/nPlumes*128;
   this.clouds.push({x,z,agl:.41+Math.pow(Math.cos(i*374.61),2)*1.24,seed:i*5.24+3});
  }
 }
 packet(x,y,z,w,h,alpha,k){
  const j=this.count++;
  this.xyz.setXYZ(j,x,y,z);this.props.setXYZW(j,w,h,alpha,k);
 }
 update(t){
  const {g,mesh}=this;this.count=0;mesh.material.uniforms.time.value=t;
  for(const c of this.chimneys)if(!c.dead){
   const x=(c.x0+c.x1)/2,z=(c.z0+c.z1)/2;
   const n=this.q>=4?29:18;
   for(let j=0;j<n;j++){
    let k=(j/n+t*.084)%1;
    const width=3.8+20.8*k,xx=x-45*Math.pow(k,1.56),yy=c.y1+k*15+Math.sin(xx*.2+t*.46)*k*1.34;
    this.packet(xx,yy,z-9*k,width,width*.89,(1-k)*(.47*18/n),j/n)
   }
  }
  for(let c of this.clouds){
   const x=((c.x+480-(g.cold?.75:1.92)*t)%160+160)%160-80;
   let z=c.z+Math.cos(t*.23+c.seed)*3.3;
   if(g.field.ceiling(x,z,1,.18)<10)continue;
   const t0=g.cold?.094:.139;
   this.packet(x,c.agl,z,g.cold?34:21,g.cold?6.8:3.17,t0*(.75+.31*Math.sin(t*.47+c.seed)),c.seed);
  }
  if(g.cold&&!g.snow){
   for(let i=0;i<12;i++){
    const a=i*.529+t*.006;
    this.packet(Math.cos(a)*103,2.8+Math.cos(i)*2,Math.sin(a)*103,83,13,.44,i+.2)
   }
  }else{
   for(let j=0;j<7;j++)this.packet(58-j*21,1.9,-69,46,13,.39,j+2.2)
  }
  mesh.geometry.instanceCount=this.count;
  this.xyz.needsUpdate=this.props.needsUpdate=true;
 }
 dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose()}
}
