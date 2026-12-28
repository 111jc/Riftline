// One room connection. A local game never opens one. The game only passes
// a socket here after the user enters a separately started hosted session.
import {encodeKeys,encodeExtra} from './input-bits.js';
import {fromServer,pack} from './net/protocol.js';
export {protocol} from './net/protocol.js';
export function socketTransport(socket){
 return {
  send(packet){
   if(socket.readyState!==1||socket.bufferedAmount>65536)return false;
   try{socket.send(packet);return true}catch{return false}
  },
  listen(handle){
   const fn=e=>handle(e.data);socket.addEventListener('message',fn);
   return ()=>socket.removeEventListener('message',fn)
  },
  close(){socket.close()}
 }
}
export function localPair(){
 const listeners=[new Set(),new Set()];
 return [0,1].map(i=>({
  listen(cb){listeners[i].add(cb);return ()=>listeners[i].delete(cb)},
  send(data){for(const cb of listeners[1-i])cb(data);return true},
  close(){listeners[i].clear()}
 }))
}
const quant=v=>Math.round(v*1e5)/1e5;
export function intent(input,yaw,pitch){
 return {keys:encodeKeys(input,'key'),tap:encodeKeys(input,'tap'),extraKeys:encodeExtra(input,'key'),extraTap:encodeExtra(input,'tap'),
  yaw:quant(Math.atan2(Math.sin(yaw),Math.cos(yaw))),pitch:quant(Math.max(-1.56,Math.min(1.56,pitch))),
  fire:!!input.fire,trigger:!!input.trigger,ads:!!input.aim,wheel:Math.sign(input.wheel||0)};
}
export class Session{
 constructor(){
  this.transport=null;this.callbacks=new Set();this.out=0;this.previous=-1;this.hello=null;this.last=null;
 }
 connect(transport,ticket,{primary,secondary,actor},deferAdmission=false,resumeId=null){
  this.close();this.transport=transport;this.previous=-1;this.out=0;this.sentAt=-Infinity;
  this.pending=null;this.heldFire=false;this.pendingAt=0;this.admitted=false;this.progress=performance.now();
  this.off=transport.listen(msg=>{
   const m=fromServer(msg);
   if(!m||m.seq<=this.previous)return;
   const p=m.payload;
   if(m.type==='welcome'){
    if(this.hello)return;
    if(resumeId){
     if(!p.resumed||p.id!==resumeId)return;
     this.hello=p;this.admitted=true;
    }else{
     if(p.resumed)return;
     this.hello=p;
     if(!deferAdmission&&!this.ready())return;
    }
   }else{
    if(!this.hello||this.hello.id!==p.player.id||p.map!==this.hello.map||p.mode!==this.hello.mode||p.tick<=(this.last?.tick??-1))return;
    if(!this.admitted)return;
    this.hello.team=p.player.team;this.last=p;
   }
   this.progress=performance.now();this.previous=m.seq;
   for(const listen of this.callbacks)listen(m)
  });
  return resumeId?this.send('resume',{token:ticket}):this.send('join',{ticket,primary,secondary,actor});
 }
 resume(transport,token,id){return this.connect(transport,token,{},true,id)}
 listen(fn){this.callbacks.add(fn);return ()=>this.callbacks.delete(fn)}
 send(type,payload){
  if(!this.transport)return false;
  // Reserve the sequence number for a synchronous in-memory reply. Roll
  // back only if the transport rejected this packet before queueing it.
  const seq=this.out++;
  if(this.transport.send(pack(type,seq,payload)))return true;
  this.out=seq;return false
 }
 ready(){
  if(!this.hello||this.admitted)return false;
  this.admitted=true;
  if(this.send('ready',{}))return true;
  this.admitted=false;return false
 }
 push(input,yaw,pitch,now=performance.now(),force=false){
  if(!this.admitted||!this.transport)return false;
  const p=intent(input,yaw,pitch);
  // Always use the newest held keys. Carry one-shot edges through short
  // backpressure, never a movement or shot from a previous focus session.
  if(!force&&this.pending&&now-this.pendingAt<150){
   p.tap|=this.pending.tap;p.extraTap|=this.pending.extraTap;
   p.wheel=p.wheel||this.pending.wheel;p.trigger=p.trigger||this.pending.trigger;
  }else this.pendingAt=now;
  const fast=p.tap||p.extraTap||p.trigger||p.wheel||p.fire!==this.heldFire;
  const interval=1000/(fast?60:Math.min(this.hello.hz,60));
  if(!force&&now-this.sentAt<interval-.7||!this.send('input',p)){
   if(!this.pending||!(this.pending.tap||this.pending.extraTap||this.pending.trigger||this.pending.wheel))this.pendingAt=now;
   this.pending=p;return false
  }
  this.sentAt=now;this.pending=null;this.heldFire=p.fire;return true
 }
 close(){
  if(this.transport){
   this.off?.();
   if(this.hello)this.send('leave',{});
   this.transport.close?.();
  }
  this.transport=null;this.hello=this.last=null;this.off=null;this.admitted=false;this.pending=null;
 }
}
