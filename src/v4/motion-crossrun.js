import {Vector3,Quaternion} from 'three';
import {RAD,TAU,clamp,ease,loop,bootOrientation,ankleHeight} from './motion-ik.js';

const {sin,cos,sqrt,PI}=Math;
const pos=new Vector3(),toe=new Vector3(),Y=new Vector3(0,1,0),q=new Quaternion();
function slot(s){return {s,p:new Vector3(),k:new Vector3(),foot:new Quaternion(),tip:new Quaternion()}}
function pulse(t,a,b,c,d){return ease(a,b,t)*(1-ease(c,d,t))}
function strideOffset(u,hold,length){
  if(u<hold)return (hold*.5-u)*length;
  const t=(u-hold)/(1-hold),v=1-t;
  return length*(hold*(ease(0,1,t)-.5)+(1-hold)*t*v*(t**4-v**4));
}
function anklePath(f,t,side,hold,length,effort){
  const {s,foot,tip,p,k}=f;
  const lead=side?s===side:s===1;
  const u=loop(t+(lead?0:.5)),load=clamp(u/hold);
  const swing=clamp((u-hold)/(1-hold)),arch=sin(PI*swing)**2;
  const stride=strideOffset(u,hold,length);
  // Lead boot opens in the travel direction. The other carries on a
  // staggered fore/aft line so the insteps do not knock together.
  let pitch,yaw,roll,bend,lift;

  if(side){
    const open=lead?1:.79,wide=.322+.036*effort;
    p.set(s*(wide+.022*arch)+side*stride,0,(lead?.086:-.092)+.073*arch);
    pitch=open*(-8*(1-ease(0,.187,load))+27*ease(.51,1,load)-35*ease(.206,.904,swing));
    yaw=s*(lead?21:9)+side*(5+7*arch);
    roll=s*open*(4.5*(1-ease(0,.22,load))+6*ease(.6,1,load)+9*arch-1.5*ease(.57,1,swing));
    bend=Math.max(0,pitch)*(.79-.51*ease(0,.34,swing));
    lift=(lead?1:.88)*(.116+.059*effort)*arch;
    k.set(s*.296+.34*side,.045,1);
  }else{
    p.set(s*(.117+.031*arch),0,-stride+.013+.041*arch);
    pitch=18*(1-ease(0,.23,load))-10*ease(.631,1,load)+
      41*pulse(swing,.04,.44,.61,.975)+28*ease(.673,1,swing);
    yaw=s*(9+5*arch);roll=s*2.3*arch;
    bend=Math.max(0,pitch)*(.86-.74*arch);
    lift=(.184+.073*effort)*arch;
    k.set(s*.161,.028,1);
  }
  bootOrientation(foot,tip,pitch,yaw,roll,bend);
  const lock=1-pulse(swing,0,.218,.78,1);
  q.setFromAxisAngle(Y,yaw*RAD);
  if(pitch<0){
    pos.set(0,-.104,-.08).applyQuaternion(q)
      .sub(toe.set(0,-.104,-.08).applyQuaternion(foot));
  }else{
    pos.set(0,-.104,.197).applyQuaternion(q)
      .sub(toe.set(0,-.067,.116).applyQuaternion(foot))
      .sub(toe.set(0,-.037,.081).applyQuaternion(tip));
  }
  p.addScaledVector(pos,lock);
  p.y=ankleHeight(s,foot,tip)+lift;
}

export function createCrossRun(ik){
  const feet=[slot(-1),slot(1)],{b}=ik;
  return function crossRun(p){
    const name=p.base,t=p.basePhase,armed=name.startsWith('Rifle_');
    const side=name.endsWith('Left')?1:name.endsWith('Right')?-1:0;
    const speed=p.speed??(side?3.4:3.72),effort=ease(1.3,5.8,speed);
    const a=TAU*t,hold=p.support;
    const cycle=loop(t*2)/2;
    const impact=sin(PI*clamp(cycle/hold))**2;
    const flight=sin(PI*clamp((cycle-hold)/(.5-hold)))**2;
    const beat=sin(a-.17),push=sin(a-.67);
    const x=side?side*(.063*cos(a-.36)+.015*beat):.031*beat;
    const h=(side?.845:.908)-(armed?.016:0)-(.033+.01*effort)*impact+(.038+.021*effort)*flight;
    b.Hips.position.set(x,h,.006*sin(2*a-.28));
    b.Hips.rotateY((side?-.087*side:-.104)*push);
    b.Hips.rotateZ(.023*sin(a+.141));
    b.Spine.rotateX((side?.069:.062)+.058*impact-.016*flight);
    b.Spine.rotateY(-.057*push);
    b.Chest.rotateX(.024*impact);
    b.Chest.rotateZ(-.043*side+.02*beat);
    b.Neck.rotateX(-.035-.029*impact);
    b.Head.rotateX(-.025+.012*sin(2*a+.14));
    b.Head.rotateZ(.022*side);
    for(const [i,f] of feet.entries()){
      anklePath(f,t,side,hold,p.stride,effort);
      const chain=ik.legs[i];
      pos.copy(chain.base.position).applyQuaternion(b.Hips.quaternion);
      const dx=f.p.x-pos.x-x,dz=f.p.z-pos.z-b.Hips.position.z;
      const cap=f.p.y-pos.y+sqrt(Math.max(.12,.857**2-dx*dx-dz*dz));
      b.Hips.position.y=Math.min(b.Hips.position.y,cap);
    }

    for(const f of feet){
      ik.plant(f.s,f.p,f.k,f.foot,f.tip);
      const s=f.s,id=s<0?'R':'L';
      b['Clavicle'+id].rotateZ(s*(.023*impact+.018*push));
      if(!armed){
        b['UpperArm'+id].rotateX(s*.083*sin(a+.27));
        b['Forearm'+id].rotateX(-.05*s*sin(a-.23));
      }
    }
    if(armed){
      b.Carbine.position.y+=.009*sin(2*a-.38)-.007*impact;
      b.Carbine.rotateX(.032*impact-.017*flight);
      b.Carbine.rotateZ(.034*push);
    }
    ik.refreshArms();ik.refreshLegs();
  };
}
