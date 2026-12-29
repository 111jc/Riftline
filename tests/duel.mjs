import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3} from 'three';
import {Arena} from '../src/net/arena.js';
import {buildPhysics} from '../src/field-physics.js';
import {shapeCloud} from '../src/smoke-logic.js';
import {createServerField} from '../src/server-field.js';
import {Driver,digest} from '../duel/sandbox.mjs';
import {match,verdict} from '../duel/match.mjs';
import {Mouse,Seat} from '../duel/input.mjs';
import {DELAY,HZ,STEP,MAX_RATE,MAX_ACCEL,observe,Events,deg,wrap,random} from '../duel/rules.mjs';
import {courses} from '../duel/course.mjs';
import {timeline,sample,cameraPlan} from '../duel/studio/timeline.js';
const players=['falcon','bastion'].map(name=>({name,code:readFileSync('duel/players/'+name+'.js','utf8')}));
const V=(x,y,z)=>new Vector3(x,y,z);
function lane(){
 const f=buildPhysics(50,()=>0);f.teams=[[[0,0]],[[0,-12]]];f.sites=[[0,-6]];
 const events=new Events(f),a=events.arena=new Arena({field:f,hz:HZ,teamSize:1,observer:events});
 const p=a.join('A'),q=a.join('B');
 for(const s of [p,q]){events.reset(s);s.protection=0}
 return {events,a,p,q,f};
}
{
 const {events:w,a,p,q,f}=lane();
 const all=observe(w,p,q);
 assert.equal(all.length,3);assert.deepEqual(Object.keys(all[0]),['part','x','y','range']);
 p.yaw=Math.PI;assert.deepEqual(observe(w,p,q),[]);
 p.yaw=1.03;p.ads=1;assert.deepEqual(observe(w,p,q),[]);
 p.ads=0;p.yaw=0;
 w.smoke(V(0,0,-6));const c=w.clouds[0];c.age=2;shapeCloud(c);
 assert.deepEqual(observe(w,p,q),[]);w.clouds.length=0;
 f.add(0,.73,-6,10,1.46,.4);
 assert.deepEqual(observe(w,p,q).map(x=>x.part),['head']);
 f.add(0,2,-6,10,2,.4);
 assert.deepEqual(observe(w,p,q),[]);
 const seat=new Seat(p,{next(s){
   assert(!('pos' in s)&&!('opponent' in s)&&!s.visible.length);
   return {ads:true,fire:true};
 }},1);
 for(let t=0;t<60;t++){
  w.t=t+1;seat.tick(w,q,V(0,0,-6));a.step();
  if(t<DELAY)assert.equal(p.shots,0);
 }
 assert(p.shots>0);assert.equal(q.hp,100);assert.equal(q.armor,75);
 assert.equal(seat.log[0][0],DELAY);a.dispose();
}
{
 const {events:w,a,p,q}=lane();const log=[];
 const s=new Seat(p,{next(v){log.push(v);return {fire:!!v.visible.length}}},2);
 for(let t=0;t<=DELAY+3;t++){
  w.t=t+1;
  if(t===STEP)q.pos.z=q.eyePos.z=12;
  s.tick(w,q,V(0,0,-5));a.step();
  if(t<DELAY)assert.equal(p.shots,0);
 }
 assert.equal(p.lastShot,DELAY+1);assert(log[0].visible.length&&!log[1].visible.length);
 assert.equal(log[0].time,0);assert.equal(log[1].time,.05);
 while(a.tick%STEP)a.step();const bad=new Seat(p,{next:()=>({hp:999})},1);assert.throws(()=>bad.tick(w,q,V(0,0,0)),/非法/);
 a.dispose();
}
{
 const m=new Mouse(),rng=random(42);
 for(let i=0;i<10000;i++){
  const y=m.yaw,p=m.pitch;
  m.move(i%11?{}:{yaw:rng()*720-360,pitch:rng()*220-110});
  assert(Math.hypot(wrap(y-m.yaw),p-m.pitch)*HZ*deg<=MAX_RATE+1e-6);
  assert(m.peak<=MAX_RATE+1e-6);assert(m.acc<=MAX_ACCEL+1e-6);
 }
}
{
 const d=new Driver('function think(s){return {safe:[typeof fetch,typeof Date,typeof process,typeof require,typeof performance,typeof WebAssembly,typeof window,typeof globalThis.arena],v:Math.random()}}');
 const result=d.next({});assert(result.safe.every(x=>x==='undefined'));d.close();
 for(const code of ['function think(){for(;;){}}','function think(){return {blob:"a".repeat(1100)}}','function think(){throw "stop"}']){
  const bot=new Driver(code);try{assert.throws(()=>bot.next({}))}finally{bot.close()}
 }
 assert.throws(()=>new Driver('while(true){}'));
 assert.throws(()=>new Driver('x'.repeat(65537)));
}
{
 const a={hp:0,dealt:175,heldTime:1},b={...a};
 assert.equal(verdict([a,b]).winner,-1);
 b.hp=1;assert.equal(verdict([a,b]).winner,1);
 a.hp=1;a.heldTime=2;assert.equal(verdict([a,b]).winner,0);
 const idle={code:'function think(){return {}}'};
 const draw=match([{name:'x',...idle},{name:'y',...idle}],{map:2,pairs:1,seconds:6});
 assert.equal(draw.rounds.length,4);assert.equal(draw.winner,-1);assert(draw.rounds.every(r=>r.ticks===360));
}
const opt={pairs:6,map:1};const audit=[];
const m=match(players,{...opt,audit}),second=match(players,opt);
assert.equal(m.hash,second.hash);assert.deepEqual(m,second);
const {hash,...raw}=m;assert.equal(hash,digest(JSON.stringify(raw)));
assert(m.roster.every(p=>p.training.skills.length===6&&p.training.skills.every(d=>d.used)&&p.training.paper.every(g=>g.holes.length>=3)));
assert.equal(m.roster[0].training.calls,m.roster[1].training.calls);
const tl=timeline(m);
for(const r of m.rounds){
 const other=m.rounds[r.index^1];
 assert.equal(other.seed,r.seed);assert.equal(other.gun,r.gun);
 assert.deepEqual(other.frames[0].p[0].pos,r.frames[0].p[1].pos);
 for(const [j,s] of r.stats.entries()){
  assert(s.hits<=s.shots);
  assert(s.peakRate<=MAX_RATE+.001&&s.peakAcceleration<=MAX_ACCEL+.001);
  if(s.seenAt!=null)assert.equal(s.seenAt-s.firstSight,DELAY);
  const rows=audit[r.index][j];assert.equal(digest(JSON.stringify(rows)),s.audit);
  for(const [tick,sense] of rows)assert(Math.abs(tick-sense.time*HZ-DELAY)<.05);
 }
 for(const hit of r.events.filter(e=>e.type==='hit'&&e.kill)){
  const path=r.events.find(e=>e.id===hit.id&&['beam','throw','shot'].includes(e.type));
  assert(path);assert.equal(path.end,hit.t);
  if(hit.source==='bullet'){assert.equal(path.contact,hit.to);assert.equal(path.flight.length,hit.t-path.t)}
 }
 const t=tl.rounds[r.index];
 for(let j=0;j<=r.ticks;j++){
  const state=sample(tl,t.live+j/HZ);
  assert(state.p.every(s=>Number.isFinite(s.yaw)&&Number.isFinite(s.pitch)&&s.eyePos.every(Number.isFinite)));
 }
 if(t.kills.length)assert.equal(cameraPlan(sample(tl,t.finish+.05)).mode,'trace');
}
assert.equal(sample(tl,tl.total).r.index,m.rounds.length-1);
assert(m.rounds.some(r=>r.frames.some(f=>f.p.some(p=>p.slide))));
assert(m.rounds.some(r=>r.frames.some(f=>f.p.some(p=>Math.abs(p.lean)>.3))));
for(const k of ['cloud','throw','blast','skill','beam','shock'])assert(m.rounds.some(r=>r.events.some(e=>e.type===k)),k);
for(let i=0;i<8;i++){
 const f=createServerField(i);assert.equal(courses(f,i).length,7);
 for(const course of courses(f,i))for(const p of course.ends){
  const dest=p.clone();f.move(dest,course.point.x-p.x,course.point.z-p.z,.32,1.82,.39);
  assert(dest.distanceTo(course.point)<.46);
 }
 f.dispose();
}
console.log('PASS: bounded player VMs, latency, FOV, cover, smoke, control limits, 8 maps, 6 training drills, mirrored draw, exact replay, kill paths',m.score,m.hash);
