// Run from the repository root. Real simulation, protocol and local WebSocket
// transport. Rendering and contacts have separate integration tests.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {Vector3} from 'three';
import {WebSocket} from 'ws';
import {Arena,bodyCenter} from '../src/net/arena.js';
import {fromClient,fromServer,pack,maxSnapshotBytes} from '../src/net/protocol.js';
import {projectTraversal} from '../src/net/traversal.js';
import {buildPhysics} from '../src/field-physics.js';
import {V4_IDS} from '../src/v4/catalog.js';
import {actors} from '../src/op-actors.js';
import {weapons} from '../src/gun-data.js';
import {encodeKeys} from '../src/input-bits.js';
import {arenaAction} from '../src/keybindings.js';
import {Session,socketTransport,intent} from '../src/session.js';
import {startHost} from '../server/host.mjs';
import {SnapshotFlow} from '../server/snapshot-flow.mjs';

const out='tests/v4-output/net';
await mkdir(out,{recursive:true});
const report={kind:'Node simulation + loopback WebSocket, no renderer',node:process.version,
 outfits:V4_IDS,weaponCount:weapons.length,authorityPairs:0,checkedSnapshots:0,
 identicalTrajectories:0,largestPacketBytes:0,routes:[],loopback:[]};
assert.equal(actors.length,15);assert.equal(V4_IDS.length,15);assert.equal(weapons.length,164);
assert.equal(new Set(actors).size,15);
const controls=(...keys)=>({key:k=>keys.includes(k),tap:k=>keys.includes(k),fire:false,aim:false,wheel:0});
const bits=(...keys)=>encodeKeys(controls(...keys),'key');
const noIntent=intent(controls(),0,0);
const gear={ticket:'V'.repeat(32),primary:0,secondary:5,actor:0};
const privateFields=['keys','tap','velocity','ammo','stock','loadout','hitTakenTick','hitTakenDir','hitTakenAmount',
 'lastImpact','forward','strafe','plan','switchAt','nextFire','skill','active','xp','coins','missions',
 'firedTick','firedYaw','firedPitch','stop','start','origin','solids','climbStartY','climbLandingY','climbEdgeDot'];
for(const hz of [10,30,60,240]){
 const small={actors:[{actor:14}]},large={actors:V4_IDS.map((_,actor)=>({actor}))};
 const full=128*1024+1,flow=new SnapshotFlow(hz);
 assert.equal(flow.next(small,0,0),'send');
 for(let i=1;i<=hz;i++)assert.equal(flow.next(small,full,i*1000/hz),'skip');
 assert.equal(flow.next(small,full,1001),'close','ordinary one-second limit');
 assert.equal(flow.next(large,0,2000),'send');
 for(let i=1;i<5*hz;i++)assert.equal(flow.next(large,full,2000+i*1000/hz),'skip');
 assert.equal(flow.next(large,full,7000),'close','crowd warm-up is bounded');
 assert.equal(flow.next({end:{winner:1}},full,7000),'send','final state cannot be skipped');
 assert.equal(flow.next(small,0,8000),'send');
 assert.equal(flow.next(large,0,9000),'send');
 for(let i=1;i<=hz;i++)assert.equal(flow.next(large,full,9000+i*1000/hz),'skip');
 assert.equal(flow.next(large,full,10001),'close','same crowd cannot renew grace');
}
function room(opts={}){
 const f=Object.assign(buildPhysics(55,()=> 'dirt'),{bound:55,
  teams:[[[0,6],[4,6]],[[0,-6],[4,-6]]],sites:[[0,0],[12,0],[24,0]]});
 return new Arena({field:f,teamSize:8,hz:30,mode:4,rules:{physics:'instant',regen:false},random:()=>0,...opts});
}
function snapshot(a,id){
 const data=pack('snapshot',a.tick,a.snapshot(id));
 assert(Buffer.byteLength(data)<maxSnapshotBytes);
 report.largestPacketBytes=Math.max(report.largestPacketBytes,Buffer.byteLength(data));
 const s=fromServer(data)?.payload;
 assert(s,'server produced an invalid packet at tick '+a.tick);
 for(const other of s.actors)for(const key of privateFields)assert(!(key in other),key+' exposed');
 for(const row of s.scoreboard)assert.deepEqual(Object.keys(row).sort(),['actor','deaths','id','kills','team']);
 report.checkedSnapshots++;
 return s;
}
for(let actor=0;actor<15;actor++)assert.equal(fromClient(pack('join',0,{...gear,actor})).payload.actor,actor);
for(const actor of [-1,15,100,2.5,'8',false,null,undefined,NaN]){
 assert.equal(fromClient(pack('join',0,{...gear,actor})),null);
}
for(const key of ['actor','jump','switchProgress','climb','pose','velocity','weapon','skill','power',
 'climbDepth','climbTuck','climbRise','climbEdgeAngle','climbEndReach']){
 assert.equal(fromClient(pack('input',2,{...noIntent,[key]:1})),null);
}
for(const key of ['KeyX','Digit3','KeyV','Digit4','Digit5','Digit6','KeyT','KeyN']){
 assert.equal(arenaAction(key),false);
}
{
 const a=room(),viewer=a.join('v',{actor:14}),target=a.join('t',{actor:8});
 const valid=snapshot(a,viewer.id);
 for(const [key,val] of Object.entries({actor:15,switchProgress:2,nearWall:-.3,climb:-1,vault:2,grounded:1,
  jump:'air',lean:1.5,climbYaw:40,grabDistance:null,ledgeHeight:20,reload:-1,eyePos:[0,'x',1]})){
  const msg=structuredClone(valid);msg.actors[0][key]=val;
  assert.equal(fromServer(pack('snapshot',1,msg)),null,key);
 }
 for(const row of [valid.player,valid.scoreboard[1]]){
  const id=row.actor;row.actor=-1;assert.equal(fromServer(pack('snapshot',1,valid)),null);row.actor=id;
 }
 for(const [key,val] of Object.entries({climbTuck:1,climbDepth:4.01,climbRise:9,climbEdgeAngle:-1.2,climbEndReach:-1})){
  const msg=structuredClone(valid);Object.assign(msg.actors[0],{climb:.2,[key]:val});
  assert.equal(fromServer(pack('snapshot',1,msg)),null,key);
 }
 const inactive=structuredClone(valid);inactive.player.climbDepth=.34;
 assert.equal(fromServer(pack('snapshot',1,inactive)),null,'no traversal data on an idle character');
 delete valid.player.actor;delete valid.actors[0].actor;
 assert(fromServer(pack('snapshot',1,valid)),'legacy optional field');
 const wall=a.field.add(0,1.6,0,20,3.2,.3);
 a.input(target.id,{...noIntent,tap:bits('Space')});a.step();
 const hidden=snapshot(a,viewer.id);
 assert.equal(hidden.actors.length,0);assert.equal(hidden.scoreboard[1].actor,8);
 wall.dead=true;assert.equal(snapshot(a,viewer.id).actors[0].actor,8);
 target.spawn(0,0);viewer.spawn(6,0);
 a.field.add(0,1,-.6,1.2,2,.12);
 for(let i=0;i<9;i++){a.input(target.id,noIntent);a.step()}
 assert(snapshot(a,viewer.id).actors[0].nearWall>.3);
 a.dispose();
}

// Exercise all server loadouts, including swapping to each secondary.
{
 const a=room(),v=a.join('viewer');
 for(let actor=0;actor<15;actor++)for(const w of weapons){
  const other=w.id===5?0:5;
  const p=a.join('body',{actor,primary:w.id,secondary:other});
  const s=snapshot(a,v.id);
  assert.equal(s.actors[0].actor,actor);assert.equal(s.actors[0].weapon,w.id);
  assert.equal(s.scoreboard[1].actor,actor);assert.equal(p.weapon,w.id);
  assert.equal(p.gun.damage,w.damage);assert.equal(p.gun.reload,w.reload);
  p.select(1);
  const swap=snapshot(a,v.id).actors[0];
  assert.equal(swap.weapon,other);assert(swap.switchProgress>0);
  assert.equal(p.ammo,weapons[other].mag);
  a.leave(p.id);report.authorityPairs++;
 }
 a.dispose();
}

// The three hit centres, health, movement, firearm clocks and inventory must
// remain identical for every cosmetic, even with disabled keys supplied.
for(const mode of [4,8]){
 let reference;
 for(let actor=0;actor<15;actor++){
  const a=room({mode}),p=a.join('moving',{actor}),v=a.join('viewer');
  const path=[];
  for(let t=0;t<180;t++){
   const keys=t<10?['KeyW','ShiftLeft']:t<20?['KeyA']:t<75?['KeyD']:t<110?['KeyS']:t<135?['KeyQ']:['KeyE'];
   const tap=({10:'Space',45:'KeyZ',90:'KeyZ',130:'Digit2',167:'KeyR'})[t];
   const inert=actor?bits('KeyX','KeyT','KeyN','Digit3','Digit4','Digit5','Digit6','KeyV'):0;
   a.input(p.id,{...noIntent,keys:bits(...keys)|inert,tap:(tap?bits(tap):0)|inert,
    ads:t>=110,trigger:t===151,pitch:-.12});
   a.step();
   path.push([p.pos.toArray(),p.eyePos.toArray(),p.hp,p.armor,p.ammo,p.protection,p.shots,p.weapon,p.lean,p.reload,
    ...[0,1,2].map(j=>bodyCenter(p,j,new Vector3()).toArray())]);
   const other=snapshot(a,v.id).actors[0];assert.equal(other.actor,actor);
  }
  assert.equal(p.shots,1);assert.equal(p.weapon,5);assert(p.reload>0);assert.equal(a.observer,null);
  if(reference)assert.deepEqual(path,reference);else reference=path;
  a.dispose();report.identicalTrajectories++;
 }
}

// A high platform and a low rail use the actual route solver at all rates.
for(const hz of [10,20,30,60,120,240])for(const vault of [false,true]){
 const a=room({hz}),p=a.join('runner',{actor:13}),v=a.join('observer');
 const h=vault?.91:2.2968,d=vault?.34:2.3;
 p.spawn(0,1);v.spawn(5,1);
 a.field.add(0,h/2,-d/2,3,h,d);
 let samples=0,last=0;
 for(let i=0;i<hz*2;i++){
  a.input(p.id,{...noIntent,keys:i?0:bits('KeyW'),tap:i?0:bits('Space')});a.step();
  const remote=snapshot(a,v.id).actors[0];
  if(!remote.climb)continue;
  assert.equal(remote.vault,+vault);assert(!('jump' in remote));assert(remote.climb>last);last=remote.climb;
  assert(Math.abs(remote.climbHeight-h)<.001);
  assert(Math.abs(remote.ledgeHeight+remote.pos[1]-h)<.001);
  assert(Math.abs(remote.grabDistance-remote.pos[2])<.001);
  assert.equal(remote.climbYaw,0);samples++;
 }
 assert(samples>=4);assert(p.grounded);assert(Math.abs(p.pos.y-(vault?0:h))<.001);
 report.routes.push({hz,kind:vault?'vault':'mantle',samples,height:h});a.dispose();
}
// Both the owner's view and an authorised peer must reconstruct the same
// grip plane for square, oblique, raised, low-window and deep approaches.
report.traversal=[];
for(const [h,d,yaw,clearance=0,landing=0] of [
 [.91,.34,0,.9],[.84,.22,-.35,.9],[.91,.34,.38,0,.2],
 [.56,.22,.46],[1.42,1.62,-.5],[2.2968,2.3,.53],[2.5,9,0]
]){
 const a=room(),p=a.join('mover',{actor:8});
 a.join('other');const observer=a.join('mate');a.leave('other');
 p.spawn(0,1);observer.spawn(5,1);
 a.field.add(0,h/2,-d/2,8,h,d);
 if(clearance)a.field.add(0,h+clearance+.08,-d/2,8,.16,d);
 if(landing)a.field.add(0,landing/2,-d-2,8,landing,4);
 let count=0,maxError=0,kind;
 const compare=(x,y,limit=.00055)=>{
  const delta=Math.abs(x-y);maxError=Math.max(maxError,delta);
  assert(delta<limit,[x,y,h,d,yaw]);
 };
 for(let i=0;i<55;i++){
  a.input(p.id,{...noIntent,yaw,keys:i?0:bits('KeyW'),tap:i?0:bits('Space')});a.step();
  const peer=snapshot(a,observer.id).actors[0],self=snapshot(a,p.id).player;
  const plan=p.mobility.plan;
  if(!plan){
   for(const k of ['climbTuck','climbDepth','climbEdgeAngle','climbRise','climbEndReach'])assert(!(k in peer));
   continue;
  }
  count++;kind=plan.kind;
  for(const s of [peer,self]){
   const pose={};projectTraversal(pose,s);
   assert.equal(pose.climbTuck,!!clearance);
   compare(pose.climbDepth,Math.min(4,plan.depth));
   compare(pose.climbStartY,plan.start.y);compare(pose.climbLandingY,plan.stop.y);
   compare(pose.climbEdgeAngle,plan.edgeAngle);compare(pose.climbEdgeDot,plan.edgeDot);
   compare(pose.climbEndReach,plan.length-plan.ledge);
   assert(!('climbEndReach' in s),'nominal reach is reconstructible');
  }
 }
 assert(count>5&&p.grounded);
 compare(p.pos.y,kind==='vault'?landing:h);
 report.traversal.push({height:h,depth:d,yaw,clearance,landing,kind,samples:count,maxError});
 a.dispose();
}
{
 const a=room({mode:8});
 for(let i=0;i<16;i++)a.join('p'+i,{actor:i%15,primary:i});
 for(let i=0;i<16;i++){
  const s=snapshot(a,'p'+i);
  assert.equal(s.actors.length,15);assert.equal(s.scoreboard.length,16);
 }
 a.dispose();
}

async function waitFor(ok,why){
 const limit=performance.now()+5000;
 while(!ok()){
  if(performance.now()>limit)throw Error('Timed out: '+why);
  await delay(12);
 }
}
for(const mode of [4,8]){
 const h=await startHost({mode,teamSize:8,map:4,hz:30}),peers=[];
 assert.match(h.origin,/^http:\/\/127\.0\.0\.1:/);
 const open=async()=>{
  const ws=new WebSocket(h.url,{origin:h.origin});peers.push(ws);
  ws.on('error',()=>{});await once(ws,'open');return ws;
 };
 try{
  const invalid=await open(),closed=once(invalid,'close'),ticket=h.issueTicket();
  invalid.send(pack('join',0,{...gear,ticket,actor:15}));
  assert.equal((await closed)[0],1008);assert.equal(h.arena.players.size,0);
  // A rejected request has not redeemed its seat. Reuse the valid ticket
  // while filling every slot, with a valid identity for that slot.
  const clients=[];
  for(let i=0;i<16;i++){
   const actor=i%15,primary=(i*11)%weapons.length,secondary=5,session=new Session(),ws=await open();
   assert(session.connect(socketTransport(ws),i?h.issueTicket():ticket,{actor,primary,secondary}));
   clients.push({session,ws,actor,primary});
  }
  await waitFor(()=>clients.every(c=>c.session.last?.scoreboard.length===16),'whole V4 roster');
  const ids=[...new Set(clients[0].session.last.scoreboard.map(p=>p.actor))].sort((a,b)=>a-b);
  assert.deepEqual(ids,V4_IDS.map((_,i)=>i));
  for(const {actor,primary,session} of clients){
   const s=session.last;
   assert.equal(s.player.actor,actor);assert.equal(s.player.weapon,primary);
   assert.equal(h.arena.players.get(session.hello.id).actor,actor);
  }
  const c=clients[14],session=c.session;
  const id=session.hello.id,token=session.hello.resume,tick=session.last.tick;
  assert(session.push(controls('KeyX','KeyT','Digit4','Digit5','Digit6','Digit3','KeyV'),0,0));
  await waitFor(()=>session.last.tick>tick+2,'disabled input');
  assert.equal(session.last.player.actor,14);assert.equal(session.last.player.weapon,c.primary);
  assert.equal(session.last.player.shots,0);assert.equal(session.last.explosions.length,0);
  const resumeGear=JSON.stringify(session.last.player.loadout);
  const ended=once(c.ws,'close');c.ws.terminate();await ended;await delay(70);
  assert(session.resume(socketTransport(await open()),token,id));
  await waitFor(()=>session.last&&session.hello?.resumed,'V4 reconnect');
  assert.equal(session.last.player.actor,14);assert.equal(JSON.stringify(session.last.player.loadout),resumeGear);
  assert.equal(h.stats.resumes,1);assert.equal(h.stats.invalid,1);
  report.loopback.push({mode,seats:clients.length,ids,afterReconnect:session.last.player.actor,
   invalidJoins:h.stats.invalid,resumed:h.stats.resumes});
  for(const item of clients)item.session.close();
  await waitFor(()=>h.arena.players.size===0,'seat release');
 }finally{for(const ws of peers)ws.terminate();await h.close()}
}
assert.equal(report.authorityPairs,2460);
await writeFile(out+'/authority.json',JSON.stringify(report,null,2)+'\n');
console.log('V4 authority, projection privacy, hit centres, routes and real loopback passed.',report);
