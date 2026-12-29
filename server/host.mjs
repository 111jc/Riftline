// Private development host. Only loopback is supported here. An upgrade
// never grants a slot: redeem a one-time ticket on the new connection first.
import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {WebSocketServer,WebSocket} from 'ws';
import {Arena} from '../src/net/arena.js';
import {weapons} from '../src/gun-data.js';
import {createServerField} from '../src/server-field.js';
import {fromClient,pack,maxInputBytes} from '../src/net/protocol.js';
import {SnapshotFlow} from './snapshot-flow.mjs';

const LOCAL='127.0.0.1';
const ttl=30*60*1000;
const now=()=>performance.now();
const throttle=()=>({credit:90,last:now()});
function permit(bucket,at){
 bucket.credit=Math.min(90,bucket.credit+(at-bucket.last)*.09);
 bucket.last=at;if(bucket.credit<1)return false;
 bucket.credit--;return true;
}
export async function startHost({map=4,mode=4,teamSize=4,teamGoal=40,hz=30,port=0,rules={},html=null}={}){
 const arena=new Arena({field:createServerField(map),map,mode,teamSize,teamGoal,hz,rules:{...rules,destruction:false,penetration:false}});
 const sockets=new Set(),tickets=new Map(),reservations=new Map(),budget=throttle();
 let origin='',next=0,draining=false,started=false;
 const stats={resumes:0,invalid:0,replayed:0,rate:0,unbound:0,sent:0,slow:0,skipped:0,droppedSteps:0};
 const server=createServer({requestTimeout:6000,headersTimeout:4000,maxHeaderSize:8192},(req,res)=>{
  const host='http://'+req.headers.host;
  if(!html||host!==origin||req.method!=='GET'||(req.url!=='/'&&req.url!=='/favicon.ico')){
   res.writeHead(404);res.end();return;
  }
  if(req.url==='/favicon.ico'){res.writeHead(204);res.end();return}
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
   'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin',
   'Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; frame-ancestors 'none'; base-uri 'none'; connect-src data: blob: "+origin.replace('http:','ws:')});
  res.end(html)
 });
 server.maxConnections=2*teamSize+20;
 const wss=new WebSocketServer({noServer:true,clientTracking:false,maxPayload:maxInputBytes,perMessageDeflate:false});
 function deny(socket,status='403 Forbidden'){
  socket.end('HTTP/1.1 '+status+'\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
 }
 server.on('upgrade',(req,socket,head)=>{
  socket.on('error',()=>socket.destroy());
  if(draining||req.url!=='/match'||req.socket.remoteAddress!==LOCAL||'http://'+req.headers.host!==origin||
     req.headers.origin!==origin||req.headers['sec-websocket-version']!=='13')return deny(socket);
  if(sockets.size>=teamSize*2+4||!permit(budget,now()))return deny(socket,'429 Too Many Requests');
  wss.handleUpgrade(req,socket,head,register);
 });
 function issueTicket(){
  if(draining||arena.end)throw Error('Room closed');
  for(const [k,expire] of tickets)if(expire<=now())tickets.delete(k);
  if(tickets.size+arena.players.size+[...sockets].filter(s=>s.pending).length>=teamSize*2)throw Error('No free seats');
  const code=randomBytes(24).toString('base64url');
  tickets.set(code,now()+ttl);return code;
 }
 function send(s,type,payload){
  if(s.ended||s.ws.readyState!==WebSocket.OPEN)return;
  const final=type==='snapshot'&&!!payload.end;
  const action=s.flow.next(type==='snapshot'?payload:null,s.ws.bufferedAmount,now());
  if(action!=='send'){
   stats.skipped++;
   if(action==='close'){stats.slow++;release(s,1008)}
   return;
  }
  if(final){
   // The match no longer ticks after the final state. Queue that single
   // snapshot behind earlier packets, with a bounded drain timeout.
   s.timeout=setTimeout(()=>release(s,1011),4500);s.timeout.unref();
  }
  try{s.ws.send(pack(type,s.out++,payload),err=>{
   if(final)clearTimeout(s.timeout);
   if(err)release(s,1011,true)
  });stats.sent++}
  catch{release(s,1011,true)}
 }
 function welcome(s,resumed){
  s.resume=randomBytes(24).toString('base64url');
  const team=resumed?arena.players.get(s.id).team:-1;
  send(s,'welcome',{id:s.id,team,map,mode,hz,teamSize,teamGoal,rules:arena.rules,resumed,resume:s.resume});
 }
 function release(s,code=1000,unexpected=false){
  if(s.ended)return;
  s.ended=true;sockets.delete(s);
  if(s.id&&!s.pending){
   const player=arena.players.get(s.id);
   if(unexpected&&!draining&&!arena.end&&s.resume&&player){
    // Preserve state for a short transport interruption. The body stays
    // vulnerable. Rejoining cannot reset health, ammo, cooldowns or scores.
    player.controls.clear();player.controls.yaw=player.yaw;player.controls.pitch=player.pitch;
    const key=s.resume,id=s.id,until=now()+8000;
    const timeout=setTimeout(()=>{
     if(reservations.delete(key))arena.leave(id)
    },8000);timeout.unref();
    reservations.set(key,{id,until,timeout,limiter:s.limiter,errors:s.errors});
   }else arena.leave(s.id)
  }
  clearTimeout(s.timeout);
  if(s.ws.readyState===WebSocket.OPEN)s.ws.close(code);
  if(s.ws.readyState!==WebSocket.CLOSED){
   const timer=setTimeout(()=>s.ws.terminate(),500);timer.unref();s.ws.once('close',()=>clearTimeout(timer));
  }
 }
 function register(ws){
  const s={ws,limiter:throttle(),id:null,out:0,last:-1,ended:false,timeout:null,flow:new SnapshotFlow(hz),errors:0,seen:now()};
  sockets.add(s);
  s.timeout=setTimeout(()=>{stats.unbound++;release(s,1008)},5000);s.timeout.unref();
  ws.on('error',err=>{
   const network=err.code==='ECONNRESET'||err.code==='EPIPE';
   release(s,network?1011:1008,network)
  });
  ws.on('close',code=>release(s,1000,code===1006));
  ws.on('pong',()=>{s.seen=now()});
  ws.on('message',(data,binary)=>{
   if(s.ended)return;
   const t=now();
   if(!permit(s.limiter,t)){stats.rate++;release(s,1008);return}
   const m=binary?null:fromClient(data.toString());
   if(!m){stats.invalid++;if(!s.id||++s.errors>=4)release(s,1008);return}
   if(m.seq<=s.last||m.seq>s.last+256){stats.replayed++;if(++s.errors>=4)release(s,1008);return}
   s.last=m.seq;s.seen=t;
   if(!s.id){
    if(m.type==='resume'&&m.seq===0){
     const pending=reservations.get(m.payload.token);
     if(!pending||pending.until<=t||!arena.players.has(pending.id)){
      stats.unbound++;release(s,1008);return;
     }
     reservations.delete(m.payload.token);clearTimeout(pending.timeout);clearTimeout(s.timeout);
     s.id=pending.id;s.limiter=pending.limiter;s.errors=pending.errors;
     stats.resumes++;welcome(s,true);send(s,'snapshot',arena.snapshot(s.id));return;
    }
    const {ticket,primary,secondary,actor}=m.payload;
    if(m.type!=='join'||m.seq!==0||!(tickets.get(ticket)>t)||!weapons[primary]||!weapons[secondary]){
     stats.unbound++;release(s,1008);return;
    }
    tickets.delete(ticket);
    s.id='p'+(++next);s.pending={primary,secondary,actor};
    clearTimeout(s.timeout);
    // The client builds its map and compiles shaders before taking a spawn.
    // No placeholder actor can take damage, score or reveal other players.
    s.timeout=setTimeout(()=>release(s,1008),90000);s.timeout.unref();
    welcome(s,false);
    return;
   }
   if(m.type==='ready'&&s.pending){
    const player=arena.join(s.id,s.pending);
    if(!player){release(s,1008);return}
    s.pending=null;clearTimeout(s.timeout);
    send(s,'snapshot',arena.snapshot(s.id));
    return;
   }
   if(m.type==='leave'){release(s);return}
   if(s.pending||m.type!=='input'){stats.invalid++;release(s,1008);return}
   if(!arena.end)arena.input(s.id,m.payload);
  });
 }
 // Wall clock is sampled only on the host. A stalled process may catch up a
 // bounded number of ticks, never an unbounded burst of shots from clients.
 const frameMs=1000/hz;
 let last=now(),accumulator=0,lastPing=last;
 function tick(){
  const at=now(),delta=at-last;last=at;
  if(at-lastPing>5000){
   lastPing=at;
   for(const s of sockets){
    if(at-s.seen>16000)release(s,1008);
    else if(s.ws.readyState===WebSocket.OPEN)s.ws.ping();
   }
  }
  if(!arena.players.size||arena.end){accumulator=0;return}
  if(!started){started=true;accumulator=0;return}
  accumulator+=delta;
  if(accumulator>frameMs*4){
   stats.droppedSteps+=Math.max(0,Math.floor(accumulator/frameMs)-4);
   accumulator=frameMs*4;
  }
  if(accumulator<frameMs)return;
  while(accumulator>=frameMs&&!arena.end){arena.step();accumulator-=frameMs}
  for(const s of sockets)if(s.id&&!s.pending)send(s,'snapshot',arena.snapshot(s.id));
 }
 await new Promise((resolve,reject)=>{
  server.once('error',reject);
  server.listen(port,LOCAL,()=>{server.off('error',reject);resolve()})
 });
 origin='http://'+LOCAL+':'+server.address().port;
 const url=origin.replace('http:','ws:')+'/match';
 const timer=setInterval(tick,Math.max(3,Math.floor(frameMs*.44)));
 async function close(){
  if(draining)return;
  draining=true;clearInterval(timer);tickets.clear();
  for(const entry of reservations.values())clearTimeout(entry.timeout);
  reservations.clear();
  for(const s of sockets){release(s,1001);s.ws.terminate()}
  wss.close();arena.dispose();server.closeAllConnections();
  await new Promise(resolve=>server.close(resolve));
 }
 return {arena,issueTicket,origin,url,stats,close};
}
