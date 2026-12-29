import {Vector3} from 'three';
import {held,keyMask,extraMask} from '../input-bits.js';
import {weapons,tunedGun} from '../gun-data.js';
import {Recoil} from '../recoil.js';
import {Mobility} from '../mobility.js';
import {V4_IDS} from '../v4/catalog.js';

const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const mask=n=>Number.isInteger(n)&&n>=-2147483648&&n<=4294967295;
const validGun=i=>Number.isInteger(i)&&i>=0&&i<weapons.length;
const finite=n=>Number.isFinite(n);
const flag=b=>b===true||b===1;
const validFlag=b=>b===undefined||b===false||b===0||flag(b);
const wrap=r=>Math.atan2(Math.sin(r),Math.cos(r));
const vec=()=>new Vector3();
const probe=vec(),axis=vec();
const damp=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-rate*dt));

// One input frame per simulation tick. A burst of packets replaces held
// controls and coalesces edges. It cannot advance the movement or gun clocks.
class Controls{
  constructor(){this.clear()}
  clear(){
    this.keys=this.extraKeys=0;this.fire=this.aim=false;
    this.yaw=this.pitch=0;this.next();
  }
  next(){this.taps=this.extraTap=this.wheel=0;this.trigger=false}
  key(code){return held(this.keys,code)}
  tap(code){return held(this.taps,code)}
  axis(a,b){return Number(this.key(a))-Number(this.key(b))}
  receive(input){
    if(!input||typeof input!=='object'||Array.isArray(input))return false;
    const {keys=0,tap=0,extraKeys=0,extraTap=0,fire,trigger,ads,yaw,pitch,wheel=0}=input;
    if(!mask(keys)||!mask(tap)||!mask(extraKeys)||!mask(extraTap)||!finite(yaw)||!finite(pitch)||
        !finite(wheel)||!validFlag(fire)||!validFlag(trigger)||!validFlag(ads))return false;
    this.taps|=tap&keyMask;this.keys=keys&keyMask;
    this.extraTap|=extraTap&extraMask;this.extraKeys=extraKeys&extraMask;
    this.yaw=wrap(yaw);this.pitch=clamp(pitch,-1.535,1.46);
    this.aim=flag(ads);
    if(flag(trigger)||(flag(fire)&&!this.fire))this.trigger=true;
    this.fire=flag(fire);
    if(wheel)this.wheel=Math.sign(wheel);
    return true;
  }
}

export class ArenaPlayer{
  constructor(arena,id,team,loadout){
    this.id=id;this.team=team;this.arena=arena;
    this.field=arena.field;
    this.actor=Number.isInteger(loadout?.actor)?clamp(loadout.actor,0,V4_IDS.length-1):0;
    const primary=validGun(loadout?.primary)?loadout.primary:0;
    let secondary=validGun(loadout?.secondary)?loadout.secondary:5;
    if(secondary===primary)secondary=primary===5?0:5;
    this.loadout=[primary,secondary];
    this.switchTicks=Math.ceil(.23*arena.hz);
    this.inventory=this.loadout.map(i=>({gun:tunedGun(i,0,[])}));
    this.pos=vec();this.velocity=vec();this.eyePos=vec();
    this.controls=new Controls();this.kick=new Recoil();
    this.kills=this.deaths=this.shots=this.hits=this.headshots=0;
    this.lastShot=this.lastHit=this.lastHurt=-1;
    this.state={};this.mobility=new Mobility(this);
  }
  get time(){return this.arena.time}
  get current(){return this.inventory[this.slot]}
  get weapon(){return this.loadout[this.slot]}
  get gun(){return this.current.gun}
  get ammo(){return this.current.ammo}
  get stock(){return this.current.stock}
  get fireCD(){return Math.max(0,(this.nextFire-this.arena.tick)/this.arena.hz)}
  clearKick(){this.kick.reset();this.volley=this.buffer=this.recoil=0}
  spawn(x,z){
    const {rules,tick}=this.arena;
    this.firedTick=-1;
    this.slot=0;this.nextFire=tick;this.switchAt=tick;this.lastInput=tick;
    this.hp=this.maxHp=rules.health;this.armor=this.maxArmor=rules.armor;
    for(const w of this.inventory){
      w.ammo=w.gun.mag;w.stock=w.gun.stock*(rules.supplies||1);
      w.auto=!!w.gun.auto;w.burst=!!w.gun.burst;
    }
    this.pos.set(x,this.field.floor(x,z,.43,.309),z);
    this.eye=1.62;this.prevY=this.pos.y;this.grounded=true;
    this.yaw=this.team===1?0:Math.PI;this.pitch=0;
    this.velocity.set(0,0,0);this.eyePos.copy(this.pos).y+=this.eye;
    this.ads=this.slide=this.slideCd=this.sprint=this.crouch=this.lean=this.speed=0;
    this.sprinting=false;this.reload=this.respawn=0;this.protection=1.75;
    this.swayYaw=this.swayPitch=this.walkTime=this.nearWall=0;
    this.steady=this.recoverBreath=false;this.breath=1;
    this.lastImpact=null;this.hitTakenTick=-1;this.hitTakenAmount=0;
    this.state.strafe=this.state.forward=this.state.speed=0;
    this.controls.clear();this.controls.yaw=this.yaw;this.receiving=false;
    this.mobility.reset();this.clearKick();
  }
  input(packet){
    if(this.hp<=0||!this.controls.receive(packet))return false;
    this.lastInput=this.arena.tick;this.receiving=true;return true;
  }
  select(slot){
    const {tick}=this.arena;
    if(slot===this.slot||tick<this.switchAt||this.mobility.climbing)return;
    this.slot=slot;this.reload=0;this.ads=0;this.clearKick();
    this.switchAt=tick+this.switchTicks;
    // A fresh magazine or a fast switch must not shorten the previous
    // weapon's mandatory cycling interval.
    this.nextFire=Math.max(this.nextFire,this.switchAt);
  }
  startReload(){
    if(this.reload>0||!this.stock||this.ammo===this.gun.mag||
       this.mobility.climbing||this.arena.tick<this.switchAt)return;
    this.reload=this.gun.reload;this.volley=this.buffer=0;
  }
  prepare(dt){
    const input=this.controls,{tick,hz,rules}=this.arena;
    // Lost key-up packets must not leave a remote player running or firing.
    // Keep the final look direction while releasing held actions and taps.
    if(this.receiving&&tick-this.lastInput>Math.max(3,Math.ceil(hz*.25))){
      input.clear();input.yaw=this.yaw;input.pitch=this.pitch;
      this.receiving=false;this.buffer=this.volley=0;
    }
    this.yaw=input.yaw;this.pitch=input.pitch;
    this.kick.step(dt);this.recoil*=Math.exp(-13*dt);
    this.protection=Math.max(0,this.protection-dt);
    this.slide=Math.max(0,this.slide-dt);this.slideCd=Math.max(0,this.slideCd-dt);
    this.buffer=Math.max(0,this.buffer-dt);
    if(rules.regen&&this.lastHurt>=0&&tick-this.lastHurt>7*hz&&this.hp<this.maxHp*.65)
      this.hp=Math.min(this.maxHp*.65,this.hp+7*dt);
    if(this.reload>0){
      this.reload-=dt;
      if(this.reload<=1e-8){
        this.reload=0;
        const count=Math.min(this.stock,this.gun.mag-this.ammo);
        this.current.ammo+=count;
        if(rules.supplies!==0)this.current.stock-=count;
      }
    }
    if(input.tap('Digit1'))this.select(0);
    else if(input.tap('Digit2'))this.select(1);
    else if(input.wheel)this.select(1-this.slot);
    if(input.tap('KeyB')&&tick>=this.switchAt&&!this.reload){
      if(this.gun.burst)this.current.burst=!this.current.burst;
      else if(this.gun.auto)this.current.auto=!this.current.auto;
      this.volley=0;
    }
    if(input.tap('KeyR'))this.startReload();
    const ready=!(this.gun.bolt&&this.fireCD>60/this.gun.rpm*.135);
    const aim=input.aim&&ready&&!this.reload&&!this.slide&&!this.mobility.climbing&&tick>=this.switchAt;
    this.ads=damp(this.ads,aim?1:0,(this.gun.bolt?11.8:16.7)*this.gun.adsSpeed,dt);
    this.move(input,dt);
  }
  move(input,dt){
    if(this.mobility.step(input,dt)){
      this.speed=this.state.speed||0;
      return;
    }
    const p=this.pos,v=this.velocity,f=this.field;
    const ax=input.axis('KeyD','KeyA'),az=input.axis('KeyW','KeyS');
    const sn=Math.sin(this.yaw),cs=Math.cos(this.yaw),norm=Math.max(1,Math.hypot(ax,az));
    const dx=(cs*ax-sn*az)/norm,dz=(-sn*ax-cs*az)/norm;
    const room=f.ceiling(p.x,p.z,p.y+.04,.3)-p.y;
    const wantsRun=az>0&&input.key('ShiftLeft')&&!input.aim;
    if(input.tap('KeyC')&&this.grounded&&!this.slideCd&&(wantsRun||this.sprint>.5)){
      this.slide=.78;this.slideCd=1.03;
      v.x=(dx||dz?dx:-sn)*11.4;v.z=(dx||dz?dz:-cs)*11.4;
    }
    const low=input.key('KeyC')||room<1.84||this.slide>0;
    this.crouch=damp(this.crouch,low?1:0,17,dt);
    this.sprinting=wantsRun&&!low&&!this.reload&&!input.fire;
    this.sprint=damp(this.sprint,this.sprinting?1:0,11,dt);
    const speed=(this.arena.observer?.speed(this)??1)*(low?2.72:this.sprinting?7.9:this.ads>.4?2.93:4.94)*this.gun.move;
    if(this.slide>0){
      const drag=Math.exp(-1.48*dt);v.x*=drag;v.z*=drag;
    }else{
      const rate=this.grounded?16:3.85;
      v.x=damp(v.x,dx*speed,rate,dt);v.z=damp(v.z,dz*speed,rate,dt);
    }
    if(input.tap('Space')&&this.grounded&&room>1.84){
      v.y=6.65;this.grounded=false;this.slide=0;
    }
    const height=low?1.12:1.82,bx=p.x,bz=p.z;
    f.move(p,v.x*dt,v.z*dt,.309,height,this.grounded?.43:.065);
    const floor=f.floor(p.x,p.z,p.y+.026,.298);
    const roof=f.ceiling(p.x,p.z,p.y+height-.04,.3);
    v.y-=18.4*dt;p.y+=v.y*dt;
    if(p.y+height>roof){p.y=Math.max(floor,roof-height);v.y=Math.min(0,v.y)}
    this.grounded=p.y<=floor+.003;
    if(this.grounded){p.y=floor;v.y=0}
    this.eye=damp(this.eye,1.62-this.crouch*.61-(this.slide?.21:0),19,dt);
    this.eye=Math.min(this.eye,roof-p.y-.155);
    this.prevY=this.grounded?damp(this.prevY,p.y,16,dt):p.y;
    this.eyePos.copy(p);this.eyePos.y=Math.min(roof-.155,this.prevY+this.eye);
    this.speed=clamp(Math.hypot(p.x-bx,p.z-bz)/dt/5,0,1);
    this.state.speed=this.speed;this.state.forward=az;this.state.strafe=ax;
    this.walkTime+=Math.hypot(p.x-bx,p.z-bz)*2.13;
    if(this.grounded)this.eyePos.y=Math.min(roof-.155,this.eyePos.y+
      Math.sin(this.walkTime*2)*.024*this.speed*(1-this.ads*.83));
  }
  // Resolve view offset only after collision separation. The shooter, sight
  // test and exposed head all use this same constrained point.
  aimPose(dt){
    const input=this.controls;
    const mayLean=this.grounded&&!this.slide&&!this.sprinting&&!this.prone&&!this.mobility.climbing;
    this.lean=mayLean?damp(this.lean,input.axis('KeyE','KeyQ'),16,dt):0;
    if(Math.abs(this.lean)<.001)this.lean=0;
    if(this.lean){
      const sign=Math.sign(this.lean);
      axis.set(Math.cos(this.yaw)*sign,0,-Math.sin(this.yaw)*sign);
      let travel=.39*Math.abs(this.lean);
      for(let i=0;i<2;i++){
        probe.copy(this.eyePos);probe.y-=i*.11;
        const wall=this.field.ray(probe,axis,travel+.11);
        if(wall)travel=Math.min(travel,Math.max(0,wall.dist-.11));
      }
      this.lean=sign*travel/.39;
      this.eyePos.addScaledVector(axis,travel);this.eyePos.y-=.09*Math.abs(this.lean);
    }
    const scoped=this.gun.magnified&&this.ads>.73;
    if(this.breath>.42)this.recoverBreath=false;
    this.steady=!!(scoped&&input.key('ShiftLeft')&&!this.recoverBreath&&this.speed<.35);
    this.breath=clamp(this.breath+dt*(this.steady?-.21:.16),0,1);
    if(!this.breath)this.recoverBreath=true;
    const sway=scoped?this.ads*(this.steady?.00012:.00128)*(.79+this.speed*2.28):0;
    this.swayPitch=Math.sin(this.time*2.32)*sway;
    this.swayYaw=Math.cos(this.time*1.69)*sway;
    const yaw=this.yaw+this.kick.drift+this.swayYaw,pitch=this.pitch+this.kick.rise+this.swayPitch;
    const cp=Math.cos(pitch);
    axis.set(-Math.sin(yaw)*cp,Math.sin(pitch),-Math.cos(yaw)*cp);
    const wall=this.field.ray(this.eyePos,axis,.91);
    this.nearWall=damp(this.nearWall,wall?clamp((.91-wall.dist)/.57,0,1):0,15,dt);
  }
  shoot(){
    const {tick,hz}=this.arena,c=this.controls,w=this.gun;
    if(this.reload>0||tick<this.switchAt||this.mobility.climbing)return;
    if(c.trigger&&this.fireCD<=.095)this.buffer=.105;
    if(this.nextFire>tick+1e-8)return;
    if(this.current.burst&&this.buffer>0&&!this.volley)this.volley=w.burst;
    if(!this.volley&&!this.buffer&&!(c.fire&&this.current.auto))return;
    this.buffer=0;
    if(!this.ammo){this.startReload();return}
    this.protection=0;this.current.ammo--;this.shots++;this.lastShot=tick;this.recoil=1;
    // Preserve fractional ticks only during a sustained string of fire.
    // Never build a backlog while idle and never emit more than once per tick.
    const from=tick-this.nextFire<1-1e-8?this.nextFire:tick;
    this.nextFire=from+60*hz/w.rpm;
    if(this.volley>0&&--this.volley===0)this.nextFire+=hz*.185;
    if(!this.ammo)this.volley=0;
    this.arena.launch(this,w);
    this.kick.fire(w,{ads:this.ads,crouch:this.crouch,speed:this.speed,
      air:!this.grounded,slide:this.slide>0,steady:this.steady});
  }
}

