import * as T from 'three';
import {operatorSkills} from './operator-skill-data.js';
import {equipmentSignal} from './operator-skill-signals.js';
import {detailedDevice} from './fleet-aerial.js';
import {fidelity} from './fleet-quality.js';
export {operatorSkills};

const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const limited=(x,max,def=0)=>Number.isFinite(x)?clamp(x,0,max):def;
const up=vec(0,1,0),down=vec(0,-1,0),ray=vec(),probe=vec(),dest=vec(),source=vec(),side=vec();
const TAU=Math.PI*2;
const cone=degrees=>Math.cos(degrees*Math.PI/360);
const front=(g,v)=>v.set(-Math.sin(g.yaw),0,-Math.cos(g.yaw));
const sector=a=>['前','右前','右','右后','后','左后','左','左前'][Math.round(a*8/TAU+8)%8];
function sight(g,p,d,range){
  return g.cover?g.cover(p,d,range):g.field.ray(p,d,range);
}
function clear(g,a,b,smoke=true){
  ray.subVectors(b,a);
  const r=ray.length();
  if(r<.11)return true;
  if(smoke&&g.smoke?.blocks?.(a,b))return false;
  return !sight(g,a,ray.multiplyScalar(1/r),r-.044);
}
function point(e,v){
  return v.copy(e.pos).addScaledVector(up,e.zombie?[1.08,.83,1.35][e.variant]||1:1.16);
}
function living(e){return !!e&&!e.team&&e.hp>0&&!(e.safety>0)&&e.model?.root?.visible!==false}
function pack(v){return v.toArray().map(n=>+n.toFixed(5))}
function valid(p){return Array.isArray(p)&&p.length===3&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<500)}
function cue(g,name,position){
  const a=g.audio;
  if(!a)return;
  if(position)a.play?.(name,0,position,g.camera?.position||g.pos,g.yaw);
  else a.play?.(name);
}
// Short non-musical equipment transients use the game's existing sound bus.
// Respect its mute flag, spatial gain and pause state.
function transient(g,id,at){
  const a=g.audio;
  if(!a?.ctx||!a.profile?.sound||!a.tone||!a.hiss)return;
  a.point?.(at,g.camera?.position||g.pos,g.yaw);
  switch(id){
    case 0:a.hiss(1750,.12,.65);a.tone(97,462,.085,.33,0,'triangle');break;
    case 1:a.tone(748,1060,.057,.089);a.hiss(1800,.044,.13);break;
    case 2:a.tone(165,504,.096,.22,0,'triangle');a.hiss(2650,.09,.35);break;
    case 3:a.hiss(3260,.17,.31,0,2);a.tone(1089,124,.05,.18,.01,'sawtooth');a.hiss(5700,.122,.16,.16);break;
    case 4:a.hiss(840,.09,.36);break;
    case 5:a.hiss(2510,.15,.12);a.tone(766,92,.092,.105,0,'triangle');break;
  }
}

export class OperatorSkills{
  constructor(game){
    this.g=game;
    this.spec=operatorSkills[game.profile?.actor]||operatorSkills[0];
    this.id=this.spec.id;
    this.origin=vec();this.aim=vec(0,0,-1);this.targets=[];this.clouds=[];
    this.known=new Set();this.lured=new Set();this.lives=new Map();this.contacts=[];
    this.cooldown=game.mode===3?this.spec.duration+3:this.spec.cooldown;
    this.maxUses=game.mode===3?0:this.spec.uses||0;
    this.visual=null;this.reset();
  }
  get depleted(){return this.maxUses>0&&!this.uses}
  get ready(){return !this.g.remote&&!this.depleted&&this.cd<=0&&this.ttl<=0}
  get charge(){return this.depleted?0:clamp(1-this.cd/this.cooldown)}
  resupply(){
    const g=this.g,opened=g.stats?.loot;
    if(!this.maxUses||g.remote||g.end||g.hp<=0||g.respawn>0)return false;
    // A crate consumed at full stock cannot be banked and used later. The
    // normal checkpoint restores the loot count before loading the skill.
    if(!Number.isSafeInteger(opened)||opened<=this.lastLoot)return false;
    this.lastLoot=opened;
    if(this.uses>=this.maxUses)return false;
    this.uses++;return true;
  }
  get elapsed(){return this.spec.duration-this.ttl}
  get onFoot(){
    const g=this.g;
    return this.ttl>0&&!g.remote&&!g.car&&!g.drone&&!g.mobility?.climbing&&g.hp>0&&!g.respawn;
  }
  get move(){
    const g=this.g;
    if(!this.onFoot||g.prone>.01)return 1;
    if(this.id===0)return 1+this.spec.boost*(1-.5*clamp(g.ads||0));
    if(this.id===8)return this.spec.move;
    if(this.id===10&&g.grounded&&g.crouch>.5&&!g.slide)return 1+this.spec.boost;
    return 1;
  }
  applyMove(speed){
    const boosted=speed*this.move;
    // Only cap the extra benefit. A future item with a higher native speed
    // must never slow down just because this ability was activated.
    if(this.id!==0||boosted<=speed)return boosted;
    const capped=Math.min(boosted,Math.max(speed,this.spec.maxSpeed));
    this.actualMove=capped/speed;
    return capped;
  }
  get steadyAim(){
    return this.onFoot&&this.g.ads>.73&&(this.g.state?.speed||0)<.18&&this.g.grounded;
  }
  get scopeSway(){return this.id===9&&this.steadyAim?this.spec.sway:1}
  get breathCost(){return this.id===10&&this.onFoot?this.spec.breath:1}
  timerRate(key){
    if(this.id!==6||!this.onFoot)return 1;
    if(key==='swap')return this.spec.swap;
    if(key!=='reload'||!(this.shots>0))return 1;
    const seconds=this.g.gun?.reload;
    return seconds>0?Math.max(1,Math.min(this.spec.reload,seconds/this.spec.minReload)):this.spec.reload;
  }
  reloaded(){
    if(this.timerRate('reload')<=1)return;
    this.shots=0;this.g.duty?.credit('reload',1);
    this.flash=.3;
  }
  get detail(){
    if(this.ttl<=0)return '';
    switch(this.id){
      case 0:return '移速 +'+Math.round((Math.min(this.actualMove||Infinity,this.move)-1)*100)+'%';
      case 1:return '救护 '+this.patientCount+' 人';
      case 2:return '盾量 '+Math.ceil(this.pool);
      case 3:return '震慑 '+this.targets.length+' 人';
      case 4:return '烟幕 '+this.clouds.length+' 处';
      case 5:return '余弹 '+this.shots;
      case 6:return this.shots?'换弹 +'+Math.round((this.timerRate('reload')-1)*100)+'%':'快切 +'+Math.round((this.spec.swap-1)*100)+'%';
      case 7:return '识别 '+this.contacts.length+' 人';
      case 8:return '剩余 '+this.shots+' 片';
      case 9:return this.contacts.length?Math.round(this.contacts[0].distance)+' 米':this.steadyAim?'搜索目标':'静止瞄准';
      case 10:return this.move>1?'蹲行 +'+Math.round(this.spec.boost*100)+'%':'节氧 '+Math.round((1-this.spec.breath)*100)+'%';
      case 11:return this.contacts.length?'足迹 · '+sector(this.contacts[0].bearing):'侦听脚步';
      case 12:return '止血 +'+Math.round(this.pool);
      case 13:return '干扰 '+this.known.size+' 人';
      case 14:return this.contacts.length?'警戒 · '+sector(this.contacts[0].bearing):'背甲 '+Math.ceil(this.pool);
    }
  }
  reset(clearCooldown=true){
    if(clearCooldown)this.cd=0;
    this.uses=this.maxUses;this.lastLoot=this.g.stats?.loot||0;
    this.ttl=this.pulse=this.delay=this.flash=this.shots=this.pool=this.patientCount=this.pain=0;
    this.warning=0;this.azimuth=0;this.actualMove=0;this.targets.length=this.clouds.length=0;
    this.contacts.length=0;this.known.clear();this.lured.clear();this.lives.clear();
    this.visual?.hide();
  }
  reject(message){
    if(this.warning<=0){this.g.msg?.(message,1.21);this.warning=.76}
    return false;
  }
  // Test the entire path to a deployable, including changes in floor level.
  placement(air){
    const g=this.g,p=g.pos;
    const right=side.set(Math.cos(g.yaw),0,-Math.sin(g.yaw));
    const dir=front(g,this.aim);
    source.copy(p).y+=clamp(g.eye||1.62,.37,1.62);
    for(const [f,l] of air?[[1.23,.89],[1.09,-.74],[.31,.91],[.24,-.91],[.12,.16]]:
      [[1.07,.29],[.76,-.52],[.58,.38],[.16,.01]]){
      probe.copy(p).addScaledVector(dir,f).addScaledVector(right,l);
      probe.y=source.y;
      if(!clear(g,source,probe,false))continue;
      const surface=g.field.ray(probe,down,2.85);
      if(!surface||surface.normal.y<.65||Math.abs(surface.point.y-p.y)>.675)continue;
      const floor=surface.point.y,r=air?.32:.203;
      const roof=g.field.ceiling(probe.x,probe.z,floor+.046,r);
      if(roof-floor<(air?1.16:.51))continue;
      if(g.field.floor(probe.x,probe.z,floor+1.16,r)>floor+.141)continue;
      dest.copy(probe);dest.y=air?Math.min(roof-.276,floor+1.76):floor+.025;
      if(!clear(g,source,dest,false))continue;
      if(air){
        let blocked=false;
        for(let i=0;i<8;i++){
          const a=TAU*i/8;
          if(sight(g,dest,ray.set(Math.sin(a),0,Math.cos(a)),.351)){blocked=true;break}
        }
        if(blocked)continue;
      }
      this.origin.copy(dest);return true;
    }
    return false;
  }
  shock(){
    const g=this.g;
    this.targets.length=0;
    this.origin.copy(g.pos).y+=g.eye||1.62;
    front(g,this.aim);
    for(let chain=0;chain<this.spec.limit;chain++){
      const src=chain?point(this.targets[chain-1],source):this.origin;
      let best=null,score=Infinity;
      for(const e of g.director.units){
        if(!living(e)||this.targets.includes(e))continue;
        point(e,dest);
        const d=src.distanceTo(dest);
        if(d>(chain?5.65:this.spec.range)||dest.distanceToSquared(this.origin)>24*24)continue;
        const cos=chain?1:this.aim.dot(ray.subVectors(dest,src).normalize());
        if(!chain&&cos<.51&&d>2.35)continue;
        const cost=d*(1+(1-cos)*1.97);
        if(cost>=score||!clear(g,src,dest))continue;
        score=cost;best=e;
      }
      if(!best)break;
      this.targets.push(best);
    }
    return this.targets.length>0;
  }
  // Team modes recycle each NPC object on respawn. A control effect belongs
  // to the original life, even if a short-respawn room reuses its slot before
  // the effect expires or a checkpoint is made.
  sameLife(e){return living(e)&&this.lives.get(e.id)===(e.deaths||0)}
  interrupt(){
    for(const e of this.targets){
      if(!living(e))continue;
      this.lives.set(e.id,e.deaths||0);
      const hold=this.ttl;
      e.brace=Math.max(e.brace||0,hold);
      e.fire=Math.max(e.fire||0,hold+.09);e.burst=0;
      e.spot=Math.max(e.spot||0,hold);e.hit=Math.max(e.hit||0,.62);
      e.nextGrenade=Math.max(e.nextGrenade||0,(this.g.time||0)+hold);
      // Interrupt a telegraphed throw only until the V4 hand release event.
      // Once a projectile exists, its flight belongs to the world.
      if(e.throwAt!=null&&!e.thrown){e.throwAt=null;e.throwGoal=null}
      if(e.zombie){e.attack=0;e.struck=true}
    }
  }
  smokeWall(){
    const g=this.g;this.clouds.length=0;
    source.copy(g.pos).y+=g.eye||1.62;
    const dir=front(g,this.aim);
    const pitch=clamp(g.pitch||0,-1.18,.45);
    dir.multiplyScalar(Math.cos(pitch));dir.y=Math.sin(pitch);
    const wall=sight(g,source,dir,this.spec.range+.32);
    const r=wall?Math.max(.03,wall.dist-.43):this.spec.range;
    probe.copy(source).addScaledVector(dir,r);
    const floor=g.field.ray(probe,down,28);
    if(!floor||floor.normal.y<.46)return false;
    this.origin.copy(floor.point);this.origin.y+=.142;this.clouds.push(this.origin.clone());
    source.copy(this.origin).y+=.61;
    for(const sign of [-1,1]){
      side.set(Math.cos(g.yaw)*sign,0,-Math.sin(g.yaw)*sign);
      const limit=sight(g,source,side,4.34);
      const d=limit?limit.dist-.4:4.19;
      if(d<1.52)continue;
      probe.copy(source).addScaledVector(side,d);
      const pad=g.field.ray(probe,down,1.94);
      if(!pad||pad.normal.y<.42)continue;
      this.clouds.push(pad.point.clone().addScaledVector(up,.142));
    }
    return true;
  }
  // A contact is valid only in this cast. Do not set e.spot: the ordinary
  // radar intentionally persists across cover and would leak these readings.
  observe(dt){
    const g=this.g,s=this.spec,id=this.id,footprints=id===11;
    if(!this.onFoot||id===9&&!this.steadyAim){
      this.contacts.length=0;this.pulse=0;return;
    }
    source.copy(g.pos).y+=g.eye||1.62;
    const cy=Math.cos(g.yaw),sy=Math.sin(g.yaw);
    if(g.lean){source.x+=.39*g.lean*cy;source.z-=.39*g.lean*sy;source.y-=.09*Math.abs(g.lean)}
    const pitch=g.pitch||0,cos=Math.cos(pitch),sin=Math.sin(pitch);
    const bearing=p=>Math.atan2(cy*(p.x-source.x)-sy*(p.z-source.z),-sy*(p.x-source.x)-cy*(p.z-source.z));
    const alignment=(p,d)=>(cos*(-sy*(p.x-source.x)-cy*(p.z-source.z))+sin*(p.y-source.y))/d;
    const order=(a,b)=>id===9?b.focus-a.focus||a.distance-b.distance:a.distance-b.distance;
    const inView=p=>{
      const distance=p.distanceTo(source);
      if(distance>(s.range||0)||distance<Math.max(.08,s.min||0))return false;
      const a=bearing(p);
      if(id===14&&Math.cos(a)>-cone(s.arc))return false;
      if((id===7||id===9)&&alignment(p,distance)<cone(s.arc))return false;
      return clear(g,source,p);
    };
    this.pulse-=dt;
    // Drop a sighting immediately on occlusion. Never drag a stored footprint
    // along with the actor: between samples only the player's bearing changes.
    for(let j=this.contacts.length-1;j>=0;j--){
      const c=this.contacts[j];
      if(!footprints)point(c.actor,c.pos);
      if(!living(c.actor)||!inView(c.pos)||footprints&&(c.life-=dt)<=0){
        this.contacts.splice(j,1);continue;
      }
      c.bearing=bearing(c.pos);c.distance=c.pos.distanceTo(source);
      if(id===9)c.focus=alignment(c.pos,c.distance);
    }
    if(this.pulse>0)return;
    this.pulse=footprints?.8:.13;
    const candidates=[];
    for(const e of g.director.units){
      if(!living(e)||footprints&&!(e.speed>.08||e.shoot>0||e.attack>0))continue;
      if(id!==14&&this.known.size>=s.limit&&!this.known.has(e.id))continue;
      point(e,dest);
      if(!inView(dest))continue;
      const distance=dest.distanceTo(source);
      candidates.push({actor:e,pos:dest.clone(),bearing:bearing(dest),distance,focus:alignment(dest,distance),
        ground:e.pos.y+.055,heading:e.yaw||0,life:1.05});
    }
    if(!footprints)this.contacts.length=0;
    // Give the rangefinder's two readings to objects near the reticle.
    // An off-centre foreground contact must not steal a centred range.
    for(const c of candidates.sort(order)){
      if(id===14){this.contacts.push(c);break}
      const key=c.actor.id;
      if(!this.known.has(key)){
        if(this.known.size>=s.limit)continue;
        this.known.add(key);
        g.duty?.credit(id===7?'identify':id===9?'range':'track',1);
      }
      const old=this.contacts.findIndex(item=>item.actor===c.actor);
      if(old<0)this.contacts.push(c);else this.contacts[old]=c;
    }
    this.contacts.sort(order);
  }
  decoyPoint(){
    const g=this.g;
    source.copy(g.pos).y+=g.eye||1.62;
    const dir=front(g,this.aim);
    const wall=sight(g,source,dir,9.33);
    probe.copy(source).addScaledVector(dir,wall?Math.max(.01,wall.dist-.35):9);
    const ground=g.field.ray(probe,down,4.35);
    if(!ground||ground.normal.y<.6)return false;
    dest.copy(ground.point).y+=.15;
    if(!clear(g,source,dest,false))return false;
    this.origin.copy(dest);return true;
  }
  hears(e){
    return living(e)&&!(e.brace>0)&&point(e,dest).distanceToSquared(this.origin)<=this.spec.range**2&&
      clear(this.g,this.origin,dest,false);
  }
  distract(dt){
    this.pulse-=dt;
    if(this.pulse>0||this.known.size>=this.spec.limit)return;
    this.pulse=.25;
    for(const e of this.g.director.units){
      if(!e.los||this.known.has(e.id)||!this.hears(e))continue;
      // An alert enemy remains alert. Delay one shot only; don't cancel an
      // attack already in flight and don't stack another control effect.
      e.fire=Math.max(0,e.fire||0)+this.spec.delay;
      this.known.add(e.id);this.g.duty?.credit('decoy',1);
      if(this.known.size>=this.spec.limit)break;
    }
  }
  divert(e,drive){
    if(this.id!==13||this.ttl<=0||this.g.remote||e.los||e.zombie||e.team)return;
    if(this.lured.has(e.id)&&!this.sameLife(e))return;
    if(!this.lured.has(e.id)&&(this.known.has(e.id)||this.known.size>=this.spec.limit))return;
    if(!this.hears(e))return;
    probe.subVectors(this.origin,e.pos).y=0;
    if(!this.known.has(e.id)){
      if(probe.lengthSq()<.8**2)return;
      this.known.add(e.id);this.lured.add(e.id);this.lives.set(e.id,e.deaths||0);this.g.duty?.credit('decoy',1);
    }
    drive.copy(probe).clampLength(0,2.45);
  }
  restoreHealth(e,cap,amount){
    if(!(e.hp>0&&cap>e.hp&&amount>0))return 0;
    const restored=Math.min(amount,cap-e.hp);
    e.hp+=restored;this.g.duty?.credit('heal',restored);return restored;
  }
  start(){
    const g=this.g;
    if(g.remote||g.respawn>0||g.end||g.mapOpen||g.hp<=0)return false;
    if(this.depleted&&this.ttl<=0)return this.reject(this.spec.name+'已用尽，可在军需箱补充 1 次');
    if(!this.ready)return this.reject(this.spec.name+'  ·  '+Math.ceil(this.cd)+' 秒后可用');
    if(g.car||g.drone||g.mobility?.climbing||g.heal>0||g.toss)return this.reject('当前动作下无法使用干员技能');
    if((this.id===1||this.id===5)&&(!g.grounded||!this.placement(this.id===5)))
      return this.reject('请在平坦、开阔的地面部署');
    if(this.id===3&&!this.shock())return this.reject('前方 15 米内没有可震慑目标');
    if(this.id===4&&!this.smokeWall())return this.reject('请瞄准可落地的位置');
    if(this.id===12&&!(g.hp<g.maxHp))return this.reject('生命已满，无需止血');
    if(this.id===13&&!this.decoyPoint())return this.reject('前方没有可放置声源的地面');
    if(this.maxUses)this.uses--;
    this.cd=this.cooldown;this.ttl=this.spec.duration;
    this.pulse=this.delay=this.flash=this.warning=this.pain=0;
    this.patientCount=0;this.pool=this.spec.pool||0;this.shots=0;this.actualMove=0;
    this.contacts.length=0;this.known.clear();this.lured.clear();this.lives.clear();
    if(this.id!==3)this.targets.length=0;
    // Activating a skill makes the player targetable immediately. In
    // particular, do not combine the three armour skills with spawn cover.
    g.protection=0;
    if(this.id===0){
      g.slideCd=0;cue(g,'slide');
    }else if(this.id===1){
      cue(g,'deploy',this.origin);
    }else if(this.id===2||this.id===8||this.id===14){
      this.shots=this.spec.plates||0;cue(g,'switch');
    }else if(this.id===3){
      this.interrupt();cue(g,'scan');g.duty?.credit('shock',this.targets.length);
    }else if(this.id===4){
      this.clouds.forEach((p,i)=>g.smoke.deploy(p,i?.001:0));
      g.duty?.credit('smoke',1);
    }else if(this.id===5){
      this.shots=this.spec.rounds;this.delay=.42;
      cue(g,'deploy',this.origin);
    }else if(this.id===6){
      this.shots=1;cue(g,'switch');
    }else if(this.id===12){
      this.pool=this.restoreHealth(g,g.maxHp,this.spec.initial);cue(g,'ping');
    }else if(this.id===13){
      cue(g,'deploy',this.origin);
    }else{
      cue(g,this.id===10?'switch':'scan');
    }
    if(this.id!==5)transient(g,[0,1,2,3,4,5,0,1,2,1,4,1,1,4,2][this.id]);
    this.draw(0);
    g.msg?.(this.spec.name+'  ·  '+['滑铲就绪','6 米急救区','正面防护','打断 '+this.targets.length+' 人',
      '烟幕已释放','自动警戒','首次换弹加速','前方 32 米','护板 6 片','静止瞄准测距','蹲行加速',
      '留意落脚点','受击中断续疗','声源已投放','侧后方警戒'][this.id],1.42);
    return true;
  }
  absorb(amount,from){
    const g=this.g;
    if(this.ttl<=0||g.remote||g.respawn>0||!(amount>0))return amount;
    if(this.id===12){this.ttl=0;this.visual?.hide();return amount}
    if(!this.spec.ratio||!from||g.car||g.drone)return amount;
    const x=from.x-g.pos.x,z=from.z-g.pos.z,d=Math.hypot(x,z);
    if(!(d>.08))return amount;
    const c=Math.cos(g.yaw),s=Math.sin(g.yaw);
    if((this.id===14?-1:1)*(-s*x-c*z)/d<cone(this.spec.arc))return amount;
    const requested=Math.min(this.spec.perHit||Infinity,this.pool,amount*this.spec.ratio);
    let blocked=requested;
    if(this.spec.stackLimit&&g.armor>0){
      // Mission.hurt applies 70% armour absorption to the remainder. Leave
      // room for that pass without penalising a player whose armour is low.
      // Total mitigation = shield + min(armour, 0.70 * (hit - shield)).
      const cap=this.spec.stackLimit;
      blocked=Math.min(blocked,Math.max(0,amount*(cap-.7)/.3,amount*cap-g.armor));
    }
    // The pulse generator draws its rated power up front. Returning unused
    // power on top of stacking armour would silently extend the shield.
    this.pool=Math.max(0,this.pool-(this.spec.rated?requested:blocked));
    if(this.spec.plates)this.pool=Math.min(this.pool,--this.shots*this.spec.perHit);
    if(blocked>0)g.duty?.credit('block',blocked);
    if(this.flash<.12)cue(g,'metal');
    this.flash=.257;this.azimuth=(x*c-z*s)/d;
    if(this.pool<=.001){this.ttl=0;cue(g,'glass');g.msg?.('防护耗尽',1.15);this.visual?.hide()}
    return Math.max(0,amount-blocked);
  }
  heal(dt){
    const g=this.g;
    source.copy(this.origin);source.y+=.392;
    this.patientCount=0;
    const treat=(e,cap,h)=>{
      if(e.hp<=0||e.hp>=cap||this.pool<=0||e.pos.distanceToSquared(this.origin)>this.spec.range**2)return;
      dest.copy(e.pos);dest.y+=h;
      if(!clear(g,source,dest,false))return;
      this.patientCount++;
      this.pool-=this.restoreHealth(e,cap,Math.min(this.pool,dt*this.spec.rate));
    };
    if(!g.car)treat(g,g.maxHp,g.eye*.73);
    for(const ally of g.director.allies||[]){
      const cap=Number.isFinite(ally.fleshMax)?Math.min(ally.maxHp,ally.fleshMax+ally.armor):ally.maxHp;
      treat(ally,cap,1.02);
    }
    if(this.pool<=1e-6){this.ttl=0;this.pool=0}
    this.pulse-=dt;
    if(this.pulse<=0){
      this.pulse+=1;
      if(this.patientCount&&this.elapsed>.51)transient(g,1,this.origin);
    }
  }
  sentry(dt){
    this.delay-=dt;
    if(this.delay>0||!this.shots)return;
    const g=this.g,origin=this.origin;
    let target=null,best=this.spec.range;
    for(const e of g.director.units){
      if(!living(e))continue;
      const d=point(e,dest).distanceTo(origin);
      if(d>=best||!clear(g,origin,dest))continue;
      // The sentry never fires through a squadmate, even in friendly-fire rooms.
      let friendly=false;ray.subVectors(dest,origin).normalize();
      for(const ally of g.director.allies||[]){
        if(ally.hp<=0)continue;
        point(ally,probe).sub(origin);
        const along=probe.dot(ray);
        if(along>0&&along<d&&probe.lengthSq()-along*along<.21){friendly=true;break}
      }
      if(!friendly){best=d;target=e}
    }
    if(!target){this.delay=.134;return}
    const at=point(target,vec());
    this.aim.subVectors(at,origin).normalize();this.targets[0]=target;
    this.shots--;this.delay+=.581;this.flash=.122;
    g.fx?.tracer?.(origin,at,false);transient(g,5,origin);
    const prior=target.hp;
    g.director.damage(target,this.spec.damage,false,at,this.aim.clone());
    if(target.hp<prior)g.duty?.credit('sentry',1);
  }
  update(dt,tap=false){
    const g=this.g;
    if(g.remote){if(this.ttl>0)this.reset(false);return}
    dt=Number.isFinite(dt)?Math.max(0,dt):0;
    this.warning=Math.max(0,this.warning-dt);
    this.cd=Math.max(0,this.cd-dt);
    if(this.cd<1e-7)this.cd=0;
    if(g.respawn>0||g.hp<=0){
      if(this.ttl>0)this.reset(false);
      return;
    }
    if(tap)this.start();
    if(this.ttl<=0)return;
    const t=Math.min(this.ttl,dt);
    this.flash=Math.max(0,this.flash-t);
    if(this.id===1)this.heal(t);
    else if(this.id===3){
      for(let j=this.targets.length-1;j>=0;j--)if(!this.sameLife(this.targets[j]))this.targets.splice(j,1);
    }
    else if(this.id===5)this.sentry(t);
    else if(this.id===7||this.id===9||this.id===11||this.id===14)this.observe(t);
    else if(this.id===12){
      if(g.car||g.heal>0)this.ttl=0;
      else this.pool+=this.restoreHealth(g,g.maxHp,t*this.spec.rate);
    }
    else if(this.id===13)this.distract(t);
    this.ttl=Math.max(0,this.ttl-t);
    if(this.ttl<=1e-6){this.ttl=0;this.contacts.length=0;this.visual?.hide();return}
    this.draw(t);
  }
  draw(dt){
    if(!this.g.scene)return;
    this.visual??=new SkillFX(this);
    this.visual.render(dt);
  }
  save(){
    return {v:1,id:this.id,cd:this.cd,ttl:this.ttl,point:pack(this.origin),aim:pack(this.aim),
      pool:this.pool,shots:this.shots,delay:this.delay,pulse:this.pulse,uses:this.uses,
      known:[...this.known],budget:1,
      lured:[...this.lured].filter(id=>this.sameLife(this.g.director.units.find(e=>e.id===id))),
      targets:this.id===3?this.targets.filter(e=>this.sameLife(e)).map(e=>e.id):[],clouds:this.clouds.map(pack)};
  }
  load(data){
    this.reset();
    if(this.g.remote||!data||data.v!==1)return;
    this.cd=limited(data.cd,this.cooldown);
    if(data.id!==this.id||!valid(data.point)||!valid(data.aim))return;
    this.origin.fromArray(data.point);this.aim.fromArray(data.aim).normalize();
    if(this.aim.lengthSq()<.01)this.aim.set(0,0,-1);
    this.ttl=limited(data.ttl,this.spec.duration);
    if(this.maxUses){
      this.uses=data.uses===undefined?this.maxUses-Number(this.ttl>0):Math.floor(limited(data.uses,this.maxUses));
    }
    if(!this.ttl)return;
    this.cd=Math.max(this.cd,this.ttl,this.cooldown-this.elapsed);
    this.pool=limited(data.pool,this.spec.pool||(this.id===12?36:0));
    // Checkpoints made before V4 did not have a per-beacon supply budget.
    if(this.id===1&&!data.budget)this.pool=this.spec.pool*this.ttl/this.spec.duration;
    this.shots=Math.floor(limited(data.shots,this.spec.plates||this.spec.rounds||(this.id===6?1:0)));
    this.delay=limited(data.delay,.581);this.pulse=limited(data.pulse,1);
    if(this.spec.ratio&&(this.pool<=.001||this.spec.plates&&!this.shots)){this.ttl=0;return}
    if(Array.isArray(data.known))for(const id of data.known.slice(0,this.spec.limit||0)){
      const e=this.g.director.units.find(e=>e.id===id);
      if(!Number.isInteger(id)||!e)continue;
      this.known.add(id);
      if(this.id===13&&living(e)&&Array.isArray(data.lured)&&data.lured.slice(0,this.spec.limit).includes(id)){
        this.lured.add(id);this.lives.set(id,e.deaths||0);
      }
    }
    if(this.id===3&&Array.isArray(data.targets)){
      for(const id of data.targets.slice(0,this.spec.limit)){
        const e=this.g.director.units.find(e=>e.id===id);
        if(living(e)&&!this.targets.includes(e))this.targets.push(e);
      }
      this.interrupt();
    }
    // Smoke fields themselves are restored by the normal world checkpoint.
    // Only restore their effect anchors, never deploy a second set.
    if(this.id===4&&Array.isArray(data.clouds))for(const p of data.clouds.slice(0,3)){
      if(valid(p))this.clouds.push(vec().fromArray(p));
    }
    this.draw(0);
  }
  dispose(){this.reset(false);this.visual?.dispose();this.visual=null}
}


// A single dynamic buffer covers active arcs, medical indicators or edge
// feedback. No full-screen passes and no per-particle scene objects.
class SkillLines{
  constructor(scene,screen,color){
    const geo=this.geometry=new T.BufferGeometry(),capacity=1536;
    this.points=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage);
    this.fades=new T.BufferAttribute(new Float32Array(capacity),1).setUsage(T.DynamicDrawUsage);
    geo.setAttribute('position',this.points);geo.setAttribute('opacity',this.fades);
    const mat=new T.ShaderMaterial({
      uniforms:{tint:{value:new T.Color(color).multiplyScalar(1.44)}},
      vertexShader:`
        attribute float opacity;
        varying float glow;
        void main(){
          glow=opacity;
          gl_Position=${screen?'vec4(position.xy,0.,1.)':'projectionMatrix*modelViewMatrix*vec4(position,1.)'};
        }`,
      fragmentShader:`
        uniform vec3 tint;
        varying float glow;
        void main(){
          gl_FragColor=vec4(tint,glow);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      depthTest:!screen,depthWrite:false,transparent:true,blending:T.AdditiveBlending,toneMapped:false
    });
    const mesh=this.mesh=new T.LineSegments(geo,mat);
    mesh.name='Operator signal';mesh.frustumCulled=false;mesh.renderOrder=screen?50:5;
    mesh.visible=false;scene.add(mesh);
  }
  reset(fade){this.n=0;this.fade=fade}
  line(x,y,z,u,v,w,a,b=a){
    if(this.n>=this.points.count||a+b<=.001)return;
    const i=this.n;this.n+=2;this.points.setXYZ(i,x,y,z);this.points.setXYZ(i+1,u,v,w);
    this.fades.setX(i,a*this.fade);this.fades.setX(i+1,b*this.fade);
  }
  circle(x,y,z,r,alpha,segments=32,phase=0,arc=TAU){
    for(let i=0;i<segments;i++){
      const a=phase+arc*i/segments,b=a+arc/segments;
      this.line(x+r*Math.sin(a),y,z+r*Math.cos(a),x+r*Math.sin(b),y,z+r*Math.cos(b),alpha);
    }
  }
  flush(){
    this.geometry.setDrawRange(0,this.n);this.mesh.visible=this.n>0;
    for(const attr of [this.points,this.fades]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,this.n*attr.itemSize);attr.needsUpdate=true;
    }
  }
  dispose(){
    this.mesh.removeFromParent();this.mesh.material.dispose();this.geometry.dispose();
  }
}

// Low and distant variants keep a single opaque draw and a signal draw.
export function fieldDevice(drone,decoy=false){
  const positions=[],normals=[],colors=[],m=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),s=vec(1,1,1);
  const p=vec(),v=vec(),rgb=new T.Color();
  function part(geo,x,y,z,color,rx=0,ry=0,rz=0){
    q.setFromEuler(e.set(rx,ry,rz,'YXZ'));m.compose(p.set(x,y,z),q,s);
    rgb.setHex(color);
    const {position,normal}=geo.attributes,idx=geo.index?.array;
    for(let j=0;j<(idx?.length||position.count);j++){
      const i=idx?idx[j]:j;v.fromBufferAttribute(position,i).applyMatrix4(m);
      positions.push(v.x,v.y,v.z);v.fromBufferAttribute(normal,i).applyQuaternion(q);
      normals.push(v.x,v.y,v.z);colors.push(rgb.r,rgb.g,rgb.b);
    }
    geo.dispose();
  }
  const box=(x,y,z,w,h,d,c,rx,ry,rz)=>part(new T.BoxGeometry(w,h,d),x,y,z,c,rx,ry,rz);
  const wheel=(x,y,z,r,h,c,rx=0,tip=r)=>part(new T.CylinderGeometry(tip,r,h,16),x,y,z,c,rx);
  const rubber=0x151e22,steel=0x53636a,metal=0x9dadb2,white=0xd7dbd5,orange=0xff6a20,teal=0x37e4bd;
  if(decoy){
    // A compact radio-speaker puck ejected from the sling bag. The point
    // used for sound propagation is 15 cm above the supporting surface.
    wheel(0,-.133,0,.121,.03,rubber);
    wheel(0,-.101,0,.114,.043,steel);
    wheel(0,-.058,0,.103,.054,rubber);
    wheel(0,-.033,0,.105,.009,orange);
    wheel(0,-.012,0,.099,.031,metal);
    wheel(0,.009,0,.093,.016,rubber);
    wheel(0,.02,0,.031,.012,0xb75034);
    for(let i=0;i<12;i++){
      const a=i*TAU/12,x=Math.sin(a),z=Math.cos(a);
      box(x*.11,-.075,z*.11,.021,.073,.013,steel,0,a);
      box(x*.062,.018,z*.062,.009,.007,.055,steel,0,a);
      if(i%3===0)wheel(x*.083,.024,z*.083,.006,.009,metal);
    }
    wheel(-.084,.064,0,.006,.15,rubber);
    wheel(-.084,.139,0,.008,.015,orange);
    box(.077,-.061,.084,.036,.016,.024,teal,0,.74);
  }else if(drone){
    for(const i of [-1,1])for(const j of [-1,1]){
      const x=i*.214,z=j*.173;
      box(.50*x,.01,.50*z,.232,.022,.031,rubber,0,-i*j*.68);
      box(.61*x,.023,.61*z,.12,.004,.019,steel,0,-i*j*.68);
      wheel(x,.022,z,.025,.046,steel);wheel(x,.049,z,.014,.012,metal);
      part(new T.TorusGeometry(.107,.005,5,22),x,.04,z,rubber,Math.PI/2);
      box(x,.008,z+.04,.009,.056,.012,steel,.61);
      box(x,.008,z-.04,.009,.056,.012,steel,-.61);
      box(x,.027,z+j*.099,.031,.011,.012,j<0?teal:orange);
    }
    box(0,.012,0,.157,.081,.288,rubber);
    box(0,.057,.018,.13,.016,.209,steel);
    box(0,.068,.026,.114,.011,.133,0x40515c);
    for(const i of [-1,1]){
      box(i*.084,.023,.021,.025,.043,.195,steel,0,0,i*.237);
      box(i*.088,-.026,.007,.012,.048,.159,rubber,0,0,-i*.337);
      box(i*.074,-.065,0,.009,.009,.171,metal);
      box(i*.048,.016,-.145,.026,.014,.015,teal);
      for(let j=-3;j<4;j++)box(i*.098,.02,j*.017,.007,.027,.006,rubber);
    }
    wheel(0,-.046,-.11,.047,.089,steel,Math.PI/2);
    wheel(0,-.046,-.16,.04,.021,rubber,Math.PI/2);
    wheel(0,-.046,-.175,.022,.012,0x246275,Math.PI/2);
    box(0,-.029,.092,.081,.054,.116,steel);
    wheel(0,-.051,-.006,.013,.208,rubber,Math.PI/2);
  }else{
    box(0,.057,0,.471,.056,.303,rubber);
    box(0,.181,0,.46,.214,.288,0x4e6767);
    box(0,.142,0,.462,.019,.29,rubber);
    box(0,.298,0,.481,.038,.302,white);
    box(0,.322,0,.379,.019,.258,0x637575);
    box(0,.339,0,.133,.013,.037,white);box(0,.339,0,.037,.013,.132,white);
    wheel(.148,.364,-.082,.028,.12,rubber);wheel(.148,.44,-.082,.018,.068,teal);
    wheel(.148,.476,-.082,.019,.008,metal);
    for(const i of [-1,1]){
      box(i*.213,.179,0,.03,.264,.297,rubber);
      box(i*.233,.189,0,.011,.201,.189,steel);
      box(i*.245,.211,0,.017,.016,.149,metal);
      box(0,.203,i*.147,.139,.032,.008,white);
      box(0,.203,i*.147,.032,.125,.008,white);
      for(const j of [-1,1]){
        box(i*.174,.227,j*.151,.036,.093,.012,steel);
        box(i*.174,.237,j*.159,.021,.027,.009,orange);
        box(i*.204,.021,j*.119,.078,.041,.087,rubber);
        for(let k=0;k<4;k++)box(i*.12,.078+k*.011,j*.147,.076,.005,.008,rubber);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,metalness:.38,roughness:.514}));
  mesh.name=decoy?'Acoustic lure':drone?'Sentry quad':'Trauma kit';mesh.receiveShadow=true;
  return mesh;
}

class SkillFX{
  constructor(skill){
    this.skill=skill;
    const g=skill.g,id=skill.id;
    this.screen=id===0||id===2||id===6||id===8||id===10||id===12||id===14;
    this.lines=new SkillLines(this.screen?g.handScene||g.scene:g.scene,this.screen,skill.spec.color);
    if(id===1||id===5||id===13){
      this.device=this.basic=fieldDevice(id===5,id===13);g.scene.add(this.device);
    }
    this.angle=0;
  }
  hide(){
    this.lines.mesh.visible=false;
    if(this.device)this.device.visible=false;
  }
  render(dt){
    const skill=this.skill,g=skill.g,L=this.lines,o=skill.origin,t=skill.elapsed;
    if(this.screen&&(g.drone||g.car)){this.hide();return}
    L.reset(Math.min(1,.25+t*8,skill.ttl*2.7));
    if(this.device){
      if(skill.id!==13&&this.device===this.basic&&fidelity.value>=2){
        this.basic.removeFromParent();
        // The wrapper now owns the deployment transform. Reusing the previous
        // world-space pose on its low mesh would apply it a second time when
        // backing away or switching graphics quality during an active skill.
        this.basic.position.set(0,0,0);
        this.basic.quaternion.identity();
        this.basic.scale.setScalar(1);
        this.device=detailedDevice(this.basic,skill.id===5?'sentry':'care');
        g.scene.add(this.device);
      }
      this.device.visible=true;this.device.position.copy(o);
      const a=clamp(t*5.2);this.device.scale.setScalar(.18+.82*a*a*(3-2*a));
    }
    if(skill.id>=6){
      equipmentSignal(skill,L,t);
    }else if(skill.id===0){
      const speed=clamp(g.state?.speed||0),power=.15+.51*speed+.26*Math.max(0,1-t*2.4);
      for(let j=0;j<50;j++){
        const i=j%2?1:-1,k=(j*.61803+t*(.72+.14*(j%7)))%1;
        const a=(((j*37)%101)/101-.5)*1.826,x=i*(.765+.298*k),y=a*Math.abs(x);
        const len=.015+.073*k*speed,amp=(1-Math.abs(k*2-1))*power;
        L.line(x,y,0,x+i*len,y+len*a,0,amp,.013);
      }
      for(const sign of [-1,1])for(let i=0;i<3;i++){
        const x=sign*(.79+i*.052),a=.32+.24*Math.sin(i+t*9);
        L.line(x,-.776,0,x-sign*.027,-.723,0,a);
        L.line(x,-.674,0,x-sign*.027,-.723,0,a);
      }
    }else if(skill.id===1){
      this.device.userData.update?.(t);
      this.device.rotation.y=this.angle=-Math.atan2(skill.aim.x,skill.aim.z);
      const pulse=t%1;
      for(let j=0;j<3;j++){
        L.circle(o.x,o.y+.366+pulse*.284+j*.018,o.z,.086+pulse*.14,(1-pulse)*.68,26);
        L.circle(o.x,o.y+.016,o.z,.37+pulse*1.42+j*.032,(1-pulse)*.38,52);
      }
      for(let j=0;j<12;j++){
        const a=TAU*j/12+swing(t,j),k=(t*.69+j*.172)%1;
        const r=.46+(j%3)*.32,x=o.x+Math.sin(a)*r,y=o.y+.21+k*.83,z=o.z+Math.cos(a)*r;
        const w=.057,e=.82*Math.sin(Math.PI*k);
        L.line(x,y-w,z,x,y+w,z,e);
        L.line(x-w*Math.cos(g.yaw),y,z+w*Math.sin(g.yaw),x+w*Math.cos(g.yaw),y,z-w*Math.sin(g.yaw),e);
      }
      for(let j=0;j<36;j++)L.circle(o.x,o.y+.016,o.z,6,.38,3,j*TAU/36,.114);
    }else if(skill.id===2){
      const hit=clamp(skill.flash/.257),ratio=skill.pool/skill.spec.pool;
      for(const sign of [-1,1])for(let y=-5;y<=5;y++)for(let x=0;x<4;x++){
        const cx=sign*(.948-.079*x),cy=.17*y+(x%2)*.085;
        const k=Math.max(0,1-Math.abs(cx-skill.azimuth*.84)-Math.abs(cy)*.69);
        const glow=.158*(1-x/4)*ratio+hit*(.32+k*.685)+clamp(.29-t)*1.52;
        for(let j=0;j<6;j++){
          const a=j*TAU/6,b=a+TAU/6;
          L.line(cx+.047*Math.cos(a),cy+.086*Math.sin(a),0,cx+.047*Math.cos(b),cy+.086*Math.sin(b),0,glow);
        }
      }
      for(let j=0;j<30;j++){
        const x=(j-14.5)*.051,y=.943-.066*x*x;
        L.line(x-.021,y,0,x+.021,y,0,j<30*ratio?.51:.06);
      }
    }else if(skill.id===3){
      const frame=Math.floor(t*29);
      // Bias the first discharge toward the left forearm terminal. Taper
      // the noise at both anchors, so segments close to the lens do not
      // jump across the reticle when the random phase changes.
      side.set(skill.aim.z,0,-skill.aim.x);
      source.copy(o).addScaledVector(skill.aim,.58).addScaledVector(side,.125);
      source.y+=.58*Math.sin(clamp(g.pitch||0,-.62,.62))-.325;
      for(let j=0;j<skill.targets.length;j++){
        const enemy=skill.targets[j];if(!living(enemy))continue;
        point(enemy,dest);
        if(t<.38){
          let x=source.x,y=source.y,z=source.z;
          const length=source.distanceTo(dest),steps=Math.min(28,10+Math.ceil(1.8*length));
          const strength=clamp((.38-t)*7),noise=Math.min(.15,.044+.012*length);
          for(let k=1;k<=steps;k++){
            const p=k/steps,f=noise*Math.sin(Math.PI*p);
            const u=source.x+(dest.x-source.x)*p+Math.sin(frame+17*k)*f;
            const v=source.y+(dest.y-source.y)*p+Math.cos(frame*4+11*k)*f;
            const w=source.z+(dest.z-source.z)*p+Math.sin(frame*2+31*k)*f;
            L.line(x,y,z,u,v,w,.87*strength);
            L.line(x+.004,y+.005,z,u+.004,v+.005,w,.29*strength);
            if(k%6===4&&p<.9){
              const bx=u+f*Math.cos(frame*3+k),by=v+f*Math.sin(k);
              L.line(u,v,w,bx,by,w+f,.58*strength,.32*strength);
              L.line(bx,by,w+f,bx+f*.6,by+f*.8,w+f*1.7,.32*strength,0);
            }
            x=u;y=v;z=w;
          }
        }
        for(let n=0;n<11;n++){
          const a=n*.571+frame*.35,b=a+.808;
          const y=dest.y+Math.sin(n*4+frame)*.263;
          L.line(dest.x+Math.sin(a)*.413,y,dest.z+Math.cos(a)*.413,
            dest.x+Math.sin(b)*.372,y+.22*Math.sin(n*11+frame),dest.z+Math.cos(b)*.372,.794,.178);
        }
        source.copy(dest);
      }
    }else if(skill.id===4){
      if(t<1.93)for(const p of skill.clouds){
        for(let j=0;j<7;j++){
          const a=TAU*j/7,k=(t+j*.203)%1,d=.15+1.62*k;
          L.line(p.x+Math.sin(a)*d,p.y+k,p.z+Math.cos(a)*d,
            p.x+Math.sin(a)*d*1.12,p.y+k+.29,p.z+Math.cos(a)*d*1.12,
            .43*(1-k)*clamp(1-t*.52),0);
        }
      }
    }else if(skill.id===5){
      const device=this.device,angle=Math.atan2(-skill.aim.x,-skill.aim.z)+(skill.targets.length?0:.64*Math.sin(2*t));
      if(t<=.001)this.angle=angle;
      this.angle+=Math.atan2(Math.sin(angle-this.angle),Math.cos(angle-this.angle))*(1-Math.exp(-dt*19));
      device.rotation.set(.013*Math.cos(t*2),this.angle,.024*Math.sin(t*2.28),'YXZ');
      device.position.y+=Math.sin(t*4)*.028;
      const pos=device.position;
      const detailed=device.userData.update?.(t,skill.aim.y,skill.flash);
      if(!detailed||this.basic.visible)for(const x of [-1,1])for(const z of [-1,1]){
        probe.set(x*.214,.05,z*.173).applyQuaternion(device.quaternion).add(pos);
        for(let n=0;n<4;n++){
          const a=t*80*x*z+n*Math.PI/2;
          L.line(probe.x,probe.y,probe.z,probe.x+.1*Math.sin(a),probe.y,probe.z+.1*Math.cos(a),.13,.55);
        }
      }
      if(skill.flash>0&&living(skill.targets[0])){
        point(skill.targets[0],dest);
        L.line(pos.x,pos.y-.042,pos.z,dest.x,dest.y,dest.z,skill.flash*5.3,.65*skill.flash);
      }else if(!skill.targets.length){
        L.circle(pos.x,pos.y-.092,pos.z,.379,.51,21,t*3.1,3.83);
      }
    }
    L.flush();
  }
  dispose(){
    this.lines.dispose();
    if(this.device){
      this.device.removeFromParent();this.basic.geometry.dispose();this.basic.material.dispose();
    }
  }
}
function swing(t,j){return Math.cos(t*.77+j*2.31)*.19}

