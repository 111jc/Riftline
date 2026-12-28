import * as T from 'three';
import {triangles,shapes} from './op-actor-face-data.js';

// The original CC0 mesh is never loaded at runtime. These small packed arrays
// only contain the head and neck. Form each operator in eye-centred coordinates,
// retaining the neutral template as a rest-space domain for all skin shading.
const cache=[],forms=[];
function bytes(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer}
function form(i){return forms[i]??=new Int16Array(bytes(shapes[i]))}
const index=new Uint16Array(bytes(triangles));
const people=[
  // primary, secondary, blend, jaw width, bridge, cheek fullness
  [1,4,.16,1.025,1.02,1.00],[2,5,.13,.96,.935,.985],
  [3,4,.11,1.084,1.073,1.04],[4,1,.23,.995,1.074,.97],
  [5,2,.29,.962,.976,.975],[1,3,.46,1.067,1.05,1.023]
];
const skins=[0xa47152,0xc69278,0x74472e,0xa4755e,0xb47d63,0x875a42];
const hair=[0x231e1c,0x352521,0x1b1816,0x382922,0x462c24,0x2a2321];
const irises=[0x493225,0x66412a,0x342519,0x39605c,0x687440,0x583a27];
const beard=[.41,.015,.72,.49,.01,.82];
function meshData(actor){
  if(cache[actor])return cache[actor];
  const [primary,secondary,f,jaw,bridge,fullness]=people[actor];
  const base=form(0),a=form(primary),b=form(secondary),p=[],features=[],lids=[],ix=Array.from(index);
  const mix=(j)=>(1-f)*a[j]+f*b[j];
  const centre=[mix(0),mix(1),mix(2)];
  const scale=.122/(.122+((Math.max(...Array.from({length:(a.length-3)/3},(_,i)=>mix(i*3+4)))-centre[1])*1.e-5-.122)*.81);
  const xK=.0318/centre[0],yK=scale*1.e-5,zK=scale*1.e-5;
  const mid=(Math.max(...Array.from({length:(a.length-3)/3},(_,i)=>mix(i*3+5)))-centre[2])*zK;
  const origin=.126-mid;
  for(let i=3;i<base.length;i+=3){
    const x=-base[i]*.01,y=(base[i+1]-base[1])*.01,z=(base[i+2]-base[2])*.01;
    const j=Math.min(1,Math.max(0,(-y-17)*.017));
    const bone=1+(jaw-1)*j;
    const nose=Math.exp(-x*x*.003-.002*(y+26)**2);
    const cheek=Math.exp(-((Math.abs(x)-45)**2+(y+21)**2)*.0015);
    const hairLift=Math.min(1,Math.max(0,(y-55)/36));
    const zz=(mix(i+2)-centre[2])*zK;
    const depth=zz*(1+(bridge-1)*nose+(fullness-1)*cheek);
    p.push(-mix(i)*xK*bone*(1+.021*hairLift),.127+(mix(i+1)-centre[1])*yK+.004*hairLift,-origin-depth);
    const span=Math.exp(-Math.pow((Math.abs(x)-31)/15,4))*Math.max(0,Math.min(1,(z-5)/8));
    const top=span*Math.min(1,Math.max(0,y/2.6))*Math.min(1,Math.max(0,(16-y)/10));
    const bottom=span*Math.min(1,Math.max(0,-y/3.5))*Math.min(1,Math.max(0,(11+y)/6));
    p[p.length-2]-=.00091*top-.00023*bottom;
    p[p.length-1]-=.00036*top;
    lids.push(-.0079*top+.0019*bottom,-.0013*top-.0004*bottom);
    features.push(x,y,z);
  }
  for(const s of [-1,1]){
    const eye=new T.SphereGeometry(1,28,18);
    const start=p.length/3;
    for(let j=0;j<eye.attributes.position.count;j++){
      const v=new T.Vector3().fromBufferAttribute(eye.attributes.position,j);
      p.push(s*.0318+v.x*xK*centre[0]*.482,.127+v.y*yK*centre[0]*.478,-origin+v.z*zK*centre[0]*.487);
      features.push(v.x,v.y,1000.+v.z);lids.push(0,0);
    }
    for(const i of eye.index.array)ix.push(start+i);
  }
  const g=new T.BufferGeometry();
  g.name='Riftline | face '+actor;
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('features',new T.Float32BufferAttribute(features,3));
  g.setAttribute('lidMotion',new T.Float32BufferAttribute(lids,2));
  g.setIndex(ix);
  g.computeVertexNormals();g.computeBoundingSphere();
  return cache[actor]=g;
}

const library=`
varying vec3 vFeatures;
uniform vec3 skinColor;
uniform vec3 hairColor;
uniform vec3 irisColor;
uniform vec3 faceStyle;
uniform vec3 expression;
float valueFace(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
  a+=dot(a,a.yzx+19.19);
  return fract((a.x+a.y)*a.z);
}
float noiseFace(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(valueFace(i),valueFace(i+vec2(1,0)),f.x),mix(valueFace(i+vec2(0,1)),valueFace(i+vec2(1)),f.x),f.y);
}
float blush(vec2 p,vec2 loc,vec2 s){
  vec2 q=(p-loc)/s;
  return exp(-dot(q,q));
}
`;
const surface=`
  vec3 f=vFeatures;
  vec2 p=vec2(abs(f.x),f.y);
  vec3 tint=skinColor;
  float sheen=.68,relief=0.,aoFace=1.;
  if(f.z>800.){
    vec2 uv=f.xy+vec2(.014,.061)-expression.yz;
    float r=length(uv),ang=atan(uv.y,uv.x);
    float iris=1.-smoothstep(.375,.442,r);
    float edge=smoothstep(.268,.411,r);
    float pupil=1.-smoothstep(.137,.184,r);
    vec3 sclera=vec3(.276,.226,.212)*(.51+.49*(1.-smoothstep(-.15,.42,uv.y)));
    vec3 eye=irisColor*(.68+noiseFace(vec2(ang*51.,r*6.))*.76);
    eye=mix(eye,vec3(.01,.007,.003),edge);
    tint=mix(sclera,eye,iris);
    tint=mix(tint,vec3(.0025,.002,.0025),pupil);
    tint*=.65+.35*smoothstep(.0,.29,-uv.y);
    tint+=vec3(.73,.86,.97)*blush(uv,vec2(-.095,.105),vec2(.045,.053));
    float lidY=.208-.391*f.x*f.x-.52*expression.x;
    aoFace=mix(.23,.97,smoothstep(-.028,.237,lidY-f.y))*(1.-.54*smoothstep(.44,.83,abs(f.x)));
    tint=mix(tint,skinColor*.085,smoothstep(.66,.89,expression.x));
    sheen=.245+.5*expression.x;
  }else{
    float face=smoothstep(-51.,-14.,f.z);
    vec2 tex=vec2(f.x+.313*f.z,f.y-.23*f.z);
    float coarse=noiseFace(tex*.115);
    float fine=valueFace(floor(tex*2.8));
    float grain=noiseFace(tex*1.75);
    float socket=blush(p,vec2(32.,3.),vec2(22.,15.));
    float lid=blush(p,vec2(31.,-8.),vec2(17.,6.));
    float noseY=-42.15+.128*(p.x-9.);
    float nostril=blush(p,vec2(9.,noseY),vec2(4.76,2.58));
    float cavity=blush(p,vec2(8.9,noseY),vec2(3.82,2.51))*(1.-smoothstep(32.,39.,f.z));
    aoFace*=1.-face*clamp(.18*nostril+.91*cavity,0.,.935);
    float fleck=noiseFace(tex*.417+faceStyle.y);
    tint*=mix(vec3(.891,.952,.963),vec3(1.08,1.043,1.029),fleck);
    tint*=1.-.24*face*blush(p,vec2(15.2+(p.y+39.)*.25,-41.),vec2(2.13,5.3));
    float cheek=blush(p,vec2(47.,-24.),vec2(20.,16.));
    float temple=blush(p,vec2(59.,11.),vec2(16.,26.));
    float lower=blush(p,vec2(0.,-77.),vec2(21.,5.));
    float philtrum=blush(p,vec2(0.,-51.),vec2(4.,8.));
    vec3 warm=vec3(1.08,.79,.76);
    tint*=.93+coarse*.135+(grain-.5)*.075+(fine-.5)*.073;
    tint*=mix(vec3(1.),warm,face*(cheek*.68+socket*.37+blush(p,vec2(3.,-31.),vec2(19.,26.))*.28));
    tint*=1.-face*(socket*.42+lid*.22+temple*.21+lower*.22+philtrum*.15+nostril*.67);
    float eyelashY=4.8-.019*(p.x-31.)*(p.x-31.)+.039*(p.x-31.);
    float lash=blush(p,vec2(31.,eyelashY),vec2(12.5,1.41))*face;
    tint=mix(tint,hairColor,.84*lash);
    float crease=blush(p,vec2(31.,eyelashY+4.35),vec2(13.31,.96))*face;
    aoFace*=1.-.46*lash-.27*crease;
    tint*=1.-.19*crease-.13*face*blush(p,vec2(31.,-8.4+.011*(p.x-31.)*(p.x-31.)),vec2(16.6,1.1));
    float lipY=-66.71+1.1*smoothstep(8.,26.,p.x)-.79*exp(-p.x*p.x*.029);
    float lipH=(1.-smoothstep(8.,26.,p.x))*(7.71-faceStyle.x*1.41);
    float lip=(1.-smoothstep(lipH*.68,lipH+2.81,abs(p.y-lipY)))*(1.-smoothstep(18.,27.,p.x))*face;
    float upperLip=smoothstep(lipY-1.,lipY+2.,p.y);
    float inner=blush(p,vec2(0.,lipY),vec2(24.,1.48));
    float corner=blush(p,vec2(21.,-65.8),vec2(4.61,2.73));
    float groove=blush(p,vec2(0.,-67.),vec2(23.,4.1))*(1.-smoothstep(23.,30.,f.z))*face;
    vec3 lipTint=mix(vec3(.677,.458,.431),vec3(.46,.279,.259),upperLip);
    lipTint=mix(lipTint,lipTint*vec3(.8,.92,.97),faceStyle.x);
    tint=mix(tint,skinColor*lipTint,lip*.86);
    tint*=1.-clamp(.43*inner+.27*corner,.0,.79)*face;
    aoFace*=1.-clamp(.39*inner+.28*corner+.86*groove,.0,.94)*face;
    float arch=17.3+3.2*sin((p.x-18.)*.082)-.003*(p.x-34.)*(p.x-34.);
    float shape=(1.-smoothstep(42.,60.,p.x))*smoothstep(7.,17.,p.x);
    float width=(2.8+faceStyle.x*1.84)*(.95-.53*smoothstep(29.,59.,p.x));
    float brow=shape*(1.-smoothstep(width*.27,width+1.67,abs(p.y-arch+(grain-.5)*1.59)));
    tint=mix(tint,hairColor,face*brow*(.76+.24*fine));
    float line=-63.+p.x*.39+2.*sin(p.x*.156);
    float moustache=blush(p,vec2(9.,-54.),vec2(15.,5.4));
    float shadow=(1.-smoothstep(line-11.,line+8.,f.y))*(1.-lip)*(1.-smoothstep(-21.,0.,f.y));
    shadow*=smoothstep(-70.,-26.,f.z);
    float whiskers=noiseFace(vec2(f.x*2.17+f.y*.23,f.y*1.24-f.z*.28));
    float follicles=1.-smoothstep(.165,.328,whiskers);
    float beard=clamp((shadow+.71*moustache)*faceStyle.x*(.54+.28*fine+.34*follicles+.12*grain),0.,.895);
    tint=mix(tint,hairColor*(.58+.52*whiskers),beard);
    float edge=64.-.0045*p.x*p.x+4.*sin(.09*p.x)-.75*max(0.,-f.z-18.);
    edge-=smoothstep(51.,76.,p.x)*24.;
    edge+=faceStyle.x*10.8+.052*f.x+5.*sin(p.x*.059+faceStyle.y);
    float hair=smoothstep(edge-5.,edge+6.,f.y+grain*5.);
    float neck=smoothstep(-76.,-57.,f.y);
    hair=max(hair,smoothstep(89.,123.,-f.z)*neck);
    hair*=neck;
    float ear=smoothstep(66.,76.,p.x)*(1.-smoothstep(-3.,19.,f.y));
    hair*=1.-ear;
    float hairs=noiseFace(vec2(tex.x*1.83+.07*tex.y,tex.y*.13));
    tint=mix(tint,hairColor*(.43+.47*grain+.18*fine+.56*hairs),hair);
    tint*=1.-smoothstep(60.,114.,p.x)*.19;
    tint*=.88+.12*smoothstep(-29.,31.,f.z);
    tint*=1.-.16*smoothstep(24.,60.,f.y)*(1.-hair);
    float pores=step(.928,fine)*step(.52,grain)*cheek;
    tint*=1.-.19*pores;
    if(faceStyle.y>2.5&&faceStyle.y<3.5){
      float scar=blush(f.xy,vec2(45.+.24*f.y,-8.),vec2(.95,18.));
      tint=mix(tint,skinColor*vec3(1.01,.47,.42),scar*.65);
    }
    float wrinkle=blush(p,vec2(29.-(p.y+64.)*.53,-53.),vec2(1.58,11.));
    float underEye=blush(p,vec2(38.,-13.+.014*(p.x-36.)*(p.x-36.)),vec2(14.,1.81));
    tint*=1.-face*(wrinkle*.14+underEye*.13)*(.41+faceStyle.x);
    relief=(grain-.5)*.057+(fine-.5)*.033+beard*(whiskers-.5)*.123;
    sheen=.682+hair*.14+beard*.19-lip*.081+.197*(grain-.5);
  }
  diffuseColor.rgb=tint;
  float roughnessFactor=sheen;
`;

export function createFace(actor){
  const g=meshData(actor);
  const mat=new T.MeshStandardMaterial({roughness:.61,metalness:0,envMapIntensity:.63});
  const uniforms={expression:{value:new T.Vector3()},skinColor:{value:new T.Color(skins[actor])},hairColor:{value:new T.Color(hair[actor])},
    irisColor:{value:new T.Color(irises[actor])},faceStyle:{value:new T.Vector3(beard[actor],actor,0)}};
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='attribute vec3 features;attribute vec2 lidMotion;uniform vec3 expression;varying vec3 vFeatures;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFeatures=features;transformed.yz+=lidMotion*expression.x;');
    shader.fragmentShader=library+shader.fragmentShader.replace('#include <roughnessmap_fragment>',surface)
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(normal+vec3(dFdx(relief),dFdy(relief),0.));')
      .replace('#include <opaque_fragment>','outgoingLight*=aoFace;\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey=()=> 'riftline-human-3';
  const face=new T.Mesh(g,mat);face.name='Face';face.receiveShadow=true;
  face.userData.animateFace=(t,display,hit)=>{
    const moment=(t+actor*.67+.24)%(3.37+actor*.23);
    const u=Math.min(1,Math.max(0,(.109-Math.abs(moment-.143))/.096));
    const lead=t*.91+actor*.87;
    const scan=.107*Math.tanh(Math.sin(lead)*4.7)+.032*Math.sin(lead*3.17);
    uniforms.expression.value.set(Math.min(1,u*u*(3-2*u)*.94+.44*hit),scan*(.27+.73*display),.032*Math.cos(lead*1.69)-.017*display);
  };
  return face;
}
