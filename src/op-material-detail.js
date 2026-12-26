import * as T from 'three';
import scans from './op-scans.js';
import {operatorQuality,gearQuality,linkQuality} from './op-quality.js';

// Packed as tangent normal XY, cavity-modulated reflectance and roughness.
// Leave the large data map undecoded in performance/balanced mode.
let detail;
const ready={value:0};
function scannedTexture(){
  if(detail)return detail;
  if(typeof document==='undefined')return null;
  detail=new T.TextureLoader().load(scans,()=>{ready.value=1});
  detail.name='Poly Haven | armour material channels';
  detail.flipY=false;
  detail.anisotropy=4;
  detail.colorSpace=T.NoColorSpace;
  return detail;
}
export function attachDetail(mat,uniforms,actor){
  uniforms.gearLevel=gearQuality;
  uniforms.gearScansReady=ready;
  uniforms.gearScans={value:null};
  uniforms.gearActor={value:actor?1:0};
  uniforms.gearWrist={value:new T.Vector3()};
  const change=q=>{
    if(q>=2)uniforms.gearScans.value=scannedTexture();
    const variant=q<2?0:q<4?1:2;
    if(mat.defines.OP_SURFACE===variant)return;
    mat.defines.OP_SURFACE=variant;
    mat.needsUpdate=true;
  };
  change(operatorQuality);
  linkQuality(mat,change);
}

// Coordinates are evaluated before skinning. The direction of the surface
// gradient is reconstructed after skinning so highlights travel over the cloth
// while the weave stays fixed to the moving sleeve.
export const materialLibrary=`
#if OP_SURFACE > 0
uniform sampler2D gearScans;
uniform float gearScansReady, gearLevel, gearActor;
uniform vec3 gearWrist;
vec4 sampleTile(vec2 p,vec2 cell){
  vec2 dx=dFdx(p),dy=dFdy(p);
  vec2 uv=cell*.5+.003125+.49375*fract(p);
  vec4 data=textureGrad(gearScans,uv,dx*.49375,dy*.49375);
  float fine=1.-smoothstep(.045,.125,max(length(dx),length(dy)));
  return mix(vec4(.502,.502,.502,.588),data,gearScansReady*fine);
}
vec3 perturbGear(vec3 base,vec3 slope,vec3 viewPoint){
  vec3 dx=dFdx(viewPoint),dy=dFdy(viewPoint);
  vec3 x=cross(dy,base),y=cross(base,dx);
  float det=dot(dx,x);
  vec2 d=vec2(dot(slope,dFdx(gearPosition)),dot(slope,dFdy(gearPosition)));
  vec3 gradient=(x*d.x+y*d.y)*(sign(det)/max(abs(det),1.e-13));
  return normalize(base+gradient);
}
float hitLine(vec2 p,vec2 a,vec2 b,float width){
  vec2 pa=p-a,ba=b-a;
  float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);
  float d=length(pa-ba*h);
  return 1.-smoothstep(width*.6,width+max(.002,fwidth(d)*.59),d);
}
// Simple seven-segment readout for the physical watch. All four digits use the
// mission clock rather than a pre-painted display.
float digit(vec2 p,int d){
  if(abs(p.x)>.48||abs(p.y)>.81)return 0.;
  int code=d==0?63:d==1?6:d==2?91:d==3?79:d==4?102:d==5?109:d==6?125:d==7?7:d==8?127:111;
  float w=.082,h=.59,l=.31,r=0.;
  if((code&1)!=0)r=max(r,hitLine(p,vec2(-l+.06,h),vec2(l-.06,h),w));
  if((code&2)!=0)r=max(r,hitLine(p,vec2(l,h-.07),vec2(l,.065),w));
  if((code&4)!=0)r=max(r,hitLine(p,vec2(l,-.065),vec2(l,-h+.07),w));
  if((code&8)!=0)r=max(r,hitLine(p,vec2(-l+.06,-h),vec2(l-.06,-h),w));
  if((code&16)!=0)r=max(r,hitLine(p,vec2(-l,-.065),vec2(-l,-h+.07),w));
  if((code&32)!=0)r=max(r,hitLine(p,vec2(-l,h-.07),vec2(-l,.065),w));
  if((code&64)!=0)r=max(r,hitLine(p,vec2(-l+.06,0.),vec2(l-.06,0.),w));
  return r;
}
vec3 screenGear(vec2 uv){
  float t=gearWrist.x;
  int s=int(mod(t,60.)),m=int(mod(t/60.,100.));
  vec2 p=(uv-vec2(.5,.544))*vec2(5.22,4.16);
  float big=max(max(digit(p+vec2(1.76,0.),m/10),digit(p+vec2(.71,0.),m%10)),
    max(digit(p-vec2(.71,0.),s/10),digit(p-vec2(1.76,0.),s%10)));
  big+=step(length(vec2(p.x,abs(p.y)-.19)),.081)*(.72+.28*sin(t*6.283));
  float dir=mod(360.+degrees(-gearWrist.y),360.);
  vec2 line=(uv-vec2(.485,.178))*vec2(11.,8.75);
  float bearing=max(digit(line+vec2(1.,0.),int(dir/100.)),
    max(digit(line,int(mod(dir/10.,10.))),digit(line-vec2(1.,0.),int(mod(dir,10.)))));
  float e=step(abs(line.y),.026)*step(2.1,abs(line.x))*step(abs(line.x),4.6);
  float degree=1.-smoothstep(.028,.06,abs(length(line-vec2(1.74,.41))-.15));
  float ticks=step(abs(fract(uv.x*20.+dir/16.)-.5),.11)*step(.79,uv.y)*step(uv.y,.89);
  float point=step(abs(uv.x-.5)*1.72,.938-uv.y)*step(.83,uv.y);
  vec3 light=vec3(.018,.042,.052);
  light+=vec3(.72,1.04,.82)*big+vec3(.23,.69,.77)*(bearing+ticks+e+degree);
  light+=vec3(1.,.28,.058)*point;
  return light;
}
// Thin-film colour variation and muted angular markings on the special finishes.
vec3 coating(vec3 pigment,float id,vec3 p,vec4 noise){
  vec2 plane=vec2(p.z+p.x*.56,p.y+p.x*.43);
  float grain=noise.g-.5;
  float diagonal=plane.x*13.49+plane.y*8.9;
  float split=fract(diagonal);
  if(id<1.5){
    pigment=mix(pigment,gearTrim,smoothstep(.104,.13,grain)*.47);
    pigment*=.78+.22*smoothstep(-.13,-.12,grain);
  }else if(id<2.5){
    vec2 u=plane*14.;
    vec2 k=floor(u);
    float tile=fract(dot(k,vec2(.327,.718)));
    float shard=step(fract(u.x)+grain*.15,fract(u.y))*.25;
    pigment=mix(pigment,gearTrim,.31*tile+shard);
  }else if(id<3.5){
    float strip=1.-smoothstep(.08,.085,abs(split-.43));
    pigment=mix(pigment,vec3(.041,.038,.03),strip*.76);
    pigment=mix(pigment,vec3(.88,.54,.21),step(.97,split)*.83);
  }else if(id<4.5){
    float lines=abs(fract(plane.y*77.+sin(plane.x*68.)*.79)-.5);
    pigment=mix(pigment,gearTrim,.36*(1.-smoothstep(.01,.055,lines)));
  }else if(id<5.5){
    float spect=sin(plane.x*59.+sin(plane.y*21.)*3.+grain*.6);
    pigment=mix(pigment,gearTrim,.44*smoothstep(.41,.96,spect));
  }else if(id<6.5){
    vec2 lattice=fract(vec2(diagonal,plane.x*13.49-plane.y*8.9)*4.)-.5;
    float etch=step(min(abs(lattice.x),abs(lattice.y)),.042);
    pigment*=1.-etch*.13;
  }else{
    vec2 weave=fract(vec2(plane.x+plane.y,plane.x-plane.y)*92.);
    float braid=abs(step(.5,weave.x)-step(.5,weave.y));
    pigment*=.74+braid*.41;
    pigment=mix(pigment,gearTrim,smoothstep(.89,.92,split)*.74);
  }
  return pigment;
}
#endif
`;

export const materialSample=`
#if OP_SURFACE > 0
  bool textile=abs(mask-7.)<.35||abs(mask-1.)<.35;
  bool pebbled=abs(mask-5.)<.35;
  bool polymer=met<.42&&!textile&&!pebbled;
  bool painted=abs(mask-2.)<.35||abs(mask-6.)<.35;
  bool glossy=mask>7.5;
  float cavity=1.;
  float exposed=0.;
  vec3 normalSlope=vec3(0.);
  if(mask<7.5&&abs(mask-3.)>.35&&abs(mask-4.)>.35){
    vec2 cell=pebbled?vec2(1.,0.):textile?vec2(0.):polymer?vec2(1.):vec2(0.,1.);
    float size=pebbled?.16:textile?.169:polymer?.087:.322;
    vec3 coord=gearPosition/size;
    vec4 detail;
    if(gearLevel<2.5){
      detail=sampleTile(vec2(coord.z+.61*coord.x,coord.y-.66*coord.x),cell);
      normalSlope=vec3(dot(detail.rg-.502,vec2(.61,-.66)),detail.g-.502,detail.r-.502);
    }else{
      vec4 a=sampleTile(coord.zy,cell),b=sampleTile(coord.xz,cell),c=sampleTile(coord.xy,cell);
      vec3 w=gearWeight*gearWeight;
      w/=max(.0001,dot(w,vec3(1.)));
      detail=a*w.x+b*w.y+c*w.z;
      normalSlope=vec3(0.,a.g-.502,a.r-.502)*w.x+vec3(b.r-.502,0.,b.g-.502)*w.y+vec3(c.r-.502,c.g-.502,0.)*w.z;
    }
    normalSlope*=pebbled?.97:textile?1.08:polymer?.52:.347;
    float grainTone=(detail.b-.5);
    rgh+=(detail.a-.588)*(textile?.76:.91);
    albedo*=clamp(1.+grainTone*(textile?1.77:pebbled?1.36:1.04),.41,1.51);
    cavity=mix(1.,.78+.22*smoothstep(.14,.46,detail.b),.75);
    if(textile){
      // Weave reinforcement every few millimetres. Fade below a pixel.
      vec2 grid=vGearUV*52.;
      vec2 dist=abs(fract(grid)-.5);
      float gridDetail=1.-smoothstep(.21,.53,length(fwidth(grid)));
      float yarn=1.-smoothstep(.022,.078,min(dist.x,dist.y));
      albedo*=1.+gridDetail*(yarn-.4)*.21;
      rgh+=.062*yarn*gridDetail;
    }
    if(!textile&&!pebbled){
      // Worn paint reveals a colder, more reflective substrate at bevels.
      float edge=smoothstep(.055,.32,vGear.w);
      float dirty=.53*cut.g+.3*grain+.29*detail.b;
      float chipped=smoothstep(.38,.57,dirty)*edge;
      exposed=clamp(.62*chipped+.82*cut.b,0.,.83);
      if(gearSkin>.5&&painted&&mask<5.)albedo=coating(albedo,gearSkin,gearPosition,cut);
      vec3 wear=met>.32?vec3(.29,.295,.275):vec3(.091,.096,.095);
      albedo=mix(albedo,wear,exposed);
      met=mix(met,.79,exposed);
      rgh=mix(rgh,.245,exposed);
      float shadowDust=(1.-smoothstep(.22,.65,diffuseColor.a))*smoothstep(.26,.53,dirty);
      albedo+=vec3(.027,.021,.014)*shadowDust;
      rgh+=shadowDust*.21;
    }
    if(gearActor>.5){
      float dirt=(1.-smoothstep(.05,.48,gearPosition.y))*(.14+.38*cut.g+.18*grainTone);
      albedo=mix(albedo,vec3(.148,.11,.066),clamp(dirt,0.,.5));
      rgh+=dirt*.19;
    }
    #if OP_SURFACE > 1
      // Finer milling marks and stitches are independent from the larger print.
      vec4 fine=sampleTile(vGearUV*(textile?3.77:2.4),textile?vec2(1.):cell);
      normalSlope+=(textile?.39:.19)*vec3(.41*(fine.r+fine.g-1.),fine.g-.502,fine.r-.502);
      albedo*=.935+.13*fine.b;
      rgh+=(fine.a-.588)*.37;
      if(gearLevel>4.5){
        vec4 broad=sampleTile(vGearUV*.73,vec2(0.,1.));
        float smudge=(broad.b-.5)*.21+(broad.a-.588)*.11;
        albedo*=1.+smudge;
        rgh-=smudge*.78;
        normalSlope*=1.13;
      }
    #endif
  }
  if(mask>8.5){
    albedo=vec3(.003,.007,.008);
    totalEmissiveRadiance=screenGear(vGearUV)*.76;
    rgh=.235;met=.06;
  }else if(glossy){
    rgh=.125+abs(score)*.034;
    met=.62;
  }
  diffuseColor.a=clamp(diffuseColor.a*cavity,.28,1.);
#endif
`;
export const materialNormal=`
#if OP_SURFACE > 0
  normal=perturbGear(normal,normalSlope,-vViewPosition);
#endif
`;
export const materialShading=`
#if OP_SURFACE > 0
  vec3 viewDirGear=normalize(vViewPosition);
  float rimGear=pow(1.-clamp(dot(normal,viewDirGear),0.,1.),3.);
  if(textile||pebbled){
    // Soft forward scattering on the grazing edges of cloth and suede.
    outgoingLight+=(.052+albedo*.34)*rimGear*(textile?1.:.37);
  }
  if(glossy){
    vec3 rayGear=reflect(-viewDirGear,normal);
    float coatingShift=sin(rayGear.x*4.8+rayGear.y*1.21+2.2);
    vec3 blueFilm=mix(vec3(.033,.059,.095),vec3(.103,.036,.078),coatingShift*.5+.5);
    outgoingLight+=blueFilm*(.093+rimGear*.9);
    if(mask<8.5){
      outgoingLight+=vec3(.072,.094,.119)*smoothstep(-.2,.14,rayGear.y);
      outgoingLight+=vec3(.16,.125,.076)*smoothstep(.91,.99,rayGear.x);
    }
  }
  if(gearSkin>4.5&&gearSkin<5.5&&painted){
    outgoingLight+=mix(vec3(.013,.002,.06),vec3(.025,.19,.27),rimGear);
  }
#endif
`;
