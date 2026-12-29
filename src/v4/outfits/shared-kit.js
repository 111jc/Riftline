import * as T from 'three';
import {installShapes} from './shared-shapes.js';
import {palette} from './shared-palette.js';
import {clothPrint} from './shared-print.js';

// Channel layout: roughness, metalness, radiance and fraction of ripstop.
// This keeps even complex harnesses down to one opaque draw call per actor.
const finish={
  snow:[.91,0,0,1],hard:[.58,.105,0,.29],fabric:[.91,0,0,.95],metal:[.33,.69,0,.11],
  glass:[.15,.38,.045,0],light:[.25,.19,.9,0],skin:[.70,0,0,.07],
  hair:[.67,.04,0,.18],lens:[.09,.13,.10,0],leather:[.61,.055,0,.54]
};
const baseVis={Balaclava:false,ChestRig:false,Pack:false,Straps:false,Helmet:false,
  Goggles:false,GogglesLens:false,Comms:false};
function kitShader(s){
  s.vertexShader='attribute vec4 finish; varying vec4 vFinish;\n'+s.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\nvFinish = finish;');
  s.fragmentShader='varying vec4 vFinish;\n'+s.fragmentShader
    .replace('#include <map_fragment>',`
      #ifdef USE_MAP
        vec3 grain = texture2D(map,vMapUv).rgb;
        diffuseColor.rgb *= mix(vec3(1.0),grain * 1.265,vFinish.w);
      #endif
    `)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor = vFinish.x;')
    .replace('#include <metalnessmap_fragment>','float metalnessFactor = vFinish.y;')
    .replace('#include <emissivemap_fragment>','totalEmissiveRadiance += vFinish.z * diffuseColor.rgb;')
    .replace('#include <normal_fragment_maps>',T.ShaderChunk.normal_fragment_maps
      .replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * vFinish.w;'));
}
function snowShader(s){
  kitShader(s);
  s.uniforms.printKind={value:3};
  s.vertexShader='varying vec3 vCut;\n'+s.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\nvCut=position*1000.;');
  s.fragmentShader=clothPrint+s.fragmentShader.replace(
    '#include <color_fragment>','#include <color_fragment>\nif(vFinish.w>.985)diffuseColor.rgb*=threads(vCut);');
}
function visorShader(s){
  kitShader(s);
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 v = isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition);
    float f = pow(1.-clamp(dot(v,normal),0.,1.),3.);
    float sky = dot(reflect(-v,normal),viewMatrix[1].xyz);
    float rim = .32*exp(-75.*pow(abs(sky-.44),2.));
    outgoingLight += (vec3(.78,.89,1.)*.28 + diffuseColor.rgb*.44)*(f+.70*rim);
    diffuseColor.a = min(.94,diffuseColor.a+.34*f+.17*rim);
    #include <opaque_fragment>
  `);
}
export function renderMaterial(fabric,transparent,detail,double,snow=false){
  const mat=new T.MeshStandardMaterial({
    name:transparent?'V4 visor':'V4 hardware',
    side:double?T.DoubleSide:T.FrontSide,vertexColors:true,
    transparent,depthWrite:!transparent,opacity:transparent?.5:1,
    map:!transparent&&detail>0?fabric?.map||null:null,
    normalMap:!transparent&&detail===2?fabric?.normalMap||null:null,
    normalScale:new T.Vector2(.45,.45)
  });
  mat.onBeforeCompile=transparent?visorShader:snow?snowShader:kitShader;
  mat.customProgramCacheKey=()=>transparent?'V4Visor_1':snow?'V4Snow_1':'V4Kit_1';
  mat.forceSinglePass=true;
  return mat;
}

// Use the same UV projection in the workshop and when unpacking a baked kit.
// UVs are derived from final float positions, never from the animated pose.
export function fabricUV(position){
  const uv=new Float32Array(position.length/3*2);
  for(let i=0,j=0;i<position.length;i+=3){
    const x=position[i],y=position[i+1],z=position[i+2];
    uv[j++]=(.88*x+.16*y+.73*z)/.136;
    uv[j++]=(.24*x+y-.58*z)/.136;
  }
  return new T.BufferAttribute(uv,2);
}
const sat=x=>Math.min(Math.max(x,0),1);
const boneKey=n=>n.replaceAll('.','');
class Batch{
  constructor(){
    this.indices=[];this.position=[];this.normal=[];this.color=[];
    this.joints=[];this.weight=[];this.finish=[];this.parts=[];this.double=false;
  }
  bake(){
    if(!this.indices.length)return null;
    const g=new T.BufferGeometry();
    g.setIndex(this.indices);
    g.setAttribute('position',new T.Float32BufferAttribute(this.position,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(this.normal,3));
    g.setAttribute('uv',fabricUV(g.attributes.position.array));
    g.setAttribute('color',new T.Uint16BufferAttribute(this.color,3,true));
    g.setAttribute('skinIndex',new T.Uint8BufferAttribute(this.joints,4));
    g.setAttribute('skinWeight',new T.Float32BufferAttribute(this.weight,4));
    g.setAttribute('finish',new T.Uint8BufferAttribute(this.finish,4,true));
    g.userData.parts=this.parts;
    g.computeBoundingSphere();
    return g;
  }
}
export function makeKit({entry,lod},source){
  const skeleton=source.skeleton,bones=new Map(),at=[];
  for(let i=0;i<skeleton.bones.length;i++){
    bones.set(boneKey(skeleton.bones[i].name),i);
    const m=skeleton.boneInverses[i].elements;
    at[i]=[-1000*m[12],-1000*m[13],-1000*m[14]];
  }
  function index(name){
    const i=bones.get(boneKey(name));
    if(i===undefined)throw Error('Unknown '+entry.id+' attachment '+name);
    return i;
  }
  const solid=new Batch(),lenses=new Batch();
  let part='';
  const show={...baseVis},colors={...palette(entry.id)};
  const k={
    id:entry.id,female:entry.sex==='女',entry,lod,
    detail:lod==='far'?0:lod==='mid'?1:2,
    at:name=>at[index(name)].slice(),
    part:name=>{part=name;},
    show:(...names)=>{for(const n of names)show[n]=true;},
    hide:(...names)=>{for(const n of names)show[n]=false;},
    tint:values=>Object.assign(colors,values),
    colors,visibility:show
  };
  const p=new T.Vector3(),norm=new T.Vector3(),q=new T.Quaternion(),pivot=new T.Vector3(),rgb=new T.Color();
  function unpack(blend){
    if(typeof blend==='string')return [index(blend),0,0,0,1,0,0,0];
    const list=Object.entries(blend).filter(([,w])=>w>0).sort((a,b)=>b[1]-a[1]).slice(0,4);
    const total=list.reduce((s,x)=>s+x[1],0);
    if(!(total>0&&Number.isFinite(total)))throw Error('Invalid skin weights for '+entry.id+'/'+part);
    const out=[0,0,0,0,0,0,0,0];
    for(let i=0;i<list.length;i++){
      out[i]=index(list[i][0]);
      out[i+4]=list[i][1]/total;
    }
    return out;
  }
  function add(bone,color,g,opt,center){
    const {position, color:dye}=g.attributes;
    if(!position?.count)return;
    if(!g.attributes.normal)g.computeVertexNormals();
    const normal=g.attributes.normal;
    const rot=opt.rot;
    if(rot){
      q.setFromEuler(new T.Euler(...rot));
      if(opt.pivot||center)pivot.fromArray(opt.pivot||center);
      else {g.computeBoundingBox();g.boundingBox.getCenter(pivot);}
    }
    const material=opt.mat||'hard',batch=material==='lens'?lenses:solid;
    if(opt.double)batch.double=true;
    const start=batch.indices.length,base=batch.position.length/3;
    const key=(finish[material]||finish.hard).map(v=>Math.round(v*255));
    const bind=typeof bone==='function'?null:unpack(bone);
    rgb.set(color);
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i);norm.fromBufferAttribute(normal,i);
      if(rot){p.sub(pivot).applyQuaternion(q).add(pivot);norm.applyQuaternion(q);}
      const {x,y,z}=p;
      if(!Number.isFinite(x+y+z+norm.x+norm.y+norm.z))throw Error('Invalid vertex in '+entry.id+'/'+(opt.name||part));
      if(norm.lengthSq()<1e-10)norm.set(0,1,0);else norm.normalize();
      const w=bind||unpack(opt.vertexIndex?bone(x,y,z,i):bone(x,y,z));
      batch.position.push(x*.001,y*.001,z*.001);batch.normal.push(norm.x,norm.y,norm.z);
      batch.joints.push(w[0],w[1],w[2],w[3]);batch.weight.push(w[4],w[5],w[6],w[7]);
      const gain=1+.042*norm.y;
      batch.color.push(
        Math.round(sat(rgb.r*(dye?dye.getX(i):1)*gain)*65535),
        Math.round(sat(rgb.g*(dye?dye.getY(i):1)*gain)*65535),
        Math.round(sat(rgb.b*(dye?dye.getZ(i):1)*gain)*65535));
      batch.finish.push(key[0],key[1],key[2],key[3]);
    }
    if(g.index){for(const i of g.index.array)batch.indices.push(base+i);}
    else for(let i=0;i<position.count;i++)batch.indices.push(base+i);
    const name=opt.name||part||(typeof bone==='string'?bone:'soft');
    const last=batch.parts.at(-1),count=batch.indices.length-start;
    if(last&&last.name===name)last.count+=count;
    else batch.parts.push({name,start,count});
  }
  k.bake=()=>{
    const meshes=[];
    for(const batch of [solid,lenses]){
      const geometry=batch.bake();if(!geometry)continue;
      const visor=batch===lenses;
      const material=renderMaterial(source.material,visor,k.detail,batch.double,k.id==='OP06');
      const name='V4Kit_'+entry.id+(visor?'_lens':'');
      geometry.name=name;meshes.push({name,material,geometry});
    }
    return meshes;
  };
  return installShapes(k,add);
}
