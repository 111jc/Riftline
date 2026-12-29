import {Vector3,Quaternion} from 'three';
import {ACTION} from './motion-actions.js';
import {clamp,relative,ease} from './motion-ik.js';
import {UPPER} from './motion-sampler.js';
import {createLowPoses} from './motion-low.js';
import {traverseLedge} from './motion-climb.js';
import {upperAction,aimGun} from './motion-upper.js';
import {createCrossRun} from './motion-crossrun.js';
import {createRun} from './motion-run.js';
import {respondBody} from './body-response.js';
import {createGround} from './motion-ground.js';

const up=new Vector3(0,1,0),rotation=new Quaternion(),previous=new Quaternion(),offset=new Vector3(),point=new Vector3();
const directionKeys=/^(Rifle_)?(Walk|Run)/;
const kinematic=/^(Rifle_)?(Slide|Jump)$|^(Climb|Vault|Down|Grenade_Throw)$/;
const adding=/^(Punch|Melee|MeleeHeavy|Reload|Switch|Hit|Inspect|Heal)$/;
function swivel(b,angle){
  previous.copy(b.Hips.quaternion).multiply(b.Spine.quaternion);
  rotation.setFromAxisAngle(up,angle);
  b.Hips.quaternion.premultiply(rotation);
  b.Hips.position.applyQuaternion(rotation);
  b.Spine.quaternion.copy(b.Hips.quaternion).invert().multiply(previous);
}

export function createPoses(rig,ik,tracks){
  const {b}=ik,{sample:raw}=tracks;
  const low=createLowPoses(ik,tracks,rig),ground=createGround(rig,ik,tracks);
  const run=createRun(rig,ik,tracks),crossRun=createCrossRun(ik);
  function sample(p,s,dt){
    const n=p.base,t=p.basePhase,a=ACTION[n];
    if(!p.explicit&&n==='Prone')low.prone(p);
    else if(a.kind==='source'||a.kind==='check'){
      raw(n,t);
      if(!p.sourceMotion&&/^(Rifle_)?Run/.test(n)){
        p.enhancedRun=true;
        if(n.endsWith('Run'))run.apply(p,s,dt);else crossRun(p);
      }
      if(!p.explicit){
        if(p.flight&&s.physical){
          // Remove only the authored centre-of-mass arc. The controller
          // already moves through the ballistic path, and folded legs,
          // toe roll, asymmetry and the compression on landing remain.
          b.Hips.position.y=n==='Rifle_Jump'?.962:.998-.013*p.jumpPhase;
        }
        
        if(directionKeys.test(n)){
          if(p.turn)swivel(b,p.turn);
          if(p.aim)raw(p.shot>=0?'Rifle_Fire':'Rifle_Aim',p.shot>=0?.135+p.shot/1.8:t,UPPER);
        }
      }
    }else if(n==='Climb'||n==='Vault')traverseLedge(ik,tracks,p);
    else if(n.endsWith('CrouchWalk'))low.crouchWalk(p);
    else if(n.endsWith('Crawl'))low.crawl(p);
    else if(n==='Rifle_Prone'||n.endsWith('GetUp'))low.prone(p);
    else if(adding.test(n)){
      raw(n==='Heal'?'Idle':'Rifle_Aim',t);
    }else throw Error('Missing V4 motion '+n);
    if(!p.explicit&&!kinematic.test(n)){
      const pitch=clamp(s.aimPitch||0,-1.535,1.46);
      const aim=p.aim||!!p.lean||p.prone>.5;
      if(pitch){
        const tilt=pitch*(p.prone>.5?.045:.154);
        b.Spine.rotateX(-tilt*.52);b.Chest.rotateX(-tilt*.48);
        b.Neck.rotateX(-pitch*.265);b.Head.rotateX(-pitch*.285);
      }
      if(p.lean&&!n.includes('Lean')&&!n.endsWith('CrouchLeft')&&!n.endsWith('CrouchRight')){
        b.Spine.rotateZ(.227*p.lean);b.Chest.rotateZ(.145*p.lean);
      }
      if(p.armed&&aim)aimGun(ik,pitch,p.lean,clamp(s.shoot||0),p.prone,p.sourcePhase);
    }
    upperAction(ik,p,s);
    respondBody(ik,p,s);
  }

  function finish(p,s,dt){
    if(s.physical){
      const slide=p.base.endsWith('Slide'),jump=p.base.endsWith('Jump');
      if(p.prone>0||slide||jump){
        // The built-in clips are centred at the hips. Collision and aim
        // are centred near the eyes, particularly in the long slide pose.
        relative(b.Head,point,rotation);
        offset.set(0,.074,.018).applyQuaternion(rotation).add(point);
        b.Hips.position.x-=offset.x*.66;
        b.Hips.position.z-=offset.z*.91;
        if(!p.flight){
          const delta=Number.isFinite(s.eye)?s.eye-offset.y:0;
          const dy=delta>.112?clamp(delta-.112,0,.219):
            delta<-.115?clamp(delta+.115,-.15,0):0;
          ground.settle(dy,p.prone>.266);
        }
      }
    }
    if(!kinematic.test(p.base)&&!(p.prone>0))ground.apply(p,s,dt);
    else ground.reset();
    // Do not let a cross-fade turn the muzzle off the live aim vector.
    if(p.armed&&p.aim&&!adding.test(p.name)){
      aimGun(ik,s.aimPitch||0,p.lean,clamp(s.shoot||0),p.prone,p.sourcePhase);
    }
  }
  return {sample,finish,reset(){ground.reset();run.reset()}};
}
