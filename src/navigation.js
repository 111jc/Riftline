import {passable,cutFloor} from './field-cuts.js';
import {hullSpan} from './field-hulls.js';

// Same standing cylinder and step as Director.moveUnit. Half-metre samples
// capture openings centred between two whole metres and thin partitions
// that a 1 m lattice could completely miss.
const SCALE=2,R=.305,H=1.79,STEP=.44,EPS=.0001,INF=65535;
const clamp=(x,a,b)=>x<a?a:x>b?b:x;
function intersects(bounds,x,z,radius){
  const dx=x-clamp(x,bounds.x0,bounds.x1),dz=z-clamp(z,bounds.z0,bounds.z1);
  return dx*dx+dz*dz<=radius*radius+1e-9;
}
function intactCells(box,r,s){
  const b=box.hull||box;
  if(b.y1<=STEP+EPS||b.y0>=H-EPS)return null;
  // Allow a few centimetres at irregular corners for the sweep between
  // samples. Keep the exact cylinder for door jambs and wall breaches.
  const radius=box.hull?R+.046:R;
  const xmin=Math.max(1,Math.ceil((b.x0-radius)*SCALE+r));
  const xmax=Math.min(s-2,Math.floor((b.x1+radius)*SCALE+r));
  const zmin=Math.max(1,Math.ceil((b.z0-radius)*SCALE+r));
  const zmax=Math.min(s-2,Math.floor((b.z1+radius)*SCALE+r));
  const cells=[];
  for(let j=zmin;j<=zmax;j++)for(let i=xmin;i<=xmax;i++){
    const x=(i-r)/SCALE,z=(j-r)/SCALE;
    if(!intersects(b,x,z,radius))continue;
    if(box.hull){
      const span=hullSpan(b,x,z,radius);
      if(!span||span.lo>=H-EPS)continue;
      const top=span.hi;
      if(top<=STEP+EPS){
        if(top<-.1)continue;
        // Director.moveUnit refuses steep lips even if the first contact
        // is below step height. Use the same look-ahead across the rim.
        const next=hullSpan(b,x,z,radius+.145);
        if(!next||next.hi<=Math.max(0,top)+.17)continue;
      }
    }
    cells.push(j*s+i);
  }
  return cells.length?cells:null;
}
function aperture(box,k,r,s){
  const x=(k%s-r)/SCALE,z=(Math.floor(k/s)-r)/SCALE;
  if(passable(box,x,z,R,0,H))return true;
  if(box.y0>=STEP)return false;
  const sill=cutFloor(box,x,z,R,STEP);
  return sill>0&&passable(box,x,z,R,sill,sill+H);
}
function openCut(c){return c.open&&c.planes}

export class Footprint{
  constructor(field){
    this.field=field;
    this.r=Math.round(field.bound*SCALE);this.s=this.r*2+1;
    const n=this.s*this.s;
    this.wall=new Uint8Array(n);this.counts=new Uint16Array(n);
    this.queue=new Int32Array(n);this.mark=new Uint8Array(n);
    this.dirty=[];this.opened=[];this.watch=[];
    this.rev=0;this.length=-1;this.changed=0;this.onlyOpened=false;
    this.update();
  }
  index(x,z){
    const end=this.s-1;
    return clamp(Math.round(x*SCALE)+this.r,0,end)+clamp(Math.round(z*SCALE)+this.r,0,end)*this.s;
  }
  apply(entry){
    const {box,cells}=entry;
    const closed=box.dead,holes=!closed&&box.cuts?.some(openCut);
    entry.cuts=box.cuts;
    if(closed===entry.dead&&!holes&&!entry.holes)return;
    if(holes&&!entry.mask)entry.mask=new Uint8Array(cells.length);
    for(let i=0;i<cells.length;i++){
      const k=cells[i],was=!entry.dead&&!(entry.holes&&entry.mask[i]);
      const gap=holes&&aperture(box,k,this.r,this.s);
      const now=!closed&&!gap;
      if(holes)entry.mask[i]=gap?1:0;
      if(was===now)continue;
      this.counts[k]+=now?1:-1;
      if(!this.mark[k]){this.mark[k]=1;this.dirty.push(k)}
    }
    entry.holes=!!holes;entry.dead=closed;
  }
  build(){
    const {s,wall,counts}=this;
    wall.fill(0);counts.fill(0);this.watch.length=this.opened.length=0;
    for(const box of this.field.boxes){
      const cells=intactCells(box,this.r,s);
      if(!cells)continue;
      const entry={box,cells,dead:true,holes:false,cuts:null,mask:null};
      this.watch.push(entry);this.apply(entry);
    }
    for(const k of this.dirty){wall[k]=counts[k]?1:0;this.mark[k]=0}
    this.dirty.length=0;
    for(let k=0;k<s;k++)wall[k]=wall[s*(s-1)+k]=wall[k*s]=wall[k*s+s-1]=1;
    this.rev++;this.onlyOpened=false;this.changed=wall.length;
  }
  update(){
    const f=this.field,revision=f.revision;
    if(this.length===f.boxes.length&&revision!==undefined&&this.sourceRev===revision)return false;
    this.sourceRev=revision;
    if(this.length!==f.boxes.length){
      this.length=f.boxes.length;this.build();return true;
    }
    // updateShape assigns a fresh cuts array. Primitive HP changes, decals,
    // upper-storey damage and unrelated fields never dirty a walking cell.
    for(const entry of this.watch){
      const b=entry.box;
      if(b.dead!==entry.dead||b.cuts!==entry.cuts)this.apply(entry);
    }
    let changed=0,opened=0;
    for(const k of this.dirty){
      this.mark[k]=0;
      const blocked=this.counts[k]?1:0;
      if(this.wall[k]===blocked)continue; // Another object still covers it.
      this.wall[k]=blocked;changed++;
      if(!blocked)this.opened[opened++]=k;
    }
    this.dirty.length=0;
    if(!changed)return false;
    this.changed=changed;this.opened.length=opened;
    this.onlyOpened=opened===changed;this.rev++;return true;
  }
  goal(k){
    if(!this.wall[k])return k;
    const {s,wall}=this,i=k%s,j=Math.floor(k/s),limit=8*SCALE;
    let nearest=k,best=Infinity;
    for(let d=1;d<=limit&&d*d<best;d++){
      for(let a=-d;a<=d;a++)for(let side=0;side<4;side++){
        const x=i+(side<2?a:side===2?-d:d),z=j+(side>=2?a:side===0?-d:d);
        if(x<=0||z<=0||x>=s-1||z>=s-1)continue;
        const n=x+z*s,dist=a*a+d*d;
        if(dist<best&&!wall[n]){best=dist;nearest=n}
      }
    }
    return nearest;
  }
}

export class PatrolGrid{
  constructor(field,footprint=new Footprint(field)){
    this.base=footprint;
    this.cost=new Uint16Array(footprint.wall.length);this.cost.fill(INF);
    this.rev=-1;this.cool=0;this.last=-1;this.raw=-1;
    this.builds=0;this.repairs=0;this.visited=0;this.used=false;
  }
  // A complete field uses the common scratch queue. The closed perimeter
  // permits a straight four-neighbour expansion without per-node allocation.
  flood(goal){
    const {queue:q,wall,s}=this.base,cost=this.cost;
    this.builds++;cost.fill(INF);
    if(wall[goal])return;
    let tail=1;q[0]=goal;cost[goal]=0;
    for(let i=0;i<tail;i++){
      const k=q[i],c=cost[k]+1;
      if(!wall[k+1]&&cost[k+1]===INF){cost[k+1]=c;q[tail++]=k+1}
      if(!wall[k-1]&&cost[k-1]===INF){cost[k-1]=c;q[tail++]=k-1}
      if(!wall[k+s]&&cost[k+s]===INF){cost[k+s]=c;q[tail++]=k+s}
      if(!wall[k-s]&&cost[k-s]===INF){cost[k-s]=c;q[tail++]=k-s}
    }
    this.visited=tail;
  }
  repair(){
    // A new opening can only shorten distances. Seed both sides from the
    // existing field and relax costs until the old paths are already better.
    // For a major shortcut use a bounded fallback to one linear flood.
    const {queue:q,wall,s,opened}=this.base,cost=this.cost;
    const limit=Math.min(12288,q.length>>2);
    if(opened.length>=limit)return false;
    let tail=0;
    for(const k of opened){
      const c=Math.min(cost[k-1],cost[k+1],cost[k-s],cost[k+s])+1;
      if(c<cost[k]){cost[k]=c;q[tail++]=k}
    }
    for(let i=0;i<tail;i++){
      if(tail>=limit)return false;
      const k=q[i],c=cost[k]+1;
      if(!wall[k+1]&&cost[k+1]>c){cost[k+1]=c;q[tail++]=k+1}
      if(!wall[k-1]&&cost[k-1]>c){cost[k-1]=c;q[tail++]=k-1}
      if(!wall[k+s]&&cost[k+s]>c){cost[k+s]=c;q[tail++]=k+s}
      if(!wall[k-s]&&cost[k-s]>c){cost[k-s]=c;q[tail++]=k-s}
    }
    this.repairs++;this.visited=tail;return true;
  }
  refresh(target){
    const base=this.base,raw=base.index(target.x,target.z);
    if(this.rev===base.rev&&(this.raw===raw||this.cool>0))return false;
    const goal=base.goal(raw);
    this.raw=raw;
    if(this.last===goal&&this.rev===base.rev)return false;
    const incremental=this.rev+1===base.rev&&base.onlyOpened&&this.last===goal&&this.cost[goal]===0;
    if(!incremental||!this.repair())this.flood(goal);
    this.last=goal;this.rev=base.rev;this.cool=.32;return true;
  }
  update(target,dt){
    this.cool-=dt;this.base.update();
    return this.refresh(target);
  }
  steer(p,out){
    this.used=true;
    const idx=this.base.index(p.x,p.z),{cost}=this,{wall,s,r}=this.base;
    const ix=idx%s,iz=Math.floor(idx/s);
    let best=INF,xx=0,zz=0;
    for(let z=-1;z<=1;z++)for(let x=-1;x<=1;x++){
      const k=idx+z*s+x;
      if(ix+x<=0||ix+x>=s-1||iz+z<=0||iz+z>=s-1||wall[k]||cost[k]===INF)continue;
      if(z&&x&&(wall[idx+x]||wall[idx+z*s]))continue;
      const tx=(ix+x-r)/SCALE-p.x,tz=(iz+z-r)/SCALE-p.z;
      const d=cost[k]+(tx*tx+tz*tz)*.72;
      if(d<best){xx=tx;zz=tz;best=d}
    }
    if(best===INF)return false;
    out.set(xx,0,zz).normalize();return true;
  }
}

// Share collision refresh and spread expensive rebuilds across frames.
// Queries are served from the last valid route while a newer one is pending.
export class PatrolScheduler{
  constructor(grids){
    this.grids=grids;this.base=grids[0].base;
    this.targets=Array(grids.length).fill(null);this.cursor=0;
  }
  update(dt){
    const {grids,targets}=this,n=grids.length;
    this.base.update();
    for(let i=0;i<n;i++)grids[i].cool-=dt;
    let ran=false;
    for(let i=0;i<n;i++){
      const k=(this.cursor+i)%n,grid=grids[k],target=targets[k];
      if(!target||(!grid.used&&grid.last>=0))continue;
      grid.used=false;
      if(!grid.refresh(target))continue;
      this.cursor=(k+1)%n;ran=true;break;
    }
    return ran;
  }
}
