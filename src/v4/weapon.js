import {Vector3,Quaternion} from 'three';
import {weapons} from '../op-weapons.js';
import {normalizeAttachments} from '../attachments.js';
import {toolModel} from '../melee-gear.js';
import {meleeWeapons} from '../melee-data.js';
import {relative} from './motion-ik.js';
import {assemble} from './weapon-mechanism.js';
import {handShape} from './weapon-hands.js';
import {fitWeapon} from './weapon-fit.js';
import {releaseWeapon,settleWeapon} from './weapon-drop.js';
import {armSolver} from './weapon-ik.js';

const V=()=>new Vector3(),Q=()=>new Quaternion();
const p=V(),q=Q(),base=V(),inverse=Q(),unit=Q();
const toolSeat=new Vector3(0,.118,0),empty=V();
function alignTool(node,arm,shape,seat=empty){
  const {hand,chain}=arm;
  hand.set(shape,seat,unit);
  relative(chain.tip,base,q);
  node.quaternion.copy(q).multiply(inverse.copy(shape.rot).invert());
  node.position.copy(base).sub(p.copy(hand.p).applyQuaternion(node.quaternion));
}
function mounted(node){
  node.userData.v4Weapon=true;
  node.visible=false;return node;
}

export function createWeapon(rig){
  const {root,body,bones}=rig;
  const solve=armSolver(rig),{r,l}=solve;
  let id=-1,key='',m,fit,tool,second,melee=-1,armed=false,disposed=false;
  let dropped=null,carried=false,groundAt;
  function reset(){
    dropped=null;carried=false;armed=false;groundAt=null;
    if(m)m.root.visible=false;
    if(tool)tool.visible=false;
    if(second)second.visible=false;
    solve.restore();
  }
  function setWeapon(index=0,skin=0,parts=null){
    if(disposed)return;
    index=Number.isInteger(index)&&weapons[index]?index:0;
    const kit=normalizeAttachments(weapons[index],parts);
    const signature=index+'/'+skin+'/'+kit.join('.');
    if(signature===key)return;
    const next=assemble(index,skin,kit);
    const nextFit=fitWeapon(next);
    dropped=null;carried=false;
    m?.dispose();m=next;fit=nextFit;
    key=signature;id=index;
    body.add(mounted(m.root));
    rig.gun=m.root;rig.gunRig=m.gun;rig.gunFrame=m.frame;
    root.userData.weapon=index;
  }
  function setMelee(value=-1){
    if(disposed)return;
    const next=Number.isInteger(value)&&meleeWeapons[value]?value:-1;
    if(next===melee)return;
    tool?.userData.dispose();second?.userData.dispose();
    tool=second=null;melee=next;
    if(melee>0){
      tool=mounted(toolModel(melee));body.add(tool);
      if(melee===7){second=mounted(toolModel(melee));body.add(second)}
    }
    root.userData.melee=melee;
    if(m&&melee>=0)m.root.visible=false;
    rig.tool=tool;
  }
  function strike(pose){
    solve.capture();
    if(!melee){
      r.hand.poseFingers(handShape('fistR'));
      l.hand.poseFingers(handShape('fistL'));
      return;
    }
    alignTool(tool,r,handShape('verticalR'));
    if(second)alignTool(second,l,handShape('verticalL'));
    if(melee===5||melee===9){
      l.hand.set(handShape('verticalL'),toolSeat);
      solve.twoHanded(tool);
    }
    const t=pose.meleeProgress||0;
    tool.userData.pose?.(1,melee===3?.074*Math.sin(t*Math.PI*2):0);
  }
  function update(dt,state={},pose={}){
    if(disposed||!m)return;
    if(Number.isInteger(pose.melee)&&pose.melee>=0&&pose.melee!==melee)setMelee(pose.melee);
    const fighting=melee>=0&&!['Climb','Vault','Grenade_Throw','Heal','Down','Bind','Glove'].includes(pose.name);
    armed=melee<0&&(pose.armed??state.armed??true);
    if(!state.clip&&state.physical&&pose.name==='Down'&&melee<0&&(dropped||carried)){
      dropped??=releaseWeapon(rig,m,state.groundAt||groundAt);
      settleWeapon(dropped,m.root,pose.phase);
      return;
    }
    dropped=null;carried=armed&&!!state.physical&&!state.clip;
    if(state.groundAt)groundAt=state.groundAt;
    m.root.visible=armed;
    if(tool)tool.visible=fighting;
    if(second)second.visible=fighting;
    if(armed){
      m.update(dt,state,pose);
      solve.play(m,fit,pose,state);
    }else if(fighting)strike(pose);
  }
  function getMuzzle(out=V()){
    if(m?.root.visible)return m.root.localToWorld(out.copy(m.muzzle));
    if(tool?.visible)return tool.localToWorld(out.set(0,meleeWeapons[melee].reach,0));
    return bones.HandR.localToWorld(out.set(-.047,-.063,0));
  }
  function metrics(){
    const muzzle=getMuzzle(V()),visible=!!m?.root.visible;
    const wristR=bones.HandR.getWorldPosition(V()),wristL=bones.HandL.getWorldPosition(V());
    const targetR=armed?body.localToWorld(r.target.clone()):null;
    const targetL=armed?body.localToWorld(l.target.clone()):null;
    const direction=visible?m.bore.clone().applyQuaternion(m.root.getWorldQuaternion(q)):
      base.set(0,1,0).applyQuaternion((tool||bones.HandR).getWorldQuaternion(q));
    return {visible,id,melee,armed,dropped:!!dropped,kind:dropped?'released':fit?.support,action:m?.spec.action,
      muzzle:muzzle.toArray(),direction:direction.toArray(),muzzleLocal:m?.muzzle.toArray(),
      targetR:targetR?.toArray(),targetL:targetL?.toArray(),wristR:wristR.toArray(),wristL:wristL.toArray(),
      errorR:armed?wristR.distanceTo(targetR):null,errorL:armed?wristL.distanceTo(targetL):null,
      contactR:armed?r.hand.contact:null,contactL:armed?l.hand.contact:null,
      angleR:armed?r.angle:null,angleL:armed?l.angle:null,
      groundLimit:(m?.groundLimit||0)*180/Math.PI,groundLift:m?.groundLift||0,
      slide:fit?.slide||0,shift:solve.shift,stockGap:solve.gap,
      supportLocal:l.hand.p.toArray(),triggerLocal:r.hand.p.toArray()};
  }
  function dispose(){
    if(disposed)return;
    disposed=true;reset();m?.dispose();tool?.userData.dispose();second?.userData.dispose();
    rig.gun=rig.gunRig=rig.gunFrame=rig.tool=null;
  }
  return {setWeapon,setMelee,reset,update,getMuzzle,metrics,dispose,restore:solve.restore};
}
