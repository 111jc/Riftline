import {Vector3,Quaternion} from 'three';
import {V4_RELEASE} from './motion-actions.js';
import {keyName} from '../keybindings.js';

const clamp=x=>Math.max(0,Math.min(1,x));
const progress=(left,total)=>left>0?Math.max(.0001,clamp(1-left/total)):0;
const vec=()=>new Vector3();
const target=vec(),offset=vec(),focal=vec(),from=vec(),delta=vec();

// Keep the normal camera and aim for ballistics, interactions and skills.
// Move the view only for presentation, then undo that move before any
// input or simulation on the next frame. Never enable follow in PvP.
export function createFollow(g){
  const eye=vec(),angle=new Quaternion(),v={physical:true,groundAt:(x,z,top)=>g.field.floor(x,z,top,.002)};
  const last=vec();
  let fov,active=false,elapsed=0;
  function restore(){
    if(!active)return;
    const camera=g.camera;
    camera.position.copy(eye);camera.quaternion.copy(angle);camera.fov=fov;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    g.following=active=false;
  }
  function toggle(){
    if(g.mode!==3||g.remote||g.drone||g.car||g.respawn)return false;
    restore();g.followMode=!g.followMode;
    if(g.followMode){
      last.copy(g.pos);elapsed=0;
      g.body.resetGait?.();
      g.body.setWeapon(g.index,g.profile.skin[g.index],g.gun.attachments);
      g.body.setMelee(g.melee.active?g.melee.id:-1);
    }else{
      g.body.root.visible=false;g.legs.root.visible=true;
    }
    const key=Object.values(g.profile.bindings||{}).includes('Backquote')?keyName(g.profile,'F2')+' 训练武器库':'反引号键';
    g.msg(g.followMode?'训练跟拍  ·  用'+key+'返回':'第一人称',1.5);
    return g.followMode;
  }
  function followCamera(){
    const camera=g.camera;
    eye.copy(camera.position);angle.copy(camera.quaternion);fov=camera.fov;
    const crouch=g.crouch*(1-g.prone);
    const ly=g.prone>.4?.46:Math.max(.64,1.14-.37*crouch-.21*Number(g.slide>0));
    target.copy(g.pos);target.y+=Math.min(g.eye,ly);
    const pitch=Math.min(.84,Math.max(-1.14,g.pitch));
    offset.set(.91-g.ads*.33,.18+g.ads*.28,3.91-g.ads*1.96+.39*g.prone);
    offset.applyAxisAngle(axisX,pitch).applyAxisAngle(axisY,g.yaw);
    const length=offset.length();offset.normalize();
    const wall=g.cover(target,offset,length+.13);
    const distance=wall?Math.max(0,wall.dist-.158):length;
    // In very tight quarters first-person remains a clear view.
    if(distance<.78){g.body.root.visible=false;return}
    camera.position.copy(target).addScaledVector(offset,distance);
    camera.position.y=Math.max(camera.position.y,g.field.floor(camera.position.x,camera.position.z,camera.position.y+.04,.05)+.136);
    const depth=Math.max(1.2,Math.min(38,g.cursor?.dist||38));
    focal.copy(eye).addScaledVector(g.aim,depth);
    camera.lookAt(focal);
    // Widen in narrow passages so boots remain visible during traversal.
    const room=clamp((3.95-distance)/2.8);
    camera.fov=53+g.sprint*2-g.ads*13+room*23*(1-g.ads);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    g.legs.root.visible=false;g.following=active=true;
  }
  function advance(dt){
    if(g.car||g.drone){
      if(g.car)g.body.root.visible=false;
      g.toss=null;last.copy(g.pos);elapsed=0;return;
    }
    const toss=g.toss;
    if(!g.followMode&&!toss)return;
    elapsed+=dt;
    const phase=toss?Math.max(.0001,clamp((g.time-toss.at)/2)):0;
    const releasing=toss&&!toss.released&&phase>=V4_RELEASE;
    if(g.deferPose&&!releasing)return;
    const plan=g.mobility.plan,body=g.body,root=body.root;
    const yaw=plan?.yaw??(g.prone?g.proneYaw:g.yaw);
    root.position.copy(g.pos);root.rotation.y=yaw;root.visible=!!g.followMode;
    const floor=g.field.floor(g.pos.x,g.pos.z,g.pos.y+.04,.18);
    const gap=Math.max(0,g.pos.y-floor);
    g.bodyShadow.position.y=.012-gap;
    g.bodyShadow.material.opacity=.8/(1+gap*2.5);
    const dx=g.pos.x-last.x,dz=g.pos.z-last.z,l=Math.hypot(dx,dz),c=Math.cos(yaw),s=Math.sin(yaw);
    const moving=l>1e-5&&l<Math.max(.4,elapsed*16);
    const melee=g.melee.active?g.melee.id:-1;
    body.setMelee(melee);
    const air=!g.grounded&&!plan;
    Object.assign(v,{
      time:g.time,armed:melee<0,melee,meleeProgress:g.melee.progress,meleeHeavy:g.melee.heavy,meleeSide:g.melee.side,
      shoot:g.recoil,ammo:g.ammo.ammo,stock:g.ammo.stock,hit:clamp(g.hurtTime/.42),
      aimPitch:g.pitch+g.rise,ads:g.ads,aiming:g.ads>.14,lean:g.lean,nearWall:g.nearWall,
      speed:moving?clamp(l/Math.max(.001,elapsed*5)):0,sprint:g.sprint,sprinting:g.sprinting,
      travel:moving?l:0,forward:moving?-(dx*s+dz*c)/l:0,strafe:moving?(dx*c-dz*s)/l:0,
      yaw,eye:g.eye,airborne:air,jump:air?clamp((1-g.velocity.y/6.65)*.5):0,
      crouch:g.crouch,slide:progress(g.slide,.78),prone:g.prone,crawlCycle:g.state.crawlCycle||0,
      climb:g.climb,vault:g.state.vault,climbHeight:g.state.climbHeight,ledgeHeight:plan?plan.top-g.pos.y:0,
      grabDistance:g.state.grabDistance,grabHeight:g.state.grabHeight,
      climbTuck:!!plan?.tuck,climbDepth:plan?.depth,climbStartY:plan?.start.y,
      climbLandingY:plan?.stop.y,climbEndReach:plan?plan.length-plan.ledge:0,
      climbEdgeAngle:plan?.edgeAngle??0,climbEdgeDot:plan?.edgeDot??1,
      throwProgress:releasing?V4_RELEASE:phase,throwType:toss?.kind,
      reloadProgress:progress(g.reload,g.gun.reload),switchProgress:progress(g.swap,1),
      inspectProgress:progress(g.inspect,2.6),healProgress:progress(g.heal,g.healTime)
    });
    body.update(elapsed,v);
    last.copy(g.pos);elapsed=0;
    if(releasing){
      toss.released=true;
      g.throw(toss.type,false,handOrigin(g,body,g.eyePos));
    }
    if(toss&&phase>=1)g.toss=null;
    if(g.followMode&&!g.deferPose)followCamera();
  }
  return {advance,restore,toggle};
}
const axisX=new Vector3(1,0,0),axisY=new Vector3(0,1,0);
export function handOrigin(game,body,fallback){
  const node=body.rig?.bones.Grenade;
  if(!node)return fallback.clone();
  node.getWorldPosition(from);
  delta.subVectors(from,fallback);
  const d=delta.length();
  if(!(d>0&&d<1.25)||game.cover(fallback,delta.normalize(),d+.05))return fallback.clone();
  return from.clone();
}
