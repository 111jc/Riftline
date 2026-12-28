import {presentFrame} from '../frame-runner.js';
// All pose data here is a view of a server snapshot. No local Director,
// world damage, rewards, account progression or hit tests decide the result.
import {Vector3} from 'three';
import {createOperator} from '../operators.js';
import {shade} from '../effects.js';
import {ease,clamp,weapons} from '../data.js';
const aimPoint=new Vector3();
const muteKeys={key:()=>false,tap:()=>false,aim:false,trigger:false,fire:false,axis:()=>0};
const decay=(value,dt)=>Math.max(0,value-dt);
const angle=(x,y,t)=>x+Math.atan2(Math.sin(y-x),Math.cos(y-x))*t;
function remove(e){
 e.model.dispose();e.shade.removeFromParent();e.shade.geometry.dispose();e.shade.material.dispose()
}
export class ReplicaRoster{
 constructor(){
  this.players=new Map();this.roster=[];this.actors=[];this.units=[];this.allies=[];
  this.points=[0,0];this.zone=0;this.zoneTeam=-1;this.cap=40;this.team=true;this.zoneIn=45;
 }
 receive(g,s){
  const me=s.player;
  this.roster=s.scoreboard.map(p=>p.id===me.id?{...p,me:true,hp:me.hp}:p);
  for(const name of ['points','zone','zoneTeam','cap','zoneIn','contested'])this[name]=s[name];
  for(const [id,e] of this.players){
   if(!s.scoreboard.some(p=>p.id===id)){remove(e);this.players.delete(id);continue}
   if(!s.actors.some(p=>p.id===id)){e.model.root.visible=e.shade.visible=false;e.visible=false}
  }
  this.units.length=this.allies.length=this.actors.length=0;
  for(const p of s.actors){
   if(!weapons[p.weapon])continue;
   let e=this.players.get(p.id);
   if(!e){
    // Uniform body dimensions on both sides. Team clothing is cosmetic.
    const wear={actor:p.actor,suit:p.team?2:5,head:2,vest:2};
    const model=createOperator(g.scene,wear,p.weapon,0);
    e={model,pos:model.root.position,variant:0,team:Number(p.team===me.team),id:p.id,spot:0,
     weapon:p.weapon,shade:shade(g.scene,1.35,1.04,.86),shoot:0,lastShot:p.lastShot,target:new Vector3()};
    this.players.set(p.id,e);
   }
   if(e.visible&&(p.hp<e.hp||p.armor<e.armor)){
    e.prevHp=e.hp;e.hitDelay=s.t+.29;
    if(e.armor>0&&p.armor===0)e.cracked=s.t;
   }
   e.maxHp=e.fleshMax=g.rules.health;e.maxArmor=g.rules.armor;e.armor=p.armor;
   e.target.fromArray(p.pos);e.hp=p.hp;e.yaw=p.yaw;e.state=p;
   if(!e.visible||e.target.distanceToSquared(e.pos)>7){e.pos.copy(e.target);e.facing=p.yaw;e.lastShot=p.lastShot}
   e.visible=e.model.root.visible=e.shade.visible=p.hp>0;
   if(e.weapon!==p.weapon){e.weapon=p.weapon;e.model.setWeapon(p.weapon,0)}
   if(e.visible&&p.lastShot>e.lastShot){
    e.shoot=1;g.audio.play('enemy',weapons[e.weapon].base,e.pos,g.camera.position,g.yaw);
    g.fx.muzzle(e.model.getMuzzle(),e.model);
   }
   e.lastShot=p.lastShot;
   if(e.visible){this.actors.push(e);(e.team?this.allies:this.units).push(e)}
  }
 }
 tick(dt,t){
  const m=1-Math.exp(-32*dt);
  for(const e of this.actors){
   const p=e.state;
   e.pos.lerp(e.target,m);
   e.facing=angle(e.facing,p.yaw,m);e.model.root.rotation.y=e.facing;
   e.shade.position.copy(e.pos);e.shade.position.y+=.038;
   e.shoot=decay(e.shoot,dt*9);
   e.model.update(dt,{time:t,speed:p.speed,shoot:e.shoot,yaw:p.yaw,aimPitch:p.pitch,display:false,
    crouch:p.crouch,prone:p.prone,climb:p.climb,lean:p.lean||0});
  }
 }
 dispose(){for(const e of this.players.values())remove(e);this.players.clear();this.units.length=this.actors.length=this.allies.length=0}
}
export class ArenaView{
 constructor(g,session){
  this.g=g;this.link=session;this.latest=null;this.anchor=new Vector3();this.eye=new Vector3();
  this.lastHit=-1;this.lastHurt=-1;this.lastBlast=0;this.blastPoint=new Vector3();
 }
 receive(s){
  const g=this.g,p=s.player,prior=this.latest?.player;
  if(!weapons[p.weapon]||g.loadout[p.slot]!==p.weapon)throw Error('Weapon data mismatch');
  this.latest=s;
  g.director.receive(g,s);
  this.anchor.fromArray(p.pos);
  if(p.eyePos)this.eye.fromArray(p.eyePos);else {this.eye.copy(this.anchor);this.eye.y+=p.eye}
  if(!prior||prior.respawn>0&&!p.respawn||g.pos.distanceToSquared(this.anchor)>9){
   g.pos.copy(this.anchor);g.eyePos.copy(this.eye);g.yaw=p.yaw;g.pitch=p.pitch
  }
  g.time=s.t;g.duration=s.duration;g.team=p.team;
  if(g.slot!==p.slot){
   g.slot=p.slot;g.swap=1;g.lowZoom=false;g.scopeFov=g.gun.zoom;
   g.arms.set(g.index,0,g.gun.attachments);g.audio.play('switch');
  }
  if(p.reload>0&&prior&&!prior.reload)g.audio.play('reload',p.reload);
  for(const k of ['hp','armor','maxHp','maxArmor','respawn','reload','protection','grounded','prone','slide','climb','fireCD'])g[k]=p[k];
  g.lean=p.lean||0;g.nearWall=p.nearWall||0;g.proneYaw=p.proneYaw;
  g.mobility.kind=p.climb?p.vault?'vault':'mantle':'';
  // The remote mobilizer supplies a pose, not an executable local path.
  g.presentClimb=p.climb>0;
  g.state.speed=clamp(p.speed||0);
  for(const field of ['forward','strafe','crawlCycle','vault','climbHeight','climbYaw','climbReach','grabDistance','grabHeight','prone','climb']){
   g.state[field]=p[field]||0;
  }
  g.breath=p.breath;g.steady=p.steady;
  g.netSwayYaw=p.swayYaw||0;g.netSwayPitch=p.swayPitch||0;
  Object.assign(g.ammo,{ammo:p.ammo,stock:p.stock,auto:p.auto,burst:p.burst});
  Object.assign(g.stats,{kills:p.kills,deaths:p.deaths,shots:p.shots,hits:p.hits,heads:p.headshots});
  if(prior&&p.lastShot>prior.lastShot){
   g.recoil=1;g.bloom=Math.min(1,g.bloom+.19);g.audio.play('gun',g.gun);
   g.fx.weapon(g.arms.muzzle,g.ads>.7,g.gun.heavy?1.38:1,g.arms.boreDir);
   g.shake=Math.max(g.shake,.0016);
  }
  for(const event of s.explosions||[]){
   if(event.id<=this.lastBlast)continue;
   this.lastBlast=event.id;
   const pos=this.blastPoint.fromArray(event.pos);
   g.fx.explosion(pos,event.radius*.77);
   g.audio.play('blast',0,pos,g.camera.position,g.yaw);
   g.shake=Math.max(g.shake,.128*clamp(1-pos.distanceTo(g.pos)/34))
  }
  const hit=p.lastImpact;
  if(hit&&hit.tick>this.lastHit&&hit.tick>=s.tick-5){
   this.lastHit=hit.tick;
   const subject={hp:hit.kill?0:1,pos:aimPoint.copy(g.camera.position).addScaledVector(g.aim,Math.max(.5,hit.distance||0)),variant:0,confirmedMetres:hit.distance||0};
   subject.pos.y-=1.89;
   g.impacts.add(subject,hit.head,hit.amount,hit.armor>0,hit.broken,null,null);
   if(hit.kill){
    g.feed.unshift({msg:(hit.head?'爆头':'击倒')+'  ·  对手',ttl:3.3});
    g.feed.length=Math.min(4,g.feed.length)
   }
  }
  if(prior&&p.hitTakenTick>this.lastHurt&&p.hitTakenTick>=s.tick-5&&p.hitTakenAmount>0){
   this.lastHurt=p.hitTakenTick;
   g.hurtTime=.32;g.hurtDir=p.hitTakenDir??null;g.shake=.012;g.audio.play('hurt');
  }
 }
 draw(dt,input,now,blocked=false){
  const g=this.g,s=this.link.last;
  if(!s)return;
  if(this.latest!==s)this.receive(s);
  const p=s.player,k=1-Math.exp(-45*dt);
  const scale=g.profile.sensitivity*.0021*(1-g.ads*(g.gun.magnified?1-clamp(g.scopeFov/67,.115,.63):.35));
  const i=blocked?muteKeys:input;
  if(!blocked&&!p.respawn){
   g.yaw-=input.dx*scale;g.pitch=clamp(g.pitch-input.dy*scale,-1.535,1.46);
   if(i.tap('KeyY')&&g.gun.magnified)g.lowZoom=!g.lowZoom;
   if(i.tap('KeyM'))g.mapOpen=!g.mapOpen;
  }
  this.link.push(blocked||g.mapOpen?muteKeys:input,g.yaw,g.pitch,now);
  g.time=Math.min(s.t+1/s.hz,g.time+dt);
  g.pos.lerp(this.anchor,k);g.eyePos.lerp(this.eye,k);
  g.rise=ease(g.rise,p.rise,39,dt);g.drift=ease(g.drift,p.drift,39,dt);
  g.sprint=ease(g.sprint,p.sprint,27,dt);g.crouch=ease(g.crouch,p.crouch,24,dt);
  g.walkTime+=dt*g.state.speed*10;
  g.hurtTime=decay(g.hurtTime,dt);g.shake*=Math.exp(-dt*17);
  g.swap=decay(g.swap,dt*3.8);g.bloom=decay(g.bloom,dt*2.6);g.recoil*=Math.exp(-dt*13);
  g.cursorTime=decay(g.cursorTime,dt);g.intro=g.msgTime=0;
  if(g.feed.length)g.feed=g.feed.filter(f=>(f.ttl-=dt)>0);
  g.scoreboard=i.key('Tab');
  g.director.tick(dt,g.time);g.view(dt,i);
  if(g.respawn){g.arms.root.visible=g.legs.root.visible=false}
  presentFrame(g,dt);
 }
}
