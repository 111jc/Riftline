import {areaDamage,distanceFactor,projectileRange} from '../combat-rules.js';
import {Vector3} from 'three';
import {roomRules,roundSeconds,teamMode} from '../room.js';
import {createTeamState,scoreTeamKill,advanceTeam,HARDPOINT} from '../team-rules.js';
import {ArenaPlayer} from './player.js';
import {addTraversal} from './traversal.js';

const vec=()=>new Vector3();
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
const quant=n=>Math.round(n*10000)/10000;
const pack=v=>[quant(v.x),quant(v.y),quant(v.z)];
const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_.-]{1,40}$/.test(id);
const eps=1e-8,range=projectileRange;
const muzzle=vec(),direction=vec(),right=vec(),up=vec(),to=vec(),center=vec();

function init(options){
  const {map=0,mode=4,hz=30,field,teamSize=6,teamGoal=40}=options;
  if(!Number.isInteger(map)||map<0||map>7)throw new RangeError('Invalid map');
  if(!teamMode(mode))throw new RangeError('Expected a team mode');
  if(!Number.isInteger(hz)||hz<10||hz>240)throw new RangeError('Invalid simulation rate');
  if(!Number.isInteger(teamSize)||teamSize<1||teamSize>8)throw new RangeError('Invalid team size');
  if(!Number.isInteger(teamGoal)||teamGoal<1||teamGoal>500)throw new RangeError('Invalid team goal');
  if(!field||!['move','floor','ceiling','ray'].every(key=>typeof field[key]==='function')||
    !field.teams?.[0]?.length||!field.teams?.[1]?.length||mode===HARDPOINT&&!field.sites?.length)
    throw new TypeError('A collision field with team spawns is required');
  const rules=Object.freeze(roomRules(options.rules));
  const duration=roundSeconds(mode,rules,mode===HARDPOINT?480:600);
  return {map,mode,hz,dt:1/hz,teamSize,teamGoal,rules,duration,field};
}

// The host and the arena's visual reticle share these three hit spheres.
// Character cosmetics never enter this calculation or player collision.
export function bodyCenter(p,j,out){
  if(j===2)return out.copy(p.eyePos);
  const offset=j===1?.54:0;
  out.copy(p.pos);
  out.x+=(p.eyePos.x-p.pos.x)*offset;out.z+=(p.eyePos.z-p.pos.z)*offset;
  out.y+=p.eye*(j===0?.43:.76)+(p.eyePos.y-p.pos.y-p.eye)*offset;
  return out;
}
function exposed(field,origin,p,j){
  bodyCenter(p,j,to).sub(origin);
  const distance=to.length();
  return distance<.002||!field.ray(origin,to.multiplyScalar(1/distance),distance-.002);
}
export function bodyDistance(p,origin,dir,limit,cover,out,field,shotOrigin){
  let closest=limit;
  for(let j=0;j<3;j++){
    const {x,y,z}=bodyCenter(p,j,center).sub(origin);
    const projection=x*dir.x+y*dir.y+z*dir.z;
    const r=j===0?.35:j===1?.34:.25;
    // A chest sphere is a few centimetres broader than the foot cylinder.
    // Its mathematical rim cannot be hit through an intact thin partition.
    if(projection<0||projection>=cover||projection>closest+r)continue;
    const square=r*r-x*x-y*y-z*z+projection*projection;
    if(square<0)continue;
    const near=Math.max(.0001,projection-Math.sqrt(square));
    // At a corner a sphere may stick out beyond all three points that
    // authorize a client to see this player. Never award a hidden rim hit.
    // Use the firing position, since the shooter may already be in cover.
    if(near<closest&&exposed(field,shotOrigin,p,j)){closest=near;out.player=p;out.head=j===2}
  }
  return closest;
}

export function actorState(p,self){
  const state={id:p.id,team:p.team,actor:p.actor,pos:pack(p.pos),yaw:quant(p.yaw),pitch:quant(p.pitch),
    hp:quant(p.hp),armor:quant(p.armor),weapon:p.weapon,slot:p.slot,ads:quant(p.ads),crouch:quant(p.crouch),
    eye:quant(p.eye),eyePos:pack(p.eyePos),lean:quant(p.lean),grounded:p.grounded,speed:quant(p.speed),sprint:quant(p.sprint),
    prone:quant(p.prone),climb:quant(p.climb),slide:quant(p.slide),protection:quant(p.protection),
    respawn:quant(p.respawn),kills:p.kills,deaths:p.deaths,shots:p.shots,hits:p.hits,lastShot:p.lastShot,
    lastHit:p.lastHit,headshots:p.headshots,reload:quant(p.reload)};
  if(self)Object.assign(state,{ammo:p.ammo,stock:p.stock,fireCD:quant(p.fireCD),maxHp:p.maxHp,
    maxArmor:p.maxArmor,auto:p.current.auto,burst:p.current.burst,rise:quant(p.kick.rise),
    drift:quant(p.kick.drift),velocity:pack(p.velocity),loadout:[...p.loadout],
    breath:quant(p.breath),steady:p.steady,swayYaw:quant(p.swayYaw),swayPitch:quant(p.swayPitch),
    recoil:quant(p.recoil),nearWall:quant(p.nearWall),forward:p.state.forward,strafe:p.state.strafe,
    hitTakenTick:p.hitTakenTick,hitTakenAmount:quant(p.hitTakenAmount),
    hitTakenDir:p.hitTakenTick<0||p.hitTakenDir==null?null:quant(p.hitTakenDir),
    lastImpact:p.lastImpact?{...p.lastImpact}:null,
    proneYaw:quant(p.proneYaw),crawlCycle:quant(p.state.crawlCycle||0),
    vault:p.state.vault||0,climbHeight:quant(p.state.climbHeight||0),climbYaw:quant(p.state.climbYaw||0),
    climbReach:quant(p.state.climbReach||0),grabDistance:quant(p.state.grabDistance||0),grabHeight:quant(p.state.grabHeight||0)});
  else if(p.hp>0){
    // Only the visible body receives these animation phases. Do not expose
    // the owner's input, ammunition, velocity, collision plan or hit log.
    // Describe the visible aim, never a pellet trajectory. On the discharge
    // tick the kick spring has already advanced for the *next* shot.
    const fired=p.firedTick===p.arena.tick;
    state.yaw=quant(fired?p.firedYaw:p.yaw+p.kick.drift+p.swayYaw);
    state.pitch=quant(fired?p.firedPitch:clamp(p.pitch+p.kick.rise+p.swayPitch,-1.54,1.54));
    if(p.nearWall>.001)state.nearWall=quant(p.nearWall);
    if(p.climb>0){
      state.vault=p.state.vault||0;
      state.climbHeight=quant(p.state.climbHeight);
      state.climbYaw=quant(p.state.climbYaw);
      state.grabDistance=quant(p.state.grabDistance);
      state.ledgeHeight=quant(p.state.grabHeight+p.eyePos.y-p.pos.y);
    }else if(p.prone>0){
      state.proneYaw=quant(p.proneYaw);
      state.crawlCycle=quant(p.state.crawlCycle);
    }else if(!p.grounded)state.jump=quant(clamp((1-p.velocity.y/6.65)*.5,.0001,.9999));
    if(p.switchAt>p.arena.tick)state.switchProgress=quant(Math.max(.0001,1-(p.switchAt-p.arena.tick)/p.switchTicks));
  }
  if(p.climb>0&&p.hp>0)addTraversal(state,p.state);
  return state;
}

export class Arena{
  constructor(options={}){
    Object.assign(this,init(options));
    Object.assign(this,createTeamState(this.mode,this.teamGoal));
    this.players=new Map();this.tick=0;this.time=0;this.end=null;this.disposed=false;
    this.observer=options.observer??null;this.blasts=[];this.blastID=0;
    this.rounds=[];this.active=[];this.pool=[];this.contact={player:null,head:false};
    this.random=typeof options.random==='function'?options.random:Math.random;
  }
  join(id,loadout={}){
    if(!validId(id)||this.end||this.disposed||this.players.has(id)||this.players.size>=this.teamSize*2)return null;
    let blue=0;
    for(const p of this.players.values())blue+=p.team;
    const team=blue<=this.players.size-blue?1:0;
    const p=new ArenaPlayer(this,id,team,loadout);
    this.spawn(p);this.players.set(id,p);
    return p;
  }
  leave(id){
    const p=this.players.get(id);if(!p)return false;
    this.players.delete(id);
    for(let i=this.rounds.length-1;i>=0;i--)if(this.rounds[i].author===p)this.recycle(i);
    return true;
  }
  input(id,intent){
    return !this.disposed&&!this.end&&(this.players.get(id)?.input(intent)??false);
  }
  spawn(p){
    const spawns=this.field.teams[p.team===1?0:1];
    let choice=spawns[0],high=-Infinity;
    for(const pair of spawns){
      const [x,z]=pair;
      let foe=90,own=5;
      for(const other of this.players.values()){
        if(other===p||other.hp<=0)continue;
        const d=Math.hypot(x-other.pos.x,z-other.pos.z);
        if(other.team===p.team)own=Math.min(own,d);else foe=Math.min(foe,d);
      }
      const score=foe+2*own-(own<.8?500:0);
      if(score>high){choice=pair;high=score}
    }
    p.spawn(choice[0],choice[1]);
  }
  separate(){
    const list=this.active;
    for(let i=0;i<list.length;i++){
      const a=list[i];
      for(let j=0;j<i;j++){
        const b=list[j],x=a.pos.x-b.pos.x,z=a.pos.z-b.pos.z,sq=x*x+z*z;
        if(sq>=.618*.618||a.mobility.climbing||b.mobility.climbing||
          a.pos.y>b.pos.y+b.eye+.13||b.pos.y>a.pos.y+a.eye+.13)continue;
        const d=Math.sqrt(sq),q=(.618-d)*.5,dx=d>eps?x*q/d:q,dz=d>eps?z*q/d:0;
        this.field.move(a.pos,dx,dz,.309,a.eye+.15,0);
        this.field.move(b.pos,-dx,-dz,.309,b.eye+.15,0);
        a.eyePos.x=a.pos.x;a.eyePos.z=a.pos.z;b.eyePos.x=b.pos.x;b.eyePos.z=b.pos.z;
      }
    }
  }
  launch(p,w){
    const yaw=p.yaw+p.kick.drift+p.swayYaw,pitch=clamp(p.pitch+p.kick.rise+p.swayPitch,-1.54,1.54);
    p.firedTick=this.tick;p.firedYaw=yaw;p.firedPitch=pitch;
    const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
    muzzle.set(-sy*cp,sp,-cy*cp);right.set(cy,0,-sy);up.crossVectors(right,muzzle);
    const cone=w.spread*(w.base===3?1-p.ads*.21:
      (1-p.ads*.955)*(p.crouch>.4?.65:1)*(1+p.speed*.48+(p.grounded?0:1.2))*p.kick.spread);
    const count=w.pellets||1;
    const volley=count>1||w.launcher?{scored:false}:null;
    for(let i=0;i<count;i++){
      const b=this.pool.pop()||{position:vec(),origin:vec(),velocity:vec()};
      b.author=p;b.weapon=w;b.volley=volley;b.distance=0;b.position.copy(p.eyePos);
      b.origin.copy(p.eyePos);
      b.velocity.copy(muzzle);
      if(w.base===3||p.ads<.8||p.speed>.3||p.kick.spread>1.11){
        const rng=p.spreadRandom??this.random;
        const angle=rng()*Math.PI*2,offset=cone*Math.sqrt(rng());
        b.velocity.addScaledVector(right,Math.cos(angle)*offset).addScaledVector(up,Math.sin(angle)*offset).normalize();
      }
      b.velocity.multiplyScalar(w.velocity);
      this.rounds.push(b);
      this.observer?.launch(b);
    }
  }
  recycle(i){
    const b=this.rounds[i],last=this.rounds.pop();
    if(b!==last)this.rounds[i]=last;
    b.author=b.weapon=b.volley=null;
    if(this.pool.length<512)this.pool.push(b);
  }
  resolveRounds(){
    const instant=this.rules.physics==='instant',drop=this.rules.physics==='flight'?9.81*this.dt:0;
    for(let i=this.rounds.length-1;i>=0;i--){
      const b=this.rounds[i],from=b.position,shooter=b.author;
      direction.copy(b.velocity);direction.y-=drop*.5;b.velocity.y-=drop;
      const speed=direction.length();direction.multiplyScalar(1/speed);
      const distance=Math.min(range-b.distance,instant?range:speed*this.dt);
      // Server-supplied cover always wins a tie. A client cannot report an
      // impact, alter the shot origin, send a target or skip a wall interval.
      const wall=this.field.ray(from,direction,distance+.36);
      const cover=wall?.dist??Infinity;
      let limit=Math.min(cover,distance);
      this.contact.player=null;
      for(const p of this.active){
        if(p===shooter||p.hp<=0||p.team===shooter.team&&!this.rules.friendly)continue;
        if(Math.abs(p.pos.x-from.x)>limit+.74||Math.abs(p.pos.z-from.z)>limit+.74)continue;
        limit=bodyDistance(p,from,direction,limit,cover,this.contact,this.field,b.origin);
      }
      const victim=this.contact.player;
      if(this.observer&&(victim||cover<=distance||distance>=range-b.distance-eps))
        this.observer.impact(b,from.clone().addScaledVector(direction,limit),victim);
      if(b.weapon.launcher&&(victim||cover<=distance||distance>=range-b.distance-eps)){
        from.addScaledVector(direction,Math.max(0,limit-.055));
        this.blast(b,from);this.recycle(i);
      }else if(victim){
        if(victim.protection<=0)this.damage(b,victim,this.contact.head,b.distance+limit);
        this.recycle(i);
      }else if(cover<=distance||distance>=range-b.distance-eps)this.recycle(i);
      else{
        from.addScaledVector(direction,distance);b.distance+=distance;
        this.observer?.flight(b);
        if(from.y<-.25)this.recycle(i);
      }
    }
  }
  blast(b,point){
    const w=b.weapon;
    // One server explosion, one hit per affected player. A solid wall in
    // the static multiplayer field does not allow explosive damage through.
    for(const p of this.active){
      if(p.hp<=0||p.protection>0)continue;
      to.copy(p.pos);to.y+=Math.min(p.eye,1);to.sub(point);
      const d=to.length();
      if(d>=w.blastRadius||d>.08&&this.field.ray(point,to.normalize(),d-.04)?.box)continue;
      const power=areaDamage(d,w.blastRadius,w.damage,p===b.author ? .74 : 1);
      this.damage(b,p,false,p.pos.distanceTo(b.origin),power);
    }
    const list=this.blasts;
    if(list.length>=32)list.shift();
    list.push({id:++this.blastID,tick:this.tick,pos:point.clone(),radius:w.blastRadius});
  }
  explosions(viewer){
    if(!viewer||!this.blasts.length)return [];
    const out=[];
    for(const b of this.blasts){
      if(this.tick-b.tick>this.hz*.24)continue;
      to.subVectors(b.pos,viewer.eyePos);
      const d=to.length();
      if(d>110||d>.1&&this.field.ray(viewer.eyePos,to.normalize(),d-.07)?.box)continue;
      out.push({id:b.id,tick:b.tick,pos:pack(b.pos),radius:b.radius});
    }
    return out;
  }
  damage(b,victim,head,distance,area=null){
    const shooter=b.author,w=b.weapon,friendly=shooter.team===victim.team;
    let amount=area??w.damage*distanceFactor(distance,w.range)*(head?2.74:1);
    if(friendly&&shooter!==victim)amount*=this.rules.friendly;
    if(this.observer)amount=this.observer.guard(b,victim,amount);
    if(!(amount>0)||victim.hp<=0)return;
    const absorb=Math.min(victim.armor,amount*.7),actual=absorb+Math.min(victim.hp,amount-absorb);
    victim.armor-=absorb;victim.hp=Math.max(0,victim.hp-amount+absorb);
    victim.lastHurt=this.tick;
    // Use the original firing point for travelling projectiles. Only the
    // strongest incoming sector on this tick is shown to the victim.
    if(victim.hitTakenTick!==this.tick||actual>victim.incomingPeak){
      const from=area===null?b.origin??shooter.pos:b.position;
      const x=from.x-victim.pos.x,z=victim.pos.z-from.z;
      const sector=Math.PI/8;
      const index=Math.round(Math.atan2(x,z)/sector);
      victim.hitTakenDir=x*x+z*z>.0001?(index===8?-8:index)*sector:null;
      victim.incomingPeak=actual;
    }
    victim.hitTakenAmount=(victim.hitTakenTick===this.tick?victim.hitTakenAmount:0)+actual;
    victim.hitTakenTick=this.tick;
    if(!friendly){
      if(!b.source&&!b.volley?.scored){shooter.hits++;if(b.volley)b.volley.scored=true}
      shooter.lastHit=this.tick;
      const prior=shooter.lastImpact?.tick===this.tick?shooter.lastImpact:null;
      const lethal=victim.hp<=eps,kill=lethal||!!prior?.kill;
      const broken=absorb>0&&victim.armor<=eps||!!prior?.broken;
      const crit=kill?(lethal&&head||prior?.kind==='headKill'):head||!!prior?.head;
      const armor=quant(absorb+(prior?.armor||0));
      const kind=kill?(crit?'headKill':'kill'):broken?'break':crit?'head':armor?'plate':'hit';
      const metres=prior?.kill&&!lethal?prior.distance:Math.round(distance);
      shooter.lastImpact={tick:this.tick,kind,amount:quant(actual+(prior?.amount||0)),head:crit,kill,broken,armor,distance:metres};
    }
    this.observer?.damage(b,victim,actual,head,victim.hp<=eps,absorb);
    if(victim.hp>eps)return;
    victim.hp=0;victim.deaths++;victim.respawn=this.rules.respawn;
    victim.controls.clear();victim.velocity.set(0,0,0);
    victim.reload=0;victim.clearKick();victim.mobility.reset();
    if(!friendly){
      shooter.kills++;if(head)shooter.headshots++;
      scoreTeamKill(this,this.mode,shooter.team);
    }
  }
  step(){
    if(this.disposed||this.end)return false;
    this.tick++;this.time=this.tick/this.hz;
    const dt=this.dt,active=this.active;active.length=0;
    for(const p of this.players.values()){
      if(p.hp<=0){
        p.respawn=Math.max(0,p.respawn-dt);
        if(p.respawn>eps)continue;
        this.spawn(p);
      }
      p.prepare(dt);active.push(p);
    }
    this.separate();
    this.observer?.beforeShots(active);
    // Everyone moves before any shot is generated, and every player's
    // eligible shot is committed before the first impact is resolved.
    for(const p of active){p.aimPose(dt);p.shoot();p.controls.next()}
    this.resolveRounds();
    this.observer?.afterShots(active);
    const result=advanceTeam(this,{mode:this.mode,dt,time:this.time,duration:this.duration,
      sites:this.field.sites,actors:active});
    if(result.ended){
      const {winner,red,blue,reason}=result;
      this.end=Object.freeze({winner,red,blue,reason});
    }
    return true;
  }
  visible(viewer,p){
    if(viewer.team===p.team)return true;
    if(viewer.hp<=0||p.hp<=0)return false;
    for(let j=2;j>=0;j--)if(exposed(this.field,viewer.eyePos,p,j))return true;
    return false;
  }
  snapshot(viewerId){
    const viewer=this.players.get(viewerId),actors=[],scoreboard=[];
    for(const p of this.players.values()){
      scoreboard.push({id:p.id,team:p.team,kills:p.kills,deaths:p.deaths,actor:p.actor});
      if(viewer&&viewer!==p&&this.visible(viewer,p))actors.push(actorState(p,false));
    }
    return {t:quant(this.time),tick:this.tick,hz:this.hz,map:this.map,mode:this.mode,duration:this.duration,
      points:this.points.map(quant),cap:this.cap,zone:this.zone,zoneIn:quant(this.zoneIn),
      contested:this.contested,zoneTeam:this.zoneTeam,end:this.end?{...this.end}:null,
      player:viewer?actorState(viewer,true):null,actors,scoreboard,explosions:this.explosions(viewer)};
  }
  dispose(keepField=false){
    if(this.disposed)return;
    this.disposed=true;this.players.clear();this.contact.player=null;
    this.blasts.length=this.active.length=this.rounds.length=this.pool.length=0;if(!keepField)this.field.dispose?.();
  }
}

