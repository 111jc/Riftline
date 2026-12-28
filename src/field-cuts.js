// Convex, irregular punches in world space. Both the collision queries and
// the triangle cutter consume these planes. Plane interiors obey n·p <= w.
const EPS=1e-7;
export const component=['x','y','z'];
export const minKey=['x0','y0','z0'],maxKey=['x1','y1','z1'];
export const clampN=(x,a,b)=>x<a?a:x>b?b:x;
export function majorAxis(n) {
  const x=Math.abs(n.x),y=Math.abs(n.y),z=Math.abs(n.z);
  return x>=y&&x>=z?0:y>=z?1:2;
}
export function planeAxes(axis) {
  return axis===0?[2,1]:axis===1?[0,2]:[0,1];
}
export function cuttable(b) {
  if(!b||b.dead||!b.maxHp||b.kind==='glass'||b.noCut)return false;
  if(b.fracture||b.panelType)return true;
  const w=b.x1-b.x0,h=b.y1-b.y0,d=b.z1-b.z0;
  if(Math.min(w,h,d)<.018)return false;
  if(b.kind==='wood')return Math.min(w,d)>.27&&h<Math.max(w,d)*2.63;
  if(b.kind!=='metal'&&b.kind!=='concrete')return false;
  // Exclude pipework, curved vessels, antennas and machinery with coarse
  // envelope colliders. These retain their independent structural health.
  return (h<=.4&&Math.min(w,d)>.87)||
    (Math.min(w,d)<=.63&&Math.max(w,d)>=1.18&&h>.59);
}
export function wallAxis(b) {
  if(b.fracture){
    const a=b.fracture.outside[0],c=b.fracture.inside[0];
    return Math.abs(a[0]-c[0])>Math.abs(a[2]-c[2])?0:2;
  }
  const x=b.x1-b.x0,y=b.y1-b.y0,z=b.z1-b.z0;
  return x<=z&&x<=y?0:y<=z?1:2;
}
export function classify(b) {
  if(b.material)return b.material;
  if(b.kind==='metal'){
    const thin=Math.min(b.x1-b.x0,b.z1-b.z0,b.y1-b.y0)<.136;
    if(b.fracture||b.panelType==='container'||thin&&Math.max(b.x1-b.x0,b.z1-b.z0)>1.08)return 'thinMetal';
  }
  return b.kind;
}
export function inset(b,axis,v) {
  if(b.panelType==='crate')return axis===1?.02:.0525;
  if(b.panelType==='container')return axis===1?.04:.05;
  if(b.panelType==='barrier'&&axis!==1)return v>b.y0+.28?.125:0;
  return 0;
}
function plane(x,y,z,w) {
  const s=1/(Math.hypot(x,y,z)||1);
  return [x*s,y*s,z*s,w*s];
}
export const evalPlane=(p,x,y,z)=>p[0]*x+p[1]*y+p[2]*z-p[3];
export function cutPoint(c,uv,d,scale=1) {
  const a=c.front-c.sign*d,out=[0,0,0];
  out[c.axis]=a;
  out[c.u]=c.cu+(a-c.front)*c.du+uv[0]*scale;
  out[c.v]=c.cv+(a-c.front)*c.dv+uv[1]*scale;
  return out;
}
function cross(a,b,p) {return (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);}
function hull(p) {
  p.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const h=[];
  for(const q of p){
    while(h.length>1&&cross(h.at(-2),h.at(-1),q)<=0)h.pop();
    h.push(q);
  }
  const a=h.length;
  for(let i=p.length-2;i>=0;i--){
    const q=p[i];
    while(h.length>a&&cross(h.at(-2),h.at(-1),q)<=0)h.pop();
    h.push(q);
  }
  h.pop();return h;
}
export function randomCut(seed) {
  let s=seed>>>0;
  return ()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296};
}
// A descriptor is small enough to persist without any geometry. All pieces
// crossed by the same charge use the same seed and world-space profile.
export function prepareCut(c,b) {
  const {axis,sign,radius:r,seed}=c;
  const [u,v]=planeAxes(axis);
  c.u=u;c.v=v;
  const margin=inset(b,axis,c.cv);
  c.front=b[sign>0?maxKey[axis]:minKey[axis]]-sign*margin;
  c.thickness=Math.max(.012,b[maxKey[axis]]-b[minKey[axis]]-margin*2);
  c.depth=c.open?c.thickness:Math.min(c.thickness*.92,Math.max(.004,c.depth));
  const rng=randomCut(seed),points=[];
  const n=c.blast?23:c.open?15:11,phase=rng()*Math.PI*2;
  const material=classify(b);
  const sx=material==='wood'?1.32:1;
  const sy=material==='wood'?.71:material==='thinMetal'?.956:1;
  for(let i=0;i<n;i++){
    const a=phase+Math.PI*2*(i+(rng()-.5)*.49)/n;
    const rho=r*(.79+rng()*.364);
    points.push([sx*rho*Math.cos(a),sy*rho*Math.sin(a)]);
  }
  c.ring=hull(points);
  c.planes=[];
  const taper=c.open?0:.61/Math.max(.041,c.depth);
  c.innerScale=1-c.depth*taper;
  for(let i=0;i<c.ring.length;i++){
    const a=c.ring[i],e=c.ring[(i+1)%c.ring.length];
    const nu=e[1]-a[1],nv=a[0]-e[0],edge=nu*a[0]+nv*a[1];
    const normal=[0,0,0];
    normal[u]=nu;normal[v]=nv;
    normal[axis]=-nu*c.du-nv*c.dv-edge*taper*sign;
    c.planes.push(plane(...normal,edge+nu*c.cu+nv*c.cv+normal[axis]*c.front));
  }
  if(!c.open){
    const p=[0,0,0,c.depth-sign*c.front];p[axis]=-sign;c.planes.push(p);
  }
  return c;
}

// Clip an axis-aligned envelope interval against the union of the open
// cavities. The first point outside the union is the next material contact.
// A narrow, angled shot can hit a sidewall even after clearing the entry.
export function remainingRay(b,x,y,z,dx,dy,dz,start,end) {
  const cuts=b.cuts;
  let at=Math.max(start,.0001),side=null,materialEnd=end;
  for(let k=0;k<=cuts.length;k++){
    let far=at,face=null;
    materialEnd=end;
    for(let j=0;j<cuts.length;j++){
      const c=cuts[j];
      if(!c.planes)continue;
      let lo=at,hi=end+1,outer=null;
      for(const p of c.planes){
        const value=p[3]-p[0]*x-p[1]*y-p[2]*z;
        const delta=p[0]*dx+p[1]*dy+p[2]*dz;
        if(Math.abs(delta)<1e-12){
          if(value<-EPS){hi=-Infinity;break;}
        }else if(delta>0){
          const t=value/delta;
          if(t<hi){hi=t;outer=p;}
        }else lo=Math.max(lo,value/delta);
        if(hi<lo-EPS)break;
      }
      if(hi<=lo+EPS)continue;
      if(lo>at+EPS){materialEnd=Math.min(materialEnd,lo);continue;}
      if(hi>=end-EPS)return null;
      if(hi>far){far=hi;face=outer;}
    }
    if(far<=at+EPS)break;
    side=face;at=far;
  }
  return at<end-EPS?{at,side,end:materialEnd}:null;
}

// Conservative cylinder coverage test. Narrow slits admit rays while still
// supporting a body. For overlapping breaches, recursively test sub-volumes
// so that two nearby large holes can join into a traversable opening.
function covered(cuts,x0,x1,y0,y1,z0,z1,x,z,r,depth) {
  const nearX=clampN(x,x0,x1)-x,nearZ=clampN(z,z0,z1)-z;
  if(nearX*nearX+nearZ*nearZ>r*r+EPS)return true;
  let candidates=0;
  for(const cut of cuts){
    if(!cut.open||!cut.planes)continue;
    let all=true,intersects=true;
    for(const p of cut.planes){
      const [a,b,c,d]=p;
      const top=b*(b<0?y0:y1);
      const maxRect=a*(a<0?x0:x1)+c*(c<0?z0:z1);
      const minRect=a*(a<0?x1:x0)+c*(c<0?z1:z0);
      if(minRect+b*(b<0?y1:y0)>d+EPS){intersects=false;all=false;break;}
      if(top+maxRect>d+EPS&&top+a*x+c*z+Math.sqrt(a*a+c*c)*r>d+EPS)all=false;
    }
    if(all)return true;
    if(intersects)candidates++;
  }
  if(depth<=0||candidates<2)return false;
  const dx=x1-x0,dy=y1-y0,dz=z1-z0;
  if(dy>=dx&&dy>=dz){
    const m=(y0+y1)*.5;
    return covered(cuts,x0,x1,y0,m,z0,z1,x,z,r,depth-1)&&covered(cuts,x0,x1,m,y1,z0,z1,x,z,r,depth-1);
  }
  if(dx>=dz){
    const m=(x0+x1)*.5;
    return covered(cuts,x0,m,y0,y1,z0,z1,x,z,r,depth-1)&&covered(cuts,m,x1,y0,y1,z0,z1,x,z,r,depth-1);
  }
  const m=(z0+z1)*.5;
  return covered(cuts,x0,x1,y0,y1,z0,m,x,z,r,depth-1)&&covered(cuts,x0,x1,y0,y1,m,z1,x,z,r,depth-1);
}
export function passable(b,x,z,r,bottom,top){
  if(top<=b.y0||bottom>=b.y1)return true;
  if(!b.cuts?.length)return false;
  return covered(b.cuts,Math.max(x-r,b.x0),Math.min(x+r,b.x1),Math.max(bottom,b.y0),Math.min(top,b.y1),
    Math.max(z-r,b.z0),Math.min(z+r,b.z1),x,z,r,4);
}
// Find the lowest sill / highest lintel across the overlap of a capsule
// and a cut, rather than treating the old full panel as a stair step.
export function cutFloor(b,x,z,r,top){
  let lo=b.y0,hi=Math.min(b.y1,top);
  if(hi<=lo)return 0;
  if(!passable(b,x,z,r,hi-.0001,hi))return b.y1<=top+.0001?b.y1:0;
  if(passable(b,x,z,r,lo,hi))return 0;
  const end=hi;
  for(let k=0;k<11;k++){
    const mid=(lo+hi)*.5;
    if(passable(b,x,z,r,mid,end))hi=mid;else lo=mid;
  }
  return hi;
}
export function cutCeiling(b,x,z,r,bottom){
  let lo=Math.max(b.y0,bottom),hi=b.y1;
  if(hi<=lo)return Infinity;
  if(!passable(b,x,z,r,lo,lo+.0001))return b.y0>=bottom-.0001?b.y0:Infinity;
  if(passable(b,x,z,r,lo,hi))return Infinity;
  const start=lo;
  for(let k=0;k<11;k++){
    const mid=(lo+hi)*.5;
    if(passable(b,x,z,r,start,mid))lo=mid;else hi=mid;
  }
  return lo;
}
export function contains(c,p) {
  if(!c.planes)return false;
  for(const n of c.planes)if(evalPlane(n,p.x,p.y,p.z)>EPS)return false;
  return true;
}
// Area is used only to decide when the remaining skin loses support. The
// actual shape and occlusion continue to use the detailed polygonal cut.
export function lossRatio(b,c){
  if(!b.cuts?.length||!c.open)return 0;
  const u=c.u,v=c.v,axis=c.axis,minU=b[minKey[u]],minV=b[minKey[v]],w=b[maxKey[u]]-minU,h=b[maxKey[v]]-minV;
  if(c.radius<Math.min(w,h)*.14&&b.cuts.length<3)return 0;
  let missing=0;
  const p=[0,0,0];p[axis]=(b[minKey[axis]]+b[maxKey[axis]])*.5;
  for(let i=0;i<9;i++)for(let j=0;j<9;j++){
    p[u]=minU+w*(i+.5)/9;p[v]=minV+h*(j+.5)/9;
    for(const cut of b.cuts)if(cut.open&&cut.planes.every(n=>evalPlane(n,p[0],p[1],p[2])<=EPS)){
      missing++;break;
    }
  }
  return missing/81;
}

