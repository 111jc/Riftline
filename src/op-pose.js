// Render-only character pose layers. Depends on normalized visual state, not
// gameplay, collision or replay logic. All posture weights are bounded.
import {Vector3,Quaternion,Euler} from 'three';
import {clamp,smooth} from './op-geometry.js';

export function poseLayers(state={}){
  const unit=value=>Number.isFinite(value)?clamp(value):0;
  const death=unit(state.death),fall=smooth(death);
  const prone=unit(state.prone)*(1-fall);
  const climb=unit(state.climb)*(1-fall)*(1-prone);
  const crouch=unit(state.crouch);
  return {death,fall,prone,climb,crouch,
    locomotion:(1-smooth(prone))*(1-smooth(climb))*(1-fall)};
}

// The auxiliary abdomen stays a sibling of body under hip. This preserves
// every existing body-relative attachment and the two-segment arm solver.
const displacement=new Vector3(),offset=new Vector3();
export function bendAbdomen(bones,bodyBind,abdomenBind){
  const {body,abdomen}=bones;
  if(!abdomen)return;
  abdomen.quaternion.identity().slerp(body.quaternion,.5);
  displacement.copy(body.position).sub(bodyBind).multiplyScalar(.5);
  offset.copy(abdomenBind).sub(bodyBind).applyQuaternion(abdomen.quaternion);
  abdomen.position.copy(bodyBind).add(displacement).add(offset);
}

// Distribute a settling torso's large tilt across pelvis and abdomen rather
// than folding the cloth at the waist. Counter-transform the original body
// and leg orientations, preserving their visually solved world-space poses.
const pitchAxis=new Vector3(1,0,0),counterPitch=new Quaternion();
export function redistributeHipPitch(bones,angle){
  if(Math.abs(angle)<1e-8)return;
  counterPitch.setFromAxisAngle(pitchAxis,angle);
  bones.hip.quaternion.multiply(counterPitch);
  counterPitch.invert();
  bones.body.position.applyQuaternion(counterPitch);
  bones.body.quaternion.premultiply(counterPitch);
  for(const name of ['legL','legR']){
    // These leg anchors are on the local X axis, so their positions are
    // invariant under this pitch. Their orientations are compensated.
    bones[name].quaternion.premultiply(counterPitch);
  }
}

// A small counterbalanced pelvis makes the torso flex through abdomen and hips
// rather than tilting a single rigid block. Preserve the actual world-space
// chest/legs by transforming direct children back into the previous frame.
// Callers restore the authored leg anchors before their next IK solve.
const supportEuler=new Euler(),supportRotation=new Quaternion(),supportInverse=new Quaternion();
const pelvisShift=new Vector3(),childShift=new Vector3();
export function supportPelvis(bones,lean,crouch){
  if(Math.abs(lean)+crouch<.000001)return;
  supportRotation.setFromEuler(supportEuler.set(.057*crouch,0,-.098*lean,'XYZ'));
  pelvisShift.set(-.022*lean,0,.018*crouch);
  bones.hip.position.add(pelvisShift);
  bones.hip.quaternion.multiply(supportRotation);
  supportInverse.copy(bones.hip.quaternion).invert();
  childShift.copy(pelvisShift).applyQuaternion(supportInverse);
  supportRotation.invert();
  for(const k of ['body','legL','legR']){
    const bone=bones[k];
    bone.position.applyQuaternion(supportRotation).sub(childShift);
    bone.quaternion.premultiply(supportRotation);
  }
}

// The elbow and knee helpers have no rigid attachments and never drive IK.
// Their local half-angle rotations preserve the fabric cross-section while
// the original adjacent bones still determine the actual hand and foot.
export function bendClothJoints(bones){
  for(const k of ['L','R']){
    const knee=bones['kneeBlend'+k],shin=bones['shin'+k];
    if(knee){
      const turn=clamp(shin.quaternion.angleTo(identity)/Math.PI);
      knee.quaternion.identity().slerp(shin.quaternion,.5);
      knee.scale.set(1+.055*turn,1,1+.045*turn);
    }
    const sleeve=bones['elbowBlend'+k],upper=bones['upper'+k],lower=bones['lower'+k];
    if(sleeve){
      const flex=clamp(upper.quaternion.angleTo(lower.quaternion)/Math.PI);
      sleeve.position.copy(lower.position);
      sleeve.quaternion.copy(upper.quaternion).slerp(lower.quaternion,.5);
      sleeve.scale.set(1+.06*flex,Math.max(.97,Math.min(1.03,(upper.scale.y+lower.scale.y)*.5)),1+.05*flex);
    }
  }
}
const identity=new Quaternion();

// Blend only the leg layer, at transitions. Normally the contact solver
// remains exact; weighting a single frame of a full-speed walk would slide.
export function createLegBlend(bones){
  const legs=['legL','shinL','bootL','legR','shinR','bootR'].map(k=>bones[k]);
  const rotations=legs.map(()=>new Quaternion()),hip=new Vector3();
  return {
    capture(){hip.copy(bones.hip.position);legs.forEach((b,i)=>rotations[i].copy(b.quaternion));},
    apply(weight){
      bones.hip.position.lerp(hip,1-weight);
      legs.forEach((b,i)=>b.quaternion.slerp(rotations[i],1-weight));
    }
  };
}
