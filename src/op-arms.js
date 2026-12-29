import * as T from 'three';
import {Batch, PI, TAU, HALF, clamp, smooth, ramp, surface, iron} from './op-geometry.js';
import {finish, setFinish} from './op-finish.js';
import {weapons, buildGun} from './op-weapons.js';
import {hands,aimForearm,handPose} from './op-hands.js';
import {gearQuality} from './op-quality.js';
import {normalizeAttachments} from './attachments.js';
import {floorplateSeat} from './op-accessories.js';

const vertex=`
varying vec2 glassXY;
varying vec3 lensReflection;
void main(){
  glassXY=position.xy;
  vec4 p=modelViewMatrix*vec4(position,1.);
  lensReflection=reflect(normalize(p.xyz),normalize(normalMatrix*normal));
  gl_Position=projectionMatrix*p;
}`;
const film=`
uniform float opticGrade;
uniform vec3 lensLight;
varying vec3 lensReflection;
float dustGlass(vec2 p){
  vec3 k=fract(vec3(p.xyx)*vec3(.2275,.2526,.2977));
  k+=dot(k,k.yzx+31.41);
  return fract((k.x+k.y)*k.z);
}
float moteGlass(vec2 p,float scale){
  vec2 q=p*scale;
  float dust=dustGlass(floor(q));
  float a=smoothstep(.91,.998,dust);
  float b=1.-smoothstep(.018,.18,length(fract(q)-vec2(.37,.62)));
  return a*b;
}
`;
const reflex=`
${film}
uniform float radius, roundLens, focus, reticle;
varying vec2 glassXY;
void main(){
  vec2 p=glassXY/radius;
  float r=length(p),w=max(.004,fwidth(r)*.65);
  float dist=mix(max(abs(p.x),abs(p.y)),r,roundLens);
  float opacity=.048+.115*pow(dist,3.);
  vec3 color=mix(vec3(.13,.27,.32),vec3(.19,.43,.48),.5+p.y*.48);
  opacity+=.07*smoothstep(.55,.97,p.x-p.y*.75);
  if(opticGrade>1.5){
    vec3 R=normalize(lensReflection+vec3(p*.074,0.));
    float sky=smoothstep(-.068,.118,R.y);
    float sun=pow(max(dot(R,lensLight),0.),27.);
    float field=smoothstep(.64,1.02,dist);
    float yaw=R.x*.63+R.y*.48;
    float sweep=exp(-abs(p.y-.32*p.x-.58+1.82*yaw)*17.);
    vec3 edgeHue=mix(vec3(.035,.29,.39),vec3(.49,.116,.075),.5+.5*sin(4.*yaw+2.3*p.x+1.57));
    color=mix(vec3(.025,.065,.086),edgeHue,.77*field+.24*sky);
    opacity=.037+.087*sky+.145*field+.154*sun+.088*sweep;
    float fringe=smoothstep(.89,.972,dist)*(1.-smoothstep(.972,1.007,dist));
    color+=vec3(.056,.127,.124)*fringe+vec3(.235,.32,.37)*sweep;
    color+=sun*vec3(.91,.72,.45);
    opacity+=.17*fringe;
    if(opticGrade>3.5){
      float grain=moteGlass(p,13.)+moteGlass(p*1.85,17.);
      float hairs=smoothstep(.96,.985,cos((p.x+p.y*.32+.2)*89.))*step(.744,dist)*.07;
      color+=vec3(.64,.75,.79)*(grain*.42+hairs);
      opacity+=grain*.19+hairs;
    }
    opacity*=mix(1.58,.71,focus);
  }
  float dotR=1.-smoothstep(.037-w,.037+w,r);
  float ring=(1.-smoothstep(.009,.009+w,abs(r-.225)))*smoothstep(.044,.044+w,min(abs(p.y),abs(p.x)));
  if(reticle>2.5){
    ring=1.-smoothstep(.012,.012+w,abs(r-.27));
    ring=max(ring,(1.-smoothstep(.01,.01+w,min(abs(p.x),abs(p.y))))*step(.235,r)*step(r,.345));
  }else if(reticle>1.5){
    ring=(1.-smoothstep(.012,.012+w,abs(abs(p.x)*.72+p.y+.085)))*step(abs(p.x),.17);
  }else if(reticle>.5){
    ring=0.;dotR=1.-smoothstep(.051-w,.051+w,r);
  }
  float glow=.35*exp(-r*15.)+dotR+ring*.8;
  color=mix(color,vec3(1.,.13,.045),min(1.,glow*3.));
  if(opticGrade>1.5){
    color+=vec3(.74,.211,.049)*dotR;
    opacity=max(opacity,.35*focus*exp(-r*10.));
  }
  gl_FragColor=vec4(color, (1.-smoothstep(.98,1.04,dist))*max(opacity,min(1.,glow)*focus));
}`;
// Scope optics are evaluated in camera space so the world can magnify without
// magnifying the decals, and the bore stays centred at every display resolution.
const marksman=`
${film}
uniform float focus, jump, reticle, fieldScale;
varying vec2 glassXY;
float stadia(vec2 p,float target){
  p=abs(p.x)>.029?vec2(5.):p/.018;
  float x=abs(p.x),y=abs(p.y);
  float horizontal=max(1.-smoothstep(.074,.17,abs(y-.7)),1.-smoothstep(.074,.17,y))*step(x,.43);
  float vertical=(1.-smoothstep(.072,.15,abs(x-.39)))*step(y,.69);
  if(target<2.5)vertical*=step(0.,p.x*p.y);
  else if(target<4.5){
    horizontal*=step(y,.21);
    vertical*=step(0.,max(p.x,p.y));
  }else vertical*=step(min(p.x,p.y),0.);
  return max(horizontal,vertical);
}
void main(){
  vec2 p=glassXY*(fieldScale+jump*.48);
  float r=length(p),w=max(.0005,fwidth(p.x));
  float vignette=.025+.49*pow(min(r,1.),7.);
  vec3 color=vec3(.028,.065,.077);
  float opacity=vignette;
  if(r>.983){
    float a=atan(p.y,p.x);
    float bevel=exp(-abs(r-1.025)*96.)*.23+exp(-abs(r-1.116)*112.)*.16;
    float ring=step(1.041,r)*step(r,1.105);
    float fluting=.72+.28*cos(a*120.);
    color=vec3(.013,.018,.021)+vec3(.93,.97,1.)*(bevel+ring*.116*fluting)*(.67+.46*sin(a+.38));
    opacity=.98;
    if(opticGrade>1.5){
      float ridge=step(1.114,r)*step(r,1.161);
      float thread=.5+.5*cos((r+.003*sin(a))*638.);
      float sun=.5+.5*dot(normalize(lensLight.xy+vec2(.001)),vec2(cos(a),sin(a)));
      float etched=step(.976,cos(72.*a))*step(1.13,r)*step(r,1.155);
      color+=vec3(.86,.9,.97)*(.042+.18*sun)*ridge*(thread*.54+.39);
      color+=vec3(.51,.46,.33)*etched*.42;
      color+=vec3(.072,.088,.099)*pow(sun,8.)*fluting*ring;
      color+=vec3(.044,.039,.034)*dustGlass(floor(p*311.))*ridge;
    }
  }else if(opticGrade>1.5){
    float edge=smoothstep(.55,1.,r);
    float reflection=exp(-19.*abs(length(p+vec2(.33,-.37))-1.33));
    float glare=reflection*edge;
    color+=vec3(.02,.17,.214)*glare+vec3(.01,.069,.041)*edge;
    opacity+=.032*glare+.028*edge;
    if(opticGrade>3.5){
      color+=.33*edge*moteGlass(p,88.);
      color+=vec3(.078,.061,.033)*smoothstep(.93,.99,r);
    }
  }
  float sx=abs(p.x),sy=abs(p.y);
  float thickness=mix(.00135,.008,smoothstep(.53,.58,max(sx,sy)));
  float crosshair=1.-smoothstep(thickness,thickness+w,min(sx,sy));
  crosshair*=smoothstep(.022,.024,r)*step(r,.977);
  vec2 tick=abs(fract(p*13.+.5)-.5)/13.;
  float vTick=(1.-smoothstep(.0012,.0012+w,tick.x))*step(sy,.018)*step(sx,.53)*step(.036,sx);
  float hTick=(1.-smoothstep(.0012,.0012+w,tick.y))*step(sx,.018)*step(sy,.53)*step(.036,sy);
  float hold=step(.102,-p.y)*step(-p.y,.514)*step(sx,-p.y*.44)*step(tick.y,.0019)*step(tick.x,.004);
  float lines=max(max(crosshair,hold),max(vTick,hTick));
  if(opticGrade>1.5){
    float mil=1./13.;
    for(int i=1;i<=3;i++){
      float d=float(i)*2.;
      lines=max(lines,stadia(vec2(p.x-.047,p.y+d*mil),d));
      float rule=step(abs(p.y+d*mil),.0016)*step(sx,.033);
      lines=max(lines,rule);
    }
  }
  float ret=1.-smoothstep(.006,.006+w,r);
  ret+=step(r,.049)*step(.045,r)*step(.012,min(sx,sy));
  if(reticle>.5){
    float line=1.-smoothstep(.00155,.00155+w,min(sx,sy));
    float mainCross=line*step(r,.973)*step(.021,r);
    float dotTrain=1.-smoothstep(.004,.004+w,min(length(vec2(tick.x,p.y)),length(vec2(tick.y,p.x))));
    float ringMark=1.-smoothstep(.002,.002+w,abs(r-.061));
    ret=1.-smoothstep(.0045,.0045+w,r);
    if(reticle<1.5){
      // LX-98. Alternating mil dots and a calibrated windage tree.
      lines=max(lines,dotTrain*step(.06,r)*step(r,.70));
      lines=max(lines,step(tick.y,.0015)*step(sx,-p.y*.33)*step(.21,-p.y)*step(-p.y,.48));
      ret=max(ret,ringMark*step(.018,min(sx,sy)));
    }else if(reticle<2.5){
      // SR-40. Thin central duplex, split red ring.
      lines=mainCross;
      lines=max(lines,step(.41,r)*step(r,.975)*step(min(sx,sy),.011)*step(p.y,.45));
      lines=max(lines,hTick*step(p.y,-.05));
      ret=max(ret,(1.-smoothstep(.002,.003+w,abs(r-.102)))*step(.027,min(sx,sy)));
    }else if(reticle<3.5){
      // M-105. Floating dot and fine graduated holds.
      lines=max(lines*.92,step(.17,-p.y)*step(-p.y,.55)*step(sx,-p.y*.65)*step(tick.y,.0018)
        *step(abs(fract(p.x*52.+.5)-.5),.082));
      lines*=step(.027,r);
      ret=max(ret,step(.018,r)*step(r,.029)*line);
    }else if(reticle<4.5){
      // XR-50. Broad side posts with circular range holds.
      lines=max(mainCross,max(vTick,hTick));
      lines=max(lines,step(sy,.012)*step(.29,sx)*step(r,.97));
      for(int n=1;n<5;n++){
        float d=float(n)*.11;
        lines=max(lines,1.-smoothstep(.0012,.0012+w,abs(length(p+vec2(0.,d))-.022)));
      }
      ret=max(ret,ringMark);
    }else if(reticle<5.5){
      // DR-16. Horseshoe reticle for fast follow-up shots.
      lines=max(step(.21,sx)*step(sy,.006)*step(r,.975),hTick*step(p.y,-.055));
      lines=max(lines,step(.069,-p.y)*step(sx,.0027)*step(r,.975));
      ret=max(ret,(1.-smoothstep(.009,.009+w,abs(r-.117)))*step(-.066,p.y));
    }else{
      // CR-8. Subtension arc and staggered chevrons.
      lines=step(.085,sx)*step(sy,.0028)*step(r,.975);
      lines=max(lines,vTick*step(.085,sx));
      float arc=.174+.92*pow(abs(p.x+.165),1.72);
      lines=max(lines,step(p.x,-.155)*step(-.526,p.x)*max(step(abs(p.y+arc),.0022),step(abs(p.y+.35),.0024)));
      for(int n=0;n<4;n++){
        float a=abs(p.y+sx*.69+.098*float(n));
        float chevron=(1.-smoothstep(.003,.003+w,a))*step(sx,.034);
        if(n==0)ret=max(ret,chevron);else lines=max(lines,chevron);
      }
    }
  }
  color=mix(color,vec3(.015,.018,.014),lines);
  opacity=max(opacity,lines);
  color=mix(color,vec3(1.,.19,.055),ret);
  opacity=max(ret,opacity);
  gl_FragColor=vec4(color,opacity*focus);
}`;
function glass(scope){
  const geometry=new T.PlaneGeometry(scope?4:.065,scope?.36:.065);
  const material=new T.ShaderMaterial({
    uniforms:{radius:{value:.02},roundLens:{value:0},focus:{value:1},jump:{value:0},
      opticGrade:gearQuality,lensLight:{value:new T.Vector3(.78,.62,-.32).normalize()},
      reticle:{value:0},fieldScale:{value:11.28}},
    vertexShader:vertex,fragmentShader:scope?marksman:reflex,
    transparent:true,depthWrite:false,depthTest:!scope,toneMapped:false
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.frustumCulled=false;mesh.visible=false;
  mesh.renderOrder=scope?30:6;
  mesh.position.z=-.2;
  mesh.name=scope?'MR-72 / mil reticle':'Illuminated reflex collimator';
  return mesh;
}
function ejected(scene,material){
  const batch=new Batch(),brass=iron(0xc79e58),shadow=surface(0x231a15,.78,.2);
  batch.cyl('z',0,0,0,5.3,33,brass,8);
  batch.cyl('z',0,0,17,5.9,3,brass,8);
  batch.cyl('z',0,0,-18,3.4,5,brass,8,5.3);
  batch.cyl('z',0,0,-21,3.6,4,brass,8);
  batch.cyl('z',0,0,-23.1,3.2,.45,shadow,8);
  const shotgun=new Batch(),caseRed=surface(0xb43025,.66,.05);
  shotgun.cyl('z',0,0,-3,6.1,30,caseRed,10);
  shotgun.cyl('z',0,0,15,6.27,9,brass,10);
  shotgun.cyl('z',0,0,19,7.32,2,brass,10);
  shotgun.cyl('z',0,0,-18.35,5,.86,shadow,10);
  const count=9,brassGeo=batch.bake(),shotGeo=shotgun.bake();
  const mesh=new T.InstancedMesh(brassGeo,material,count);
  mesh.name='Spent casings';mesh.frustumCulled=false;
  mesh.count=0;mesh.visible=false;scene.add(mesh);
  const data=Array.from({length:count},()=>({p:new T.Vector3(),v:new T.Vector3(),life:0,spin:0,scale:1}));
  const tmp=new T.Object3D();
  let next=0;
  return {
    set(s){
      mesh.geometry=s.proto===3?shotGeo:brassGeo;
      for(const b of data)b.life=0;
    },
    emit(root,index,drum=0){
      const b=data[next++%count];
      const s=weapons[index];
      if(s.rotary)b.p.set(.094,-.024,-.142).applyMatrix4(root.matrix);
      else b.p.set(drum?-.069+.01*Math.cos(drum):.032,drum?-.02+.009*Math.sin(drum):.005,drum?.009:(s.action==='bolt'?.034:-.038)).applyMatrix4(root.matrix);
      if(drum)b.v.set(-.36-Math.random()*.42,-.19+Math.random()*.32,.32+Math.random()*.16);
      else if(s.rotary)b.v.set(1.73+Math.random()*.44,.46+Math.random()*.34,-.17+Math.random()*.13);
      else b.v.set(1.65+Math.random()*.68,.84+Math.random()*.71,.25+Math.random()*.36);
      b.v.applyQuaternion(root.quaternion);
      b.spin=4+Math.random()*4;b.life=s.rotary?.218:.34;
      b.scale=s.rotary?1.08:[1,.64,1.29,1.62,1.12,.69][s.proto]*(s.heavy?1.46:1);
    },
    update(dt){
      let n=0;
      for(const b of data){
        if((b.life-=dt)<=0)continue;
        b.v.y-=dt*10.4;b.p.addScaledVector(b.v,dt);
        tmp.position.copy(b.p);tmp.rotation.set(b.life*b.spin*6,b.life*17,b.life*29);
        tmp.scale.setScalar(b.scale);tmp.updateMatrix();
        mesh.setMatrixAt(n++,tmp.matrix);
      }
      mesh.visible=n>0;mesh.count=n;
      if(n)mesh.instanceMatrix.needsUpdate=true;
    },
    dispose(){mesh.removeFromParent();brassGeo.dispose();shotGeo.dispose();mesh.dispose();}
  };
}
const idlePos=[
  [.139,-.17,-.331],[.127,-.159,-.333],[.142,-.177,-.35],
  [.135,-.157,-.328],[.149,-.188,-.353],[.114,-.115,-.434]
];
const lerp=(a,b,t)=>a+(b-a)*t;
const sin=Math.sin,cos=Math.cos;
const pulse=(t,a,b,c,d)=>ramp(a,b,t)*(1-ramp(c,d,t));
const pivotOffset=new T.Vector3();
function pivot(mesh,y,z,dx=0,dy=0,dz=0){
  pivotOffset.set(0,y,z).applyQuaternion(mesh.quaternion);
  mesh.position.set(dx,y+dy,z+dz).sub(pivotOffset);
}
const reticles=[0,0,0,0,0,0,1,2,1,3,1,1,2,0,3,2,1,3,2,1,1,2,3,4,5,6,1,2,3,0,
  1,0,2,3,1,3,2,1,0,3,1,2];
const charging={
  0:[-43,2,42],1:[-43,-2,42],2:[-43,2,42],4:[-43,2,42],
  15:[45,3,-11],16:[-38,4,5],17:[-43,12,-78],18:[-40,4,5],19:[-42,4,5],
  23:[67,2,-23],24:[53,2,-23],25:[53,2,-23],26:[49,4,-54],27:[-46,8,-3],
  28:[54,6,-1],29:[47,3,-11]
};

// Local contact frames live in the weapon's authoring coordinates (mm).
// Measured seats follow curved and extended magazines, not the receiver's
// nominal feed coordinate. Sleeve endpoints are solved in camera space.
const foregrips={
  14:[-60,-224,-.09],34:[-66,-176,-.46],47:[-71,-210,-.213],
  59:[-55,-235,-.076],60:[-71,-142,-.13],65:[-70,-251,-.133],
  84:[-62,-253,-.34],85:[-61,-249,-.34],112:[-142,-335,.183],
  114:[-137,-235,-.31],117:[-78,-352,.072],163:[-108,-241,-.263]
};
const backGrips={
  110:[62,-67,29],111:[41,-79,-2],112:[0,-16,12,HALF],
  113:[0,-79,25,1.16],114:[0,-155,35,-.08],115:[-37,-109,0],
  116:[0,-74,43,1.21],118:[0,-13,8,HALF],133:[0,-88,55,1.17],
  135:[0,-85,57,1.07],142:[0,-81,56,1.19],144:[0,-81,56,1.19],
  145:[0,-81,56,1.19],147:[0,-81,56,1.19],148:[0,-81,53,1.16],
  151:[0,-84,60,1.08],153:[0,-82,55,1.15],154:[0,-82,55,1.11],
  156:[0,-82,52,1.14],158:[0,-81,53,1.12],161:[0,-61,15,1.28]
};
const cradleY={
  0:3,1:4,2:3,3:-27,4:2,11:-2,12:-43,13:-8,15:-5,16:-21,17:-35,
  18:-5,19:-10,20:-16,21:-25,22:-3,23:-2,24:-23,25:-3,26:-16,27:-14,
  28:-5,29:-5,30:-7,31:-18,32:-3,33:-38,35:-6,36:-5,37:-8,38:-17,39:-16,
  43:-1,44:-10,45:-5,46:-21,48:-5,49:-7,50:-4,51:-3,52:-4,53:-5,54:-1,
  55:-21,56:-6,57:1,58:0,61:-1,62:-39,63:0,64:-13,66:-2,67:-5,
  68:-7,69:-5,70:1,71:-2,72:-2,73:-6,74:-2,75:-9,76:-10,77:-6,78:-7,
  79:-11,80:-17,81:-13,82:-9,83:-9,86:-9,87:-17,88:-10,89:-15,90:-10,
  91:-6,92:-6,110:-56,113:-79,115:-79,116:-28,133:-41,135:-28,136:-14,
  142:-14,144:-21,145:-21,147:-21,148:-22,149:-13,151:-33,153:-22,154:-16,156:-14,158:-20
};
const limit=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
const directLoad=action=>action==='launcher'||action==='breach'||action==='fixed';
// Camera-space glove fit, measured against the rendered front furniture.
// Offsets in mm. The shared world-rig table and gun transforms stay intact.
const closeCradle={
  11:[0,6,0],12:[0,2,0],16:[0,2,0],20:[0,4,0],37:[0,2,64],55:[0,15,23],
  64:[0,5,0],142:[-6,12,48],145:[0,8,30]
};
const raiseCradle={15:7,28:9,32:5,46:8,50:8,63:2,88:9,148:2,161:6};
// Local rotations of the hand *around* the feed anchor, in degrees. Side
// boxes, platter magazines, shells and long launch tubes each have a
// different free side from which the palm can approach without hyperflexion.
const feedSeat={
  4:[0,25,60],14:[-49,-29,0],59:[-49,-29,0],111:[90,0,-30],
  112:[-26,27,85],113:[0,25,60],114:[-26,27,85],115:[-30,50,60],
  116:[0,25,60],117:[0,43,69],119:[0,25,60],136:[0,25,87],151:[15,0,-90]
};
const drumSeat=[0,25,60];
function fitViewGrip(frame,spec,id){
  if(closeCradle[id]&&!spec.attachments?.[1]){
    const [x,y,z]=closeCradle[id];
    frame.support='slim';
    frame.hold.x+=x*.001;frame.hold.y+=y*.001;frame.hold.z+=z*.001;
  }else if(raiseCradle[id]&&!spec.attachments?.[1]){
    frame.support='support';
    frame.hold.y+=raiseCradle[id]*.001;
  }
  if(id===113||id===116||id===117){
    frame.pose='slim';
    frame.roundGrip=.010;
  }
  if(id===151){
    // The DP-27 disc centre is not a handhold. Pinch the near rolled lip,
    // rotating the local offset with the pan while leaving its path intact.
    frame.pose='vertical';
    frame.rimGrip=new T.Vector3(-.119,-.006,-.065);
  }
  const seat=feedSeat[id]||(spec.action==='drum'?drumSeat:null);
  if(seat)orientation(frame.seatQ,seat[0]*PI/180,seat[1]*PI/180,seat[2]*PI/180);
}
const angle=new T.Euler();
const orientation=(q,x,y,z)=>q.setFromEuler(angle.set(x,y,z,'YXZ'));
function gripFrame(spec,rig,id){
  const geometry=rig.mag.geometry;
  const {action,proto}=spec,parts=spec.attachments;
  const pump=action==='pump',shell=pump||action==='tubeLoad';
  const top=action==='top'||id===14,belt=action==='belt'||id===4;
  const wheel=action==='drum',tube=action==='helix';
  const heel=proto===5||spec.heelFeed||id===34;
  const offset=(spec.handX||0)*.001;
  const hold=new T.Vector3(offset,(spec.handY||0)*.001,spec.hand*.001);
  const holdQ=new T.Quaternion();
  const anchor=new T.Vector3(0,(spec.magY??-57)*.001,spec.mag*.001);
  const seatQ=new T.Quaternion();
  let support='support',pose='mag';
  const grip=parts?.[1]||0;
  if(id===110){
    hold.set(-.062,-.067,.029);support='vertical';
  }else if(spec.rotary){
    hold.set(spec.handX*.001,spec.handY*.001,spec.hand*.001);
    support='vertical';orientation(holdQ,-.048,.065,-.029);
  }else if(proto===5){
    // The support palm closes around the firing hand, not the slide.
    hold.set(-.004,id===6?-.093:-.101,.023);
    orientation(holdQ,-.14,-.064,-.076);support='pistol';
  }else if(grip===1||!grip&&foregrips[id]){
    const [y,z,pitch]=grip?[spec.handY-17,spec.hand+5,-.045]:foregrips[id];
    hold.set(offset,y*.001,z*.001);orientation(holdQ,pitch,0,-.037);
    support='vertical';
  }else if(grip===2){
    hold.y-=.016;orientation(holdQ,.194,0,.03);
  }else if(grip===3){
    hold.y-=.011;support='broad';
  }else{
    hold.y=(cradleY[id]??spec.handY??(pump?-23:0))*.001;
    if(id===12)hold.z=-.211;
    if([12,16,17,24,31,46,55,64].includes(id))orientation(holdQ,.091,0,.024);
    if([2,4,19,22,23,27,28,37,74,79,87,88,89,90,91].includes(id))support='broad';
  }
  const box=geometry.boundingBox;
  const rear=new T.Vector3(),rearQ=new T.Quaternion();
  let strong='trigger';
  if(backGrips[id]){
    const [x,y,z,tilt=0]=backGrips[id];
    rear.set(x*.001,y*.001,z*.001);
    orientation(rearQ,tilt,0,0);
    strong=tilt>.41?'handle':'vertical';
  }
  let lid;
  if(belt&&rig.pump){
    const {min,max}=rig.pump.geometry.boundingBox;
    lid={x:min.x,y:min.y+.006,z:min.z+.006,latch:max.z-.028,
      angle:limit(.174/Math.max(.05,max.z-min.z),.56,1.176)};
  }
  let pitch=0,drop=.114,rock=0,slide=0;
  if(spec.fixedBolt||directLoad(action)){
    anchor.set((spec.magX??0)*.001,(spec.magY??-41)*.001,(spec.mag??-88)*.001);
    pose=action==='launcher'?'broad':'pinch';
    orientation(seatQ,action==='launcher'?.044:.167,-.16,-.079);
  }else if(shell){
    pose='pinch';anchor.z+=.011;orientation(seatQ,.093,-.12,-.092);
  }else if(action==='revolver'){
    pose='pinch';anchor.set(0,spec.cylinderY*.001,spec.cylinderZ*.001);
    orientation(seatQ,.143,-.28,-.162);
  }else if(action==='side'||spec.topBox){
    anchor.set((spec.magX??-75)*.001,(spec.magY??28)*.001,spec.mag*.001);
    if(action==='side'){
      pose='narrow';orientation(seatQ,.064,-.082,HALF);
    }else{
      pose=box.max.x-box.min.x>.088?'broad':'mag';
      orientation(seatQ,pose==='broad'?PI:.063,-.1,.014);
    }
  }else if(top){
    // Fingers curl down the near edge, with the wrist above the top feed.
    pose='top';anchor.set(0,(box.min.y+box.max.y)*.5,-.135);
    orientation(seatQ,-HALF,-.066,0);
  }else if(tube){
    pose='support';anchor.y=(box.min.y+box.max.y)*.5-.004;
    orientation(seatQ,.015,.032,-.117);
  }else if(belt||wheel||spec.rotary){
    pose='broad';
    anchor.set(box.min.x+(belt?.036:.031),box.min.y+(belt?.032:.046),(box.min.z+box.max.z)*.5);
    orientation(seatQ,.041,-.06,wheel?-.48:-.29);drop=belt?.135:.137;
  }else{
    const seat=floorplateSeat(geometry);
    const exposed=seat.y+(heel?157:77);
    const bite=heel?limit(-exposed*.45-8,-.5,32):limit(-exposed*.41,17,47);
    pitch=heel?-.19:limit(seat.pitch*.775,-.1,.525);
    const addon=parts?.[3]===2?-.004:0;
    anchor.set(seat.x*.001,(seat.y+cos(pitch)*bite)*.001+addon,(seat.z+sin(pitch)*bite)*.001);
    const short=heel&&exposed>-43;
    if(short){
      // Only a thin heel is exposed on compact pistols. Thumb and index
      // pinch the lip rather than passing through the firing hand.
      pose='pinch';anchor.y-=.006;anchor.z+=.009;
      orientation(seatQ,-.29,-.164,-.21);
    }else{
      pose=seat.d<55?'narrow':seat.d>79||seat.w>49?'wide':'mag';
      orientation(seatQ,pitch,-.037,heel?-.064:-.018);
    }
    drop=heel?limit(box.max.y+.174,.137,.18):limit(box.max.y+.139,.091,.148);
    rock=seat.pitch>.41?1:seat.pitch>.21?.44:0;
    slide=heel?.031:-rock*.036;
  }
  const feedVector=new T.Vector3().fromArray(spec.feedVector||[0,-31,92]).multiplyScalar(.001);
  const backTube=action==='launcher'&&spec.mag>0&&!spec.loadedRound;
  const breech=backTube?rig.body.geometry.boundingBox.max.z:0;
  if(backTube){
    // Rear rounds are pushed by their trailing cap. Their nose must clear
    // the entire launcher, including the long tail of a shoulder tube.
    anchor.z=box.max.z+.006;
    feedVector.z=breech-box.min.z+.012;
    anchor.x=-.012;anchor.y=-.01;
  }
  if(action==='launcher'&&spec.loadedRound){
    if(feedVector.z<0){
      const radius=(box.max.x-box.min.x)*.5;
      anchor.x-=Math.max(0,radius-.042);
      anchor.y-=Math.max(.009,radius-.031);
      anchor.z+=.035;
    }else{
      anchor.set(box.min.x+.034,box.min.y+.036,box.max.z-.029);
    }
  }
  return {hold,holdQ,support,anchor,seatQ,pose,drop,rock,slide,feedVector,
    side:action==='side',topBox:!!spec.topBox,rear,rearQ,strong,lid,backTube,breech};
}
const gripPivot=new T.Vector3();
function carryMag(mag,anchor,x,y,z,rx,ry,rz){
  mag.rotation.set(rx,ry,rz,'YXZ');
  gripPivot.copy(anchor).applyQuaternion(mag.quaternion);
  mag.position.set(x,y,z).add(anchor).sub(gripPivot);
}
function releasedCopy(rig){
  const mag=new T.Mesh(rig.mag.geometry,rig.mag.material);
  mag.visible=false;mag.name='Spent magazine';
  if(rig.magFittings){
    const base=new T.Mesh(rig.magFittings.geometry,rig.magFittings.material);
    base.name='Spent floorplate';base.visible=false;mag.add(base);
  }
  rig.root.add(mag);return mag;
}
function showSpent(copy,rig,visible){
  copy.visible=visible;
  copy.geometry=rig.mag.geometry;
  if(copy.children.length){
    copy.children[0].visible=visible;
    copy.children[0].geometry=rig.magFittings.geometry;
  }
}

// The outgoing magazine and fresh one share only a contact location. At
// release the old body continues under gravity while the empty hand travels
// down to the pouch. The next magazine enters already seated in the palm.
function moveFeed(target,t,frame,topLoad,helix,belt,drum,heel,bullpup){
  if(belt&&t<.304)t=lerp(.154,.304,clamp((t-.21)/.094));
  const out=pulse(t,.172,.304,.559,.647);
  const outside=pulse(t,.228,.351,.47,.566);
  const pouch=pulse(t,.306,.408,.429,.538);
  const incoming=ramp(.345,.454,t);
  const turn=2*incoming-1;
  const tap=.0031*pulse(t,.639,.65,.654,.668);
  if(frame.side){
    carryMag(target,frame.anchor,-.143*out-.077*outside,-.173*outside-.261*pouch,
      -.017*outside+.067*pouch,.11*turn*outside,.124*outside,.297*outside);
  }else if(topLoad){
    const lift=pulse(t,.168,.267,.561,.648);
    const pass=pulse(t,.215,.338,.481,.599);
    carryMag(target,frame.anchor,-.168*pass-.063*pouch,(frame.topBox?.125:.084)*lift-.288*pouch-tap,-.043*pass+.078*pouch,
      -.09*turn*pass,.27*turn*pass,.224*pass+.3*pouch);
  }else if(helix){
    const clear=pulse(t,.18,.29,.565,.641);
    carryMag(target,frame.anchor,-.103*outside-.059*pouch,-.101*clear-.257*pouch+tap,
      -.135*outside+.182*pouch,.136*turn*outside,.231*outside,.199*turn*outside);
  }else{
    // Short stems move straight out of the well before the heel swings.
    // Long curved boxes rock forward, belt boxes disengage to the left.
    const latch=pulse(t,.155,.24,.593,.645);
    const lean=frame.rock*latch;
    const chest=bullpup?.049:heel?.071:.112;
    const dx=-outside*(bullpup?.169:heel?.138:drum?.105:.098)-.036*pouch-(belt?.115*latch:0);
    const dy=-frame.drop*out-(belt?.245:bullpup?.189:.223)*pouch+tap;
    const dz=out*frame.slide-(bullpup?.087:.021)*outside+chest*pouch+.012*turn*outside;
    carryMag(target,frame.anchor,dx,dy,dz,.17*turn*outside+.137*lean,
      (.127+.135*incoming)*outside,.186*outside*turn-.238*pouch);
  }
}
function exchange(mag,used,rig,t,frame,topLoad,helix,belt,drum,heel,bullpup,retain){
  const release=.344,unheld=t>release&&t<.431;
  moveFeed(mag,t,frame,topLoad,helix,belt,drum,heel,bullpup);
  // A partly used magazine is retained and stowed. Only the dry reload
  // drops an empty body and cycles the action.
  mag.visible=retain?!(t>.399&&t<.416):!unheld;
  const discarded=!retain&&t>=release&&t<.611;
  showSpent(used,rig,discarded);
  if(!discarded)return;
  moveFeed(used,release,frame,topLoad,helix,belt,drum,heel,bullpup);
  const step=t-release;
  // Gravity is vertical in eye space even when the receiver is canted.
  const side=topLoad||belt?-1:1;
  used.position.x-=step*(topLoad?.65:.315)-side*step*step*3.7;
  used.position.y-=step*(topLoad?.74:1.73)+step*step*6.55;
  used.position.z+=step*.46;
  gripPivot.copy(frame.anchor).applyQuaternion(used.quaternion);
  used.position.add(gripPivot);
  used.rotation.x-=step*8.4;used.rotation.z+=step*4.95;
  used.position.sub(gripPivot.copy(frame.anchor).applyQuaternion(used.quaternion));
}

// The gun and both hands have their own depth pass. Offsets and the returned
// muzzle position are in camera space, independent of the world's current FOV.
export function createArms(scene,appearance){
  const material=finish();
  const fieldKit=appearance?.actor!=null;
  const root=new T.Group();root.name='First-person rig';
  // Imported weapon pigment and sight coatings must never touch the gloves.
  const handMaterial=fieldKit?finish():material;
  const [left,right]=hands(handMaterial,appearance);
  const dot=glass(false),scope=glass(true);
  let light=null;
  const shells=ejected(scene,material);
  const muzzle=new T.Vector3(),boreDir=new T.Vector3(0,0,-1);
  const magNow=new T.Vector3(),contactQ=new T.Quaternion();
  let frame,spent;
  scene.add(root,scope);
  root.add(left,right);
  let rig,index=-1,spec,cycle=0,elapsed=90,lastKick=0,installed='',spin=0,firedBore=0;
  let lastAmmo=-1,drumStep=0,lastLoad=0;
  const coupler=new T.Vector3(),knob=new T.Vector3();
  let moving=0,strafe=0,swingX=0,swingY=0;
  function set(i,skin=0,attachments=null){
    setFinish(material,skin);
    const parts=normalizeAttachments(weapons[i]||weapons[0],attachments),signature=parts.join('.');
    if(i===index&&signature===installed)return;
    installed=signature;
    if(rig){rig.release();root.remove(rig.root);}
    index=weapons[i]?i:0;
    rig=buildGun(index,material,parts);spec=rig.spec;
    shells.set(spec);
    root.add(rig.root);
    const pistol=spec.proto===5;
    dot.position.set(0,spec.sight*.001,(spec.lens+1)*.001);
    dot.material.uniforms.radius.value=spec.radius*.001;
    dot.material.uniforms.roundLens.value=spec.scope==='tube'?1:0;
    dot.material.uniforms.reticle.value=spec.reticle??reticles[index]??0;
    scope.material.uniforms.reticle.value=spec.reticle??reticles[index]??0;
    scope.material.uniforms.fieldScale.value=spec.fieldScale||[11.05,11.71,10.92,11.18,11.87,11.42][index-20]||(index===35?11.21:index===36?11.62:11.28);
    (rig.optic||(pistol?rig.bolt:rig.body)).add(dot);
    dot.visible=spec.scope!=='marksman';scope.visible=false;root.visible=true;
    rig.mag.visible=!!spec.loadedRound||!(spec.action==='pump'||spec.action==='tubeLoad'||spec.fixedBolt||directLoad(spec.action));
    frame=gripFrame(spec,rig,index);
    if(fieldKit)fitViewGrip(frame,spec,index);
    spent=releasedCopy(rig);
    elapsed=90;lastKick=0;lastAmmo=-1;lastLoad=0;drumStep=0;spin=0;firedBore=0;
    right.position.set(0,0,0);right.rotation.set(0,0,0);
  }
  function update(dt,state={}){
    const {time=0,ads=0,speed=0,sprint=0,crouch=0,slide=0,recoil=0,reload=0,air=0,
      swayX=0,swayY=0,swap=0,inspect=0}=state;
    handMaterial.userData.gear.gearWrist.value.set(time,state.yaw||0,speed);
    if(gearQuality.value>=2){
      light??=scene.children.find(node=>node.isDirectionalLight);
      if(light){
        const l=dot.material.uniforms.lensLight.value.copy(light.position).normalize();
        scope.material.uniforms.lensLight.value.copy(l);
      }
    }
    const family=spec.proto;
    const direct=directLoad(spec.action)||!!spec.fixedBolt,flipped=spec.action==='breach';
    const launcher=spec.action==='launcher',frontRound=launcher&&frame.feedVector.z<-.09;
    const aftRound=launcher&&spec.mag>0;
    const pistol=family===5,pump=spec.action==='pump',shotgun=pump||spec.action==='tubeLoad';
    const dmr=spec.scope==='marksman',manual=spec.action==='bolt'||!!spec.fixedBolt,revolver=spec.action==='revolver';
    const topLoad=index===14||spec.action==='top',belt=spec.action==='belt',drum=spec.action==='drum',helix=spec.action==='helix';
    const bullpup=spec.mag>100,heelFeed=pistol||index===34||spec.heelFeed,sideFeed=belt||drum||index===4;
    const ammo=Number.isFinite(state.ammo)?state.ammo:-1;
    const empty=ammo===0;
    const raised=pulse(reload,0,.16,.77,1);
    const aim=clamp(ads*(1-raised)*(1-swap));
    const hip=1-aim;
    const view=pulse(inspect,0,.21,.77,1)*hip*(1-raised);
    const admire=view*Math.sin((inspect-.21)*TAU*1.35);
    const look=ramp(-.6,-1.47,state.pitch??0)*hip*(1-raised)*(1-view);
    const walk=clamp(speed)*(1-air);
    const run=sprint*hip*(1-raised)*(1-view);
    const kick=clamp(recoil);
    const shot=(kick>.54&&kick>lastKick+.18)||(lastAmmo>=0&&ammo>=0&&ammo<lastAmmo);
    const previous=elapsed;
    elapsed=shot?0:elapsed+dt;lastKick=kick;
    const chambers=spec.chambers||6;
    if(shot)drumStep=(drumStep+1)%chambers;
    if(ammo>=0&&revolver)drumStep=(spec.capacity-ammo)%chambers;
    lastAmmo=ammo;
    cycle+=dt*(8.9+run*4.8)*(.6+walk*.4);
    moving=lerp(moving,walk,1-Math.exp(-dt*14));
    strafe=lerp(strafe,state.strafe||0,1-Math.exp(-dt*11));
    swingX=lerp(swingX,swayX,1-Math.exp(-dt*14));
    swingY=lerp(swingY,swayY,1-Math.exp(-dt*14));
    const [ox,oy,oz]=idlePos[family];
    const sway=hip*(1-view);
    const bob=moving*(1+run*1.3)*(1-slide);
    const idle=sin(time*1.77);
    const step=sin(cycle);
    const dip=cos(cycle*2+.28);
    const hitPump=pump?pulse(elapsed,.15,.31,.35,.51):0;
    const boltTime=elapsed*spec.rpm/60;
    const cycleAction=ammo<=0||belt;
    const lift=manual?Math.max(pulse(boltTime,.135,.294,.644,.79),spec.fixedBolt?pulse(reload,.072,.114,.884,.927):
      cycleAction?pulse(reload,.793,.825,.901,.935):0):0;
    const draw=manual?Math.max(pulse(boltTime,.255,.432,.521,.69),spec.fixedBolt?pulse(reload,.11,.153,.844,.883):
      cycleAction?pulse(reload,.823,.852,.871,.902):0):0;
    const workGrip=manual?Math.max(pulse(boltTime,.058,.219,.737,.891),
      spec.fixedBolt?Math.max(pulse(reload,0,.071,.153,.194),pulse(reload,.772,.84,.929,.993)):
      cycleAction?pulse(reload,.733,.794,.935,.996):0):0;
    const recover=manual?pulse(boltTime,.042,.169,.695,.919)*(1-raised):0;
    const handCharge=spec.charge||charging[index];
    const strongSide=manual||handCharge?.[0]>0;
    const charge=cycleAction&&!pistol&&!pump&&!manual&&!direct?
      (strongSide?pulse(reload,.757,.831,.902,.979):pulse(reload,.674,.759,.852,.957)):0;
    const supportCharge=handCharge?.[0]<0?charge:0;
    const release=spec.action==='fixed'?pulse(reload,.064,.151,.787,.868):
      cycleAction&&!pistol&&!direct?(shotgun?pulse(reload,.826,.876,.89,.954):
        strongSide?pulse(reload,.833,.869,.881,.916):pulse(reload,.759,.801,.818,.849)):0;
    const work=shotgun?.42*pulse(reload,.083,.22,.647,.805):pulse(reload,.221,.346,.49,.645);
    const bolt=pulse(elapsed,0,.023,.029,pistol?.088:.064);
    const rotary=!!spec.rotary;
    const recoilAmount=rotary?.022:(pistol?.081:family===3?.096:family===4?.046:.038)*
      (revolver?1.55:manual?2.1:spec.heavy?2.61:index===10?1.4:1);
    const long=family===2?clamp((-spec.muzzle-629)/325):0;
    // Push up at the shoulder first, then recover toward the cheek weld.
    const x=ox*hip+sway*(.004*sin(time*1.2)+.009*step*bob-.019*swingX-.009*strafe)+run*.039+
      raised*(bullpup?-.016:pistol?.008:.017)+view*(pistol?-.065:.037)-.012*slide+kick*.005*hip+look*.064-
      .061*recover*hip-.033*belt*raised;
    const y=lerp(oy,-spec.sight*.001,aim)+sway*(.0034*idle+.007*dip*bob+.012*swingY)+
      .012*crouch*hip-.042*run-.022*air*hip+.015*slide*hip+.079*view+.011*admire-
      .012*look+
      raised*(bullpup?.108:pistol?.126:heelFeed?.132:.099)+.011*raised*work+kick*.008*hip-.47*swap+
      .0056*pulse(reload,.631,.654,.659,.702)-.003*pulse(reload,.179,.208,.22,.26)+
      .028*recover*hip-.017*long*hip-.063*raised*topLoad+.023*raised*belt;
    const z=lerp(oz,-spec.adsZ*.001,aim)+sway*(.003*idle+.006*step*bob)+.025*run+
      kick*(rotary?.012-.006*aim:.041-.022*aim)-.069*view+.014*admire-raised*(bullpup?.146:heelFeed?.088:.065)+.065*swap-
      .049*long*hip-.071*long*view-.054*recover*hip-.042*supportCharge;
    const pitch=sway*(.046+.018*step*bob-.047*swingY)+
      kick*recoilAmount*(1-.73*aim)-.126*run-.095*air*hip+.063*view+.074*admire+
      raised*((pistol?.195:.14)+.044*work)+.027*pulse(reload,.621,.653,.662,.731)+.05*hitPump*hip-.87*swap+.064*recover*hip;
    const yaw=sway*((pistol?.127:.096)+.011*step*bob+.058*swingX)+run*.51+
      slide*.19*hip+raised*(pistol?.28:.246)+view*(1.08-.18*long)+.086*admire+.3*swap-.17*recover*hip;
    const roll=sway*(-.062-.021*step*bob-.071*strafe+.043*swingX)+.33*slide*hip-.22*run-
      raised*(topLoad||belt?-.397:pistol?.48:.63)+.051*raised*work+.041*view+.41*admire-.47*swap+.006*kick*hip+
      .49*recover*hip+.81*workGrip*raised+.38*supportCharge+
      (handCharge?.[0]>0&&!belt?.78*charge:0);
    const short=(state.nearWall||0)*hip*(1-view)*(1-raised);
    const cradle=pulse(reload,.002,.192,.745,.999);
    const rear=aftRound?cradle:0,front=frontRound?cradle:0;
    const breakOpen=flipped?cradle:0,clip=spec.action==='fixed'?cradle:0;
    const heavyRig=(index===110?1:0)*hip*(1-view);
    // Shift the receiver to the shooter's right and below the eye line.
    // The sight still interpolates to its exact centre as ADS approaches 1.
    const carry=rotary?hip*(1-view):0,showRotary=rotary?view:0;
    // Roll a front-fed launcher in towards the supporting hand. Rear-fed
    // tubes are shouldered farther out and yawed to expose the breech.
    root.position.set(x+.198*front-.054*breakOpen+.091*rear-.035*heavyRig+carry*(.087-.029*raised)+.148*showRotary,
      y-short*.026+.052*heavyRig+.019*rear-.043*breakOpen-.018*clip-carry*(.068-.032*raised)-.039*showRotary,
      z+short*.052+.227*front-(.234+frame.breech*.798)*rear-.119*breakOpen-.073*clip-.103*heavyRig-.082*carry-.194*showRotary);
    root.rotation.set(pitch-short*.145-.134*front-.164*rear-.064*breakOpen-.016*carry,
      yaw+short*.25+.331*front-(frame.backTube?.711:.845)*rear-.154*breakOpen+.062*carry-.17*showRotary,
      roll-short*.17+.386*front+.128*rear+.53*breakOpen+.362*clip+.034*carry,'YXZ');
    root.updateMatrix();
    if((shot&&!pump&&!manual&&!revolver&&!direct)||(pump&&previous<.285&&elapsed>=.285)||
      (manual&&!shot&&previous*spec.rpm/60<.362&&boltTime>=.362))shells.emit(root,index);
    if(revolver&&lastLoad<.31&&reload>=.31&&reload<.41){
      for(let j=0;j<Math.max(1,spec.capacity-Math.max(0,ammo));j++)shells.emit(root,index,j+1);
    }
    shells.update(dt);
    lastLoad=reload;
    const mag=rig.mag;
    // Right hand stays on the grip unless the mechanism is physically on
    // that side. On bolt rifles it follows the knob through lift and draw.
    const rightWork=manual?workGrip:(handCharge?.[0]>0?charge:0);
    right.quaternion.copy(frame.rearQ);
    coupler.copy(frame.rear);
    if(manual){
      rig.bolt.rotation.z=lift*1.035;
      rig.bolt.position.z=draw*(spec.throw??93)*.001;
      if(spec.handleXYZ)knob.fromArray(spec.handleXYZ).multiplyScalar(.001);
      else knob.set(.062,-.031,((spec.hiltZ??41)+4)*.001);
      knob.applyQuaternion(rig.bolt.quaternion).add(rig.bolt.position);
      orientation(contactQ,-.064,.146,.046+.44*lift);
      right.quaternion.slerp(contactQ,workGrip);
    }else if(revolver){
      rig.bolt.rotation.x=-.46*pulse(elapsed,0,.053,.086,.207)-.39*raised;
      pivot(rig.bolt,-.006,.041);
    }else{
      const hold=pistol&&empty?1-ramp(.702,.769,reload):0;
      rig.bolt.position.z=(spec.throw?spec.throw*.001:pistol?.037:.051)*Math.max(bolt,release,hold);
      if(handCharge){
        knob.fromArray(handCharge).multiplyScalar(.001).add(rig.bolt.position);
        if(handCharge[0]>0)right.quaternion.slerp(orientation(contactQ,-.09,.196,.176),charge);
      }
    }
    if(rightWork>0){
      const releaseArc=sin(PI*rightWork);
      // Interpolate actual wrist positions, not the large offset of the
      // receiver origin from the trigger-hand's local pinch point.
      coupler.lerp(knob,rightWork);
      coupler.x+=.052*releaseArc;
      coupler.z+=.024*releaseArc;
    }
    handPose(right,coupler,frame.strong,'rest',frame.strong==='trigger'?.236*(1-kick):0,
      .372*sin(rightWork*PI),rightWork,.15*rightWork);
    if(rig.pump&&pump)rig.pump.position.z=.094*Math.max(hitPump,release);
    if(rig.pump&&rotary){
      // One barrel pitch per discharge. Retain the specific firing bore
      // through recoil so the flash follows the hole rather than the housing.
      const pitch=TAU/spec.bores,pivotY=spec.rotorY*.001;
      spin=(spin+dt*pitch*spec.rpm/60*(1-ramp(.06,.56,elapsed)))%TAU;
      rig.pump.rotation.z=spin;
      rig.pump.position.set(pivotY*sin(spin),pivotY*(1-cos(spin)),0);
      if(shot||elapsed>.08)firedBore=Math.round(spin/pitch)%spec.bores;
    }
    if(rig.pump&&flipped){
      rig.pump.rotation.x=-.643*pulse(reload,.037,.189,.771,.923);
      pivot(rig.pump,(spec.hingeY??-26)*.001,(spec.hingeZ??-115)*.001);
    }
    if(frame.lid){
      rig.pump.rotation.x=-frame.lid.angle*pulse(reload,.086,.15,.725,.802);
      pivot(rig.pump,frame.lid.y,frame.lid.z);
    }
    const yBore=(spec.muzzleY??(pistol?2:0))*.001;
    muzzle.set(0,yBore,spec.muzzle*.001);boreDir.set(0,0,-1);
    if(rotary&&rig.pump){
      const theta=firedBore*TAU/spec.bores,axis=spec.rotorY*.001,r=yBore-axis;
      muzzle.set(r*sin(theta),axis+r*cos(theta),spec.muzzle*.001);
      muzzle.applyQuaternion(rig.pump.quaternion).add(rig.pump.position);
    }else if(flipped&&rig.pump){
      muzzle.applyQuaternion(rig.pump.quaternion).add(rig.pump.position);
      boreDir.applyQuaternion(rig.pump.quaternion);
    }
    muzzle.applyMatrix4(root.matrix);boreDir.applyQuaternion(root.quaternion).normalize();

    const returnEarly=cycleAction&&strongSide&&!belt;
    let grab=pulse(reload,.007,.159,returnEarly?.641:.674,returnEarly?.775:supportCharge>0?.83:.918);
    let relax=0;
    magNow.copy(frame.anchor);
    if(direct){
      // A loose cartridge, clip, or launcher round is presented along its
      // authored feed axis. For a break action both bullet and gripping
      // fingers are transformed by the open barrel hinge.
      const stage=clamp((reload-.191)/.542);
      const count=spec.action==='fixed'&&!spec.fixedBolt?limit(Math.min(spec.capacity-Math.max(0,ammo),state.stock??12),1,4):1;
      const u=stage===1?1:(stage*count)%1;
      const stay=spec.loadedRound&&(reload===0||stage>.7);
      const take=stay?1:pulse(u,0,.403,.723,1);
      const insert=stay?1:frame.backTube?pulse(u,.294,.687,.731,.993):pulse(u,.387,.696,.718,.989);
      const emptyHand=1-take;
      const reach=spec.loadedRound?ramp(0,.173,reload):1;
      const aligned=frame.backTube?1-pulse(u,.034,.295,.712,.997):1-insert;
      magNow.x+=(frame.feedVector.x*aligned-(frontRound?.069:aftRound?.058:launcher?.119:.067)*emptyHand)*reach;
      magNow.y+=(frame.feedVector.y*aligned-(frontRound?.108:aftRound?.109:launcher?.162:.076)*emptyHand)*reach;
      magNow.z+=(frame.feedVector.z*(1-insert)+(frontRound?.084:aftRound?-.015:.016)*emptyHand)*reach;
      const tilt=emptyHand*reach*(frame.backTube?aligned:1);
      orientation(mag.quaternion,-.21*tilt,.15*tilt,-.28*tilt);
      if(flipped&&rig.pump){
        magNow.applyQuaternion(rig.pump.quaternion).add(rig.pump.position);
        mag.quaternion.premultiply(rig.pump.quaternion);
      }
      mag.position.copy(magNow).sub(gripPivot.copy(frame.anchor).applyQuaternion(mag.quaternion));
      mag.visible=stay?(reload>0||!empty):stage>0&&stage<1&&u>.035&&u<.726&&
        (!frame.backTube||magNow.z>frame.breech+.021);
      if(frame.backTube)magNow.z=Math.max(magNow.z,frame.breech+.021);
      if(frame.roundGrip)magNow.add(gripPivot.set(0,frame.roundGrip,0).applyQuaternion(mag.quaternion));
      contactQ.multiplyQuaternions(mag.quaternion,frame.seatQ);
      grab=frame.backTube?pulse(reload,.023,.193,.561,.887):pulse(reload,.074,.182,.736,.928);
      // Keep the V4 fingertips on the round through the final visible feed
      // sample. The receiver then occludes it and the fingers can open.
      relax=spec.loadedRound?0:.57*pulse(u,fieldKit ? .726 : .716,.817,.841,1);
    }else if(shotgun){
      const stage=clamp((reload-.112)/.65);
      const missing=Math.max(1,Math.min(spec.capacity-Math.max(0,ammo),state.stock??spec.capacity));
      // For deep tubes the off hand fetches two shells in one pass. The
      // forward round goes in first, then the second is pressed past the
      // gate. This keeps the wrist at a plausible speed even on a KSG.
      const count=ammo<0?4:missing;
      const strokes=count>5?Math.ceil(count*.5):count;
      const cycle=stage*strokes,u=stage===1?1:cycle%1;
      const pair=count>5&&Math.floor(cycle)<Math.floor(count*.5);
      const align=pulse(u,.023,.417,.687,.9999);
      const feed=pulse(u,.411,.679,.704,.943);
      const away=1-align;
      carryMag(mag,frame.anchor,-.077*away,-.018-.069*away+.017*feed,
        .023+.012*away-.059*feed,-.25*away,.12*away,-.245*away);
      mag.visible=stage>0&&stage<1&&u>.024&&u<.698;
      showSpent(spent,rig,mag.visible&&pair&&u<.472);
      if(spent.visible){
        const push=ramp(.2,.449,u);
        carryMag(spent,frame.anchor,-.077*away-.018*(1-push),-.003-.069*away+.004*push,
          .005+.012*away-.044*push,-.25*away,.12*away,-.245*away);
      }
      relax=.47*pulse(u,fieldKit ? .698 : .693,.801,.819,1);
      grab=pulse(reload,.006,.107,.762,.941);
      magNow.applyQuaternion(mag.quaternion).add(mag.position);
      contactQ.multiplyQuaternions(mag.quaternion,frame.seatQ);
    }else if(revolver){
      const open=pulse(reload,.084,.216,.763,.872);
      const rotating=drumStep-1+ramp(0,.073,elapsed);
      mag.rotation.z=rotating*TAU/chambers+open*TAU*ramp(.217,.478,reload);
      const theta=open*1.69;
      const dx=.0255*(cos(theta)-1)-.04*sin(theta);
      const dy=.04*(cos(theta)-1)+.0255*sin(theta);
      pivot(mag,spec.cylinderY*.001,spec.cylinderZ*.001,dx,dy,.011*pulse(reload,.19,.31,.36,.45));
      rig.pump.rotation.z=theta;
      rig.pump.position.set(.0255*(cos(theta)-1)-.051*sin(theta),.051*(cos(theta)-1)+.0255*sin(theta),0);
      rig.holes.visible=reload>=.31&&reload<.64;
      const loading=pulse(reload,.32,.421,.703,.767);
      const align=pulse(reload,.426,.551,.698,.755);
      const seat=pulse(reload,.541,.627,.65,.702);
      rig.loader.visible=reload>.418&&reload<.709;
      rig.loader.rotation.z=-mag.rotation.z;
      coupler.set(-.072*(1-align),-.211*(1-align),.074-.096*seat).applyQuaternion(rig.loader.quaternion);
      pivot(rig.loader,-.011,0,coupler.x,coupler.y,coupler.z);
      magNow.applyQuaternion(mag.quaternion).add(mag.position);
      magNow.x-=.019;magNow.z+=.029;
      const handle=coupler.set(0,-.011,.024).applyQuaternion(rig.loader.quaternion).add(rig.loader.position)
        .applyQuaternion(mag.quaternion).add(mag.position);
      magNow.lerp(handle,loading);
      contactQ.copy(frame.seatQ);
      grab=pulse(reload,.002,.109,.826,.962);
      relax=.33*sin(loading*PI);
    }else{
      exchange(mag,spent,rig,reload,frame,topLoad,helix,belt,drum,heelFeed,bullpup,ammo>0);
      magNow.applyQuaternion(mag.quaternion).add(mag.position);
      contactQ.multiplyQuaternions(mag.quaternion,frame.seatQ);
      relax=ammo>0?.54*pulse(reload,.376,.402,.41,.441):.82*pulse(reload,.322,.364,.383,.433);
    }
    if(frame.rimGrip)magNow.add(gripPivot.copy(frame.rimGrip).applyQuaternion(mag.quaternion));
    const transition=sin(grab*PI);
    coupler.copy(frame.hold);
    if(pump)coupler.z+=rig.pump.position.z;
    if(flipped&&rig.pump)coupler.applyQuaternion(rig.pump.quaternion).add(rig.pump.position);
    coupler.lerp(magNow,grab);
    coupler.x-=transition*(bullpup?.153:topLoad?.116:heelFeed?.102:.088);
    coupler.y+=transition*(topLoad?.057:heelFeed?-.061:-.068);
    coupler.z+=transition*(bullpup?-.046:.023);
    left.quaternion.copy(frame.holdQ);
    if(flipped&&rig.pump)left.quaternion.premultiply(rig.pump.quaternion);
    left.quaternion.slerp(contactQ,grab);
    if(supportCharge>0){
      const clear=sin(PI*supportCharge);
      coupler.lerp(knob,supportCharge);
      coupler.x-=.074*clear;
      coupler.y-=.013*clear;
      orientation(contactQ,.075,-.118,-.112);
      left.quaternion.slerp(contactQ,supportCharge);
    }
    let latch=0;
    if(frame.lid){
      latch=Math.max(pulse(reload,.013,.086,.15,.21),pulse(reload,.654,.72,.804,.873));
      if(latch>0){
        knob.set(frame.lid.x,frame.lid.y+.014,frame.lid.latch).applyQuaternion(rig.pump.quaternion).add(rig.pump.position);
        coupler.lerp(knob,latch);
        coupler.x-=.07*sin(latch*PI);
        orientation(contactQ,.11-.2*rig.pump.rotation.x,-.117,-.159);
        left.quaternion.slerp(contactQ,latch);
      }
    }
    const loose=Math.max(relax,.587*transition*(1-supportCharge)*(1-latch),.368*sin(PI*supportCharge));
    const torque=(frame.support==='vertical'?.21:.04)*(1-grab)+grab*(topLoad?-.6:.144)-.19*supportCharge;
    handPose(left,coupler,frame.support,frame.pose,grab,loose,Math.max(latch,supportCharge),torque);
    aimForearm(root,left,-1,Math.max(raised,view));
    aimForearm(root,right,1,Math.max(raised,workGrip,view));
    dot.material.uniforms.focus.value=.18+.82*ramp(.54,1,aim);
    root.visible=!(dmr&&aim>.823);
    scope.visible=dmr&&aim>.733;
    if(scope.visible){
      scope.material.uniforms.focus.value=ramp(.733,.835,aim);
      scope.material.uniforms.jump.value=kick;
    }
  }
  set(0,0);update(0);
  return {set,update,muzzle,boreDir,root,dispose(){
    root.removeFromParent();scope.removeFromParent();shells.dispose();
    material.dispose();
    if(handMaterial!==material)handMaterial.dispose();
    for(const obj of [scope,dot]){obj.geometry.dispose();obj.material.dispose();}
  }};
}

// First- and third-person rigs share the exact grip offsets and magazine path.
export {gripFrame,releasedCopy,exchange,showSpent,pivot,carryMag,charging,directLoad};
