// The hand camera is fixed at 60 degrees. Project the physical ledge through
// the player's chosen world FOV first, then position the knuckles in the
// corresponding hand-camera ray. No change to collision, camera or timing.
import {Euler,Vector3} from 'three';
import {ramp,clamp} from '../op-geometry.js';
import {traversalBeats} from './motion-traversal.js';

const sides=[-1,1],rest=new Vector3(),edge=new Vector3(),rotation=new Euler();
const limit=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const mix=(a,b,t)=>a+(b-a)*t;
const pulse=(t,a,b,c,d)=>ramp(a,b,t)*(1-ramp(c,d,t));

// A view-only glance at the edge. Read the raw look angle on every frame,
// so this cannot feed back into movement or accumulate camera drift. A manual
// pan suppresses the assist until the next traversal.
const looks=new WeakMap();
export function traversalLook(state,pitch){
  const t=state?.climb||0;
  if(t<=0||t>=1){if(state)looks.delete(state);return pitch}
  let look=looks.get(state);
  if(!look||t<look.phase){
    look={pitch,phase:t,turn:0};
    looks.set(state,look);
  }
  const dYaw=(state.yaw||0)-(state.climbYaw??state.yaw??0);
  const yaw=Math.atan2(Math.sin(dYaw),Math.cos(dYaw));
  look.turn=Math.max(look.turn,Math.abs(pitch-look.pitch),Math.abs(yaw)*.59);
  look.phase=t;
  const factor=(1-ramp(.045,.286,look.turn))*ramp(-1.12,-.33,pitch)*(1-ramp(.26,.75,pitch));
  const vault=!!state.vault,step=!vault&&state.climbHeight>0&&state.climbHeight<1.1;
  const high=ramp(1.81,2.83,state.climbHeight||0);
  const arc=step?.067*pulse(t,.035,.269,.412,.83):
    vault?.249*pulse(t,0,.165,.417,.81):
    .235*pulse(t,.026+high*.132,.231+high*.119,.432,.79);
  return pitch-factor*arc;
}

function projectEdge(state,side,vault){
  const pitch=state.pitch||0,yaw=(state.yaw||0)-(state.climbYaw??state.yaw??0);
  const fov=limit(state.viewFov||72,45,105);
  const ratio=Math.tan(Math.PI/6)/Math.tan(fov*Math.PI/360);
  const height=(state.grabHeight??-.08)+.017;
  const x=side*(vault?.157:.175);
  const angle=limit(state.climbEdgeAngle||0,-.64,.64);
  const d=(state.grabDistance??state.climbReach??.6)+.042+x*Math.tan(angle);
  const lateral=Math.cos(yaw)*x+Math.sin(yaw)*d,forward=d*Math.cos(yaw)-x*Math.sin(yaw);
  const projectedY=height*Math.cos(pitch)-forward*Math.sin(pitch);
  const depth=forward*Math.cos(pitch)+height*Math.sin(pitch);
  const reach=limit(depth,.38,.612);
  const scale=ratio*reach/Math.max(.19,depth);
  const a=limit(lateral*scale,-.68,.68);
  const b=limit(projectedY*scale,-.59,.54);
  edge.set(a,b,-reach);
  return ramp(.116,.3,depth)*(1-ramp(.58,1.18,Math.abs(yaw)));
}

export function traversalHands(actor,state){
  const t=clamp(state.climb),name=state.vault?'Vault':'Climb';
  const beat=traversalBeats(name,t,state),vault=beat.kind==='vault',step=beat.kind==='step';
  const pitch=limit(state.pitch||0,-.82,.82);
  const yaw=limit((state.yaw||0)-(state.climbYaw??state.yaw??0),-.86,.86);
  const wind=beat.wind,land=beat.land;
  for(const s of sides){
    const pos=s<0?actor.left:actor.right,q=s<0?actor.leftQ:actor.rightQ;
    const lag=s>0?.027:0,d=t-lag;
    let px=0,py=0,pz=0,curl=.16,extension=0;
    if(step){
      // D03: dip, sweep both arms upwards and regain balance on landing.
      // There is no ghost support point on a platform the legs clear.
      const lift=pulse(d,.066,.309,.458,.742),hold=pulse(d,.58,.79,.85,.998);
      pos.set(s*(.214+.064*wind-.041*lift+.019*hold),
        -.405-.101*wind+.348*lift+.239*hold-.027*land,
        -.317+.086*wind-.221*lift-.093*hold);
      px=-.18+.36*lift-.13*hold;
      py=s*(.125-.041*lift);pz=s*(.57-.23*lift+.18*hold);
      curl=.43-.26*lift+.14*land;extension=lift;
    }else if(vault&&s>0){
      // D02: the right arm swings behind the torso. Only the left palm
      // carries weight as the hips pass over the barrier.
      const rear=pulse(d,.004,.19,.536,.818),recover=pulse(d,.533,.798,.842,.988);
      pos.set(.21+.203*rear,-.385-.073*rear+.253*recover,-.313+.109*rear-.137*recover);
      px=-.04+.148*recover;py=-.182-.43*rear+.29*recover;pz=.68+.26*rear;
      curl=.32+.22*rear;extension=recover*.58;
    }else{
      // D04: reach with open fingers, hook them over the edge, press and
      // let the hands slip below the frame as the eyes rise above the wall.
      const grip=s<0?beat.left:beat.right;
      const aim=projectEdge(state,s,vault);
      const lead=pulse(d,.0,vault?.118:.148,vault?.263:.31,.549);
      const exit=pulse(d,.574,.772,.852,1);
      const push=beat.push;
      const lift=lead*(1-.21*push);
      rest.set(s*(.208-.036*lift+.113*push+.048*exit),
        -.437+(vault?.276:.37)*lift+.198*exit-.1*push,
        -.314-.199*lift+.035*push-.102*exit);
      const lock=aim*grip;
      pos.copy(rest).lerp(edge,lock);
      px=mix(.14+.13*lift-.032*push,.067-pitch,lock);
      py=mix(s*(.12+.13*exit),-yaw+s*.057,lock);
      pz=s*(.16+.13*exit-.106*grip);
      curl=.19+(vault?.119:.514)*grip-.081*push;
      extension=Math.max(lift,grip);
    }
    q.setFromEuler(rotation.set(px,py,pz,'YXZ'));
    actor.hands.pose(s,pos,q,true,extension,false,clamp(curl));
  }
  return beat;
}
