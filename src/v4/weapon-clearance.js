import {Quaternion,Vector3} from 'three';
import {clamp} from './motion-ik.js';
import {minY} from './weapon-envelope.js';

// A cosmetic constraint. The authoritative view, collision and shot data are
// never changed here. The real aperture and the lowest visible point of the
// gun (including long magazines, tripod feet and the rotating assembly) need
// different contact heights. Retain the original aim ray whenever possible.
const ray=new Vector3(),tip=new Vector3(),pivot=new Vector3(),offset=new Vector3(),lowest=new Vector3();
const axis=new Vector3(),rotation=new Quaternion(),horizontal=new Vector3(),up=new Vector3(0,1,0);
const soften=(x,w)=>x<=-w?0:x>=w?x:(x+w)*(x+w)/(4*w);
function floorAt(point,root,state){
  if(!state.groundAt)return 0;
  const c=Math.cos(root.rotation.y),t=Math.sin(root.rotation.y);
  const x=root.position.x-c*point.x-t*point.z,z=root.position.z+t*point.x-c*point.z;
  const h=state.groundAt(x,z,root.position.y+.11);
  return Number.isFinite(h)?clamp(h-root.position.y,-.087,.105):0;
}
export function clearance(m,fit,rig,state,pose,pass=0){
  if(!pass){m.groundLift=0;m.groundLimit=0;m.groundY=0;m.solidY=0}
  if(!state.physical||state.clip||m.reload||pose.switchProgress||pose.inspectProgress)return false;
  const {root:gun,muzzle,bore,spec:s}=m;
  ray.copy(bore).applyQuaternion(gun.quaternion);
  if(!pass&&state.nearWall>0){
    const a=clamp(state.nearWall);
    gun.position.addScaledVector(ray,-.041*a);
    gun.position.y+=.012*a;
  }
  tip.copy(muzzle).applyQuaternion(gun.quaternion).add(gun.position);
  const minimum=minY(m,.128,lowest);
  if(tip.y>.164&&minimum>=.128)return false;
  if(!pass){
    m.groundY=(s.launcher?.051:s.proto===5?.017:.025)+floorAt(tip,rig.root,state);
    m.solidY=.004+(minimum<.128?floorAt(lowest,rig.root,state):0);
  }
  const boreDepth=m.groundY-tip.y,solidDepth=m.solidY-minimum;
  let solid=solidDepth>boreDepth;
  const depth=soften(Math.max(solidDepth,boreDepth),pass?.001:.007);
  if(depth<.00002)return false;
  const capacity=.163;
  const remaining=Math.max(0,capacity-m.groundLift);
  const lift=pass?Math.min(depth,remaining):depth-soften(depth-remaining,.012);
  // Both reference points undergo the same translation as the mount.
  offset.copy(solid?lowest:tip).sub(gun.position);
  if(lift>0){
    const pull=Math.min(.044,.39*lift);
    gun.position.addScaledVector(ray,-pull);
    gun.position.y+=lift+ray.y*pull;
    m.groundLift+=lift;
  }
  if(depth-lift<.00002)return true;

  pivot.copy(gun.position).addScaledVector(ray,-Math.min(.37,fit.offset.z));
  offset.add(gun.position).sub(pivot);
  horizontal.copy(ray);horizontal.y=0;
  if(horizontal.lengthSq()<1e-8)horizontal.set(0,0,1);
  horizontal.normalize();axis.crossVectors(horizontal,up);
  let along=offset.dot(horizontal);
  // At almost -90 degrees a long barrel can project to less than 125 mm
  // horizontally. Use the aperture as the swing constraint in that case.
  if(solid&&along<.125&&offset.y>-.27&&boreDepth>lift){
    solid=false;
    offset.copy(muzzle).applyQuaternion(gun.quaternion).add(gun.position).sub(pivot);
    along=offset.dot(horizontal);
  }
  if(solid&&along<.125&&offset.y>-.27){
    const extra=Math.max(0,Math.min(.245-m.groundLift,depth-lift));
    gun.position.y+=extra;m.groundLift+=extra;return extra>0;
  }
  const length=Math.max(.01,Math.hypot(offset.y,along));
  const target=Math.asin(clamp(((solid?m.solidY:m.groundY)-pivot.y)/length,-1,1));
  const amount=Math.max(0,target-Math.atan2(offset.y,along));
  if(amount>0){
    rotation.setFromAxisAngle(axis,amount);
    gun.position.sub(pivot).applyQuaternion(rotation).add(pivot);
    gun.quaternion.premultiply(rotation);
    m.groundLimit+=amount;
  }
  return true;
}
