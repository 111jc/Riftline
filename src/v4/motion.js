import {equipDressing} from './motion-dressing.js';
import {createProp} from '../fleet-props.js';
import {ACTION,V4_RELEASE} from './motion-actions.js';
import {createIK,ease} from './motion-ik.js';
import {createTimeline} from './motion-state.js';
import {bindMotion,ALL,LEGS,HIPS,SPINE,HEAD,ARMS} from './motion-sampler.js';
import {createPoses} from './motion-poses.js';

export {V4_ACTIONS,V4_SOURCE_NAMES,V4_RELEASE,V4_FIRE_PHASES} from './motion-actions.js';
export {sampleTraversal} from './motion-traversal.js';

function throwProps(rig){
  const node=rig.bones.Grenade,base=rig.body.getObjectByName('GrenadeProp');
  let charge,smoke;
  function update(p,s){
    const throwing=p.name==='Grenade_Throw';
    // In the stage playback, preserve the original free-flight keys. In the
    // game, only the authoritative projectile is drawn after hand release.
    const held=throwing&&p.phase<(s.physical?V4_RELEASE:.8);
    const type=s.physical?p.throwType:'frag';
    if(base)base.visible=held&&type==='frag';
    if(held&&type==='smoke'&&!smoke){
      smoke=createProp('grenade');smoke.scale.setScalar(.81);
      smoke.position.y=.012;node.add(smoke);
    }
    if(held&&type==='charge'&&!charge){
      charge=createProp('c4');charge.scale.setScalar(.56);
      charge.rotation.y=Math.PI/2;charge.position.z=.04;node.add(charge);
    }
    if(smoke)smoke.visible=held&&type==='smoke';
    if(charge)charge.visible=held&&type==='charge';
  }
  // createProp clones share the field's geometry and material pools.
  function dispose(){charge?.removeFromParent();smoke?.removeFromParent()}
  return {update,dispose};
}

export function createMotion(rig){
  const tracks=bindMotion(rig),ik=createIK(rig),timeline=createTimeline(rig);
  const poses=createPoses(rig,ik,tracks),props=throwProps(rig);
  const dressing=equipDressing(rig.bones.HandR);
  const last=tracks.buffer(),fade=tracks.buffer(),held=tracks.buffer();
  let hasHeld=false,fromArms=false;
  let previous=null,elapsed=0,duration=0,mask=ALL,disposed=false;
  function reset(){
    timeline.reset();poses.reset();previous=null;duration=elapsed=0;hasHeld=fromArms=false;
  }
  function update(dt=0,state={}){
    if(disposed)throw Error('V4 motion controller is disposed');
    dt=Number.isFinite(dt)?Math.max(0,dt):0;
    if(previous?.explicit&&!state.clip)reset();
    const p=timeline.update(dt,state);
    tracks.resetBind();
    poses.sample(p,state,dt);
    // Timeline scrubbing remains exact and independent of the prior frame.
    // In gameplay use the previous *pre-weapon* pose as the source so a
    // second transition can safely interrupt the first at any instant.
    if(p.explicit||!previous||previous.explicit||!dt||dt>.32){
      duration=0;
    }else if(previous.base!==p.base){
      fade.set(last);elapsed=0;
      // An unarmed Carbine key is the origin scaled almost to zero, not
      // a visible shoulder position. Never move a gun through the torso.
      fromArms=hasHeld&&previous.armed&&!p.armed;
      mask=p.armed===previous.armed?ALL:LEGS|HIPS|SPINE|HEAD|(fromArms?0:ARMS);
      duration=p.name==='Down'?.11:p.name==='Grenade_Throw'?.064:
        p.base.includes('Jump')?.065:p.base.includes('Slide')?.05:
        p.base==='Climb'||p.base==='Vault'?.063:p.prone>0?.076:
        p.move&&previous.move?.105:.128;
    }
    if(duration>0){
      elapsed+=dt;
      const prior=p.blend=1-ease(0,duration,elapsed);
      if(prior>0){
        tracks.mix(fade,prior,mask);
        if(fromArms)tracks.mix(held,prior,ARMS);
      }
      else duration=0;
    }
    if(!p.explicit){
      if(hasHeld&&(p.name==='Climb'||p.name==='Vault'||p.name==='Grenade_Throw')){
        tracks.mix(held,ease(.823,.985,p.phase),ARMS);
      }
      tracks.store(last);poses.finish(p,state,dt);
    }
    if(p.armed)ik.b.Carbine.scale.setScalar(1);
    if(p.name==='Grenade_Throw'&&p.grenadeHeld)ik.b.Grenade.scale.setScalar(1);
    props.update(p,state);dressing.update(p);
    previous=p;
    return p;
  }
  function capture(p){
    // Called after the weapon solves both arms. Use visible wrist/elbow
    // positions for a transition to an unarmed climb or a throw. Ordinary
    // armed cross-fades never reapply their IK on top of an old solution.
    if(!disposed&&p.armed&&!p.explicit){tracks.store(held,ARMS);hasHeld=true}
  }
  function dispose(){
    if(disposed)return;
    disposed=true;props.dispose();dressing.dispose();previous=null;
  }
  return {update,capture,reset,dispose,trackCount:tracks.count,actionCount:Object.keys(ACTION).length};
}
