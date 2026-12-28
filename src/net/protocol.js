// Protocol 3 has separate directions. Client messages have no peer, clock,
// position, damage or score fields. The host owns identity and game time.
import {keyMask,extraMask} from '../input-bits.js';
export const protocol=3;
export const maxInputBytes=1024;
export const maxSnapshotBytes=65536;
const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const record=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const exact=(o,fields)=>record(o)&&Object.keys(o).length===fields.length&&fields.every(k=>Object.hasOwn(o,k));
const bounded=(v,limit)=>Number.isFinite(v)&&Math.abs(v)<=limit;
const word=(v,mask)=>int(v,-2147483648,2147483647)&&!(v&~mask);
const frameKeys=['v','seq','type','payload'];
const inputKeys=['keys','tap','extraKeys','extraTap','yaw','pitch','fire','trigger','ads','wheel'];
const joinKeys=['ticket','primary','secondary','actor'];
const seat=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,32}$/.test(id);
export function validInput(p){
 return exact(p,inputKeys)&&word(p.keys,keyMask)&&word(p.tap,keyMask)&&
  word(p.extraKeys,extraMask)&&word(p.extraTap,extraMask)&&
  bounded(p.yaw,Math.PI+.00001)&&bounded(p.pitch,Math.PI/2)&&
  typeof p.fire==='boolean'&&typeof p.trigger==='boolean'&&typeof p.ads==='boolean'&&int(p.wheel,-1,1)
}
function frame(data,max){
 if(typeof data!=='string'||data.length>max)return null;
 let m;try{m=JSON.parse(data)}catch{return null}
 return exact(m,frameKeys)&&m.v===protocol&&int(m.seq,0,2147483647)&&record(m.payload)?m:null;
}
export function pack(type,seq,payload){
 return JSON.stringify({v:protocol,seq,type,payload})
}
export function fromClient(data){
 const m=frame(data,maxInputBytes);
 if(!m)return null;
 const p=m.payload;
 if(m.type==='input')return validInput(p)?m:null;
 if(m.type==='resume')return exact(p,['token'])&&typeof p.token==='string'&&/^[A-Za-z0-9_-]{32}$/.test(p.token)?m:null;
 if(m.type==='leave'||m.type==='ready')return exact(p,[])?m:null;
 if(m.type==='join'&&exact(p,joinKeys)&&typeof p.ticket==='string'&&/^[A-Za-z0-9_-]{32}$/.test(p.ticket)&&
   int(p.primary,0,65535)&&int(p.secondary,0,65535)&&p.primary!==p.secondary&&int(p.actor,0,5))return m;
 return null;
}
function body(p){
 return record(p)&&seat(p.id)&&int(p.team,0,1)&&Array.isArray(p.pos)&&p.pos.length===3&&
   p.pos.every(n=>bounded(n,500))&&bounded(p.hp,1e4)&&bounded(p.yaw,16)&&bounded(p.pitch,2)&&int(p.weapon,0,65535)
}
export function fromServer(data){
 const m=frame(data,maxSnapshotBytes);
 if(!m)return null;
 const p=m.payload;
 if(m.type==='welcome')return seat(p.id)&&int(p.map,0,7)&&[4,8].includes(p.mode)&&int(p.team,-1,1)&&int(p.hz,10,240)?m:null;
 if(m.type==='snapshot'&&Number.isSafeInteger(p.tick)&&p.tick>=0&&bounded(p.t,1e8)&&body(p.player)&&
   Array.isArray(p.actors)&&p.actors.length<=15&&p.actors.every(body)&&Array.isArray(p.scoreboard)&&p.scoreboard.length<=16&&
   Array.isArray(p.points)&&p.points.length===2&&p.points.every(v=>bounded(v,1e6))&&
   (p.explosions===undefined||Array.isArray(p.explosions)&&p.explosions.length<=32&&p.explosions.every(e=>
     record(e)&&int(e.id,1,2147483647)&&Array.isArray(e.pos)&&e.pos.length===3&&e.pos.every(v=>bounded(v,512))&&bounded(e.radius,16))))return m;
 return null;
}
