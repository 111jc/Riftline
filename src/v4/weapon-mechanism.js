// Playback uses the armoury's actual assemblies and seat/stock/latch data.
// This layer stops at the weapon's moving contacts. The V4 skeleton solves
// both wrists from these frames independently of camera sway and screen FOV.
import {Vector3,Quaternion,Euler} from 'three';
import {buildGun} from '../op-weapons.js';
import {finish} from '../op-finish.js';
import {gripFrame,releasedCopy,exchange,showSpent,pivot,carryMag,charging,directLoad} from '../op-arms.js';
import {V4_FIRE_PHASES as shots} from './motion-actions.js';
import {PI,TAU,ramp,clamp} from '../op-geometry.js';

const pulse=(t,a,b,c,d)=>ramp(a,b,t)*(1-ramp(c,d,t));
const turn=new Euler(),gripPivot=new Vector3();
const orientation=(q,x,y,z)=>q.setFromEuler(turn.set(x,y,z,'YXZ'));
const {min,max,sin,cos}=Math,limit=(x,a,b)=>max(a,min(x,b));

export function assemble(index,skin,parts){
  const material=finish(skin);
  let rig;
  try{rig=buildGun(index,material,parts)}
  catch(error){material.dispose();throw error}
  const {root,spec}=rig,frame=gripFrame(spec,rig,index),spent=releasedCopy(rig);
  const muzzle=new Vector3(),boreDir=new Vector3(0,0,-1);
  const magNow=new Vector3(),contactQ=new Quaternion();
  const coupler=new Vector3(),knob=new Vector3();
  const motion={gun:rig,frame,root,spec,muzzle,bore:boreDir,seat:magNow,seatQ:contactQ,knob,
    grab:0,work:0,charge:0,open:0,age:90,slide:0,update,dispose};
  let lastKick=0,lastAmmo=-1,drumStep=0,spin=0,firedBore=0,elapsed=90,disposed=false;
  root.userData.dispose=dispose;
  function dispose(){
    if(disposed)return;
    disposed=true;root.removeFromParent();material.dispose();
  }
  const family=spec.proto;
  const direct=directLoad(spec.action)||!!spec.fixedBolt,flipped=spec.action==='breach';
  const launcher=spec.action==='launcher',frontRound=launcher&&frame.feedVector.z<-.09;
  const aftRound=launcher&&spec.mag>0;
  const pistol=family===5,pump=spec.action==='pump',shotgun=pump||spec.action==='tubeLoad';
  const manual=spec.action==='bolt'||!!spec.fixedBolt,revolver=spec.action==='revolver';
  const topLoad=index===14||spec.action==='top',belt=spec.action==='belt',drum=spec.action==='drum',helix=spec.action==='helix';
  const bullpup=spec.mag>100,heelFeed=pistol||index===34||spec.heelFeed;
  const chambers=spec.chambers||6,rotary=!!spec.rotary;
  function update(dt,state,pose){
    const reload=clamp(pose.reloadProgress??state.reloadProgress??(pose.name==='Reload'?pose.phase:0));
    const ammo=Number.isFinite(state.ammo)?state.ammo:-1;
    const empty=ammo===0;
    const raised=pulse(reload,0,.16,.77,1);
    const kick=clamp(state.shoot||state.recoil||0);
    const shot=(kick>.54&&kick>lastKick+.18)||(lastAmmo>=0&&ammo>=0&&ammo<lastAmmo);
    if(state.clip){
      // Absolute seeking is deterministic, including reverse playback.
      let count=0;
      if(pose.name==='Rifle_Fire')for(const p of shots)if(pose.phase>=p)count++;
      elapsed=count?(pose.phase-shots[count-1])*(pose.duration||1.8):90;
      drumStep=count%chambers;firedBore=count%(spec.bores||1);
      spin=(firedBore+(count?ramp(0,.125,elapsed):0))*TAU/(spec.bores||1);
    }else{
      elapsed=shot?0:elapsed+dt;
      if(shot)drumStep=(drumStep+1)%chambers;
    }
    lastKick=kick;
    if(ammo>=0&&revolver)drumStep=(spec.capacity-ammo)%chambers;
    lastAmmo=ammo;
    // The demonstration clip has two volleys. A manual action can cycle
    // only in their pauses; restarting a half-turned bolt on every recoil
    // would pop the wrist straight through the handle between adjacent keys.
    const show=state.clip&&pose.name==='Rifle_Fire';
    const pause=pose.phase>=shots[4]?(pose.phase-shots[4])/(1-shots[4]):
      pose.phase>=shots[2]&&pose.phase<shots[3]?(pose.phase-shots[2])/(shots[3]-shots[2]):0;
    const hitPump=pump?pulse(show?pause*.54:elapsed,.15,.31,.35,.51):0;
    const boltTime=show?pause:elapsed*spec.rpm/60;
    const cycleAction=ammo<=0||belt;
    const lift=manual?Math.max(pulse(boltTime,.135,.294,.644,.79),spec.fixedBolt?pulse(reload,.072,.114,.884,.927):
      cycleAction?pulse(reload,.793,.825,.901,.935):0):0;
    const draw=manual?Math.max(pulse(boltTime,.255,.432,.521,.69),spec.fixedBolt?pulse(reload,.11,.153,.844,.883):
      cycleAction?pulse(reload,.823,.852,.871,.902):0):0;
    const workGrip=manual?Math.max(pulse(boltTime,.058,.219,.737,.891),
      spec.fixedBolt?Math.max(pulse(reload,0,.071,.153,.194),pulse(reload,.772,.84,.929,.993)):
      cycleAction?pulse(reload,.733,.794,.935,.996):0):0;
    const handCharge=spec.charge||charging[index];
    const strongSide=manual||handCharge?.[0]>0;
    const charge=cycleAction&&!pistol&&!pump&&!manual&&!direct?
      (strongSide?pulse(reload,.757,.831,.902,.979):pulse(reload,.674,.759,.852,.957)):0;
    const supportCharge=handCharge?.[0]<0?charge:0;
    const release=spec.action==='fixed'?pulse(reload,.064,.151,.787,.868):
      cycleAction&&!pistol&&!direct?(shotgun?pulse(reload,.826,.876,.89,.954):
        strongSide?pulse(reload,.833,.869,.881,.916):pulse(reload,.759,.801,.818,.849)):0;
    const bolt=pulse(elapsed,0,.023,.029,pistol?.088:.064);
    const mag=rig.mag;
    // Right hand stays on the grip unless the mechanism is physically on
    // that side. On bolt rifles it follows the knob through lift and draw.
    const rightWork=manual?workGrip:(handCharge?.[0]>0?charge:0);
    if(manual){
      rig.bolt.rotation.z=lift*1.035;
      rig.bolt.position.z=draw*(spec.throw??93)*.001;
      if(spec.handleXYZ)knob.fromArray(spec.handleXYZ).multiplyScalar(.001);
      else knob.set(.062,-.031,((spec.hiltZ??41)+4)*.001);
      knob.applyQuaternion(rig.bolt.quaternion).add(rig.bolt.position);
    }else if(revolver){
      rig.bolt.rotation.x=-.46*pulse(elapsed,0,.053,.086,.207)-.39*raised;
      pivot(rig.bolt,-.006,.041);
    }else{
      const hold=pistol&&empty?1-ramp(.702,.769,reload):0;
      rig.bolt.position.z=(spec.throw?spec.throw*.001:pistol?.037:.051)*Math.max(bolt,release,hold);
      if(handCharge){
        knob.fromArray(handCharge).multiplyScalar(.001).add(rig.bolt.position);
      }
    }
    if(rig.pump&&pump)rig.pump.position.z=.094*Math.max(hitPump,release);
    if(rig.pump&&rotary){
      // One barrel pitch per discharge. Retain the specific firing bore
      // through recoil so the flash follows the hole rather than the housing.
      const pitch=TAU/spec.bores,pivotY=spec.rotorY*.001;
      if(!state.clip){
        spin=(spin+dt*pitch*spec.rpm/60*(1-ramp(.06,.56,elapsed)))%TAU;
        if(shot||elapsed>.08)firedBore=Math.round(spin/pitch)%spec.bores;
      }
      rig.pump.rotation.z=spin;
      rig.pump.position.set(pivotY*sin(spin),pivotY*(1-cos(spin)),0);
    }
    if(rig.pump&&flipped){
      rig.pump.rotation.x=-.643*pulse(reload,.037,.189,.771,.923);
      pivot(rig.pump,(spec.hingeY??-26)*.001,(spec.hingeZ??-115)*.001);
    }
    if(frame.lid){
      rig.pump.rotation.x=-frame.lid.angle*pulse(reload,.086,.15,.725,.802);
      pivot(rig.pump,frame.lid.y,frame.lid.z);
    }
    const yBore=(spec.muzzleY??(pistol?2:0))*.001;
    muzzle.set(0,yBore,spec.muzzle*.001);boreDir.set(0,0,-1);
    if(rotary&&rig.pump){
      const theta=firedBore*TAU/spec.bores,axis=spec.rotorY*.001,r=yBore-axis;
      muzzle.set(r*sin(theta),axis+r*cos(theta),spec.muzzle*.001);
      muzzle.applyQuaternion(rig.pump.quaternion).add(rig.pump.position);
    }else if(flipped&&rig.pump){
      muzzle.applyQuaternion(rig.pump.quaternion).add(rig.pump.position);
      boreDir.applyQuaternion(rig.pump.quaternion);
    }
    const returnEarly=cycleAction&&strongSide&&!belt;
    let grab=pulse(reload,.007,.159,returnEarly?.641:.674,returnEarly?.775:supportCharge>0?.83:.918);
    let relax=0;
    magNow.copy(frame.anchor);
    if(direct){
      // A loose cartridge, clip, or launcher round is presented along its
      // authored feed axis. For a break action both bullet and gripping
      // fingers are transformed by the open barrel hinge.
      const stage=clamp((reload-.191)/.542);
      const count=spec.action==='fixed'&&!spec.fixedBolt?limit(Math.min(spec.capacity-Math.max(0,ammo),state.stock??12),1,4):1;
      const u=stage===1?1:(stage*count)%1;
      const stay=spec.loadedRound&&(reload===0||stage>.7);
      const take=stay?1:pulse(u,0,.403,.723,1);
      const insert=stay?1:frame.backTube?pulse(u,.294,.687,.731,.993):pulse(u,.387,.696,.718,.989);
      const emptyHand=1-take;
      const reach=spec.loadedRound?ramp(0,.173,reload):1;
      const aligned=frame.backTube?1-pulse(u,.034,.295,.712,.997):1-insert;
      magNow.x+=(frame.feedVector.x*aligned-(frontRound?.069:aftRound?.058:launcher?.119:.067)*emptyHand)*reach;
      magNow.y+=(frame.feedVector.y*aligned-(frontRound?.108:aftRound?.109:launcher?.162:.076)*emptyHand)*reach;
      magNow.z+=(frame.feedVector.z*(1-insert)+(frontRound?.084:aftRound?-.015:.016)*emptyHand)*reach;
      const tilt=emptyHand*reach*(frame.backTube?aligned:1);
      orientation(mag.quaternion,-.21*tilt,.15*tilt,-.28*tilt);
      if(flipped&&rig.pump){
        magNow.applyQuaternion(rig.pump.quaternion).add(rig.pump.position);
        mag.quaternion.premultiply(rig.pump.quaternion);
      }
      mag.position.copy(magNow).sub(gripPivot.copy(frame.anchor).applyQuaternion(mag.quaternion));
      mag.visible=stay?(reload>0||!empty):stage>0&&stage<1&&u>.035&&u<.726&&
        (!frame.backTube||magNow.z>frame.breech+.021);
      if(frame.backTube)magNow.z=Math.max(magNow.z,frame.breech+.021);
      contactQ.multiplyQuaternions(mag.quaternion,frame.seatQ);
      grab=frame.backTube?pulse(reload,.023,.193,.561,.887):pulse(reload,.074,.182,.736,.928);
      relax=spec.loadedRound?0:.57*pulse(u,.716,.817,.841,1);
    }else if(shotgun){
      const stage=clamp((reload-.112)/.65);
      const missing=Math.max(1,Math.min(spec.capacity-Math.max(0,ammo),state.stock??spec.capacity));
      // For deep tubes the off hand fetches two shells in one pass. The
      // forward round goes in first, then the second is pressed past the
      // gate. This keeps the wrist at a plausible speed even on a KSG.
      const count=ammo<0?4:missing;
      const strokes=count>5?Math.ceil(count*.5):count;
      const cycle=stage*strokes,u=stage===1?1:cycle%1;
      const pair=count>5&&Math.floor(cycle)<Math.floor(count*.5);
      const align=pulse(u,.023,.417,.687,.9999);
      const feed=pulse(u,.411,.679,.704,.943);
      const away=1-align;
      carryMag(mag,frame.anchor,-.077*away,-.018-.069*away+.017*feed,
        .023+.012*away-.059*feed,-.25*away,.12*away,-.245*away);
      mag.visible=stage>0&&stage<1&&u>.024&&u<.698;
      showSpent(spent,rig,mag.visible&&pair&&u<.472);
      if(spent.visible){
        const push=ramp(.2,.449,u);
        carryMag(spent,frame.anchor,-.077*away-.018*(1-push),-.003-.069*away+.004*push,
          .005+.012*away-.044*push,-.25*away,.12*away,-.245*away);
      }
      relax=.47*pulse(u,.693,.801,.819,1);
      grab=pulse(reload,.006,.107,.762,.941);
      magNow.applyQuaternion(mag.quaternion).add(mag.position);
      contactQ.multiplyQuaternions(mag.quaternion,frame.seatQ);
    }else if(revolver){
      const open=pulse(reload,.084,.216,.763,.872);
      const rotating=drumStep-1+ramp(0,.073,elapsed);
      mag.rotation.z=rotating*TAU/chambers+open*TAU*ramp(.217,.478,reload);
      const theta=open*1.69;
      const dx=.0255*(cos(theta)-1)-.04*sin(theta);
      const dy=.04*(cos(theta)-1)+.0255*sin(theta);
      pivot(mag,spec.cylinderY*.001,spec.cylinderZ*.001,dx,dy,.011*pulse(reload,.19,.31,.36,.45));
      rig.pump.rotation.z=theta;
      rig.pump.position.set(.0255*(cos(theta)-1)-.051*sin(theta),.051*(cos(theta)-1)+.0255*sin(theta),0);
      rig.holes.visible=reload>=.31&&reload<.64;
      const loading=pulse(reload,.32,.421,.703,.767);
      const align=pulse(reload,.426,.551,.698,.755);
      const seat=pulse(reload,.541,.627,.65,.702);
      rig.loader.visible=reload>.418&&reload<.709;
      rig.loader.rotation.z=-mag.rotation.z;
      coupler.set(-.072*(1-align),-.211*(1-align),.074-.096*seat).applyQuaternion(rig.loader.quaternion);
      pivot(rig.loader,-.011,0,coupler.x,coupler.y,coupler.z);
      magNow.applyQuaternion(mag.quaternion).add(mag.position);
      magNow.x-=.019;magNow.z+=.029;
      const handle=coupler.set(0,-.011,.024).applyQuaternion(rig.loader.quaternion).add(rig.loader.position)
        .applyQuaternion(mag.quaternion).add(mag.position);
      magNow.lerp(handle,loading);
      contactQ.copy(frame.seatQ);
      grab=pulse(reload,.002,.109,.826,.962);
      relax=.33*sin(loading*PI);
    }else{
      exchange(mag,spent,rig,reload,frame,topLoad,helix,belt,drum,heelFeed,bullpup,ammo>0);
      magNow.applyQuaternion(mag.quaternion).add(mag.position);
      contactQ.multiplyQuaternions(mag.quaternion,frame.seatQ);
      relax=ammo>0?.54*pulse(reload,.376,.402,.41,.441):.82*pulse(reload,.322,.364,.383,.433);
    }
    let latch=0;
    if(frame.lid){
      latch=Math.max(pulse(reload,.013,.086,.15,.21),pulse(reload,.654,.72,.804,.873));
      if(latch>0){
        knob.set(frame.lid.x,frame.lid.y+.014,frame.lid.latch).applyQuaternion(rig.pump.quaternion).add(rig.pump.position);
      }
    }
    motion.age=elapsed;motion.reload=reload;
    motion.grab=grab;motion.open=relax;motion.lift=lift;
    motion.work=rightWork;motion.charge=supportCharge;motion.latch=latch;
    motion.slide=pump&&rig.pump?rig.pump.position.z:0;
    return motion;
  }
  return motion;
}
