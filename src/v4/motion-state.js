import {runningCycle,crossCycle} from './motion-running.js';
import {ACTION,V4_RELEASE} from './motion-actions.js';
import {TAU,loop,ease,clamp,invSmooth,mix} from './motion-ik.js';

const terrainKeys=['climbHeight','climbTuck','climbDepth','climbEdgeAngle','climbEdgeDot','climbStartY','climbLandingY','climbEndReach','climbReach'];
const unit=x=>Number.isFinite(x)?clamp(x):0;
const signSide=x=>x>0?'Right':'Left';
function describe(base,phase,s,explicit=false){
  const a=ACTION[base];
  if(!a)throw Error('Unknown V4 action '+base);
  const t=unit(phase),melee=Number.isInteger(s.melee)&&s.melee>=0?s.melee:a.melee;
  const able=melee<0&&s.armed!==false;
  const prop=base==='Grenade_Throw';
  return {
    name:base,phase:t,duration:a.duration,kind:a.kind,base,basePhase:t,
    armed:a.armed&&able,explicit,melee:prop||base==='Down'||base==='Climb'||base==='Vault'||base==='Heal'?-1:melee,
    meleeProgress:a.melee>=0?t:unit(s.meleeProgress),meleeHeavy:base==='MeleeHeavy'||!!s.meleeHeavy,
    meleeSide:s.meleeSide===-1?-1:1,reloadProgress:base==='Reload'?t:0,
    switchProgress:base==='Switch'?t:0,inspectProgress:base==='Inspect'?t:0,
    throwProgress:prop?t:0,throwType:s.throwType||'frag',grenadeHeld:prop&&t<V4_RELEASE,
    released:prop&&t>=V4_RELEASE,release:false,move:false,aim:false,lean:0,
    support:a.support,stride:a.stride,dx:a.dx,dz:a.dz,turn:0,prone:0
  };
}
export function createTimeline(rig){
  const root=rig.root||rig.body;
  let lastX,lastZ,lastYaw,time,gait,mode,moving,run,prone,wasAir,land,fire,shoot,lastThrow,wasThrow,wasAim,lower;
  function reset(){
    lastX=root.position.x;lastZ=root.position.z;lastYaw=root.rotation.y;
    mode='';gait=time=prone=shoot=lastThrow=0;fire=land=-1;
    moving=run=wasAir=wasThrow=wasAim=false;lower=-1;
  }
  reset();
  function motion(dt,s){
    const t=Number.isFinite(s.time)?s.time:time+dt;
    time=t;
    const x=root.position.x,z=root.position.z,yaw=root.rotation.y;
    const dx=x-lastX,dz=z-lastZ,dist=Math.hypot(dx,dz);
    const dyaw=Math.atan2(Math.sin(yaw-lastYaw),Math.cos(yaw-lastYaw));
    lastX=x;lastZ=z;lastYaw=yaw;
    const valid=dt>0&&dt<=.32&&dist<Math.max(.92,dt*19);
    const travel=Number.isFinite(s.travel)?Math.max(0,s.travel):
      valid&&dist>1e-6?dist:unit(s.speed)*dt*4.25;
    const speed=Number.isFinite(s.locomotionSpeed)?clamp(s.locomotionSpeed,0,14):dt>0?Math.min(14,travel/dt):unit(s.speed)*4.25;
    const crouch=unit(s.crouch),low=unit(s.prone);
    const gettingUp=low+.00001<prone;
    prone=low;
    const armed=s.armed!==false&&!(s.melee>=0),prefix=armed?'Rifle_':'';
    const currentShot=unit(s.shoot);
    if(armed&&currentShot>shoot+.001)fire=0;
    else if(fire>=0){fire+=dt;if(fire>.21)fire=-1}
    shoot=currentShot;
    const aim=armed&&!!(s.aiming||s.ads>.15||fire>=0||currentShot>.035);
    if(wasAim&&!aim&&armed)lower=0;
    if(aim||!armed||s.display||s.reloadProgress||s.switchProgress||s.climb||s.throwProgress)lower=-1;
    if(lower>=0){lower+=dt/.32;if(lower>1)lower=-1}
    wasAim=aim;
    const lean=Number.isFinite(s.lean)?clamp(s.lean,-1,1):0;
    let fwd=s.forward||0,strafe=s.strafe||0;
    if(valid&&dist>1e-5){
      const sn=Math.sin(yaw),cs=Math.cos(yaw);
      fwd=(-dx*sn-dz*cs)/dist;strafe=(dx*cs-dz*sn)/dist;
    }
    const norm=Math.hypot(fwd,strafe)||1;
    fwd/=norm;strafe/=norm;
    const air=s.airborne!=null?!!s.airborne:s.jump>0&&s.jump<1;
    if(wasAir&&!air)land=0;
    else if(land>=0){land+=dt;if(land>.218)land=-1}
    wasAir=air;
    moving=speed>(moving?.055:.12);
    run=speed>(s.ads>.4?(run?2.96:3.35):(run?1.98:2.29))||s.sprinting===true;
    if(s.death>0)return describe('Down',s.death,s);
    if(s.climb>0){
      land=-1;
      const p=describe(s.vault?'Vault':'Climb',s.climb,s);
      p.grabDistance=s.grabDistance;
      p.eye=s.eye;p.physical=s.physical;
      p.ledgeHeight=s.ledgeHeight??(Number.isFinite(s.grabHeight)&&Number.isFinite(s.eye)?s.grabHeight+s.eye:undefined);
      p.climbHeight=s.climbHeight;
      return p;
    }
    if(s.throwProgress>0)return describe('Grenade_Throw',s.throwProgress,s);
    if(air||land>=0){
      const launch=armed?.46/1.8:.31,ground=armed?.98/1.8:.763;
      const phase=air?mix(launch,ground,unit(s.jump)):mix(ground,1,land/.218);
      const p=describe(prefix+'Jump',phase,s);
      p.flight=air;p.jumpPhase=unit(s.jump);p.aim=aim;p.shot=fire;
      return p;
    }
    if(s.slide>0){
      const slide=unit(s.slide),entry=.174+.36*(1-(1-clamp(slide/.325))**2);
      const advance=entry+.344*ease(.32,.84,slide);
      const p=describe(prefix+'Slide',mix(advance,.367,ease(.795,1,slide)),s);
      p.slideExit=ease(.795,1,slide);p.crouch=crouch;p.aim=aim;p.shot=fire;
      return p;
    }

    let p;
    if(low>.0001){
      if(low>.995&&moving){
        gait=loop(gait+travel/.68);
        const phase=Number.isFinite(s.crawlCycle)?loop(s.crawlCycle/TAU):gait;
        p=describe(prefix+'Crawl',phase,s);
      }else if(gettingUp)p=describe(prefix+'GetUp',1-invSmooth(low),s);
      else p=describe(prefix+'Prone',invSmooth(low),s);
      p.prone=low;
    }else if(moving){
      const lateral=Math.abs(strafe)>Math.abs(fwd)*(mode.endsWith('Left')||mode.endsWith('Right')?.86:1.09);
      const suffix=lateral?signSide(strafe):fwd<0?'Back':'';
      const crouched=crouch>.56;
      const next=crouched?'CrouchWalk':(run?'Run':'Walk')+suffix;
      // Rightward lateral animation plants the right foot first.
      if(mode&&mode.endsWith('Right')!==next.endsWith('Right'))gait=loop(gait+.5);
      mode=next;
      const a=ACTION[prefix+next],stride=a.stride;
      const natural=stride/a.duration;
      const extension=clamp((speed/natural-1.34)*.29,0,crouched?.22:lateral?.66:.42);
      const dynamic=run&&!crouched&&!s.sourceMotion;
      const cycle=dynamic?(suffix?crossCycle(speed,lateral):runningCycle(speed)):null;
      const span=cycle?.stride??stride*(1+extension);
      gait=loop(gait+travel/span);
      p=describe(a.name,gait,s);
      p.move=true;p.stride=span;p.support=cycle?.support??a.support/(1+extension);p.speed=speed;
      const baseYaw=Math.atan2(-a.dx,-a.dz),desired=Math.atan2(-strafe,fwd||0);
      p.turn=Math.atan2(Math.sin(desired-baseYaw),Math.cos(desired-baseYaw));
      p.forward=fwd;p.strafe=strafe;

    }else if(crouch>.003){
      if(armed&&Math.abs(lean)>.002&&crouch>.98)p=describe('Rifle_Crouch'+signSide(lean),.37*invSmooth(Math.abs(lean)),s);
      else p=describe(prefix+'Crouch',crouch>.999?.69+.21*Math.sin(t*1.7):.44*invSmooth(crouch),s);
    }else if(armed&&Math.abs(lean)>.002){
      p=describe('Rifle_Lean'+signSide(lean),.37*invSmooth(Math.abs(lean)),s);
    }else if(armed&&fire>=0)p=describe('Rifle_Fire',.135+fire/1.8,s);
    else if(armed&&aim)p=describe('Rifle_Aim',loop(t/3),s);
    else if(armed&&lower>=0){
      p=describe('Rifle_Ready',.699+.252*lower,s);
      p.lowering=lower;
    }
    else if(armed)p=describe('Rifle_Ready',s.display?loop(t/3.2):.075+.049*Math.sin(t*1.65),s);
    else p=describe('Idle',loop(t/3.6),s);
    p.eye=s.eye;p.physical=s.physical;
    p.lean=lean;p.aim=aim;p.crouch=crouch;p.shot=fire;p.turnRate=valid?dyaw/dt:0;
    p.forward??=fwd;p.strafe??=strafe;
    let overlay='',phase=0;
    if(s.healProgress>0){overlay='Heal';phase=unit(s.healProgress);p.armed=false;p.melee=-1}
    else if(p.melee>=0){
      overlay=p.melee===0||p.melee===7?'Punch':p.meleeHeavy?'MeleeHeavy':'Melee';
      phase=p.meleeProgress;
    }else if(p.armed){
      if(s.reloadProgress>0){overlay='Reload';phase=p.reloadProgress=unit(s.reloadProgress)}
      else if(s.switchProgress>0){overlay='Switch';phase=p.switchProgress=unit(s.switchProgress)}
      else if(s.inspectProgress>0){overlay='Inspect';phase=p.inspectProgress=unit(s.inspectProgress)}
    }
    if(overlay){
      p.name=overlay;p.phase=phase;p.duration=ACTION[overlay].duration;p.kind=ACTION[overlay].kind;
    }
    return p;
  }
  function update(dt,s){
    const p=s.clip?describe(s.clip,s.phase,s,true):motion(dt,s);
    p.sourceMotion=s.sourceMotion===true;
    if(p.name==='Climb'||p.name==='Vault'){
      for(const key of terrainKeys)if(s[key]!=null)p[key]=s[key];
    }
    const throwing=p.name==='Grenade_Throw';
    p.release=p.released&&(!wasThrow||lastThrow<V4_RELEASE);
    wasThrow=throwing;lastThrow=p.throwProgress;
    return p;
  }
  return {update,reset};
}
