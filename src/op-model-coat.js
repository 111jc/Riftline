// A packed model retains its author UVs, while the operator still uses one
// shared draw batch for each moving part. A negative wear input distinguishes
// imported vertices from the trim, label, glass and fabric surfaces.
import {BufferGeometry,Float32BufferAttribute,Uint16BufferAttribute,TextureLoader,NoColorSpace} from 'three';
import {linkQuality,operatorQuality} from './op-quality.js';

const buffers=new WeakMap();
export function unpackMesh(record){
  let mesh=buffers.get(record);
  if(mesh)return mesh;
  const [count,packed]=record;
  const bytes=Uint8Array.from(atob(packed),s=>s.charCodeAt(0));
  const data=new DataView(bytes.buffer),offset=count*13;
  const xyz=new Float32Array(count*3),normal=new Float32Array(count*3),uv=new Float32Array(count*2);
  for(let i=0;i<count;i++){
    const j=i*13;
    for(let k=0;k<3;k++){
      xyz[i*3+k]=data.getInt16(j+k*2,true)*.02;
      normal[i*3+k]=data.getInt8(j+6+k)/127;
    }
    uv[2*i]=data.getUint16(j+9,true)/65535;
    uv[2*i+1]=data.getUint16(j+11,true)/65535;
  }
  const index=new Uint16Array((bytes.length-offset)/2);
  for(let j=0;j<index.length;j++)index[j]=data.getUint16(offset+2*j,true);
  mesh=new BufferGeometry();
  mesh.setAttribute('position',new Float32BufferAttribute(xyz,3));
  mesh.setAttribute('normal',new Float32BufferAttribute(normal,3));
  mesh.setAttribute('uv',new Float32BufferAttribute(uv,2));
  mesh.setIndex(new Uint16BufferAttribute(index,1));
  buffers.set(record,mesh);
  return mesh;
}
export function addMesh(batch,record,finish,xyz,rotation,scale){
  const g=unpackMesh(record),uv=g.attributes.uv.array;
  const start=batch.uv.length;
  batch.merge(g,finish,xyz,rotation,scale);
  for(let k=0;k<uv.length;k+=2){
    batch.uv[start+k]=uv[k];batch.uv[start+k+1]=uv[k+1];
    batch.a[2*(start+k)+3]=-2;
  }
}

const declaration=`
uniform sampler2D modelPigment;
uniform float pigmentReady;
#if OP_SURFACE > 0
  uniform sampler2D modelRelief;
  uniform float reliefReady;
#endif
`;
const modelColour=`
if(vGear.w<-.5&&pigmentReady>.5){
  vec3 coatingData=texture2D(modelPigment,vGearUV).rgb;
  float toneScale=clamp(pow(max(.015,coatingData.r)*4.1,1.36),.34,2.24);
  float bare=gearSkin<.5||abs(mask-2.)>.35&&abs(mask-6.)>.35?1.:0.;
  diffuseColor.rgb*=mix(mix(1.,toneScale,.27),toneScale,bare*.79);
  if(gearSkin<5.5||gearSkin>6.5){
    roughnessFactor=clamp(mix(roughnessFactor,.162+.654*coatingData.g,.58),.19,.89);
    metalnessFactor=clamp(mix(metalnessFactor,.095+.7*coatingData.b,.49),.068,.91);
  }
}
`;
const modelNormal=`
#if OP_SURFACE > 0
if(vGear.w<-.5&&reliefReady>.5){
  vec3 viewDx=dFdx(-vViewPosition),viewDy=dFdy(-vViewPosition);
  vec2 texDx=dFdx(vGearUV),texDy=dFdy(vGearUV);
  vec3 across=cross(viewDy,normal),along=cross(normal,viewDx);
  vec3 tangent=across*texDx.x+along*texDy.x;
  vec3 bitangent=across*texDx.y+along*texDy.y;
  float normScale=inversesqrt(max(1.e-16,max(dot(tangent,tangent),dot(bitangent,bitangent))));
  vec3 relief=texture2D(modelRelief,vGearUV).rgb*2.-1.;
  normal=normalize(normal*max(.39,relief.z)+(tangent*relief.x+bitangent*relief.y)*normScale*.91);
}
#endif
`;

const kits=new WeakMap(),bindings=new WeakMap();
export function releaseCoatMaps(kit){
  const state=kits.get(kit);
  if(!state)return;
  // Keep the decoded image objects, but let a closed armory return the
  // texture handles and mipmaps. A later visit can upload without decoding.
  state.modelPigment.value?.dispose();
  state.modelRelief.value?.dispose();
}
function imageFor(kit,source,kind,ready){
  if(typeof document==='undefined'||!source)return null;
  const image=new TextureLoader().load(source,()=>{ready.value=1});
  image.colorSpace=NoColorSpace;image.anisotropy=4;
  image.name=kit.name+' | '+kind;return image;
}
function coat(kit){
  let data=kits.get(kit);
  if(!data){
    const pigmentReady={value:0},reliefReady={value:0};
    data={pigmentReady,reliefReady,modelPigment:{value:imageFor(kit,kit.pigment,'finish',pigmentReady)},
      modelRelief:{value:null}};
    kits.set(kit,data);
  }
  return data;
}

// The same first-person material is reused when switching guns. A skin
// change never recompiles the shader or causes a second texture decode.
export function bindCoat(material,kit){
  if(!material.userData.gear)return;
  const prev=bindings.get(material);
  if(prev?.kit===kit)return;
  if(prev){
    prev.off();
    material.onBeforeCompile=prev.compile;
    material.customProgramCacheKey=prev.key;
    delete material.userData.imported;
    bindings.delete(material);
    material.needsUpdate=true;
  }
  if(!kit)return;
  const uniforms=coat(kit);
  const change=q=>{
    if(q>=2&&!uniforms.modelRelief.value)
      uniforms.modelRelief.value=imageFor(kit,kit.normal,'relief',uniforms.reliefReady);
  };
  change(operatorQuality);
  const off=linkQuality(material,change);
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey;
  bindings.set(material,{compile,key,kit,off});
  material.userData.imported=uniforms;
  material.onBeforeCompile=(shader,renderer)=>{
    compile.call(material,shader,renderer);
    Object.assign(shader.uniforms,uniforms);
    shader.fragmentShader=declaration+shader.fragmentShader
      .replace('#include <normal_fragment_begin>',modelColour+'\n#include <normal_fragment_begin>')
      .replace('#include <clearcoat_normal_fragment_begin>',modelNormal+'\n#include <clearcoat_normal_fragment_begin>');
  };
  material.customProgramCacheKey=()=>key.call(material)+'-authored-'+kit.name;
  material.needsUpdate=true;
}
