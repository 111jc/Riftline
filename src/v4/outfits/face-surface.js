import * as T from 'three';

// The neutral hm08 surface is a stable texture domain for every target.
// A positive sentinel denotes the two eyes, a negative one denotes fibres.
const declarations=`
varying vec3 f4, f4P;
uniform vec4 f4Motion;
uniform vec3 f4Skin, f4Hair, f4Iris;
uniform float f4Identity, f4Beard;
float fh(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
float fn(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(fh(i),fh(i+vec2(1,0)),f.x),mix(fh(i+vec2(0,1)),fh(i+vec2(1)),f.x),f.y);
}
float freckles(vec2 p){
  vec2 cell=floor(p),d=fract(p)-.5;
  d+=.52*(vec2(fh(cell+1.91),fh(cell+5.44))-.5);
  float r=.084+.122*fh(cell+3.33);
  return (1.-smoothstep(r*.42,r+.067,length(d)))*smoothstep(.22,.88,fh(cell));
}
float skinVariation(vec3 p){
  return (fn(p.xy)+fn(p.xz+p.y*.23)+fn(p.yz-p.x*.31))*.333333;
}
float ff(vec2 p, float x, float y, float r, float h){
  vec2 d=(p-vec2(x,y))/vec2(r,h);
  return exp(-dot(d,d));
}
`;

const material=`
  float ch=f4Identity;
  vec3 tint=f4Skin;
  float shine=.68,grainRelief=0.,occlusion=1.;
  float stubble=f4Beard;
  if(f4.z>900.){
    vec2 q=f4.xy+vec2(.022*(f4.z-1000.),.062)-f4Motion.yz;
    float r=length(q);
    float angle=atan(q.y,q.x+.000001);
    float radial=fn(vec2(angle*29.,r*16.))-.5;
    float limbal=smoothstep(.316,.419,r);
    float spot=1.-smoothstep(.389,.449,r);
    float pupil=1.-smoothstep(.152,.193,r);
    vec3 sclera=vec3(.433,.372,.367)*(.46+.54*(1.-smoothstep(.0,.45,f4.y)));
    vec3 iris=f4Iris*(1.14+radial*1.06+.23*sin(31.*r));
    iris=mix(iris,vec3(.012,.009,.007),limbal);
    tint=mix(sclera,iris,spot);
    tint=mix(tint,vec3(.0028,.0025,.0023),pupil);
    tint*=.69+.37*smoothstep(.0,.42,-q.y);
    float lidY=.201-.268*f4.x*f4.x-.47*f4Motion.x;
    occlusion=(.29+.71*smoothstep(-.022,.249,lidY-f4.y))*(1.-.67*smoothstep(.48,.92,abs(f4.x)));
    tint+=vec3(1.05,1.1,1.15)*(ff(q,-.124,.116,.058,.056)+.26*ff(q,.066,.148,.025,.029));
    tint=mix(tint,f4Skin*.11,smoothstep(.71,.93,f4Motion.x));
    shine=.222+.57*f4Motion.x;
  }else if(f4.z< -3900.){
    tint=vec3(.021,.016,.013)*(.86+.82*fn(f4.xy*vec2(3.1,1.)));
    shine=.83;occlusion=.72;
  }else if(f4.z< -2900.){
    tint=vec3(.021,.006,.003);shine=.97;occlusion=.41;
  }else if(f4.z< -900.){
    float value=clamp(-f4.z-1000.,.03,9.);
    bool crop=f4.z < -1900.;
    if(crop)value=clamp(-f4.z-2000.,.03,9.);
    vec2 along=f4.xy;
    if(crop){
      float displacement=skinVariation(f4P*.104);
      along+=vec2(displacement*20.+1.32*sin(.54*along.y+displacement*11.),displacement*7.);
      value*=mix(.48,1.46,displacement);
    }
    float curl=fn(along*vec2(.61,.046));
    float fine=fn(along*vec2(3.82,.112));
    float strand=fn(along*vec2(1.6,.037)+curl);
    tint=f4Hair*value*(.51+.42*strand+.38*fine+.23*curl);
    if(ch==3.){
      float salt=smoothstep(.27,.92,strand)*(.24+.66*smoothstep(56.,84.,abs(f4P.x)));
      tint=mix(tint,vec3(.087,.083,.078),salt);
    }
    if(ch==3.&&f4P.y< -32.){
      float chin=smoothstep(73.,89.,-f4P.y);
      tint=mix(tint,vec3(.094,.088,.082),(.16+.37*chin)*(.62+.38*fine));
    }
    if(ch==6.)tint*=vec3(1.09,1.11,1.15);
    shine=.87+.11*curl;occlusion=.81+.13*fine;
    grainRelief=(fine-.5)*.032;
  }else{
    vec2 p=vec2(abs(f4.x),f4.y);
    vec2 uv=f4.xy+f4.z*vec2(.312,-.227);
    float face=smoothstep(-44.,-11.,f4.z);
    float bare=f4Beard==0.?1.:0.;
    float grain=skinVariation(f4P*1.75);
    float fine=fh(floor((f4P.xy+f4P.z*vec2(.39,.31))*3.8));
    float coarse=skinVariation(f4P*.095);
    float old=ch==3.?1.:0.;
    float socket=ff(p,32.,1.4,21.4,14.);
    float cheek=ff(p,45.,-24.,19.,18.);
    float nose=ff(p,4.,-34.,16.,17.);
    float temple=ff(p,63.,6.,14.,22.);
    float chin=ff(p,0.,-83.,18.,5.);
    float philtrum=ff(p,0.,-50.,4.,7.);
    float noseY=-41.8+.15*(p.x-9.);
    float nostril=ff(p,9.,noseY,4.8,2.5);
    float cavity=ff(p,9.4,noseY,4.5,3.1)*(1.-smoothstep(32.,39.,f4.z));
    float ear=smoothstep(67.,78.,p.x)*(1.-smoothstep(-3.,19.,p.y));
    // Variation stays in the neutral domain as the lids and brow deform.
    float fleck=skinVariation(f4P*.45+ch);
    tint*=mix(vec3(.916,.952,.963),vec3(1.07,1.041,1.029),fleck);
    tint*=.925+coarse*.139+(grain-.5)*.064+(fine-.5)*.049;
    tint*=mix(vec3(1.),vec3(1.065,.751,.733),min(1.,face*(cheek*.71+socket*.45+nose*.32)+ear*.66));
    tint*=1.-face*(.185*ff(p,14.7+(p.y+39.)*.25,-41.,2.03,5.7)+.28*socket+.19*temple+.22*chin+.14*philtrum+.68*nostril);
    occlusion*=1.-face*clamp(.24*nostril+.86*cavity,0.,.948);
    // Eyelids, lashes and the shallow crease remain anchored to the skin.
    float d=p.x-31.;
    float upper=4.4-.018*d*d+.039*d;
    float lower=-4.64+.013*d*d+.013*d;
    float lash=ff(p,32.,upper,14.4,1.22+.51*bare)*face;
    float wet=ff(p,31.,lower,13.7,1.12)*face;
    float crease=ff(p,31.,upper+4.25,14.32,1.04)*face;
    float fold=ff(p,32.,lower-4.8,15.2,1.48)*face;
    vec3 browTint=ch==6.?vec3(.071,.042,.027):f4Hair;
    tint=mix(tint,browTint*.63,lash*.945);
    tint*=1.-(.28*crease+.14*fold+.39*wet+face*.17*ff(p,31.,-7.3,17.,7.5));
    occlusion*=1.-.56*lash-.19*crease-.21*wet;
    float arch=16.1+1.94*sin((p.x-18.)*.079)-.00326*(p.x-32.)*(p.x-32.);
    arch+=bare*1.45-old*2.+.3*(grain-.5);
    float taper=(1.-smoothstep(42.,58.,p.x))*smoothstep(6.,15.,p.x);
    float width=(3.33+stubble*1.93)*(.92-.57*smoothstep(28.,55.,p.x));
    float fibre=fn(vec2((p.x-.52*p.y)*2.6,p.y*.25));
    float brow=taper*(1.-smoothstep(width*.27,width+2.16,abs(p.y-arch+(grain-.5)*1.47)));
    tint=mix(tint,browTint*(.49+.86*fibre),face*brow*(.81+.18*fibre));
    // Philtrum, two lip lobes, commissure and the shadow within the oral cavity.
    float lipY=-66.94+1.32*smoothstep(8.,25.,p.x)-.61*exp(-p.x*p.x*.022)+.57*exp(-.042*pow(abs(p.x-7.),2.));
    float lipH=(1.-smoothstep(8.,26.,p.x))*(7.45+bare*1.05-stubble*.8);
    float lip=(1.-smoothstep(lipH*.69,lipH+2.7,abs(p.y-lipY)))*(1.-smoothstep(18.,27.,p.x))*face;
    float upperLip=smoothstep(lipY-.7,lipY+1.7,p.y);
    float corner=ff(p,21.,-65.8,4.9,2.76);
    float inner=ff(p,0.,lipY,24.,1.04);
    float groove=ff(p,0.,-67.,21.,2.47)*(1.-smoothstep(24.,30.,f4.z))*face;
    occlusion*=1.-.49*(1.-smoothstep(19.,26.6,f4.z))*smoothstep(-36.,1.,f4.z)*ff(p,0.,-67.,19.,3.6);
    vec3 lips=mix(vec3(.796,.456,.507),vec3(.548,.292,.315),upperLip);
    lips*=mix(vec3(1.),vec3(.77,.94,.95),stubble);
    tint=mix(tint,f4Skin*lips,lip*.8);
    tint*=1.-clamp(.37*inner+.19*corner,0.,.86)*face;
    occlusion*=1.-clamp(.34*inner+.23*corner+.71*groove,0.,.954)*face;
    // Short stubble and a two-tone, denser moustache and beard for CH03.
    float shadow=1.-smoothstep(-76.+p.x*.43,-55.+p.x*.42,p.y);
    float moustache=ff(p,9.,-54.,15.,5.61);
    float whiskers=fn(vec2(f4.x*2.44+f4.y*.36,f4.y*.88-f4.z*.48));
    float beard=clamp((shadow*(1.-lip)+.65*moustache)*stubble*(.52+.31*fine+.34*whiskers),0.,.85);
    beard*=smoothstep(-68.,-26.,f4.z);
    vec3 beardTint=f4Hair*(.51+.44*whiskers);
    if(ch==3.){
      float edge=-77.+.62*p.x+2.9*sin(p.x*.142);
      float upperM=ff(p,12.,-51.-.37*p.x,19.,6.3);
      float lipGap=ff(p,0.,-69.,21.8,8.2);
      float coverage=max(1.-smoothstep(edge-7.,edge+11.,p.y+8.*(fleck-.5)),upperM*1.56);
      float arc=atan(f4P.x,f4P.z+53.00001)*88.;
      float sway=.17*arc*sin(f4P.y*.018)+1.4*fn(vec2(.22*arc,.12*f4P.y));
      vec2 hairUv=vec2(arc+sway,f4P.y);
      float salt=fn(hairUv*vec2(2.17,.56));
      float grey=fn(hairUv*vec2(.82,.27));
      float hairMask=smoothstep(1591.,1612.,f4P.y+1710.)*smoothstep(-83.,-47.,f4.z);
      hairMask=max(hairMask,smoothstep(48.,82.,f4P.z)*smoothstep(-127.,-114.,p.y));
      beard=max(beard,clamp(coverage*(1.-lipGap)*smoothstep(-91.,-49.,f4.z),0.,.97))*hairMask;
      float power=(.28+.45*salt+.21*grey+.09*grain)*smoothstep(26.,89.,-p.y);
      beardTint=mix(f4Hair*.69,vec3(.102,.095,.086),power);
      float jawEdge=14.-.39*(f4P.y+38.);
      beard*=smoothstep(jawEdge-3.,jawEdge+16.,f4P.z+1.8*salt);
      float templeHair=ff(f4P.zy,29.+.14*f4P.y,-17.,9.4,31.)*smoothstep(55.,66.,abs(f4P.x));
      beard=max(beard,min(.91,templeHair*(1.+.37*grey)));
    }
    tint=mix(tint,beardTint,beard*min(1.,smoothstep(-126.,-103.,f4P.y)+smoothstep(62.,86.,f4P.z)));
    // Faded hair roots under each style. The ears retain their own colour.
    float hairline=61.-.0053*p.x*p.x+2.7*sin(.09*p.x)-.72*max(0.,-f4.z-18.);
    hairline-=smoothstep(51.,76.,p.x)*22.;
    hairline+=stubble*6.3+.04*f4.x+2.*sin(p.x*.073+ch);
    float hair=smoothstep(hairline-5.,hairline+6.,f4.y+grain*5.);
    hair=max(hair,smoothstep(90.,121.,-f4.z));
    hair*=smoothstep(-81.,-62.,f4.y)*(1.-ear);
    float fly=fn(vec2(uv.x*1.9+.12*uv.y,uv.y*.151));
    if(ch==4.){
      vec2 axis=vec2((f4P.y-3.)/109.,(f4P.z+1.)/99.);
      float part=atan(f4P.x/79.,max(.07,length(axis)));
      float split=pow(.5-.5*cos(33.574*part),4.);
      hair*=1.-.295*split*smoothstep(33.,61.,f4P.z)*smoothstep(22.,57.,f4P.y);
    }
    tint=mix(tint,f4Hair*(.47+.35*grain+.21*fine+.58*fly),hair);
    // Freckles carry through both of Bai Lu's uniforms. Hua's soot stain is
    // unilateral, like the mark on the reference operator's left cheek.
    if(ch==2.){
      float dots=(freckles(f4P.xy*.298+ch)+.46*freckles(f4P.xy*.47-ch))*(.63+.37*grain);
      float mask=face*(.85*ff(p,43.,-22.,19.,10.)+.59*ff(p,2.,-25.,22.,9.));
      tint*=vec3(.943,.871,.825)*(1.-dots*mask*vec3(.48,.67,.75));
    }
    if(ch==8.){
      float soot=ff(f4.xy,43.+.44*(f4.y+27.),-27.,9.9,10.7)*face*(.25+.9*fn(f4P.xy*.25));
      tint=mix(tint,vec3(.027,.023,.023),soot*min(.82,.39*fine+.5*grain+.35*coarse));
    }
    float smile=ff(p,22.-(p.y+59.)*.41,-53.,1.72,12.2);
    float underEye=ff(p,37.,-12.+.014*(p.x-36.)*(p.x-36.),14.,1.81);
    tint*=1.-face*(smile*.18+underEye*.13)*(.41+stubble);
    if(ch==3.){
      float line=ff(p,19.,39.-.003*p.x*p.x+1.25*coarse,31.,1.08)+ff(p,16.,48.-.004*p.x*p.x+.91*coarse,32.,.86);
      float furrow=ff(p,4.+.15*(p.y-21.)+.72*coarse,21.,1.41,10.);
      tint*=1.-face*(.184*line+.273*furrow+.14*fold);
    }
    occlusion*=1.-.098*face*smoothstep(-23.,31.,p.y)*(1.-hair);
    float collar=1.-smoothstep(-131.,-68.,p.y);
    tint*=.91+.09*smoothstep(-32.,31.,f4.z);
    tint*=1.-(.15*smoothstep(23.,62.,p.y)*(1.-hair)+.22*collar);
    if(ch==5.||ch==7.||ch==1.||ch==6.){
      float mask=1.-smoothstep(-98.,-90.,f4P.y);
      mask=max(mask,(1.-smoothstep(-48.,-41.,f4.z))*(1.-smoothstep(-25.,10.,p.y)));
      tint=mix(tint,vec3(.019,.018,.021)*(.85+.25*grain),mask);
    }
    grainRelief=(grain-.5)*.049+(fine-.5)*.029+beard*(whiskers-.5)*.098;
    shine=.685+hair*.13+beard*.12-lip*.09+.158*(grain-.5);
  }
  diffuseColor.rgb=tint;
  float roughnessFactor=clamp(shine,.15,1.);
`;

export function makeFaceMaterial(ch,skin,profile,motion){
  const uniforms={
    f4Motion:{value:motion},f4Identity:{value:ch},f4Beard:{value:profile[8]},
    f4Skin:{value:new T.Color(skin)},f4Hair:{value:new T.Color(profile[6])},f4Iris:{value:new T.Color(profile[7])}
  };
  const mat=new T.MeshStandardMaterial({roughness:.69,metalness:0,envMapIntensity:.64});
  mat.name='V4 | CH'+String(ch).padStart(2,'0')+' skin and hair';
  mat.customProgramCacheKey=()=> 'v4-facial-surface-01';
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='attribute vec3 faceCoord;attribute vec3 faceMotion;uniform vec4 f4Motion;varying vec3 f4,f4P;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nf4=faceCoord;f4P=position*1000.-vec3(0.,1710.,0.);transformed.yz+=faceMotion.xy*f4Motion.x;transformed.y+=faceMotion.z*f4Motion.w;');
    shader.fragmentShader=declarations+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',material)
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(normal+vec3(dFdx(grainRelief),dFdy(grainRelief),0.));')
      .replace('#include <opaque_fragment>','outgoingLight*=occlusion;\n#include <opaque_fragment>');
  };
  return mat;
}
