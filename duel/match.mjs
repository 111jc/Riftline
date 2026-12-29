import {Arena,actorState} from '../src/net/arena.js';
import {createServerField} from '../src/server-field.js';
import {weapons} from '../src/gun-data.js';
import {Driver,digest} from './sandbox.mjs';
import {courses,spawnAt} from './course.mjs';
import {Events,random,HZ,STEP,DELAY,MAX_ACCEL,MAX_RATE,round,pack} from './rules.mjs';
import {Seat} from './input.mjs';
import {train} from './practice.mjs';

const fmt='riftline.duel/1';
const duelRules={health:100,armor:75,physics:'flight',regen:false,destruction:false,penetration:false,respawn:6};
const cmp=(x,y,eps=1e-5)=>Math.abs(x-y)<=eps?-1:x>y?0:1;
export function verdict(players){
 const [a,b]=players;
 if((a.hp<=0)!==(b.hp<=0))return {winner:a.hp>0?0:1,reason:'击倒'};
 for(const [key,reason] of [['heldTime','控区时间'],['dealt','有效伤害']]){
  const winner=cmp(a[key],b[key]);
  if(winner!==-1)return {winner,reason};
 }
 return {winner:-1,reason:a.hp<=0?'同时击倒':'平局'};
}
function frame(t,pp){
 return {t,p:pp.map(p=>{
  const s=actorState(p,true);
  for(const k of ['hitTakenAmount','hitTakenTick','hitTakenDir','lastImpact','loadout','maxHp','maxArmor','kills','deaths','headshots','shots','hits','lastHit','lastShot','protection','respawn','velocity','stock','burst','auto','steady','breath','recoil','proneYaw','vault','climbHeight','climbYaw','climbReach','grabDistance','grabHeight'])delete s[k];
  s.active=p.equip.until>t;s.shield=round(p.equip.shield);s.score=round(p.heldTime);
  s.frag=p.equip.frag;s.smoke=p.equip.smoke;s.walk=round(p.walkTime,10000);
  return s;
 })};
}
function leg({map,field,pilots,course,index,side,gun,skill,seed,seconds,training,audit}){
 const ref=new Events(field);
 const a=ref.arena=new Arena({field,map,hz:HZ,teamSize:1,teamGoal:100,rules:duelRules,observer:ref,random:random(seed)});
 const bots=[];
 try{
  const players=pilots.map((pilot,i)=>{
   const p=a.join(i?'B':'A',{primary:gun,secondary:5,actor:skill});
   spawnAt(p,course,side^i);ref.reset(p);p.spreadRandom=random(seed);
   const bot=new Driver(pilot.code,seed);
   bots.push(bot);
   bot.next({...training[i],round:index+1,limit:seconds,primary:gun,operator:skill});
   return p;
  });
  const seats=players.map((p,i)=>new Seat(p,bots[i],seed));
  const frames=[frame(0,players)];
  const until=seconds*HZ;
  for(let i=0;i<until;i++){
   ref.t=i+1;
   // First capture BOTH views. Tactics may only be committed afterwards.
   for(let j=0;j<2;j++)seats[j].tick(ref,players[1-j],course.point);
   ref.commit();
   a.step();
   for(const p of players){
    const d=p.pos.distanceTo(course.point);
    if(p.hp>0&&d<=4)p.heldTime+=1/HZ;
   }
   const done=players.some(p=>p.hp<=0)||a.tick===until;
   if(a.tick%2===0||done)frames.push(frame(a.tick,players));
   if(done)break;
  }
  const result=verdict(players);
  const stats=players.map((p,j)=>{
   const log=seats[j].log;
   const shots=ref.events.filter(e=>e.type==='shot'&&e.by===p.id);
   const first=seats[j].firstSight;
   const spotted=log.find(e=>e[1].visible.length)?.[0]??null;
   return {damage:round(p.dealt),control:round(p.heldTime),shots:p.shots,hits:p.hits,hp:round(p.hp),armor:round(p.armor),
    firstSight:first,seenAt:spotted,firstShot:shots[0]?.t??null,skill:p.skillsUsed,items:p.utility,decisions:log.length,
    peakRate:round(seats[j].mouse.peak),peakAcceleration:round(seats[j].mouse.acc),audit:digest(JSON.stringify(log))};
  });
  if(audit)audit.push(seats.map(s=>s.log));
  return {index,side,gun,skill,seed,center:pack(course.point),frames,events:ref.events,ticks:a.tick,stats,...result};
 }finally{
  for(const b of bots)b.close();
  // The static field belongs to the match, not to this individual round.
  a.dispose(true);
 }
}
export function match(pilots,{map=4,seed=36028,pairs=3,seconds=18,guns=[43,1,0,4,43,0],skills=[0,2,1,4,3,5],audit,demo=false}={}){
 if(!Array.isArray(pilots)||pilots.length!==2||pilots.some(p=>typeof p.name!=='string'||!p.name.trim()||p.name.length>24))throw Error('需要两名有效选手');
 if(!Number.isInteger(pairs)||pairs<1||pairs>6||!Number.isInteger(seconds)||seconds<6||seconds>45||
  !Number.isInteger(seed)||seed<0||seed>4294967295||!Array.isArray(guns)||!guns.length||!Array.isArray(skills)||!skills.length||
  guns.some(g=>!Number.isInteger(g)||g===5||!weapons[g]||weapons[g].launcher)||
  skills.some(s=>!Number.isInteger(s)||s<0||s>5))throw Error('赛制参数无效');
 const field=createServerField(map);
 try{
  const list=courses(field,map),rounds=[],score=[0,0];
  const loadout=Array.from({length:pairs},(_,i)=>guns[i%guns.length]);
  const warm=pilots.map(p=>train(p.code,[...new Set([...loadout,5])]));
  const roster=pilots.map((p,i)=>({id:i?'B':'A',name:p.name,sha256:digest(p.code),training:warm[i]}));
  for(let i=0;i<=pairs;i++){
   const overtime=i===pairs;
   // Always play both sides of an extra pair. Never resolve a draw by
   // giving the opening spawn or the first iteration a sudden-death win.
   if(overtime&&score[0]!==score[1])break;
   for(let side=0;side<2;side++){
    const r=leg({map,field,pilots,course:list[i],index:rounds.length,side,gun:loadout[i%pairs],skill:skills[overtime?0:i%skills.length],
     seed:(seed+7919*i)>>>0,seconds,training:warm,audit});
    r.overtime=overtime;r.before=[...score];if(r.winner!==-1)score[r.winner]++;
    r.score=[...score];rounds.push(r);
   }
  }
  const totals=roster.map((_,j)=>rounds.reduce((s,r)=>{
   for(const key of Object.keys(s))s[key]=round(s[key]+r.stats[j][key]);return s;
  },{damage:0,control:0,hits:0,shots:0}));
  let winner=cmp(...score),reason=rounds.length>pairs*2?'换边加赛':'回合胜场';
  if(winner<0){winner=cmp(...totals.map(o=>o.damage));reason='累计有效伤害'}
  if(winner<0){winner=cmp(...totals.map(o=>o.control));reason='累计控区时间'}
  if(winner<0)reason=totals.every(o=>!o.shots&&!o.control)?'双方无有效参赛动作':'完全同分，需加赛';
  const result={format:fmt,demo:!!demo,map,arena:field.name,seed,roster,config:{hz:HZ,step:STEP,delay:DELAY,rate:MAX_RATE,accel:MAX_ACCEL,seconds,pairs,
   skills:rounds.filter(r=>!r.side&&!r.overtime).map(r=>r.skill),guns:loadout,rules:duelRules},rounds,score,winner,reason,totals};
  result.hash=digest(JSON.stringify(result));return result;
 }finally{field.dispose()}
}
