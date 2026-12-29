import {presentFrame} from '../frame-runner.js';
// All pose data here is a view of a server snapshot. No local Director,
// world damage, rewards, account progression or hit tests decide the result.
import {Vector3} from 'three';
import {createOperator} from '../operators.js';
import {shade} from '../effects.js';
import {ease,clamp,weapons} from '../data.js';
import {bodyDistance} from './arena.js';
import {PreparedRoster} from './warmup.js';
import {projectTraversal} from './traversal.js';
const aimPoint=new Vector3();
const muteKeys={key:()=>false,tap:()=>false,aim:false,trigger:false,fire:false,axis:()=>0};
const decay=(value,dt)=>Math.max(0,value-dt);
const angle=(x,y,t)=>x+Math.atan2(Math.sin(y-x),Math.cos(y-x))*t;
// The renderer can sample one packet several times. Smooth active phases
// in step with the body, but never continue a finished/cancelled action.
const phase=(last,next,m)=>next>0&&last>0&&next>=last?last+(next-last)*m:next;
const facing=p=>p.climb&&Number.isFinite(p.climbYaw)?p.climbYaw:
 p.prone&&Number.isFinite(p.proneYaw)?angle(p.yaw,p.proneYaw,p.prone):p.yaw;
function hide(e){
 e.visible=e.falling=e.pendingMuzzle=e.model.root.visible=e.shade.visible=false;
}
function remove(e){
 hide(e);
 e.model.dispose();e.shade.removeFromParent();e.shade.geometry.dispose();e.shade.material.dispose()
}
function disappear(e,row,s){
 // A confirmed death can animate at the last visible point. Never request
 // a hidden opponent's current location, and never interpolate through cover.
 if(e.visible&&row.deaths>e.state.deaths&&s.t-e.seenAt<=Math.max(.12,2/s.hz)){
  e.falling=true;e.fellAt=s.t;e.visible=e.pendingMuzzle=false;e.hp=0;
  e.pos.copy(e.target);e.fallY=e.pos.y;
 }else if(!e.falling)hide(e);
}
function samplePose(e,dt,t,m){
 const p=e.state,v=e.pose,oldX=e.pos.x,oldZ=e.pos.z;
 // A fixed smoothing constant by itself can leave a sliding body more
 // than a head radius behind the server. Bound the residual displacement,
 // with no extrapolation past the last position the host made visible.
 const gap=e.pos.distanceTo(e.target);
 const stanceChange=!p.climb&&!p.slide&&(p.crouch>.01&&p.crouch<.99||p.prone>.01&&p.prone<.99);
 const lag=stanceChange?.035:.095;
 if(gap*(1-m)>lag)m=1-lag/gap;
 e.pos.lerp(e.target,m);
 // A shot is discrete. On its exact frame, display the authoritative
 // heading immediately instead of flashing the interpolated old heading.
 e.facing=e.pendingMuzzle?p.yaw:angle(e.facing,facing(p),m);
 e.model.root.rotation.y=e.facing;
 // Project rendered travel into local axes without querying another
 // player's inputs, ammunition, damage reports or full velocity vector.
 const dx=e.pos.x-oldX,dz=e.pos.z-oldZ,travel=Math.hypot(dx,dz);
 const sn=Math.sin(e.facing),cs=Math.cos(e.facing);
 v.time=t;v.yaw=e.facing;v.aimPitch=p.pitch;v.eye=p.eye??1.62;v.peer=true;
 v.travel=travel;v.speed=p.speed||0;v.sprint=p.sprint||0;
 v.sprinting=v.sprint>.58&&v.speed>.72&&!p.slide&&!p.prone&&!p.climb;
 if(travel>.00001){
  v.forward=(-dx*sn-dz*cs)/travel;v.strafe=(dx*cs-dz*sn)/travel;
 }else if(!v.speed)v.forward=v.strafe=0;
 v.weaponId=e.weapon;v.shoot=e.shoot;v.hit=e.hit;
 v.ads=p.ads||0;v.aiming=v.ads>.08;v.lean=p.lean||0;
 v.nearWall=p.nearWall||0;
 v.crouch=p.crouch||0;
 const low=p.prone||0;
 v.prone=!v.prone||!low||Math.abs(v.prone-low)<.0001?low:v.prone+(low-v.prone)*m;
 v.crawlCycle=phase(v.crawlCycle,p.crawlCycle||0,m);
 v.climb=phase(v.climb,p.climb||0,m);v.vault=p.vault||0;v.climbHeight=p.climbHeight||0;
 // A hand should stay on the lip while the smoothed body trails a packet.
 v.grabDistance=v.climb?(p.grabDistance||0)+(e.pos.x-e.target.x)*sn+(e.pos.z-e.target.z)*cs:0;
 v.ledgeHeight=v.climb?(p.ledgeHeight||0)+e.target.y-e.pos.y:0;
 projectTraversal(v,p);
 v.airborne=p.grounded===false&&!v.climb&&!v.prone;
 v.jump=phase(v.jump,v.airborne?p.jump??.5:0,m);
 v.slide=phase(v.slide,p.slide>0?clamp(1-p.slide/.78,.0001,.9999):0,m);
 v.reloadProgress=phase(v.reloadProgress,p.reload>0?clamp(1-p.reload/weapons[e.weapon].reload,.0001,.9999):0,m);
 v.switchProgress=phase(v.switchProgress,p.switchProgress||0,m);
 e.model.update(dt,v);
 // The cursor uses only the server body, translated by the same small
 // display interpolation as the peer. The marker follows the rendered head.
 e.eye=v.eye;
 if(p.eyePos)e.eyePos.fromArray(p.eyePos).sub(e.target).add(e.pos);
 else{e.eyePos.copy(e.pos);e.eyePos.y+=e.eye}
 const head=e.model.rig?.bones?.Head;
 if(head)head.localToWorld(e.headAnchor.set(0,.074,.018));
 else e.headAnchor.copy(e.eyePos);
}
export class ReplicaRoster{
 constructor(){
  this.players=new Map();this.roster=[];this.actors=[];this.units=[];this.allies=[];
  this.prepared=new PreparedRoster();
  this.points=[0,0];this.zone=0;this.zoneTeam=-1;this.cap=40;this.team=true;this.zoneIn=45;
 }
 whenReady(){return Promise.all(this.actors.map(e=>e.model.ready))}
 cursor(origin,dir,limit){
  // A HUD hint for authorised visible peers only. No hit is reported to
  // the host. Test static cover and the same centres as the server so that
  // looking above a prone player cannot reveal a floating health bar.
  const g=this.game,wall=g.field.ray(origin,dir,limit),cover=wall?.dist??Infinity;
  const out={player:null,head:false};
  let dist=Math.min(limit,cover);
  for(const e of g.rules.friendly?this.actors:this.units){
   if(e.visible&&e.hp>0)dist=bodyDistance(e,origin,dir,dist,cover,out,g.field,origin);
  }
  return out.player?{target:out.player,dist,head:out.head,kind:'body'}:wall;
 }
 receive(g,s){
  const me=s.player;
  this.game=g;
  if(g.field&&!this.groundAt)this.groundAt=(x,z,topY)=>g.field.floor(x,z,topY,.002);
  this.roster=s.scoreboard.map(p=>p.id===me.id?{...p,actor:me.actor??0,me:true,hp:me.hp}:
   p.actor===undefined?{...p,actor:0}:p);
  for(const name of ['points','zone','zoneTeam','cap','zoneIn','contested'])this[name]=s[name];
  for(const [id,e] of this.players){
   const row=s.scoreboard.find(p=>p.id===id);
   if(!row){remove(e);this.players.delete(id);continue}
   if(!s.actors.some(p=>p.id===id&&p.hp>0&&weapons[p.weapon]))disappear(e,row,s);
  }
  this.units.length=this.allies.length=this.actors.length=0;
  for(const p of s.actors){
   if(!weapons[p.weapon]||p.hp<=0)continue;
   let e=this.players.get(p.id);
   if(!e){
    // Preserve the selected V4 identity. The roster and ally markers, not a
    // replacement body, carry team information. Old renderers retain colours.
    const wear={actor:p.actor??0,suit:p.team?2:5,head:2,vest:2};
    const model=this.prepared.take(g,wear,p.weapon,p.team)??
     createOperator(g.scene,wear,p.weapon,0,null,{camera:g.camera,autoLOD:true,team:p.team});
    e={model,pos:model.root.position,variant:0,team:Number(p.team===me.team),id:p.id,spot:0,
     eyePos:new Vector3(),headAnchor:new Vector3(),
     pose:{display:false,physical:true,armed:true,melee:-1,groundAt:this.groundAt,forward:0,strafe:0},
     weapon:p.weapon,shade:shade(g.scene,1.35,1.04,.86),shoot:0,hit:0,lastShot:p.lastShot,target:new Vector3()};
    this.players.set(p.id,e);
   }
   if(e.visible&&(p.hp<e.hp||p.armor<e.armor)){
    e.prevHp=e.hp;e.hitDelay=s.t+.29;e.hit=1;
    if(e.armor>0&&p.armor===0)e.cracked=s.t;
   }
   e.maxHp=e.fleshMax=g.rules.health;e.maxArmor=g.rules.armor;e.armor=p.armor;
   // Do not let the two half-steps of a 60 Hz display toggle walk/run
   // around a 30 Hz server packet. Measure speed between authoritative
   // samples, but phase each foot from actual rendered travel above.
   const elapsed=s.t-e.seenAt;
   e.pose.locomotionSpeed=e.visible&&elapsed>0&&elapsed<=.25?
    Math.min(14,Math.hypot(p.pos[0]-e.target.x,p.pos[2]-e.target.z)/elapsed):(p.speed||0)*5;
   e.target.fromArray(p.pos);e.hp=p.hp;e.yaw=p.yaw;e.state=p;e.seenAt=s.t;
   const maxStep=elapsed>0?clamp(elapsed*19+.12,.76,2.65):2.65;
   if(!e.visible||e.target.distanceToSquared(e.pos)>maxStep*maxStep){
    e.pos.copy(e.target);e.facing=facing(p);
    e.lastShot=p.lastShot===s.tick&&s.tick>0?s.tick-1:p.lastShot;
    e.shoot=e.hit=e.pose.forward=e.pose.strafe=0;e.pendingMuzzle=false;e.model.resetGait?.();
    e.pose.climb=e.pose.prone=e.pose.crawlCycle=e.pose.jump=e.pose.slide=e.pose.reloadProgress=e.pose.switchProgress=0;
    e.pose.locomotionSpeed=(p.speed||0)*5;
   }
   e.falling=false;e.visible=e.model.root.visible=e.shade.visible=true;
   if(e.weapon!==p.weapon){e.weapon=p.weapon;e.model.setWeapon(p.weapon,0)}
   if(p.lastShot>e.lastShot&&!p.switchProgress){
    e.shoot=1;e.pendingMuzzle=true;g.audio.play('enemy',weapons[e.weapon].base,e.pos,g.camera.position,g.yaw);
   }
   e.lastShot=p.lastShot;
   this.actors.push(e);(e.team?this.allies:this.units).push(e);
  }
 }
 tick(dt,t){
  const m=1-Math.exp(-32*dt);
  for(const e of this.players.values()){
   if(e.falling){
    const age=t-e.fellAt;
    if(age>.84){hide(e);continue}
    if(e.state.grounded===false&&this.groundAt){
     const floor=this.groundAt(e.pos.x,e.pos.z,e.fallY+.025);
     e.pos.y=Math.max(floor,e.fallY-9.2*age*age);
    }
    e.model.update(dt,{time:t,physical:true,death:clamp(age/.74,.001,1),weaponId:e.weapon});
   }else if(e.visible){
    if(!e.model.rig&&e.model.root.userData.assetError)throw Error(e.model.root.userData.assetError);
    samplePose(e,dt,t,m);
    // Attach the flash after this frame's grip, aim and barrel transforms.
    if(e.pendingMuzzle&&(!e.model.ready||e.model.rig)){
     if(e.shoot>0)this.game.fx.muzzle(e.model.getMuzzle(),e.model);
     e.pendingMuzzle=false;
    }
    e.shoot=decay(e.shoot,dt*9);e.hit=decay(e.hit,dt*5);
   }else continue;
   e.shade.position.copy(e.pos);e.shade.position.y+=.038;
   if(e.state.grounded===false&&this.groundAt){
    e.shade.position.y=this.groundAt(e.pos.x,e.pos.z,e.pos.y+.025)+.038;
   }
  }
 }
 dispose(){
  this.prepared.dispose();
  for(const e of this.players.values())remove(e);
  this.players.clear();
  this.units.length=this.actors.length=this.allies.length=this.roster.length=0;
  this.game=this.groundAt=null;
 }
}
export class ArenaView{
 constructor(g,session){
  this.g=g;this.link=session;this.latest=null;this.anchor=new Vector3();this.eye=new Vector3();
  this.lastHit=-1;this.lastHurt=-1;this.lastBlast=0;this.blastPoint=new Vector3();
 }
 receive(s){
  const g=this.g,p=s.player,prior=this.latest?.player;
  if(!weapons[p.weapon]||g.loadout[p.slot]!==p.weapon)throw Error('Weapon data mismatch');
  if(p.actor!==undefined&&Number.isInteger(g.profile?.actor)&&p.actor!==g.profile.actor)throw Error('Operator data mismatch');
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
  projectTraversal(g.state,p);
  if(Number.isFinite(p.eye))g.eye=g.state.eye=p.eye;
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
  // Suppress the single-player NPC trace in Mission.view. Its standing
  // proxy has no knowledge of replicated stance or shoulder movement.
  const refresh=!g.cursorTime;
  if(refresh)g.cursorTime=.065;
  g.director.tick(dt,g.time);g.view(dt,i);
  if(refresh)g.cursor=g.director.cursor(g.camera.position,g.aim,130);
  if(g.respawn){g.arms.root.visible=g.legs.root.visible=false}
  presentFrame(g,dt);
 }
}
