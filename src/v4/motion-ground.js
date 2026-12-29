import {Vector3,Quaternion} from 'three';
import {createStride} from './motion-stride.js';
import {relative,ankleHeight,clamp,ease} from './motion-ik.js';

const vec=()=>new Vector3(),quat=()=>new Quaternion();
const head=vec(),target=vec(),shift=vec(),hip=vec(),axis=vec(),up=vec(),pole=vec(),normal=vec(),expected=vec(),q=quat();
const {abs,min,max,sqrt}=Math;
function contacts(chain){
  return {chain,pos:vec(),knee:vec(),foot:quat(),toe:quat(),height:0};
}
function kneeGuide(c){
  const {chain,pos,knee}=c;
  relative(chain.base,hip,q);
  axis.subVectors(pos,hip);
  const d=clamp(axis.length(),.055,chain.len1+chain.len2-.0001);
  axis.normalize();
  pole.copy(knee).sub(hip);
  pole.addScaledVector(axis,-pole.dot(axis));
  const reserve=pole.length();
  normal.set(1,0,0).applyQuaternion(c.foot);
  expected.crossVectors(axis,normal).normalize();
  if(expected.lengthSq()<.001)expected.set(chain.s*.18,0,1);
  if(reserve<1e-6)pole.copy(expected);
  else{
    pole.multiplyScalar(1/reserve);
    // The projected knee direction changes sign near full extension. Use
    // the transverse boot axis there to maintain a continuous hinge.
    const keep=ease(.024,.131,reserve)*ease(-.23,.45,pole.dot(expected));
    pole.lerp(expected,1-keep).normalize();
  }
  const reach=(chain.len1**2-chain.len2**2+d*d)/(2*d);
  const radius=sqrt(max(1e-8,chain.len1**2-reach**2));
  const need=(c.height+.106-hip.y-reach*axis.y)/radius;
  if(pole.y<need&&!c.horizontal){
    up.set(0,1,0).addScaledVector(axis,-axis.y);
    const vertical=up.length();
    if(vertical>.00001){
      up.multiplyScalar(1/vertical);
      normal.copy(pole).addScaledVector(up,-pole.dot(up));
      if(normal.lengthSq()<1e-6)normal.crossVectors(axis,up).multiplyScalar(chain.s);
      const y=clamp(need/vertical,-.99,.99);
      pole.copy(up).multiplyScalar(y).addScaledVector(normal.normalize(),sqrt(1-y*y));
    }
  }
  return pole;
}
function correction(b,p,s){
  target.set(0,0,0);shift.set(0,0,0);
  if(!s.physical)return;
  // Shift the static shoulder pocket behind the collision origin without
  // scaling the rig. Keep the grounded feet independent of pitch and lean.
  const armed=p.base.startsWith('Rifle_'),c=clamp(p.crouch||0);
  target.set(armed?.029:0,0,armed?-.124:0);
  const lean=p.lean||0;
  relative(b.Head,head,q);
  shift.set(0,.074,.018).applyQuaternion(q).add(head).add(target);
  // A peer's root is a server capsule. Leave room for the forward lean
  // at sprint speed without moving the network position or lifting the feet.
  if(s.peer&&p.enhancedRun&&p.base==='Rifle_Run'){
    const reserve=shift.z-clamp(shift.z,-.064,.095);
    target.z-=reserve;shift.z-=reserve;
  }
  const eye=Number.isFinite(s.eye)?s.eye:1.62-.61*c;
  const lowY=eye-.09*abs(lean);
  const walk=!!p.move;
  const x=clamp(-.39*lean-shift.x,-.169,.169);
  const rise=lowY-shift.y;
  const y=clamp(rise,max(.321-b.Hips.position.y,-.207),max(.032,min(.24,rise-.116)));
  // Carry the slide's remaining offset through its recovery blend.
  if(shift.z<-.18){
    const slide=-shift.z*ease(.18,.33,-shift.z);
    target.z+=slide;shift.z+=slide;
  }
  const z=clamp(-shift.z,-.163,.147);
  if(p.enhancedRun){
    const recovery=s.peer?clamp(rise-.168,0,.124)*.82:0;
    shift.set(clamp(x*.125,-.009,.009),y*.1+recovery,clamp(z*.12,-.009,.009));
  }else{
    const correction=walk?(.17+.35*ease(.31,.65,c)):1;
    shift.set(x*(walk&&!lean?.22:1),y*(correction+(1-correction)*ease(.116,.228,rise)),z*(walk?.58:1));
  }
}

export function createGround(rig,ik,tracks){
  const root=rig.root,feet=ik.legs.map(contacts),b=ik.b;
  const stride=createStride(rig,ik,tracks,feet);
  const reset=stride.reset;
  function apply(p,s,dt){
    if(!root)return;
    const a=root.rotation.y,c=Math.cos(a),d=Math.sin(a);
    const r=root.position;
    correction(b,p,s);stride.begin(p,dt);
    let solve=shift.lengthSq()>.000001;
    for(const f of feet){
      const {chain,pos,knee,foot,toe}=f;
      f.horizontal=false;
      relative(chain.tip,pos,foot);
      relative(chain.mid,knee,q);
      toe.copy(foot).multiply(chain.toe.quaternion);
      if(stride.retime(f,p))solve=true;
      pos.add(target);knee.add(target);
      if(stride.lock(f,p,c,d))solve=true;
      const x=r.x-c*pos.x-d*pos.z,z=r.z+d*pos.x-c*pos.z;
      const h=typeof s.groundAt==='function'?s.groundAt(x,z,r.y+.45):r.y;
      f.height=Number.isFinite(h)&&h<r.y+.46&&h>r.y-.54?clamp(h-r.y,-.35,.43):0;
      const floor=ankleHeight(chain.s,foot,toe);
      const height=max(floor,pos.y)+f.height;
      if(abs(height-pos.y)>.0008)solve=true;
      pos.y=height;
    }
    b.Hips.position.add(target);
    if(!solve)return;
    b.Hips.position.add(shift);
    for(const f of feet){
      relative(f.chain.base,hip,q);
      const y=max(0,hip.y-f.pos.y);
      const r2=(f.pos.x-hip.x)**2+(f.pos.z-hip.z)**2;
      const lim=sqrt(max(.06,(f.chain.len1+f.chain.len2-.002)**2-r2));
      if(y>lim)b.Hips.position.y-=min(.119,y-lim);
    }
    for(const f of feet)ik.plant(f.chain.s,f.pos,kneeGuide(f),f.foot,f.toe);
    ik.refreshLegs();
  }
  // Correct a fast crouch/prone blend and the shortened physical landing
  // without translating a planted sole. The visual crouch motion is retimed
  // separately, so this is a small residual instead of lifting the whole rig.
  function settle(dy,horizontal=false){
    for(const f of feet){
      const {chain,pos,knee,foot,toe}=f;
      relative(chain.tip,pos,foot);relative(chain.mid,knee,q);
      toe.copy(foot).multiply(chain.toe.quaternion);
      const lift=ankleHeight(chain.s,foot,toe)-pos.y;
      f.horizontal=horizontal;f.height=0;f.solve=Math.abs(dy)>.00001||lift>.0006;
      pos.y+=max(0,lift);
    }
    b.Hips.position.y+=dy;
    let changed=false;
    for(const f of feet){
      if(!f.solve)continue;
      ik.plant(f.chain.s,f.pos,kneeGuide(f),f.foot,f.toe);
      changed=true;
    }
    if(changed)ik.refreshLegs();
  }
  return {apply,reset,settle};
}
