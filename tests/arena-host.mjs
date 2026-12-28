// Real WS clients exchange only synthetic controls with a private loopback room.
import {WebSocket} from 'ws';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {startHost} from '../server/host.mjs';
import {Session,socketTransport,intent} from '../src/session.js';
import {pack} from '../src/net/protocol.js';
const controls={key:k=>k==='KeyW',tap:()=>false,fire:false,aim:false,wheel:0};
const loadout={primary:43,secondary:5,actor:0};
async function waitFor(fn){
 const timeout=performance.now()+2500;
 while(!fn()){
  if(performance.now()>timeout)throw Error('simulated room took too long');
  await delay(15)
 }
}
for(const mode of [4,8]){
 const h=await startHost({mode,teamSize:2,map:4});
 const clients=[];
 const open=async()=>{
  const ws=new WebSocket(h.url,{origin:h.origin});ws.on('error',()=>{});clients.push(ws);await once(ws,'open');return ws
 };
 const join=async(ticket=h.issueTicket())=>{
  const ws=await open(),s=new Session();
  assert.ok(s.connect(socketTransport(ws),ticket,loadout));
  await waitFor(()=>s.last);return {ws,s}
 };
 try{
  const bad=new WebSocket(h.url,{origin:'https://example.invalid'});bad.on('error',()=>{});
  const [req,res]=await new Promise(ok=>bad.once('unexpected-response',(req,res)=>ok([req,res])));
  assert.equal(res.statusCode,403);res.resume();bad.terminate();
  const ticket=h.issueTicket(),a=await join(ticket),b=await join();
  assert.equal(h.arena.players.size,2);assert.notEqual(a.s.hello.team,b.s.hello.team);
  const fake=await open(),ended=once(fake,'close');
  fake.send(pack('join',0,{ticket,...loadout}));assert.equal((await ended)[0],1008);
  const pos=a.s.last.player.pos.slice(),start=a.s.last.tick;
  assert(a.s.push(controls,0,0));await waitFor(()=>a.s.last.tick>=start+4);
  assert.notEqual(a.s.last.player.pos[2],pos[2]);
  assert.equal(a.s.last.scoreboard.length,2);
  const score=a.s.last.points.slice();
  a.ws.send(pack('input',2,intent(controls,0,0)));
  a.ws.send(pack('input',3,{...intent(controls,0,0),pos:[8,50,40],kills:99,hp:9999}));
  a.ws.send(pack('snapshot',4,{points:[500,0]}));
  await waitFor(()=>h.stats.invalid===2&&h.stats.replayed===1);
  assert.equal(h.arena.players.size,2);
  assert.equal(h.arena.players.get(a.s.hello.id).kills,0);
  assert.deepEqual(a.s.last.points,score);
  assert.equal(a.s.last.player.hp,100);
  assert.ok(a.s.last.actors.every(v=>v.team===a.s.hello.team||h.arena.visible(h.arena.players.get(a.s.hello.id),h.arena.players.get(v.id))));
  b.s.close();await waitFor(()=>h.arena.players.size===1);
  const burst=await join(),closed=once(burst.ws,'close');
  for(let j=2;j<=141;j++)burst.ws.send(pack('input',j,intent(controls,0,0)));
  assert.equal((await closed)[0],1008);assert.equal(h.stats.rate,1);
  const large=await open(),huge=once(large,'close');
  large.send('X'.repeat(2048));assert.equal((await huge)[0],1009);
  assert.equal(h.arena.players.size,1);
  a.s.close();await waitFor(()=>h.arena.players.size===0);
  console.log(mode===4?'Team':'Hill',h.stats);
 }finally{for(const w of clients)w.terminate();await h.close()}
}
