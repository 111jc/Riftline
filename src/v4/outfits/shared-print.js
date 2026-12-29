// Bind-space fabric prints follow the same surface point through all poses.
export const clothPrint=`
varying vec3 vCut;
uniform float printKind;
float dyeHash(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float dyeNoise(vec2 p){
  vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(dyeHash(a),dyeHash(a+vec2(1,0)),f.x),
             mix(dyeHash(a+vec2(0,1)),dyeHash(a+1.),f.x),f.y);
}
float plaidStripe(float p,float width,float aa){
  return 1.-smoothstep(width-aa,width+aa,abs(fract(p)-.5));
}
vec3 threads(vec3 p){
  vec2 q=vec2(p.x+.51*p.z,p.y+.11*p.z);
  float pix=max(.08,length(fwidth(q)));
  vec3 result=vec3(1.);
  if(printKind<1.5){
    vec2 t=vec2(q.x*.0161,(q.y+p.z*.13)*.023);
    vec2 w=t*vec2(.83,.65);
    float sweep=1.33*(dyeNoise(w+17.13)-.49)+.29*(dyeNoise(w*3.15)-.5)
       +.113*(dyeNoise(w*9.39)-.5);
    float density=dyeNoise(w*vec2(1.15,.84)+49.71);
    float tear=.42*(dyeNoise(w*vec2(1.91,3.24))-.51);
    float x=abs(fract(t.y+sweep)-.5)+tear+.62*(density-.5);
    float aa=min(.45,.012+pix*.012);
    vec3 a=mix(vec3(.51,.515,.88),vec3(.19,.205,.53),smoothstep(.331-aa,.331+aa,x));
    a=mix(vec3(1.38,1.05,1.07),a,smoothstep(.115-aa,.115+aa,x));
    a=mix(a,vec3(1.02,1.02,.88),smoothstep(.62,.86,dyeNoise(t*1.8)));
    result=mix(a,vec3(.704,.68,.74),smoothstep(16.,32.,pix));
  }else if(printKind<2.5){
    vec2 t=q*.011;
    vec2 off=vec2(abs(p.x)-193.,p.y-1461.);
    float s=dot(off,vec2(.788,.61566)),u=dot(off,vec2(.61566,-.788));
    if(abs(p.x)>177.&&s>-90.)t=vec2(atan(p.z,s+.01)*.95493,u*.0125);
    t+=vec2(.061*sin(t.y*2.8),.054*sin(t.x*3.14159));
    float aa=min(.35,.011+pix*.007);
    float deep=plaidStripe(t.x,.225,aa)+plaidStripe(t.y,.21,aa);
    float thread=plaidStripe(t.x-.32,.018,aa)+plaidStripe(t.y-.32,.018,aa);
    float narrow=plaidStripe(t.x+.34,.044,aa)+plaidStripe(t.y+.34,.044,aa);
    vec3 ink=mix(vec3(1.23,1.,.97),vec3(.165,.551,.63),smoothstep(.06,1.72,deep));
    ink*=1.-.31*narrow;
    ink+=thread*vec3(.12,.17,.19);
    result=mix(ink,vec3(.63,.65,.67),smoothstep(13.,36.,pix));
  }else if(printKind<3.5){
    vec2 t=q*.022;
    t+=vec2(.38*dyeNoise(t*.76),.51*dyeNoise(t+21.775));
    vec2 a=floor(t);
    bool flipped=dyeHash(a+6.)<.5;
    float diag=step(1.,(flipped?fract(t.x):1.-fract(t.x))+fract(t.y));
    float f=dyeHash(a+diag*8.);
    vec3 ink=f<.105?vec3(.192,.282,.352):f<.286?vec3(.43,.50,.60):
             f<.526?vec3(.77,.81,.95):vec3(1.02,1.01,.98);
    result=mix(ink,vec3(.74,.78,.81),smoothstep(18.,42.,pix));
  }else if(printKind<4.5){
    vec2 t=vec2(q.x*.015,(q.y+q.x*.55)*.032);
    float s=dyeNoise(t)+.36*dyeNoise(t*3.6)+.14*dyeNoise(t*11.);
    float aa=.025+pix*.012;
    vec3 ink=mix(vec3(1.08,1.05,1.06),vec3(.72,.59,.54),smoothstep(.83-aa,.83+aa,s));
    result=mix(ink,vec3(.54,.37,.30),smoothstep(1.04-aa,1.04+aa,s));
  }else{
    vec2 off=vec2(abs(p.x)-193.,p.y-1461.);
    float s=dot(off,vec2(.788,.61566)),u=dot(off,vec2(.61566,-.788));
    float arm=smoothstep(162.,203.,abs(p.x));
    float aa=clamp(pix*.51,.45,7.);
    if(printKind<5.5){
      float join=mix(1361.-p.y,u-231.-(p.z+15.)*.18,arm);
      float red=(1.-smoothstep(-aa,aa,join))*
        (1.-arm*(1.-smoothstep(-42.-aa,-42.+aa,s)));
      result=mix(vec3(1.),vec3(.514,.096,.081),red);
      result*=.89+.11*smoothstep(.25,1.45+aa,abs(join)-1.7);
      // Diamond topstitching and the high cuff are anchored to the sleeve.
      float region=smoothstep(236.,247.,u)*(1.-smoothstep(352.,361.,u))*smoothstep(7.,19.,s);
      vec2 grid=abs(fract(vec2(u+p.z,u-p.z)/26.)-.5)*26.;
      float stitch=1.-smoothstep(.19,1.12+aa,min(grid.x,grid.y));
      result*=1.-region*stitch*.28*(1.-smoothstep(3.,9.,pix));
      float cuff=smoothstep(469.-aa,469.+aa,u)*arm;
      result=mix(result,vec3(.028,.032,.062)*(.81+.19*sin(u*.69)),cuff);
    }else{
      float panel=smoothstep(229.-aa,244.+aa,u)*(1.-smoothstep(344.-aa,357.+aa,u))*arm;
      float rib=.46+.092*cos(u*1.17)*(1.-smoothstep(2.,6.,pix));
      result=mix(vec3(1.),vec3(rib),panel);
      float line=abs(p.z-34.-7.*sin(u*.012));
      float edge=(1.-smoothstep(.83,2.62+aa,line))*smoothstep(18.,45.,s)*arm;
      result=mix(result,vec3(2.75,1.78,2.12),edge);
    }
  }
  return result;
}
`;
function dyeShader(s){
  s.uniforms.printKind={value:this.userData.printKind};
  s.vertexShader='varying vec3 vCut;\n'+s.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\nvCut=position*1000.;');
  s.fragmentShader=clothPrint+s.fragmentShader.replace(
    '#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb *= threads(vCut);');
}
export function applyPrint(k,name,material){
  const upper=name==='Yoke'||name==='Jacket'||name==='Sleeves';
  const lower=name==='Trousers'||name==='Pockets';
  const kind=k.id==='OP09'&&(upper||lower)?1:k.id==='OP11'&&upper?2:
    k.id==='OP06'&&lower?3:k.id==='OP03'&&lower?4:
    k.id==='OP02'&&upper&&name!=='Jacket'?5:k.id==='OP12'&&upper?6:0;
  if(!kind)return null;
  const mat=material.clone();
  mat.userData.printKind=kind;
  mat.onBeforeCompile=dyeShader;mat.customProgramCacheKey=()=>'V4Print_1';
  return mat;
}
