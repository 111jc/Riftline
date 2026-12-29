import {Vector3,Quaternion} from 'three';
import {RAD,clamp,mix,ease,relative,ankleHeight,bootOrientation} from './motion-ik.js';
import {sampleTraversal,traversalBeats} from './motion-traversal.js';

// Monotone cubic Hermite paths. A local extremum has a zero tangent so the
// character accelerates naturally out of the coil and into each planted step.
export function curve(rows){
  const tangents=rows.map((row,i)=>row.map((v,j)=>{
    if(i===0||i===rows.length-1||j===0)return 0;
    const a=rows[i-1],b=rows[i+1];
    const lo=(v-a[j])/(row[0]-a[0]),hi=(b[j]-v)/(b[0]-row[0]);
    return lo*hi>0?2*lo*hi/(lo+hi):0;
  }));
  const out=new Float64Array(rows[0].length-1);
  return t=>{
    let i=0;
    while(i<rows.length-2&&rows[i+1][0]<t)i++;
    const a=rows[i],b=rows[i+1],width=b[0]-a[0],u=clamp((t-a[0])/width),v=1-u;
    const f=u*u*(3-2*u);
    for(let j=1;j<a.length;j++){
      out[j-1]=mix(a[j],b[j],f)+width*u*v*(v*tangents[i][j]-u*tangents[i+1][j]);
    }
    return out;
  };
}


export const pulse=(t,a,b,c,d)=>ease(a,b,t)*(1-ease(c,d,t));
const V=()=>new Vector3(),Q=()=>new Quaternion();
const X=new Vector3(1,0,0),Y=new Vector3(0,1,0),Z=new Vector3(0,0,1);
const center=V(),head=V(),rotation=Q(),yaw=Q();

// Each target uses the obstacle's tangent frame. Face the wall while
// loading the wrists and recover the view heading when it clears.
export function obstacle(p){
  const t=p.basePhase,stage=sampleTraversal(p.base,t,p),vault=p.base==='Vault';
  const height=p.climbHeight>0?p.climbHeight:stage.height;
  const beat=traversalBeats(p.base,t,p);
  const lip=Number.isFinite(p.ledgeHeight)?p.ledgeHeight:stage.ledgeHeight;
  const distance=Number.isFinite(p.grabDistance)?p.grabDistance:stage.grabDistance;
  const angle=clamp(p.climbEdgeAngle||0,-1.15,1.15)*pulse(t,0,.133,.74,1);
  const dot=Math.cos(angle),sin=Math.sin(angle);
  const edge=distance*dot;
  const depth=(p.climbDepth>0?p.climbDepth:stage.depth)*dot;
  const length=(p.climbEndReach>0?p.climbEndReach:stage.endReach)*dot;
  const approach=p.climbReach>0?p.climbReach:stage.ledge;

  const landing=Number.isFinite(p.climbLandingY)&&Number.isFinite(p.climbStartY)?
    p.climbLandingY-p.climbStartY:vault?0:height;
  return {t,angle,dot,sin,edge,depth,length,lip,height,approach,landing,
    y:height-lip,x:(distance-.346/dot)*sin,eye:p.eye,tuck:!!p.climbTuck,
    beat,vault,live:p.physical&&Number.isFinite(p.eye),dx:0,dy:0,dz:0};
}
export function bodyPose(ik,g,x,y,z,tilt,turn,roll,hipTurn,hipTilt,hipRoll,gaze,look,headRoll,shrug){
  ik.rootPose(x,y-g.y,z,tilt,turn,roll,hipTurn,hipTilt,hipRoll,gaze,look,headRoll,shrug);
  if(!g.live)return;
  relative(ik.b.Head,head,rotation);
  center.set(0,.074,.018).applyQuaternion(rotation).add(head);
  const press=Math.max(g.beat.left,g.beat.right);
  g.dx=-center.x*.81;
  g.dz=-center.z*(.83-.284*press);
  g.dy=clamp((g.eye-center.y)*.76,-.49,.53);
  const hips=ik.b.Hips.position;
  hips.x+=g.dx;hips.z+=g.dz;hips.y+=g.dy;
}
export function finishObstacle(ik,g){
  if(g.angle){
    yaw.setFromAxisAngle(Y,-g.angle);
    ik.b.Hips.quaternion.premultiply(yaw);
    ik.b.Hips.position.applyQuaternion(yaw);
  }
  ik.refreshArms();ik.refreshLegs();
}
const front=V(),back=V(),heel=V(),tip=Q(),foot=Q(),knee=V(),ankle=V();

// Prescribe the contact point, then solve the knee. The heel rolls onto
// the forefoot at takeoff and away from it when landing.
export function boot(ik,g,s,x,z,floor,pitch,yaw,roll,bend,kx,ky,kz,lock=0){
  bootOrientation(foot,tip,pitch,yaw,roll,bend);
  const clearance=ankleHeight(s,foot,tip);
  if(lock){
    rotation.setFromAxisAngle(Y,yaw*RAD);
    if(pitch<0){
      heel.set(0,-.104,-.08).applyQuaternion(rotation)
        .sub(front.set(0,-.104,-.08).applyQuaternion(foot));
    }else{
      heel.set(0,-.104,.197).applyQuaternion(rotation)
        .sub(front.set(0,-.067,.116).applyQuaternion(foot))
        .sub(back.set(0,-.037,.081).applyQuaternion(tip));
    }
    x+=heel.x*lock;z+=heel.z*lock;
  }
  ankle.set(x,floor-g.y+clearance,z);
  knee.set(kx,ky,kz);
  ik.plant(s,ankle,knee,foot,tip);
}

// Forward swing follows linked humerus/forearm axes instead of interpolating
// independent wrist positions. The upper arm opens to clear the chest carrier.
const a=Q(),b=Q(),c=Q();
export function swingArm(ik,s,flex,abduct,bend,turn,pronate,curl=.23,tilt=0){
  const chain=ik.arms[s<0?0:1];
  a.setFromAxisAngle(Y,turn*RAD)
    .multiply(b.setFromAxisAngle(Z,s*abduct*RAD))
    .multiply(b.setFromAxisAngle(X,-flex*RAD));
  c.copy(a).multiply(chain.inv);
  ik.worldRotation(chain.base,c);
  a.multiply(b.setFromAxisAngle(X,-bend*RAD));
  c.copy(a).multiply(chain.inv);
  ik.worldRotation(chain.mid,c);
  a.multiply(b.setFromAxisAngle(Y,-s*pronate*RAD))
    .multiply(b.setFromAxisAngle(X,tilt*RAD));
  c.copy(a).multiply(chain.inv);
  ik.worldRotation(chain.tip,c);
  ik.flex(chain,curl,4.2-2*curl,1);
}
