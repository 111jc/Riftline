import * as T from 'three';
import {clamp} from './op-geometry.js';
import {attachDetail,materialLibrary,materialSample,materialNormal,materialShading} from './op-material-detail.js';
import {extras} from './arsenal.js';
import {outfit,suitSwatches} from './op-actors.js';
import {viewDeclarations,viewGlove,viewSkin} from './v4/firstperson-material.js';

const texts=[
  'AR-31','V9','MR-72','S12','LMG-6','P17',
  '5.56 × 45','9 × 19','7.62 × 51','12 GA','6.8 × 51','9 × 19',
  'R / L   INDUSTRIES','CAL.   5.56 MM','ID  /  039756','MIL·STD   1913',
  'F   •   S','0123456','NO.  2781','07  /  24',
  '▲  CAUTION','LOADED','PULL   ↗','LOCK  ◀',
  'H1   REFLEX','1–6 × 24','0.1  MIL','UP  ↻',
  '08 : 34','N  322°','120  BPM','UNIT  3',
  'R I F T L I N E','OPS / 17','K–73','RANGE',
  'STRIKE','RESCUE','ALPHA','SECURITY',
  'MADE  IN  2046','T A C T I C A L','R-LAB','ADJUST',
  '•••  •  S','100','200','300',
  'N°  0519','STEEL','T-08','25  /  50',
  '0    1    2    3','1 2 3 4 5','0312-A','M4 × 0.5',
  'MAG  /  30','LEVEL  IV','SAFE','2670',
  'XV', '90', 'logo', 'barcode',
  'AR-31','V9','MR-72','S12','LMG-6','P17',...extras.slice(0,24).map(s=>s.name),
  '8–32 × 56','3–9 × 32','10–40 × 60','6–24 × 50','2–8 × 32','4–12 × 44',
  '.338','7.62 × 51','.408','12.7 × 99','6.5 CM','9 × 39',
  '0.05  MIL','PARALLAX','1   3   5   7','RANGE   ›','LOCK','CAL.  44','1600 M','HOLD',
  'FIRE  SELECT','600 YD','R / L  OPTICS','SN. 112983','SCOPE  T-4','A01','PUSH','PAT. 1040',
  'PULL  UP','ZERO  STOP','SERIES  5','TM  1070','LOCKED','LR / 08',
];
// Retain the original optic and ammunition serial slots when the armoury grows.
for(const item of extras)if(item.id>=30&&item.id<=41)texts[item.id===31?64:item.id+86]=item.name;
for(const item of extras)if(item.id>=42)texts[item.id+86]=item.name;

let atlas,brandMap;
function makeBrandMap(){
  const w=1024,h=3072,alpha=new Uint8Array(w*h);
  if(typeof document!=='undefined'){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff';
    texts.slice(64,256).forEach((text,i)=>{
      ctx.save();ctx.translate((i%4)*256+128,Math.floor(i/4)*64+32);
      ctx.font=i<30||(i>=52&&i!==53)?'italic 900 53px Arial':'bold 49px "Consolas", monospace';
      ctx.scale(230/Math.max(1,ctx.measureText(text).width),1);
      ctx.fillText(text,0,2);ctx.restore();
    });
    const pixels=ctx.getImageData(0,0,w,h).data;
    for(let i=0;i<alpha.length;i++)alpha[i]=pixels[4*i+3];
  }
  const t=new T.DataTexture(alpha,w,h,T.RedFormat);
  t.name='Riftline | serials and optic markings';
  t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
  t.anisotropy=4;t.needsUpdate=true;
  return t;
}
// A single repeatable data map. R = grain / knit; G = layered camouflage,
// B = scoring and nicks; A = type and insignia, used exclusively on decals.
function makeAtlas(){
  const size=1024;
  const data=new Uint8Array(size*size*4);
  let seed=147127;
  const random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const noise=new Float32Array(size*size);
  for(const [count,amp] of [[7,.49],[13,.27],[29,.16],[63,.11],[133,.09],[291,.07]]){
    const field=Float32Array.from({length:count*count},()=>random()-.5);
    const a=new Float32Array(size),b=new Uint16Array(size),c=new Uint16Array(size);
    for(let x=0;x<size;x++){
      const u=x*(count/size),i=Math.floor(u),k=u-i;
      a[x]=k*k*(3-2*k);b[x]=i;c[x]=(i+1)%count;
    }
    for(let y=0;y<size;y++){
      const p=b[y]*count,q=c[y]*count,l=a[y];
      for(let x=0;x<size;x++){
        const k=a[x];
        noise[y*size+x]+=amp*((1-l)*(field[p+b[x]]*(1-k)+field[p+c[x]]*k)+l*(field[q+b[x]]*(1-k)+field[q+c[x]]*k));
      }
    }
  }
  for(let y=0;y<size;y++){
    const grain=(random()-.5)*18;
    for(let x=0;x<size;x++){
      const p=y*size+x;
      data[4*p]=Math.round(128+grain+((x+y)%3===0?12:-6)+(random()-.5)*156);
      data[4*p+1]=Math.round(255*clamp(.5+noise[p]*1.55));
    }
  }
  if(typeof document!=='undefined'){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.lineCap='round';ctx.strokeStyle='#fff';ctx.fillStyle='#fff';
    for(let i=0;i<1800;i++){
      const x=random()*size,y=random()*size,t=random()*Math.PI*2;
      const len=1+random()**5*48;
      ctx.globalAlpha=.15+.82*random();
      ctx.lineWidth=.36+random()**3*1.84;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(t)*len,y+Math.sin(t)*len);ctx.stroke();
    }
    const s=ctx.getImageData(0,0,size,size).data;
    for(let p=0;p<size*size;p++)data[4*p+2]=s[4*p+3];
    ctx.clearRect(0,0,size,size);ctx.globalAlpha=1;
    ctx.textAlign='center';ctx.textBaseline='middle';
    texts.slice(0,64).forEach((text,i)=>{
      const x=(i%4)*256+128,y=Math.floor(i/4)*64+32;
      ctx.save();ctx.translate(x,y);
      if(text==='barcode'){
        let p=-115;
        while(p<115){ const w=random()*4+1;ctx.fillRect(p,-25,w,50);p+=w+random()*4+1;}
      }else if(text==='logo'){
        ctx.beginPath();
        ctx.moveTo(-43,25);ctx.lineTo(-22,-25);ctx.lineTo(-1,-25);ctx.lineTo(-22,25);ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-13,25);ctx.lineTo(8,-25);ctx.lineTo(49,-25);ctx.lineTo(42,-7);ctx.lineTo(22,-7);
        ctx.lineTo(38,25);ctx.lineTo(16,25);ctx.lineTo(9,7);ctx.lineTo(4,25);ctx.fill();
      }else{
        ctx.font=(i<6?'italic 900 54px Arial':'bold 50px "Consolas", monospace');
        const width=ctx.measureText(text).width;
        ctx.scale(231/width,1);ctx.fillText(text,0,2);
      }
      ctx.restore();
    });
    const labels=ctx.getImageData(0,0,size,size).data;
    for(let p=0;p<size*size;p++)data[4*p+3]=labels[4*p+3];
  }
  const texture=new T.DataTexture(data,size,size,T.RGBAFormat);
  texture.name='Riftline | armour and milling';
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.generateMipmaps=true;
  texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.anisotropy=4;texture.needsUpdate=true;
  return texture;
}
const presets=[
  [0xffffff,0xffffff], [0xb99969,0x574a31], [0xc6d5dc,0x315779], [0xe66129,0x572b25],
  [0x19827a,0xdec58c], [0x7948b3,0x7cccca], [0xcf9e46,0x4e3925], [0x252730,0xc1322b]
];
export function setFinish(mat,id=0){
  const i=presets[id]?+id:0;
  const u=mat.userData.gear;
  u.gearSkin.value=i;
  u.gearBase.value.set(presets[i][0]);
  u.gearTrim.value.set(presets[i][1]);
}
export function dress(mat,appearance,team=0){
  const u=mat.userData.gear;
  u.gearTeam.value=team===1?1:0;
  if(appearance==null){u.gearSuit.value=-1;return;}
  const choice=outfit(appearance);
  const [base,trim,plate,mark]=suitSwatches[choice.suit];
  u.gearSuit.value=choice.suit;
  u.suitFabric.value.set(base);u.suitWebbing.value.set(trim);
  u.suitPlate.value.set(plate);u.suitMark.value.set(mark);
}
const declarations=`
varying vec4 vGear;
varying vec2 vGearUV;
varying vec3 gearPosition;
varying vec3 gearWeight;
`;
const fragment=`
  vec4 cut=texture2D(gearAtlas,vGearUV);
  float mask=vGear.z;
  if(abs(mask-10.)<.4){cut.a=texture2D(gearBrand,vec2(vGearUV.x,vGearUV.y/3.)).r;mask=3.;}
  if(abs(mask-11.)<.4)mask=8.;
  if(mask>11.5)mask=abs(mask-14.)<.4||(mask>18.5&&mask<20.5)?5.:7.;
  float grain=texture2D(gearAtlas,vGearUV*.315).r-.5;
  float score=(cut.r-.5)+grain*.58;
  float rgh=vGear.x+score*.24;
  float met=vGear.y;
  vec3 albedo=diffuseColor.rgb;
  if(gearSuit>=0.){
    float value=clamp(.66+dot(albedo,vec3(.73)),.55,1.35);
    if(abs(mask-1.)<.4)albedo=suitFabric*value;
    if(abs(vGear.z-13.)<.4)albedo=suitWebbing*value;
    if(abs(vGear.z-14.)<.4)albedo=suitPlate*value;
    if(abs(vGear.z-15.)<.4)albedo=suitMark*value;
  }
  if(gearTeam>.5){
    if(abs(vGear.z-17.)<.4)albedo=vec3(.018,.18,.86);
    if(abs(vGear.z-18.)<.4)albedo=vec3(.016,.72,1.);
  }
  if(vGear.z>18.5){
    // Marbling and hairline fissures follow the moving bone in rest space.
    vec3 uvw=gearPosition*3.14;
    float raw=texture2D(gearAtlas,uvw.zy).g*gearWeight.x+
      texture2D(gearAtlas,uvw.xz).g*gearWeight.y+texture2D(gearAtlas,uvw.xy).g*gearWeight.z;
    float vein=smoothstep(.435,.462,raw)*(1.-smoothstep(.462,.491,raw));
    float dots=smoothstep(.58,.74,cut.g+.08*grain);
    float scab=smoothstep(.635,.713,raw+grain*.1);
    if(vGear.z>20.5){
      vec3 dirty=albedo*vec3(.27,.24,.22);
      float dust=smoothstep(.5,.87,raw+.68*dots+.14*grain);
      albedo=mix(albedo,dirty,.66*dust);
      albedo*=.54+.79*raw;
      albedo=mix(albedo,vec3(.065,.046,.022),.21*scab);
    }else{
      albedo*=clamp(.68+.52*raw+.17*grain-.39*vein-.17*dots,.19,1.28);
      albedo=mix(albedo,albedo*vec3(.83,.64,.56),scab);
      albedo=mix(albedo,albedo*vec3(.55,.74,.67),dots*.51);
      if(vGear.z>19.5){
        albedo+=vec3(.052,.029,.006)*vein;
        rgh=.47+grain*.18;
      }
    }
  }
  if(abs(mask-3.)<.4){
    if(cut.a<.245) discard;
    albedo*=smoothstep(.18,.75,cut.a);
  }else{
    if(abs(mask-1.)<.4){
      vec3 loc=gearPosition*2.95;
      if(abs(gearSuit-6.)<.4)loc=floor(loc*21.)*(1./21.);
      if(abs(gearSuit-4.)<.4)loc.y*=2.65;
      if(abs(gearSuit-7.)<.4)loc.zx+=loc.yy*.59;
      float dyed=texture2D(gearAtlas,loc.zy).g*gearWeight.x+
        texture2D(gearAtlas,loc.xz).g*gearWeight.y+texture2D(gearAtlas,loc.xy).g*gearWeight.z;
      float camo=.44+.38*smoothstep(.336,.372,dyed)+.42*smoothstep(.52,.542,dyed)+.33*smoothstep(.698,.73,dyed);
      if(abs(gearSuit-2.)<.4||abs(gearSuit-5.)<.4)camo=mix(1.,camo,.26);
      if(abs(gearSuit-3.)<.4)camo=.29+.71*smoothstep(.23,.266,dyed)+.22*smoothstep(.624,.67,dyed);
      if(abs(gearSuit-1.)<.4&&dyed<.353)albedo*=vec3(1.32,.91,.74);
      albedo*=camo;
      albedo=mix(albedo,albedo*(gearSuit>1.5?vec3(.96,1.,1.052):vec3(1.1,.99,.87)),step(.52,dyed));
    }
    if(met<.1){
      vec2 weave=vGearUV*131.;
      float detail=1.-smoothstep(.29,.74,length(fwidth(weave)));
      albedo*=(.98+.18*detail*cos(weave.x*6.283)*cos(weave.y*6.283)+.48*grain);
    }
    if(gearSkin>.5&&(abs(mask-2.)<.4||abs(mask-6.)<.4)){
      float pattern=smoothstep(.44,.461,cut.g)*.18+smoothstep(.675,.69,cut.g)*.22;
      if(gearSkin>2.5)pattern=.21*smoothstep(.79,.80,fract(vGearUV.x*.92+vGearUV.y*.63+cut.g*.03));
      if(gearSkin>5.5&&gearSkin<6.5){pattern=0.;met=.86;rgh=.28+score*.12;}
      albedo=mix(gearBase,gearTrim,mask>5.?1.:pattern)*(.78+dot(albedo,vec3(.72)));
    }
    float scratches=clamp(cut.b*.86+smoothstep(.28,.37,vGear.w)*step(.54,cut.g)*.23,0.,.68);
    if(met>.3&&mask<7.5){
      albedo=mix(albedo,vec3(.34,.33,.31),scratches);
      rgh=mix(rgh,.36,scratches);
    }
    if(mask>7.5){
      albedo*=.95+.1*cut.g;
    }else{
      albedo*=1.+score*.61+(cut.g-.5)*.18;
    }
  }
  #ifdef RIFT_VIEW_KIT
  ${viewGlove}
  #else
  if(abs(vGear.z-16.)<.18){
    // Tailoring in anatomical rest coordinates so lettering and piping do
    // not slide when the hand rolls off a magazine into a new grasp.
    vec2 mill=vGearUV*250.;
    float x=mill.x,z=mill.y;
    float dorsal=smoothstep(.32,.72,vGear.w);
    float joinX=x+.095*(z-38.);
    float wristband=(1.-smoothstep(8.,9.,abs(z-29.-.074*x)));
    float C=1.-smoothstep(28.,32.,abs(joinX));
    vec2 face=vec2(joinX,z-57.);
    float panelSdf=max(abs(face.x)*.72+abs(face.y)*.69-26.,max(abs(face.x)-29.,abs(face.y)-16.));
    float patchMask=1.-smoothstep(.6,1.1,panelSdf);
    float needle=1.-smoothstep(.24,.6,abs(panelSdf+1.72));
    float thread=step(.26,fract((face.x+face.y*1.15)*.258));
    float slit=abs(x-.51*(z-57.)+2.);
    float logo=(1.-smoothstep(6.,6.55,abs(z-57.)))*(1.-smoothstep(11.,11.5,slit))*step(.41,fract((x-.51*(z-57.)+5.)/7.7));
    vec3 canvas=mix(vec3(.104,.078,.049),suitWebbing,.36);
    vec3 leather=vec3(.029,.027,.023);
    vec3 palm=vec3(.038,.033,.024);
    vec2 vent=fract(mill/3.24)-.5;
    float holes=(1.-smoothstep(.08,.17,length(vent)))*(1.-smoothstep(.12,.46,length(fwidth(mill/3.24))));
    vec3 backing=mix(canvas,leather,.91*patchMask);
    backing+=vec3(.082,.067,.043)*needle*thread;
    backing=mix(backing,vec3(.26,.23,.172),logo);
    float saddle=smoothstep(20.,26.,abs(joinX))*smoothstep(14.,52.,z)*(1.-smoothstep(72.,93.,z));
    backing=mix(backing,leather,saddle*.87);
    float rubberRib=smoothstep(106.,111.,z)*(1.-smoothstep(139.,146.,z));
    float bands=step(.55,fract((z+.12*x)*.23));
    backing=mix(backing,vec3(.025,.024,.019),rubberRib*(.34+.43*bands));
    vec3 faceMat=mix(palm*(1.-.62*holes),backing,dorsal);
    vec3 cuff=mix(vec3(.015,.018,.017),canvas,step(.23,fract(x*.211))*.63);
    faceMat=mix(faceMat,cuff,wristband*C);
    faceMat*=mix(.41,1.,smoothstep(-6.,12.,z));
    faceMat*=mix(1.,.51,smoothstep(151.,159.,z-.27*abs(x)));
    vec2 twill=(mill*vec2(1.6,.85));
    float fine=1.-smoothstep(.21,.96,length(fwidth(twill)));
    float knit=cos((twill.x+twill.y)*6.283)*cos((twill.y-twill.x)*6.283);
    albedo=faceMat*(.99+.18*fine*knit+.41*grain+.17*(cut.g-.5)+.26*score);
    rgh=.78+.16*grain-.095*patchMask;
  }
  #endif
  if(abs(mask-4.)<.4)totalEmissiveRadiance+=albedo*2.1;
  if(mask>7.5)totalEmissiveRadiance+=albedo*.12;
  totalEmissiveRadiance+=gearHit*vec3(.42,.085,.036);
  ${materialSample}
  ${viewSkin}
  diffuseColor.rgb=albedo;
  float roughnessFactor=clamp(rgh,.09,1.);
  float metalnessFactor=met;
`;
export function finish(skin=0,actor=false){
  atlas??=makeAtlas();
  brandMap??=makeBrandMap();
  const mat=new T.MeshStandardMaterial({vertexColors:true});
  const uniforms={
    gearAtlas:{value:atlas},gearBrand:{value:brandMap},gearHit:{value:0},gearSkin:{value:0},
    gearBase:{value:new T.Color()},gearTrim:{value:new T.Color()},
    gearSuit:{value:-1},gearTeam:{value:0},suitFabric:{value:new T.Color()},suitWebbing:{value:new T.Color()},
    suitPlate:{value:new T.Color()},suitMark:{value:new T.Color()},
  };
  mat.name='Riftline | field finish';
  mat.userData.gear=uniforms;
  attachDetail(mat,uniforms,actor);
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='attribute vec4 gear;\n'+declarations+shader.vertexShader.replace(
      '#include <uv_vertex>', '#include <uv_vertex>\nvGear=gear;vGearUV=uv;gearPosition=position;gearWeight=abs(normal*normal*normal);gearWeight/=max(.001,dot(gearWeight,vec3(1.)));');
    shader.fragmentShader=declarations+viewDeclarations+
      'uniform sampler2D gearAtlas,gearBrand;\nuniform float gearSkin,gearHit,gearTeam,gearSuit;\nuniform vec3 gearBase,gearTrim,suitFabric,suitWebbing,suitPlate,suitMark;\n'+materialLibrary+
      shader.fragmentShader.replace('#include <roughnessmap_fragment>',fragment).replace('#include <metalnessmap_fragment>','')
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+materialNormal)
      .replace('#include <opaque_fragment>',`
        ${materialShading}
        #if OP_SURFACE == 0
        if(mask>7.5&&mask<8.5){
          vec3 reflectView=reflect(-normalize(vViewPosition),normal);
          float rim=.09*pow(1.-abs(dot(normalize(vViewPosition),normal)),2.);
          outgoingLight+=vec3(.68,.86,1.)*(rim+.084*smoothstep(-.12,.07,reflectView.y));
        }
        #endif
        if(abs(vGear.z-11.)<.4){
          vec2 circle=vGearUV*2.-1.;
          float d=length(circle);
          vec3 beam=reflect(-normalize(vViewPosition),normal);
          vec2 pupil=circle+beam.xy*.225;
          float aperture=1.-smoothstep(.613,.805,length(pupil));
          float interior=.32+.44*smoothstep(-.31,.12,beam.y);
          float band=smoothstep(.61,.84,d)*(1.-smoothstep(.84,.93,d));
          float internal=exp(-47.*abs(length(circle-vec2(.27,-.16))-.84))*band;
          float glint=exp(-34.*abs(length(circle-vec2(-.26,.32))-1.11))*smoothstep(.48,.92,d);
          float haze=smoothstep(-.065,.066,beam.y*.47+circle.y*.63+circle.x*.126);
          vec3 iridescence=mix(vec3(.16,.044,.074),vec3(.029,.145,.193),haze);
          outgoingLight*=mix(.18,interior,aperture)+.32*band;
          outgoingLight+=iridescence*(.18*band+.21*glint+.11*haze)+vec3(.072,.125,.177)*internal;
          outgoingLight*=1.-smoothstep(.955,1.,d)*.92;
        }
        outgoingLight*=diffuseColor.a;
        diffuseColor.a=1.;
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey=()=> 'rift-gear-3-'+mat.defines.OP_SURFACE+(mat.defines.RIFT_VIEW_KIT?'-view':'');
  setFinish(mat,skin);
  return mat;
}
