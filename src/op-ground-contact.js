// Pure visual boot support. No collision, root motion, input or game state
// changes: a caller may supply an absolute-world floor height sampler.
// Without a usable sampler Gait retains its existing planar behavior.
import {Vector3,Euler} from 'three';
const v=new Vector3(),local=new Vector3(),rot=new Euler(0,0,0,'YXZ');
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// The existing boot has a 0.27m long, 0.11m wide outsole with its ankle
// near the rear. These perimeter samples include the heel and toe extremes.
const bottom=[
 [-.048,-.111,-.170],[0,-.111,-.188],[.048,-.111,-.170],
 [-.057,-.111,-.105],[.057,-.111,-.105],
 [-.057,-.111,-.022],[0,-.111,-.022],[.057,-.111,-.022],
 [-.045,-.111,.063],[0,-.111,.080],[.045,-.111,.063],
];
const valid=(y,rootY)=>Number.isFinite(y)&&y-rootY>=-.55&&y-rootY<=.50;
const same=(a,b)=>Math.abs(a-b)<=1e-10;
const revisionValid=r=>Number.isFinite(r)||typeof r==='string';
function terrainKey(gait,foot,query,cx,cz,rootY){
  // Without the caller's terrain revision there is no sound cross-frame
  // reuse: an unchanged world anchor may now be on a moving/new surface.
  // Include all transforms and the actual skinned outsole in cache identity.
  const revision=gait.surfaceRevision;
  if(!revisionValid(revision))return null;
  const mesh=gait.root.children.find(x=>x.isSkinnedMesh);
  return {query,revision,mesh,geometry:mesh?.geometry,bits:[
    cx,cz,rootY,gait.cs,gait.sn,gait.scale.x,gait.scale.y,gait.scale.z,
    foot.yaw,foot.toe,foot.lift
  ]};
}
const keyEquals=(a,b)=>a&&b&&a.query===b.query&&a.revision===b.revision&&
  a.mesh===b.mesh&&a.geometry===b.geometry&&a.bits.every((x,i)=>same(x,b.bits[i]));
// Use this actual rig's boot geometry so a toe tip touching one tread is
// not missed by a coarser proxy when climbing a narrow stair.
function outsole(gait,foot){
  const mesh=gait.root.children.find(x=>x.isSkinnedMesh),side=foot===gait.left?'bootL':'bootR';
  if(!mesh)return bottom;
  if(gait.outsoleGeometry!==mesh.geometry){gait.outsoleGeometry=mesh.geometry;gait.outsoles=new Map()}
  if(gait.outsoles.has(side))return gait.outsoles.get(side);
  const g=mesh.geometry,p=g.getAttribute('position'),ix=g.getAttribute('skinIndex'),sw=g.getAttribute('skinWeight');
  const id=mesh.skeleton.bones.findIndex(b=>b.name===side);
  if(id<0||!p||!ix||!sw)return bottom;
  const pts=[];let min=Infinity;
  for(let i=0;i<p.count;i++){
    const indices=[ix.getX(i),ix.getY(i),ix.getZ(i),ix.getW(i)];
    const weights=[sw.getX(i),sw.getY(i),sw.getZ(i),sw.getW(i)];
    if(indices.reduce((n,k,j)=>n+(k===id?weights[j]:0),0)<.8)continue;
    local.fromBufferAttribute(p,i).applyMatrix4(mesh.bindMatrix).applyMatrix4(mesh.skeleton.boneInverses[id]);
    min=Math.min(min,local.y);pts.push(local.toArray());
  }
  const unique=new Map();
  for(const a of pts)if(a[1]<=min+.024)unique.set(a.map(v=>Math.round(v*1e5)).join(','),a);
  const samples=unique.size>=8?[...unique.values()]:bottom;
  gait.outsoles.set(side,samples);return samples;
}

// Coarse projected boot perimeter for an upcoming tread. We re-use the
// exact current sole below; this forward probe only starts a clearance
// curve BEFORE contact. It cannot replace the collision model, and is
// intentionally disabled for an unverified surface or a planted foot.
const leadPoints=[[-.043,-.111,-.170],[0,-.111,-.188],[.043,-.111,-.170],
  [-.057,-.111,-.022],[.057,-.111,-.022],[0,-.111,.080]];
function stepLead(forecast,query,scale,rootY,top,rawGround,absAnkle){
  if(!forecast||!(forecast.remaining>0))return absAnkle;
  const horizon=Math.min(.28,forecast.remaining);
  if(horizon<.018)return absAnkle;
  const predicted=seconds=>{
    const p=forecast(seconds);
    if(!p)return null;
    let yMax=-Infinity,req=-Infinity,n=0;
    for(const xyz of leadPoints){
      v.set(...xyz).applyEuler(rot.set(p.toe,p.yaw,0,'YXZ'));
      const x=p.cx+v.x*scale.x*p.cs+v.z*scale.z*p.sn;
      const z=p.cz-v.x*scale.x*p.sn+v.z*scale.z*p.cs;
      const y=query(x,z,top);
      if(!valid(y,rootY))continue;
      yMax=Math.max(yMax,y);req=Math.max(req,y-v.y*scale.y);n++;
    }
    return n>=5?{y:yMax,req}:null;
  };
  // Screen the next landing first. Only if a higher surface is
  // predicted do we refine the first edge. Flat/descending surfaces
  // incur one inexpensive six-point look-ahead; an unexpected narrow
  // obstacle is still handled by the exact swept contact below.
  const high=predicted(horizon);
  if(!high||high.y-rawGround<=.075)return absAnkle;
  let a=0,b=horizon,lo={y:rawGround},up=high;
  for(let j=0;j<6;j++){
    const mid=(a+b)*.5,m=predicted(mid);
    if(!m)return absAnkle;
    if(m.y<rawGround+.055){a=mid;lo=m}else{b=mid;up=m}
  }
  // Reject continuous slopes, which do not exhibit a discrete height
  // difference across the refined boundary. At most the nearest riser
  // contributes; looking through several stairs would lift too early.
  return up.y-lo.y>.055?Math.max(absAnkle,up.req+.001*scale.y-1.1*b):absAnkle;
}

export function terrainFoot(gait,foot,grounded,arch,forecast=null){
  foot.height=foot.lift;foot.groundPitch=foot.groundRoll=0;
  const query=gait.surface;if(typeof query!=='function'||gait.preview){foot.terrainCache=null;foot.terrainPrevious=null;return}
  const {scale,x,z,cs,sn}=gait,rootY=gait.root.position.y;
  let cx=x+foot.dx*scale.x*cs-foot.forward*scale.z*sn;
  let cz=z-foot.dx*scale.x*sn-foot.forward*scale.z*cs;
  const aimX=cx,aimZ=cz,top=rootY+.47,sy=scale.y;
  let previous=foot.terrainPrevious;
  if(previous&&(previous.query!==query||previous.revision!==gait.surfaceRevision))previous=null;
  const dt=gait.visualDt;
  const temporal=previous&&dt>0&&dt<=.10;
  const maxRise=2.2*(temporal?dt:0),maxFall=3.21*(temporal?dt:0);
  const key=grounded&&foot.locked&&!previous?.recovering?terrainKey(gait,foot,query,cx,cz,rootY):null;
  const cached=foot.terrainCache;
  if(keyEquals(key,cached?.key)){
    foot.groundPitch=cached.pitch;foot.groundRoll=cached.roll;
    foot.height=(cached.absAnkle-rootY)/sy-.112;
    foot.terrainPrevious={query,revision:gait.surfaceRevision,cx,cz,y:cached.absAnkle,
      ground:cached.ground,grounded,shifted:false,recovering:false,toe:foot.toe,yaw:foot.yaw};
    return;
  }
  foot.terrainCache=null;
  const sample=(lx,ly,lz,pitch=0,roll=0)=>{
    v.set(lx,ly,lz).applyEuler(rot.set(pitch,foot.yaw,roll,'YXZ'));
    const worldX=cx+v.x*scale.x*cs+v.z*scale.z*sn;
    const worldZ=cz-v.x*scale.x*sn+v.z*scale.z*cs;
    const y=query(worldX,worldZ,top);
    return valid(y,rootY)?{y,relY:v.y*sy}:null;
  };
  const measure=()=>{
    const center=sample(0,0,0);if(!center)return null;
    let pitch=0,roll=0;
    const t=sample(0,0,-.17),h=sample(0,0,.065),l=sample(-.048,0,-.022),r=sample(.048,0,-.022);
    if(t&&h&&l&&r){
      const hs=[center.y,t.y,h.y,l.y,r.y];
      if(Math.max(...hs)-Math.min(...hs)<.12){
        const align=grounded?1:1-.65*arch;
        pitch=clamp(Math.atan2(t.y-h.y,.235*scale.z),-.36,.36)*align;
        roll=clamp(Math.atan2(r.y-l.y,.096*scale.x),-.29,.29)*align;
      }
    }
    let required=-Infinity,ground=-Infinity,count=0;
    for(const p of outsole(gait,foot)){
      const k=sample(...p,foot.toe+pitch,roll);
      if(k){required=Math.max(required,k.y-k.relY);ground=Math.max(ground,k.y);count++}
    }
    if(count<5||!Number.isFinite(required))return null;
    return {center:center.y,pitch,roll,ground,required:required+.001*sy};
  };
  // A swept foot may need a few frames to catch up to the ordinary swing,
  // but the drawn boot also must not horizontally teleport.
  if(temporal&&!grounded&&previous.shifted){
    const distance=Math.hypot(cx-previous.cx,cz-previous.cz),limit=5.25*dt;
    if(distance>limit){cx=previous.cx+(cx-previous.cx)*limit/distance;cz=previous.cz+(cz-previous.cz)*limit/distance}
  }
  let contact=measure();if(!contact){foot.terrainPrevious=null;return}
  let target=grounded?contact.required:Math.max(contact.center+(.112+foot.lift)*sy,contact.required);
  if(!grounded&&forecast)target=stepLead(forecast,query,scale,rootY,top,contact.ground,target);
  let recovering=false;
  if(temporal){
    const high=previous.y+maxRise,low=previous.y-maxFall;
    if((!grounded||!previous.grounded)&&contact.required>high+1e-6){
      // When the next riser reaches the boot before the lift can clear it,
      // keep the toe on its last safe side and progressively raise it.
      // Find the furthest non-penetrating point on this frame's swept path.
      const endX=cx,endZ=cz,original=contact;
      cx=previous.cx;cz=previous.cz;
      let safe=measure();
      if(!safe||safe.required>high+1e-6){
        const oldToe=foot.toe,oldYaw=foot.yaw;
        foot.toe=previous.toe;foot.yaw=previous.yaw;safe=measure();
        if(!safe||safe.required>high+1e-6){foot.toe=oldToe;foot.yaw=oldYaw;safe=null}
      }
      if(safe&&safe.required<=high+1e-6){
        let a=0,b=1,best=safe;
        for(let i=0;i<5;i++){
          const t=(a+b)*.5;
          cx=previous.cx+(endX-previous.cx)*t;cz=previous.cz+(endZ-previous.cz)*t;
          const c=measure();
          if(c&&c.required<=high+1e-6){a=t;best=c}else b=t;
        }
        cx=previous.cx+(endX-previous.cx)*a;cz=previous.cz+(endZ-previous.cz)*a;
        contact=best;
        if(grounded)target=contact.required;
      }else{cx=endX;cz=endZ;contact=original}
    }
    // Collision-safe current contact is a hard floor. An upward limit may
    // never bury a boot. Falling is allowed to settle progressively; the
    // stable stance window is independently checked.
    const constrained=Math.max(contact.required,Math.min(high,Math.max(low,target)));
    recovering=Math.abs(constrained-target)>1e-6;
    target=constrained;
  }
  const shifted=Math.hypot(cx-aimX,cz-aimZ)>.001;
  if(shifted){
    const wx=cx-x,wz=cz-z;
    foot.dx=(wx*cs-wz*sn)/scale.x;
    foot.forward=(-wx*sn-wz*cs)/scale.z;
    if(grounded&&foot.locked&&!previous?.grounded){foot.x=cx;foot.z=cz}
  }
  foot.groundPitch=contact.pitch;foot.groundRoll=contact.roll;
  foot.height=(target-rootY)/sy-.112;
  foot.terrainPrevious={query,revision:gait.surfaceRevision,cx,cz,y:target,ground:contact.ground,
    grounded,shifted,recovering:recovering||shifted,toe:foot.toe,yaw:foot.yaw};
  if(key&&!recovering&&!shifted)foot.terrainCache={key,pitch:contact.pitch,roll:contact.roll,absAnkle:target,ground:contact.ground};
}

