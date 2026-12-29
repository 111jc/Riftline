import {muzzleInWorld} from './muzzle.js';
import {areaDamage} from './combat-rules.js';
import {presentFrame} from './frame-runner.js';
import {OperatorSkills} from './operator-skills.js';
import {OperatorDuty} from './v4/missions.js';
import {createFollow,handOrigin} from './v4/follow.js';
import {traversalLook} from './v4/firstperson-traversal.js';
import {vehiclePush} from './field-contacts.js';
import {roomRules,roundSeconds} from './room.js';
import {Ballistics} from './ballistics.js';
import {Mobility} from './mobility.js';
import {Melee} from './melee.js';
import {contactStrike} from './close-combat.js';
import * as T from 'three';
import {createField} from './field.js';
import {createFleet,createProp} from './fleet.js';
import {Operation} from './campaign.js';
import {Smoke} from './smoke.js';
import {zNames} from './outbreak.js';
import {createArms,createLegs,createOperator} from './operators.js';
import {weapons,modes,labels,vehicles,clamp,ease,rand,save,tunedGun} from './data.js';
import {Effects,shade} from './effects.js';
import {Director} from './director.js';
import {Echo} from './echo.js';
import {ImpactSystem} from './impact.js';
import {Recoil} from './recoil.js';
import {entitlement,settle} from './market.js';

const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),up=vec(0,1,0),front=vec(0,0,1);
const facing=(yaw,pitch=0)=>vec(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
const horizontal=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const tempA=vec(),tempB=vec(),unit=vec(),axis=vec(),point=vec();
const local=(p,y)=>p.clone().addScaledVector(up,y);
const distRay=(o,dir,p,y,r)=>{
 const x=p.x-o.x,z=p.z-o.z,h=p.y+y-o.y,d=x*dir.x+h*dir.y+z*dir.z;
 if(d<0)return Infinity;
 const offset=r*r-x*x-h*h-z*z+d*d;
 return offset>=0?Math.max(.001,d-Math.sqrt(offset)):Infinity;
};
export class Mission {
 constructor(screen,profile,audio,trial=null,roster=null){
  const p=this.profile=profile;
  this.audio=audio;this.screen=screen;this.map=p.map;this.trial=trial;this.mode=trial===null?p.mode:3;this.level=p.level;
  this.rules=Object.freeze(roomRules(p.room));this.duration=roundSeconds(this.mode,this.rules,modes[this.mode].secs);
  this.ballistics=new Ballistics(this);
  this.scene=new T.Scene();this.handScene=new T.Scene();
  this.camera=new T.PerspectiveCamera(p.fov,1,.038,510);this.handCamera=new T.PerspectiveCamera(60,1,.012,5);
  this.fx=new Effects(this.scene,this.handScene,this.camera,p);
  this.field=createField(this.scene,this.map,(...a)=>this.fx.burst(...a),p.quality);
  this.field.setDestruction(this.rules.destruction,this.rules.durability);
  this.cold=this.field.theme==='port'||this.field.theme==='snow';this.snow=this.field.theme==='snow';
  this.smoke=new Smoke(this);this.smokes=2;this.respawn=this.lean=this.protection=0;
  this.squad=this.mode===4||this.mode===8;
  this.fleet=this.squad||this.mode===5?{cars:[],update(){},dispose(){}}:createFleet(this.scene,this.field);
  this.arms=createArms(this.handScene,p);this.legs=createLegs(this.scene,p);
  this.body=null;this.deferPose=false;this.poseElapsed=0;
  this.groundShades=[];this.props=[];
  const drop=(type,[x,z],width,height)=>{
   const root=createProp(type),pos=root.position;pos.set(x,this.field.floor(x,z,.25,.15),z);this.scene.add(root);
   const shadow=shade(this.scene,width*2.12,width*1.55,.9);shadow.position.set(x,pos.y+.036,z);
   this.groundShades.push(shadow);
   const thing={type,root,pos,shadow,width,height,used:false,alive:true};this.props.push(thing);return thing;
  };
  this.sites=this.field.sites.map((p,i)=>Object.assign(drop('terminal',p,.86,1.68),{id:i}));
  this.exit=drop('beacon',this.field.exit,1.1,2.3);
  this.supplies=this.field.loot.map(p=>drop('supply',p,1.18,.63));
  this.barrels=this.field.barrels.map(p=>Object.assign(drop('barrel',p,.59,.89),{hp:37}));
  if(this.mode===2)for(const s of this.sites.slice(1)){s.root.visible=s.shadow.visible=s.alive=false}
  if(this.mode===7){this.sites[2].alive=this.sites[2].root.visible=this.sites[2].shadow.visible=false}
  if(this.mode===4||this.mode===5)for(const s of this.sites)s.alive=s.root.visible=s.shadow.visible=false;
  if(![0,3,6].includes(this.mode))this.exit.alive=this.exit.root.visible=this.exit.shadow.visible=false;
  this.pos=vec(this.field.spawn[0],0,this.field.spawn[1]);
  this.yaw=0;this.pitch=-.035;this.velocity=vec();this.grounded=true;
  this.prevY=0;this.eye=1.62;this.eyePos=vec();this.lastStep=0;this.walkTime=0;this.ads=0;this.swayX=0;this.swayY=0;
  this.slide=0;this.slideCd=0;this.crouch=0;this.sprint=0;this.sprinting=false;
  this.has=i=>entitlement(p,i);
  this.hp=this.maxHp=this.rules.health;this.armor=this.maxArmor=this.rules.armor+(this.has(0)&&this.rules.armor?40:0);
  this.meds=this.maxMeds=2+Number(this.has(8))+(this.has(4)?2:0);this.healTime=this.has(4)?1:1.68;
  this.grenades=this.maxGrenades=3+Number(this.has(8))+(this.has(5)?2:0);
  this.charges=this.maxCharges=2+Number(this.has(8))+Number(this.has(6));
  this.time=0;this.end=null;this.stats={kills:0,heads:0,shots:0,hits:0,deaths:0,bounty:0,intel:0,loot:0};
  this.message='';this.msgTime=0;this.intro=6;this.feed=[];this.hitTime=0;this.hurtTime=0;this.lastHurt=-15;this.red=0;
  this.car=null;this.drone=null;this.droneCD=0;this.scanCD=0;this.projectiles=[];this.mine=null;
  this.action=null;this.heal=0;this.progress=0;this.extract=0;this.mapOpen=false;this.heavyCD=0;
  this.fireCD=0;this.reload=0;this.recoil=0;this.rise=0;this.drift=0;this.shake=0;this.swap=0;this.inspect=0;this.bloom=0;
  this.impacts=new ImpactSystem(this);this.kick=new Recoil();this.buffer=0;
  const first=trial??p.primary;
  this.slot=0;this.loadout=this.mode===3?[first,first===p.secondary?p.primary:p.secondary,...weapons.map((_,i)=>i).filter(i=>i!==first&&i!==(first===p.secondary?p.primary:p.secondary))]:[p.primary,p.secondary];
  this.tuned=weapons.map((_,i)=>tunedGun(i,p.kits[i],p.parts?.[i]??[]));
  this.inventory=this.tuned.map(w=>({ammo:w.mag,stock:this.reserve(w),auto:w.auto,burst:!!w.burst}));
  this.volley=0;this.breath=1;this.steady=false;this.recoverBreath=false;this.lowZoom=false;this.scopeFov=this.tuned[first].zoom;
  this.arms.set(this.index,p.skin[this.index],this.gun.attachments);
  this.body=createOperator(this.scene,this.profile,this.index,p.skin[this.index],this.gun.attachments,
   {lod:'near',camera:this.camera,autoLOD:true});
  this.body.root.visible=false;
  this.bodyShadow=shade(this.body.root,1.29,.89,.8);
  this.bodyShadow.position.y=.012;
  this.followMode=this.following=false;this.toss=null;
  this.follow=createFollow(this);
  this.airframe=createProp('drone');
  this.director=roster||new Director(this);this.op=[6,7].includes(this.mode)?new Operation(this):null;this.echo=new Echo(this);this.skill=new OperatorSkills(this);
  if(roster){
   // A projected room is visual only. The authoritative arena sends
   // positions, inventory and scores and has no local loot or fuel tanks.
   this.remote=true;
   for(const thing of this.props)thing.alive=thing.root.visible=thing.shadow.visible=false;
  }
  if(this.squad&&this.mode===8){
   const ring=new T.Mesh(new T.RingGeometry(5.75,6,80),new T.MeshBasicMaterial({color:0xffb358,transparent:true,opacity:.93,depthWrite:false,side:T.DoubleSide}));
   ring.rotation.x=-Math.PI/2;this.scene.add(ring);this.circle=ring;
  }
  this.aim=vec();this.state={};this.cursor=null;this.target=null;this.cursorTime=0;this.nearWall=0;
  this.mobility=new Mobility(this);this.melee=new Melee(this.handScene,p);
  screen.lights(this);screen.configure(this);
  this.camera.position.copy(this.pos);this.camera.position.y+=this.eye;
  this.camera.rotation.set(this.pitch,this.yaw,0,'YXZ');
  this.duty=new OperatorDuty(this);
 }
 get index(){return this.loadout[this.slot]}
 get gun(){return this.tuned[this.index]}
 get ammo(){return this.inventory[this.index]}
 toggleFollow(){return this.follow.toggle()}
 reserve(w){return Math.ceil(w.stock*(this.has(3)?1.5:1)*(this.rules.supplies||1))}
 targetPos(){
  if(this.car)return local(this.car.pos,this.car.height*.57);
  const p=local(this.pos,this.eye*.79);
  if(!this.drone&&this.lean){p.x=this.eyePos.x;p.z=this.eyePos.z}
  return p;
 }
 msg(s,duration=2.45){this.message=s;this.msgTime=duration}
 markHit(e,head,damage,armorHit,broken,contact,direction){
  this.impacts.add(e,head,damage,armorHit,broken,contact,direction);
  this.hitTime=.21;this.hitKill=e.hp<=0;this.hitHead=head;this.hitDamage=Math.round(damage);
  if(e.hp<=0)this.feed.unshift({msg:(head?'爆头  ·  ':'击倒  ·  ')+(e.zombie?zNames:['巡逻兵','重装卫兵','哨兵'])[e.variant],ttl:3.3});
  this.feed.length=Math.min(this.feed.length,4);
 }
 clearKick(){
  this.kick.reset();this.rise=this.drift=this.bloom=this.recoil=this.buffer=this.volley=0;
 }
 equipMelee(id){
  if(this.car||this.drone||this.mobility.climbing||this.heal||this.respawn||this.toss)return;
  this.clearKick();this.reload=this.ads=this.inspect=this.swap=this.fireCD=0;
  this.melee.equip(id);this.audio.play('switch');
  this.body.setMelee(this.melee.id);
  this.arms.root.visible=!this.melee.active;
 }
 select(s){
  if(this.car||this.drone||this.respawn||this.toss||s<0||s>=this.loadout.length||this.mobility.climbing||(s===this.slot&&!this.melee.active))return;
  this.melee.equip(-1);this.arms.root.visible=true;
  this.clearKick();this.slot=s;this.reload=0;this.swap=1;this.inspect=0;this.ads=0;this.fireCD=.19;
  this.lowZoom=false;this.scopeFov=this.gun.zoom;
  this.arms.set(this.index,this.profile.skin[this.index],this.gun.attachments);this.audio.play('switch');
  this.body.setMelee(-1);
  this.body.setWeapon(this.index,this.profile.skin[this.index],this.gun.attachments);
 }
 startReload(){
  if(this.melee.active||this.mobility.climbing||this.toss||this.reload||!this.ammo.stock||this.ammo.ammo===this.gun.mag||this.car||this.drone||this.heal)return;
  this.buffer=this.volley=0;this.reload=this.gun.reload;this.inspect=0;this.audio.play('reload',this.reload)
 }
 hurt(amount,from,ignoreCar=false,friendly=false,author=null){
  if(this.end||this.respawn||this.protection>0)return;
  if(this.car&&!ignoreCar){this.car.hp=Math.max(0,this.car.hp-amount*.88);this.hurtTime=.24;this.lastHurt=this.time;this.audio.play('metal');return}
  amount=this.skill?.absorb(amount,from)??amount;
  if(amount<=0)return;
  this.lastHurt=this.time;
  const absorbed=Math.min(this.armor,amount*.7);
  this.armor-=absorbed;this.hp=Math.max(this.mode===3?1:0,this.hp-amount+absorbed);this.hurtTime=.42;
  this.hurtDir=Math.atan2(from.x-this.pos.x,this.pos.z-from.z);
  this.shake=Math.max(.012,this.shake);this.audio.play('hurt');
  if(this.hp<=0){
   this.skill?.reset(false);
   if(!friendly&&author?.id!=null)author.kills=(author.kills||0)+1;
   if(this.squad)this.director.playerDown(friendly);else this.finish(false,'干员失去行动能力')
  }
 }
 finish(win,reason){
  if(this.end)return;
  const p=this.profile,s=this.stats,training=this.mode===3;
  const duty=training||this.remote?null:this.duty?.settle();
  const coins=training?0:s.bounty+Math.floor((win?105:0)*(1+this.level*.25))+s.intel*40+s.loot*10+(duty?.reward||0);
  const xp=training?0:s.kills*25+s.heads*10+s.intel*80+(win?200:0);
  if(!training&&!this.remote){
   p.kills+=s.kills;p.runs++;if(win)p.wins++;
   settle(p,modes[this.mode].name+' · '+reason+(duty?.reward?' · '+duty.name:''),xp,coins);
  }
  this.end={win,reason,coins,xp,training,duty};
 }
 resetForSpawn(){
  const spot=this.director.safeSpot(1);
  this.pos.set(spot[0],0,spot[1]);this.velocity.set(0,0,0);this.prevY=0;
  this.mobility.reset();this.melee.reset();this.skill?.reset(false);this.arms.root.visible=true;this.eye=1.62;this.crouch=0;
  this.hp=this.maxHp;this.armor=this.maxArmor;this.grenades=this.maxGrenades;this.charges=this.maxCharges;
  this.smokes=2;this.meds=this.maxMeds;
  if(this.drone)this.toggleDrone();
  this.reload=this.heal=this.slide=this.ads=this.inspect=this.lean=this.hurtTime=this.fireCD=0;
  this.yaw=0;this.pitch=-.03;this.protection=1.72;
  this.inventory.forEach((a,i)=>{a.ammo=this.tuned[i].mag;a.stock=this.reserve(this.tuned[i])});
  this.clearKick();this.action=null;this.msg('已复活  ·  开火解除保护',1.37)
 }
 enemyGrenade(e,target){
  const start=handOrigin(this,e.model,local(e.pos,1.57)),duration=1.13;
  const velocity=target.clone().sub(start).divideScalar(duration);
  velocity.x+=rand(-1.48,1.48);velocity.z+=rand(-1.48,1.48);velocity.y+=7.3*duration;
  const root=createProp('grenade');this.scene.add(root);root.position.copy(start);
  this.projectiles.push({root,pos:root.position,velocity,life:1.86,enemy:true,author:e});
  this.msg('敌方手榴弹！',1.24);this.audio.play('empty')
 }
 peek(dt,inp){
  if(this.prone>0||this.mobility.climbing){this.lean=0;return}
  const axis=inp.axis('KeyE','KeyQ');
  const desired=(!this.mapOpen&&!this.slide&&this.grounded&&!this.sprinting&&!this.heal)?axis:0;
  this.lean=ease(this.lean,desired,16,dt);
  if(Math.abs(this.lean)<.001){this.lean=0;return}
  const dir=vec(Math.cos(this.yaw),0,-Math.sin(this.yaw)).multiplyScalar(Math.sign(this.lean));
  let travel=.39*Math.abs(this.lean);
  for(const y of [0,-.11]){
   const wall=this.cover(local(this.eyePos,y),dir,travel+.11);
   if(wall)travel=Math.min(travel,Math.max(0,wall.dist-.105))
  }
  this.lean=Math.sign(this.lean)*travel/.39;this.eyePos.addScaledVector(dir,travel);this.eyePos.y-=.09*Math.abs(this.lean);
 }
 move(input,dt){
  if(this.mobility.step(input,dt))return;
  const p=this.pos,axisX=input.axis('KeyD','KeyA'),axisZ=input.axis('KeyW','KeyS');
  const forward=facing(this.yaw),right=vec(Math.cos(this.yaw),0,-Math.sin(this.yaw));
  let wish=forward.clone().multiplyScalar(axisZ).addScaledVector(right,axisX).normalize();
  const crouch=input.key('KeyC'),run=input.key('ShiftLeft')&&axisZ>0&&!input.aim;
  if(input.tap('KeyC')&&this.grounded&&!this.slideCd&&(run||this.sprint>.5)){
   this.slide=.78;this.slideCd=1.03;this.audio.play('slide');
   this.velocity.copy(wish.lengthSq()?wish:forward).multiplyScalar(this.has(1)?13.4:11.4);
  }
  let headroom=this.field.ceiling(p.x,p.z,p.y+.04,.3)-p.y;
  const low=crouch||headroom<1.84||this.slide>0;
  this.crouch=ease(this.crouch,low?1:0,17,dt);
  this.sprinting=run&&!low&&!this.heal&&!this.reload&&!input.fire;
  this.sprint=ease(this.sprint,this.sprinting?1:0,11,dt);
  let speed=(low?2.72:this.sprinting?7.9:this.ads>.4?2.93:4.94)*(this.melee.active?this.melee.spec.move:this.gun.move);
  if(this.heal)speed*=.56;if(this.sprinting&&this.has(1))speed*=1.12;
  speed=this.skill?.applyMove?.(speed)??speed*(this.skill?.move??1);
  if(this.slide>0){this.velocity.x*=Math.exp(-1.48*dt);this.velocity.z*=Math.exp(-1.48*dt)}
  else{
   let accel=this.grounded?16:3.85;
   this.velocity.x=ease(this.velocity.x,wish.x*speed,accel,dt);this.velocity.z=ease(this.velocity.z,wish.z*speed,accel,dt);
  }
  if(input.tap('Space')&&this.grounded&&headroom>1.84){
   this.velocity.y=6.65;this.grounded=false;this.slide=0;this.audio.play('step',1);
  }
  const vx=this.velocity.x,vz=this.velocity.z,pre=p.y;
  this.field.move(p,vx*dt,vz*dt,.309,low?1.12:1.82,this.grounded?.43:.065);
  for(let a of this.props){
   if(!a.alive||p.y>=a.pos.y+a.height-.05||p.y+1<a.pos.y)continue;
   const r=a.width*.47+.3;
   const d=horizontal(p,a.pos);if(d>=r)continue;
   if(d>.001)this.field.move(p,(p.x-a.pos.x)*(r-d)/d,(p.z-a.pos.z)*(r-d)/d,.3,low?1.12:1.82,.05);
  }
  for(const car of this.fleet.cars){
   const push=vehiclePush(car,p.x,p.z,p.y,low?1.12:1.82);
   if(push)this.field.move(p,push.dx,push.dz,.309,low?1.12:1.82,.05)
  }
  const h=low?1.12:1.82;
  let foot=this.field.floor(p.x,p.z,p.y+.026,.309),top=this.field.ceiling(p.x,p.z,p.y+h-.04,.3);
  this.velocity.y-=18.4*dt;
  p.y+=this.velocity.y*dt;
  if(p.y+h>top){p.y=Math.max(foot,top-h);this.velocity.y=Math.min(0,this.velocity.y)}
  if(p.y<=foot+.003){
   if(!this.grounded&&this.velocity.y<-4){this.shake=.013;this.audio.play('step',2);if(this.velocity.y<-14)this.hurt((this.has(1)?2.5:5)*(-this.velocity.y-13),p)}
   this.grounded=true;this.velocity.y=0;p.y=foot;
  }else this.grounded=false;
  this.eye=ease(this.eye,1.62-this.crouch*.61-(this.slide?.21:0),19,dt);
  this.prevY=this.grounded?ease(this.prevY,p.y,16,dt):p.y;
  let walking=Math.hypot(vx,vz),bob=this.grounded?Math.min(1,walking/4.7):0;
  this.walkTime+=dt*walking*2.13;
  if(walking>.6&&this.grounded&&!this.slide&&this.walkTime-this.lastStep>3.22){this.lastStep=this.walkTime;this.audio.play('step',this.sprinting?1:0)}
  this.eyePos.copy(p);this.eyePos.y=Math.min(top-.155,this.prevY+this.eye+Math.sin(this.walkTime*2)*.024*bob*(1-this.ads*.83));
  this.state.speed=clamp(walking/5);this.state.forward=axisZ;this.state.strafe=axisX;
 }
 interaction(){
  this.action=null;
  if(this.drone)return;
  if(this.car){this.action={type:'leave',text:'离开载具'};return}
  let best=10;
  const check=(type,target,text,range)=>{
   const d=target.pos.distanceTo(this.pos);
   if(d>=range||d>=best)return;
   const from=this.eyePos,to=local(target.pos,Math.min(target.height*.69,1.3)),dir=to.clone().sub(from);
   if(this.field.ray(from,dir.clone().normalize(),dir.length()-.23))return;
   best=d;this.action={type,target,text};
  };
  if(this.op&&!this.op.securing){
   for(const s of this.sites)if(s.alive&&!s.used&&(this.mode===7||s.id===this.op.target))
    check('mission',s,this.mode===7?'安装爆破装置  '+labels[s.id]:this.op.story.steps[this.op.stage][1],3.35)
  }
  this.fleet.cars.forEach((a,i)=>{if(!a.dead&&a.hp>0)check('drive',a,'驾驶'+vehicles[i],a.radius+2.15)});
  for(const a of this.supplies)if(!a.used)check('loot',a,'补充弹药与护甲',2.65);
  if(this.mode===0||this.mode===2&&!this.director.defend)for(const a of this.sites)if(!a.used&&a.alive)check('intel',a,this.mode===2?'启动中继防御':'截取数据  '+labels[a.id],3.36);
 }
 interact(){
  const a=this.action;if(!a)return;
  const t=a.target;
  if(a.type==='mission')this.op.interact(t);
  if(a.type==='leave')this.leave();
  if(a.type==='drive'){
   this.mobility.reset();this.melee.reset();this.clearKick();this.car=t;this.yaw=t.yaw;this.pitch=-.13;this.slide=this.reload=this.heal=this.inspect=this.ads=0;
   this.velocity.set(0,0,0);this.audio.play('switch');this.msg('驾驶模式  ·  F 离开载具');
  }
  if(a.type==='loot'){
   if(!t||t.used){this.action=null;return}
   t.used=true;this.stats.loot++;
   const skillCharge=this.skill?.resupply?.();
   this.smokes=2;this.armor=this.maxArmor;
   this.inventory.forEach((a,i)=>a.stock=this.reserve(this.tuned[i]));this.meds=Math.min(this.maxMeds+1,this.meds+1);this.grenades=this.maxGrenades;this.charges=this.maxCharges;
   this.audio.play('switch');this.msg('弹药和护甲已补满  ·  医疗包 +1'+(skillCharge?'  ·  技能次数 +1':''));
   t.opened=this.time;
  }
  if(a.type==='intel'){
   t.used=true;
   if(this.mode===2)this.director.startWave();
   else{
    this.stats.intel++;this.audio.play('ping');this.director.noise(t.pos,38);
    this.msg(this.stats.intel>=2?'数据已齐  ·  前往绿色信标撤离':'已获取数据  ·  还需 1 份');
   }
  }
  this.action=null;
 }
 leave(force=false){
  const car=this.car;if(!car)return;
  if(!force&&car.pos.y>3.6){this.msg('高度过高，请先降落');return}
  let exit=null;
  for(let i of [1,-1,2,0,.5,-.5,1.5,-1.5]){
   let pos=car.pos.clone().addScaledVector(facing(car.yaw+Math.PI*i/2),car.radius+1.13);
   if(Math.max(Math.abs(pos.x),Math.abs(pos.z))>this.field.bound-.5)continue;
   pos.y=this.field.floor(pos.x,pos.z,car.pos.y+.5,.36);
   const probe=this.field.ray(local(pos,.05),up,1.84);
   if(probe||this.field.floor(pos.x,pos.z,pos.y+1.83,.35)>pos.y+.1)continue;
   exit=pos;break;
  }
  if(!exit&&!force){this.msg('没有下车空间，请移动载具');return}
  this.pos.copy(exit||local(car.pos,car.height+.42));this.prevY=this.pos.y;
  this.clearKick();this.car=null;this.pitch=clamp(this.pitch,-.6,.6);this.audio.play('switch');
 }
 trace(origin,dir,max=240,shooter=null){
  const wall=this.field.ray(origin,dir,max);
  let best=wall?.dist??max,hit=wall;
  function check(target,y,r,kind,head=false){
   const d=distRay(origin,dir,target.pos,y,r);
   if(d<best){best=d;hit={dist:d,target,kind,head,point:origin.clone().addScaledVector(dir,d),normal:dir.clone().negate()}}
  }
  const team=shooter?.team??1,ff=this.rules.friendly;
  const actors=ff?this.director.actors:team?this.director.units:this.director.allies;
  for(const e of actors)if(e!==shooter&&e.hp>0){
   const dx=e.pos.x-origin.x,dz=e.pos.z-origin.z;
   if(dx*dx+dz*dz>(best+.8)*(best+.8))continue;
   const scale=e.zombie?[.97,.89,1.24][e.variant]:1;
   check(e,.39*scale,.308*scale,'body');check(e,.81*scale,.338*scale,'body');check(e,1.205*scale,(e.variant===1?.398:.352)*scale,'body');check(e,1.642*scale,.23*scale,'body',true);
  }
  if(shooter){
   if((!team||ff)&&!this.respawn&&!this.protection&&!this.car){
    check(this,this.eye*.43,.35,'player');check(this,this.eye*.76,.34,'player');check(this,this.eye,.25,'player');
   }
   if(this.director.defend&&shooter.target===this.sites[0])check(this.sites[0],1.22,.46,'objective');
  }
  for(const a of this.barrels)if(a.alive){check(a,.31,.33,'barrel');check(a,.64,.32,'barrel')}
  for(const a of this.fleet.cars)if(a!==this.car||shooter&&(!team||ff)){
   const vehicleHit=this.fleet.ray(a,origin,dir,best);
   if(vehicleHit){hit=vehicleHit;best=hit.dist}
  }
  for(const a of this.supplies)if(a.alive)check(a,a.height*.53,.505,'supply');
  return hit;
 }
 cover(o,d,max){
  let hit=this.field.ray(o,d,max);
  for(const a of this.fleet.cars)if(a!==this.car){
   const shield=this.fleet.ray(a,o,d,hit?.dist??max);
   if(shield)hit=shield;
  }
  return hit;
 }
 fire(){
  const car=this.car,heavy=!!car,w=this.gun,i=heavy?6:w.base,ads=this.ads;
  if(this.fireCD>0||this.reload||this.heal||this.drone||this.melee.active||this.mobility.climbing||this.toss)return;
  this.buffer=0;
  if(!heavy&&!this.ammo.ammo){this.startReload();if(!this.ammo.stock)this.audio.play('empty');this.fireCD=.24;return}
  this.protection=0;
  this.fireCD+=heavy?.115:60/w.rpm;
  if(!heavy){
   this.ammo.ammo--;this.inspect=0;this.recoil=1;
   if(this.ammo.burst&&--this.volley<=0){this.volley=0;this.fireCD+=.185}
   if(!this.ammo.ammo)this.volley=0;
  }
  this.audio.play('gun',heavy?6:w);this.director.noise(this.pos,heavy?49:w.quiet?13:w.heavy||w.bolt?54:i===5?24:31);
  const from=this.camera.position.clone(),dir=this.aim.clone(),r=this.state.speed||0;
  const external=!heavy&&this.followMode&&this.body.rig;
  const start=heavy&&car.muzzle?car.muzzle.clone():external?this.body.getMuzzle():
   muzzleInWorld(vec(),heavy?null:this.arms.muzzle,this.handCamera,this.camera);
  let spread=heavy?.004:w.spread*(i===3?1-ads*.21:(1-ads*.955)*(this.crouch>.4?.65:1)*(1+r*.48+(this.grounded?0:1.2))*this.kick.spread);
  let dmg=heavy?54:w.damage*(this.director.horde?.multiplier||1);
  if(heavy)this.fx.muzzle(start);else if(!w.quiet||Math.random()<.42){
   if(external)this.fx.muzzle(start,this.body);
   else this.fx.weapon(this.arms.muzzle,ads>.7,w.quiet?.32:w.heavy?1.38:1,this.arms.boreDir);
  }
  const count=heavy?1:w.pellets||1;this.stats.shots+=count;
  for(let j=0;j<count;j++){
   const u=dir.clone(),a=Math.random()*Math.PI*2;
   const cone=spread*Math.sqrt(Math.random());
   if(i===3||this.bloom>.09||r>.3||this.ads<.8)u.add(vec(Math.cos(a)*cone,Math.sin(a)*cone,0).applyQuaternion(this.camera.quaternion)).normalize();
   if(heavy){
    const goal=this.trace(from,u)?.point||from.clone().addScaledVector(u,240);
    const toAim=goal.clone().sub(start);
    if(toAim.dot(u)>0)u.copy(toAim).normalize();
   }
   this.ballistics.launch(heavy?start:from,u,start,w,dmg,j,heavy);
  }
  // Apply the impulse after resolving this round, so the next round follows
  // the lifted bore. The shot and the viewmodel snap share the same frame.
  const previousPitch=this.rise,previousYaw=this.drift;
  this.kick.fire(w,{ads,crouch:this.crouch,speed:r,air:!this.grounded,vehicle:heavy,steady:this.steady,slide:this.slide>0});
  this.rise=this.kick.rise;this.drift=this.kick.drift;
  this.camera.rotation.x+=this.rise-previousPitch;
  this.camera.rotation.y+=this.drift-previousYaw;
  this.camera.updateMatrixWorld();this.camera.getWorldDirection(this.aim);
  if(!heavy){
   this.state.ammo=this.ammo.ammo;this.state.recoil=1;this.state.inspect=0;
   this.arms.update(0,this.state);
  }
  this.bloom=Math.min(1,this.bloom+(i===3?.54:.27));
  this.shake=Math.max(this.shake,heavy?.0011:Math.min(.008,w.kick*(1-ads*.75)*.136));
 }
 blowBarrel(a,hostile=false){
  if(!a.alive)return;
  a.alive=a.root.visible=a.shadow.visible=false;
  this.explode(local(a.pos,.48),5.6,205,hostile);
 }
 explode(p,radius,power,hostile=false){
  this.fx.explosion(p,radius*.77);
  const dist=p.distanceTo(this.pos);
  this.audio.play('blast',0,p,this.camera.position,this.yaw);
  this.shake=Math.max(this.shake,.128*clamp(1-dist/34));
  this.director.noise(p,64);
  if(this.rules.destruction)this.field.blast(p,radius,power);
  const damage=(o,h=1)=>{
   const d=local(o,h).sub(p),r=d.length();
   if(r>=radius)return 0;
   return areaDamage(r,radius,power,this.field.ray(p,d.normalize(),r-.1)?.box ? .48 : 1);
  };
  for(const e of this.director.actors)if(e.hp>0){
   const dmg=damage(e.pos);if(dmg>0)this.director.damage(e,dmg,false,null,null,hostile===true?{team:0}:hostile||null)
  }
  for(const a of this.fleet.cars)if(!a.dead)a.hp=Math.max(0,a.hp-damage(a.pos)*1.32);
  if(!this.car){const friendly=hostile?.team===1,amount=damage(this.pos)*.74*(friendly?this.rules.friendly:1);if(amount>0)this.hurt(amount,p,false,friendly,hostile)}
  for(const a of this.barrels)if(a.alive&&damage(a.pos,.48)>26)this.blowBarrel(a,hostile);
 }
 throw(type,air=false,release=null){
  if(this.heal||this.car||this.drone&&!air)return;
  const origin=release||this.camera.position.clone(),dir=this.aim.clone(),mine=type==='c4';
  if(mine&&this.mine){const q=this.mine;this.mine=null;q.life=0;return}
  const smoke=type==='smoke';
  if(smoke?!this.smokes:mine?!this.charges:!this.grenades&&!air){this.msg('装备不足，寻找军需箱补给');return}
  // Preserve immediate first-person controls. An on-screen body must
  // release the live prop from its hand at the baked V4 event instead.
  if(!air&&!release&&(this.followMode||this.toss)){
   if(!this.toss&&!this.reload&&!this.mobility.climbing){
    this.toss={type,kind:smoke?'smoke':mine?'charge':'frag',at:this.sliceStart??this.time,released:false};
    this.inspect=this.ads=this.volley=this.buffer=0;
   }
   return;
  }
  if(smoke)this.smokes--;else if(mine)this.charges--;else if(!air)this.grenades--;
  const root=createProp(smoke?'grenade':type),pos=root.position;pos.copy(origin);
  const velocity=air?vec(0,-5,0):dir.multiplyScalar(mine?10.4:18.5).addScaledVector(up,mine?1.2:2.6);
  this.scene.add(root);this.audio.play('switch');
  const item={root,pos,velocity,mine,smoke,life:smoke?1.39:mine?Infinity:air?1.28:2.15,stuck:false};
  if(mine){this.mine=item;this.msg('遥控炸药已投放  ·  5 引爆')}
  this.projectiles.push(item);this.swap=1;
 }
 explosives(dt){
  for(let i=this.projectiles.length-1;i>=0;i--){
   const q=this.projectiles[i];q.life-=dt;
   if(!q.stuck){
    let v=q.velocity;v.y-=14.6*dt;
    const dir=v.clone().normalize(),length=v.length()*dt+.07;
    let h=this.field.ray(q.pos,dir,length);
    for(const car of this.fleet.cars){
     const touch=this.fleet.ray(car,q.pos,dir,h?.dist??length);
     if(touch)h=touch;
    }
    if(h){
     q.pos.copy(h.point).addScaledVector(h.normal,.075);
     if(q.mine){q.stuck=true;q.root.quaternion.setFromUnitVectors(front,h.normal)}
     else{
      v.reflect(h.normal).multiplyScalar(.47);
      if(v.length()<1.45)q.stuck=true;else this.audio.play('metal',0,q.pos,this.camera.position,this.yaw)
     }
    }else {q.pos.addScaledVector(v,dt);q.root.rotation.x+=dt*6;q.root.rotation.y+=dt*4}
   }
   if(q.life<=0){
    if(q.smoke)this.smoke.deploy(q.pos);else if(q.enemy)this.explode(q.pos,5.4,143,q.author||true);else this.explode(q.pos,q.mine?(this.has(6)?10:8.75):6.65,q.mine?460:254);this.scene.remove(q.root);this.projectiles.splice(i,1);
   }
  }
 }
 toggleDrone(){
  if(this.drone){
   if(this.body)this.body.root.visible=false;
   this.scene.remove(this.drone.root);this.yaw=this.drone.yaw;this.pitch=this.drone.pitch;
   this.drone=null;this.droneCD=this.mode===3?3:this.has(7)?16:26;this.audio.play('switch');return;
  }
  if(this.car||!this.grounded||this.droneCD){this.msg('需要站在地面且侦察机就绪');return}
  const root=this.airframe;this.scene.add(root);
  const duration=this.has(7)?32:20;
  this.clearKick();root.position.copy(this.eyePos);this.drone={root,pos:root.position,yaw:this.yaw,pitch:this.pitch,life:duration,duration,bomb:this.has(7)?2:1};
  this.body.setWeapon(this.index,this.profile.skin[this.index],this.gun.attachments);
  this.melee.cancel();this.body.setMelee(this.melee.active?this.melee.id:-1);
  this.bodyShadow.position.y=.012;this.bodyShadow.material.opacity=.8;
  this.body.root.visible=true;this.body.root.position.copy(this.pos);this.body.root.rotation.y=this.yaw;
  this.velocity.set(0,0,0);this.lean=0;
  const retreat=facing(this.yaw).negate(),back=this.field.ray(root.position,retreat,3.8);
  root.position.addScaledVector(retreat,back?Math.max(0,back.dist-.36):3.65);
  this.pitch=-.79;this.audio.play('scan');this.msg('侦察机已接入  ·  自动标记视野内目标');
 }
 driveDrone(dt,inp){
  const d=this.drone,p=d.pos;
  this.body.update(dt,{time:this.time,physical:true,travel:0,prone:this.prone,crouch:this.crouch,
   aimPitch:d.pitch,climb:this.climb,hit:this.hurtTime*1.7,melee:this.melee.id,ammo:this.ammo.ammo,
   reloadProgress:this.reload?1-this.reload/this.gun.reload:0,healProgress:this.heal?1-this.heal/this.healTime:0});
  this.body.root.visible=p.distanceTo(this.pos)>1.96||Math.hypot(p.x-this.pos.x,p.z-this.pos.z)>.65;
  const v=facing(this.yaw).multiplyScalar(inp.axis('KeyW','KeyS')).addScaledVector(facing(this.yaw-Math.PI/2),inp.axis('KeyD','KeyA'));
  v.y=inp.axis('Space','KeyC');
  v.clampLength(0,1).multiplyScalar(dt*11.5);
  this.field.move(p,v.x,v.z,.26,.27,.08);
  const min=this.field.floor(p.x,p.z,p.y,.26)+.42,max=Math.min(36,this.field.ceiling(p.x,p.z,p.y+.18,.26)-.3);
  p.y=clamp(p.y+v.y+(d.life>d.duration-.6?dt*8:0),min,max);
  d.root.rotation.y=this.yaw;d.root.userData.update?.(this.time);
  this.camera.position.copy(p);this.camera.position.y-=.17;
  d.root.visible=false;
  if(!this.scanCD){
   this.scanCD=.98;this.audio.play('scan');
   for(const e of this.director.units)if(e.hp>0){
    const delta=local(e.pos,1.65).sub(p),dist=delta.length();
    if(dist<49&&!this.smoke.obscures(p,e)&&!this.smoke.blocks(p,e.pos)&&!this.field.ray(p,delta.normalize(),dist-.25))e.spot=this.has(2)?15:10;
   }
  }
  if(inp.trigger&&d.bomb){this.throw('grenade',true);d.bomb--}
  if((d.life-=dt)<=0)this.toggleDrone();
 }
 view(dt,inp){
  const g=this,cam=g.camera,t=g.time,car=g.car;
  const s=g.shake*g.profile.shake/100;
  let pitch=this.pitch+this.rise,yaw=this.yaw+this.drift;
  const cycled=!(g.gun.bolt&&this.fireCD>(60/g.gun.rpm)*.135);
  const ads=inp.aim&&!g.presentClimb&&!g.melee.active&&!g.mobility.climbing&&!g.toss&&!g.reload&&!g.heal&&!g.slide&&!car&&!g.drone&&cycled;
  if(ads)g.inspect=0;
  g.ads=ease(g.ads,ads?1:0,(g.gun.bolt?11.8:16.7)*g.gun.adsSpeed,dt);
  const scoped=g.gun.magnified&&g.ads>.73;
  if(!g.remote){
   if(g.breath>.42)g.recoverBreath=false;
   g.steady=scoped&&inp.key('ShiftLeft')&&!g.recoverBreath&&g.state.speed<.35;
   g.breath=clamp(g.breath+dt*(g.steady?-.21*(g.skill?.breathCost??1):.16));
   if(!g.breath)g.recoverBreath=true;
  }
  if(g.remote){pitch+=g.netSwayPitch||0;yaw+=g.netSwayYaw||0}
  else if(scoped){
   const sway=g.ads*(g.steady?.00012:.00128)*(.79+(g.state.speed||0)*2.28)*(g.skill?.scopeSway??1);
   pitch+=Math.sin(t*2.32)*sway;
   yaw+=Math.cos(t*1.69)*sway;
  }
  if(car){
   let id=g.fleet.cars.indexOf(car);
   const anchor=local(car.pos,car.height*(id===2?1.06:1.02));
   const offset=facing(yaw,pitch).multiplyScalar(-[7.48,4.32,11.85][id]);offset.y+=[1.3,.81,1.53][id];
   const d=offset.length(),dir=offset.normalize(),h=g.field.ray(anchor,dir,d+.24);
   cam.position.copy(anchor).addScaledVector(dir,h?Math.max(0,h.dist-.28):d);
   cam.position.y=Math.max(.62,cam.position.y);
  }else if(!g.drone)cam.position.copy(this.eyePos);
  const tilt=car||g.drone?0:this.slide?-.108:this.state.strafe*-.018*(1-g.ads)-g.lean*.139;
  cam.rotation.set(pitch+rand(-s,s),yaw+rand(-s,s),tilt+rand(-s,s),'YXZ');
  const normal=car?69:g.drone?77:g.profile.fov+g.sprint*5;
  this.scopeFov=ease(this.scopeFov,this.lowZoom?Math.min(42,g.gun.zoom*1.9):g.gun.zoom,19,dt);
  cam.fov=normal+(this.scopeFov-normal)*g.ads;cam.updateProjectionMatrix();
  cam.updateMatrixWorld();cam.getWorldDirection(this.aim);
  if(!this.cursorTime){this.cursorTime=.065;this.cursor=this.trace(cam.position,this.aim,130)}
  // Ease the near ledge into the first-person view without steering input,
  // changing the ballistic ray, or applying the glance on external cameras.
  if(!car&&!g.drone&&!g.remote){
   this.state.yaw=yaw;
   const shownPitch=traversalLook(this.state,pitch);
   if(!g.followMode&&shownPitch!==pitch){
    cam.rotation.x+=shownPitch-pitch;pitch=shownPitch;cam.updateMatrixWorld();
   }
  }
  g.legs.root.visible=!car&&!g.drone;
  if(!car&&!g.drone){
   if(!this.remote)this.nearWall=ease(this.nearWall,clamp((.91-(this.cursor?.dist??100))/.57),15,dt);
   const st=Object.assign(this.state,{nearWall:this.nearWall,viewFov:cam.fov,pos:g.pos,yaw,pitch,time:t,ads:g.ads,sprint:g.sprint,crouch:g.crouch,air:g.grounded?0:1,slide:g.slide>0?1:0,
    recoil:g.recoil,ammo:g.ammo.ammo,stock:g.ammo.stock,reload:g.reload?1-g.reload/g.gun.reload:0,swap:g.heal?1:g.swap,swayX:g.swayX,swayY:g.swayY,inspect:g.inspect?1-g.inspect/2.6:0});
   this.poseElapsed+=dt;
   // Melee contact still advances every simulation slice. The full glove
   // and leg rig only need the last pose that will actually be drawn.
   if(!g.deferPose){
    g.legs.update(this.poseElapsed,st);
    const block=g.mobility.climbing||g.presentClimb||g.melee.active;
    g.arms.root.visible=!block;
    if(!block||!this.handHidden)g.arms.update(this.poseElapsed,st);
    if(block)g.arms.root.visible=false;
    this.handHidden=block;this.poseElapsed=0;
   }
   if(g.melee.active&&!g.toss&&!g.heal&&!g.mobility.climbing&&!g.mapOpen&&(inp.fire||inp.aim||inp.trigger)&&g.melee.attack(inp.aim)){
    g.protection=0;g.inspect=0;g.audio.play('swing',inp.aim?1:0);g.director.noise(g.pos,5);
   }
   const impact=g.melee.update(dt,st);
   if(impact&&!g.mobility.climbing&&!g.heal)contactStrike(g,impact);
  }
 }
 step(dt,inp){
  if(this.end)return;
  this.simulate(dt,inp);presentFrame(this,dt)
 }
 simulate(dt,inp){
  if(this.end)return;
  this.follow.restore();
  this.sliceStart=this.time;
  this.time+=dt;this.scoreboard=inp.key('Tab');
  this.smoke.update(dt);
  this.skill.update(dt,!this.mapOpen&&inp.tap('KeyX'));
  this.protection=Math.max(0,this.protection-dt);
  if(this.respawn>0){
   this.ballistics.update(dt);this.respawn=Math.max(0,this.respawn-dt);
   this.director.update(dt);
   if(!this.respawn&&!this.end)this.resetForSpawn();return
  }
  for(const key of ['intro','cursorTime','reload','swap','heal','heavyCD','inspect','scanCD','droneCD','slide','slideCd','hitTime','hurtTime','msgTime']){
   const old=this[key];if(!old)continue;
   this[key]=Math.max(0,old-dt*(key==='swap'?3.8:1)*(this.skill?.timerRate?.(key)??1));
   if(!this[key]&&key==='reload'){
    const diff=Math.min(this.ammo.stock,this.gun.mag-this.ammo.ammo);
    this.ammo.stock-=diff;this.ammo.ammo+=diff;
    if(diff>0)this.skill?.reloaded?.();
   }
   if(!this[key]&&key==='heal'){this.hp=this.maxHp;this.audio.play('ping');this.msg('治疗完成')}
  }
  this.fireCD=Math.max(-dt,this.fireCD-dt);
  this.recoil*=Math.exp(-dt*13);this.bloom=Math.max(0,this.bloom-dt*2.6);
  this.kick.step(dt);this.shake*=Math.exp(-dt*15);
  this.buffer=Math.max(0,this.buffer-dt);
  if(this.feed.length)this.feed=this.feed.filter(a=>(a.ttl-=dt)>0);
  if(inp.tap('KeyM'))this.mapOpen=!this.mapOpen;
  const scale=this.profile.sensitivity*.0021*(1-this.ads*(this.gun.magnified?1-clamp(this.scopeFov/67,.115,.63):.35));
  if(!this.mapOpen){
   const look=this.kick.look(-inp.dx*scale,-inp.dy*scale);
   this.yaw+=look.yaw;
   this.pitch=clamp(this.pitch+look.pitch,this.car?-1.12:-1.535,this.car?.82:1.46);
  }
  this.drift=this.kick.drift;this.rise=this.kick.rise;
  this.swayX=ease(this.swayX,clamp(inp.dx*.016,-1,1),10,dt);this.swayY=ease(this.swayY,clamp(inp.dy*.016,-1,1),10,dt);
  if(inp.tap('KeyT')&&!this.car&&!this.mapOpen&&!this.mobility.climbing)this.toggleDrone();
  if(!this.car&&!this.drone){
   this.move(inp,dt);this.peek(dt,inp);
   for(let i=0;i<Math.min(2,this.loadout.length);i++)if(inp.tap('Digit'+(i+1)))this.select(i);
   if(inp.wheel)this.select((this.slot+Math.sign(inp.wheel)+this.loadout.length)%this.loadout.length);
   if(!this.mapOpen&&!this.mobility.climbing){
    if(inp.tap('KeyV'))this.equipMelee(this.profile.melee);
    if(inp.tap('Digit3'))this.equipMelee(0);
   }
   if(inp.tap('KeyR'))this.startReload();
   if(inp.tap('KeyY')&&!this.melee.active&&this.gun.magnified){this.lowZoom=!this.lowZoom;this.audio.play('click');this.msg(this.lowZoom?'瞄具  ·  低倍率':'瞄具  ·  高倍率',.86)}
   if(inp.tap('KeyH')&&!this.reload&&!this.melee.busy&&!this.mobility.climbing)this.inspect=this.inspect?0:2.6;
   if(inp.tap('KeyB')&&!this.melee.active&&this.gun.auto){this.ammo.auto=!this.ammo.auto;this.msg(this.ammo.auto?'切换至全自动':'切换至单发',1);this.audio.play('click')}
   if(inp.tap('KeyB')&&!this.melee.active&&this.gun.burst){this.volley=0;this.ammo.burst=!this.ammo.burst;this.msg(this.ammo.burst?'切换至三连发':'切换至单发',1);this.audio.play('click')}
   if(inp.tap('KeyG')&&!this.toss&&!this.heal&&!this.mobility.climbing&&this.meds&&this.hp<this.maxHp){
    this.melee.cancel();this.heal=this.healTime;this.meds--;this.reload=0;this.audio.play('switch')
   }
  }
  if(!this.mobility.climbing)this.interaction();else this.action=null;
  if(inp.tap('KeyF')&&!this.mapOpen)this.interact();
  this.fleet.update(dt,this.car,{
   forward:inp.axis('KeyW','KeyS'),strafe:inp.axis('KeyD','KeyA'),ascend:inp.axis('Space','KeyC'),
   driveMode:this.profile.driveMode,yaw:this.yaw,pitch:this.pitch,brake:inp.key('ShiftLeft'),fire:inp.fire
  },(...a)=>this.fx.burst(...a));
  if(this.car){
   this.pos.copy(this.car.pos);
   if(inp.tap('KeyB')){this.profile.driveMode=(this.profile.driveMode+1)%3;save(this.profile);this.msg('驾驶响应  ·  '+['慢速','标准','运动'][this.profile.driveMode])}
  }
  for(let a of this.fleet.cars)if(a.hp<=0&&!a.exploded){
   a.exploded=true;const occupant=a===this.car;
   if(occupant)this.leave(true);
   this.explode(local(a.pos,1),6.9,185);
  }
  if(this.drone)this.driveDrone(dt,inp);
  this.view(dt,inp);
  if(!this.mapOpen&&!this.drone&&!this.mobility.climbing){
   if(!this.melee.active&&inp.trigger&&!this.reload&&!this.heal&&this.fireCD<=.091)this.buffer=.105;
   if(!this.car&&this.ammo.burst&&this.buffer>0&&this.fireCD<=0&&!this.volley)this.volley=this.gun.burst;
   const shooting=this.car?inp.fire||this.buffer>0:this.ammo.burst?this.volley>0:this.buffer>0||inp.fire&&this.ammo.auto;
   if(shooting&&!this.melee.active)this.fire();
   if(inp.tap('Digit6'))this.throw('smoke');
   if(inp.tap('Digit4'))this.throw('grenade');
   if(inp.tap('Digit5'))this.throw('c4');
  }
  this.duty?.update(dt);
  this.ballistics.update(dt);this.explosives(dt);this.director.update(dt);
  this.op?.tick(dt);
  this.echo.update(dt,inp.tap('KeyN'));
  this.follow.advance(dt);
  if(this.mode===0&&this.stats.intel>=2){
   const inZone=this.exit.pos.distanceTo(this.pos)<5.25&&!this.drone;
   this.extract=inZone?this.extract+dt:0;if(this.extract>=3)this.finish(true,'成功带回数据');
  }
  if(this.duration&&!this.squad&&this.time>=this.duration)this.finish(this.mode===3,this.mode===3?'训练结束':'行动超时');
  if(!this.rules.supplies)this.ammo.stock=this.reserve(this.gun);
  if(this.mode===3){
   if(this.rules.regen&&this.time-this.lastHurt>2)this.hp=this.maxHp;
   this.smokes=2;this.ammo.stock=this.reserve(this.gun);this.grenades=this.maxGrenades;this.charges=this.maxCharges;this.meds=this.maxMeds+1;
  }else{
   if(this.rules.regen&&this.time-this.lastHurt>7&&this.hp<this.maxHp*.65)this.hp=Math.min(this.maxHp*.65,this.hp+dt*7);
  }
 }
 dispose(){
  this.audio.motor(-1,0,false);
  this.bodyShadow.geometry.dispose();this.bodyShadow.material.dispose();
  if(this.circle){this.circle.material.dispose();this.circle.geometry.dispose()}
  this.ballistics.clear();this.skill.dispose();this.melee.dispose();this.smoke.dispose();this.body?.dispose();this.echo.dispose();this.director.dispose();this.arms.dispose();this.legs.dispose();this.fleet.dispose();this.fx.dispose();
  for(const sh of this.groundShades){sh.geometry.dispose();sh.material.dispose()}
  this.sun.shadow.dispose();this.field.dispose();this.scene.clear();this.handScene.clear();this.screen.clear();
 }
}
