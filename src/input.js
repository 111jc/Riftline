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
