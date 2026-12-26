import {clamp} from './data.js';
// Groups with the same destination reuse one breadth-first field. Static
// walkability is shared across the grids and refreshed after a breach.
export class Footprint{
 constructor(field){this.field=field;this.r=field.bound;this.s=this.r*2+1;this.wall=new Uint8Array(this.s**2);this.rev=-1}
 index(x,z){return clamp(Math.round(x)+this.r,0,this.s-1)+clamp(Math.round(z)+this.r,0,this.s-1)*this.s}
 update(){
  const {field:f,wall,r,s}=this;if(f.revision===this.rev)return;
  wall.fill(0);this.rev=f.revision;
  for(const b of f.boxes)if(!b.dead&&b.y1>.43&&b.y0<1.77){
   let x0=Math.max(0,Math.ceil(b.x0+r-.35)),x1=Math.min(s-1,Math.floor(b.x1+r+.35));
   if(x1<x0)continue;
   for(let z=Math.max(0,Math.ceil(b.z0+r-.35)),end=Math.min(s-1,b.z1+r+.35);z<=end;z++)wall.fill(1,z*s+x0,z*s+x1+1)
  }
  for(let k=0;k<s;k++)wall[k]=wall[s*(s-1)+k]=wall[k*s]=wall[k*s+s-1]=1;
 }
}
export class PatrolGrid{
 constructor(field,footprint=new Footprint(field)){
  this.base=footprint;this.cost=new Uint16Array(footprint.s**2);this.q=new Int32Array(this.cost.length);
  this.rev=-1;this.cool=0;this.last=-1;
 }
 update(target,dt){
  this.cool-=dt;if(this.cool>0)return;
  this.cool=.36;
  this.base.update();const {s:S,wall,rev}=this.base,{cost,q}=this;
  let goal=this.base.index(target.x,target.z);
  if(wall[goal]){
   let best=Infinity;
   for(let x=-8;x<=8;x++)for(let z=-8;z<=8;z++){
    const k=this.base.index(target.x+x,target.z+z),d=x*x+z*z;
    if(!wall[k]&&d<best){goal=k;best=d}
   }
  }
  if(this.last===goal&&this.rev===rev)return;this.last=goal;this.rev=rev;
  cost.fill(65535);if(wall[goal])return;
  let tail=1;q[0]=goal;cost[goal]=0;
  for(let i=0;i<tail;i++){
   const a=q[i],c=cost[a]+1;
   for(let j=0;j<4;j++){
    let b=a+(j===0?1:j===1?-1:j===2?S:-S);
    if(!wall[b]&&cost[b]>c){cost[b]=c;q[tail++]=b}
   }
  }
 }
 steer(p,out){
  const idx=this.base.index(p.x,p.z),{cost}=this,{wall,s:S}=this.base;
  let best=65535,xx=0,zz=0;
  for(let z=-1;z<=1;z++)for(let x=-1;x<=1;x++){
   const k=idx+z*S+x;
   if(wall[k]||cost[k]>=65535||(z&&x&&(wall[idx+x]||wall[idx+z*S])))continue;
   const tx=Math.round(p.x)+x-p.x,tz=Math.round(p.z)+z-p.z;
   const d=cost[k]+Math.hypot(tx,tz)*.47;
   if(d<best){xx=tx;zz=tz;best=d}
  }
  if(best===65535)return false;
  out.set(xx,0,zz).normalize();return true;
 }
}
