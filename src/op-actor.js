import {clavicle,neck} from './op-joints.js';
import * as T from 'three';
import {actors,outfit} from './op-actors.js';
import {createRig,plant,settleProne,tuckLegs} from './op-rig.js';
import {Gait} from './op-gait.js';
import {poseLayers,bendAbdomen,createLegBlend,redistributeHipPitch,bendClothJoints,supportPelvis} from './op-pose.js';
import {operatorRig,vestModel} from './op-actor-body.js';
import {headModel,visibleFace} from './op-actor-heads.js';
import {createFace} from './op-actor-face.js';
import {gearTier,linkTier} from './op-quality.js';
import {weapons,createGun} from './op-weapons.js';
import {dress,finish as gearMaterial} from './op-finish.js';
import {clamp,ramp,PI} from './op-geometry.js';
import {toolModel} from './melee-gear.js';
import {meleeWeapons} from './melee-data.js';

// A common combat capsule is shared irrespective of cosmetic selection.
const sizes=[[1,1,1],[.989,.996,.995],[1.012,1.004,1.008],[.995,1.002,.995],[.99,.998,.994],[1.006,1.002,1.006]];
const sides=[-1,1],down=new T.Vector3(0,-1,0),axisX=new T.Vector3(1,0,0);
const delta=new T.Vector3(),pole=new T.Vector3(),elbow=new T.Vector3(),wrist=new T.Vector3();
const segment=new T.Vector3(),alongGrip=new T.Vector3();
const supportUp=new T.Vector3(),supportSide=new T.Vector3();
function align(node,a,b,length){
  segment.subVectors(b,a);
  const span=segment.length();
  node.position.copy(a);
  node.quaternion.setFromUnitVectors(down,segment.multiplyScalar(1/Math.max(span,.001)));
  node.scale.y=span/length;
}
function reach(b,s,spec,pistol,handTarget=null,handRotation=null,canSlide=false,supportPole=null,support=null){
  const k=s<0?'L':'R';
  const upper=b['upper'+k],lower=b['lower'+k],palm=b['palm'+k];
  if(handTarget)wrist.copy(handTarget);
  else{
    if(s===1)wrist.set(.042,-.114,.102);
    else if(pistol)wrist.set(-.056,-.115,.052);
    else wrist.set((spec.handX??0)*.001-.066,(spec.handY??(spec.action==='pump'?-23:0))*.001-.045,spec.hand*.001+.056);
    wrist.applyQuaternion(b.weapon.quaternion).add(b.weapon.position);
  }
  const shoulder=upper.position;
  delta.subVectors(wrist,shoulder);
  if(canSlide&&s<0&&!pistol&&delta.lengthSq()>.592**2){
    // Slide the support hand back along a long fore-end before solving the
    // elbow. The trigger hand and direction of the weapon remain fixed.
    alongGrip.set(0,0,1).applyQuaternion(b.weapon.quaternion);
    const span=-delta.dot(alongGrip),extra=delta.lengthSq()-.592**2;
    const travel=Math.min(-spec.hand*.001-.084,span-Math.sqrt(Math.max(0,span*span-extra)));
    if(travel>0){
      wrist.addScaledVector(alongGrip,travel);delta.subVectors(wrist,shoulder);
    }
  }
  palm.position.copy(wrist);palm.quaternion.copy(handRotation||b.weapon.quaternion);
  const d=Math.max(.016,delta.length());
  delta.multiplyScalar(1/d);
  const u=.318,v=.282;
  const along=(u*u-v*v+d*d)/(2*d);
  const offset=Math.sqrt(Math.max(.0015,u*u-along*along));
  if(supportPole)pole.copy(supportPole);else pole.set(s*.42,-1,.58);
  pole.addScaledVector(delta,-pole.dot(delta));
  if(pole.lengthSq()<.00001)pole.set(s,0,0).addScaledVector(delta,-s*delta.x);
  pole.normalize();
  elbow.copy(shoulder).addScaledVector(delta,along);
  // Near the resting floor the elbow lies on the same two-link IK circle.
  // Rotate its bend plane to prevent support-side clothing from entering
  // the floor, while keeping the authored arm lengths and wrist position.
  if(support){
    supportUp.copy(support.up).addScaledVector(delta,-support.up.dot(delta));
    const vertical=supportUp.length();
    if(vertical>.0001){
      supportUp.multiplyScalar(1/vertical);
      const baseY=support.origin+elbow.dot(support.up),old=pole.dot(supportUp);
      const need=Math.max(-1,Math.min(1,(support.minY-baseY)/(offset*vertical)));
      if(need>old){
        const y=old+(need-old)*support.weight;
        supportSide.copy(pole).addScaledVector(supportUp,-old);
        if(supportSide.lengthSq()<.0001)supportSide.crossVectors(delta,supportUp).multiplyScalar(s);
        supportSide.normalize();
        pole.copy(supportUp).multiplyScalar(y).addScaledVector(supportSide,Math.sqrt(Math.max(0,1-y*y)));
      }
    }
  }
  elbow.addScaledVector(pole,offset);
  const flat=ramp(.52,1,-b.hip.rotation.x/1.383);
  if(flat>0){
    const pitch=b.hip.rotation.x+b.body.rotation.x;
    const h=b.hip.position.y+.042*Math.cos(b.hip.rotation.x)+elbow.y*Math.cos(pitch)-elbow.z*Math.sin(pitch);
    const support=Math.max(.107,h+(.133-h)*flat);
    elbow.z+=(h-support)/Math.min(-.2,Math.sin(pitch));
  }
  align(upper,shoulder,elbow,u);align(lower,elbow,wrist,v);
}
export function createOperator(scene,appearance={},weaponId=0,skin=0,parts=null){
  // Legacy mesh tools have six body templates. Preserve the complete
  // selection for inspectors even when no V4 assets have been registered.
  const choice=outfit(appearance),tier=gearTier();
  const a={...choice,actor:choice.actor%sizes.length};
  const rig=createRig(scene,operatorRig(a.actor,tier));
  const {root,mesh,bones:b,mat}=rig;
  // Collapse the CC0 cervical chain into the head attachment. Shoulders
  // follow clavicle arcs before the two-bone arm solve, so grips stay locked.
  const bodyBind=b.body.position.clone(),abdomenBind=b.abdomen.position.clone(),headBind=b.head.position.clone(),shoulderBind=[b.upperL.position.clone(),b.upperR.position.clone()];
  const legBlend=createLegBlend(b),leftLegBind=b.legL.position.clone(),rightLegBind=b.legR.position.clone();
  const jointDelta=new T.Vector3(),jointEuler=new T.Euler();
  function upperPose(breath,hit,shoot,wave){
    const rot=b.head.rotation;
    b.head.position.copy(headBind);
    for(let i=0;i<neck.length;i++){
      const link=neck[i],f=(i+1)*.18;
      jointEuler.set(f*rot.x,f*rot.y,f*rot.z);
      jointDelta.fromArray(link).applyEuler(jointEuler);
      b.head.position.x+=jointDelta.x-link[0];
      b.head.position.y+=jointDelta.y-link[1];
      b.head.position.z+=jointDelta.z-link[2];
    }
    for(let i=0;i<2;i++){
      const s=sides[i],upper=i?b.upperR:b.upperL;
      const lift=.045*breath+.07*hit+.069*shoot*(i?1:.4);
      const forward=.094*(1-display)+.045*s*wave-.12*shoot+.047*s*rot.y;
      jointEuler.set(0,s*forward,s*lift);
      jointDelta.set(s*clavicle[0],clavicle[1],clavicle[2]).applyEuler(jointEuler);
      upper.position.copy(shoulderBind[i]).add(jointDelta);
      upper.position.x-=s*clavicle[0];upper.position.y-=clavicle[1];upper.position.z-=clavicle[2];
    }
  }
  mesh.scale.set(...sizes[a.actor]);
  const gait=new Gait(root,b,mesh.scale,a.actor*2.39);
  mesh.boundingSphere.radius=2.06;
  root.name=actors[choice.actor];root.userData.appearance=choice;
  dress(mat,a);
  const equipment=gearMaterial();
  dress(equipment,a);
  let head=headModel(a.actor,a.head,tier);
  const face=new T.Mesh(head.geometry,equipment);
  face.name='Headgear';b.head.add(face);face.receiveShadow=true;
  const exposed=visibleFace(a.actor,a.head)?createFace(a.actor):null;
  if(exposed)b.head.add(exposed);
  const armour=a.vest?new T.Mesh(vestModel(a.vest,tier),equipment):null;
  if(armour){armour.name='Plate carrier';armour.receiveShadow=true;b.body.add(armour);}
  linkTier(mat,t=>{
    mesh.geometry=operatorRig(a.actor,t).geometry;
    const next=headModel(a.actor,a.head,t);
    face.geometry=next.geometry;head.release();head=next;
    if(armour)armour.geometry=vestModel(a.vest,t);
  });
  let gun,spec,finish,partKey,phase=0,t=0,display=0,melee=-1,tool,second;
  const handTarget=new T.Vector3(),handRotation=new T.Quaternion(),rotation=new T.Euler();
  const before=new T.Vector3(),after=new T.Vector3(),shift=new T.Vector3();
  const parentInverse=new T.Quaternion(),aim=new T.Quaternion();
  const standItemPos=new T.Vector3(),standItemRotation=new T.Quaternion();
  function headCentre(out){
    return out.set(0,.127,-.018).applyQuaternion(b.head.quaternion).add(b.head.position);
  }
  // Work in the hip's frame so the leg IK and boot contacts are untouched.
  // Rotate the spine and counter-rotate the neck. Solve the residual at the
  // belt so every body size reaches the same authoritative 39 cm offset.
  function combatPose(lean,pitch,pistol,shoot,standing=1){
    const body=b.body,head=b.head,gunBone=b.weapon;
    parentInverse.copy(b.hip.quaternion).invert();
    if(lean){
      headCentre(before).applyQuaternion(body.quaternion);
      body.rotation.z-=.55*lean;
      head.rotation.z+=.31*lean;
      headCentre(after).applyQuaternion(body.quaternion);
      shift.set(.39*lean/mesh.scale.x,-.09*Math.abs(lean)/mesh.scale.y,0).applyQuaternion(parentInverse);
      body.position.add(shift.add(before).sub(after));
    }
    if(melee>=0||standing<.001)return;
    standItemPos.copy(gunBone.position);standItemRotation.copy(gunBone.quaternion);
    parentInverse.premultiply(aim.copy(body.quaternion).invert());
    const angle=Math.atan2(Math.sin(pitch)/mesh.scale.y,Math.cos(pitch)/mesh.scale.z);
    // Keep the bore on the aim ray even while the parent torso rolls.
    // Both wrists are subsequently solved from this transformed mount.
    aim.setFromEuler(rotation.set(angle,0,-.139*lean,'YXZ'));
    gunBone.quaternion.multiplyQuaternions(parentInverse,aim);
    const distance=pistol?.382-.128*ramp(.32,1.42,pitch):.247;
    shift.set(pistol?.041:.088,pistol?-.244:-.195,-distance-(a.vest>=3?.035:0)+.027*shoot);
    shift.applyAxisAngle(axisX,pitch*.54).applyQuaternion(parentInverse);
    gunBone.position.copy(headCentre(before)).add(shift).lerp(standItemPos,1-standing);
    gunBone.quaternion.slerp(standItemRotation,1-standing);
  }
  function setWeapon(index,skinId=0,attachments=null){
    const next=weapons[index]||weapons[0];
    const key=Array.isArray(attachments)?attachments.join(','):JSON.stringify(attachments);
    if(next===spec&&skinId===finish&&partKey===key)return;
    gun?.userData.dispose?.();
    spec=next;finish=skinId;partKey=key;gun=createGun(spec.id,skinId,attachments);
    b.weapon.add(gun);
    gun.visible=melee<0;
    root.userData.weapon=spec.id;
  }
  function setMelee(id=-1){
    const next=Number.isInteger(id)&&meleeWeapons[id]?id:-1;
    if(next===melee)return;
    tool?.userData.dispose();second?.userData.dispose();tool=second=null;
    melee=next;root.userData.melee=melee;
    gun.visible=melee<0;
    if(melee>0){tool=toolModel(melee);b.weapon.add(tool);}
    if(melee===7){
      second=toolModel(7);
      b.palmL.add(second);
      second.position.set(.042,0,-.052);
    }
  }
  function actionPose(state,prone,climb,tuck,wave,breath){
    const m=meleeWeapons[melee];
    const p=clamp(state.meleeProgress||0),heavy=!!state.meleeHeavy;
    const contact=m?(heavy?m.heavyImpact:m.impact):.5;
    const strike=ramp(contact*.47,contact,p)*(1-ramp(contact+.02,.909,p));
    const wind=ramp(0,contact*.51,p)*(1-ramp(contact*.51,contact,p));
    const fists=melee===0||melee===7;
    const long=melee===5||melee===9;
    const punchSide=state.meleeSide||1;
    const knuckle=fists&&punchSide===-1?0:strike;
    if(melee>=0){
      const pitch=fists?.08:long?-.65:-.452;
      b.weapon.position.set((fists?.163:.214)+.11*wind-(fists?.092:.232)*knuckle+.019*wave,
        (fists?.392:.263)+.084*wind+.035*strike+.006*breath,
        (fists?-.343:-.391)+.101*wind-.175*knuckle);
      b.weapon.rotation.set(pitch+.49*wind-(fists?.12:.94)*strike,
        .38-.35*wind+.36*strike,.145-.51*wind+.44*strike,'YXZ');
      if(prone){
        b.weapon.position.y+=.439*prone;b.weapon.position.z+=.343*prone;
        b.weapon.rotation.x+=1.287*prone;
      }
    }
    gun.visible=melee<0&&tuck<.044;
    if(tool)tool.visible=tuck<.044;
    if(second)second.visible=tuck<.044;
    for(const s of sides){
      if(melee<0){
        reach(b,s,spec,spec.proto===5,null,null,Number.isFinite(state.lean)&&!prone&&!climb);
      }else{
        if(s===1||long){
          if(s===1)handTarget.set(.021,-.008,.077);
          else handTarget.set(-.067,.087,.066);
          handTarget.applyQuaternion(b.weapon.quaternion).add(b.weapon.position);
          handRotation.copy(b.weapon.quaternion);
        }else{
          const jab=fists&&punchSide===-1?strike:0;
          handTarget.set(-.196+.052*jab,.383+.022*strike+.422*prone,-.336-.183*jab+.312*prone);
          handRotation.setFromEuler(rotation.set(-.225+1.27*prone,-.46,.17+.18*jab));
        }
        reach(b,s,spec,false,handTarget,handRotation);
      }
      const grab=ramp(.015,.56,tuck);
      if(grab>0){
        const bend=ramp(.125,.681,climb),palm=b[s<0?'palmL':'palmR'];
        handTarget.set(s*.195,.515-.427*bend,-.446+.107*bend).lerp(palm.position,1-grab);
        handRotation.setFromEuler(rotation.set(-.47+.35*bend,s*.09,s*.31)).slerp(palm.quaternion,1-grab);
        reach(b,s,spec,false,handTarget,handRotation);
      }
    }
  }
  const relaxTarget=new T.Vector3(),relaxRotation=new T.Quaternion();
  const shoulderAt=new T.Vector3(),groundPole=new T.Vector3(),bendPole=new T.Vector3(),restSpan=new T.Vector3();
  const carryStart=new T.Vector3(),carryRotation=new T.Quaternion(),groundVector=new T.Vector3();
  const bodyMatrix=new T.Matrix4(),toBody=new T.Matrix4(),groundQuat=new T.Quaternion();
  const propBox=new T.Box3(),groundOrigin=new T.Vector3();
  const elbowSupport={up:new T.Vector3(),origin:0,minY:.12,weight:0};
  const collapseSide=(a.actor%2?1:-1),collapseVariation=(a.actor%3)*.054;
  function collapsePose(amount){
    const rest=ramp(.12,.96,amount);
    if(!rest)return;

    // Work in the model's ground frame so that a horizontally rotated torso
    // cannot leave a forearm or an object floating above the floor.
    b.hip.updateMatrix();b.body.updateMatrix();
    bodyMatrix.multiplyMatrices(b.hip.matrix,b.body.matrix);
    toBody.copy(bodyMatrix).invert();
    groundQuat.copy(b.hip.quaternion).multiply(b.body.quaternion).invert();
    elbowSupport.up.set(0,1,0).applyQuaternion(groundQuat);
    elbowSupport.origin=bodyMatrix.elements[13];
    elbowSupport.minY=a.actor===2||a.actor===5?.135:.118;
    elbowSupport.weight=rest;
    for(const s of sides){
      const k=s<0?'L':'R',palm=b['palm'+k];
      shoulderAt.copy(b['upper'+k].position).applyMatrix4(bodyMatrix);
      relaxTarget.set(shoulderAt.x+s*(.265+collapseVariation),.072,
        shoulderAt.z-.285+s*collapseSide*.056);
      restSpan.copy(relaxTarget).sub(shoulderAt).clampLength(0,.54);
      relaxTarget.copy(shoulderAt).add(restSpan).applyMatrix4(toBody);
      handTarget.copy(palm.position).lerp(relaxTarget,rest);
      relaxRotation.setFromEuler(rotation.set(.08,s*.93,0,'YXZ')).premultiply(groundQuat);
      handRotation.copy(palm.quaternion).slerp(relaxRotation,rest);
      // Change the bend plane as the hand releases, placing both forearms
      // near the support surface rather than retaining their standing pose.
      groundPole.set(s*.25,-1,.19).applyQuaternion(groundQuat);
      bendPole.set(s*.42,-1,.58).lerp(groundPole,rest);
      reach(b,s,spec,false,handTarget,handRotation,false,bendPole,elbowSupport);
    }

    // Cosmetic carried prop: determine its resting height from its rendered
    // bounds. Preserve the original state at the beginning of the blend.
    carryStart.copy(b.weapon.position);carryRotation.copy(b.weapon.quaternion);
    relaxTarget.set(collapseSide*(.48+collapseVariation),.08,.15).applyMatrix4(toBody);
    relaxRotation.setFromEuler(rotation.set(0,collapseSide*.79,collapseSide*PI*.5,'YXZ')).premultiply(groundQuat);
    b.weapon.position.copy(relaxTarget);b.weapon.quaternion.copy(relaxRotation);
    const object=melee<0?gun:tool;
    if(object){
      root.updateMatrixWorld(true);
      propBox.setFromObject(object);
      root.getWorldPosition(groundOrigin);
      const lift=(groundOrigin.y+.018-propBox.min.y)/Math.max(.001,mesh.scale.y);
      if(Number.isFinite(lift)){
        groundVector.set(0,lift,0).applyQuaternion(groundQuat);
        relaxTarget.add(groundVector);
      }
    }
    b.weapon.position.copy(carryStart).lerp(relaxTarget,rest);
    b.weapon.quaternion.copy(carryRotation).slerp(relaxRotation,rest);
  }
  function update(dt,state={}){
    t=state.time??(t+dt);
    const {death,fall,crouch,prone,climb,locomotion}=poseLayers(state);
    b.legL.position.copy(leftLegBind);b.legR.position.copy(rightLegBind);
    const shoot=clamp(state.shoot||0)*(1-fall),hit=clamp(state.hit||0)*(1-fall),pitch=state.aimPitch||0;
    const tuck=ramp(0,.17,climb)*(1-ramp(.766,1,climb));
    const show=state.display?1:0;
    const replicated=!show&&Number.isFinite(state.lean);
    const onFoot=replicated&&locomotion>.001;
    // Keep contacts alive during the transition, then continuously fade
    // their pose into the lower-body layer instead of resetting at the first
    // nonzero prone/climb/fall sample. Absolute snapshots remain seekable.
    const walking=gait.sample(dt,state,!onFoot);
    const rawSpeed=clamp(state.speed||0),speed=(onFoot&&dt>0?(walking?gait.weight:0):rawSpeed)*(1-fall);
    display=dt<=0||replicated?show:display+(show-display)*(1-Math.exp(-dt*12));
    exposed?.userData.animateFace(t,display,hit);
    if(walking)phase=gait.cycle;
    else if(Number.isFinite(state.time))phase=state.time*(5.3+6.21*speed);
    else phase+=dt*(5.3+6.21*speed);
    const breath=Math.sin(t*1.91+a.actor*.54),wave=(walking?gait.wave:Math.sin(phase))*speed;
    const scan=Math.sin(t*.68+a.actor*.41)*display;
    const pivot=Math.sin(t*.53)*display;
    const side=walking?gait.strafe*speed:clamp(Math.abs(state.strafe||0))*Math.sign(state.strafe||0);
    const planted=1-speed*.86;
    const stance=replicated?crouch*(1-prone)*(1-tuck)*(1-fall):0;
    const back=.169*stance;
    const bob=walking?.034*speed*gait.sway*gait.sway+.017*gait.run*speed:.017*speed*(1+Math.cos(phase*2));
    // A moving leg needs reserve reach for the planted sole. Set a smooth
    // lower centre of mass before solving contacts, rather than allowing the
    // reach clamp to alternately sink and spring the pelvis in each stride.
    const middleStride=ramp(1.0,1.58,gait.velocity)*(1-gait.run);
    const supportSink=walking?(.018+.047*gait.run+.04*middleStride+.014*Math.abs(gait.strafe)+.009*Math.abs(gait.turn))*speed*locomotion:0;
    const height=.945+.004*breath-bob-.305*crouch-.247*stance-supportSink;
    b.hip.position.set(.023*(walking?gait.sway:Math.cos(phase))*speed+.009*pivot*planted+.038*collapseSide*fall,height*(1-fall)+.232*fall,.092*fall+back);
    b.hip.rotation.set(0,.078*wave*(walking?gait.fwd:1)-.075*display+.09*collapseSide*fall,.065*collapseSide*fall);
    b.body.position.copy(bodyBind);
    b.body.rotation.set(-.054-.087*crouch-.283*stance-.067*speed+.009*breath+.124*hit+1.72*fall,.068*display-.061*wave+.026*pivot,-.038*wave-.078*side+.115*collapseSide*fall);
    b.head.rotation.set(.054+.4*pitch+.042*speed-.064*display+.012*breath+.324*stance,.088*scan-.015*display+.026*wave,.021*breath-.15*hit+.069*side);
    if(walking&&locomotion>.999)gait.pose(.187+.055*crouch,.134);
    else {
    for(const s of sides){
      const stride=s*Math.sin(phase)*speed;
      const f=-s*.134*(1-speed)+.296*stride*(1-.68*Math.abs(side))+.81*fall+back;
      const lift=Math.max(0,s*Math.cos(phase))*speed;
      b[s<0?'shinL':'shinR'].rotation.z=0;
      plant(b,s,b.hip.position.y,f,s*(.083+.055*crouch+.066*fall)+side*stride*.219-.009*pivot*planted,.127*lift+(.02+(s*collapseSide<0?.017:0))*fall,.74*fall-.17*lift);
    }
    if(walking&&locomotion>.001){
      legBlend.capture();
      gait.pose(.187+.055*crouch,.134);
      legBlend.apply(locomotion);
    }
    }
    settleProne(b,prone,state.crawlCycle??phase,speed);
    tuckLegs(b,climb,state.vault||0);
    if(prone>0){
      b.body.rotation.x+=(.062-b.body.rotation.x)*prone;
      b.head.rotation.x+=(1.142+.27*pitch-b.head.rotation.x)*prone;
    }
    b.body.rotation.x-=.44*tuck;
    b.head.rotation.x+=.28*tuck;
    const pistol=spec.proto===5;
    const stop=pistol?.44:.302;
    b.weapon.position.set((pistol?.044:.117)-(pistol?.019:.057)*display,
      .428-(pistol?.029:.119)*display+.006*breath-.018*speed-.022*hit+.009*Math.cos(phase*2)*speed,
      -stop-(a.vest>=3?.044:0)+.029*shoot+.006*wave-.009*display);
    b.weapon.rotation.set(.054+pitch*(1-display)-display*(pistol?.55:.345)+.062*shoot-.014*wave+.04*speed+.011*breath,
      .038+display*(pistol?.75:.923)+.031*pivot+.044*wave,-.062*display-.03*wave-.037*breath,'YXZ');
    if(prone){
      b.weapon.position.lerp(handTarget.set(.127,pistol?.846:.704,-.004),prone);
      b.weapon.rotation.x+=(1.319+.31*pitch-b.weapon.rotation.x)*prone;
      b.weapon.rotation.y+=(.056-b.weapon.rotation.y)*prone;
      b.weapon.rotation.z*=1-prone;
    }
    upperPose(breath,hit,shoot,wave);
    const sideSupport=replicated?Math.max(-1,Math.min(1,state.lean))*locomotion:0;
    if(replicated)combatPose(sideSupport,pitch,pistol,shoot,locomotion);
    actionPose(state,prone,climb,tuck,wave,breath);
    collapsePose(death);
    redistributeHipPitch(b,fall*1.06);
    supportPelvis(b,sideSupport,stance);
    bendAbdomen(b,bodyBind,abdomenBind);
    bendClothJoints(b);
    mat.userData.gear.gearHit.value=hit*.51;
    equipment.userData.gear.gearHit.value=hit*.51;
  }
  setWeapon(weaponId,skin,parts);update(0,{display:true});
  return {root,update,setWeapon,setMelee,getMuzzle(out=new T.Vector3()){
    if(melee>=0)return b.weapon.localToWorld(out.set(0,meleeWeapons[melee].reach,0));
    return b.weapon.localToWorld(out.set(0,(spec.muzzleY??0)*.001,(gun?.userData.muzzle??spec.muzzle)*.001));
  },dispose(){gun?.userData.dispose?.();tool?.userData.dispose();second?.userData.dispose();head.release();exposed?.material.dispose();equipment.dispose();rig.dispose();}};
}
