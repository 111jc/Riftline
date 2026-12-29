import {Vector3} from 'three';
import {bodyCenter} from '../src/net/arena.js';
import {smokeOpacity,shapeCloud} from '../src/smoke-logic.js';
import {operatorSkills} from '../src/operator-skill-data.js';
export const HZ=60, STEP=3, DELAY=12, FOV=68, MAX_RATE=420, MAX_ACCEL=3200;
export const deg=180/Math.PI,rad=1/deg;
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const round=(n,d=1000)=>Math.round(n*d)/d;
export const pack=v=>v.toArray().map(n=>round(n));
export const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
export function random(seed){
 let z=seed>>>0;
 return ()=>{z=(z+0x6d2b79f5)>>>0;let t=Math.imul(z^z>>>15,z|1);
  t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296};
}
export function direction(yaw,pitch=0){
 return new Vector3(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
}
export const bearing=v=>Math.atan2(-v.x,-v.z);
export const sightYaw=p=>p.yaw+p.kick.drift+p.swayYaw;
export const sightPitch=p=>p.pitch+p.kick.rise+p.swayPitch;
export const line=(field,a,b)=>{const v=b.clone().sub(a),d=v.length();return d<.003||!field.ray(a,v.normalize(),d-.002)};
export function clear(field,clouds,a,b){
 return line(field,a,b)&&smokeOpacity(clouds,a,b)<=.68;
}
// Only actually exposed samples in the current 16:9 view. No full body centre
// reconstructed from a visible head. No IDs, world vectors, enemy HP or motion.
export function observe(world,p,target){
 const y=sightYaw(p),pitch=sightPitch(p),front=direction(y,pitch),right=new Vector3(Math.cos(y),0,-Math.sin(y));
 const up=right.clone().cross(front),height=Math.tan((FOV+p.sprint*5+(p.gun.zoom-FOV-p.sprint*5)*p.ads)*rad/2);
 const roll=p.slide?-.108:p.state.strafe*-.018*(1-p.ads)-p.lean*.139;
 const c=Math.cos(roll),s=Math.sin(roll);
 const samples=[];
 if(p.hp>0&&target?.hp>0){
  for(const j of [1,2,0]){
   const pos=bodyCenter(target,j,new Vector3()),v=pos.clone().sub(p.eyePos);
   const depth=v.dot(front),dx=v.dot(right),dy=v.dot(up);
   if(depth<=0||depth>100||Math.abs(dx*c+dy*s)>depth*height*16/9||Math.abs(dy*c-dx*s)>depth*height)continue;
   if(!clear(world.field,world.clouds,p.eyePos,pos))continue;
   // Quantise angle to about two display pixels, distance to a coarse band.
   const a=wrap(bearing(v)-y)*deg,b=(Math.atan2(v.y,Math.hypot(v.x,v.z))-pitch)*deg;
   samples.push({part:['low','chest','head'][j],x:round(a,8),y:round(b,8),range:Math.max(2,round(v.length(),.5))});
  }
 }
 return samples;
}
// Uniform launch, flight, blast and utility processing for both sides. Only
// referee and replay recorder see this object. No bot module receives it.
export class Events {
 constructor(field){
  this.field=field;this.events=[];this.t=0;this.clouds=[];this.items=[];this.seq=0;this.pending=[];
 }
 reset(p){
  p.equip={frag:1,smoke:1,ready:true,until:0,shield:0,lock:0,slow:0,skill:-1};
  p.dealt=0;p.heldTime=0;p.utility=0;p.skillsUsed=0;
 }
 event(type,data){
  const e={t:this.t,type,...data};this.events.push(e);return e;
 }
 launch(b){
  b.path=this.event('shot',{id:++this.seq,by:b.author.id,gun:b.author.weapon,a:pack(b.origin),v:pack(b.velocity),flight:[]});
 }
 flight(b){b.path.flight.push(pack(b.position))}
 impact(b,pos,victim){
  if(b.path)Object.assign(b.path,{b:pack(pos),end:this.t,contact:victim?.id??null});
 }
 damage(b,p,amount,head,kill,armor){
  if(p!==b.author)b.author.dealt+=amount;
  this.event('hit',{by:b.author.id,to:p.id,id:b.path?.id??0,amount:round(amount),armor:round(armor),head:!!head,kill,
   source:b.source??'bullet',at:pack(p.eyePos)});
 }
 guard(b,p,damage){
  const e=p.equip;
  if(e?.skill===2&&e.until>this.t&&e.shield>0){
   const dir=b.origin.clone().sub(p.eyePos);dir.y=0;
   if(dir.normalize().dot(direction(p.yaw))>=Math.cos(70*rad)){
    const n=Math.min(e.shield,damage*.7);e.shield-=n;return damage-n;
   }
  }
  return damage;
 }
 speed(p){
  if(!p.equip)return 1;
  if(p.equip.slow>this.t)return .58;
  return p.equip.skill===0&&p.equip.until>this.t?1+.28*(1-p.ads*.5):1;
 }
 smoke(origin){
  if(this.clouds.length===4)this.clouds.shift();
  this.clouds.push({origin:origin.clone(),center:origin.clone(),age:0,born:this.t,fade:0,r:0});
  this.event('cloud',{pos:pack(origin)});
 }
 request(p,item){this.pending.push([p,item])}
 commit(){
  for(const [p,item] of this.pending)this.use(p,item);
  this.pending.length=0;
 }
 use(p,item){
  const e=p.equip;
  if(p.hp<=0||e.lock>this.t||p.reload||p.mobility.climbing||p.switchAt>this.t)return;
  const dir=direction(sightYaw(p),sightPitch(p));
  if(item==='skill'&&e.ready){
   const skill=p.actor;
   e.ready=false;e.skill=skill;e.until=this.t+Math.round(operatorSkills[skill].duration*HZ);
   e.lock=this.t+12;p.skillsUsed++;
   const at=p.pos.clone();at.y+=.22;e.base=at;
   this.event('skill',{by:p.id,skill,pos:pack(at),until:e.until});
   if(skill===0)p.slideCd=0;
   if(skill===1)e.base=at;
   if(skill===2)e.shield=75;
   if(skill===3){
    for(const q of this.arena.players.values())if(q!==p&&q.hp>0&&p.eyePos.distanceTo(q.eyePos)<15&&
     dir.dot(q.eyePos.clone().sub(p.eyePos).normalize())>.55&&observe(this,p,q).length){
      q.equip.slow=e.until;q.nextFire=Math.max(q.nextFire,this.t+18);
      this.event('shock',{by:p.id,to:q.id,until:e.until});
    }
   }
   if(skill===4){
    const d=direction(p.yaw),dist=Math.max(0,(this.field.ray(p.eyePos,d,18)?.dist??18)-.35);
    const m=p.eyePos.clone().addScaledVector(d,dist);
    for(const offset of [-1,0,1]){
     const side=new Vector3(Math.cos(p.yaw)*offset,0,-Math.sin(p.yaw)*offset);
     const pt=offset?m.clone().addScaledVector(side,Math.max(0,(this.field.ray(m,side,3.9)?.dist??3.9)-.09)):m.clone();
     pt.y=this.field.floor(pt.x,pt.z,pt.y,.08)+.06;this.smoke(pt);
    }
   }
   if(skill===5){
    const up=new Vector3(0,1,0);
    e.base=p.eyePos.clone().addScaledVector(up,Math.max(0,(this.field.ray(p.eyePos,up,1.2)?.dist??1.2)-.2));
    e.next=this.t+30;e.count=0;this.event('drone',{by:p.id,pos:pack(e.base),until:e.until});
   }
  }else if((item==='frag'||item==='smoke')&&e[item]){
   e[item]--;e.lock=this.t+35;p.utility++;p.nextFire=Math.max(p.nextFire,this.t+24);
   p.buffer=p.volley=0;p.protection=0;
   const pos=p.eyePos.clone(),v=dir.multiplyScalar(18.5);v.y+=2.6;
   const ev=this.event('throw',{by:p.id,kind:item,path:[],id:++this.seq});
   this.items.push({p,pos,v,ev,fuse:this.t+Math.ceil((item==='smoke'?1.39:2.15)*HZ),still:false});
  }
 }
 beforeShots(active){
  for(const p of active){
   const e=p.equip;
   if(e.skill===1&&e.until>this.t&&p.eyePos.distanceTo(e.base)<6&&line(this.field,p.eyePos,e.base))
    p.hp=Math.min(p.maxHp,p.hp+7/HZ);
  }
 }
 afterShots(active){
  for(const c of this.clouds){c.age=(this.t-c.born)/HZ;shapeCloud(c)}
  this.clouds=this.clouds.filter(c=>c.age<13);
  for(const q of this.items){
   const {ev,pos,v,p}=q;
   if(!q.still){
    v.y-=14.6/HZ;
    const h=this.field.ray(pos,v.clone().normalize(),v.length()/HZ+.07);
    if(h){pos.copy(h.point).addScaledVector(h.normal,.075);v.reflect(h.normal).multiplyScalar(.47);if(v.length()<1.45)q.still=true}
    else pos.addScaledVector(v,1/HZ);
   }
   if((this.t-ev.t)%3===0)ev.path.push(pack(pos));
   if(this.t<q.fuse)continue;
   ev.end=this.t;
   if(ev.kind==='smoke')this.smoke(pos);
   else{
    this.event('blast',{by:p.id,pos:pack(pos),id:ev.id});
    this.arena.blast({author:p,source:'frag',weapon:{blastRadius:6.65,damage:254},origin:pos,position:pos,path:ev},pos);
   }
  }
  this.items=this.items.filter(q=>q.fuse>this.t);
  for(const p of active){
   const e=p.equip;
   if(e.skill!==5||e.until<=this.t||this.t<e.next||e.count>=16)continue;
   for(const q of active)if(q!==p&&q.hp>0&&e.base.distanceTo(q.eyePos)<=22&&clear(this.field,this.clouds,e.base,q.eyePos)){
    e.next=this.t+36;e.count++;
    const shot=this.event('beam',{by:p.id,id:++this.seq,a:pack(e.base),b:pack(q.eyePos),end:this.t});
    this.arena.damage({author:p,weapon:{},origin:e.base,position:e.base,path:shot,source:'drone'},q,false,0,11);
   }
  }
 }
}
