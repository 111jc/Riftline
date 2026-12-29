import {Vector3,Quaternion} from 'three';
import {ACTION} from './motion-actions.js';
import {LEGS,HIPS} from './motion-sampler.js';
import {relative,loop,ease,clamp} from './motion-ik.js';

// The original direction clips are baked at a different stride length in
// each direction. Sprinting changes the length of the cycle, not the length
// of a leg. Retime each support interval independently, leaving more time
// for the airborne part of the stride instead of sliding planted soles.
const arcs=new WeakMap();
const vec=()=>new Vector3(),quat=()=>new Quaternion();
const pos=vec(),knee=vec(),foot=quat(),tip=quat(),point=vec(),tmp=vec(),q=quat(),Y=new Vector3(0,1,0);
const spacing=14;
function trajectory(animations,tracks,ik,name){
  let cache=arcs.get(animations);
  if(!cache){cache=new Map();arcs.set(animations,cache)}
  if(cache.has(name))return cache.get(name);
  const samples=ACTION[name].frames;
  const a=new Float32Array(samples*2*spacing);
  const snapshot=tracks.buffer();
  tracks.store(snapshot);
  for(let i=0;i<samples;i++){
    tracks.sample(name,i/(samples-1),LEGS|HIPS);
    for(let j=0;j<2;j++){
      const leg=ik.legs[j],offset=(2*i+j)*spacing;
      relative(leg.tip,pos,foot);relative(leg.mid,knee,q);
      tip.copy(foot).multiply(leg.toe.quaternion);
      pos.toArray(a,offset);foot.toArray(a,offset+3);
      tip.toArray(a,offset+7);knee.toArray(a,offset+11);
    }
  }
  tracks.mix(snapshot,1,LEGS|HIPS);
  cache.set(name,a);
  return a;
}
const step=2*spacing;
const buf=new Float64Array(4);
function readRotation(target,array,i,t){
  Quaternion.slerpFlat(buf,0,array,i,array,i+step,t);
  return target.fromArray(buf);
}
function readPoint(target,a,i,t){
  return target.set(a[i]+t*(a[i+step]-a[i]),a[i+1]+t*(a[i+1+step]-a[i+1]),a[i+2]+t*(a[i+2+step]-a[i+2]));
}
function readStep(a,frames,phase,side){
  const h=phase*(frames-1),i=Math.min(frames-2,Math.floor(h));
  const index=(2*i+(side<0?0:1))*spacing;
  readPoint(pos,a,index,h-i);readRotation(foot,a,index+3,h-i);
  readRotation(tip,a,index+7,h-i);readPoint(knee,a,index+11,h-i);
}

function remap(u,hold,ratio){
  const stance=hold/ratio;
  if(u<=stance)return u*ratio;
  // A short ease zone preserves ankle velocity across lift-off and landing.
  const x=(u-stance)/(1-stance),y=1-x;
  const tail=x*y*(y**4-x**4);
  return hold+x*(1-hold)+(ratio-1)*tail;
}
function pivot(f,heel){
  if(heel)point.set(0,-.104,-.08).applyQuaternion(f.foot);
  else{
    point.set(0,-.067,.116).applyQuaternion(f.foot);
    point.add(tmp.set(0,-.037,.081).applyQuaternion(f.toe));
  }
  point.add(f.pos);
}
function wrap(a){return Math.atan2(Math.sin(a),Math.cos(a))}

export function createStride(rig,ik,tracks,feet){
  const r=rig.root;
  let previousX,previousZ,last,enabled=false;
  function reset(){
    for(const f of feet){f.locked=false;f.dx=f.dz=0}
    previousX=r?.position.x??0;previousZ=r?.position.z??0;last='';
  }
  function begin(p,dt){
    const moved=Math.hypot(r.position.x-previousX,r.position.z-previousZ);
    enabled=p.move&&dt>.00001&&dt<.26&&moved<=Math.max(.65,dt*17)&&moved>.000001;
    if(!enabled||last!==p.base)reset();
    previousX=r.position.x;previousZ=r.position.z;last=p.base;
  }
  function retime(f,p){
    if(!p.move)return false;
    const a=ACTION[p.base],side=f.chain.s;
    const offset=side===(a.dx>0?-1:1)?0:.5;
    const u=f.u=loop(p.basePhase+offset);
    if(p.enhancedRun||!a.stride||a.kind!=='source'||p.stride<=a.stride*1.0001)return false;
    const table=trajectory(rig.animations,tracks,ik,p.base);
    const phase=loop(remap(u,a.support,p.stride/a.stride)+offset);
    readStep(table,a.frames,phase,side);
    if(p.turn){
      q.setFromAxisAngle(Y,p.turn);
      pos.applyQuaternion(q);knee.applyQuaternion(q);
      foot.premultiply(q);tip.premultiply(q);
    }
    const w=1-(p.blend||0);
    f.pos.lerp(pos,w);f.knee.lerp(knee,w);f.foot.slerp(foot,w);f.toe.slerp(tip,w);
    return true;
  }

  function lock(f,p,cs,sn){
    if(!enabled||p.blend>.2){f.locked=false;f.dx=f.dz=0;return false}
    const u=f.u;
    if(u>=p.support){
      f.locked=false;
      const k=1-ease(0,.48,(u-p.support)/(1-p.support));
      if(k===0)return false;
      f.pos.x+=f.dx*k;f.pos.z+=f.dz*k;
      return true;
    }
    const heel=tmp.set(0,0,1).applyQuaternion(f.foot).y>.0004;
    const yaw=r.rotation.y;
    if(f.locked&&u<f.lastPhase)f.locked=false;
    f.lastPhase=u;
    if(f.locked){
      const turn=clamp(wrap(f.yaw-yaw),-.46,.46);
      q.setFromAxisAngle(Y,turn);
      f.foot.premultiply(q);f.toe.premultiply(q);
    }
    pivot(f,heel);
    if(!f.locked||heel!==f.heel){
      f.locked=true;f.heel=heel;f.yaw=yaw;
      f.x=r.position.x-point.x*cs-point.z*sn;
      f.z=r.position.z+point.x*sn-point.z*cs;
      f.dx=f.dz=0;
      return false;
    }
    const dx=f.x-r.position.x,dz=f.z-r.position.z;
    const ex=-dx*cs+dz*sn-point.x,ez=-dx*sn-dz*cs-point.z;
    // A shove/teleport may exceed the reach of a planted foot. Release the
    // anchor before it can overstretch the leg or pull it through its mate.
    const d=Math.hypot(ex,ez);
    if(d>.184){f.locked=false;f.dx=f.dz=0;return false}
    f.dx=ex;f.dz=ez;f.pos.x+=ex;f.pos.z+=ez;
    return d>.000001;
  }
  reset();
  return {begin,retime,lock,reset};
}
