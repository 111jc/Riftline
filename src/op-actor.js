import * as T from 'three';
import {actors,outfit} from './op-actors.js';
import {createRig,plant} from './op-rig.js';
import {operatorRig,vestModel} from './op-actor-body.js';
import {headModel} from './op-actor-heads.js';
import {gearTier,linkTier} from './op-quality.js';
import {weapons,createGun} from './op-weapons.js';
import {dress,finish as gearMaterial} from './op-finish.js';
import {clamp,smooth} from './op-geometry.js';

const sizes=[[1,1,1],[.90,.962,.955],[1.125,1.051,1.065],[.974,1.012,.992],[.942,.981,.957],[1.044,1.026,1.04]];
const sides=[-1,1],down=new T.Vector3(0,-1,0);
const delta=new T.Vector3(),pole=new T.Vector3(),elbow=new T.Vector3(),wrist=new T.Vector3();
const segment=new T.Vector3();
function align(node,a,b,length){
  segment.subVectors(b,a);
  const span=segment.length();
  node.position.copy(a);
  node.quaternion.setFromUnitVectors(down,segment.multiplyScalar(1/Math.max(span,.001)));
  node.scale.y=span/length;
}
function reach(b,s,spec,pistol){
  const k=s<0?'L':'R';
  const upper=b['upper'+k],lower=b['lower'+k],palm=b['palm'+k];
  if(s===1)wrist.set(.042,-.114,.102);
  else if(pistol)wrist.set(-.056,-.115,.052);
  else wrist.set((spec.handX??0)*.001-.066,(spec.handY??(spec.action==='pump'?-23:0))*.001-.045,spec.hand*.001+.056);
  wrist.applyQuaternion(b.weapon.quaternion).add(b.weapon.position);
  palm.position.copy(wrist);palm.quaternion.copy(b.weapon.quaternion);
  const shoulder=upper.position;
  delta.subVectors(wrist,shoulder);
  const d=Math.max(.016,delta.length());
  delta.multiplyScalar(1/d);
  const u=.318,v=.282;
  const along=(u*u-v*v+d*d)/(2*d);
  const offset=Math.sqrt(Math.max(.0015,u*u-along*along));
  pole.set(s*.42,-1,.58);
  pole.addScaledVector(delta,-pole.dot(delta)).normalize();
  elbow.copy(shoulder).addScaledVector(delta,along).addScaledVector(pole,offset);
  align(upper,shoulder,elbow,u);align(lower,elbow,wrist,v);
}
export function createOperator(scene,appearance={},weaponId=0,skin=0){
  const a=outfit(appearance),tier=gearTier();
  const rig=createRig(scene,operatorRig(a.actor,tier));
  const {root,mesh,bones:b,mat}=rig;
  mesh.scale.set(...sizes[a.actor]);
  mesh.boundingSphere.radius=2.06;
  root.name=actors[a.actor];root.userData.appearance=a;
  dress(mat,a);
  const equipment=gearMaterial();
  dress(equipment,a);
  let head=headModel(a.actor,a.head,tier);
  const face=new T.Mesh(head.geometry,equipment);
  face.name='Headgear';b.head.add(face);face.receiveShadow=true;
  const armour=a.vest?new T.Mesh(vestModel(a.vest,tier),equipment):null;
  if(armour){armour.name='Plate carrier';armour.receiveShadow=true;b.body.add(armour);}
  linkTier(mat,t=>{
    mesh.geometry=operatorRig(a.actor,t).geometry;
    const next=headModel(a.actor,a.head,t);
    face.geometry=next.geometry;head.release();head=next;
    if(armour)armour.geometry=vestModel(a.vest,t);
  });
  let gun,spec,finish,phase=0,t=0,display=0;
  function setWeapon(index,skinId=0){
    const next=weapons[index]||weapons[0];
    if(next===spec&&skinId===finish)return;
    gun?.userData.dispose?.();
    spec=next;finish=skinId;gun=createGun(spec.id,skinId);
    b.weapon.add(gun);
    root.userData.weapon=spec.id;
  }
  function update(dt,state={}){
    t=state.time??(t+dt);
    const speed=clamp(state.speed||0),shoot=clamp(state.shoot||0),hit=clamp(state.hit||0);
    const fall=smooth(state.death||0),crouch=clamp(state.crouch||0),pitch=state.aimPitch||0;
    const show=state.display?1:0;
    display=dt<=0?show:display+(show-display)*(1-Math.exp(-dt*12));
    phase+=dt*(5.3+6.21*speed);
    const breath=Math.sin(t*1.91+a.actor*.54),wave=Math.sin(phase)*speed;
    const height=.945+.004*breath-.017*speed*(1+Math.cos(phase*2))-.305*crouch;
    b.hip.position.set(.014*Math.cos(phase)*speed,height*(1-fall)+.22*fall,.092*fall);
    b.hip.rotation.y=.067*wave-.075*display;
    b.body.rotation.set(-.054-.087*crouch+.004*breath+.124*hit+1.72*fall,.068*display+.03*wave,-.021*wave);
    b.head.rotation.set(.054+.4*pitch-.046*display+.008*breath,.056*Math.sin(t*.81)+.02*display,.032*breath-.15*hit);
    for(const s of sides){
      const stride=s*Math.sin(phase)*speed;
      const f=-s*.121*(1-speed)+.296*stride+.81*fall;
      const lift=Math.max(0,s*Math.cos(phase))*speed;
      plant(b,s,b.hip.position.y,f,s*(.068+.055*crouch+.066*fall),.127*lift+.015*fall,.74*fall-.17*lift);
    }
    const pistol=spec.proto===5;
    const stop=pistol?.44:.302;
    b.weapon.position.set((pistol?.044:.117)-(pistol?.019:.057)*display,
      .428-(pistol?.029:.119)*display+.004*breath-.018*speed-.022*hit,
      -stop-(a.vest>=3?.044:0)+.029*shoot+.006*wave-.009*display);
    b.weapon.rotation.set(.054+pitch*(1-display)-display*(pistol?.55:.345)+.062*shoot-.014*wave,
      .038+display*(pistol?.75:.923),-.062*display-.03*wave,'YXZ');
    for(const s of sides)reach(b,s,spec,pistol);
    mat.userData.gear.gearHit.value=hit*.51;
    equipment.userData.gear.gearHit.value=hit*.51;
  }
  setWeapon(weaponId,skin);update(0,{display:true});
  return {root,update,setWeapon,getMuzzle(){
    return b.weapon.localToWorld(new T.Vector3(0,(spec.muzzleY??0)*.001,spec.muzzle*.001));
  },dispose(){gun?.userData.dispose?.();head.release();equipment.dispose();rig.dispose();}};
}
