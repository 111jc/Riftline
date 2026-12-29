// Protocol 3 has separate directions. Client messages have no peer, clock,
// position, damage or score fields. The host owns identity and game time.
import {keyMask,extraMask} from '../input-bits.js';
import {V4_IDS} from '../v4/catalog.js';
import {validTraversal} from './traversal.js';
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
const actor=id=>int(id,0,V4_IDS.length-1);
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
   int(p.primary,0,65535)&&int(p.secondary,0,65535)&&p.primary!==p.secondary&&actor(p.actor))return m;
 return null;
}
// Pre-V4 protocol 3 snapshots may omit the appearance and pose extensions.
// If present, only the same catalogue and normalized phases are accepted.
const unit=v=>v===undefined||bounded(v,1)&&v>=0;
const member=p=>record(p)&&seat(p.id)&&int(p.team,0,1)&&(p.actor===undefined||actor(p.actor));
const point=v=>Array.isArray(v)&&v.length===3&&v.every(n=>bounded(n,500));
function body(p){
 return member(p)&&point(p.pos)&&(p.eyePos===undefined||point(p.eyePos))&&
   bounded(p.hp,1e4)&&bounded(p.yaw,16)&&bounded(p.pitch,2)&&int(p.weapon,0,65535)&&
   unit(p.jump)&&unit(p.switchProgress)&&unit(p.climb)&&unit(p.prone)&&unit(p.slide)&&unit(p.ads)&&
   unit(p.crouch)&&unit(p.speed)&&unit(p.sprint)&&unit(p.nearWall)&&(p.lean===undefined||bounded(p.lean,1))&&
   (p.grounded===undefined||typeof p.grounded==='boolean')&&(p.vault===undefined||int(p.vault,0,1))&&
   (p.reload===undefined||bounded(p.reload,60)&&p.reload>=0)&&
   (p.eye===undefined||bounded(p.eye,10))&&(p.climbHeight===undefined||bounded(p.climbHeight,10))&&
   (p.climbYaw===undefined||bounded(p.climbYaw,16))&&(p.grabDistance===undefined||bounded(p.grabDistance,10))&&
   (p.grabHeight===undefined||bounded(p.grabHeight,10))&&(p.ledgeHeight===undefined||bounded(p.ledgeHeight,10))&&
   (p.proneYaw===undefined||bounded(p.proneYaw,16))&&(p.crawlCycle===undefined||bounded(p.crawlCycle,1e8))&&
   validTraversal(p)
}
export function fromServer(data){
 const m=frame(data,maxSnapshotBytes);
 if(!m)return null;
 const p=m.payload;
 if(m.type==='welcome')return seat(p.id)&&int(p.map,0,7)&&[4,8].includes(p.mode)&&int(p.team,-1,1)&&int(p.hz,10,240)?m:null;
 if(m.type==='snapshot'&&Number.isSafeInteger(p.tick)&&p.tick>=0&&bounded(p.t,1e8)&&body(p.player)&&
   Array.isArray(p.actors)&&p.actors.length<=15&&p.actors.every(body)&&Array.isArray(p.scoreboard)&&p.scoreboard.length<=16&&p.scoreboard.every(member)&&
   Array.isArray(p.points)&&p.points.length===2&&p.points.every(v=>bounded(v,1e6))&&
   (p.explosions===undefined||Array.isArray(p.explosions)&&p.explosions.length<=32&&p.explosions.every(e=>
     record(e)&&int(e.id,1,2147483647)&&Array.isArray(e.pos)&&e.pos.length===3&&e.pos.every(v=>bounded(v,512))&&bounded(e.radius,16))))return m;
 return null;
}
