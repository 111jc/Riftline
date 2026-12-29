import {encodeKeys} from '../src/input-bits.js';
import {HZ,STEP,DELAY,MAX_RATE,MAX_ACCEL,observe,sightYaw,sightPitch,direction,bearing,wrap,round,clamp,deg,rad,random} from './rules.mjs';
const keys={forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',sprint:'ShiftLeft',crouch:'KeyC',leanL:'KeyQ',leanR:'KeyE',jump:'Space',prone:'KeyZ',reload:'KeyR',primary:'Digit1',secondary:'Digit2'};
const byCode=Object.fromEntries(Object.entries(keys).map(([k,v])=>[v,k]));
const valid=new Set([...Object.keys(keys),'fire','ads','yaw','pitch','item']);
function validate(o){
 for(const k of Object.keys(o)){
  if(!valid.has(k))throw Error('非法指令 '+k.slice(0,24));
  if(k==='yaw'||k==='pitch'){if(!Number.isFinite(o[k]))throw Error('非法视角')}
  else if(k==='item'){if(!['','skill','frag','smoke'].includes(o[k]))throw Error('非法装备')}
  else if(typeof o[k]!=='boolean'&&o[k]!==0&&o[k]!==1)throw Error('按键必须为布尔值');
 }
 return o;
}
// This controller moves only toward a player-specified orientation. It never
// takes a target, a hitbox or a privileged recoil reading as a parameter.
export class Mouse {
 constructor(yaw=0,pitch=0){
  this.yaw=this.toYaw=yaw;this.pitch=this.toPitch=pitch;this.x=this.y=this.peak=this.acc=0;
 }
 move(o){
  if(o.yaw!==undefined)this.toYaw=wrap(clamp(o.yaw,-3600,3600)*rad);
  if(o.pitch!==undefined)this.toPitch=clamp(o.pitch*rad,-1.52,1.45);
  const dx=wrap(this.toYaw-this.yaw),dy=this.toPitch-this.pitch;
  const dist=Math.hypot(dx,dy),cap=MAX_RATE*rad,acc=MAX_ACCEL*rad/HZ;
  const k=dist?Math.min(cap,dist*27,Math.sqrt(1.42*MAX_ACCEL*rad*dist))/dist:0;
  const ax=dx*k-this.x,ay=dy*k-this.y,scale=Math.min(1,acc/(Math.hypot(ax,ay)||1));
  this.x+=ax*scale;this.y+=ay*scale;
  this.yaw=wrap(this.yaw+this.x/HZ);this.pitch=clamp(this.pitch+this.y/HZ,-1.535,1.46);
  this.peak=Math.max(this.peak,Math.hypot(this.x,this.y)*deg);
  this.acc=Math.max(this.acc,Math.hypot(ax,ay)*scale*HZ*deg);
 }
}
export class Seat{
 constructor(player,driver,seed){
  this.p=player;this.driver=driver;this.mouse=new Mouse(player.yaw,player.pitch);
  this.history=[];this.keys=0;this.action={};this.lastSound=-99;this.rng=random(seed);
  this.log=[];this.firstSight=null;
 }
 sample(world,target,point){
  const p=this.p,t=world.arena.tick,e=p.equip;
  const visible=observe(world,p,target);
  if(this.firstSight===null&&visible.length)this.firstSight=t;
  const look=sightYaw(p);
  const ray=off=>Math.floor(Math.min(8,world.field.ray(p.eyePos,direction(look+off*rad,sightPitch(p)),8)?.dist??8)*2)/2;
  const center=point.clone().sub(p.pos);
  const audio=[];
  // Report the origin of an audible cue, never a live target track.
  if(target?.hp>0){
   const fired=target.lastShot>t-STEP&&target.lastShot>=0;
   const running=target.grounded&&target.speed>.62&&t-this.lastSound>=18;
   if(fired||running){
    const origin=target.pos.clone().sub(p.pos),d=origin.length();
    if(d<(fired?62:target.sprinting?19:11)){
     this.lastSound=t;
     audio.push({kind:fired?'shot':'step',sector:Math.round(wrap(bearing(origin)-look)*deg/30)*30,band:d<7?'close':d<17?'mid':'far'});
    }
   }
  }
  const hurt=p.hitTakenTick>t-STEP&&p.hitTakenTick>=0;
  const hit=p.lastImpact?.tick>t-STEP?p.lastImpact.kind:null;
  return {time:round(t/HZ),yaw:round(p.yaw*deg,20),pitch:round(p.pitch*deg,20),
   viewYaw:round(wrap(look)*deg,20),viewPitch:round(sightPitch(p)*deg,20),visible,audio,
   hp:Math.ceil(p.hp),armor:Math.ceil(p.armor),hurt,hurtAngle:hurt&&p.hitTakenDir!=null?round(-p.hitTakenDir*deg,4):null,hit,
   gun:p.weapon,ammo:p.ammo,stock:p.stock,shots:p.shots,reload:round(p.reload),ads:round(p.ads,10),
   crouch:p.crouch>.55,slide:p.slide>0,slideReady:p.slideCd<=0,
   skill:p.actor,ready:e.ready,active:e.until>t,frag:e.frag,smoke:e.smoke,
   zoneYaw:round(bearing(center)*deg,4),zoneRange:round(Math.hypot(center.x,center.z),4),
   // Wall samples are strictly inside the current scope, never side/back radar.
   wall:[ray(0),ray(Math.min(32,p.gun.zoom*.53)),ray(-Math.min(32,p.gun.zoom*.53))]};
 }
 tick(world,target,point){
  const p=this.p,t=world.arena.tick,m=this.mouse;
  let once=false;
  if(t%STEP===0){
   this.history.push(this.sample(world,target,point));
   if(t>=DELAY){
    const seen=this.history.shift();
    this.action=validate(this.driver.next(seen));once=true;
    this.log.push([t,seen,this.action]);
   }
  }
  const o=this.action;m.move(o);
  const input={key:code=>!!o[byCode[code]]};
  const mask=encodeKeys(input,'key');
  if(once&&o.item)world.request(p,o.item);
  if(!world.arena.input(p.id,{keys:mask,tap:mask&~this.keys,fire:!!o.fire,ads:!!o.ads,yaw:m.yaw,pitch:m.pitch}))
    throw Error('指令被服务器拒绝');
  this.keys=mask;
 }
}
