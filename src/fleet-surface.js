// Shared high-quality paint and glass treatment. The enamel's roughness,
// corrosion and peeled paint use a real CC0 surface scan already in the map.
// No extra render targets or fetches are needed. See FIELD-CREDITS.md.
import * as T from 'three';
import bank from './field-textures.js';
import {fidelity} from './fleet-quality.js';

let corrosion;
function wearScan(){
  if(!corrosion&&typeof document!=='undefined'){
    corrosion=new T.TextureLoader().load(bank.rusty_metal_sheet.diff);
    // Read the scan as data. The red-blue difference measures rust deposits.
    corrosion.wrapS=corrosion.wrapT=T.RepeatWrapping;
    corrosion.anisotropy=4;
  }
  return corrosion;
}
export function disposeSurface(){corrosion?.dispose();}
export const cabinState={value:new T.Vector4(-1,0,0,0)};
export const strutTravel={value:new T.Vector4(0,0,0,0)};

// Families are constant on a triangle and packed alongside the wear strength.
// 1 paint, 2 tires, 3 carrier windows, 4 drum, 5 flight case, 6 lamp, 7 alloy,
// 8 cloth, 9 cockpit, 10 four-wheeler and 11 its rider.
export function labelSurfaces(name,channels){
  const heli=name==='Scout airframe',car=name==='Composite armor';
  const quad=name==='Tubular chassis'||name==='Quad fittings';
  const tire=name==='All-terrain tire'||name==='Raised sidewall';
  const drum=name==='Fuel drum'||name==='Spun rings';
  const cases=['Hinged lid','Supply case','Lid fittings','Case fittings'].includes(name);
  const cloth=name==='Mounted operator'||name==='Operator equipment';
  for(let i=0;i<channels.length;i+=4){
    const rough=channels[i],metal=channels[i+1],light=channels[i+2];
    let id=1;
    if(light!==0)id=6;
    else if(tire&&metal<.28||car&&rough>=.805&&metal<.08)id=2;
    else if(rough<=.17&&(heli||car))id=heli?9:3;
    else if(drum)id=4;
    else if(cases&&rough>=.88&&metal<.072)id=8;
    else if(cases&&metal<.45)id=5;
    else if(cloth)id=11;
    else if(quad)id=10;
    else if(metal>=.45)id=7;
    else if(rough>.835)id=8;
    channels[i+3]+=id*4;
  }
}

const vertexDefs=`
  uniform vec4 cabinState;
  uniform vec4 strutTravel;
  varying vec3 fLocal;
  varying vec3 fObjectRay;
  varying float fFamily;
`;
const vertexBody=`
  fLocal=position;
  fObjectRay=(modelViewMatrix*vec4(position,1.)).xyz*mat3(modelViewMatrix);
  fFamily=floor(surface.w*.25);
  if(cabinState.x==1. && fFamily>=9.5 && fFamily<11.5){
    float arm=fFamily>10.5?smoothstep(.16,.294,abs(position.x))*smoothstep(.0,.29,-position.z):1.;
    float steering=arm*smoothstep(1.04,1.17,position.y)*(1.-smoothstep(1.21,1.36,position.y)*step(10.5,fFamily));
    float angle=cabinState.y*steering;
    vec2 wheel=transformed.xz-vec2(0.,-.328);
    transformed.xz=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*wheel+vec2(0.,-.328);
    if(fFamily<10.5 && abs(position.z)>.37 && position.y<.765){
      vec2 axle=position.z<0.?strutTravel.xy:strutTravel.zw;
      float shock=position.x<0.?axle.x:axle.y;
      float compression=smoothstep(.133,.41,abs(position.x))*(1.-smoothstep(.473,.746,position.y));
      transformed.y+=shock*compression;
    }
  }
`;
const fragmentDefs=`
  uniform sampler2D fleetMetal;
  uniform float fleetQuality;
  uniform vec4 cabinState;
  varying vec3 fLocal;
  varying vec3 fObjectRay;
  varying float fFamily;
  // Geometric parallax of seats behind laminated, heavily tinted glazing.
  float seatDistance(vec3 origin,vec3 dir,vec3 center,vec3 radii){
    vec3 p=(origin-center)/radii,d=dir/radii;
    float h=max(.0,-dot(d,p)/dot(d,d));
    return length(p+h*d);
  }
  vec3 cockpit(vec3 point,vec3 look,float air,float edge,float patina){
    vec3 color=mix(vec3(.012,.024,.027),vec3(.023,.038,.046),smoothstep(1.24,1.93,point.y));
    float occupied=1.-step(.1,abs(cabinState.x-2.*air));
    for(int i=0;i<2;i++){
      float side=i==0?-.40:.4;
      vec3 hub=vec3(side,1.462,-.104-.746*air);
      float head=seatDistance(point,look,hub+vec3(0,.186,.06),vec3(.126,.111,.106));
      float back=seatDistance(point,look,hub-vec3(0.,.142,.0),vec3(.24,.306,.148));
      float helmet=seatDistance(point,look,hub+vec3(0,.169,-.156),vec3(.141,.147,.154));
      float strap=seatDistance(point,look,hub+vec3(.092,-.051,-.068),vec3(.019,.235,.054));
      color=mix(color,vec3(.006,.009,.008),.78*(1.-smoothstep(.916,1.066,min(head,back))));
      color+=vec3(.009,.009,.006)*(1.-smoothstep(.91,1.038,strap));
      if(i==0)color=mix(color,vec3(.024,.026,.018)*(1.2-.64*helmet),occupied*(1.-smoothstep(.931,1.033,helmet)));
    }
    color*=.76+patina*.43;
    return color*(1.-.52*edge);
  }
  // Gradient of a height field in view space without tangent buffers.
  vec3 fleetPerturb(vec3 p,vec3 n,float height){
    vec3 dx=dFdx(p),dy=dFdy(p);
    vec3 a=cross(dy,n),b=cross(n,dx);
    float det=dot(dx,a);
    vec3 shift=sign(det)*(dFdx(height)*a+dFdy(height)*b);
    return normalize(max(abs(det),1e-10)*n-shift);
  }
`;

// All texture reads below use coordinates in model space. Dirt stays attached
// when the vehicle moves. The threshold for wear is higher on sheltered faces.
const colorBody=`
  vec3 fleetN=normalize(cross(dFdx(fLocal),dFdy(fLocal))+vec3(1e-16));
  vec3 dominant=abs(fleetN);
  vec2 faceUV=dominant.y>max(dominant.x,dominant.z)?fLocal.xz:(dominant.x>dominant.z?fLocal.zy:fLocal.xy);
  bool glazed=abs(fFamily-3.)<.1||abs(fFamily-9.)<.1;
  bool tire=abs(fFamily-2.)<.1;
  bool tank=abs(fFamily-4.)<.1;
  bool crate=abs(fFamily-5.)<.1;
  bool lamp=abs(fFamily-6.)<.1;
  bool alloy=abs(fFamily-7.)<.1;
  bool fabric=abs(fFamily-8.)<.1||abs(fFamily-11.)<.1;
  float detail=smoothstep(1.5,5.0,fleetQuality);
  float printMask=step(.0,vPrint.x);
  float closeup=1.-smoothstep(9.,22.+fleetQuality*1.8,length(vViewPosition));
  vec2 panelUV=clamp(-vPrint-.01,0.,1.);
  vec2 rim=min(panelUV,1.-panelUV);
  float edge=min(rim.x,rim.y);
  float rimContact=(1.-smoothstep(.0,.065,edge))*(1.-printMask);
  float rimLine=(1.-smoothstep(.0,.014,edge))*(1.-printMask);
  vec3 viewRay=normalize(fObjectRay);
  float dampness=cabinState.w;
  if(tank&&dominant.y<.91)faceUV=vec2(atan(fLocal.x,fLocal.z)*.159154943+.5,fLocal.y*.935);
  vec2 address=faceUV*(tank?1.:crate?1.24:.69)+.015;
  vec3 scanned=texture2D(fleetMetal,address).rgb;
  vec3 micro=texture2D(fleetWear,faceUV*4.75).rgb;
  float rustMask=smoothstep(.062,.278,scanned.r-scanned.b);
  float weather=(patina.r-.48)*.83+(.45-scanned.g)*.97;
  float dustMap=clamp(.37+weather*.94+micro.r*.12,0.,1.);
  float metalChip=smoothstep(.53,.84,rustMask*.66+.254*patina.r+rimContact*.46+micro.r*.128);
  float crease=smoothstep(.54,.87,rustMask*.65+patina.r*.49+micro.g*.23);
  float spray=0.;
  if(fleetQuality>=3.){
    vec3 striae=texture2D(fleetMetal,faceUV*vec2(2.04,.516)+vec2(.376,.214)).rgb;
    float streak=smoothstep(.078,.287,striae.r-striae.b);
    spray=streak*(.4+.54*patina.b);
  }
  float bumped=.0;
  float polish=.0;
  float scrape=.0;
  vec3 dust=mix(vec3(.212,.153,.091),vec3(.091,.093,.087),dampness);
  if(glazed){
    vec3 interior=cockpit(fLocal,viewRay,step(5.,fFamily),rimContact,patina.r);
    float haze=clamp((.019*spray+rimContact*.129+crease*.047)*dustMap,.0,.28);
    diffuseColor.rgb=mix(interior,vec3(.174,.172,.145),haze);
    polish=.044-rimContact*.073-haze*.412;
    bumped=(micro.g-.5)*.000003;
  }else if(lamp){
    float cell=sin(faceUV.x*983.)*.25+sin(faceUV.y*876.)*.25;
    float grid=mix(1.,.86+cell,closeup*detail*(1.-smoothstep(.002,.005,length(fwidth(faceUV)))));
    diffuseColor.rgb*=grid;
    bumped=cell*.00004;
  }else if(tire){
    float side=smoothstep(.61,.94,dominant.x);
    float grain=.91+micro.g*.168+(patina.r-.5)*.43;
    float soil=clamp(.015+dustMap*.072+crease*.152+spray*.061,.01,.38);
    float bead=sin(length(fLocal.yz)*1484.);
    float swirl=.5+.5*sin(atan(fLocal.y,fLocal.z)*242.);
    float emboss=(bead*.45+swirl*.55)*side*detail*closeup;
    diffuseColor.rgb=mix(diffuseColor.rgb*grain*(1.+.128*emboss),dust,soil);
    bumped=(micro.g-.5)*.00018+emboss*.00013+crease*.00019;
    polish=.068+.083*dampness;
  }else if(fabric){
    float weave=sin(faceUV.x*838.)*sin(faceUV.y*905.)*closeup*detail;
    float fabricDust=clamp(crease*.041+spray*.054,.0,.18);
    diffuseColor.rgb=mix(diffuseColor.rgb*(.918+patina.r*.151+micro.g*.041+weave*.093),dust,fabricDust);
    bumped=weave*.00006+micro.g*.00009;
    polish=-.039;
  }else{
    float base=tank?.85:crate?.67:alloy?.53:.56;
    float bead=tank?max(max(1.-smoothstep(.002,.033,abs(fLocal.y-.298)),1.-smoothstep(.004,.041,abs(fLocal.y-.611))),
                         1.-smoothstep(.002,.083,min(fLocal.y,.893-fLocal.y))):0.;
    float deposit=tank?1.-smoothstep(.012,.26,fLocal.y):crate?1.-smoothstep(.0,.162,fLocal.y):1.-smoothstep(.027,1.137,fLocal.y);
    float encrustation=tank?clamp(crease*.78+bead*.41+spray*.38,.0,.89):clamp(crease*.36+spray*.32,.0,.6);
    float wear=clamp((metalChip*(tank?.54:.67)+chip*.64+rimLine*micro.b*.67+bead*.16)*base,.0,.89);
    float sand=clamp((.006+deposit*(.046+.154*dustMap)+spray*.033+crease*.023)*base,0.,.31);
    vec3 stain=tank?vec3(.119,.047,.018):vec3(.083,.06,.038);
    vec3 primer=crate?vec3(.138,.139,.098):tank?vec3(.144,.089,.043):vec3(.179,.171,.153);
    float tint=clamp(.96+weather*.47+(micro.g-.5)*.063,.61,1.21);
    diffuseColor.rgb*=tint;
    diffuseColor.rgb=mix(diffuseColor.rgb,stain,encrustation*base);
    diffuseColor.rgb=mix(diffuseColor.rgb,primer,wear);
    diffuseColor.rgb=mix(diffuseColor.rgb,dust,sand*(1.-printMask*.66));
    diffuseColor.rgb*=1.-.18*rimContact*dustMap;
    bumped=(micro.g-.5)*.000095+weather*.00024+spray*.000145-wear*.00032+encrustation*.00038;
    scrape=wear*(crate?.01:.36);
    polish=.059+wear*.146-crease*.11+spray*.041;
    if(tank)polish+=.052;
    if(crate)polish+=.012;
    if(alloy)polish+=.061;
    polish+=.074*dampness;
  }
  if(printMask>.5 && fleetQuality>=3. && !lamp){
    if(micro.b>.91 || (tire?0.:1.)*rustMask*patina.r>.567)discard;
    diffuseColor.rgb*=.83+micro.g*.12;
  }
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.007+.026*patina.r)*(.64+micro.g*.4)+diffuseColor.rgb*.047,fleetBurn);
`;

export function detailShader(shader){
  shader.uniforms.fleetMetal={value:wearScan()};
  shader.uniforms.fleetQuality=fidelity;
  shader.uniforms.cabinState=cabinState;
  shader.uniforms.strutTravel=strutTravel;
  shader.vertexShader=vertexDefs+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+vertexBody);
  shader.fragmentShader=fragmentDefs+shader.fragmentShader
    .replace('/*fleet-details*/',colorBody)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      float intensity=closeup*(.52+.49*detail);
      normal=fleetPerturb(-vViewPosition,normal,bumped*intensity);
      roughnessFactor=clamp(roughnessFactor-polish,.067,1.);
      metalnessFactor=clamp(metalnessFactor+scrape,.0,1.);
      if(glazed){roughnessFactor=max(.057,roughnessFactor);metalnessFactor=.0;}`)
    .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
      if(glazed && fleetBurn<.5){
        material.specularColor=mix(vec3(.069,.083,.093),vec3(.113,.138,.153),detail);
        material.diffuseColor*=.71;
      }`);
}
