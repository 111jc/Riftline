import {createTeamState,scoreTeamKill,advanceTeam} from './team-rules.js';
import {supportsBots} from './room.js';
const aiGuns=[{velocity:745,penetration:.48,range:95},{velocity:665,penetration:.55,range:95},{velocity:870,penetration:.72,range:110}];
// Keep the existing AI classes, weapon families, health and damage. The
// mission outfit is cosmetic. No NPC gains the local player's active skill.
const uniforms=[[0,6,7,3,1,12,13,10],[2,8,5,14],[4,9,11]];
import * as T from 'three';
import {createEnemy,createZombie} from './operators.js';
import {shade} from './effects.js';
import {clamp,rand,ease,labels,modes} from './data.js';
import {Footprint,PatrolGrid,PatrolScheduler} from './navigation.js';
import {Outbreak} from './outbreak.js';
const v=new T.Vector3(),u=new T.Vector3(),eye=new T.Vector3(),dest=new T.Vector3(),temp=new T.Vector3(),line=new T.Vector3();
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const tactics=[
 {aim:.34,damage:.58,pace:1.28,range:31,alert:1.27,move:.81},
 {aim:.48,damage:1,pace:1,range:37,alert:1,move:1},
 {aim:.59,damage:1.14,pace:.84,range:43,alert:.76,move:1.14},
 {aim:.71,damage:1.28,pace:.69,range:54,alert:.53,move:1.29},
 {aim:.82,damage:1.39,pace:.56,range:64,alert:.36,move:1.47}
];
export class Director{
 constructor(game){
  this.g=game;this.foot=new Footprint(game.field);this.grid=new PatrolGrid(game.field,this.foot);
  // Render-only foot contacts query the current field, never write movement
  // or collision state. The small radius probes the sole's visible contact.
  this.visualGroundAt=(x,z,topY)=>this.g.field.floor(x,z,topY,.002);
  this.units=[];this.allies=[];this.actors=[];this.skill=tactics[game.level];
  this.wave=0;this.nextWave=0;this.defend=false;this.health=100;
  this.team=game.mode===4||game.mode===8;
  Object.assign(this,createTeamState(game.mode,game.profile.teamGoal));
  this.nav=[];this.lastDeath=-1;this.lastVictim='';
  this.blue=game.field.teams[0];this.red=game.field.teams[1];
  if(game.mode===5){this.horde=new Outbreak(this);return}
  const count=this.team?game.profile.teamSize:game.mode===2?10:supportsBots(game.mode)&&game.rules.bots?game.rules.bots:[9,12,15,18,21][game.level];
  for(let i=0;i<count;i++){
   const kind=i%4===2?1:i%5===3?2:0;
   const e=this.make(kind);
   if(this.team){
    this.spawn(e,this.red[i]);
    if(i<count-1)this.spawn(this.make(kind,1),this.blue[i+1]);
   }else if(game.mode!==2){
    const sites=game.field.enemies;
    const a=sites[Math.floor(i*sites.length/count)];
    this.spawn(e,a);
    if(i&&this.units.some(b=>b!==e&&b.pos.distanceTo(e.pos)<.7)){
     for(let n=0;n<16;n++){
      e.pos.set(a[0],0,a[1]);const angle=n*2.4;
      game.field.move(e.pos,Math.cos(angle)*1.63,Math.sin(angle)*1.63,.31,1.79,.41);
      if(this.actors.every(b=>b===e||b.pos.distanceTo(e.pos)>.86))break;
     }
     e.home.copy(e.pos);
    }
   }
  }
  if(this.team){
   game.pos.set(this.blue[0][0],0,this.blue[0][1]);game.protection=1.75;
   this.nav=[0,1,2,3,4].map(()=>new PatrolGrid(game.field,this.foot));
    this.patrol=new PatrolScheduler(this.nav);
  }
 }
 make(variant,team=0,zombie=false){
  const g=this.g,list=team?this.allies:this.units;
  const pool=uniforms[variant]||uniforms[0];
  const index=list.filter(e=>e.variant===variant).length+team*3;
  const model=zombie?createZombie(g.scene,variant):createEnemy(g.scene,variant,team,{
   actor:pool[index%pool.length],camera:g.camera,autoLOD:true,lod:'far'
  });
  const e={model,pos:model.root.position,variant,team,zombie,hp:0,kills:0,deaths:0,shade:shade(g.scene,1.4,1.1,.89),yaw:0,id:list.length,home:vec(),memory:vec(),intent:vec(),died:-99,respawn:0};
  e.shade.visible=model.root.visible=false;list.push(e);this.actors.push(e);return e;
 }
 spawn(e,point){
  const p=e.pos;
  p.set(point[0],0,point[1]);p.y=this.g.field.floor(p.x,p.z,.4,.3);e.home.copy(p);
  e.model.root.visible=e.shade.visible=true;
  const mult=((!this.team&&this.g.level>=2)?1.12:1)*(this.g.rules?.enemyHP??1);
  const hp=[92,155,82][e.variant]*mult;
  e.armor=e.maxArmor=[42,72,24][e.variant]*mult;e.fleshMax=hp-e.armor;
  e.prevHp=hp;e.cracked=-8;e.brace=e.flash=e.stagger=0;e.punch=1;e.feedbackUntil=-1;
  e.safety=this.team?1.2:0;e.memory.copy(p);e.intent.set(0,0,0);
  Object.assign(e,{hp,maxHp:hp,hit:0,death:0,shoot:0,seen:-10,alarm:0,los:false,spot:0,clock:rand(0,.13),
   dir:Math.random()<.5?-1:1,turn:rand(.55,1.7),yaw:e.team?0:Math.PI,fire:rand(.73,1.65)*this.skill.alert,
   burst:0,speed:0,aimPitch:0,stuck:0,attacking:false,target:null,attack:0,died:-99,strafeTime:0,respawn:0,nextGrenade:rand(6,11)});
  e.model.root.rotation.y=e.yaw;
  e.deferred=e.gaitDistance=e.stepX=e.stepZ=0;e.throwAt=null;e.model.resetGait?.();
 }
 get alive(){let n=0;for(let e of this.units)n+=e.hp>0;return n}
 startWave(){
  this.defend=true;this.wave++;this.nextWave=0;
  const g=this.g,site=g.sites[0].pos;
  const spots=g.field.enemies.filter(([x,z])=>Math.hypot(x-site.x,z-site.z)>15&&Math.hypot(x-site.x,z-site.z)<60).sort(()=>Math.random()-.5);
  const amount=Math.min(10,2+this.wave+g.level);
  for(let i=0;i<amount;i++)this.spawn(this.units[i],spots[i%spots.length]||g.field.enemies[i]);
  g.msg('第 '+this.wave+' / 3 波攻击  ·  保护中继终端');g.audio.play('ping');
 }
 noise(pos,range){
  for(const e of this.units)if(e.hp>0&&e.pos.distanceToSquared(pos)<range*range){e.alarm=Math.max(e.alarm,6);e.memory.copy(pos)}
 }
 safeSpot(team){
  const list=team?this.blue:this.red;
  let top=-Infinity,spot=list[0];
  for(const pt of list){
   temp.set(pt[0],0,pt[1]);let enemy=90,own=5;
   for(const e of this.actors)if(e.hp>0){
    const dist=temp.distanceTo(e.pos);if(e.team===team)own=Math.min(own,dist);else enemy=Math.min(enemy,dist)
   }
   if(!team)enemy=Math.min(enemy,temp.distanceTo(this.g.pos));
   const s=enemy+own*2+rand(0,2);if(s>top){top=s;spot=pt}
  }
  return spot;
 }
 score(team,source){
  scoreTeamKill(this,this.g.mode,team);
  if(source)this.lastVictim=source;
  this.lastDeath=this.g.time;
 }
 playerDown(friendly=false){
  if(this.g.respawn>0)return;
  if(!friendly)this.score(0,'干员阵亡');this.g.respawn=this.g.rules.respawn;this.g.stats.deaths++;
  this.g.audio.play('hurt');
 }
 damage(e,dmg,head=false,contact=null,direction=null,author=null){
  if(!e||e.hp<=0||e.safety>0)return;
  const friendly=(author?.team??1)===e.team;
  if(friendly){
   if(!this.g.rules?.friendly)return;
   dmg*=this.g.rules.friendly;
   if(!author)this.g.msg('注意友军  ·  误伤队友',1.3)
  }
  const g=this.g,prior=e.armor,actual=Math.min(dmg,e.hp);
  e.prevHp=e.hp;e.hitDelay=g.time+.29;e.hp=Math.max(0,e.hp-dmg);e.armor=Math.max(0,prior-dmg);e.hit=1;e.alarm=11;e.spot=2;
  const broken=prior>0&&e.armor===0;
  if(broken)e.cracked=g.time;
  if(!author&&!friendly)g.markHit(e,head,actual,prior>0,broken,contact,direction);
  else if(contact)g.fx.strike(contact,direction,prior?'plate':'hit');
  if(e.hp<=0){
   e.deaths=(e.deaths||0)+1;
   if(!friendly&&author?.id!=null)author.kills=(author.kills||0)+1;
   e.hp=0;e.death=.001;e.died=g.time;e.shoot=0;e.target=null;
   if(this.team){e.respawn=g.rules.respawn===.85?rand(1,1.6):g.rules.respawn;if(!friendly)this.score(e.team?0:1,e.team?'队友阵亡':'红队减员')}
   if(!author&&!friendly){
    g.stats.kills++;if(head)g.stats.heads++;
    if(g.mode!==3)g.stats.bounty+=e.zombie?(head?4:2):(head?18:12);
   }
  }
 }
 clearPath(a,b){
  line.copy(b).sub(a);const len=line.length();
  return !this.g.smoke.blocks(a,b)&&!this.g.cover(a,line.normalize(),len-.18);
 }
 acquire(e,person,defend){
  const g=this.g,sk=e.team?tactics[1]:this.skill;
  let best=(e.variant===2?sk.range*1.42:sk.range)+(e.alarm>0?14:0),victim=null;
  if(!e.team&&!g.respawn&&g.protection<=0){
   const d=eye.distanceTo(person);
   if(d<best&&this.clearPath(eye,person)){victim=g;best=d*(this.team&&g.level<=1?1.22:.93)}
  }
  if(this.team){
   const other=e.team?this.units:this.allies;
   for(const unit of other){
    if(unit.hp<=0||unit.safety>0)continue;
    temp.copy(unit.pos).y+=1.18;const distance=eye.distanceTo(temp);
    if(distance<best&&this.clearPath(eye,temp)){best=distance;victim=unit}
   }
  }
  if(defend&&best>13){
   temp.copy(g.sites[0].pos).y+=1.25;
   if(eye.distanceTo(temp)<sk.range&&this.clearPath(eye,temp))victim=g.sites[0];
  }
  if(victim){
   e.alarm=8;
   if(victim!==e.target)e.fire=Math.max(e.fire,rand(.53,1.03)*sk.alert);
   e.memory.copy(victim.pos);e.seen=g.time;
  }else e.burst=0;
  e.los=!!victim;e.target=victim;e.clock=rand(.075,.142)*Math.max(.66,sk.alert);
 }
 fire(e,aiming,d){
  const g=this.g,pos=e.pos,level=e.team?1:g.level,target=e.target,sk=tactics[level];
  const muzzle=e.model.getMuzzle();e.shoot=1;e.spot=Math.max(1.45,e.spot);e.safety=0;
  g.fx.muzzle(muzzle,e.model);g.audio.play('enemy',[0,4,2][e.variant],pos,g.camera.position,g.yaw);
  const mobility=target===g?(g.slide>0?.49:g.sprinting?.7:g.car?1.22:1):1;
  const chance=clamp((sk.aim+(e.variant===2?.12:0))*(1-clamp((d-8)/(90+level*11),0,.52))*mobility,.09,.91);
  const hit=Math.random()<chance;
  const end=aiming.clone();
  if(!hit)end.add(vec(rand(.49,1.85)*e.dir,rand(-1.36,1.22),rand(-1.3,1.3)));
  const dir=end.clone().sub(muzzle),dist=dir.length();dir.normalize();
  const amount=[8.4,9.5,19][e.variant]*sk.damage;
  g.ballistics.launch(muzzle,dir,muzzle,aiGuns[e.variant],amount,0,false,e);
  if(--e.burst<=0)e.fire=rand(1.05,1.91)*(e.variant===2?1.64:1)*sk.pace;
  else e.fire=rand(.133,.215)*(level>=3?.79:1);
 }
 moveUnit(e,drive,dt){
  const p=e.pos,g=this.g;
  for(const other of this.actors)if(other!==e&&other.hp>0){
   let x=p.x-other.pos.x,z=p.z-other.pos.z,r=x*x+z*z;
   if(r<1.54){
    if(r<.001){drive.x+=Math.sin(e.id*7+1)*1.9;drive.z+=Math.cos(e.id*7+1)*1.9}
    else{const w=(e.zombie?.94:1.52)/(r+.14);drive.x+=x*w;drive.z+=z*w}
   }
  }
  if(e.brace>0)drive.multiplyScalar(e.zombie?.58:.43);
  const x=p.x,z=p.z;
  g.field.move(p,drive.x*dt,drive.z*dt,.305,1.79,.44);
  p.y=Math.max(g.field.floor(p.x,p.z,p.y+.04,.3),p.y-dt*7);
  const distance=Math.hypot(p.x-x,p.z-z);
  // Accumulate the realised path across bounded physics slices and LOD
  // skips. The desired speed can be nonzero while the feet are blocked.
  e.gaitDistance+=distance;
  e.stepX=(e.stepX||0)+p.x-x;e.stepZ=(e.stepZ||0)+p.z-z;
  e.stuck=distance<.18*dt&&drive.lengthSq()>.4?e.stuck+dt:0;
  e.speed=ease(e.speed,clamp(distance/(dt*3.6)),10,dt);
  if((!e.team||g.rules.friendly)&&g.car&&Math.abs(g.car.speed)>4&&p.distanceTo(g.car.pos)<g.car.radius+.61)this.damage(e,210);
 }
 present(e,dt){
  const p=e.pos,g=this.g;
  e.shade.position.set(p.x,p.y+.042,p.z);
  if(e.hp<=0)e.death=Math.min(1,e.death+dt*1.56);
  const dist=g.camera.position.distanceToSquared(p);
  e.shade.visible=dist<1400;
  // Keep simulation full-rate and stagger distant skeletal poses.
  e.deferred=(e.deferred||0)+dt;
  if(g.deferPose)return;
  if(e.hp>0&&!e.hit&&!e.shoot&&!e.attack&&e.throwAt==null&&dist>900&&g.ads<.5){
   const far=dist>2600,moving=e.gaitDistance>.0005;
   const interval=moving?(far?.061:.033):(far?.116:.071);
   if(e.deferred<interval&&e.gaitDistance<(far?.116:.069))return;
  }
  const c=Math.cos(e.yaw),s=Math.sin(e.yaw),dx=e.stepX||0,dz=e.stepZ||0,d=Math.hypot(dx,dz);
  const v=e.presentation??={};
  Object.assign(v,{time:g.time,speed:e.speed,travel:e.gaitDistance,groundAt:this.visualGroundAt,aiming:e.los,
   shoot:e.shoot,hit:e.hit*e.punch,stagger:e.stagger,death:e.death,aimPitch:e.aimPitch,attack:e.attack||0});
  if(!e.zombie){
   if(e.hp<=0)e.throwAt=null;
   v.physical=v.armed=true;
   if(d>.00001){v.forward=-(dx*s+dz*c)/d;v.strafe=(dx*c-dz*s)/d}
   else if(!e.speed)v.forward=v.strafe=0;
   v.throwType='frag';v.throwProgress=e.throwAt==null?0:clamp((g.time-e.throwAt)/2,.0001,1);
  }
  e.model.update(e.deferred,v);
  if(e.throwAt!=null){
   if(v.throwProgress>=.538&&!e.thrown){e.thrown=true;g.enemyGrenade(e,e.throwGoal)}
   if(v.throwProgress>=1)e.throwAt=null;
  }
  e.deferred=e.gaitDistance=e.stepX=e.stepZ=0;
 }
 prepare(e,dt){
  e.hit=Math.max(0,e.hit-dt*5);e.shoot=Math.max(0,e.shoot-dt*9);
  e.spot=Math.max(0,e.spot-dt);e.safety=Math.max(0,e.safety-dt);
  e.clock-=dt;e.fire-=dt;e.alarm=Math.max(0,e.alarm-dt);e.turn-=dt;e.brace=Math.max(0,e.brace-dt);
 }
 update(dt){
  if(this.horde){this.horde.update(dt);return}
  const g=this.g,t=g.time,base=g.sites[0].pos,person=g.targetPos();
  const securing=g.op?.securing;
  const goal=securing?g.sites[g.op.target].pos:this.defend?base:person;
  if(!this.team)this.grid.update(goal,dt);
  else if(g.mode===8)this.nav[this.zone].update(g.sites[this.zone].pos,dt);
  else{
   const targets=this.patrol.targets;
   targets.fill(null);
   // Team deathmatch begins on three lanes, then switches to pursuit.
   // The general player-following field is never queried by team agents.
   if(t<=19)for(let i=0;i<3;i++)targets[i]=g.sites[i].pos;
   for(let side=0;side<2;side++){
    if(t<=19&&!this.nav[3+side].used)continue;
    const foes=side?this.units:this.allies;
    const focus=foes.find(e=>e.hp>0);
    targets[3+side]=focus?.pos||person;
   }
   this.patrol.update(dt);
  }
  for(const e of this.actors){
   if(!e.model.root.visible)continue;
   this.prepare(e,dt);
   const p=e.pos;
   if(e.hp<=0){
    if(this.team&&t-e.died>e.respawn){this.spawn(e,this.safeSpot(e.team));continue}
    if(t-e.died>6){
     if(g.mode===3){this.spawn(e,g.field.enemies[e.id%g.field.enemies.length]);continue}
     e.model.root.visible=e.shade.visible=false;continue;
    }
    this.present(e,dt);continue;
   }
   const skill=e.team?tactics[1]:this.skill,master=!e.team&&g.level>=3;
   eye.copy(p).y+=1.57;
   if(e.clock<=0)this.acquire(e,person,this.defend);
   if(e.target&&(e.target.hp<=0||e.target===g&&g.protection>0)){e.los=false;e.target=null;e.clock=0}
   if(e.turn<=0){e.dir*=-1;e.turn=master?rand(.65,1.52):rand(1.47,3.65)}
   if(e.target===g)dest.copy(person);
   else if(e.target)dest.copy(e.target.pos).y+=1.21;
   else dest.copy(goal);
   // A cloud can open between two target-acquisition pulses. Check it
   // before firing another shot from an already queued burst.
   if(e.los&&g.smoke.fields?.length&&g.smoke.blocks(eye,dest)){
    e.los=false;e.target=null;e.burst=0;e.clock=0;
   }
   v.copy(dest).sub(eye);
   const d=v.length();v.normalize();
   e.aimPitch=e.los?Math.asin(clamp(v.y,-1,1)):0;
   u.set(0,0,0);
   if(e.los){
    if(e.fire<=0&&e.throwAt==null&&t>(this.team?1.32:master?1.85:3.2)&&!e.brace){
     if(!e.burst)e.burst=e.variant===2?1:e.variant===1?5:master?4:3;
     this.fire(e,dest,d);
    }
    const rangeTarget=e.target===g.sites[0]?9:e.variant===2?27:master?9:13;
    const walk=d>rangeTarget+5?1:d<6?-.47:0;
    const side=e.dir*(master?.92:.55);
    u.set(v.x*walk-v.z*side,0,v.z*walk+v.x*side).multiplyScalar((e.burst&&!master?.62:e.variant===2?.83:1.61)*skill.move);
    if(master&&e.target===g&&e.variant===0&&d>9&&d<24&&t>e.nextGrenade&&t>(this.grenadeAfter||0)){
     e.throwAt=t;e.throwGoal=person.clone();e.thrown=false;e.burst=0;
     e.nextGrenade=t+16;this.grenadeAfter=t+(g.level===4?6.8:10.5);
    }
   }
   const mustPush=securing&&g.mode===7&&(e.id%3!==0||this.alive<3);
   if(mustPush||this.team&&(!e.los||g.mode===8&&e.id%3===0&&p.distanceTo(g.sites[this.zone].pos)>4)){
    const lane=(e.id+(e.team?1:0))%3;
    let route=mustPush?this.grid:g.mode===8?this.nav[this.zone]:this.nav[lane];
    if(!mustPush&&g.mode===4&&(p.distanceTo(g.sites[lane].pos)<6||e.hunting>t||t>19)){
     e.hunting=t+5;route=this.nav[3+e.team];
    }
    if(!route.steer(p,u))u.set(v.x,0,v.z).normalize();
    if(mustPush&&p.distanceTo(goal)<1.6)u.set(0,0,0);
    u.multiplyScalar((e.los?2.4:3.8)*skill.move);
   }else if(!e.los){
    if(e.alarm>0||this.defend||securing||g.mode===1&&this.alive<4){
     if(!this.grid.steer(p,u))u.set(v.x,0,v.z).normalize();
     if(master&&e.id%2&&p.distanceTo(person)<19){
      const offset=u.clone().applyAxisAngle(temp.set(0,1,0),e.dir*.58);
      if(!g.field.ray(eye,offset,2))u.copy(offset)
     }
     u.multiplyScalar((this.defend?3.85:2.91)*skill.move);
    }else{
     const a=e.id*1.93+t*.39;
     u.set(e.home.x+Math.cos(a)*2.6-p.x,0,e.home.z+Math.sin(a)*2.5-p.z).clampLength(0,master?1.7:.85);
    }
   }
   if(!e.los&&!e.team&&!mustPush)g.skill?.divert?.(e,u);
   if(e.stuck>.5){u.applyAxisAngle(temp.set(0,1,0),e.dir*1.35);if(e.stuck>1.05){e.dir*=-1;e.stuck=0}}
   const yaw=e.los?Math.atan2(-v.x,-v.z):Math.atan2(-u.x,-u.z);
   e.yaw+=Math.atan2(Math.sin(yaw-e.yaw),Math.cos(yaw-e.yaw))*Math.min(1,dt*(master?14:9));
   e.model.root.rotation.y=e.yaw;
   this.moveUnit(e,u,dt);this.present(e,dt)
  }
  if(this.team)this.updateScore(dt);
  if(g.mode===1&&!this.alive)g.finish(true,'区域已肃清');
  if(this.defend){
   if(this.health<=0)g.finish(false,'中继终端被摧毁');
   if(!this.alive){
    if(this.wave===3)g.finish(true,'中继终端安全');
    else if(!this.nextWave){this.nextWave=t+7;g.msg('区域安全  ·  7 秒后下一波')}
    else if(t>=this.nextWave)this.startWave();
   }
  }
 }
 updateScore(dt){
  const g=this.g;
  const result=advanceTeam(this,{mode:g.mode,dt,time:g.time,duration:g.duration,sites:g.sites,actors:this.actors,player:g});
  if(result.rotated){g.msg('热点转移至 '+labels[this.zone]);g.audio.play('ping')}
  if(result.ended){
   const {winner,red,blue}=result;
   g.finish(winner===1,(winner<0?'双方战平':winner===1?'蓝队获胜':'红队获胜')+'　'+blue+' ∶ '+red);
  }
 }
 dispose(){for(let e of this.actors){e.model.dispose();e.shade.geometry.dispose();e.shade.material.dispose()}}
}
