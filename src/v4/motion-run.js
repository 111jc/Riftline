import {Vector3,Quaternion,Euler} from 'three';
import {TAU,RAD,clamp,mix,loop,ease,ankleHeight,bootOrientation} from './motion-ik.js';

const {sin,cos,sqrt,max,min}=Math;
const hermite=(x,a,b,va=0,vb=0)=>a+(b-a)*x*x*(3-2*x)+x*(x-1)*((x-1)*va+x*vb);
const below=(x,l,w)=>x<l-w?x:x>l+w?l:x-(x-l+w)**2/(4*w);
function spline(x,knots,field){
  for(let j=1;j<knots.length;j++){
    const a=knots[j-1],b=knots[j];
    if(x>b[0]&&j+1<knots.length)continue;
    const span=b[0]-a[0];
    return hermite((x-a[0])/span,a[field],b[field],a[field+1]*span,b[field+1]*span);
  }
}
function footPlan(side){
  return {side,foot:new Quaternion(),toe:new Quaternion(),goal:new Vector3(),pole:new Vector3(),
    table:Array.from({length:8},()=>new Float64Array(9))};
}
function row(a,t,z,dz,h,dh,p,dp,b=0,db=0){
  a[0]=t;a[1]=z;a[2]=dz;a[3]=h;a[4]=dh;a[5]=p;a[6]=dp;a[7]=b;a[8]=db;
}
function roll(pitch,bend){
  const a=pitch*RAD,b=a-bend*RAD;
  return pitch<0?.104*sin(a)+.08*(cos(a)-1):
    .116*(1-cos(a))+.067*sin(a)+.081*(1-cos(b))+.037*sin(b);
}
function trace(f,phase,stride,hold,pace){
  const {side:s,foot,toe,goal,pole,table:k}=f;
  const u=loop(phase+(s<0?.5:0)),push=hold*stride,lane=.094-.008*pace;
  const reach=.394*push+.009-.041*(1-ease(.73,.988,push))-.024*pace,open=-12+3*pace,release=53+5*pace;
  const yaw=s*(4.2-.6*pace);
  let pitch,bend,height,z,x,twist=0;

  if(u<=hold){
    const t=u/hold,r=clamp((t-.537)/.463);
    pitch=t<.19?hermite(t/.19,open,0,92*hold*.19,0):hermite(r,0,release,0,release*.6);
    bend=hermite(r,0,42);
    const pivot=roll(pitch,bend);
    z=reach-stride*u+cos(yaw*RAD)*pivot;
    x=s*lane+sin(yaw*RAD)*pivot;
    bootOrientation(foot,toe,pitch,yaw,0,bend);
    height=ankleHeight(s,foot,toe);
  }else{
    // Toe leaves the ground with the same horizontal velocity as on the
    // planted curve. The heel recovers behind the thigh before the shin
    // passes under the pelvis and unfolds into the next heel strike.
    const h=1-hold,t=(u-hold)/h;
    const pitchRate=release*.6/(hold*.463);
    const rollRate=(roll(release+.001,42)-roll(release-.001,42))/.002*pitchRate;
    const pivotOut=roll(release,42),pivotIn=roll(open,0);
    const end=reach-push+cos(yaw*RAD)*pivotOut,start=reach+cos(yaw*RAD)*pivotIn;
    const outRate=(-stride+cos(yaw*RAD)*rollRate)*h;
    const inRate=(-stride+cos(yaw*RAD)*(.104*cos(open*RAD)-.08*sin(open*RAD))*92*RAD)*h;
    const rear=min(end-.099-.027*pace,-.576-.079*pace);
    const peak=start+.079+.025*pace;
    bootOrientation(foot,toe,release,yaw,0,42);
    const launch=ankleHeight(s,foot,toe);
    bootOrientation(foot,toe,open,yaw,0,0);
    const landing=ankleHeight(s,foot,toe);
    row(k[0],0,end,outRate,launch,.44+.15*pace,release,pitchRate*h,42,0);
    row(k[1],.126,rear,0,.318+.043*pace,1.25,70+7*pace,129,11,-215);
    row(k[2],.266,rear+.052+.067*pace,1.17,.466+.036*pace,.72,82+7*pace,21,0,0);
    row(k[3],.425,-.312-.03*pace,1.62,.546+.011*pace,0,76+6*pace,-114);
    row(k[4],.61,-.012-.023*pace,1.93,.482-.018*pace,-.61,44+3*pace,-206);

    row(k[5],.753,.226+.051*pace,1.64,.337+.036*pace,-1.05,13+2*pace,-218);
    row(k[6],.902,peak,0,.212+.035*pace,-1.18,open-4,0);
    row(k[7],1,start,inRate,landing,-.61,open,92*h);
    z=spline(t,k,1);height=spline(t,k,3);pitch=spline(t,k,5);bend=max(0,spline(t,k,7));
    const arc=sin(Math.PI*t)**2;
    twist=s*arc*3.2;
    x=s*(lane+.033*arc)+sin(yaw*RAD)*(pivotOut*(1-ease(0,.38,t))+pivotIn*ease(.73,1,t));
    bootOrientation(foot,toe,pitch,yaw+twist,0,bend);
    height=max(ankleHeight(s,foot,toe),height);
  }
  goal.set(x,height,z);
  pole.set(s*(.124+.045*sin(TAU*(u+.27))),0,1);
  f.stance=u<=hold;
}

const identity=new Quaternion();
export function createRun(rig,ik,tracks){
  const {b,arms}=ik;
  const feet=[footPlan(-1),footPlan(1)],hip=new Vector3(),q=new Quaternion(),e=new Euler();
  function apply(p,s,dt){
    const phase=loop(p.basePhase),hold=p.support||.325,stride=p.stride||2.31;
    const armed=p.base==='Rifle_Run',pace=clamp((stride-2.31)/2.41);
    const push=hold*stride,a=TAU*phase;
    const sway=sin(a+.14),drive=cos(a+.46+.41*pace),swing=cos(a+.502+.475*pace-.069*sin(2*a-.68));
    const t=phase% .5,gap=.5-hold;
    const hit=.902-.164*(push-.75)-(armed?.009:0);
    const flight=.021+.012*pace;
    let height;
    if(t<=hold){
      const v=t/hold,r=v*(1-v);
      const baseline=4*flight*hold/gap;
      height=hit-baseline*r-16*(.059+.005*pace-.25*baseline)*r*r-.014*r*(1-2*v);

    }else{
      const flightTime=(t-hold)/gap;
      height=hit+4*flight*flightTime*(1-flightTime);
    }
    const load=cos(2*a-.42*TAU),bounce=sin(2*a-.65);
    const tilt=21.4+5.4*pace+1.9*load+.47*sin(a+.14)+(armed?3.3+.85*pace+.39*load:.81*pace);
    const turn=armed?-8+5.9*swing:12.4*swing;
    const lean=-(armed?2.68:3.58)*sin(a+.295);
    const pitch=tilt*.27-.91*cos(2*a-1.38)+(armed?1.9:1.12)*(.63+.37*pace);
    ik.rootPose((.019-.004*pace)*sin(a+.645),height+.002*sway,
      .008*sin(2*a+.23)+(.005+.017*pace)*cos(2*a-.18),tilt,turn,lean,-(9.2+3.6*pace)*drive,tilt*.39,
      3.3*sin(a+.62),pitch,.18*turn,lean*.29,2.3+.9*bounce);
    // Keep the whole support foot planted. Adapt the pelvis to the available
    // reach before solving either leg, with soft reserve near full extension.
    for(const f of feet){
      trace(f,phase,stride,hold,pace);
      const chain=ik.legs[f.side<0?0:1];
      const goal=f.goal;
      hip.copy(chain.base.position).applyQuaternion(b.Hips.quaternion);
      const d=(goal.x-hip.x-b.Hips.position.x)**2+(goal.z-hip.z-b.Hips.position.z)**2;
      const ceiling=goal.y-hip.y+sqrt(max(.01,.853**2-d));
      if(f.stance)b.Hips.position.y=below(b.Hips.position.y,ceiling,.018);
      else{
        goal.y+=max(0,b.Hips.position.y-below(b.Hips.position.y,ceiling,.018));
        const flex=b.Hips.position.y+hip.y-sqrt(max(.012,.346**2-d));
        goal.y=below(goal.y,flex,.024);
      }
    }
    for(const f of feet)ik.plant(f.side,f.goal,f.pole,f.foot,f.toe);
    ik.refreshLegs();

    if(armed){
      const lag=sin(a-.53);
      b.Carbine.position.x-=.009*lag;
      b.Carbine.position.y+=.012+.0115*sin(2*a-1.05);
      b.Carbine.position.z+=.005*cos(2*a-.32);
      b.Carbine.rotateX(.037*sin(2*a-.52));b.Carbine.rotateZ(.03*lag);
    }else{
      for(const arm of arms){
        const side=arm.s,v=side*swing;
        const lag=side*sin(a+.21+.42*pace);
        const flex=-26.6-(48.6+2.2*pace)*v-4.4*lag;
        const abduction=15.2+2.6*v+3.6*(1-v*v)+1.9*lag;
        const elbow=85-27*v+6.9*lag;
        const clavicle=b[side<0?'ClavicleR':'ClavicleL'];
        clavicle.rotateY(.077*swing);clavicle.rotateZ(.033*side*v);
        q.setFromEuler(e.set(-flex*RAD,-side*(.02-.08*v),side*abduction*RAD,'YZX')).multiply(arm.inv);
        ik.worldRotation(arm.base,q);
        q.setFromEuler(e.set(-(flex+elbow)*RAD,-side*(.068-.093*v),side*abduction*RAD,'YZX')).multiply(arm.inv);
        ik.worldRotation(arm.mid,q);
        arm.tip.rotateX(.052*lag);
        for(const finger of arm.fingers)for(const joint of finger)joint.quaternion.slerp(identity,.15+.035*lag);
      }
      ik.refreshArms();
    }
  }
  return {apply,reset(){}};
}

