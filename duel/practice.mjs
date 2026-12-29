import {Vector3} from 'three';
import {buildPhysics} from '../src/field-physics.js';
import {Arena} from '../src/net/arena.js';
import {operatorSkills} from '../src/operator-skill-data.js';
import {Driver} from './sandbox.mjs';
import {Seat} from './input.mjs';
import {random,HZ,DELAY,STEP,round,pack,Events,deg} from './rules.mjs';
// A real firing lane: bullets collide with the paper at 22 m. Only the
// printed group, the participant's own reticle, and range feedback leave it.
function lane(){
 const field=buildPhysics(60,()=>0);
 field.teams=[[[0,0]],[[0,-14]]];field.sites=[[0,-10]];
 field.add(0,4,-22.1,22,9,.2,'concrete');
 const events=new Events(field);
 const a=events.arena=new Arena({field,hz:HZ,teamSize:1,observer:events,random:random(417)});
 return [a,events];
}
function paper(primary,seed){
 const [a,events]=lane(),p=a.join('A',{primary,secondary:5});
 events.reset(p);p.spreadRandom=random(seed);
 const samples=[];
 const duration=4*HZ;
 for(let t=0;t<duration;t++){
  events.t=t+1;
  a.input(p.id,{yaw:0,pitch:0,ads:true,fire:t>=30&&t<170&&(p.gun.auto||t%12===6)});
  a.step();
  if(t%STEP===0)samples.push([t,round(p.kick.drift*deg,20),round(p.kick.rise*deg,20),p.shots]);
 }
 const holes=events.events.filter(e=>e.type==='shot'&&e.b&&Math.abs(e.b[2]+22)<.05).map(e=>[e.t,round(-Math.atan2(e.b[0],22)*deg,20),round(Math.atan2(e.b[1]-1.62,22)*deg,20)]);
 const result={gun:primary,name:p.gun.name,mag:p.gun.mag,samples,holes};a.dispose();return result;
}
export function train(code,guns,seed=823){
 const report={phase:'briefing',hz:HZ,delay:DELAY,step:STEP,range:22,paper:[],skills:[],trials:[]};
 const bot=new Driver(code,seed);
 try{
  for(const gun of guns)report.paper.push(paper(gun,seed));
  bot.next(report);
  // Every pilot receives the same six live ability drills with an inert
  // target and equal simulated time. No checkpoint contains a live rival.
  for(let actor=0;actor<6;actor++){
   const [a,world]=lane(),gun=guns[actor%guns.length];
   const p=a.join('A',{primary:gun,actor}),q=a.join('B',{primary:gun,actor});
   world.reset(p);world.reset(q);p.protection=q.protection=0;
   if(actor===1)p.hp=60;
   const seat=new Seat(p,{next:s=>bot.next({...s,phase:'practice'})},seed);
   for(let i=0;i<4*HZ;i++){
    world.t=i+1;
    if(p.hp>0)seat.tick(world,q,new Vector3(0,0,-10));
    world.commit();
    if(q.hp<=0)q.respawn=10;
    if(p.hp<=0)p.respawn=10;
    if(actor===2&&i===60)world.arena.damage({author:q,weapon:{damage:50,range:32},origin:q.eyePos},p,false,14);
    a.step();
   }
   report.skills.push({id:actor,name:operatorSkills[actor].name,used:p.skillsUsed===1,
    hp:Math.ceil(p.hp),armor:Math.ceil(p.armor),time:4,smoke:world.clouds.length,shots:p.shots,hits:p.hits,damage:round(p.dealt),gun});
   a.dispose();
  }
  // One more fixed-time practice magazine per gun. Return actual group
  // centres for the player to adapt its final control law before lock-in.
  for(const primary of guns){
   const [a,world]=lane(),p=a.join('A',{primary});world.reset(p);
   const seat=new Seat(p,{next:s=>bot.next({...s,phase:'paper'})},seed);
   for(let i=0;i<4*HZ;i++){world.t=i+1;seat.tick(world,null,new Vector3(0,0,-22));world.commit();a.step()}
   const hits=world.events.filter(e=>e.type==='shot'&&e.b&&Math.abs(e.b[2]+22)<.05);
   report.trials.push({gun:primary,shots:p.shots,holes:hits.map(e=>[e.t,...pack(new Vector3(e.b[0],e.b[1]-1.62,0)).slice(0,2)])});
   a.dispose();
  }
  report.seconds=4*(6+2*guns.length);
  report.calls=bot.calls;
  return report;
 }finally{bot.close()}
}
