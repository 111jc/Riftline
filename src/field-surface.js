import {roadDistance,terrainAt} from './field-ground-data.js';
export {terrainAt};
import {
  MeshStandardMaterial, MeshBasicMaterial, SRGBColorSpace, Texture, TextureLoader,
  DataTexture, RGBAFormat, LinearFilter, LinearMipMapLinearFilter, DoubleSide,
  Vector2, RepeatWrapping, Color, Mesh, PlaneGeometry, FrontSide,RGFormat,ShaderChunk
} from 'three';
import {clamp,randomSequence} from './field-mesh.js';
import {makeAtlas} from './field-atlas.js';
import encoded from './field-textures.js';
import {detailResources,decorateMaterials,detailGround} from './field-weathering.js';
import {siteMaterials,siteGround} from './field-zone-surfaces.js';

// A small shared set of source textures. Individual levels own their materials,
// terrain masks and atlas, but may switch without another WebP decode.
let shared;
function textures(warmup=false) {
  if(shared?.complete||warmup&&shared)return shared;
  const result=shared||{owners:0,retired:false},pending=result.ready?[result.ready]:[];
  const loader=new TextureLoader();
  for(const [id,files] of Object.entries(encoded)){
    const m=result[id]??(result[id]={});
    for(const [type,url] of Object.entries(files)){
      if(m[type])continue;
      // The menu only warms the common wall, wood and metal scans. Defer
      // everything else to field.ready instead of decoding 54 MiB at launch.
      if(warmup&&id!=='concrete_wall_008'&&id!=='rusty_metal_sheet'&&id!=='wood_planks')continue;
      let done;
      const tex=typeof document==='undefined'?new Texture():loader.load(url,()=>done?.(),undefined,()=>done?.());
      if(typeof document!=='undefined')pending.push(new Promise(resolve=>done=resolve));
      tex.colorSpace=type==='diff'?SRGBColorSpace:'';
      if(type==='arm')tex.format=RGFormat;
      tex.wrapS=tex.wrapT=RepeatWrapping;tex.anisotropy=type==='diff'?4:2;
      m[type]=tex;
    }
  }
  result.complete=!warmup;
  result.ready=Promise.all(pending);
  return shared=result;
}
export function prepareFieldTextures(){return textures(true).ready;}

// Common scans can be shared by two fields. Hold them through a same-turn
// restart, release GPU registrations once idle, and retain the decoded CPU
// images briefly so the next deploy does not hit a fresh image decode.
function retainCore(bank,detail){
  bank.owners++;
  clearTimeout(bank.expiry);
  if(bank.retired){
    for(const key of Object.keys(encoded))for(const t of Object.values(bank[key])){
      if(t.image)t.needsUpdate=true;
    }
    bank.retired=false;
  }
  const close=detail.close;
  let closed=false;
  detail.close=()=>{
    if(closed)return;
    closed=true;close();
    if(--bank.owners>0)return;
    queueMicrotask(()=>{
      if(bank.owners||bank.retired||shared!==bank)return;
      for(const key of Object.keys(encoded))for(const t of Object.values(bank[key]))t.dispose();
      bank.retired=true;
      bank.expiry=setTimeout(()=>{if(!bank.owners&&shared===bank)shared=null;},5200);
      bank.expiry.unref?.();
    });
  };
}

// All of the field's ARM maps carry AO in R and roughness in G. Reuse the
// standard roughness fetch when Three would read the very same texel again.
const packedAO=ShaderChunk.aomap_fragment.replace('texture2D( aoMap, vAoMapUv )','texelRoughness');
function shareArm(material){
  if(!material.aoMap||material.aoMap!==material.roughnessMap)return;
  const compile=material.onBeforeCompile,oldKey=material.customProgramCacheKey.bind(material);
  material.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer);
    if(shader.fragmentShader.includes('#include <roughnessmap_fragment>'))
      shader.fragmentShader=shader.fragmentShader.replace('#include <aomap_fragment>',packedAO);
  };
  material.customProgramCacheKey=()=>oldKey()+'/RG';
}

export function makeSurfaces(id,zone=id) {
  const bank=textures(),atlas=makeAtlas(id,zone);
  const standard=(args)=>new MeshStandardMaterial({vertexColors:true,...args});
  const pbr=(key,r,g,b,metal,rough,scale)=>{
    const {diff,nor_gl,arm}=bank[key];
    return standard({
      color:new Color(r,g,b),metalness:metal,roughness:rough,
      map:diff,normalMap:nor_gl,normalScale:new Vector2(scale,scale),
      roughnessMap:arm,aoMap:arm,aoMapIntensity:.7,
    });
  };
  const materials={
    concrete:pbr('concrete_wall_008',2.8,2.95,3.82,.01,.98,.81),
    metal:pbr('rusty_metal_sheet',3.36,3.55,4.44,.38,.81,.7),
    wood:pbr('wood_planks',1.52,1.67,1.78,0,1,1),
    stone:pbr('cliff_side',id?.43:1.05,id?1.08:1.52,id?2.37:2.1,0,1,.88),
    deck:pbr('asphalt_02',2.4,2.75,3.0,.06,.9,.46),
    glass:standard({roughness:.095,metalness:.48,opacity:.54,transparent:true,depthWrite:false,side:DoubleSide,envMapIntensity:1.55}),
    paint:standard({roughness:.57,metalness:.37}),
    wire:standard({roughness:.66,metalness:.35,side:DoubleSide}),
    decal:standard({map:atlas.texture,roughness:.76,metalness:.07,alphaTest:.47,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),
    grime:new MeshBasicMaterial({map:atlas.texture,vertexColors:true,transparent:true,opacity:.56,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}),
    grass:standard({map:atlas.texture,roughness:.94,alphaTest:.43,side:DoubleSide,emissive:0x141107}),
    light:new MeshBasicMaterial({vertexColors:true}),
    far:standard({roughness:1,metalness:.01}),
    distant:standard({roughness:.8,metalness:.1,side:DoubleSide})
  };
  // Steep‑sided mesas, boulders and distant islands share a world-space
  // projection. Blending around the dominant axis avoids polar UV streaks.
  materials.stone.normalMap=null;
  materials.stone.roughnessMap=null;
  materials.stone.aoMap=null;
  materials.stone.onBeforeCompile=shader=>{
    const varies='varying vec3 cliffPos,cliffAxis;\n';
    shader.vertexShader=varies+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      cliffPos=position;
      cliffAxis=abs(normal);
    `);
    shader.fragmentShader=varies+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 w=cliffAxis*cliffAxis;
      w*=w;
      w/=max(.0001,w.x+w.y+w.z);
      vec3 a=texture2D(map,cliffPos.zy/12.7).rgb;
      vec3 b=texture2D(map,cliffPos.xz/11.2).rgb;
      vec3 c=texture2D(map,cliffPos.xy/12.7).rgb;
      vec3 macro=texture2D(map,(cliffPos.xy+vec2(.57,-.21)*cliffPos.z)/44.).rgb;
      diffuseColor.rgb*=mix(a*w.x+b*w.y+c*w.z,macro,.26);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(0.263,0.63,0.107))),0.20);
    `);
  };
  const detail=detailResources(bank,zone);
  retainCore(bank,detail);
  materials.ridge=materials.stone;
  decorateMaterials(materials,detail,id);
  const surfaces={materials,atlas,bank,ready:bank.ready,detail};
  if(zone>=2)siteMaterials(surfaces,zone);
  for(const material of new Set(Object.values(materials)))shareArm(material);
  return surfaces;
}

function makeMask(id,extent,boxes,interior) {
  const n=768,scale=n/(extent*2),pixels=new Uint8Array(n*n*4);
  const rng=randomSequence(6895);
  const table=new Float32Array(128*128);
  for(let i=0;i<table.length;i++)table[i]=rng();
  function noise(x,y) {
    const i=x|0,j=y|0,a=x-i,b=y-j,u=i&127,v=(i+1)&127,w=(j&127)<<7,t=((j+1)&127)<<7;
    return (table[u+w]*(1-a)+table[v+w]*a)*(1-b)+(table[u+t]*(1-a)+table[v+t]*a)*b;
  }
  for(let j=0,j4=0;j<n;j++){
    const z=extent-(j+.5)/scale;
    for(let i=0;i<n;i++,j4+=4){
      const x=(i+.5)/scale-extent;
      const detail=noise(i*.13,j*.12)*.34+noise(i*.33,j*.32)*.13+noise(i*.019,j*.022)*.53;
      const dark=noise(i*.021,j*.017)*.72+noise(i*.242,j*.174)*.28;
      const d=roadDistance(id,x,z)+(detail-.5)*3.25;
      pixels[j4]=255*clamp(.53-d*.62);
      pixels[j4+1]=Math.round((.8+.2*dark)*255);
      pixels[j4+2]=Math.round(detail*255);
      pixels[j4+3]=Math.round(dark*255);
    }
  }
  function shade(x0,z0,x1,z1,pad,strength,room=false){
    const l=clamp(Math.floor((extent+x0-pad)*scale),0,n-1),r=clamp(Math.ceil((extent+x1+pad)*scale),0,n-1);
    const b=clamp(Math.floor((extent-z1-pad)*scale),0,n-1),t=clamp(Math.ceil((extent-z0+pad)*scale),0,n-1);
    for(let j=b;j<=t;j++){
      const z=extent-(j+.5)/scale,dz=Math.max(0,z0-z,z-z1);
      for(let i=l;i<=r;i++) {
        const x=(i+.5)/scale-extent,dx=Math.max(0,x0-x,x-x1),k=(j*n+i)*4;
        const f=clamp(1-Math.sqrt(dx*dx+dz*dz)/pad);
        pixels[k+1]=Math.min(pixels[k+1],Math.round(232*(1-f*f*strength)));
        if(room){
          pixels[k]=Math.max(pixels[k],f*255);
          pixels[k+3]=0;
        }
      }
    }
  }
  for(const rect of interior)shade(...rect,1.05,.36,true);
  for(const b of boxes) {
    if(b.y0>.05||b.y1<.08)continue;
    shade(b.x0,b.z0,b.x1,b.z1,b.kind==='wood'?.63:.92,.63);
  }
  const texture=new DataTexture(pixels,n,n,RGBAFormat);
  texture.magFilter=LinearFilter;texture.minFilter=LinearMipMapLinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}

export function makeGround(root,id,surfaces,boxes,interior,zone=id) {
  const bank=surfaces.bank,a=bank.asphalt_02,s=bank.sandy_gravel_02;
  const extent=[116,73.8,124,112,45.8,82,136,112][zone];
  const mask=makeMask(zone,extent,boxes,interior);
  if(zone>=2&&zone!==4){
    siteGround(root,surfaces,zone,mask,extent);
    return mask;
  }
  const mat=new MeshStandardMaterial({map:a.diff,normalMap:a.nor_gl,roughness:1,metalness:.025});
  const detail=surfaces.detail;
  detail.changing.push(mat);
  mat.customProgramCacheKey=()=> 'riftFloor'+zone+'_'+(detail.q>1?detail.q:1);
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{
      tField:{value:mask},tGrit:{value:s.diff},tGritNormal:{value:s.nor_gl},tRoadArm:{value:a.arm}
    });
    shader.fragmentShader=`
      uniform sampler2D tField,tGrit,tGritNormal,tRoadArm;
      `+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec4 area=texture2D(tField,vMapUv);
        vec2 floorMeters=(vMapUv-.5)*${(extent*2).toFixed(4)};
        vec2 st=floorMeters/4.5;
        vec2 st2=mat2(.82,-.57,.57,.82)*st*.64;
        vec3 grit=texture2D(tGrit,st*.97).rgb*vec3(1.13,1.41,1.74);
        vec3 gravel=texture2D(tGrit,st2*.37).rgb;
        vec3 road=texture2D(map,st).rgb;
        vec3 road2=texture2D(map,st2).rgb;
        float blend=smoothstep(.12,.85,area.b+(gravel.r-.43)*.8);
        float hard=smoothstep(.04,.96,area.r+(grit.g-.28)*.78);
        float wet=${id?'smoothstep(.51,.71,area.a+gravel.g*.24+road.r*.19)':'0.0'};
        vec3 paving=mix(road,road2,blend*.72)*${id?'vec3(1.16,1.31,1.41)':'vec3(1.47,1.48,1.49)'};
        paving=mix(paving,grit,${id?'.032':'.04+max(area.b-.57,0.0)*.43'});
        vec3 soil=grit*(.68+area.b*.65);
        diffuseColor.rgb*=mix(soil,paving,hard)*area.g*(1.0-.43*wet)*(.91+gravel.g*.54);
      `)
      .replace('#include <roughnessmap_fragment>',`
        float roughnessFactor=mix(.95,texture2D(tRoadArm,st).g,hard);
        roughnessFactor=mix(roughnessFactor,.11,wet);
      `)
      .replace('#include <normal_fragment_maps>',`
        vec3 mapN=mix(texture2D(tGritNormal,st*.97).xyz,texture2D(normalMap,st).xyz,hard)*2.0-1.0;
        mapN.xy*=mix(.77,.085,wet);
        normal=normalize(tbn*mapN);
      `);
    detailGround(shader,detail,id);
  };
  const mesh=new Mesh(new PlaneGeometry(extent*2,extent*2).rotateX(-Math.PI*.5),mat);
  mesh.receiveShadow=true;mesh.name='Roadbed';root.add(mesh);
  return mask;
}

export function makeOcean(root,bank,detail,shore=73.8) {
  const time={value:0};
  const material=new MeshStandardMaterial({
    color:0x14505d,metalness:.28,roughness:.15,normalMap:bank.sandy_gravel_02.nor_gl,
    envMapIntensity:1.7,side:FrontSide
  });
  material.onBeforeCompile=shader=>{
    shader.uniforms.time=time;
    shader.fragmentShader='uniform float time;\n'+shader.fragmentShader
      .replace('#include <normal_fragment_maps>',`
        vec2 where=(vNormalMapUv-.5)*860.;
        vec2 a=texture2D(normalMap,where/vec2(96.,78.)+vec2(.008,.006)*time).rg-.5;
        vec2 b=texture2D(normalMap,where/vec2(45.,34.)-vec2(.012,.002)*time).rg-.5;
        vec2 ripples=a*.65+b*.34;
        normal=normalize(tbn*vec3(ripples,1.0));
        float coast=abs(max(abs(where.x),abs(where.y))-${shore.toFixed(1)});
        float edge=1.-smoothstep(.0,2.2,coast+sin(time*1.3+where.x*.46+where.y*.47)*.36);
        diffuseColor.rgb+=edge*vec3(.56,.73,.78)*smoothstep(-.02,.13,ripples.x+edge*.065);
      `);
    if(detail.q>=3){
      shader.vertexShader='uniform float time;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec2 coastPos=position.xz;
        float openSea=smoothstep(${(shore-1).toFixed(1)},${(shore+18).toFixed(1)},max(abs(coastPos.x),abs(coastPos.y)));
        float wave=sin(dot(coastPos,vec2(.37,.13))+time*1.57);
        wave+=.5*sin(dot(coastPos,vec2(-.18,.63))+time*1.86);
        transformed.y+=wave*mix(.056,.272,openSea);
      `);
      shader.fragmentShader=shader.fragmentShader.replace('vec2 ripples=a*.65+b*.34;',`
        vec2 fine=texture2D(normalMap,where/vec2(11.2,17.4)+time*vec2(.013,.031)).xy-.5;
        float chop=cos(dot(where,vec2(.37,-.13))+time*1.57);
        float chopB=cos(dot(where,vec2(-.18,-.63))+time*1.86);
        vec2 ripples=a*.49+b*.32+fine*.11+vec2(.047*chop-.026*chopB,.019*chop+.052*chopB);
        float windBreak=smoothstep(.107,.222,b.r+a.g+fine.g*.27+chop*.079);
        float silverEdge=smoothstep(.73,1.,windBreak)*smoothstep(.75,1.,chopB);
        roughnessFactor=mix(.097,.31,windBreak);
        diffuseColor.rgb=mix(vec3(.007,.039,.062),vec3(.043,.153,.164),.55+.35*chop);
        diffuseColor.rgb+=vec3(.16,.213,.23)*silverEdge;
      `);
    }
  };
  const mesh=new Mesh(new PlaneGeometry(860,860).rotateX(-Math.PI*.5),material);
  detail.changing.push(material);
  material.customProgramCacheKey=()=> 'seaGrade'+shore+'_'+(detail.q>=3?1:0);
  detail.oceanQuality=(q,prev)=>{
    if((q>=3)===(prev>=3))return;
    mesh.geometry.dispose();
    const count=q<3?1:96;
    const next=new PlaneGeometry(860,860,count,count).rotateX(-Math.PI*.5);
    if(q>=3){
      const points=next.attributes.position,uv=next.attributes.uv;
      // Concentrate wave vertices on the visible water around the quays.
      const bend=x=>{
        const k=Math.abs(x)/430;
        return Math.sign(x)*(k<.2?k*350:k<.74?70+(k-.2)*93:120.22+(k-.74)*1191.46);
      };
      for(let i=0;i<points.count;i++){
        const x=bend(points.getX(i)),z=bend(points.getZ(i));
        points.setXYZ(i,x,0,z);uv.setXY(i,x/860+.5,.5-z/860);
      }
    }
    mesh.geometry=next;
  };
  mesh.position.y=-1.25;mesh.name='Breakwater';root.add(mesh);
  return t=>time.value=t;
}

