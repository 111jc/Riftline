// Versioned network boundary. The offline game owns the simulation.
// A connected transport can exchange input and authoritative snapshots;
// incoming messages never mutate game state directly.
export const protocol=2;
const states=['join','input','snapshot','leave','ack'];
const keys=['KeyW','KeyS','KeyA','KeyD','ShiftLeft','Space','KeyC','KeyQ','KeyE','KeyR','KeyG','KeyF','KeyT','KeyX','KeyH','KeyZ','KeyV','Digit1','Digit2','ArrowLeft','ArrowRight','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','KeyY','KeyJ','KeyK','KeyL','KeyB'];
const coords=p=>[p.x,p.y,p.z].map(v=>Math.round(v*1000)/1000);
const bits=(input,f)=>keys.reduce((n,key,j)=>input[f](key)?n|(1<<j):n,0);
const quant=n=>Math.round(n*10000)/10000;
export function decode(packet){
 if(typeof packet!=='string'||packet.length>65536)return null;
 let m;
 try{m=JSON.parse(packet)}catch{return null}
 if(!m||m.v!==protocol||!states.includes(m.type)||!Number.isSafeInteger(m.seq)||m.seq<0||typeof m.peer!=='string'||!/^[\w.-]{1,40}$/.test(m.peer)||!m.payload)return null;
 const p=m.payload;
 if(m.type==='input'&&(!Number.isInteger(p.keys)||!Number.isInteger(p.tap)||![p.yaw,p.pitch].every(Number.isFinite)))return null;
 if(m.type==='snapshot'&&(!Array.isArray(p.actors)||p.actors.length>128||!Number.isFinite(p.t)))return null;
 return m;
}
export function socketTransport(socket){
 return {
  send(packet){if(socket.readyState!==1||socket.bufferedAmount>262144)return false;socket.send(packet);return true},
  listen(handle){const fn=e=>handle(e.data);socket.addEventListener('message',fn);return ()=>socket.removeEventListener('message',fn)},
  close(){socket.close()}
 };
}
export function localPair(){
 const listeners=[new Set(),new Set()];
 return [0,1].map(i=>({
  listen(cb){listeners[i].add(cb);return ()=>listeners[i].delete(cb)},
  send(data){for(const cb of listeners[1-i])cb(data);return true},
  close(){listeners[i].clear()}
 }))
}
export class Session{
 constructor(game){this.game=game;this.tick=0;this.out=0;this.prev=new Map();this.callbacks=new Set();this.timer=0;this.transport=null}
 connect(transport,peer,authority=false){
  if(!/^[\w.-]{1,40}$/.test(peer))throw Error('Invalid peer');
  this.close();this.transport=transport;this.peer=peer;this.authority=authority;
  this.off=transport.listen(msg=>{
   const p=decode(msg);if(!p||p.peer===this.peer||p.seq<=(this.prev.get(p.peer)??-1))return;
   if(this.prev.size>=32&&!this.prev.has(p.peer))return;
   this.prev.set(p.peer,p.seq);
   for(const fn of this.callbacks)fn(p);
  });
  this.send('join',{mode:this.game.mode,map:this.game.map});
 }
 listen(fn){this.callbacks.add(fn);return ()=>this.callbacks.delete(fn)}
 send(type,payload){
  if(!this.transport)return;
  return this.transport.send(JSON.stringify({v:protocol,peer:this.peer,seq:this.out++,tick:this.tick,type,payload}))
 }
 snapshot(){
  const g=this.game;
  return {t:quant(g.time),map:g.map,mode:g.mode,revision:g.field.revision,points:g.director.points,
   player:{pos:coords(g.pos),yaw:quant(g.yaw),pitch:quant(g.pitch),hp:g.hp,armor:g.armor,weapon:g.index,car:g.car?.kind??-1},
   actors:g.director.actors.map(e=>({id:e.id,team:e.team,pos:coords(e.pos),hp:e.hp,variant:e.variant,yaw:quant(e.yaw)})),
   vehicles:g.fleet.cars.map(c=>[c.kind,...coords(c.pos),c.hp,quant(c.yaw)]),wave:g.director.wave};
 }
 advance(dt,inp){
  this.tick++;if(!this.transport)return;
  this.timer+=dt;const tap=bits(inp,'tap');
  if(this.timer<.05&&!tap&&!inp.trigger)return;
  this.timer=0;
  const g=this.game;
  this.send('input',{tap,keys:bits(inp,'key'),yaw:quant(g.yaw),pitch:quant(g.pitch),fire:inp.fire||inp.trigger,ads:inp.aim,wheel:Math.sign(inp.wheel),dx:inp.dx,dy:inp.dy});
  if(this.authority)this.send('snapshot',this.snapshot())
 }
 close(){
  if(this.transport){this.send('leave',{});this.off?.();this.transport.close?.()}
  this.prev.clear();this.transport=null;
 }
}
