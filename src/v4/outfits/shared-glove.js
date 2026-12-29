import * as T from 'three';

// Authored hand station in mm. t runs from wrist to fingertips, u goes from
// the palm to the knuckle plate. Sizes are measured from the V4 bind shape.
const along=(x,y)=>(Math.abs(x)-193)*.615661475-(y-1461)*.788010754-547;
const across=(x,y)=>(Math.abs(x)-193)*.788010754+(y-1461)*.615661475;
const trimCache=new WeakMap();

// Glove components have separate topology in every source LOD. Match the
// shells by axial span, never by a particular vertex or triangle number.
function islands(g){
  const cached=trimCache.get(g);if(cached)return cached;
  const p=g.attributes.position,faces=g.index.array,roots=new Int32Array(p.count);
  for(let i=0;i<p.count;i++)roots[i]=i;
  function find(i){
    while(roots[i]!==i){roots[i]=roots[roots[i]];i=roots[i];}
    return i;
  }
  for(let i=0;i<faces.length;i+=3){
    const root=find(faces[i]);
    roots[find(faces[i+1])]=root;roots[find(faces[i+2])]=root;
  }
  const parts=new Map();
  for(let i=0;i<p.count;i++){
    const group=roots[i]=find(i);let shape=parts.get(group);
    if(!shape){
      shape={t0:Infinity,t1:-Infinity,u0:Infinity,u1:-Infinity,z0:Infinity,z1:-Infinity};
      parts.set(group,shape);
    }
    const x=p.getX(i)*1000,y=p.getY(i)*1000,z=p.getZ(i)*1000,t=along(x,y),u=across(x,y);
    shape.t0=Math.min(shape.t0,t);shape.t1=Math.max(shape.t1,t);
    shape.u0=Math.min(shape.u0,u);shape.u1=Math.max(shape.u1,u);
    shape.z0=Math.min(shape.z0,z);shape.z1=Math.max(shape.z1,z);
  }
  const medical=[],exposed=[],anatomical=[],palm=new Uint8Array(p.count);
  for(const shape of parts.values()){
    const {t0,t1,u0,u1,z0,z1}=shape;
    const body=t1-t0>50;
    const bands=t0<18&&u0< -16&&u1>16&&z1-z0>55;
    const thumb=t1<125&&z0>9&&u1<3;
    const pad=t0>42&&t1<94&&u0>4;
    const tip=t0>94||(thumb&&t0>46);
    // The old thenar pad is a rigid ellipsoid, separate from both hand and
    // thumb. Rebuild the pad into the palm surface instead of retaining a
    // second bulge as the first phalanx rotates across the palm.
    const bulb=thumb&&t0<18&&t1>57&&t1<69&&u0< -27&&u1<0;
    shape.duplicate=bulb;
    shape.palm=t0< -32&&t1>83;
    shape.medical=(body||bands)&&!bulb;
    shape.exposed=(!tip&&!pad||body)&&!bulb;
  }
  for(let i=0;i<faces.length;i+=3){
    const a=faces[i],b=faces[i+1],c=faces[i+2],part=parts.get(roots[a]);
    if(!part.duplicate)anatomical.push(a,b,c);
    if(part.palm)palm[a]=palm[b]=palm[c]=1;
    if(part.medical)medical.push(a,b,c);
    if(part.exposed)exposed.push(a,b,c);
  }
  const result={medical,exposed,anatomical,palm};trimCache.set(g,result);return result;
}
const colors=new Map();
function color(c){let q=colors.get(c);if(!q){q=new T.Color(c);colors.set(c,q);}return q;}
const dye=(c,i,p,g)=>c.setXYZ(i,Math.min(1,p.r*g),Math.min(1,p.g*g),Math.min(1,p.b*g));
const centers=[0,88,90,87,80,29],lengths=[0,84,91,85,71,86];
// Joint prefix -> finger station, independent of the current LOD.
const finger=/^(Index|Middle|Ring|Pinky|Thumb)([123])/;
const fingerNames=['','Index','Middle','Ring','Pinky','Thumb'];
export function gloveShell(g,source,style){
  const table=islands(source.geometry);
  g.setIndex(table[style]);return table.palm;
}
export function tailorGloves(k,g,source){
  const {id,colors:d}=k;
  const {position:p,skinIndex:j,skinWeight:w,color:c}=g.attributes;
  const codes=source.skeleton.bones.map(n=>{
    const f=n.name.match(finger);
    return f?fingerNames.indexOf(f[1]):0;
  });
  const glove=color(d.Gloves),skin=color(d.skin),nail=skin.clone().lerp(color(0xf4dfcf),.23);
  const cut=d.fingerless?new Float32Array(p.count):null;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)*1000,y=p.getY(i)*1000,z=p.getZ(i)*1000;
    const t=along(x,y),u=across(x,y);
    let code=0,weight=0;
    for(let a=0;a<4;a++){
      const kind=codes[j.getComponent(i,a)],val=w.getComponent(i,a);
      if(kind&&val>weight){weight=val;code=kind;}
    }
    const f=code?(t-centers[code])/lengths[code]:-1;
    const palm=u<=(code===5?-20:0),guard=u>15&&t>51&&t<88;
    const y0=.213*c.getX(i)+.715*c.getY(i)+.072*c.getZ(i);
    let pigment=glove,gain=Math.min(2.1,Math.max(.19,y0/.034));
    if(d.fingerless){
      const gap=code?t-centers[code]-(code===5?.415:.394)*lengths[code]:-12;
      cut[i]=Math.max(-13,Math.min(13,gap));
      if(gap>0){
        const nailSide=code===5?u>-13:u>5;
        pigment=nailSide&&f>.744&&f<.948?nail:skin;
        gain=.90+.126*Math.min(gain,1.44)-(palm?.066:0);
      }else if(gap> -5)gain=.52+.24*gain;
    }else if(id==='OP10'){
      gain=t<26?.52+.48*gain:.81+.19*gain;
      if(palm)gain*=.84;
    }else if(id==='OP04'){
      if(f>.69){pigment=color(d.touch);gain=.73+.27*gain;}
    }else if(id==='OP06'){
      if(palm||code&&f>.75){pigment=color(0x293747);gain=.55+.38*gain;}
      else gain=.39+.56*gain;
    }else if(id==='OP05'){
      if(guard||code&&f>.21&&!palm) pigment=color(0x454341);
    }else if(id==='OP08'){
      if(guard||palm)pigment=color(0x483d33);
    }else if(id==='OP09'){
      pigment=color(!palm&&code&&f>.26?d.accent:0x4e5038);
      if(!palm&&code)gain=.43+.57*gain;
    }else if(id==='OP12'){
      if(guard||!palm&&code&&f>.79){pigment=color(d.accent);gain=.61+.38*gain;}
    }
    dye(c,i,pigment,gain);
  }
  if(cut)g.setAttribute('hem',new T.BufferAttribute(cut,1));
}
function cutoffShader(s){
  s.vertexShader='attribute float hem; varying float vHem;\n'+s.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\nvHem=hem;');
  s.fragmentShader='varying float vHem;\n'+s.fragmentShader.replace(
    '#include <map_fragment>',`
      float exposed=smoothstep(-.65,.5,vHem);
      #ifdef USE_MAP
        vec3 grain=texture2D(map,vMapUv).rgb;
        diffuseColor.rgb*=mix(grain,vec3(.956),exposed);
      #endif
    `).replace('#include <normal_fragment_maps>',T.ShaderChunk.normal_fragment_maps
      .replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * mix(1.,.13,exposed);'))
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.672,exposed);
      `);
}
export function gloveFinish(k,material){
  if(!k.colors.fingerless&&k.id!=='OP10')return null;
  const mat=material.clone();
  if(k.colors.fingerless){
    mat.onBeforeCompile=cutoffShader;
    mat.customProgramCacheKey=()=>'V4CutGlove_1';
  }else{
    mat.normalScale.multiplyScalar(.24);
    mat.roughness=.736;
  }
  return mat;
}
