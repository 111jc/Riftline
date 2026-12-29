// Counterbalance a carried object from the stance up. These layers work in
// the +Z-forward bone space before weapon IK, so the two grip anchors move
// with the ribcage. Each sample is absolute, including backwards scrubbing.
import {Quaternion,Vector3,Euler} from 'three';
import {RAD,ease,clamp,relative} from './motion-ik.js';

const V=()=>new Vector3(),Q=()=>new Quaternion();
const angle=new Euler(),rotation=Q(),inv=Q();
const pulse=(t,a,b,c,d)=>ease(a,b,t)*(1-ease(c,d,t));
const {sin,cos,PI,min,max,atan2,hypot,sqrt}=Math;
function local(b,pitch,yaw,roll){
  rotation.setFromEuler(angle.set(pitch*RAD,yaw*RAD,roll*RAD,'YXZ'));
  b.quaternion.multiply(rotation);
}

// Solve in the existing knee plane. An axis reconstructed from scratch can
// change the thigh's twist even during a 1 mm transfer. Transport the old
// directions instead. Foot and toe stay in the original contact frame.
const feet=[0,1].map(()=>({hip:V(),knee:V(),ankle:V(),upper:V(),lower:V(),a:Q(),b:Q(),c:Q()}));
const reach=V(),pole=V(),end=V(),joint=V(),swing=Q(),parent=Q();
function shiftWeight(ik,x,y,z,pitch,yaw,roll){
  const {Hips}=ik.b;
  if(Math.abs(x)+Math.abs(y)+Math.abs(z)+Math.abs(pitch)+Math.abs(yaw)+Math.abs(roll)<1e-7)return;
  for(let i=0;i<2;i++){
    const c=ik.legs[i],f=feet[i];
    relative(c.base,f.hip,f.a);relative(c.mid,f.knee,f.b);relative(c.tip,f.ankle,f.c);
    f.upper.subVectors(f.knee,f.hip).normalize();
    f.lower.subVectors(f.ankle,f.knee).normalize();
  }
  Hips.position.x+=x;Hips.position.y+=y;Hips.position.z+=z;
  local(Hips,pitch,yaw,roll);
  for(let i=0;i<2;i++){
    const c=ik.legs[i],f=feet[i];
    relative(c.base,end,rotation);reach.subVectors(end,f.ankle);
    const lim=sqrt(max(.025,(c.len1+c.len2-.0004)**2-reach.x**2-reach.z**2));
    Hips.position.y-=max(0,reach.y-lim);
  }
  relative(Hips,end,parent);
  for(let i=0;i<2;i++){
    const c=ik.legs[i],f=feet[i];
    relative(c.base,f.hip,rotation);
    reach.subVectors(f.ankle,f.hip);
    const d=max(.01,reach.length());
    reach.divideScalar(d);
    const along=(d*d+c.len1*c.len1-c.len2*c.len2)/(2*d);
    pole.subVectors(f.knee,f.hip);
    pole.addScaledVector(reach,-pole.dot(reach));
    if(pole.lengthSq()<1e-7){
      pole.set(.18*c.s,0,1);pole.addScaledVector(reach,-pole.dot(reach));
    }
    joint.copy(reach).multiplyScalar(along).addScaledVector(pole.normalize(),sqrt(max(0,c.len1*c.len1-along*along)));
    end.copy(joint).add(f.hip);
    f.a.premultiply(swing.setFromUnitVectors(f.upper,joint.normalize()));
    f.b.premultiply(swing.setFromUnitVectors(f.lower,end.subVectors(f.ankle,end).normalize()));
    c.base.quaternion.multiplyQuaternions(inv.copy(parent).invert(),f.a);
    c.mid.quaternion.multiplyQuaternions(inv.copy(f.a).invert(),f.b);
    c.tip.quaternion.multiplyQuaternions(inv.copy(f.b).invert(),f.c);
    c.patella.quaternion.identity().slerp(c.mid.quaternion,.5);
  }
  ik.refreshLegs();
}

export function respondBody(ik,p,s={}){
  if(s.sourceMotion)return;
  const n=p.name,b=ik.b,t=p.phase;
  const standing=1-ease(.06,.85,p.prone||s.prone||0);
  const feetFree=p.move||p.base.includes('Walk')||p.base.includes('Run');
  const stance=standing*(feetFree?0:1-ease(.12,.79,p.crouch||s.crouch||0));
  const load=standing*(feetFree?.60:1);
  let transfer=0,yielding=0,counter=0,flex=0,turn=0,bank=0,draw=0,spread=0;
  let look=0,wrist=.36,down=0;
  if(n==='Rifle_Ready'){
    const low=1-pulse(t,.145,.341,.718,.912);
    const drift=sin(t*2*PI-.74);
    const lift=pulse(t,.108,.184,.207,.29);
    const catchGun=pulse(t,.703,.815,.868,.974);
    const manual=p.explicit||s.display;
    // At rest scan ahead. On lowering, look across the receiver.
    look=manual?max(pulse(t,.687,.82,.931,1),.34*pulse(t,0,.048,.082,.173)):
      Number.isFinite(p.lowering)?.72*pulse(p.lowering,.02,.44,.64,1):0;
    transfer=.023*low-.008*lift+.004*drift;
    yielding=.012*low+.012*catchGun+.016*lift;
    counter=-.024*low-.008*lift;
    flex=-4.7*low+3.4*catchGun+1.36*lift;
    turn=6.1*low-1.3*lift;bank=-2.4*low+.9*catchGun;
    draw=-4.3*low+2.1*lift;spread=3.4*low;
    down=low;wrist=.58;
  }
  else if(n==='Reload'){
    const present=pulse(t,0,.215,.792,.977);
    const fetch=pulse(t,.19,.407,.43,.585);
    const seat=pulse(t,.481,.615,.654,.729);
    const charge=pulse(t,.694,.805,.812,.96);
    transfer=-.016*present+.032*fetch+.013*charge;
    yielding=.016*present+.018*fetch+.010*charge;
    counter=-.023*present-.008*fetch+.011*seat;
    flex=2.6*present+5.8*fetch-2.7*seat+1.6*charge;
    turn=-2.1*present+6.7*fetch-3.2*seat+1.5*charge;
    bank=1.8*present-4.4*fetch+2.2*seat;
    draw=.8*present+3.4*seat-1.4*charge;spread=3.1*fetch-2.0*seat;
    look=pulse(t,.008,.136,.776,.95);wrist=.25+.32*fetch;
  }else if(n==='Switch'||n==='Inspect'){
    const swap=n==='Switch';
    const w=swap?pulse(t,.009,.392,.533,.985):pulse(t,.007,.234,.813,.981);
    const turnOver=swap?pulse(t,.25,.52,.573,.86):sin((t-.18)*2*PI)*w;
    transfer=swap?-.03*w+.014*turnOver:.018*w-.01*turnOver;
    yielding=(swap?.032:.016)*w+.008*turnOver;
    counter=-.019*w;
    flex=(swap?2.3:3.9)*w+2.0*turnOver;
    turn=(swap?-1.8:1.6)*w+3.9*turnOver;
    bank=2.1*w-2.4*turnOver;
    draw=-3.2*w;spread=1.8*turnOver;
    look=swap?pulse(t,0,.29,.582,.895):pulse(t,.003,.159,.814,.949);
    wrist=swap?.24:.48;
  }
  else if(n==='Heal'){
    const reach=pulse(t,.043,.29,.72,.95),bind=sin(t*4*PI)*reach;
    counter=-.03*reach;yielding=.031*reach;
    transfer=.019*reach+.007*bind;
    flex=6.5*reach+1.1*bind;turn=3.7*reach;bank=-2.3*reach;
    look=pulse(t,.016,.17,.731,.91);wrist=.73;
  }else if(n==='Melee'||n==='MeleeHeavy'||n==='Punch'){
    const heavy=n==='MeleeHeavy';
    const wind=pulse(t,0,.21,.237,.41),hit=pulse(t,.19,.454,.51,.91);
    const side=p.meleeSide===-1?-1:1;
    const effort=heavy?1.14:.91;
    yielding=effort*(.021*wind+.036*hit);
    counter=effort*(-.029*wind+.047*hit);transfer=side*(.017*wind-.026*hit);
    flex=1.7*wind+2.8*hit;bank=side*1.91*(wind-hit);
    turn=side*effort*(-4.2*wind+6.7*hit);
  }else return;

  shiftWeight(ik,transfer*stance,-yielding*stance,counter*stance,
    .17*flex*stance,.27*turn*stance,.31*bank*stance);
  local(b.Spine,flex*.4*load,turn*.35*load,bank*.33*load);
  local(b.Chest,flex*.43*load,turn*.38*load,bank*.36*load);
  if(draw||spread){
    local(b.ClavicleR,0,-spread*.77*load,(-draw+.23*bank)*load);
    local(b.ClavicleL,0,spread*load,(draw+.36*bank)*load);
  }
  p.lookAtHands=look*load;
  p.lookLeft=wrist;p.lowCarry=down*load;
}

const eye=V(),right=V(),left=V(),target=V(),world=Q(),aim=Q(),delta=Q(),part=Q();
const neutral=new Quaternion();
// Follow the actual support hand after the stock, magazine and left-hand IK
// have settled. The neck carries part of the turn, without dragging the gun.
export function attendToHands(rig,p){
  const w=p.lookAtHands||0,low=p.lowCarry||0;
  if(w+low<1e-5)return;
  const b=rig.bones;
  relative(b.Head,target,world);
  eye.set(0,.087,.065).applyQuaternion(world).add(target);
  relative(b.HandR,right,inv);relative(b.HandL,left,inv);
  target.copy(right).lerp(left,p.lookLeft).sub(eye);
  const yaw=clamp(atan2(target.x,max(.116,target.z)),-.37,.417);
  const pitch=clamp(atan2(-target.y,hypot(target.x,target.z)),.13,.85);
  angle.setFromQuaternion(world,'YXZ');
  angle.x+=(5.6*RAD-angle.x)*low;
  angle.z*=1-.82*low;
  angle.y*=1-.7*low;
  angle.x+=(pitch*.76-angle.x)*w;
  angle.y+=(yaw*.72-angle.y)*w;
  angle.z*=1-.87*w;
  aim.setFromEuler(angle);
  delta.multiplyQuaternions(aim,inv.copy(world).invert());
  relative(b.Chest,right,parent);
  part.copy(neutral).slerp(delta,.39);
  b.Neck.quaternion.premultiply(rotation.copy(parent).invert().multiply(part).multiply(parent));
  relative(b.Neck,right,parent);
  b.Head.quaternion.multiplyQuaternions(parent.invert(),aim);
  p.gazeX=clamp((yaw-angle.y)*.53,-.071,.071)*w;
  p.gazeY=clamp((angle.x-pitch)*.49,-.119,.058)*w;
}
