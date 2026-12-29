import * as T from 'three';
import {PI,TAU,clamp,ramp} from './op-geometry.js';
import {meleeWeapons,meleeSpec,meleeContact} from './melee-data.js';
import {toolModel} from './melee-gear.js';
import {createHandRig,gloveDisplay} from './melee-hands.js';
import {traversalHands} from './v4/firstperson-traversal.js';

export {meleeWeapons};
export function createMeleeModel(id=1,skin=0,appearance=null){
  const model=id===0?gloveDisplay(appearance):toolModel(meleeSpec(id).id,skin);
  model.name=meleeSpec(id).name;
  model.userData.meleeId=meleeSpec(id).id;
  if(id===7)model.rotation.y=1.15;
  return model;
}

const vec=()=>new T.Vector3(),quat=()=>new T.Quaternion();
const up=new T.Vector3(0,1,0),sides=[-1,1];
const temp=vec(),dir=vec(),stroke=vec(),strikeQ=quat(),q2=quat(),euler=new T.Euler();
const tangent=vec(),forearm=vec();
const mix=(x,y,t)=>x+(y-x)*t;
const pulse=(t,a,b,c,d)=>ramp(a,b,t)*(1-ramp(c,d,t));
const angle=(q,x,y,z)=>q.setFromEuler(euler.set(x,y,z,'YXZ'));
const defaults=[
  [0,0,0],[-.54,.12,.131],[-.69,.117,.132],[-.48,.065,.201],[-.64,-.29,.048],
  [-.89,-.48,.112],[-.77,-.21,.205],[0,0,0],[-.72,-.33,.026],[-.696,-.365,.093]
];
const prepared=[
  [0,0,0],[-.47,-.78,-.95],[.43,-.36,-.33],[-.41,-.75,-1.06],[-.18,-.26,-.48],
  [.49,-.67,-.79],[-.43,-.74,-.75],[0,0,0],[.01,-.7,-.77],[.26,-.46,-.53]
];

function beat(p,hit,heavy){
  const apex=hit*(heavy?.654:.51),after=hit+(1-hit)*.297;
  const catchUp=clamp((p-apex)/(hit-apex));
  const fly=clamp((p-hit)/(after-hit));
  // The hand accelerates through contact instead of stopping at the hit frame.
  return {wind:ramp(0,apex,p),strike:catchUp*catchUp*(1.87-.87*catchUp),
    follow:1-(1-fly)*(1-fly),release:ramp(after,1,p)};
}
function punch(pos,q,s,side,heavy,b){
  const hand=side===s;
  if(!hand){
    const guard=b.wind*(1-b.release);
    pos.x-=s*.026*guard;pos.y+=.039*guard;pos.z+=.052*guard;return;
  }
  const hook=heavy;
  temp.set(s*(hook?.286:.191),hook?-.101:-.149,hook?-.251:-.293);
  pos.lerp(temp,b.wind);
  temp.set(s*.008,hook?.009:-.016,hook?-.699:-.654);
  pos.lerp(temp,b.strike);
  temp.set(hook?-s*.146:-s*.035,hook?.063:-.017,hook?-.584:-.659);
  pos.lerp(temp,b.follow);
  angle(q2,hook?-.22:.08,s*(hook?1.011:.31),s*(hook?.21:-.27));
  q.slerp(q2,b.wind);
  angle(q2,.041,s*(hook?.613:.112),s*(hook?.814:1.36));q.slerp(q2,b.strike);
  angle(q2,.29,s*(hook?.94:.13),s*(hook?.98:1.49));q.slerp(q2,b.follow);
}
function gripHand(q,toolQ,pos,s,blend=1){
  // The hand can roll around a handle, but the grip axis remains coincident.
  // Use the elbow projection to steer the wrist without flipping at a thrust.
  forearm.set(.28*s,-.335,-.043).sub(pos).normalize();
  tangent.copy(forearm).applyQuaternion(q2.copy(toolQ).invert());
  const a=Math.atan2(tangent.x,Math.max(.19,tangent.z));
  const roll=(a-.203*s)*.78;
  strikeQ.copy(toolQ).multiply(q2.setFromAxisAngle(up,roll));
  q.slerp(strikeQ,blend);
}

function swing(pos,toolQ,handQ,spec,heavy,hand,b){
  const id=spec.id,L=spec.reach;
  const chop=heavy&&(id===2||id===4||id===8||id===9);
  const jab=(heavy&&(id===1||id===3))||(!heavy&&(id===2||id===9));
  const wide=id===5||id===6||id===8;
  const back=hand<0&&!chop&&!jab;
  const x=back?-.181:heavy?.316:.277;
  const prepY=chop?.162:jab?-.14:id===5?-.029:-.072;
  temp.set(x,prepY,chop?-.343:jab?-.278:wide?-.338:-.304);
  pos.lerp(temp,b.wind);
  const [wx,wy,wz]=prepared[id];
  if(chop)angle(q2,.093,-.33,-.39);
  else if(jab)angle(q2,-1.016,.07,.21);
  else angle(q2,wx,back?-wy:wy,back?-wz:wz);
  toolQ.slerp(q2,b.wind);
  angle(q2,chop?.02:wx*.42,back?.52:-.41,chop?-.35:(back?-1:1)*wz*.64);
  handQ.slerp(q2,b.wind);
  if(jab)dir.set(-.423,.238,-1);
  else if(chop)dir.set(-.493,-.537,-1);
  else dir.set(-hand*(wide?.883:.79),id===4?.37:.284,-1);
  dir.normalize();
  strikeQ.setFromUnitVectors(up,dir);
  strikeQ.multiply(q2.setFromAxisAngle(up,jab?.72:chop?.812:hand*.881));
  toolQ.slerp(strikeQ,b.strike);
  const scale=heavy?.749:.755;
  const contactZ=-.59-L*(jab?.86:.43);
  stroke.set(0,-.007,contactZ).addScaledVector(dir,-L*scale);
  if(id===4)stroke.x+=.033;
  pos.lerp(stroke,b.strike);
  angle(q2,jab?-.783:chop?-.754:-.477,hand*.33,jab?.017:chop?.49:hand*.587);
  handQ.slerp(q2,b.strike);
  if(jab){
    temp.set(-.024,-.051,-.655);
    angle(q2,-1.516,.138,.16);
  }else if(chop){
    temp.set(-.065,-.237,-.487);
    angle(q2,-2.241,.48,.36);
  }else{
    temp.set(-hand*(wide?.238:.16),id===4?-.214:-.161,wide?-.401:-.483);
    angle(q2,-1.32,hand*1.23,hand*.58);
  }
  pos.lerp(temp,b.follow);toolQ.slerp(q2,b.follow);
  angle(q2,jab?-.88:-.63,jab?.21:hand*.543,hand*.71);handQ.slerp(q2,b.follow);
}

export class Melee{
  constructor(scene,appearance={}){
    this.root=new T.Group();
    this.root.name='Melee and traversal';
    scene.add(this.root);
    this.root.visible=false;
    this.hands=createHandRig(this.root,appearance);
    this.appearance=appearance||{};
    this.id=-1;this.tool=null;this.leftTool=null;this.draw=0;this.time=0;
    this.right=vec();this.left=vec();this.guard=vec();
    this.rightQ=quat();this.leftQ=quat();this.toolQ=quat();
    this.neutralQ=quat();this.restQ=quat();this.counter=0;
    this.prevClimb=false;this.idle=0;
    this.cancel();
  }
  get active(){return this.id>=0}
  get spec(){return meleeSpec(this.active?this.id:this.appearance.melee)}
  get busy(){return this.duration>0}
  get progress(){return this.duration?clamp(this.elapsed/this.duration):0}
  get heavy(){return this.busy&&this.power}
  get remaining(){return Math.max(0,this.duration-this.elapsed)}
  cancel(){
    this.duration=0;this.elapsed=0;this.power=false;this.hit=false;
    this.side=1;this.combo=0;this.contactTime=0;this.idle=.8;this.remainder=0;
  }
  reset(){this.equip(-1);this.cancel();this.prevClimb=false;this.root.visible=false}
  releaseTool(){
    this.tool?.userData.dispose?.();this.leftTool?.userData.dispose?.();
    this.tool=null;this.leftTool=null;
  }
  equip(id){
    const next=Number.isInteger(id)&&id>=0&&id<meleeWeapons.length?id:-1;
    if(this.id===next)return false;
    this.releaseTool();this.cancel();this.id=next;
    this.draw=0;this.counter=0;
    if(next>0){
      this.tool=toolModel(next);
      this.root.add(this.tool);
      if(next===7){this.leftTool=toolModel(next);this.root.add(this.leftTool);}
    }
    this.root.visible=next>=0;
    return true;
  }
  attack(heavy=false){
    if(!this.active||this.busy||this.prevClimb)return false;
    const m=this.spec;
    if(this.idle>.49||heavy)this.counter=0;
    this.combo=this.counter%3;
    this.side=heavy?1:(this.id===0||this.id===7?this.counter%2?1:-1:this.counter%2?-1:1);
    this.counter++;
    this.power=!!heavy;
    this.duration=heavy?m.heavyDelay:m.delay;
    this.contactTime=this.duration*(heavy?m.heavyImpact:m.impact);
    this.elapsed=this.remainder;this.remainder=0;this.idle=0;this.draw=1;this.hit=false;
    return true;
  }
  climb(state){
    const t=state.climb,vault=state.vault||0;
    this.root.visible=true;
    if(this.tool)this.tool.visible=false;
    if(this.leftTool)this.leftTool.visible=false;
    if(this.appearance.actor!=null){
      this.root.userData.traversal=traversalHands(this,state);
      return;
    }
    const reach=Math.max(.25,Math.min(1.2,state.climbReach||.66));
    const rise=Math.max(0,Math.min(1.25,(state.climbHeight??1.15)-.76));
    const pitch=state.pitch||0,yaw=(state.yaw||0)-(state.climbYaw??state.yaw??0);
    const height=state.grabHeight||0,forward=(state.grabDistance??reach)*Math.cos(yaw);
    const viewY=height*Math.cos(pitch)-forward*Math.sin(pitch);
    const depth=forward*Math.cos(pitch)+height*Math.sin(pitch);
    const align=clamp((depth-.105)/.22)*(1-ramp(.37,.88,Math.abs(yaw)));
    const projected=Math.min(.11,Math.max(-.187,viewY/Math.max(.14,depth)*.371+.026));
    for(const s of sides){
      const lag=s===1?.056:0,d=t-lag;
      const latch=pulse(d,0,.181,.435,.827);
      const weight=ramp(.221,.653,d),recover=ramp(.617,.97,d);
      const stepOver=vault&&s>0?pulse(d,.234,.47,.52,.734):0;
      const pos=s<0?this.left:this.right,q=s<0?this.leftQ:this.rightQ;
      const touch=align*pulse(d,.035,.16,.31,.61);
      const target=mix(-.11+.047*rise,projected,touch);
      pos.set(s*(.173+.072*weight-.021*latch+.025*stepOver)+Math.sin(yaw)*.18*touch,
        mix(-.419,target,latch)-.074*weight+.058*stepOver,
        -.288-latch*(.126+.146*reach)+.143*weight-.076*recover);
      angle(q,.21*weight-.086*latch+.12*stepOver,s*(.215-.51*weight),s*(.102-.216*latch));
      this.hands.pose(s,pos,q,true,latch,false,.12+.73*pulse(d,.15,.25,.43,.607));
    }
  }
  present(state,contact=false){
    const {prone=0,speed=0,sprint=0,nearWall=0,swap=0,slide=0,air=0,inspect=0}=state;
    const m=this.spec,id=this.id,dual=id===0||id===7;
    const hide=1-ramp(0,1,this.draw);
    const t=this.time;
    const bob=prone?Math.sin(state.crawlCycle??t*4.6)*speed:Math.sin(t*(9.83+sprint*2))*speed;
    const sway=state.swayX||0,tilt=state.swayY||0;
    const bend=clamp(nearWall);
    const low=.34*hide+.42*swap+.043*sprint+.023*air-.023*prone;
    const show=!this.busy?pulse(inspect,0,.19,.77,1):0;
    const impactPhase=this.busy?this.contactTime/this.duration:0;
    const beatNow=this.busy?beat(contact?impactPhase:this.progress,impactPhase,this.power):null;
    const restore=beatNow?.release??0;
    const [px,py,pz]=defaults[id];
    const slow=Math.sin(t*1.72)*.0047;
    for(const s of sides){
      const pos=s===1?this.right:this.left,q=s===1?this.rightQ:this.leftQ;
      const off=s===-1;
      const fist=dual||off;
      const x=dual?(off?.14:.154):off?.162:(id===5||id===9)?.153:.164;
      const y=dual?(off?-.113:-.124):off?-.133:-.134;
      const z=dual?(off?-.398:-.364):off?-.449:-.406;
      pos.set(s*x-.02*sway+.013*bob+s*.019*slide+s*.026*bend,
        y-low+slow+s*.012*bob+.012*tilt-.016*bend+.013*slide,
        z+s*.02*bob+.048*hide+.039*bend+.014*sprint);
      angle(q,(dual?.51:off?.25:-.08)+.06*bob-.05*tilt,s*(id===7?.53:dual?.249:off?.301:.148)+sway*.04,s*(dual?1.17:off?.41:.16)-.118*slide);
      if(off&&!dual){
       const tension=beatNow?beatNow.wind*(1-restore):0;
       pos.x+=.014*tension+.003*Math.cos(1.74*t);
       pos.y+=.017*tension+.006*Math.sin(1.41*t);
       pos.z+=.035*tension;
       q.multiply(angle(q2,-.04-tension*.11,.063*tension,.24*tension));
      }
      if(dual&&beatNow){
        this.guard.copy(pos);this.neutralQ.copy(q);
        punch(pos,q,s,this.side,this.power,beatNow);
        pos.lerp(this.guard,restore);q.slerp(this.neutralQ,restore);
      }
    }
    if(this.tool)this.tool.visible=true;
    if(this.leftTool)this.leftTool.visible=true;
    let second=0;
    if(dual){
      if(show){
        this.right.y+=.096*show;this.left.y+=.082*show;
        this.rightQ.slerp(angle(q2,.28,.89,1.53),show);
        this.leftQ.slerp(angle(q2,.27,-.89,-1.53),show);
      }
      if(this.tool){
        this.tool.position.copy(this.right).add(temp.set(0,0,-.021).applyQuaternion(this.rightQ));this.tool.quaternion.copy(this.rightQ);
        this.leftTool.position.copy(this.left).add(temp.set(0,0,-.021).applyQuaternion(this.leftQ));this.leftTool.quaternion.copy(this.leftQ);
      }
    }else if(this.tool){
      const zoom=clamp((m.reach-.22)/.41);
      angle(this.toolQ,px+.031*bob+.077*tilt-.238*bend-.114*sprint,py+.074*sway+.078*bob,
        pz-.48*hide+.154*slide-.053*speed+.045*Math.sin(t*1.37));
      if(show){
        this.right.lerp(temp.set(.058+zoom*.081,-.102-.038*zoom,-.369-.069*zoom),show);
        this.toolQ.slerp(angle(q2,-.392-.78*zoom,.155+.4*Math.sin(inspect*TAU),.994-.39*zoom),show);
        this.rightQ.slerp(angle(q2,-.173,.316,.638),show);
      }
      if(beatNow){
        this.guard.copy(this.right);this.neutralQ.copy(this.rightQ);this.restQ.copy(this.toolQ);
        swing(this.right,this.toolQ,this.rightQ,m,this.power,this.side,beatNow);
        this.right.lerp(this.guard,restore);this.rightQ.slerp(this.neutralQ,restore);
        this.right.z+=.089*bend*beatNow.strike*(1-restore);
        this.toolQ.slerp(this.restQ,restore);
        this.left.y+=.043*(beatNow.wind-beatNow.release);
        this.left.x-=.04*beatNow.strike*(1-restore);
      }
      second=id===5||id===9?1:id===4&&this.power&&beatNow?beatNow.wind*(1-restore):0;
      gripHand(this.rightQ,this.toolQ,this.right,1);
      if(second){
        temp.set(0,id===4?.144:id===5?.109:.157,0).applyQuaternion(this.toolQ).add(this.right);
        this.left.lerp(temp,second);
        this.leftQ.slerp(angle(q2,-.531,-.415,-.287),second);
        gripHand(this.leftQ,this.toolQ,this.left,-1,second);
      }
      this.tool.position.copy(this.right);this.tool.quaternion.copy(this.toolQ);
      const f=id===3?show*Math.sin(PI*inspect*4.05):0;
      this.tool.userData.pose(this.draw,f);
    }
    const flex=.262+.044*Math.sin(t*1.78)+.23*(beatNow?beatNow.wind*(1-restore):0);
    this.hands.pose(-1,this.left,this.leftQ,dual?0:1-second,this.busy?.49:0,dual,flex,1);
    this.hands.pose(1,this.right,this.rightQ,0,this.busy?.72:0,dual,0,(id===1||id===2||id===3||id===8)?0:1);
  }
  update(dt,state={}){
    dt=Number.isFinite(dt)?Math.max(0,dt):0;
    this.time=state.time??this.time+dt;
    this.hands.clock(this.time,state.yaw||0,state.speed||0);
    if(state.climb>0){
      if(!this.prevClimb)this.cancel();
      this.prevClimb=true;this.climb(state);return null;
    }
    if(this.prevClimb){this.prevClimb=false;this.draw=0;delete this.root.userData.traversal;}
    this.root.visible=this.active;
    if(!this.active)return null;
    const m=this.spec;
    this.draw=Math.min(1,this.draw+dt/(this.id===3?.47:this.id===6?.359:.246));
    let event=null;
    if(this.busy){
      this.elapsed+=dt;
      if(!this.hit&&this.elapsed+1e-9>=this.contactTime){
        this.hit=true;
        event=meleeContact(m,this.power,this.side,this.combo);
      }
      if(this.elapsed+1e-9>=this.duration){
        this.idle=this.elapsed-this.duration;this.remainder=Math.min(.063,Math.max(0,this.idle));this.duration=0;this.elapsed=0;
      }
    }else{this.idle+=dt;this.remainder=0;}
    this.present(state,!!event);
    return event;
  }
  dispose(){
    this.releaseTool();this.hands.dispose();this.root.removeFromParent();this.root.clear();
  }
}
