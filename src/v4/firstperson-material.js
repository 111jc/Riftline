import {clothPrint} from './outfits/shared-print.js';

// These snippets are enabled only for the local operator. Other arms,
// creatures, gun finishes, sights and the weapon preview keep their shader.
export const viewDeclarations=`
#ifdef RIFT_VIEW_KIT
${clothPrint.replace('varying vec3 vCut;','')}
uniform vec4 viewKit;
uniform vec3 viewSkin,viewGlove,viewPalm,viewPad,viewTip,viewPanel;
uniform vec3 viewClock,viewDialInk;
float sweepHand(vec2 p,float turns,float end,float radius,float aa){
  vec2 dir=vec2(sin(turns*6.2831853),cos(turns*6.2831853));
  float d=length(p-dir*clamp(dot(p,dir),-.19,end));
  return 1.-smoothstep(max(0.,radius-.47*aa),radius+.51*aa,d);
}
#endif
`;
export const viewGlove=`
  if(abs(vGear.z-16.)<.18){
    vec2 mm=vGearUV*250.;
    float x=mm.x+.08*(mm.y-38.),z=mm.y;
    float digitLength=diffuseColor.r;
    float thumb=diffuseColor.b;
    float back=smoothstep(.28,.75,vGear.w);
    float band=1.-smoothstep(7.,8.7,abs(z-28.-x*.074));
    float plain=step(1.5,viewKit.z)*(1.-step(3.5,viewKit.z));
    float leather=step(.5,viewKit.z)*(1.-step(1.5,viewKit.z));
    float winter=step(3.5,viewKit.z);
    float gloveDetail=1.-smoothstep(.38,.97,length(fwidth(mm)));
    float twill=cos((mm.x+mm.y)*6.283)*cos((mm.x-mm.y)*6.283);
    float panelDist=max(abs(x)*.84+abs(z-58.)*.68-27.,max(abs(x)-26.,abs(z-58.)-15.));
    float thread=step(.23,fract((x+z*1.18)*.243));
    float seam=(1.-smoothstep(.23,.89,abs(panelDist+1.8)))*(.34+.66*thread);
    float vent=length(fract(mm/5.19)-.5);
    float pore=(1.-smoothstep(.081,.151,vent))*(1.-smoothstep(.19,1.,length(fwidth(mm/5.19))));
    float softPads=smoothstep(42.,51.,z)*(1.-smoothstep(94.,97.,z));
    float welt=1.-smoothstep(.87,1.72,abs(mod(z-x*.09,13.3)-5.75));
    vec3 top=viewGlove*(1.13-.23*(1.-smoothstep(-.7,.2,panelDist))*(1.-plain));
    top+=viewPad*.28*seam*(1.-plain);
    top*=1.-.49*pore*leather*softPads;
    top*=1.-.3*winter*welt*softPads;
    float sidePad=smoothstep(18.,28.,abs(x))*(1.-smoothstep(62.,89.,z));
    top=mix(top,viewPalm,.53*sidePad);
    vec3 skinMat=mix(viewPalm*(1.-.38*pore),top,back);
    skinMat*=1.-.3*band*(1.-plain);
    float rib=smoothstep(.11,.21,digitLength)*(1.-smoothstep(.64,.76,digitLength));
    skinMat*=1.-.19*step(.59,fract((z+.13*x)*.24))*rib*(1.-plain);
    float tip=0.;
    if(viewKit.y>.5&&viewKit.y<1.5){
      // Rolled leather seams lie just below the first finger joints.
      float cutAt=.395+.052*thumb;
      tip=smoothstep(cutAt,cutAt+.013,digitLength);
      skinMat*=1.-.56*smoothstep(cutAt-.091,cutAt-.076,digitLength)*(1.-tip);
      skinMat+=viewPad*.47*(1.-smoothstep(.004,.016,abs(digitLength-cutAt+.041)))*thread;
      float nail=smoothstep(.737,.77,digitLength)*(1.-smoothstep(.94,.983,digitLength));
      nail*=1.-smoothstep(4.2,5.8,abs(diffuseColor.g));
      vec3 bare=viewSkin*(.96+.11*back+.063*grain);
      bare=mix(bare,viewSkin*vec3(1.2,1.18,1.24)+.012,nail*back);
      float joint=abs(fract(digitLength*3.-.05)-.02);
      bare*=1.-.092*(1.-smoothstep(.005,.05,joint));
      skinMat=mix(skinMat,bare,tip);
    }else if(viewKit.y>1.5){
      float edge=viewKit.y<2.5?.69:viewKit.y<3.5?.736:viewKit.y<4.5?.24:.805;
      float zone=smoothstep(edge-.01,edge+.012,digitLength);
      if(viewKit.y>3.5)zone*=back;
      skinMat=mix(skinMat,viewTip,zone);
      skinMat*=1.-.26*(1.-smoothstep(.009,.025,abs(digitLength-edge+.036)));
    }
    albedo=skinMat*(1.+(.135*gloveDetail*twill+.32*grain+.14*score)*(1.-tip)*(.98-.65*plain));
    albedo*=mix(.64,1.,smoothstep(-11.,6.,z));
    met=.015;
    rgh=mix(.79-.21*plain-.13*leather+.12*grain,.61,tip);
  }
  if(abs(mask-5.)<.1&&vGear.w<-.05){
    albedo=(vGear.w<-.15?viewPad:viewGlove*.57)*(.98+score*.34);
    met=.055;rgh=.63+.14*grain;
  }
  if(abs(vGear.z-12.)<.1){
    // All pattern coordinates are evaluated in undeformed cloth space.
    vec2 p=vec2(gearPosition.x+.69*gearPosition.z,gearPosition.y);
    if(viewKit.x>.5&&viewKit.x<6.5){
      vec3 cutPoint=gearPosition*vec3(-1000.,1000.,-1000.);
      if(viewKit.w<.5){
        // Reconstruct the arm axis in the shared V4 bind pose (mm).
        float t=547.-1000.*gearPosition.y;
        float s=1000.*gearPosition.z;
        cutPoint=vec3(193.+.61566*t+.78801*s,1461.-.78801*t+.61566*s,gearPosition.x*1000.);
      }
      albedo*=threads(cutPoint);
    }else if(viewKit.x>7.5&&viewKit.x<8.5){
      float worn=texture2D(gearAtlas,p*vec2(.72,3.25)).g;
      albedo=mix(albedo,albedo*1.25+vec3(.027,.022,.015),smoothstep(.41,.83,worn+grain*.17));
    }else if(viewKit.x>8.5&&viewKit.x<9.5){
      // Brown canvas across the back of the forearm, ochre panels at the
      // sides. Both are on the same continuous fabric surface.
      float side=abs(gearPosition.x)/max(.001,length(gearPosition.xz));
      albedo=mix(albedo,viewPanel*(1.+.64*score),smoothstep(.57,.59,side));
    }else if(viewKit.x>9.5){
      float d=gearPosition.y+.43*gearPosition.x;
      float patchSide=smoothstep(.132,.134,d)*(1.-smoothstep(.307,.311,d));
      albedo*=mix(1.,.53,patchSide);
      albedo*=1.-.36*(1.-smoothstep(.0006,.0014,abs(d-.142)));
      albedo*=1.+.36*(1.-smoothstep(.0003,.0008,abs(d-.145)))*step(.26,fract(gearPosition.x*183.));
    }
  }
`;

// The bare forearm and exposed fingertips should not pick up the fabric
// weave, ground dust or metal scuff response of the shared gear material.
export const viewSkin=`
#ifdef RIFT_VIEW_KIT
  if(abs(vGear.z-17.)<.1){
    // Cylindrical coordinates keep the skin detail fixed on wrist turns.
    vec2 mm=vec2(39.*atan(gearPosition.x,gearPosition.z),1000.*gearPosition.y);
    float grainPx=length(fwidth(mm));
    float closeUp=1.-smoothstep(.42,1.9,grainPx);
    float tone=dyeNoise(mm*vec2(.054,.033)+.129)-.5;
    float fine=dyeNoise(mm*.214)-.5;
    float pore=dyeNoise(mm*.683)-.5;
    float warmth=.63*tone+.33*fine+.19*pore;
    albedo=diffuseColor.rgb*vec3(1.02+.141*warmth,.974+.221*warmth,.938+.22*warmth);
    float curve=8.3*sin(mm.y*.027)+6.1*(dyeNoise(mm.yy*.015)-.5);
    float line=abs(mm.x-curve+7.-.054*(mm.y-93.));
    float branch=abs(mm.x-curve+.28*(mm.y-124.));
    float path=min(line,branch+max(0.,.09*(mm.y-153.)));
    float vein=(1.-smoothstep(.28,2.8+.63*grainPx,path))*smoothstep(59.,94.,mm.y)*
      (1.-smoothstep(146.,233.,mm.y));
    albedo*=mix(vec3(1.),vec3(.862,.966,.982),vein);
    vec2 grid=mm*vec2(.287,.31);
    vec2 cell=floor(grid);
    float seed=dyeHash(cell);
    vec2 local=fract(grid)-.21-.58*vec2(dyeHash(cell+5.51),dyeHash(cell-1.73));
    float spot=(1.-smoothstep(.049,.155+grainPx*.073,length(local)))*smoothstep(.86,.953,seed);
    albedo*=1.-spot*(.23+.14*seed)*(.48+.52*closeUp);
    if(abs(viewKit.z-1.)<.15){
      // Faint, irregular hair on the rolled-sleeve scout. The screen-space
      // attenuation avoids stippled lines at the edge of a foreshortened arm.
      float hairX=local.x+.21*local.y+local.y*local.y*(seed-.5);
      float hair=(1.-smoothstep(.008,.069+grainPx*.037,abs(hairX)))*
        (1.-smoothstep(.16,.43,abs(local.y)))*step(.57,seed);
      albedo*=1.-.27*hair*closeUp;
    }
    albedo*=1.+.093*grain+.047*score+.12*pore*closeUp;
    met=0.;rgh=.627+.063*grain+.063*fine;
    #if OP_SURFACE>0
      normalSlope=normalSlope*.217+vec3(pore,grain,fine)*.047*closeUp;
    #endif
  }
  if(abs(vGear.z-18.)<.1){
    vec2 p=vGearUV*2.-1.;
    float aa=clamp(length(fwidth(p)),.003,.35);
    float t=viewClock.x+36540.; // 10:09 when the mission clock starts
    float h=sweepHand(p,t/43200.,.55,.059,aa);
    float m=sweepHand(p,t/3600.,.83,.041,aa);
    float s=sweepHand(p,t/60.,.91,.021,aa);
    albedo=mix(diffuseColor.rgb*(.97+.06*grain),viewDialInk,max(h,m));
    albedo=mix(albedo,vec3(.811,.144,.034),s);
    met=.21;rgh=.32;
    #if OP_SURFACE>0
      normalSlope*=.047;
    #endif
  }
  if(abs(vGear.z-16.)<.18){
    #if OP_SURFACE>0
      normalSlope*=mix(1.,.17,step(.5,viewKit.y)*(1.-step(1.5,viewKit.y))*step(.44,diffuseColor.r));
      normalSlope*=mix(1.,.32,step(1.5,viewKit.z)*(1.-step(2.5,viewKit.z)));
    #endif
  }
#endif
`;
