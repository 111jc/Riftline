// Fixed-clock, in-memory simulation. No rendering, transport or device input.
import assert from 'node:assert/strict';
import {Arena} from '../src/net/arena.js';
import {encodeKeys} from '../src/input-bits.js';
import {buildPhysics} from '../src/field-physics.js';
import {createServerField} from '../src/server-field.js';
import {weapons} from '../src/gun-data.js';

const bits=(...list)=>encodeKeys({down:k=>list.includes(k)},'down');
const base={yaw:0,pitch:0,keys:0,tap:0,ads:false,fire:false};
const send=(a,id,patch={})=>a.input(id,{...base,...patch});
const step=(a,n=1)=>{for(let i=0;i<n;i++)a.step()};
const near=(x,y,d=.0001)=>assert.ok(Math.abs(x-y)<d,x+' != '+y);
function field(){
 const f=buildPhysics(55,()=> 'dirt');
 return Object.assign(f,{bound:55,teams:[[[0,6],[9,6],[16,6],[24,6]],[[0,-6],[9,-6],[16,-6],[24,-6]]],
   sites:[[0,0],[14,0],[28,0]],dispose(){this.boxes.length=0}});
}
function arena({rules={},...opts}={}){
 return new Arena({field:field(),map:0,mode:4,teamSize:4,teamGoal:40,hz:30,random:()=>0,...opts,
   rules:{armor:0,health:100,regen:false,physics:'instant',...rules}});
}
function pair(a,loadout={}){
 const b=a.join('blue',loadout),r=a.join('red');
 b.spawn(0,6);r.spawn(0,-6);b.protection=r.protection=0;
 return [b,r];
}
function update(a,steps,id,patch){
 for(let t=0;t<steps;t++){assert.ok(send(a,id,patch));a.step()}
}
for(const bad of [{map:-1},{map:8},{mode:5},{mode:0},{hz:0},{hz:NaN},{teamSize:9},{teamGoal:0}])
 assert.throws(()=>arena(bad));
assert.throws(()=>new Arena({map:0}));
{
 // The direct simulation clamps out-of-range cosmetics. V4 keeps 8 as a
 // distinct valid outfit and moves the first invalid index to 15.
 const a=arena({teamSize:2}),b=a.join('a',{actor:15,primary:-1,secondary:9999,team:0,pos:[10,20,30],hp:9999});
 assert.equal(b.team,1);assert.equal(b.weapon,0);assert.equal(b.hp,100);assert.equal(b.actor,14);
 const check=arena(),valid=check.join('eighth',{actor:8});
 assert.equal(valid.actor,8);assert.equal(check.snapshot(valid.id).player.actor,8);check.dispose();
 assert.deepEqual(b.pos.toArray(),[0,0,6]);
 assert.equal(a.join('a'),null);assert.equal(a.join('bad id'),null);
 for(const [name,team] of [['b',0],['c',1],['d',0]])assert.equal(a.join(name).team,team);
 assert.equal(a.join('extra'),null);assert.equal(a.leave('b'),true);assert.equal(a.leave('b'),false);
 assert.equal(a.join('extra').team,0);assert.equal(a.input('b',base),false);
 const self=a.snapshot('a');self.player.pos[0]=800;self.points[0]=500;self.player.loadout[0]=7;
 assert.equal(b.pos.x,0);assert.equal(b.weapon,0);assert.deepEqual(a.points,[0,0]);
 assert.deepEqual(a.snapshot('spectator').actors,[]);assert.equal(a.snapshot('spectator').player,null);
 assert.ok(a.snapshot('spectator').scoreboard.every(e=>!('pos' in e)&&!('yaw' in e)));
 for(const item of [{yaw:NaN},{pitch:Infinity},{keys:2**33},{tap:.001},{fire:'yes'},{ads:{}},{wheel:NaN}])
  assert.equal(send(a,'a',item),false);
 assert.ok(send(a,'a',{yaw:900,pitch:42,extraKeys:0,extraTap:0}));step(a);
 assert.ok(Math.abs(b.yaw)<=Math.PI&&b.pitch===1.46);
 a.dispose();a.dispose();assert.equal(a.players.size,0);assert.equal(a.join('z'),null);assert.equal(a.step(),false);
}
{
 const a=arena(),p=a.join('runner');
 const scam={keys:bits('KeyD','KeyW','ShiftLeft'),pos:[300,80,-599],velocity:[400,90,100],speed:200,
  hp:90000,armor:1e9,team:0,shots:1e9,ammo:1e9,move:99999,hit:'someone',interval:.00001,dt:1e6,points:[2,3]};
 for(let i=0;i<1800;i++)assert.ok(send(a,p.id,scam));
 assert.equal(a.tick,0);assert.deepEqual(p.pos.toArray(),[0,0,6]);
 step(a);assert.equal(a.tick,1);assert.ok(p.pos.x>0&&p.pos.x<.23);
 update(a,29,p.id,scam);
 assert.ok(p.pos.distanceTo({x:0,y:0,z:6})<7.91);assert.equal(p.hp,100);assert.equal(p.armor,0);
 assert.equal(p.ammo,30);assert.equal(p.shots,0);assert.equal(p.team,1);
 assert.deepEqual(a.points,[0,0]);assert.ok(p.grounded);
 send(a,p.id,{tap:bits('Space')});step(a);assert.ok(!p.grounded&&p.pos.y>0);
 let y=0;for(let i=0;i<30;i++){step(a);y=Math.max(y,p.pos.y)}
 assert.ok(y>.85&&y<1.31&&p.grounded&&p.pos.y===0);
 send(a,p.id,{tap:bits('KeyZ')});step(a,15);assert.ok(p.prone>.98&&p.eye<.49);
 send(a,p.id,{tap:bits('KeyC')});step(a,15);assert.ok(p.prone===0&&p.eye>1.5);
 a.dispose();
}
for(const hz of [20,30,60,120]){
 const lost=arena({hz}),p=lost.join('lost');
 send(lost,p.id,{keys:bits('KeyW'),fire:true,yaw:.58,pitch:.42});step(lost,hz*2);
 assert.ok(p.shots>0&&p.shots<=4,'connection loss must release fire');
 assert.ok(p.pos.distanceTo({x:0,y:0,z:6})<1.56,'connection loss must release movement');
 near(p.yaw,.58);near(p.pitch,.42);
 const shots=p.shots,position=p.pos.clone();step(lost,hz);
 assert.equal(p.shots,shots);near(p.pos.distanceTo(position),0);
 send(lost,p.id,{keys:bits('KeyA'),ads:true,fire:true});step(lost);
 assert.ok(p.pos.x<position.x&&p.shots>shots);
 send(lost,p.id);step(lost,hz);assert.equal(p.shots,shots+1);
 lost.dispose();
}
for(const hz of [20,30,60,120]){
 const a=arena({hz}),[b,r]=pair(a);
 const wall=a.field.add(0,2.3,0,25,4.6,.18,'concrete');
 assert.equal(a.snapshot('blue').actors.length,0);
 const ally=a.join('ally');ally.spawn(5,-7);
 assert.deepEqual(a.snapshot('blue').actors.map(v=>v.id),['ally'],'only allies through cover');
 for(let i=0;i<hz;i++){
  for(let j=0;j<27;j++)send(a,b.id,{keys:bits('KeyW'),ads:true,fire:true,hit:r.id,hp:0,tick:1e9,ammo:999});
  a.step();
 }
 assert.equal(b.shots,12);assert.equal(b.ammo,18);assert.equal(r.hp,100);assert.equal(b.hits,0);
 update(a,hz*2,b.id,{keys:bits('KeyW','ShiftLeft')});
 assert.ok(b.pos.z>.396&&b.pos.z<.9);assert.equal(a.snapshot('blue').actors.length,1);
 wall.dead=true;assert.ok(a.snapshot('blue').actors.some(x=>x.id==='red'));
 a.dispose();
}
{
 const a=arena(),[b,r]=pair(a);r.spawn(0,-.321);r.protection=0;
 a.field.add(0,1,0,5,2,.02,'metal');
 send(a,b.id,{fire:true,pitch:Math.atan((1.62*.76-1.62)/6.321)});step(a);
 assert.equal(r.hp,100,'torso sphere cannot break through a thin wall');
 assert.equal(a.snapshot('blue').actors.length,0);a.dispose();
}
for(const physics of ['instant','flat','flight']){
 const a=arena({rules:{physics}}),[b,r]=pair(a);
 r.spawn(.332,-6);r.protection=0;
 const wall=a.field.add(.89,1.2,-4.8,1.32,2.4,.1);
 assert.equal(a.visible(b,r),false);
 const pitch=Math.atan((1.62*.76-1.62)/12);
 send(a,b.id,{fire:true,pitch});step(a);send(a,b.id,{pitch});step(a,15);
 assert.equal(r.hp,100,'hidden edge of a torso sphere must not register a hit');
 assert.equal(b.lastImpact,null);
 wall.dead=true;assert.ok(a.visible(b,r));
 send(a,b.id,{fire:true,pitch,yaw:-Math.atan(.332/12)});step(a,2);
 assert.ok(r.hp<100,'the same shot must work when the obstruction is removed');a.dispose();
}
{
 const a=arena(),p=a.join('test',{primary:23,secondary:0});
 send(a,p.id,{fire:true});step(a);assert.equal(p.shots,1);
 const cycle=60/units(23)*a.hz;
 for(let i=1;i<Math.ceil(cycle);i++){
  send(a,p.id,{tap:bits('Digit2'),fire:true,interval:0,swap:0,fireCD:0});step(a);
  assert.equal(p.shots,1,'swap must preserve high-calibre weapon cycle');
 }
 step(a);assert.equal(p.weapon,0);assert.equal(p.shots,2);assert.equal(p.inventory[0].ammo,weapons[23].mag-1);
 a.dispose();
}
function units(id){return weapons[id].rpm}
{
 const a=arena(),p=a.join('test',{primary:5,secondary:1});
 update(a,30,p.id,{fire:true});assert.equal(p.shots,1,'semi-auto requires release');
 update(a,1,p.id,{fire:false});update(a,1,p.id,{fire:true});assert.equal(p.shots,2);
 const prior=p.stock;
 send(a,p.id,{tap:bits('KeyR')});step(a);assert.ok(p.reload>0);
 update(a,10,p.id,{fire:true,ammo:17,reload:0});assert.equal(p.shots,2);
 send(a,p.id,{wheel:1});step(a);assert.equal(p.slot,1);assert.equal(p.reload,0);
 assert.equal(p.inventory[0].ammo,15);assert.equal(p.inventory[0].stock,prior);
 step(a,9);send(a,p.id,{tap:bits('Digit1')});step(a,9);
 send(a,p.id,{tap:bits('KeyR')});step(a,Math.ceil(1.26*a.hz));
 assert.equal(p.ammo,15);step(a);assert.equal(p.ammo,17);assert.equal(p.stock,prior-2);
 a.dispose();
}
{
 const a=arena({rules:{supplies:0}}),p=a.join('test',{primary:41});
 update(a,30,p.id,{fire:true});assert.equal(p.shots,3);
 const initial=p.stock;send(a,p.id,{tap:bits('KeyR')});step(a,80);assert.equal(p.stock,initial);
 send(a,p.id,{tap:bits('KeyB')});step(a);
 assert.equal(p.current.burst,false);update(a,30,p.id,{fire:true});assert.equal(p.shots,4);
 a.dispose();
}
for(const friendly of [0,.35,1]){
 const a=arena({rules:{friendly}}),[b,r]=pair(a);
 r.spawn(24,-6);const ally=a.join('ally');ally.spawn(0,-3);ally.protection=0;
 send(a,b.id,{fire:true});step(a);near(ally.hp,100-34*2.74*friendly);
 update(a,22,b.id,{fire:true});assert.equal(ally.deaths,friendly===0?0:1);
 assert.equal(b.kills,0);assert.deepEqual(a.points,[0,0]);a.dispose();
}
{
 const a=arena({rules:{armor:75}}),[b,r]=pair(a);
 r.protection=.3;send(a,b.id,{fire:true});step(a);assert.equal(r.hp,100);assert.equal(b.protection,0);
 send(a,b.id);step(a,23);
 send(a,b.id,{fire:true,pitch:Math.atan((1.62*.76-1.62)/12)});step(a);
 near(r.armor,51.2,.12);near(r.hp,89.8,.12);a.dispose();
}
for(const physics of ['instant','flat','flight']){
 const a=arena({rules:{health:60,respawn:.35,physics}}),[b,r]=pair(a);
 b.spawn(0,28);r.spawn(0,-28);r.protection=0;
 send(a,b.id,{fire:true});step(a);
 if(physics!=='instant')assert.equal(r.hp,60);
 send(a,b.id);step(a,3);
 assert.equal(r.hp,0);assert.equal(r.deaths,1);assert.equal(b.kills,1);assert.equal(b.hits,1);
 assert.deepEqual(a.points,[0,1]);assert.equal(send(a,r.id,{fire:true}),false);
 step(a,11);assert.equal(r.hp,60);assert.equal(r.respawn,0);assert.ok(r.protection>1);
 assert.equal(r.shots,0);a.dispose();
}
{
 const a=arena({teamGoal:1,rules:{health:60}}),[b]=pair(a);
 send(a,b.id,{fire:true});step(a);
 assert.deepEqual(a.end,{winner:1,red:0,blue:1,reason:'limit'});
 assert.equal(a.step(),false);assert.equal(a.tick,1);assert.equal(send(a,b.id),false);a.dispose();
}
{
 const a=arena({teamGoal:1,rules:{health:60}}),[b,r]=pair(a);
 for(const p of [b,r])send(a,p.id,{yaw:p.yaw,fire:true});
 step(a);
 assert.deepEqual(a.end,{winner:-1,red:1,blue:1,reason:'limit'});
 for(const p of [b,r]){assert.equal(p.kills,1);assert.equal(p.deaths,1)}
 a.dispose();
}
{
 const a=arena({mode:8}),[b,r]=pair(a);
 b.spawn(0,1);r.spawn(0,-1);step(a,30);
 assert.ok(a.contested);assert.deepEqual(a.points,[0,0]);
 b.protection=0;r.protection=0;send(a,b.id,{fire:true});step(a,5);send(a,b.id);
 assert.equal(r.hp,0);assert.equal(b.kills,1);assert.ok(a.points[1]>0&&a.points[1]<.2);
 step(a,30);assert.ok(r.hp>0&&r.respawn===0);
 r.spawn(0,-1);step(a);assert.equal(a.contested,true);
 a.zoneIn=.011;step(a);assert.equal(a.zone,1);assert.equal(a.zoneTeam,-1);
 a.duration=(a.tick+1)/a.hz;step(a);assert.equal(a.end.reason,'time');a.dispose();
}
// Sight follows movement and both sides of a lean, rather than a static
// target address. A post directly beside the player limits shoulder travel.
for(const sign of [-1,1]){
 const a=arena({rules:{health:60}}),[b,r]=pair(a);
 const edge=a.field.add(-sign*2.79,1.5,3,6.05,3,.28,'concrete');
 assert.equal(a.snapshot('blue').actors.length,0);
 const key=sign===1?'KeyE':'KeyQ';
 update(a,15,b.id,{keys:bits(key),ads:true});
 assert.ok(b.lean*sign>.99&&b.eyePos.x*sign>.38);
 assert.ok(a.snapshot('blue').actors.some(p=>p.id===r.id));
 assert.ok(a.snapshot('red').actors.some(p=>p.id===b.id),'lean also exposes head to return fire');
 update(a,16,b.id,{ads:true});
 assert.equal(a.snapshot('blue').actors.length,0);assert.equal(a.snapshot('red').actors.length,0);
 const post=a.field.add(sign*.44,1.2,6,.16,2.4,1.65);
 update(a,12,b.id,{keys:bits(key)});
 assert.ok(Math.abs(b.eyePos.x)<.253);assert.equal(a.snapshot('blue').actors.length,0);
 post.dead=true;update(a,12,b.id,{keys:bits(key),ads:true});
 send(a,b.id,{keys:bits(key),ads:true,yaw:sign*Math.atan(.39/12),pitch:Math.atan(.09/12),fire:true});step(a);
 assert.equal(r.hp,0);
 const msg=a.snapshot(b.id).player.lastImpact;
 assert.equal(msg.kind,'headKill');assert.equal(msg.amount,60);assert.ok(msg.head&&msg.kill);
 assert.equal(msg.distance,12);
 assert.deepEqual(Object.keys(msg).sort(),['amount','armor','broken','distance','head','kill','kind','tick']);
 msg.amount=1;assert.equal(b.lastImpact.amount,60);
 assert.equal(r.hitTakenTick,b.lastImpact.tick);assert.equal(r.hitTakenAmount,60);
 edge.dead=true;a.dispose();
}
{
 const a=arena(),[b,r]=pair(a);
 a.field.add(-2.77,1.5,2,6.5,3,.2,'concrete');
 assert.equal(a.snapshot(b.id).actors.length,0);
 update(a,12,b.id,{keys:bits('KeyD')});
 assert.ok(a.snapshot(b.id).actors.some(p=>p.id===r.id));
 update(a,12,b.id,{keys:bits('KeyA')});update(a,10,b.id,{});
 assert.equal(a.snapshot(b.id).actors.length,0);a.dispose();
}
{
 const a=arena(),[b]=pair(a);
 a.field.add(0,.626,4,5,1.252,.22,'concrete');
 assert.equal(a.snapshot(b.id).actors.length,1);
 update(a,15,b.id,{keys:bits('KeyC')});assert.equal(a.snapshot(b.id).actors.length,0);
 update(a,12,b.id,{});assert.equal(a.snapshot(b.id).actors.length,1);
 a.dispose();
}
{
 const a=arena({rules:{armor:50,health:200}}),[b,r]=pair(a);
 const body={ads:true,fire:true,pitch:Math.atan((1.62*.76-1.62)/12)};
 update(a,12,b.id,{ads:true});send(a,b.id,body);step(a);
 assert.equal(b.lastImpact.kind,'plate');near(b.lastImpact.armor,23.8);
 assert.ok(b.recoil===1&&b.kick.rise>0);
 for(let i=0;i<2;i++){send(a,b.id,{ads:true});step(a,12);send(a,b.id,body);step(a)}
 assert.equal(b.lastImpact.kind,'break');assert.ok(b.lastImpact.broken);near(r.armor,0);
 send(a,b.id,{ads:true});step(a,12);send(a,b.id,body);step(a);
 assert.equal(b.lastImpact.kind,'hit');
 assert.ok(!('lastImpact' in a.snapshot(r.id).actors[0]));
 assert.ok(!('hitTakenTick' in a.snapshot(r.id).actors[0]));
 a.dispose();
}
{
 const a=arena({rules:{health:200}}),[b,r]=pair(a,{primary:3});
 send(a,b.id,{fire:true,pitch:Math.atan((1.62*.76-1.62)/12)});step(a);
 assert.equal(r.hp,0);assert.equal(b.hits,1);
 assert.equal(b.lastImpact.amount,200);assert.equal(b.lastImpact.kind,'kill');
 a.dispose();
}
{
 const a=arena(),[b]=pair(a,{primary:2});
 update(a,33,b.id,{keys:bits('ShiftLeft'),ads:true});
 assert.ok(b.steady&&b.breath<1);assert.ok(Math.abs(b.swayYaw)<.00013);
 update(a,145,b.id,{keys:bits('ShiftLeft'),ads:true});
 assert.ok(!b.steady);a.dispose();
}

{
 const a=arena({rules:{physics:'flight'}});
 for(const w of weapons){
  const p=a.join('catalog',{primary:w.id});
  for(let i=0;i<90;i++){
   send(a,p.id,{pitch:.1,fire:!!w.auto||i%2===0});a.step();
   assert.ok(Number.isFinite(p.pos.y+p.fireCD+p.ammo+p.stock+p.hp+p.armor+p.kick.rise));
   assert.ok(p.ammo>=0&&p.ammo<=w.mag&&p.stock>=0);
   assert.ok(p.shots<=Math.ceil((i+1)*w.rpm/(60*a.hz)),w.name+' exceeded firing rate');
  }
  assert.ok(p.shots>0);a.leave(p.id);assert.equal(a.rounds.length,0);
 }
 a.dispose();
}
let roofSites=0;
for(let map=0;map<8;map++){
 const f=createServerField(map);
 const match=arena({mode:8,map,field:createServerField(map)});
 const capturer=match.join('capturer');
 for(let i=0;i<f.sites.length;i++){
  const [x,z]=f.sites[i],roof=f.floor(x,z,6,.3);
  if(roof<3.5)continue;
  roofSites++;match.zone=i;
  capturer.spawn(x,z);capturer.pos.y=capturer.prevY=roof;
  step(match,2);assert.equal(match.zoneTeam,-1,'roof must not control the floor below');
  capturer.spawn(x,z);step(match);assert.equal(match.zoneTeam,1,'ground floor controls its own site');
 }
 match.dispose();
 const a=new Arena({map,mode:map%2?8:4,field:f,hz:30,teamSize:8});
 for(let i=0;i<16;i++)assert.ok(a.join('p'+i,{actor:i%15,primary:i}));
 for(let i=0;i<32;i++){
  for(const p of a.players.values())send(a,p.id,{yaw:p.team?0:Math.PI,keys:bits('KeyW'),ads:true,fire:i%2===0});
  a.step();
 }
 for(const p of a.players.values()){
  const s=a.snapshot(p.id);assert.ok(s.player.pos.every(Number.isFinite));
  assert.equal(s.scoreboard.length,16);assert.ok(s.actors.length<16);
  assert.ok(JSON.stringify(s).length<65536);
 }
 if(!map){
  const p=a.players.get('p0');p.spawn(-7.685,45);
  update(a,27,p.id,{keys:bits('KeyW')});
  send(a,p.id,{tap:bits('Space'),keys:bits('KeyW')});step(a);
  assert.ok(p.mobility.climbing);send(a,p.id);step(a,46);
  near(p.pos.y,2.2968);
 }
 a.dispose();
}
assert.ok(roofSites>=7,'expected multiple indoor capture points');
console.log('Authoritative arena passed: all 8 maps, 16 players, movement, visibility, packet coalescing, weapons, scoring and respawn.');

// Optional CPU-only timing. The third column includes encoding a separate
// private snapshot for every connected player. No socket, GPU or render loop.
if(process.argv.includes('--bench')){
 const pct=(v,q)=>+v.slice().sort((a,b)=>a-b)[Math.ceil(v.length*q)-1].toFixed(3);
 const table=[],all=[];
 const keys=[bits('KeyW','ShiftLeft'),bits('KeyA'),bits('KeyD'),bits('KeyS','KeyQ'),bits('KeyW','KeyE')];
 for(let map=0;map<=8;map++){
  const open=map===8;
  const f=open?field():createServerField(map);
  const a=new Arena({field:f,map:open?0:map,mode:8,teamSize:8,hz:30,rules:{time:-1,supplies:0},random:()=>.4});
  const actors=Array.from({length:16},(_,i)=>a.join('test'+i,{primary:[0,4,3,12,87,2,70,145][i%8],actor:i%6}));
  if(open)for(let i=0;i<actors.length;i++)actors[i].spawn((i>>1)*3-10,i%2?16:-16);
  const times=[],sim=[],snap=[],wire=[],bytes=[];
  for(let i=-75;i<300;i++){
   const t0=performance.now();
   for(let j=0;j<actors.length;j++){
    const yaw=(actors[j].team?0:Math.PI)+Math.sin(i*.024+j*.81)*.632;
    send(a,actors[j].id,{keys:open?0:keys[((i+75+j*13)>>5)%keys.length],tap:!open&&i%83===j?bits('Space'):0,
      fire:i%19!==0,pitch:.1,ads:i%46>=14,yaw});
   }
   a.step();const t1=performance.now();
   const batch=actors.map(p=>a.snapshot(p.id)),t2=performance.now();
   let total=0;for(const packet of batch)total+=JSON.stringify(packet).length;
   const t3=performance.now();
   if(i>=0){
    times.push(t3-t0);sim.push(t1-t0);snap.push(t2-t1);wire.push(t3-t2);bytes.push(total);
    if(!open)all.push(t3-t0);
   }
  }
  assert.equal(a.tick,375);
  table.push({map:open?'all-visible':map,simulation95:pct(sim,.95),snapshots95:pct(snap,.95),encoding95:pct(wire,.95),
   p50:pct(times,.5),p95:pct(times,.95),p99:pct(times,.99),kb95:+(pct(bytes,.95)/1024).toFixed(1)});
  a.dispose();
 }
 console.table(table);
 console.log('All 8 maps, 16 clients, full CPU tick including snapshots and JSON (ms)',
   {samples:all.length,p50:pct(all,.5),p95:pct(all,.95),p99:pct(all,.99)});
}


