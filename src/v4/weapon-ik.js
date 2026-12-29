import {Vector3,Quaternion,Euler} from 'three';
import {clothDriver,relative,makeChain,solveChain,clamp,ease} from './motion-ik.js';
import {handControl} from './weapon-hands.js';
import {clearance} from './weapon-clearance.js';
import {carries} from './weapon-carry.js';
import {manipulate} from './weapon-manipulation.js';
import {gripHands} from './weapon-fit.js';

const V=()=>new Vector3(),Q=()=>new Quaternion();
const reverse=new Quaternion(0,1,0,0),up=new Vector3(0,1,0);
const dir=V(),start=V(),delta=V(),local=V(),previous=V(),bend=V(),ideal=V(),flat=V(),height=V();
const cq=Q(),temp=Q(),baseQ=Q(),parentQ=Q();
const length=.547;

export function makeArm(b,s){
  const side=s<0?'R':'L',chain=makeChain(b,s,true),hand=handControl(b,side);
  return {s,chain,hand,shoulder:V(),wrist:Q(),target:V(),axis:chain.tip.position.clone().normalize(),
    pole:V(),reachError:0,angle:0};
}

// The collarbone can protract as the arm approaches full extension. It
// rotates about its anatomical pivot instead of stretching either arm link.
function shoulders(arm){
  const {base}=arm.chain,clav=base.parent;
  relative(clav,start,baseQ);
  previous.copy(base.position).applyQuaternion(baseQ);
  arm.shoulder.copy(previous).add(start);
  const d=arm.shoulder.distanceTo(arm.target);
  if(d>.467){
    dir.subVectors(arm.target,start).normalize();
    previous.normalize();
    temp.setFromUnitVectors(previous,dir);
    const angle=temp.angleTo(cq.identity());
    const extent=arm.s>0?Math.min(.68+.395*ease(.585,.646,d),1.09*ease(.467,.639,d)):.535*ease(.467,.627,d);
    const step=Math.min(extent,arm.reserve??1.08);
    if(angle>step&&angle>1e-7)cq.slerp(temp,step/angle);
    else cq.copy(temp);
    relative(clav.parent,local,parentQ);
    clav.quaternion.copy(parentQ).invert().multiply(cq).multiply(baseQ);
    relative(base,arm.shoulder,temp);
  }
}

// Constrain the entire receiver to the common reach of both arms. This
// prevents the visible hand sliding down a fixed front or side handle.
function project(arm,other,mount){
  delta.subVectors(arm.target,arm.shoulder);
  const d=delta.length(),limit=length-.0045;
  if(d<=limit)return false;
  delta.multiplyScalar(limit/d-1);
  arm.target.add(delta);other.target.add(delta);mount.add(delta);
  return true;
}
function aimElbow(arm,chest,low,work){
  const {target,shoulder,s,pole,wrist,axis,chain}=arm;
  const {len1:a,len2:b}=chain;
  dir.subVectors(target,shoulder);
  const d=clamp(dir.length(),Math.abs(a-b)+.012,a+b-.0001);
  dir.normalize();
  // Keep the elbow outside the vest, using a pole in thorax space. A
  // secondary guide favours a straight wrist as the magazine is lifted.
  const around=arm.around||0;
  pole.set(s*(.75+.16*work+.6*around),-.8+.31*around,-.055).applyQuaternion(chest);
  if(low>0)pole.lerp(bend.set(s*.88,-.41,-.22),low);
  pole.addScaledVector(dir,-dir.dot(pole));
  if(pole.lengthSq()<1e-8)pole.set(s,0,0).addScaledVector(dir,-s*dir.x);
  pole.normalize();
  ideal.copy(axis).applyQuaternion(wrist).negate();
  ideal.addScaledVector(dir,-dir.dot(ideal));
  if(ideal.lengthSq()>.01){
    ideal.normalize();
    const weight=(.35+.14*work-.23*around)*ease(-.91,-.21,pole.dot(ideal));
    pole.lerp(ideal,weight).normalize();
  }
  // Project the elbow onto the admissible arc above the floor, keeping
  // both wrist contacts fixed in prone and sliding poses.
  if(shoulder.y<.393){
    const along=(a*a-b*b+d*d)/(2*d),r=Math.sqrt(Math.max(.000001,a*a-along*along));
    const min=(.098-shoulder.y-along*dir.y)/r;
    if(pole.y<min){
      height.copy(up).addScaledVector(dir,-dir.y);
      const span=height.length();
      if(span>.000001){
        height.multiplyScalar(1/span);
        flat.copy(pole).addScaledVector(height,-pole.dot(height));
        if(flat.lengthSq()<.00001)flat.crossVectors(height,dir).multiplyScalar(s);
        const u=clamp(min/span,-1,1);
        pole.copy(height).multiplyScalar(u).addScaledVector(flat.normalize(),Math.sqrt(1-u*u));
      }
    }
  }
}
function solveArm(arm,chest,low,work){
  aimElbow(arm,chest,low,work);
  const {chain,target,wrist}=arm;
  solveChain(chain,target,arm.pole);
  relative(chain.mid,start,temp);
  chain.tip.quaternion.copy(temp).invert().multiply(wrist);
  arm.angle=delta.copy(arm.axis).applyQuaternion(chain.tip.quaternion).angleTo(arm.axis)*180/Math.PI;
  arm.reachError=Math.abs(target.distanceTo(start)-chain.len2);
}
function wristTarget(arm,mount){
  arm.target.copy(arm.hand.p).applyQuaternion(mount.quaternion).add(mount.position);
  arm.wrist.multiplyQuaternions(mount.quaternion,arm.hand.q);
}

// A magazine, cartridge or bolt knob is being carried at this point.
// Turn around that point, never around the wrist. This keeps the palm
// planted while straightening it relative to the forearm in a tight reach.
const fore=V(),fingers=V(),pivot=V(),adjust=Q(),spin=Q(),gunInverse=Q();
function steer(arm,gun,weight){
  if(!(weight>0)||arm.angle<47)return false;
  const {chain,target,wrist,hand,axis}=arm;
  relative(chain.mid,fore,temp);
  fore.subVectors(target,fore).normalize();
  fingers.copy(axis).applyQuaternion(wrist);
  spin.setFromUnitVectors(fingers,fore);
  const f=ease(47,56,arm.angle)*weight*clamp(1-40/arm.angle);
  adjust.identity().slerp(spin,f);
  pivot.copy(hand.anchor).applyQuaternion(gun.quaternion).add(gun.position);
  target.sub(pivot).applyQuaternion(adjust).add(pivot);
  wrist.premultiply(adjust);
  gunInverse.copy(gun.quaternion).invert();
  hand.p.copy(target).sub(gun.position).applyQuaternion(gunInverse);
  hand.q.multiplyQuaternions(gunInverse,wrist);
  return true;
}

// A longer front rail and a thicker pad can put both wrists out of reach.
// A small shoulder turn lets the left arm come forward without stretching
// the bones. Counter-turn the neck and retain the authoritative bore axis.
const pivotQ=Q(),neckQ=Q(),offsetQ=Q(),deltaSeat=V(),forward=new Vector3(0,0,1);
function brace(b,chest,m,fit,moving,low){
  const profiles=fit.brace;
  if(!profiles)return;
  const [aim,flat,carry]=profiles;
  const w=1-Math.max(m.grab,m.latch,m.charge);
  if(w<=0)return;
  const a=aim?(1-moving)*(1-low)*w:0,f=flat?low*w:0,c=carry?moving*(1-low)*w:0;
  if(a+f+c<1e-7)return;
  const x=i=>(a?aim[i]*a:0)+(f?flat[i]*f:0)+(c?carry[i]*c:0);
  const yaw=x(3)*Math.PI/180,roll=x(4)*Math.PI/180;
  if(yaw){
    pivotQ.setFromAxisAngle(up,yaw);
    b.Chest.quaternion.multiply(pivotQ);
    b.Neck.quaternion.premultiply(neckQ.copy(pivotQ).invert());
    chest.multiply(pivotQ);
  }
  deltaSeat.set(-x(0)*.001,x(1)*.001,-x(2)*.001);
  m.root.position.add(deltaSeat.applyQuaternion(m.root.quaternion));
  if(roll)m.root.quaternion.multiply(offsetQ.setFromAxisAngle(forward,-roll));
}

// At steep elevation the muzzle remains on the view ray. Draw the
// receiver clear of the plate carrier and the forward knee by bringing
// both wrists in front of the torso, with room for the optic at the cheek.
function elevate(m,pose,state,low,r,l){
  if(!state.physical||state.clip||m.reload||pose.switchProgress||pose.inspectProgress||
      !(pose.aim||state.aiming||state.ads>.15||pose.prone>.5||pose.lean))return;
  const pitch=state.aimPitch||0;
  const high=ease(.21,1.23,pitch),down=ease(.23,1.37,-pitch);
  if(high+down<=0)return;
  const p=m.root.position;
  p.z+=down*(.258-.151*low)+high*(.105+.127*low);
  p.x-=high*(.083-.05*low);
  r.around=Math.max(r.around,.78*(high+down));
  l.around=Math.max(l.around,high+down);
}

// Distribute pronation over the shoulder, elbow, sleeve and palm.
// Axial rotation preserves both joint locations and weapon contacts.
// Unwrap the under-barrel pose before splitting its axial rotation.
const axial=Q(),reverseRoll=Q();
const getRoll=(q,a)=>{
  const sign=q.w<0?-1:1;
  return 2*Math.atan2((q.x*a.x+q.y*a.y+q.z*a.z)*sign,Math.abs(q.w));
};
function distributeRoll(arm){
  const {chain,axis,s}=arm;
  const upper=chain.base.quaternion,elbow=chain.mid.quaternion;
  const wrist=chain.tip.quaternion,cloth=chain.twist.quaternion;
  let total=getRoll(wrist,axis);
  if(s>0&&total>2.19)total-=2*Math.PI;
  if(s<0&&total<-2.53)total+=2*Math.PI;
  const humerus=getRoll(upper,axis);
  const amount=ease(.62,1.48,Math.max(Math.abs(total),Math.abs(humerus)));
  if(amount<1e-6)return;
  // Equalise adjacent axial differences (clavicle→humerus→radius→cuff→
  // hand) instead of concentrating a large fraction in one skinning span.
  const proximal=clamp((total-3*humerus)*.25,-1.03,1.03)*amount;
  const forearm=(total-humerus)*.5*amount;
  axial.setFromAxisAngle(axis,proximal);
  upper.multiply(axial);
  elbow.premultiply(reverseRoll.copy(axial).invert());
  axial.setFromAxisAngle(axis,forearm);
  elbow.multiply(axial);
  wrist.premultiply(reverseRoll.copy(axial).invert());
  cloth.setFromAxisAngle(axis,total*.74*(1-amount)+(total-forearm)*.5*amount);
}

// Swing a carried rifle across the body, keeping the trigger and front
// hands fixed to the receiver. The displacement follows the thorax, so
// the authored step impulse and torso counter-rotation are preserved.
const localCarry=new Quaternion(),carryAngles=new Euler(),carryPivot=V();
const initialCarry=[-17,40,-29,27,7,-8];
function sprintCarry(m,fit,pose,state,chest,anchor,socket){
  if(!pose.name?.startsWith('Rifle_Run')||pose.aim||state.aiming||state.shoot>.02||
    fit.tube||m.spec.id===110||m.spec.rotary||m.spec.proto===5)return;
  const [x,y,z,yaw,pitch,roll]=fit.carry||([0,43].includes(m.spec.id)?initialCarry:carries[m.spec.id])||initialCarry;
  localCarry.copy(chest).invert();
  const weight=state.clip?1:ease(.167,.236,carryPivot.copy(anchor).sub(start).applyQuaternion(localCarry).z);
  if(weight<=0)return;
  const r=weight*Math.PI/180,t=pose.phase*2*Math.PI;
  localCarry.copy(chest).invert().multiply(socket);
  carryAngles.setFromQuaternion(localCarry,'YXZ');
  carryAngles.y+=r*(yaw+2.4*Math.sin(t-.65));
  carryAngles.x+=r*(pitch+1.2*Math.cos(2*t+.2));
  carryAngles.z+=r*(roll-2.2*Math.sin(t-.51));
  socket.setFromEuler(carryAngles).premultiply(chest);
  carryPivot.set(x,y,z).applyQuaternion(chest);
  anchor.addScaledVector(carryPivot,weight*.001);
}

export function armSolver(rig){
  const b=rig.bones,r=makeArm(b,-1),l=makeArm(b,1),cloth=clothDriver(rig);
  const chest=Q(),anchor=V(),socket=Q(),offset=V(),mount0=V(),stock=V();
  const rollback=[b.Chest,b.Neck],q0=[];
  for(const {chain,hand} of [r,l]){
    rollback.push(chain.base.parent,chain.base,chain.mid,chain.tip,chain.twist,...hand.fingers);
  }
  for(const bone of rollback)q0.push(bone.quaternion.clone());
  const morphs=['Yoke','Sleeves'].map(name=>rig.body.getObjectByName(name)?.morphTargetInfluences).filter(Boolean);
  const weights=morphs.map(w=>w.slice());
  let modified=false;
  function restore(){
    if(!modified)return;
    for(let i=0;i<rollback.length;i++)rollback[i].quaternion.copy(q0[i]);
    for(let i=0;i<morphs.length;i++){
      morphs[i][0]=weights[i][0];morphs[i][1]=weights[i][1];
    }
    modified=false;
  }
  function capture(){
    for(let i=0;i<rollback.length;i++)q0[i].copy(rollback[i].quaternion);
    for(let i=0;i<morphs.length;i++){
      weights[i][0]=morphs[i][0];weights[i][1]=morphs[i][1];
    }
    modified=true;
  }
  function play(m,fit,pose,state){
    capture();
    const gun=m.root;
    relative(b.Carbine,anchor,socket);
    relative(b.Chest,start,chest);
    const low=ease(.63,.32,start.y);
    sprintCarry(m,fit,pose,state,chest,anchor,socket);
    gun.quaternion.multiplyQuaternions(socket,reverse);
    // The V4 socket denotes a butt pad. The game's authoring origin is
    // the trigger axis. Preserve the bore direction in both conventions.
    offset.copy(fit.offset);
    // Keep the butt welded to the moving shoulder under recoil. The
    // authored pitch and thorax impulse remain in the original tracks.
    if(pose.name==='Rifle_Fire'&&!fit.tube&&m.spec.proto!==5)
      offset.z+=clamp((.107-b.Carbine.position.z)*1.24,0,.035);
    if(!fit.tube&&m.spec.proto!==5){
      const gear=rig.entry.id;
      if(gear==='V4OP05'||gear==='OP05'||gear==='OP06'||gear==='OP07')offset.x-=.052;
      else if(gear==='V4OP01'||gear==='OP01')offset.x-=.024;
    }
    if(m.spec.id===112||m.spec.id===115){
      const extra=rig.entry.id==='M01'?.009:.028;
      offset.x-=.027+extra;offset.y+=.006;
    }
    const moving=ease(.11,.245,b.Carbine.position.z);
    offset.addScaledVector(fit.seat,(1-moving)*(1-low));
    if(m.spec.proto!==5&&!fit.tube&&!m.spec.rotary&&m.spec.id!==110){
      offset.z-=.046*moving;
      offset.x-=.029*moving;
    }
    if(m.spec.proto===5){
      offset.z-=.077*moving;offset.x-=.071*moving;offset.y+=.034*moving;
    }
    if(m.spec.rotary||m.spec.id===110){
      offset.y+=.163*Math.max(low,moving);offset.z+=.022*moving;
    }
    r.around=m.spec.proto===5||m.spec.rotary||m.spec.id===110?1:0;
    l.around=Math.max(fit.drum||fit.hold.z>-.16?1:0,low*.73,m.grab,m.charge,m.latch);
    l.reserve=1.08-.35*moving*(1-low);
    if(fit.tube)l.reserve=1.08;
    gun.position.copy(offset).applyQuaternion(socket).add(anchor);
    manipulate(m,fit,pose,start,low);
    gripHands(m,fit,r.hand,l.hand,pose,state);
    brace(b,chest,m,fit,moving,low);
    elevate(m,pose,state,low,r,l);
    clearance(m,fit,rig,state,pose);
    mount0.copy(gun.position);
    wristTarget(r,gun);wristTarget(l,gun);
    shoulders(r);shoulders(l);
    for(let n=0;n<10;n++){
      const a=project(l,r,gun.position),b=project(r,l,gun.position);
      if(!a&&!b)break;
    }
    if(state.physical&&(m.groundY||m.solidY)){
      for(let pass=1;pass<=4;pass++){
        if(!clearance(m,fit,rig,state,pose,pass))break;
        wristTarget(r,gun);wristTarget(l,gun);
        for(let j=0;j<4;j++){
          const a=project(l,r,gun.position),b=project(r,l,gun.position);
          if(!a&&!b)break;
        }
      }
    }
    const leftWork=Math.max(m.grab,m.latch,m.charge);
    solveArm(r,chest,low,m.work);solveArm(l,chest,low,leftWork);
    if(m.reload||m.work){
      const tube=fit.tube?Math.min(ease(0,.12,m.reload),ease(1,.9,m.reload)):0;
      for(let pass=0;pass<3;pass++){
        const ar=steer(r,gun,Math.max(m.work,tube)),al=steer(l,gun,Math.max(leftWork,tube));
        if(!ar&&!al)break;
        for(let n=0;n<8;n++){
          const a=project(l,r,gun.position),b=project(r,l,gun.position);
          if(!a&&!b)break;
        }
        solveArm(r,chest,low,m.work);solveArm(l,chest,low,leftWork);
      }
    }
    cloth.refreshArms();
    distributeRoll(r);distributeRoll(l);
    stock.set(0,0,fit.stock).applyQuaternion(gun.quaternion).add(gun.position);
    result.shift=mount0.distanceTo(gun.position);
    result.gap=stock.distanceTo(anchor);
  }
  function twoHanded(tool,fit){
    relative(b.Chest,start,chest);
    wristTarget(r,tool);wristTarget(l,tool);
    shoulders(r);shoulders(l);
    for(let n=0;n<4;n++){
      const a=project(l,r,tool.position),b=project(r,l,tool.position);
      if(!a&&!b)break;
    }
    solveArm(r,chest,0,0);solveArm(l,chest,0,0);
    cloth.refreshArms();
    distributeRoll(r);distributeRoll(l);
  }
  const result={play,restore,capture,twoHanded,r,l,stock,anchor,shift:0,gap:0};
  return result;
}
