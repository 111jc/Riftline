import {Vector3} from 'three';
import {passable} from './field-cuts.js';
import {hullSpan} from './field-hulls.js';
import {vehiclePush} from './field-contacts.js';

// Feet are the simulation origin. The view, the collision height and the body
// rig consume the same pose, including the transitions into and out of prone.
const R=.309, STAND=1.82, CROUCH=1.12, LOW=.585, EYE=.426;
// The 6.65 m/s jump gives ~1.15 m of elevation. Measure a jumping
// reach from the take-off floor, never from the apex of the jump.
const MAX_STEP=.431, MAX_CLIMB=3.38, MAX_TRAVEL=3.76;
const vec=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const mix=(a,b,t)=>a+(b-a)*t;
const follow=(a,b,r,dt)=>mix(a,b,1-Math.exp(-r*dt));
function ease(a,b,x){const u=clamp((x-a)/(b-a));return u*u*(3-2*u)}
function circle(box,x,z,r){
  const dx=x-clamp(x,box.x0,box.x1),dz=z-clamp(z,box.z0,box.z1);
  return dx*dx+dz*dz<r*r-.000001;
}
function overlap(list,x,z,y,height,r){
  for(const b of list){
    const bounds=b.hull||b;
    if(b.dead||bounds.y0>=y+height-.001||bounds.y1<=y+.002||!circle(bounds,x,z,r))continue;
    if(b.hull){
      const span=hullSpan(b.hull,x,z,r);
      if(!span||span.hi<=y+.002||span.lo>=y+height-.001)continue;
    }
    if(b.cuts&&passable(b,x,z,r,y,y+height))continue;
    return b;
  }
  return null;
}
function blockedByDynamic(g,x,z,y,height){
  const fleet=g.fleet;
  for(const o of g.props||[]){
    if(!o.alive||o.pos.y>y+height||o.pos.y+o.height<y+.04)continue;
    const r=.299+o.width*.47;
    if((x-o.pos.x)**2+(z-o.pos.z)**2<r*r)return true;
  }
  for(const car of fleet?.cars||[]){
    if(vehiclePush(car,x,z,y,height,R-.003))return true;
  }
  return false;
}

// Foot path is piecewise: tuck knees and rise on the near side, cross the lip
// with the full cylinder above it, then extend the legs at a tested landing.
// The camera does not follow the knees, so vaulting a low rail never causes a
// sudden vertical camera drop or a teleport through the rail.
function evaluate(plan,t,out){
  const {start,stop,ledge,top,near,dir,kind,landingEye}=plan;
  const vault=kind==='vault';
  const lift=ease(near<0?.111:.052,.393,t),cross=ease(.398,.808,t),land=ease(.812,.975,t);
  const bend=ease(.002,.139,t)*(1-ease(.14,.32,t));
  const peak=ease(.17,.47,t)*(1-ease(.53,.835,t));
  // A projecting roof can be closer than the wall against which the
  // player has stopped. Move the shoulders clear before pulling up.
  const reach=near*ease(0,near<0?.107:.338,t)+(plan.length-near)*cross;
  out.x=mix(start.x+dir.x*reach,stop.x,land);
  out.z=mix(start.z+dir.z*reach,stop.z,land);
  const foot=mix(mix(start.y,top+.035,lift),stop.y,land);
  out.y=foot+(plan.tuck?.026:vault?.094:.052)*peak;
  const baseEye=start.y+plan.eye;
  const high=plan.tuck?top+.745:Math.max(top+(vault?.888:1.03),baseEye+.195);
  const y=mix(mix(baseEye,high,ease(.083,.461,t)),stop.y+landingEye,ease(.572,.958,t));
  const dip=.043*ease(.862,.943,t)*(1-ease(.943,1,t));
  out.eye=Math.max(out.y+.57,y-.063*bend-dip);
  out.height=Math.max(.745,out.eye-out.y+.142);
  out.distance=reach;out.ledge=ledge;
  return out;
}
const probeOrigin=vec(),forward=vec(),tail=vec(),stepTemp=vec();
const poseAt={};

// Build a small local working set for the route solver. World boxes remain
// stable references as masonry and glass are destroyed. Walking a metre or
// appending a collider refreshes the cache. No world-wide scan every frame.
const nearby=new WeakMap();
function localBoxes(f,p,actor){
  const boxes=f.boxes||[], old=nearby.get(actor);
  if(old&&old.boxes===boxes&&old.count===boxes.length&&
      Math.abs(old.x-p.x)<1.25&&Math.abs(old.z-p.z)<1.25)return old.list;
  const list=[],range=MAX_TRAVEL+1.75;
  if(f.queryXZ)f.queryXZ(p.x,p.z,range,list);
  else for(const b of boxes){
    const bounds=b.hull||b;
    if(bounds.x1<p.x-range||bounds.x0>p.x+range||bounds.z1<p.z-range||bounds.z0>p.z+range)continue;
    list.push(b);
  }
  nearby.set(actor,{x:p.x,z:p.z,boxes,count:boxes.length,list});
  return list;
}

// Intersect the horizontal line with a whole face. Unlike the former four
// fixed-height rays, this sees thin roof slabs and the top of stacked crates.
function face(p,x,z,b,reach){
  if(b.hull){
    // A rock can overhang its foot. Seek the first surface that actually
    // rises in front of the character, not the corner of its bounds.
    const h=b.hull;
    let d=.012;
    for(;d<=reach;d+=.067){
      const span=hullSpan(h,p.x+x*d,p.z+z*d,.028);
      if(span&&span.hi>p.y+.09&&span.lo<p.y+1.78)break;
    }
    if(d>reach)return null;
    let end=d;
    for(;end<d+2.16;end+=.089){
      const span=hullSpan(h,p.x+x*end,p.z+z*end,.033);
      if(!span||span.hi<=p.y+.074)break;
    }
    return {box:b,edge:d,end,dot:1,top:h.y1};
  }
  const tx=x>1e-8?(b.x0-p.x)/x:x< -1e-8?(b.x1-p.x)/x:
    p.x>=b.x0&&p.x<=b.x1?-Infinity:Infinity;
  if(tx>reach)return null;
  const tz=z>1e-8?(b.z0-p.z)/z:z< -1e-8?(b.z1-p.z)/z:
    p.z>=b.z0&&p.z<=b.z1?-Infinity:Infinity;
  const edge=Math.max(tx,tz);
  if(edge>reach||edge<-.044)return null;
  const end=Math.min(Math.abs(x)>1e-8?((x>0?b.x1:b.x0)-p.x)/x:Infinity,
    Math.abs(z)>1e-8?((z>0?b.z1:b.z0)-p.z)/z:Infinity);
  if(end<=Math.max(0,edge)+.013)return null;
  const dot=Math.abs(tx>tz?x:z);
  if(dot<.38)return null;
  // Local left = (z,-x). Solve the contacted plane at a lateral offset,
  // so the near and far hands meet the same oblique lip at different depths.
  const edgeAngle=Math.atan(tx>tz?-z/x:x/z);
  return {box:b,edge,end,dot,top:b.y1,edgeAngle};
}
const WALL='这里太高，先找垫脚点', GLASS='先打碎窗玻璃，再翻入',
  LOW_SPACE='上方空间不足', BLOCKED='落脚点被挡住，换个位置';
function solve(g,options={}){
  const f=g.field,p=g.pos,air=!g.grounded;
  if(!f||(air&&!options.air)||g.slide>0||g.car||g.drone||g.heal>0||g.prone>.001)return null;
  const running=g.sprinting||options.run;
  const reach=air?1.26:running?1.78:options.forward?1.56:1.25;
  const limit=(air?Math.min(p.y,options.floor??p.y):p.y)+MAX_CLIMB;
  const minY=p.y+(air?.072:MAX_STEP);
  const objects=localBoxes(f,p,g);
  const range=reach+.34;
  const targets=[];
  for(const b of objects){
    const bounds=b.hull||b;
    if(b.dead||bounds.y1<minY||bounds.y0>limit+.08||!circle(bounds,p.x,p.z,range))continue;
    targets.push(b);
  }
  const props=[];
  for(const o of g.props||[]){
    if(!o.alive||(o.type!=='supply'&&o.type!=='barrel')||o.pos.y+o.height<minY)continue;
    if((o.pos.x-p.x)**2+(o.pos.z-p.z)**2<(range+o.width*.47)**2)props.push(o);
  }
  if(!targets.length&&!props.length)return null;

  let cause='',priority=0;
  function reject(text,rank=1){
    if(rank>priority){cause=text;priority=rank}
    return null;
  }
  // Normal walking prefers standing on a broad box. Sprinting can take the
  // player right over a single box when there is a clear landing behind it.
  function direction(yaw){
    const dx=-Math.sin(yaw),dz=-Math.cos(yaw),candidates=[];
    const atX=d=>p.x+d*dx,atZ=d=>p.z+d*dz;
    for(const b of targets){
      const hit=face(p,dx,dz,b,reach);
      if(!hit)continue;
      if(b.kind==='glass'){
        if(b.y0<p.y+1.92)reject(f.destruction?.destruction===false?'窗玻璃不可破坏':GLASS,5);
        continue;
      }
      if(hit.top>limit+.001){reject(WALL,3);continue}
      // Don't grab a free-standing overhead beam merely by walking beneath
      // it. A broad elevated floor, however, is a legitimate exposed lip.
      if(b.y0>p.y+1.82&&hit.end-hit.edge<1.48&&!b.group?.slabs?.includes(b)&&
          !targets.some(a=>a!==b&&Math.abs(a.y1-b.y0)<.08&&
            circle(a,atX(hit.edge+.114),atZ(hit.edge+.114),.159)))continue;
      candidates.push(hit);
    }
    for(const o of props){
      const x=o.pos.x-p.x,z=o.pos.z-p.z,d=x*dx+z*dz,offset=x*dz-z*dx;
      const r=o.width*.47;
      if(Math.abs(offset)>r||d<.3)continue;
      const edge=d-Math.sqrt(r*r-offset*offset);
      if(edge>reach)continue;
      candidates.push({edge,end:d+r,dot:1,box:o,dynamic:true,top:o.pos.y+o.height});
    }
    candidates.sort((a,b)=>Math.abs(a.edge-b.edge)<.012?a.top-b.top:a.edge-b.edge);
    for(const hit of candidates){
      const {edge,top,dot,box}=hit;
      const rise=top-p.y,across=(R+.071)/dot;
      const near=hit.dynamic?Math.max(0,edge-(R+.067)):edge*dot<R-.001?
        edge-(R+.033)/dot:Math.max(0,edge-(R+.037)/dot);
      if(near<-.46)continue;
      const ledge=Math.max(.002,edge);
      const support=d=>f.floor(atX(d),atZ(d),top+.12,.047);
      let far=hit.end;
      if(!hit.dynamic&&far-edge<1.45){
        // Treat panels touching at the same height as a single platform.
        while(far-edge<1.46&&support(far+.064)>=top-.187)far+=.064;
      }
      const depth=far-edge;
      const canVault=hit.dynamic||rise<=1.78&&depth<=(running?1.43:1.045);
      const canStand=!hit.dynamic&&depth>=.468;
      if(!canVault&&!canStand){reject(BLOCKED);continue}
      function route(vault,length,tuck=false){
        const x=atX(length),z=atZ(length);
        if(length>MAX_TRAVEL||Math.abs(x)>f.bound-.39||Math.abs(z)>f.bound-.39)return reject(BLOCKED);
        // Limit the floor query to this particular lip. A window lintel or
        // upper storey must not become the landing in the room behind it.
        const y=f.floor(x,z,top+.12,R);
        if(vault&&(y>top-.205||y<(options.floor??p.y)-1.13))return reject(BLOCKED);
        const tolerance=box.hull?.263:.138;
        if(!vault&&(Math.abs(y-top)>(box.hull?.56:.119)||y<=minY-.079))return reject(BLOCKED);
        if(support(length)<y-tolerance||support(length+.135)<y-tolerance||support(length-.135)<y-tolerance)
          return reject(BLOCKED);
        if(!vault){
          for(const s of [-.123,.123]){
            if(f.floor(x+s*dz,z-s*dx,top+.12,.043)<y-tolerance)return reject(BLOCKED);
          }
        }
        const space=f.ceiling(x,z,y+.018,R)-y,low=space<STAND+.028;
        if(space<CROUCH+.023)return reject(LOW_SPACE,2);
        if(overlap(objects,x,z,y,low?CROUCH:STAND,R)||blockedByDynamic(g,x,z,y,low?CROUCH:STAND))
          return reject(BLOCKED);
        const plan={
          start:p.clone(),stop:vec(x,y,z),dir:vec(dx,0,dz),ledge,near,top,length,tuck,
          depth,edgeDot:dot,edgeAngle:hit.edgeAngle||0,
          kind:vault?'vault':'mantle',origin:box,dynamic:hit.dynamic,solids:objects,
          revision:f.revision??0,landingEye:low?1.01:1.62,low,
          eye:clamp(g.eye||1.62,.76,1.66),yaw,
          duration:vault?.439+.087*rise+.073*length:.506+.168*rise+.059*length+.072*Math.max(0,rise-2)
        };
        // Check the complete crouched body, not only the camera. Open cuts
        // use exactly the same convex collision test as ordinary movement.
        for(let i=0;i<=48;i++){
          const a=evaluate(plan,i/48,poseAt);
          const block=overlap(objects,a.x,a.z,a.y,a.height,R-.0004);
          if(block){
            if(block.kind==='glass')return reject(f.destruction?.destruction===false?'窗玻璃不可破坏':GLASS,5);
            return reject(block.y0>top+.20?LOW_SPACE:BLOCKED,2);
          }
          if(blockedByDynamic(g,a.x,a.z,a.y,a.height))return reject(BLOCKED,2);
        }
        return plan;
      }
      if(canVault){
        const length=far+across+.143;
        const vault=route(true,length);
        if(vault)return vault;
        if(!hit.dynamic){
          const tucked=route(true,length,true);
          if(tucked)return tucked;
        }
      }
      if(canStand){
        if(box.hull){
          const rock=route(false,edge+Math.min(1.015,depth*.54));
          if(rock)return rock;
        }
        const distance=edge+Math.min(across+.104,depth-.153);
        const mantle=route(false,distance);
        if(mantle)return mantle;
        if(depth>.87){
          const back=route(false,edge+Math.min(across-.048,.354));
          if(back)return back;
        }
      }
    }
    return null;
  }
  // A small fan repairs the common "one shoulder caught on the corner"
  // approach. Try the unmodified view direction first, then correct gently.
  for(const turn of [0,.207,-.207,.412,-.412]){
    const result=direction(g.yaw+turn);
    if(result)return result;
  }
  if(options.status)options.status.reason=cause||'';
  return null;
}

export function findClimb(g){return solve(g)}

export class Mobility{
  constructor(game){
    this.g=game;
    this.reset();
  }
  get climbing(){return this.plan!==null}
  get prone(){return this.g.prone}
  get progress(){return this.g.climb}
  reset(){
    const g=this.g;
    this.plan=null;this.down=false;this.phase=0;this.elapsed=0;this.probeDelay=0;
    this.canClimb=false;this.kind='';this.crawlCycle=0;this.stepBeat=0;this.lastBlocked=-5;
    this.height=0;this.reason='';this.grabWindow=0;this.latched=false;this.wasAir=false;this.floorY=g.pos?.y??0;
    this.entryEye=1.62;this.exitLow=false;this.entryCrouch=0;this.cachedYaw=g.yaw||0;
    g.prone=0;g.climb=0;g.proneYaw=g.yaw||0;
    this.sync();
  }
  sync(){
    const g=this.g,state=g.state??={};
    state.prone=g.prone;state.climb=g.climb;state.proneYaw=g.proneYaw;
    state.crawlCycle=this.crawlCycle;state.vault=this.kind==='vault'?1:0;
    state.climbHeight=this.plan?this.plan.top-this.plan.start.y:0;
    state.climbYaw=this.plan?.yaw??g.yaw;
    state.climbReach=this.plan?this.plan.ledge:0;
    state.grabDistance=this.plan?this.plan.ledge-(poseAt.distance||0):0;
    state.grabHeight=this.plan?this.plan.top-g.eyePos.y:0;
    const plan=this.plan;
    state.climbTuck=!!plan?.tuck;
    state.climbDepth=plan?.depth??0;
    state.climbEdgeAngle=plan?.edgeAngle??0;
    state.climbEdgeDot=plan?.edgeDot??1;
    state.climbStartY=plan?.start.y??0;
    state.climbLandingY=plan?.stop.y??0;
    state.climbEndReach=plan?plan.length-plan.ledge:0;
  }
  begin(plan){
    const g=this.g;
    this.plan=plan;this.kind=plan.kind;this.elapsed=0;this.canClimb=false;
    this.reason='';this.height=plan.top-plan.start.y;this.latched=true;this.grabWindow=0;
    g.grounded=false;g.velocity.set(0,0,0);
    g.reload=g.sprint=g.slide=g.ads=g.inspect=g.lean=g.volley=g.buffer=0;
    g.sprinting=false;g.melee?.cancel?.();g.clearKick?.();
    g.audio?.play?.('step',1);
  }
  finish(interrupted=false){
    const g=this.g,plan=this.plan;
    if(!interrupted){
      g.pos.copy(plan.stop);
      g.grounded=true;
      g.eye=plan.landingEye;g.crouch=Number(plan.low);
      g.eyePos.copy(g.pos);g.eyePos.y+=g.eye;
      g.audio?.play?.('step',plan.kind==='vault'?2:0);
    }else{
      g.grounded=false;
      g.eye=clamp(g.eye,1.01,1.62);g.crouch=clamp((1.62-g.eye)/.61);
      g.eyePos.copy(g.pos);g.eyePos.y+=g.eye;
    }
    g.prevY=g.pos.y;g.velocity.set(0,0,0);
    this.plan=null;this.elapsed=0;this.kind='';this.height=0;this.probeDelay=.095;
    g.climb=0;g.state.speed=0;g.state.forward=0;
    this.sync();
  }
  climb(dt){
    const g=this.g,f=g.field,plan=this.plan;
    if(plan.origin.dead||(plan.dynamic&&!plan.origin.alive)){this.finish(true);return true}
    if((f.revision??0)!==plan.revision){
      plan.revision=f.revision??0;
      const y=f.floor(plan.stop.x,plan.stop.z,plan.stop.y+.03,R-.008);
      if(Math.abs(y-plan.stop.y)>.12){this.finish(true);return true}
    }
    const before=this.elapsed/plan.duration;
    this.elapsed+=dt;
    const t=clamp(this.elapsed/plan.duration);
    const a=evaluate(plan,t,poseAt);
    if(overlap(plan.solids,a.x,a.z,a.y,a.height,R-.0004)||blockedByDynamic(g,a.x,a.z,a.y,a.height)){
      this.finish(true);return true;
    }
    g.pos.set(a.x,a.y,a.z);
    g.eye=a.eye-a.y;g.prevY=g.pos.y;
    g.eyePos.set(a.x,a.eye,a.z);
    g.climb=Math.max(.0001,t);g.crouch=clamp((1.62-g.eye)/.61);
    g.velocity.set(0,0,0);g.lean=0;g.grounded=false;
    g.state.speed=.38;g.state.forward=1;g.state.strafe=0;
    if(before<.214&&t>=.214)g.audio?.play?.('step',0);
    if(t>=1)this.finish();
    else this.sync();
    return true;
  }
  toggleProne(){
    const g=this.g;
    if(this.climbing||!g.grounded||g.car||g.drone)return false;
    if(this.down){
      const room=g.field.ceiling(g.pos.x,g.pos.z,g.pos.y+.03,R)-g.pos.y;
      if(room<CROUCH+.014){
        if((g.time??0)-this.lastBlocked>.91)g.msg?.('上方空间不足，先爬出低矮区域',1.38);
        this.lastBlocked=g.time??0;
        return false;
      }
      this.exitLow=room<STAND+.02;
      this.entryEye=this.exitLow?1.01:1.62;this.entryCrouch=this.exitLow?1:0;
    }else if(this.phase===0){
      this.entryEye=clamp(g.eye||1.62,.78,1.62);this.entryCrouch=g.crouch||0;
      g.proneYaw=g.yaw;
      this.crawlCycle=0;this.stepBeat=0;
    }
    this.down=!this.down;
    g.lean=g.slide=g.sprint=0;g.sprinting=false;
    g.audio?.play?.('step',0);
    this.canClimb=false;this.kind='';this.height=0;this.reason='';this.grabWindow=0;
    return true;
  }
  crawl(input,dt){
    const g=this.g,p=g.pos,f=g.field,v=g.velocity;
    const az=input.axis('KeyW','KeyS'),ax=input.axis('KeyD','KeyA');
    const room=f.ceiling(p.x,p.z,p.y+.018,R)-p.y;
    if(!this.down&&room<CROUCH+.013)this.down=true;
    if(!this.down&&(room<STAND+.019||input.key('KeyC'))){
      this.entryEye=1.01;this.entryCrouch=1;
    }
    this.phase=clamp(this.phase+(this.down?dt/.358:-dt/.383));
    const low=g.prone=ease(0,1,this.phase);
    const h=mix(this.entryCrouch>.5?CROUCH:STAND,LOW,low);
    g.crouch=mix(this.entryCrouch,1,low);
    g.lean=g.slide=g.sprint=0;g.sprinting=false;
    const dx=-Math.sin(g.yaw),dz=-Math.cos(g.yaw);
    const gear=g.melee?.active?g.melee.spec?.move:g.gun?.move;
    const speed=(g.heal?.69:1)*(g.ads>.5?1.01:1.59)*(gear||1)*(.46+.54*low)/
      Math.max(1,Math.hypot(ax,az));
    v.x=follow(clamp(v.x,-2.45,2.45),(dx*az-dz*ax)*speed,15,dt);
    v.z=follow(clamp(v.z,-2.45,2.45),(dz*az+dx*ax)*speed,15,dt);
    // Check the second, trailing contact cylinder as well as the shoulders.
    // If turning places it in a wall, keep the torso at its last clear angle.
    const rear=.96*low,oldX=p.x,oldZ=p.z;
    if(rear>.4){
      probeOrigin.set(p.x,p.y+.24,p.z);
      forward.set(-dx,0,-dz);
      const wall=f.ray(probeOrigin,forward,rear+.233);
      if(!wall)g.proneYaw=g.yaw;
      const bx=Math.sin(g.proneYaw),bz=Math.cos(g.proneYaw);
      const tx=p.x+bx*rear,tz=p.z+bz*rear;
      tail.set(tx,p.y,tz);
      f.move(tail,v.x*dt,v.z*dt,.238,LOW,.164);
      stepTemp.set(tail.x-tx,0,tail.z-tz);
    }else{
      stepTemp.set(v.x*dt,0,v.z*dt);g.proneYaw=g.yaw;
    }
    f.move(p,stepTemp.x,stepTemp.z,R,h,g.grounded?.17:.052);
    if(blockedByDynamic(g,p.x,p.z,p.y,h)){
      p.x=oldX;p.z=oldZ;
      v.x=0;v.z=0;
    }
    const foot=f.floor(p.x,p.z,p.y+.026,R-.012);
    const roof=f.ceiling(p.x,p.z,p.y+.02,R);
    v.y-=18.4*dt;p.y+=v.y*dt;
    if(p.y+h>roof){p.y=Math.max(foot,roof-h);v.y=Math.min(v.y,0);}
    if(p.y<=foot+.003){
      if(!g.grounded&&v.y< -4){
        g.shake=.011;g.audio?.play?.('step',2);
        if(v.y< -14)g.hurt?.((g.has?.(1)?2.5:5)*(-v.y-13),p);
      }
      p.y=foot;v.y=0;g.grounded=true;
    }else g.grounded=false;
    const moved=Math.hypot(p.x-oldX,p.z-oldZ);
    const effort=clamp(moved/(Math.max(dt,.00001)*1.36));
    this.crawlCycle+=moved*4.73;
    g.walkTime=(g.walkTime||0)+moved*2.13;
    if(this.crawlCycle-this.stepBeat>3.14&&g.grounded){
      this.stepBeat=this.crawlCycle;g.audio?.play?.('step',0);g.lastStep=g.walkTime;
    }
    const stride=Math.sin(this.crawlCycle),bob=Math.cos(2*this.crawlCycle);
    g.eye=mix(this.entryEye,EYE,low)-.071*Math.sin(this.phase*Math.PI)+bob*.014*low*effort;
    g.prevY=g.grounded?follow(g.prevY??p.y,p.y,16,dt):p.y;
    const sway=low*effort*stride*.018;
    g.eyePos.set(p.x-dz*sway,Math.min(roof-.112,g.prevY+g.eye),p.z+dx*sway);
    g.state.speed=clamp(moved/(Math.max(dt,.00001)*4.4));
    g.state.forward=az;g.state.strafe=ax;
    this.sync();return true;
  }
  step(input,dt){
    const g=this.g;
    dt=Number.isFinite(dt)?clamp(dt,0,.12):0;
    if(g.car||g.drone||g.respawn>0)return false;
    if(this.climbing)return this.climb(dt);
    const jump=input.tap('Space');
    if(input.tap('KeyZ'))this.toggleProne();
    else if(this.down&&(jump||input.tap('KeyC')||
      (input.key('ShiftLeft')&&input.key('KeyW')&&!input.aim)))this.toggleProne();
    if(this.down||this.phase>0)return this.crawl(input,dt);
    g.proneYaw=g.yaw;
    const walking=input.axis('KeyW','KeyS'),held=input.key('Space');
    if(!held||jump)this.latched=false;
    if(g.grounded&&this.wasAir&&!jump){
      this.grabWindow=0;this.latched=!!held;
    }
    this.wasAir=!g.grounded;
    if(g.grounded)this.floorY=g.pos.y;
    this.probeDelay-=dt;
    this.grabWindow=Math.max(0,this.grabWindow-dt);
    if(g.slide>0||g.heal>0||walking<0){
      this.canClimb=false;this.kind='';this.height=0;this.reason='';this.grabWindow=0;
      return false;
    }
    // An early press remains a normal, fully controllable jump. Keep
    // looking for a lip on approach, including while airborne. Holding
    // Space + forward works too, with at most one grab per held press.
    if(jump)this.grabWindow=.62;
    const grabbing=jump||(!this.latched&&walking>0&&(held||this.grabWindow>0));
    if(!g.grounded&&!grabbing){
      this.canClimb=false;this.kind='';this.height=0;this.reason='';return false;
    }
    if(jump||this.probeDelay<=0||Math.abs(g.yaw-this.cachedYaw)>.28){
      this.probeDelay=grabbing?.022:walking>0?.068:.11;this.cachedYaw=g.yaw;
      this.reason='';
      const plan=solve(g,{air:!g.grounded,forward:walking>0,run:walking>0&&input.key('ShiftLeft'),
        floor:this.floorY,status:this});
      this.canClimb=!!plan;this.kind=plan?.kind||'';this.height=plan?plan.top-g.pos.y:0;
      if(grabbing&&plan){this.begin(plan);return this.climb(dt)}
      if(jump&&this.reason&&(g.time??0)-this.lastBlocked>.86){
        this.lastBlocked=g.time??0;g.msg?.(this.reason,1.39);
      }
    }
    return false;
  }
}
