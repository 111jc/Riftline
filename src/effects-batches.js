import * as T from 'three';

// One repeatable, packed texture for the world-space particles. R is drifting
// smoke, G the spark flare, B the expanding ignition front, A cloud detail.
// It also runs in the simulation tests without requiring a canvas or WebGL.
let bank;
const byte=x=>Math.min(255,Math.max(0,Math.round(x*255)));
function map(pixels,size,label){
  const t=new T.DataTexture(pixels,size,size,T.RGBAFormat);
  t.generateMipmaps=true;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
  t.needsUpdate=true;t.name=label;return t;
}
export function particleMaps(){
  if(bank)return bank;
  const size=128,cloud=new Float32Array(size*size);
  const rgba=()=>new Uint8Array(size*size*4);
  const fields=rgba(),glow=rgba(),shadow=rgba();
  let state=987137;
  const random=()=>{state=Math.imul(state,1664525)+1013904223>>>0;return state/4294967296;};
  // Accumulate only the small rectangle occupied by each eddy.
  for(let j=0;j<265;j++){
    const a=random()*Math.PI*2,d=Math.sqrt(random())*40;
    const cx=64+Math.cos(a)*d,cy=64+Math.sin(a)*d;
    const r=2+random()**1.76*20,k=1/(r*r),density=.22+.58*random();
    for(let y=Math.max(0,Math.floor(cy-r));y<Math.min(size,cy+r+1);y++)
      for(let x=Math.max(0,Math.floor(cx-r));x<Math.min(size,cx+r+1);x++){
        const q=1-((x-cx)**2+(y-cy)**2)*k;
        if(q>0)cloud[y*size+x]+=q*q*density;
      }
  }
  for(let j=0;j<cloud.length;j++){
    const x=((j%size)+.5)/64-1,y=((j>>7)+.5)/64-1;
    const r=Math.hypot(x,y),angle=Math.atan2(y,x),off=j*4;
    const edge=Math.max(0,1-r),grain=cloud[j];
    const mass=(1-Math.exp(-grain*.59))*edge**.66;
    const flash=Math.exp(-r*r*48)+.53*edge**4+.8*Math.exp(-Math.abs(y)*62)*edge**1.75+
      .41*Math.pow(Math.abs(Math.cos(3*angle)),60)*edge**1.7;
    fields[off]=byte(mass*1.43);
    fields[off+1]=byte(flash);
    fields[off+2]=byte(mass*.69+edge**2.8);
    fields[off+3]=byte(.43+.28*Math.min(2,grain*.52)+.04*random());
    const rays=Math.abs(Math.cos(3*angle+.45*r))**16*.5+
      Math.abs(Math.sin(4*angle-.91*r))**35*.39;
    const spark=Math.exp(-r*r*33)+edge*(rays+.28*grain)+edge*edge*.41;
    glow[off]=255;glow[off+1]=byte(.26+1.12*edge**3+.077*grain);
    glow[off+2]=byte(.044+1.37*edge**6);glow[off+3]=byte(spark);
    shadow[off]=shadow[off+1]=shadow[off+2]=255;shadow[off+3]=byte(edge**1.27);
  }
  bank={atlas:map(fields,size,'Impact atlas'),glow:map(glow,size,'Muzzle core'),shadow:map(shadow,size,'Soft ground contact')};
  return bank;
}

// Each world cloud used to be an individually sorted Sprite with its own
// material. Two instance streams now cover all smoke, flares and fireballs.
// Projected radius is clamped before rasterization, even inside an explosion,
// in a reflection, or while looking through a magnified sight.
const billboardVertex=`
attribute vec4 centerSize;
attribute vec4 tintOpacity;
attribute vec4 rollStyle;
varying vec2 stamp;
varying vec4 colorAlpha;
varying float typeId;
void main(){
  vec4 p=modelViewMatrix*vec4(centerSize.xyz,1.);
  float d=max(.001,-p.z);
  float maxSize=2.*d*rollStyle.w/max(.01,abs(projectionMatrix[1][1]));
  float size=min(centerSize.w,maxSize);
  mat2 spin=mat2(rollStyle.x,rollStyle.y,-rollStyle.y,rollStyle.x);
  p.xy+=spin*position.xy*size;
  gl_Position=projectionMatrix*p;
  stamp=uv;
  typeId=rollStyle.z;
  colorAlpha=tintOpacity;
  colorAlpha.a*=smoothstep(.045,.18+centerSize.w*.18,d);
}`;
const billboardFragment=`
uniform sampler2D atlas;
varying vec2 stamp;
varying vec4 colorAlpha;
varying float typeId;
void main(){
  vec4 fields=texture2D(atlas,stamp);
  float coverage=typeId<.5?fields.r:(typeId<1.5?fields.g:fields.b);
  float alpha=coverage*colorAlpha.a;
  if(alpha<.004)discard;
  vec3 color=colorAlpha.rgb;
  if(typeId<.5)color*=.61+fields.a*.54;
  if(typeId>1.5){
    color*=.64+.7*fields.a;
    color+=vec3(.47,.288,.081)*max(0.,coverage-.41);
  }
  gl_FragColor=vec4(color,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class BillboardStream{
  constructor(scene,capacity,hot){
    const geometry=new T.InstancedBufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
    geometry.setIndex([0,1,2,0,2,3]);
    const stream=name=>{
      const data=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4);
      data.setUsage(T.DynamicDrawUsage);geometry.setAttribute(name,data);return data;
    };
    this.centers=stream('centerSize');this.colors=stream('tintOpacity');this.styles=stream('rollStyle');
    this.capacity=capacity;this.count=geometry.instanceCount=0;
    const material=new T.ShaderMaterial({
      uniforms:{atlas:{value:particleMaps().atlas}},
      vertexShader:billboardVertex,fragmentShader:billboardFragment,transparent:true,depthWrite:false,
      blending:hot?T.AdditiveBlending:T.NormalBlending,toneMapped:!hot,
    });
    this.mesh=new T.Mesh(geometry,material);
    this.mesh.name=hot?'Ignition and flashes':'Dust and smoke';
    this.mesh.frustumCulled=false;this.mesh.renderOrder=hot?4:3;scene.add(this.mesh);
  }
  push(e,size,alpha){
    if(this.count>=this.capacity||alpha<.01)return;
    const i=this.count++,p=e.position,c=e.color;
    this.centers.setXYZW(i,p.x,p.y,p.z,size);
    this.colors.setXYZW(i,c.r,c.g,c.b,alpha);
    this.styles.setXYZW(i,Math.cos(e.angle),Math.sin(e.angle),e.mode,e.limit);
  }
  commit(){
    this.mesh.geometry.instanceCount=this.count;
    if(this.count)this.centers.needsUpdate=this.colors.needsUpdate=this.styles.needsUpdate=true;
    this.count=0;
  }
  dispose(){
    this.mesh.removeFromParent();this.mesh.material.dispose();this.mesh.geometry.dispose();
  }
}

function prism(shard){
  // The local +Z axis is parallel to the direction of flight. Vertex tint
  // distinguishes the chipped back from the hot leading edge.
  const v=shard?[-.32,.01,-.58, .41,-.02,-.21, .13,0,.61, -.43,.01,.21, .05,.26,.09, -.1,-.2,-.1]
    :[-.44,0,.16, 0,.44,.16, .44,0,.16, 0,-.44,.16, 0,0,.5, 0,0,-.5];
  const b=new T.BufferGeometry(),c=[];
  for(const k of shard?[.48,.85,1.72,1.38,1.08,.49]:[.82,1,.97,.77,1.89,.041])c.push(k,k,k);
  b.setAttribute('position',new T.Float32BufferAttribute(v,3));
  b.setAttribute('color',new T.Float32BufferAttribute(c,3));
  b.setIndex([0,1,4,1,2,4,2,3,4,3,0,4,1,0,5,2,1,5,3,2,5,0,3,5]);
  b.computeVertexNormals();return b;
}
export function fragmentBatch(scene,capacity,type){
  const rock=type==='rock',spark=type==='spark';
  const geometry=rock?new T.OctahedronGeometry(.64,0):prism(!spark);
  const material=rock?new T.MeshLambertMaterial():new T.MeshBasicMaterial({
    vertexColors:true,toneMapped:false,transparent:spark,depthWrite:!spark,
    blending:spark?T.AdditiveBlending:T.NormalBlending,side:T.DoubleSide
  });
  material.forceSinglePass=true;
  const mesh=new T.InstancedMesh(geometry,material,capacity);
  mesh.name=type==='plate'?'Armour splinters':spark?'Incandescent trails':'Surface fragments';
  mesh.frustumCulled=false;mesh.renderOrder=spark?5:0;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  // Allocate instance colours before warmup, avoiding a new shader variant
  // on the first real impact or armour break.
  mesh.setColorAt(0,new T.Color());mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  mesh.count=0;scene.add(mesh);return mesh;
}
