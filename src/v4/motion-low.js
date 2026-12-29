import {Quaternion,Vector3} from 'three';
import {TAU,clamp,ease,loop,mix,sides,relative} from './motion-ik.js';
import {ARMS,PROP,UPPER} from './motion-sampler.js';
const v=()=>new Vector3(),tmp=v(),q=new Quaternion(),shoulder=v(),hip=v(),ray=v(),up=v(),lateral=v();
const {sin,cos,sqrt,PI}=Math;
const pulse=(t,a,b,c,d)=>ease(a,b,t)*(1-ease(c,d,t));

// A cubic step with constant velocity under load and C1 swing boundaries.
const stepPath=(u,hold)=>hold*.5-u+ease(hold,1,u);
function shoulderCenter(b){
  relative(b.UpperArmR,shoulder,q);
  relative(b.UpperArmL,tmp,q);
  return shoulder.add(tmp).multiplyScalar(.5);
}
function lowPole(c,x,y,z,kneeY){
  relative(c.base,hip,q);
  ray.set(x,y,z).sub(hip);
  const d=clamp(ray.length(),.08,c.len1+c.len2-.0001);
  ray.normalize();
  const along=(c.len1*c.len1-c.len2*c.len2+d*d)/(2*d);
  const radius=sqrt(Math.max(1e-8,c.len1*c.len1-along*along));
  up.set(0,1,0).addScaledVector(ray,-ray.y).normalize();
  lateral.set(-ray.z,0,ray.x).normalize().multiplyScalar(c.arm?-c.s:c.s);
  const h=clamp((kneeY-hip.y-ray.y*along)/Math.max(.0001,radius*up.y),-.984,.984);
  return up.multiplyScalar(h).addScaledVector(lateral,sqrt(1-h*h));
}

// Head height sampled from the baked Prone trajectory in 5% increments.
// The original drop takes 2.4 seconds while the game lowers its eye within
// 358 ms, sometimes starting from a crouch. Retiming by travelled height
// avoids replaying the standing lead-in under an already low ceiling.
const drop=[1.662,1.591,1.496,1.347,1.171,1.011,.862,.706,.579,.522,.482,.448,.421,.401,.384,.376];
function pronePhase(eye,prone){
  let i=0;
  while(i<drop.length-2&&eye<drop[i+1])i++;
  const t=.05*(i+clamp((drop[i]-eye)/(drop[i]-drop[i+1])));
  return mix(t,1,ease(.568,.427,eye)*ease(.35,.984,prone));
}
export function createLowPoses(ik,tracks,rig){
  const heavy=rig.entry?.id==='V4OP05'||rig.entry?.id==='OP05'||rig.entry?.id==='OP07';
  const {sample}=tracks,{b}=ik;
  function rifleLow(phase,fold,roll=0,drift=0){
    sample('Rifle_Aim',phase,ARMS|PROP);
    const center=shoulderCenter(b),turn=pulse(phase,.03,.27,.55,.78);
    // Clear the magazine, helmet and elbows while the chest comes down.
    ik.carbine(center.x-.112-.036*fold-.059*turn+drift,Math.max(.331,center.y+.078-.038*turn),
      center.z+.141-.046*fold+.025*turn,-.6-4*turn,1.35+12*turn+(heavy?9*fold:0),roll+turn*4);
  }
  function prone(p){
    const up=p.base.endsWith('GetUp'),armed=p.base.startsWith('Rifle_');
    const u=p.basePhase;
    // Push with the palms, unweight the rear knee, then stand.
    const t=p.physical&&Number.isFinite(p.eye)?pronePhase(p.eye,p.prone):up?1-(.56*u+.44*ease(.075,.84,u)):u;
    p.sourcePhase=t;
    sample('Prone',t);
    const stand=1-ease(0,.27,t);
    if(stand>0&&armed)sample('Rifle_Aim',up?1-u:u,UPPER,stand);
    if(up){
      const push=pulse(u,.055,.22,.34,.56);
      b.Chest.rotateX(-.09*push);
      b.Neck.rotateX(.05*push);
      b.Spine.rotateY(.072*push);
    }
    if(armed)rifleLow(t,ease(.08,.75,t));
    ik.refreshArms();ik.refreshLegs();
  }
  function crawl(p){
    const u=p.basePhase,a=TAU*u,armed=p.base.startsWith('Rifle_');
    const stride=.68,hold=.49,fwd=p.forward||0,side=p.strafe||0;
    const direction=fwd<-.2?-1:1;
    sample('Prone',.88);
    const sway=sin(a-.35),lift=sin(2*a-.9);
    ik.rootPose(.025*sway,.174+.011*lift,.079+.016*sin(2*a),76-2*lift,
      (armed?-4:0)-6*sway,4*sin(a),7*sway,80,4.2*sway,armed?8:17,1.5*sway,-3*sway,5);

    for(const s of sides){
      const step=loop(u+(s>0?.5:0));
      const swing=clamp((step-hold)/(1-hold));
      const arc=sin(PI*swing)**2;
      const forward=stepPath(step,hold)*stride*direction;
      const tuck=clamp(.5+forward/(stride*hold));
      const x=s*(.277+.158*tuck+.058*arc)-.105*side*forward;
      const z=-.546+forward;
      const pitch=132-34*tuck-14*arc;
      const floor=.0006+.059*arc;
      const pole=lowPole(ik.legs[s<0?0:1],x,.15+floor,z,.105+.014*arc);
      ik.step(s,x,z,floor,pitch,-s*(11+7*tuck),s*7*tuck,0,pole.x,pole.y,pole.z);
      if(!armed){
        const reach=loop(step+.5),swingHand=clamp((reach-hold)/(1-hold));
        const arch=sin(PI*swingHand)**2;
        const stroke=stepPath(reach,hold)*.52*direction;
        const handX=s*(.268+.089*arch),handY=.053+.094*arch,handZ=.887+stroke;
        const guide=lowPole(ik.arms[s<0?0:1],handX,handY,handZ,.086+.032*arch);
        // Forearms sweep away from the rig as the opposite knee comes up.
        ik.arm(s,handX,handY,handZ,guide.x,guide.y,guide.z,-s*.39,-.1,1,0,s,0,.055+.115*arch);
      }
    }
    if(armed)rifleLow(.93,1,9+4*sin(a),.02*sway);
    ik.refreshArms();ik.refreshLegs();
  }

  function crouchWalk(p){
    const u=p.basePhase,a=TAU*u,armed=p.base.startsWith('Rifle_');
    const stride=p.stride||1.02,hold=p.support||.57,side=p.strafe||0,front=p.forward??1;
    const sway=sin(a-.26),rock=cos(2*a-.32);
    sample(armed?'Rifle_Aim':'Walk',u);
    ik.rootPose(.042*sway,.488+.021*rock,-.074+.014*sin(2*a),
      30+1.9*rock,(armed?-8:0)+4*sin(a-1.24),-4*sway,-7*sin(a-1.24),13,3.6*sway,
      armed?12:6,-2*sway,(armed?11:0)-1.65*sway,armed?12:3);
    for(const s of sides){
      const step=loop(u+(s<0?.5:0));
      const swing=clamp((step-hold)/(1-hold)),arch=sin(PI*swing)**2;
      const d=stepPath(step,hold)*stride;
      const span=.18+.15*Math.abs(side);
      const x=s*(span+.041*arch)-d*side;
      const z=.086+d*front+.064*s*Math.abs(side);
      const pitch=arch*(8+24*cos(swing*PI));
      ik.step(s,x,z,.087*arch,pitch,9*s-10*side,s*5*arch,
        Math.max(0,pitch)*.55,s*(.24+.17*arch)-.12*side,.09,1);
      if(!armed){
        ik.arm(s,x*.18+.296*s,.769+.048*s*sway,.472-.24*d,.95*s,-.63,-.27,
          -.25*s,.08,1,.9,s*.33,s*.15,.36);
      }
    }
    if(armed){
      const center=shoulderCenter(b);
      ik.carbine(center.x-.112,center.y+.079,center.z+.141,-1+.8*rock,1.35,1.8*sway);
    }
    ik.refreshArms();ik.refreshLegs();
  }
  return {prone,crawl,crouchWalk};
}
