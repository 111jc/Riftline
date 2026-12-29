import {Euler,Matrix4,Quaternion,Vector3} from 'three';
import {BOOT_SOLES} from './motion-sole.js';

// All procedural targets are in the source skeleton's frame, metres, +Z
// forward, +X on the character's left. No parent/world matrix is changed.
export const RAD=Math.PI/180, TAU=Math.PI*2;
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=x=>x*x*(3-2*x);
export const ease=(a,b,t)=>smooth(clamp((t-a)/(b-a)));
export const invSmooth=x=>.5-Math.sin(Math.asin(1-2*clamp(x))/3);
export const mix=(a,b,t)=>a+(b-a)*t;
export const loop=t=>t-Math.floor(t);
export const sides=[-1,1];
const V=()=>new Vector3(),Q=()=>new Quaternion();
const X=new Vector3(1,0,0),Z=new Vector3(0,0,1);
const rx=new Euler();
const eul=(q,pitch=0,yaw=0,roll=0,order='YXZ')=>q.setFromEuler(rx.set(pitch*RAD,yaw*RAD,roll*RAD,order));
const px=V(),py=V(),pz=V(),basis=new Matrix4();
function orient(q,axis,pole){
  py.copy(axis).normalize();
  px.crossVectors(py,pole);
  if(px.lengthSq()<1e-10)px.crossVectors(py,Math.abs(py.z)<.98?Z:X);
  px.normalize();pz.crossVectors(px,py);
  return q.setFromRotationMatrix(basis.makeBasis(px,py,pz));
}
export function relative(node,p,q){
  p.copy(node.position);q.copy(node.quaternion);
  let parent=node.parent;
  while(parent?.isBone){
    p.applyQuaternion(parent.quaternion).add(parent.position);
    q.premultiply(parent.quaternion);
    parent=parent.parent;
  }
  return p;
}
function rotation(node,q){
  q.copy(node.quaternion);
  let parent=node.parent;
  while(parent?.isBone){
    q.premultiply(parent.quaternion);
    parent=parent.parent;
  }
  return q;
}
const limbAxis=[new Vector3(Math.sin(38*RAD),Math.cos(38*RAD),0),
  new Vector3(-Math.sin(38*RAD),Math.cos(38*RAD),0)];
const fingers=['Index','Middle','Ring','Pinky','Thumb'];
function chain(b,s,arm){
  const side=s<0?'R':'L';
  const base=b[(arm?'UpperArm':'Thigh')+side],mid=b[(arm?'Forearm':'Shin')+side],tip=b[(arm?'Hand':'Foot')+side];
  const back=orient(Q(),V().copy(mid.position).negate(),Z).invert();
  const fore=orient(Q(),V().copy(tip.position).negate(),Z).invert();
  const links={base,mid,tip,back,fore,len1:mid.position.length(),len2:tip.position.length(),s,arm};
  if(arm){
    links.axis=limbAxis[s<0?0:1];links.twist=b['SleeveTwist'+side];
    links.ab=eul(Q(),0,0,38*s);links.inv=links.ab.clone().invert();
    links.fingers=fingers.map(name=>[1,2,3].map(n=>b[name+n+side]));
  }else{links.patella=b['Patella'+side];links.toe=b['Toe'+side]}
  return links;
}

// Analytical two-link solve with the same hinge frames as the source rig.
// The forearm, shin and parent links retain their authored lengths. The pole
// lives in the character frame; it never spins with the wrist or the muzzle.
const origin=V(),direction=V(),sideVector=V(),upper=V(),lower=V(),bend=V();
const parentQ=Q(),jointQ=Q(),endQ=Q(),tempQ=Q();
function linkOrientation(q,segment){
  // Both links share one hinge normal, even when an extreme fold puts
  // the elbow/knee behind the root of the limb. Using a projected pole
  // separately on each segment would flip the frame at this boundary.
  px.copy(bend);
  py.copy(segment).normalize().negate();
  pz.crossVectors(px,py);
  return q.setFromRotationMatrix(basis.makeBasis(px,py,pz));
}
function solve(c,target,pole,weight=1){
  const {base,mid,tip,len1:a,len2:b}=c;
  relative(base,origin,parentQ);
  rotation(base.parent,parentQ);
  direction.subVectors(target,origin);
  const d=direction.length();
  if(d<1e-8)direction.set(0,-1,0);else direction.multiplyScalar(1/d);
  const span=clamp(d,Math.abs(a-b)+.012,a+b-.00008);
  sideVector.copy(pole).addScaledVector(direction,-direction.dot(pole));
  if(sideVector.lengthSq()<1e-8){
    sideVector.set(c.s,0,0).addScaledVector(direction,-direction.x*c.s);
    if(sideVector.lengthSq()<1e-8)sideVector.set(0,0,1);
  }
  sideVector.normalize();
  const reach=(a*a-b*b+span*span)/(2*span);
  upper.copy(direction).multiplyScalar(reach).addScaledVector(sideVector,Math.sqrt(Math.max(0,a*a-reach*reach)));
  lower.copy(direction).multiplyScalar(span).sub(upper);
  bend.crossVectors(direction,sideVector).normalize().multiplyScalar(c.arm?1:-1);
  linkOrientation(jointQ,upper).multiply(c.back);
  linkOrientation(endQ,lower).multiply(c.fore);
  parentQ.invert().multiply(jointQ);
  tempQ.copy(jointQ).invert().multiply(endQ);
  if(weight>=1){
    base.quaternion.copy(parentQ);
    mid.quaternion.copy(tempQ);
  }else{
    base.quaternion.slerp(parentQ,weight);
    mid.quaternion.slerp(tempQ,weight);
  }
  if(!c.arm)c.patella.quaternion.identity().slerp(mid.quaternion,.5);
  return tip;
}

// Corrective morph weights use the source flex curves. Refresh only after
// procedural edits, preserving authored interpolation on unmodified clips.
const angle=q=>2*Math.acos(Math.min(1,Math.abs(q.w)))/RAD;
function twistArm(arm){
  const q=arm.tip.quaternion,axis=arm.axis;
  const sign=q.w<0?-1:1;
  const spin=2*Math.atan2((q.x*axis.x+q.y*axis.y)*sign,Math.abs(q.w));
  arm.twist.quaternion.setFromAxisAngle(axis,spin*.74);
}
export function clothDriver(rig){
  const mesh=n=>rig.body.getObjectByName(n)?.morphTargetInfluences;
  const yoke=mesh('Yoke'),sleeves=mesh('Sleeves'),pants=mesh('Trousers');
  const b=rig.bones;
  const arms=[{mid:b.ForearmR,tip:b.HandR,axis:limbAxis[0],twist:b.SleeveTwistR},
    {mid:b.ForearmL,tip:b.HandL,axis:limbAxis[1],twist:b.SleeveTwistL}];
  const shins=[b.ShinR,b.ShinL];
  function refreshArms(right=true,left=true){
    for(let i=0;i<2;i++){
      if(i?!left:!right)continue;
      const arm=arms[i],amount=ease(9,112,angle(arm.mid.quaternion));
      if(yoke)yoke[i]=amount;
      if(sleeves)sleeves[i]=amount;
      twistArm(arm);
    }
  }
  function refreshLegs(){
    if(pants)for(let i=0;i<2;i++)pants[i]=ease(9,100,angle(shins[i].quaternion));
  }
  return {refreshArms,refreshLegs};
}

export {chain as makeChain,solve as solveChain};

// Project the two weighted segments of the sole independently along +Y. A
// rolled or bent boot rests on its actual tread instead of a fixed offset.
const bootQ=Q(),toeQ=Q();
export function ankleHeight(s,foot,tip){
  const hull=BOOT_SOLES[s<0?0:1];
  const {x,y,z,w}=foot;
  const a=2*(x*y+w*z),b=1-2*(x*x+z*z),c=2*(y*z-w*x);
  const {x:i,y:j,z:k,w:l}=tip;
  const d=2*(i*j+l*k),e=1-2*(i*i+k*k),f=2*(j*k-l*i);
  let floor=0;
  for(let n=0;n<hull.length;n+=6){
    floor=Math.min(floor,hull[n]*a+hull[n+1]*b+hull[n+2]*c+hull[n+3]*d+hull[n+4]*e+hull[n+5]*f);
  }
  return .0003-floor*.00001;
}
export function bootOrientation(foot,tip,pitch,yaw,roll,bend){
  eul(foot,pitch,yaw,roll,'YZX');
  tip.copy(foot).multiply(tempQ.setFromAxisAngle(X,-bend*RAD));
}

export function createIK(rig){
  const b=rig.bones,legs=sides.map(s=>chain(b,s,false)),arms=sides.map(s=>chain(b,s,true));
  const cloth=clothDriver(rig);
  const pt=V(),pole=V(),normal=V(),digit=V(),handX=V(),handY=V(),handZ=V(),axis=V(),tip=V(),correction=Q();
  const q=Q(),q1=Q(),q2=Q(),handRotation=Q();
  function worldRotation(bone,orientation,weight=1){
    rotation(bone.parent,q).invert().multiply(orientation);
    if(weight===1)bone.quaternion.copy(q);else bone.quaternion.slerp(q,weight);
  }
  function rootPose(x,y,z,tilt,turn=0,lean=0,hipTurn=0,hipTilt=0,hipRoll=0,
    headTilt=tilt*.23,headTurn=turn*.3,headRoll=lean*.38,shrug=1){
    b.Hips.position.set(x,y,z);
    eul(b.Hips.quaternion,hipTilt,hipTurn,hipRoll,'YZX');
    eul(q1,tilt,turn,lean,'ZYX');
    q2.copy(b.Hips.quaternion).slerp(q1,.64);
    b.Spine.quaternion.copy(b.Hips.quaternion).invert().multiply(q2);
    b.Chest.quaternion.copy(q2).invert().multiply(q1);
    eul(q2,headTilt,headTurn,headRoll,'ZYX');
    q.copy(q1).slerp(q2,.45);
    b.Neck.quaternion.copy(q1).invert().multiply(q);
    b.Head.quaternion.copy(q).invert().multiply(q2);
    eul(b.ClavicleR.quaternion,0,0,-shrug);
    eul(b.ClavicleL.quaternion,0,0,shrug);
  }
  function plant(s,target,poleVector,foot,tip,weight=1){
    const chain=legs[s<0?0:1];
    solve(chain,target,poleVector,weight);
    q.copy(endQ).invert().multiply(foot);
    q1.copy(foot).invert().multiply(tip);
    if(weight===1){
      chain.tip.quaternion.copy(q);chain.toe.quaternion.copy(q1);
    }else{
      chain.tip.quaternion.slerp(q,weight);chain.toe.quaternion.slerp(q1,weight);
    }
  }
  function step(s,x,z,lift=0,pitch=0,yaw=s*8,roll=0,bend=0,kneeX=s*.18,kneeY=0,kneeZ=1,weight=1){
    bootOrientation(bootQ,toeQ,pitch,yaw,roll,bend);
    pt.set(x,lift+ankleHeight(s,bootQ,toeQ),z);
    pole.set(kneeX,kneeY,kneeZ);
    plant(s,pt,pole,bootQ,toeQ,weight);
  }

  function flex(arm,curl,spread,weight){
    const s=arm.s;
    for(let i=0;i<5;i++){
      const joints=arm.fingers[i];
      for(let j=0;j<3;j++){
        let turn,tip;
        if(i===4){
          turn=j===0?s*(18-54*curl):j===1?-s*(22-curl):-s*(17-28*curl);
          tip=j===0?-31+76*curl:0;
        }else{
          turn=-s*((j===0?52:j===1?79:61)*curl*(.84+.095*i)+(j===0?3:j===1?4:1));
          tip=j===0?(i-1.5)*spread:0;
        }
        eul(q,tip,0,turn,i===4?'ZYX':'XYZ');
        q.premultiply(arm.ab).multiply(arm.inv);
        if(weight===1)joints[j].quaternion.copy(q);else joints[j].quaternion.slerp(q,weight);
      }
    }
  }
  function arm(s,x,y,z,kx,ky,kz,dx,dy,dz,nx,ny,nz,curl=.2,weight=1,spread=3.2){
    if(!(weight>0))return;
    const chain=arms[s<0?0:1];
    relative(chain.base,origin,parentQ);
    pt.set(x,y,z).sub(origin);
    const length=pt.length(),reach=chain.len1+chain.len2-.036;
    if(length>reach){
      pt.multiplyScalar((reach+.036*(1-Math.exp((reach-length)/.036)))/length);
    }
    pt.add(origin);
    solve(chain,pt,pole.set(kx,ky,kz),weight);
    // Direction of the extended fingers and the back-of-hand normal. The
    // thumb row points inwards when both palms land flat on the ledge.
    digit.set(dx,dy,dz).normalize();normal.set(nx,ny,nz).normalize();
    handY.copy(digit).negate();
    handZ.crossVectors(normal,handY);
    if(handZ.lengthSq()<1e-8)handZ.crossVectors(Math.abs(handY.x)<.98?X:Z,handY);
    handZ.normalize();handX.crossVectors(handY,handZ);
    handRotation.setFromRotationMatrix(basis.makeBasis(handX,handY,handZ)).multiply(chain.inv);
    q.copy(endQ).invert().multiply(handRotation);
    if(weight===1)chain.tip.quaternion.copy(q);else chain.tip.quaternion.slerp(q,weight);
    if(curl!=null)flex(chain,curl,spread,weight);
    limitWrist(chain);
    twistArm(chain);
  }
  function limitWrist(chain,limit=64){
    // A moving contact can bring the hand back past the elbow. Bound the
    // swing without cancelling forearm pronation or changing the wrist point.
    axis.copy(chain.tip.position).normalize();
    tip.copy(axis).applyQuaternion(chain.tip.quaternion);
    const bend=axis.angleTo(tip);
    if(bend>limit*RAD){
      correction.setFromUnitVectors(tip,axis);
      q.identity().slerp(correction,1-limit*RAD/bend);
      chain.tip.quaternion.premultiply(q);
    }
  }
  function carbine(x,y,z,pitch=0,yaw=0,roll=0,weight=1){
    relative(b.Chest,origin,parentQ);parentQ.invert();
    pt.set(x,y,z).sub(origin).applyQuaternion(parentQ);
    eul(q1,pitch,yaw,roll);
    q1.premultiply(parentQ);
    if(weight===1){b.Carbine.position.copy(pt);b.Carbine.quaternion.copy(q1)}
    else{b.Carbine.position.lerp(pt,weight);b.Carbine.quaternion.slerp(q1,weight)}
    b.Carbine.scale.setScalar(1);
  }
  return {b,arms,legs,step,plant,arm,flex,limitWrist,rootPose,carbine,worldRotation,relative,...cloth};
}
