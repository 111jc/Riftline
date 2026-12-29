import {BufferAttribute,Quaternion,Vector3} from 'three';
import {ramp} from '../op-geometry.js';

// Wrist-space Y points towards the elbow. A hard cap at the skin/glove
// junction would poke out when the palm turns. Five relative shapes
// encode the sine and cosine terms of a genuine two-axis rotation, keeping
// the cross-section round at full flexion without inflating the joint.
export function wristShapes(g,tail){
  const {position:p,normal:n}=g.attributes;
  const channels=()=>Array.from({length:5},()=>new Float32Array(p.count*3));
  const coords=channels(),norms=channels();
  function component(a,i,v,w){
    const j=3*i,x=v.getX(i)*w,y=v.getY(i)*w,z=v.getZ(i)*w;
    a[0][j]=y;a[0][j+1]=-x;
    a[1][j+1]=-z;a[1][j+2]=y;
    a[2][j]=x;a[2][j+1]=y;
    a[3][j+1]=y;a[3][j+2]=z;
    a[4][j]=z;a[4][j+2]=x;
  }
  for(let i=0;i<p.count;i++){
    const weight=1-ramp(-.019,.028,p.getY(i));
    if(!weight)continue;
    component(coords,i,p,weight);
    component(norms,i,n,weight);
  }
  const attr=a=>new BufferAttribute(a,3);
  g.morphTargetsRelative=true;
  g.morphAttributes.position=[tail,...coords].map(attr);
  g.morphAttributes.normal=[new Float32Array(p.count*3),...norms].map(attr);
  return g;
}

const palm=new Vector3(),pole=new Vector3(),inv=new Quaternion();
// Bias the elbow towards the hand's continuation inside the original
// camera safety quadrant. Keep the contact, stock and muzzle untouched.
export function guideElbow(axis,side,hand,root,effort=0){
  palm.set(side*.061,-.082,1).normalize().applyQuaternion(hand.quaternion);
  if(root)palm.applyQuaternion(root.quaternion);
  const angle=axis.angleTo(palm);
  const amount=ramp(.59,1.64,angle);
  if(amount<.0001)return;
  pole.set(side*Math.max(.119,palm.x*side),Math.min(-.208-.062*effort,palm.y),Math.max(.151,palm.z)).normalize();
  if(pole.dot(palm)>axis.dot(palm))axis.lerp(pole,amount*.66).normalize();
}

export function articulateWrist(arm,hand,side){
  const weights=arm.morphTargetInfluences;
  if(!weights||weights.length<6)return;
  palm.set(side*.061,-.082,1).normalize();
  if(arm.parent!==hand)palm.applyQuaternion(hand.quaternion);
  palm.applyQuaternion(inv.copy(arm.quaternion).invert());
  const r=Math.hypot(palm.x,palm.z);
  const bend=.48*Math.tanh(.872*Math.atan2(r,palm.y));
  // If a very unusual grip is exactly reversed, fade the ambiguous
  // rotation axis away instead of turning the sleeve inside out.
  const u=palm.x/Math.max(.14,r),v=palm.z/Math.max(.14,r);
  const sine=Math.sin(bend),one=Math.cos(bend)-1;
  weights[1]=sine*u;weights[2]=sine*v;
  weights[3]=one*u*u;weights[4]=one*v*v;weights[5]=one*u*v;
}
