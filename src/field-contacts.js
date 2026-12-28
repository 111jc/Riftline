// Foot traffic uses the lower vehicle silhouette in local space. A single
// centre capsule misses broad wheel arches, skids and nearly the whole boom.
// Each row gives rearward start/end, half-width, corner radius and Y interval.
// Rotor blades above head height are intentionally not hard collision.
const profiles=[
  [[-2.49,2.45,1.104,.224,.024,1.29],[-1.33,2.12,1.055,.196,1.23,2.13],
   [-.816,-.514,1.18,.093,1.17,1.846],[-1.32,1.54,.885,.197,2.08,2.54]],
  [[-1.11,1.111,.628,.166,.015,1.06],[-.47,.46,.502,.144,.95,1.39]],
  [[-1.94,1.938,.995,.179,.012,1.36],[-2.42,1.936,1.009,.524,.42,2.56],
   [-.59,.51,1.269,.087,.495,1.493],[-1.06,1.07,.502,.364,2.48,3.13],
   [1.66,2.58,.419,.254,1,2.26],[2.31,3.41,.277,.213,1.288,2.15],
   [3.12,5.42,.225,.191,1.49,2.144],[5.21,6.19,.319,.162,.958,2.925]]
];

export function vehiclePush(car,x,z,y,height,r=.309){
  const p=car.pos,dy=y-p.y,rows=profiles[car.kind];
  if(dy+height<=0||dy>=car.height-.006)return null;
  const u=x-p.x,v=z-p.z,range=(rows?(car.kind===2?6.52:car.kind===1?1.4:2.85):car.radius+(car.half||0))+r;
  if(u*u+v*v>range*range)return null;
  const s=Math.sin(car.yaw||0),c=Math.cos(car.yaw||0);
  const a=u*c-v*s,b=u*s+v*c;
  let strength=.000001,px=0,pz=0;
  if(!rows){
    const half=car.half||0,w=b-Math.max(-half,Math.min(half,b));
    const d=Math.hypot(a,w),push=car.radius+r-d;
    if(push<=strength)return null;
    px=d?a*push/d:push;pz=d?w*push/d:0;
  }else for(let i=0;i<rows.length;i++){
    const q=rows[i];
    if(dy+height<=q[4]||dy>=q[5]-.006)continue;
    const left=q[0]+q[3],right=q[1]-q[3],half=q[2]-q[3];
    const dx=a-Math.max(-half,Math.min(half,a)),dz=b-Math.max(left,Math.min(right,b));
    const radius=q[3]+r;
    if(dx*dx+dz*dz>=radius*radius)continue;
    const d=Math.sqrt(dx*dx+dz*dz);
    if(d>1e-8){
      const push=radius-d;
      if(push>strength){strength=push;px=push*dx/d;pz=push*dz/d}
    }else{
      // A moving vehicle can sweep the character into the inner rectangle.
      // Always provide a finite outward correction, even on its centreline.
      const side=half-Math.abs(a),end=Math.min(b-left,right-b);
      const push=radius+Math.min(side,end);
      if(push>strength){
        strength=push;px=side<=end?(a>=0?push:-push):0;
        pz=side>end?(b-left<right-b?-push:push):0;
      }
    }
  }
  if(!px&&!pz)return null;
  return {dx:px*c+pz*s,dz:-px*s+pz*c};
}

