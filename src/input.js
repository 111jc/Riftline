import {defaultBindings,normalizeBindings,isWheel} from './keybindings.js';
// Reject isolated recenter packets without smoothing ordinary fine aim.
// Keep a suspicious packet for one short interval only. A second, aligned
// movement confirms a rapid flick. A lone outlier is never applied later.
export class LookFilter {
 constructor(){this.reset(0)}
 reset(t){this.ignoreUntil=t+72;this.clear()}
 clear(){this.last=-1e6;this.vx=0;this.vy=0;this.lag=null}
 push(inp,x,y,t,level=1){
  if(!Number.isFinite(x+y+t)||t<this.ignoreUntil)return;
  const n=Math.hypot(x,y);
  if(n<.01)return;
  if(t<this.last||t-this.last>85)this.clear();
  const prev=Math.hypot(this.vx,this.vy);
  const aligned=(this.vx*x+this.vy*y)>.39*n*prev;
  const limit=level===2?33:level===1?62:195;
  const cap=level===2?165:level===1?270:460;
  if(n>Math.max(cap*2,450)){this.clear();return}
  let dx=x,dy=y;
  if(this.lag){
   const l=this.lag;this.lag=null;
   const len=Math.hypot(l.x,l.y);
   if(t-l.t<24&&(l.x*x+l.y*y)>.65*len*n&&n>len*.26){
    dx+=l.x;dy+=l.y;
   }
  }
  if(dx===x&&dy===y&&n>limit&&(!aligned||n>prev*3.2+10)){
   this.lag={x,y,t};return;
  }
  this.vx=x;this.vy=y;this.last=t;
  const a=inp.dx+dx,b=inp.dy+dy;
  const ratio=Math.min(1,cap/Math.max(.001,Math.hypot(a,b)));
  inp.dx=a*ratio;inp.dy=b*ratio;
 }
}
export function applyMouse(filter,inp,event,profile){
 const samples=event.getCoalescedEvents?.();
 for(const s of samples?.length?samples:[event])filter.push(inp,s.movementX,s.movementY,s.timeStamp,profile.pointerGuard)
}

export class Controls {
 constructor(bindings=defaultBindings){
  this.down=new Set();this.once=new Set();this.pressed=new Map();this.configure(bindings)
 }
 configure(bindings){
  const map=normalizeBindings(bindings);
  this.physical=new Map(Object.entries(map).map(([action,code])=>[code,action]));
  this.reset();
 }
 resolve(code){return this.physical.get(code)}
 get controlHeld(){return this.pressed.has('ControlLeft')||this.pressed.has('ControlRight')}
 press(code,repeat=false){
  const key=this.resolve(code);
  if(!key||repeat||this.pressed.has(code))return false;
  this.pressed.set(code,key);
  if(key==='Mouse0')this.fire=this.trigger=true;
  else if(key==='Mouse2')this.aim=true;
  else if(isWheel(key))this.wheel+=key==='WheelUp'?-1:1;
  else {this.down.add(key);this.once.add(key)}
  if(isWheel(code))this.release(code);
  return true;
 }
 release(code){
  const key=this.pressed.get(code);
  if(!key)return;
  this.pressed.delete(code);
  if(key==='Mouse0')this.fire=false;
  else if(key==='Mouse2')this.aim=false;
  else this.down.delete(key);
  return key;
 }
 key(code){return this.down.has(code)}
 tap(code){return this.once.has(code)}
 axis(positive,negative){return +this.key(positive)-this.key(negative)}
 next(){this.once.clear();this.dx=this.dy=this.wheel=0;this.trigger=false}
 reset(){this.next();this.down.clear();this.pressed.clear();this.fire=this.aim=false}
}
