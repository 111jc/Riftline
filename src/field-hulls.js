// Closed vertical mesh from the same vertex rings that draw a rock or a
// bending trunk. Projection extrema are evaluated over a disk, not just at
// the centre line, so a shoulder cannot enter a sloping or tapering face.
const EPS=1e-8;
function centre(row){
  const p=[0,0,0];
  for(const a of row)for(let k=0;k<3;k++)p[k]+=a[k]/row.length;
  return p;
}
export function makeHull(rings,indices=null){
  const h={x0:Infinity,x1:-Infinity,y0:Infinity,y1:-Infinity,z0:Infinity,z1:-Infinity,
    faces:[],lastX:Infinity,lastZ:Infinity,r:-1,lo:Infinity,hi:-Infinity};
  const n=rings[0].length;
  for(const row of rings)for(const p of row){
    h.x0=Math.min(h.x0,p[0]);h.x1=Math.max(h.x1,p[0]);
    h.y0=Math.min(h.y0,p[1]);h.y1=Math.max(h.y1,p[1]);
    h.z0=Math.min(h.z0,p[2]);h.z1=Math.max(h.z1,p[2]);
  }
  let winding=0;
  if(!indices)for(let j=0;j<n;j++){
    const a=rings[0][j],b=rings[0][(j+1)%n];
    winding+=a[0]*b[2]-b[0]*a[2];
  }
  function tri(a,b,c){
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
    const d=Math.hypot(x,y,z);
    if(d<1e-11)return;
    const sign=(winding>0?-1:1)/d;
    const gx=Math.abs(y)>1e-12?-x/y:0,gz=Math.abs(y)>1e-12?-z/y:0;
    const slope=Math.hypot(gx,gz);
    h.faces.push({a,b,c,ux,uy,uz,vx,vy,vz,nx:x*sign,ny:y*sign,nz:z*sign,
      x0:Math.min(a[0],b[0],c[0]),x1:Math.max(a[0],b[0],c[0]),
      z0:Math.min(a[2],b[2],c[2]),z1:Math.max(a[2],b[2],c[2]),
      det:-y,gx,gz,slope,sx:slope?gx/slope:0,sz:slope?gz/slope:0});
  }
  // Outward-wound, indexed scan geometry. Keep the exact reduced mesh
  // for both projectile and player queries, including its uneven top.
  if(indices){
    const p=rings[0];
    for(let i=0;i<indices.length;i+=3)tri(p[indices[i]],p[indices[i+1]],p[indices[i+2]]);
    return h;
  }
  const bottom=rings[0],base=centre(bottom),last=rings.at(-1),cap=centre(last);
  for(let i=0;i<n;i++){
    const j=(i+1)%n;
    tri(bottom[j],bottom[i],base);
    for(let k=1;k<rings.length;k++){
      const lo=rings[k-1],hi=rings[k];
      if(hi.length===1){tri(lo[i],lo[j],hi[0]);break}
      tri(lo[i],lo[j],hi[j]);tri(lo[i],hi[j],hi[i]);
    }
    if(last.length>1)tri(last[i],last[j],cap);
  }
  return h;
}

function inside(t,x,z){
  const a=x-t.a[0],b=z-t.a[2];
  const u=(a*t.vz-b*t.vx)/t.det,v=(b*t.ux-a*t.uz)/t.det;
  return u>=-EPS&&v>=-EPS&&u+v<=1+EPS;
}
function add(h,y){
  if(y<h.lo)h.lo=y;
  if(y>h.hi)h.hi=y;
}
function edge(h,a,b,x,z,r2){
  const dx=b[0]-a[0],dz=b[2]-a[2],px=x-a[0],pz=z-a[2];
  const d2=dx*dx+dz*dz,s=px*dx+pz*dz,c=px*px+pz*pz-r2;
  if(d2<1e-15){
    if(c<=EPS){add(h,a[1]);add(h,b[1])}
    return;
  }
  const disc=s*s-d2*c;
  if(disc< -EPS)return;
  const q=Math.sqrt(Math.max(0,disc)),lo=Math.max(0,(s-q)/d2),hi=Math.min(1,(s+q)/d2);
  if(lo>hi+EPS)return;
  const dy=b[1]-a[1];add(h,a[1]+dy*lo);add(h,a[1]+dy*hi);
}
// The edge/circle intersections and the plane's two tangent extrema
// exhaust the extrema of a linear height function over triangle ∩ disk.
// Result is borrowed until the next call for this hull.
export function hullSpan(h,x,z,r){
  if(h.lastX===x&&h.lastZ===z&&h.r===r)return h.lo<=h.hi?h:null;
  h.lastX=x;h.lastZ=z;h.r=r;h.lo=Infinity;h.hi=-Infinity;
  if(x+r<h.x0||x-r>h.x1||z+r<h.z0||z-r>h.z1)return null;
  const r2=r*r;
  for(const t of h.faces){
    if(x+r<t.x0||x-r>t.x1||z+r<t.z0||z-r>t.z1)continue;
    if(Math.abs(t.det)>1e-12){
      const y=t.a[1]+t.gx*(x-t.a[0])+t.gz*(z-t.a[2]);
      if(inside(t,x,z))add(h,y);
      if(t.slope&&r>0){
        if(inside(t,x+r*t.sx,z+r*t.sz))add(h,y+r*t.slope);
        if(inside(t,x-r*t.sx,z-r*t.sz))add(h,y-r*t.slope);
      }
    }
    if(r>0){
      edge(h,t.a,t.b,x,z,r2);edge(h,t.b,t.c,x,z,r2);edge(h,t.c,t.a,x,z,r2);
    }
  }
  return h.lo<=h.hi?h:null;
}

export function hullRay(h,x,y,z,dx,dy,dz,limit){
  let first=Infinity,second=Infinity,face=null,inside=false;
  for(const t of h.faces){
    const sx=x-t.a[0],sy=y-t.a[1],sz=z-t.a[2];
    const px=dy*t.vz-dz*t.vy,py=dz*t.vx-dx*t.vz,pz=dx*t.vy-dy*t.vx;
    const det=t.ux*px+t.uy*py+t.uz*pz;
    if(Math.abs(det)<1e-11)continue;
    const u=(sx*px+sy*py+sz*pz)/det;
    if(u< -EPS||u>1+EPS)continue;
    const qx=sy*t.uz-sz*t.uy,qy=sz*t.ux-sx*t.uz,qz=sx*t.uy-sy*t.ux;
    const v=(dx*qx+dy*qy+dz*qz)/det;
    if(v< -EPS||u+v>1+EPS)continue;
    const k=(t.vx*qx+t.vy*qy+t.vz*qz)/det;
    if(k< -EPS)continue;
    if(k<first-EPS){
      second=first;first=k;face=t;inside=dx*t.nx+dy*t.ny+dz*t.nz>0;
    }else if(k>first+EPS&&k<second)second=k;
  }
  if(!face)return null;
  const at=inside?.0001:Math.max(.0001,first);
  if(at>limit)return null;
  const end=inside?first:Number.isFinite(second)?second:first;
  return {at,end:Math.max(at,end),normal:inside?[-face.nx,-face.ny,-face.nz]:[face.nx,face.ny,face.nz]};
}

