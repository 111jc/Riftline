import {Vector3} from 'three';

// Static world broadphase. Broken pieces stay in place as tombstones so cached AI
// references are stable. A ray visits only occupied cells along its path.
const SIZE = 4, EPS = .0001;
const clamp = (v,a,b) => v<a?a:v>b?b:v;
function nearXZ(b,x,z,r) {
  const dx=x-clamp(x,b.x0,b.x1), dz=z-clamp(z,b.z0,b.z1);
  return dx*dx+dz*dz <= r*r + 1e-9;
}

export function buildPhysics(bound, terrain) {
  const extent=bound+SIZE*2, cells=extent*2/SIZE;
  const grid=Array.from({length:cells*cells},()=>[]);
  const boxes=[];
  let tag=0;
  const cell=v=>clamp(Math.floor((v+extent)/SIZE),0,cells-1);
  function add(x,y,z,w,h,d,kind='concrete',hp=0) {
    const b={
      x0:x-w*.5,x1:x+w*.5,y0:y-h*.5,y1:y+h*.5,z0:z-d*.5,z1:z+d*.5,
      kind,hp,maxHp:hp,dead:false,tag:0,spans:null,group:null,
    };
    boxes.push(b);
    for(let k=cell(b.z0),ke=cell(b.z1);k<=ke;k++) {
      for(let j=cell(b.x0),je=cell(b.x1);j<=je;j++)grid[j+k*cells].push(b);
    }
    return b;
  }
  function floor(x,z,top=Infinity,r=.01) {
    let height=0;
    for(let k=cell(z-r),ke=cell(z+r);k<=ke;k++)for(let j=cell(x-r),je=cell(x+r);j<=je;j++){
      const list=grid[j+k*cells];
      for(let n=0;n<list.length;n++) {
        const b=list[n];
        if(!b.dead&&b.y1>height&&b.y1<=top+EPS&&nearXZ(b,x,z,r))height=b.y1;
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
        if(!b.dead&&b.y0<height&&b.y0>=bottom-EPS&&nearXZ(b,x,z,r))height=b.y0;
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
            if(b.dead||b.y1<=pos.y+EPS||b.y0>=pos.y+h-EPS||!nearXZ(b,x,z,r))continue;
            if(b.y1>pos.y+step+EPS) {
              // If a new object overlapped the actor, always allow unwedging.
              if(nearXZ(b,pos.x,pos.z,r-.0001)) {
                const mid=axis?b.z0+b.z1:b.x0+b.x1;
                if(((axis?pos.z:pos.x)*2-mid)*delta>=0)continue;
              }
              blocked=true;break;
            }
            raised=Math.max(raised,b.y1);
          }
        }
        if(!blocked && (raised<=pos.y+EPS || ceiling(x,z,pos.y+h-EPS,r)>=raised+h-EPS)){
          pos.x=x;pos.z=z;pos.y=raised;
        }
      }
    }
    return pos;
  }
  function ray(o,d,max=500) {
    const ox=o.x,oy=o.y,oz=o.z,dx=d.x,dy=d.y,dz=d.z;
    const ix=Math.abs(dx)<1e-10?(dx<0?-1e20:1e20):1/dx;
    const iy=Math.abs(dy)<1e-10?(dy<0?-1e20:1e20):1/dy;
    const iz=Math.abs(dz)<1e-10?(dz<0?-1e20:1e20):1/dz;
    const sx=dx<0?-1:1,sy=dy<0?-1:1,sz=dz<0?-1:1;
    let best=max,box=null,axis=0,ground=false;
    if(dy<0 && oy>=0) {
      const dist=-oy/dy;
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
        const b=list[n];
        if(b.dead||b.tag===id)continue;
        b.tag=id;
        const nx=((sx>0?b.x0:b.x1)-ox)*ix;
        const nz=((sz>0?b.z0:b.z1)-oz)*iz;
        const ny=((sy>0?b.y0:b.y1)-oy)*iy;
        const start=Math.max(nx,ny,nz);
        if(start>best)continue;
        const end=Math.min(((sx>0?b.x1:b.x0)-ox)*ix,((sy>0?b.y1:b.y0)-oy)*iy,((sz>0?b.z1:b.z0)-oz)*iz);
        if(end<Math.max(start,EPS))continue;
        best=Math.max(EPS,start);box=b;
        axis=nx===start?0:ny===start?1:2;
      }
      if(Math.min(tx,tz)>best)break;
      if(tx<tz){tx+=stepx;j+=sx;}else{tz+=stepz;k+=sz;}
    }
    if(!box&&!ground)return null;
    const point=new Vector3(ox+dx*best,oy+dy*best,oz+dz*best);
    const normal=box?new Vector3(axis===0?-sx:0,axis===1?-sy:0,axis===2?-sz:0):new Vector3(0,1,0);
    const kind=box?.kind||terrain(point.x,point.z);
    if(!box&&kind==='water'){
      best=(-1.25-oy)/dy;
      if(best>max)return null;
      point.set(ox+dx*best,-1.25,oz+dz*best);
    }
    return {dist:best,point,normal,box,kind};
  }
  return {boxes,add,move,floor,ceiling,ray};
}

