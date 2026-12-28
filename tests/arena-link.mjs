import {WebSocket} from 'ws';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {Session,localPair,socketTransport} from '../src/session.js';
import {pack,fromClient} from '../src/net/protocol.js';
import {startHost} from '../server/host.mjs';
import {Controls} from '../src/input.js';
const gear={primary:43,secondary:5,actor:1};
const input=new Controls();
const [server,local]=localPair(),seen=[];
server.listen(packet=>seen.push(fromClient(packet)));
const send=local.send.bind(local),link=new Session();
assert(link.connect(local,'z'.repeat(32),gear));
server.send(pack('welcome',0,{team:-1,id:'p1',map:4,mode:4,hz:120}));
assert.equal(link.out,2);
input.once.add('KeyR');input.trigger=true;
local.send=()=>false;
assert(!link.push(input,0,.1,10));
input.next();assert(!link.push(input,0,.1,40));
assert.equal(link.out,2,'failed sends must not advance sequence');
local.send=send;
assert(link.push(input,0,.12,60));assert.equal(seen.at(-1).seq,2);
assert(seen.at(-1).payload.trigger&&!seen.at(-1).payload.fire&&seen.at(-1).payload.tap);
assert(link.push(input,0,.12,88));assert(!seen.at(-1).payload.trigger&&!seen.at(-1).payload.tap);
input.trigger=true;
local.send=()=>false;
assert(!link.push(input,0,.12,125));
local.send=send;
input.reset();
assert(link.push(input,0,.12,340));assert(!seen.at(-1).payload.trigger,'discard expired fire');
const start=seen.length;
for(let j=0;j<240;j++){
 input.trigger=true;link.push(input,1,0,400+j*1000/240)
}
assert(seen.length-start<=61,'high refresh must not trip server input budget');
link.close();server.close();
async function waitFor(fn){
 const start=performance.now();
 while(!fn()){
  if(performance.now()-start>2500)throw Error('loopback timeout');
  await delay(10);
 }
}
const h=await startHost({map:4,teamSize:1,hz:60});
const peers=[];
const connect=async()=>{
 const peer=new WebSocket(h.url,{origin:h.origin});peers.push(peer);peer.on('error',()=>{});
 await once(peer,'open');return peer
};
try{
 const s=new Session(),first=await connect();
 s.connect(socketTransport(first),h.issueTicket(),gear,true);
 await waitFor(()=>s.hello);
 assert.equal(h.arena.players.size,0);
 assert.equal(s.last,null,'no roster before renderer ready');
 s.ready();await waitFor(()=>s.last);
 const {id,resume:token}=s.hello;
 const p=h.arena.players.get(id);
 assert(p.protection>1.45);
 p.hp=57;p.armor=21;p.kills=4;p.current.ammo=9;
 input.down.add('KeyW');input.trigger=input.fire=true;
 s.push(input,0,0);
 await delay(65);
 first.terminate();await once(first,'close');await delay(70);
 assert(!p.controls.fire&&!p.controls.key('KeyW'));
 const ammo=p.ammo,tick=h.arena.tick;
 const second=await connect();
 assert(s.resume(socketTransport(second),token,id));
 await waitFor(()=>s.last);
 assert.equal(h.stats.resumes,1);assert.notEqual(s.hello.resume,token);
 assert.equal(s.last.player.id,id);assert.equal(s.last.player.ammo,ammo);
 assert.equal(s.last.player.hp,57);assert.equal(s.last.player.armor,21);assert.equal(s.last.player.kills,4);
 assert(h.arena.tick>=tick);assert.equal(h.arena.players.size,1);
 const replay=await connect(),closed=once(replay,'close');replay.send(pack('resume',0,{token}));
 assert.equal((await closed)[0],1008,'recovery token is single-use');
 assert.equal(h.arena.players.size,1);
 h.arena.points[1]=h.arena.cap;
 await waitFor(()=>s.last?.end);
 assert.equal(s.last.end.winner,1);s.close();
 await waitFor(()=>h.arena.players.size===0);
 console.log('Slow load, trigger coalescing, backpressure, 240 Hz input, one-time reconnection, unchanged health, ammo, score and final snapshot passed.');
}finally{for(const w of peers)w.terminate();await h.close()}
