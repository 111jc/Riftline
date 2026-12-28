import {Vector3} from 'three';
import {classify,passable,remainingRay,cutFloor,cutCeiling} from './field-cuts.js';
import {makeHull,hullSpan,hullRay} from './field-hulls.js';

// Static world broadphase. Broken pieces stay in place as tombstones so cached AI
// references are stable. A ray visits only occupied cells along its path.
const SIZE = 4, EPS = .0001;
const byId=(a,b)=>a.id-b.id;
const clamp = (v,a,b) => v<a?a:v>b?b:v;
function nearXZ(b,x,z,r) {
  if(b.hull)b=b.hull;
  const dx=x-clamp(x,b.x0,b.x1), dz=z-clamp(z,b.z0,b.z1);
  return dx*dx+dz*dz <= r*r + 1e-9;
}

export function buildPhysics(bound, terrain, waterY=-1.25) {
  const extent=bound+SIZE*2, cells=Math.ceil(extent*2/SIZE);
  const grid=Array.from({length:cells*cells},()=>[]);
  const boxes=[];
  let tag=0;
  const cell=v=>clamp(Math.floor((v+extent)/SIZE),0,cells-1);
  function add(x,y,z,w,h,d,kind='concrete',hp=0) {
    return addBounds(x-w*.5,x+w*.5,y-h*.5,y+h*.5,z-d*.5,z+d*.5,kind,hp);
  }
  function addBounds(x0,x1,y0,y1,z0,z1,kind='concrete',hp=0){
    const b={
      x0,x1,y0,y1,z0,z1,
      id:boxes.length,kind,hp,maxHp:hp,dead:false,tag:0,spans:null,group:null,cuts:null,
    };
    boxes.push(b);
    for(let k=cell(b.z0),ke=cell(b.z1);k<=ke;k++) {
      for(let j=cell(b.x0),je=cell(b.x1);j<=je;j++)grid[j+k*cells].push(b);
    }
    return b;
  }
  // Keep the original owner and its stable save ID. A leaning trunk's
  // upper branches may span several more cells than its navigation box.
  function hull(rings,kind='concrete',hp=0,owner=null,indices=null){
    const h=makeHull(rings,indices);
    if(!owner){
      if(h.x0>bound+.45||h.x1< -bound-.45||h.z0>bound+.45||h.z1< -bound-.45)return null;
      owner=add((h.x0+h.x1)/2,(h.y0+h.y1)/2,(h.z0+h.z1)/2,
        h.x1-h.x0,h.y1-h.y0,h.z1-h.z0,kind,hp);
    }else{
      for(let k=cell(h.z0),ke=cell(h.z1);k<=ke;k++){
        for(let j=cell(h.x0),je=cell(h.x1);j<=je;j++){
          const list=grid[j+k*cells];
          if(!list.includes(owner))list.push(owner);
        }
      }
    }
    owner.hull=h;owner.noCut=true;
    return owner;
  }
  // Axial profiles share the mesh query path and the owner's destruction
  // lifetime, including stepped foundations and narrower upper sections.
  function lathe(owner,x,z,profile,n=16){
    return hull(profile.map(([y,r])=>Array.from({length:n},(_,i)=>{
      const angle=i*Math.PI*2/n;
      return [x+Math.sin(angle)*r,y,z+Math.cos(angle)*r];
    })),owner.kind,0,owner);
  }
  function sections(owner,profile){
    return hull(profile.map(([x,y,z,w,d])=>[
      [x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]
    ]),owner.kind,0,owner);
  }
  function floor(x,z,top=Infinity,r=.01) {
    let height=0;
    for(let k=cell(z-r),ke=cell(z+r);k<=ke;k++)for(let j=cell(x-r),je=cell(x+r);j<=je;j++){
      const list=grid[j+k*cells];
      for(let n=0;n<list.length;n++) {
        const b=list[n];
        const bounds=b.hull||b;
        if(b.dead||bounds.y1<=height||bounds.y0>top+EPS||!nearXZ(b,x,z,r))continue;
        if(b.hull){
          const span=hullSpan(b.hull,x,z,r);
          if(span&&span.hi<=top+EPS)height=Math.max(height,span.hi);
        }else if(b.cuts)height=Math.max(height,cutFloor(b,x,z,r,top));
        else if(b.y1<=top+EPS)height=b.y1;
      }
    }
    return height;
  }
  function ceiling(x,z,bottom=0,r=.01) {
    let height=Infinity;
    for(let k=cell(z-r),ke=cell(z+r);k<=ke;k++)for(let j=cell(x-r),je=cell(x+r);j<=je;j++){
      const list=grid[j+k*cells];
      for(let n=0;n<list.length;n++) {
        const b=list[n];
        const bounds=b.hull||b;
        if(b.dead||bounds.y0>=height||bounds.y1<bottom-EPS||!nearXZ(b,x,z,r))continue;
        if(b.hull){
          const span=hullSpan(b.hull,x,z,r);
          if(span&&span.lo>=bottom-EPS)height=Math.min(height,span.lo);
        }else if(b.cuts)height=Math.min(height,cutCeiling(b,x,z,r,bottom));
        else if(b.y0>=bottom-EPS)height=b.y0;
      }
    }
    return height;
  }
  // Swept circle with vertical step negotiation. The two axes are tested
  // separately to let the player keep sliding when a diagonal is blocked.
  function move(pos,dx,dz,r=.32,h=1.8,step=.42) {
    const runs=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/Math.max(.15,r*.65)));
    dx/=runs; dz/=runs;
    for(let i=0;i<runs;i++) {
      for(let axis=0;axis<2;axis++) {
        const delta=axis?dz:dx;
        if(!delta)continue;
        const x=clamp(pos.x+(axis?0:delta),r-bound,bound-r);
        const z=clamp(pos.z+(axis?delta:0),r-bound,bound-r);
        let raised=pos.y,blocked=false;
        for(let k=cell(z-r),ke=cell(z+r);k<=ke&&!blocked;k++)for(let j=cell(x-r),je=cell(x+r);j<=je&&!blocked;j++){
          const list=grid[j+k*cells];
          for(let n=0;n<list.length;n++) {
            const b=list[n];
            const bounds=b.hull||b;
            if(b.dead||bounds.y1<=pos.y+EPS||bounds.y0>=pos.y+h-EPS||!nearXZ(b,x,z,r))continue;
            let surface=b.y1;
            if(b.hull){
              const span=hullSpan(b.hull,x,z,r);
              if(!span||span.hi<=pos.y+EPS||span.lo>=pos.y+h-EPS)continue;
              surface=span.hi;
              // Enforce a walkable slope over a fixed distance. A very high
              // frame rate should never turn a cliff into a staircase.
              if(step>.1&&surface<=pos.y+step&&bounds.y1>pos.y+step){
                const ahead=Math.sign(delta)*.124;
                const probe=hullSpan(b.hull,x+(axis?0:ahead),z+(axis?ahead:0),r);
                if(probe&&probe.hi>surface+.185)surface=Infinity;
              }
            }
            if(b.cuts){
              if(passable(b,x,z,r,pos.y,pos.y+h))continue;
              if(step>0&&b.y1>pos.y+step&&b.y0<pos.y+step){
                const ledge=cutFloor(b,x,z,r,pos.y+step);
                if(ledge>pos.y&&passable(b,x,z,r,ledge,ledge+h)){
                  raised=Math.max(raised,ledge);continue;
                }
              }
            }
            if(surface>pos.y+step+EPS) {
              // If a new object overlapped the actor, always allow unwedging.
              // Standing in a breach is not an overlap with solid matter.
              // The unwedging exception must not let a player walk from a
              // clear opening sideways into either surviving jamb.
              const was=b.hull?hullSpan(b.hull,pos.x,pos.z,r-.0001):null;
              if((b.hull?was&&was.hi>pos.y+EPS&&was.lo<pos.y+h-EPS:nearXZ(b,pos.x,pos.z,r-.0001))&&
                  !(b.cuts&&passable(b,pos.x,pos.z,r,pos.y,pos.y+h))) {
                // A scan may jut out past its centre. Only permit escaping
                // an overlap when the next surface does not rise into us.
                const mid=axis?bounds.z0+bounds.z1:bounds.x0+bounds.x1;
                if(((axis?pos.z:pos.x)*2-mid)*delta>=0&&(!was||surface<=was.hi+EPS))continue;
              }
              blocked=true;break;
            }
            raised=Math.max(raised,surface);
          }
        }
        if(!blocked && (raised<=pos.y+EPS || ceiling(x,z,pos.y+h-EPS,r)>=raised+h-EPS)){
          pos.x=x;pos.z=z;pos.y=raised;
        }
      }
    }
    return pos;
  }
  // Local window shared by blast damage and traversal. Order is stable so
  // a chain reaction produces the same structural results as a full scan.
  function queryXZ(x,z,r,out=[],useOwnerBounds=false){
    out.length=0;
    const visit=++tag;
    for(let k=cell(z-r),ke=cell(z+r);k<=ke;k++)for(let j=cell(x-r),je=cell(x+r);j<=je;j++){
      const list=grid[j+k*cells];
      for(let i=0;i<list.length;i++){
        const b=list[i];
        if(b.dead||b.tag===visit)continue;
        b.tag=visit;
        const a=useOwnerBounds?b:b.hull||b;
        if(a.x1>=x-r&&a.x0<=x+r&&a.z1>=z-r&&a.z0<=z+r)out.push(b);
      }
    }
    return out.sort(byId);
  }
  function ray(o,d,max=500) {
    const ox=o.x,oy=o.y,oz=o.z,dx=d.x,dy=d.y,dz=d.z;
    if(!(max>0)||!Number.isFinite(ox+oy+oz+dx+dy+dz)||dx*dx+dy*dy+dz*dz<1e-16)return null;
    const ix=Math.abs(dx)<1e-10?(dx<0?-1e20:1e20):1/dx;
    const iy=Math.abs(dy)<1e-10?(dy<0?-1e20:1e20):1/dy;
    const iz=Math.abs(dz)<1e-10?(dz<0?-1e20:1e20):1/dz;
    const sx=dx<0?-1:1,sy=dy<0?-1:1,sz=dz<0?-1:1;
    let best=max,box=null,axis=0,ground=false,shallowWater=false,exitDist=0,cutFace=null;
    if(dy<0 && oy>=0) {
      let dist=-oy/dy;
      if(waterY>0&&oy>=waterY){
        const water=(waterY-oy)/dy;
        if(water<=best&&terrain(ox+dx*water,oz+dz*water)==='water'){
          dist=water;shallowWater=true;
        }
      }
      if(dist<=best) {best=dist;ground=true;}
    }
    const id=++tag;
    let j=cell(ox),k=cell(oz);
    let tx=(SIZE*(j+(sx>0?1:0))-extent-ox)*ix;
    let tz=(SIZE*(k+(sz>0?1:0))-extent-oz)*iz;
    const stepx=Math.abs(SIZE*ix),stepz=Math.abs(SIZE*iz);
    while(j>=0&&k>=0&&j<cells&&k<cells) {
      const list=grid[j+k*cells];
      for(let n=0;n<list.length;n++) {
        const owner=list[n],b=owner.hull||owner;
        if(owner.dead||owner.tag===id)continue;
        owner.tag=id;
        if((!dx&&(ox<b.x0||ox>b.x1))||(!dy&&(oy<b.y0||oy>b.y1))||(!dz&&(oz<b.z0||oz>b.z1)))continue;
        const nx=dx?((sx>0?b.x0:b.x1)-ox)*ix:-Infinity;
        const nz=dz?((sz>0?b.z0:b.z1)-oz)*iz:-Infinity;
        const ny=dy?((sy>0?b.y0:b.y1)-oy)*iy:-Infinity;
        const start=Math.max(nx,ny,nz);
        if(start>best)continue;
        const end=Math.min(dx?((sx>0?b.x1:b.x0)-ox)*ix:Infinity,dy?((sy>0?b.y1:b.y0)-oy)*iy:Infinity,dz?((sz>0?b.z1:b.z0)-oz)*iz:Infinity);
        if(end<Math.max(start,EPS))continue;
        if(owner.hull){
          const hit=hullRay(b,ox,oy,oz,dx,dy,dz,best);
          if(!hit)continue;
          best=hit.at;box=owner;exitDist=hit.end;
          const v=hit.normal;cutFace=[-v[0],-v[1],-v[2]];
          continue;
        }
        const remaining=b.cuts?remainingRay(b,ox,oy,oz,dx,dy,dz,start,end):null;
        if(b.cuts&&(!remaining||remaining.at>best))continue;
        best=remaining?remaining.at:Math.max(EPS,start);box=b;
        exitDist=remaining?remaining.end:end;cutFace=remaining?.side||null;
        axis=nx===start?0:ny===start?1:2;
      }
      if(Math.min(tx,tz)>best)break;
      if(tx<tz){tx+=stepx;j+=sx;}else{tz+=stepz;k+=sz;}
    }
    if(!box&&!ground)return null;
    const point=new Vector3(ox+dx*best,oy+dy*best,oz+dz*best);
    const normal=box?new Vector3(axis===0?-sx:0,axis===1?-sy:0,axis===2?-sz:0):new Vector3(0,1,0);
    if(cutFace)normal.set(-cutFace[0],-cutFace[1],-cutFace[2]);
    let kind=box?.kind||terrain(point.x,point.z);
    if(!box&&waterY>0&&kind==='water'&&!shallowWater)kind='dirt';
    if(!box&&kind==='water'){
      best=(waterY-oy)/dy;
      if(best>max||best<0)return null;
      point.set(ox+dx*best,waterY,oz+dz*best);
    }
    if(!box)exitDist=best;
    const exit=box?new Vector3(ox+dx*exitDist,oy+dy*exitDist,oz+dz*exitDist):point;
    return {dist:best,point,normal,box,kind,material:box?classify(box):kind,exitDist,exit,
      thickness:Math.max(0,exitDist-best),opened:false};
  }
  return {boxes,add,addBounds,hull,lathe,sections,move,floor,ceiling,ray,queryXZ};
}

