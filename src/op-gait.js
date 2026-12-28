import {Vector3,Quaternion,Euler} from 'three';
import {plant} from './op-rig.js';

// The trajectory lives in metres, independent of clip duration or visibility.
// Each planted sole owns a world-space contact until that foot swings again.
const TAU=2*Math.PI;
const clamp=(a,lo=0,hi=1)=>Math.max(lo,Math.min(hi,a));
const smooth=a=>a*a*(3-2*a);
const fade=(a,b,x)=>smooth(clamp((x-a)/(b-a)));
const lerp=(x,y,a)=>x+(y-x)*a;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const legLength=.876,ankle=.112;
const end=new Vector3(),inverse=new Quaternion(),footRotation=new Euler(),parent=new Quaternion();
function shoe(){
  return {locked:false,x:0,z:0,heading:0,dx:0,forward:0,lift:0,toe:0,yaw:0,swing:0};
}

export class Gait{
  constructor(root,bones,scale,seed=0){
    this.root=root;this.b=bones;this.scale=scale;this.seed=seed;
    this.left=shoe();this.right=shoe();this.reset();
  }
  reset(){
    const p=this.root.position;
    this.x=p.x;this.z=p.z;this.yaw=this.root.rotation.y;
    this.phase=(this.seed/TAU)%1;this.weight=this.velocity=this.run=this.wave=this.sway=0;
    this.fwd=1;this.strafe=this.turn=0;
    this.left.locked=this.right.locked=false;this.moved=false;
    this.cycle=this.phase*TAU;
  }
  sample(dt,state,inactive=false){
    const root=this.root,p=root.position,yaw=root.rotation.y;
    let dx=p.x-this.x,dz=p.z-this.z,dyaw=wrap(yaw-this.yaw);
    this.x=p.x;this.z=p.z;this.yaw=yaw;
    if(inactive||dt>.32){this.reset();return false}
    if(!(dt>0))return false;
    const chord=Math.hypot(dx,dz);
    if(chord>Math.max(.92,dt*19)||Math.abs(dyaw)>1.72){
      this.reset();return false;
    }
    const sn=Math.sin(yaw),cs=Math.cos(yaw);
    this.sn=sn;this.cs=cs;
    if(chord>.00001||state.travel!==undefined)this.moved=true;
    let distance=state.travel??chord;
    // Isolated animation previews have no moving world root. Live agents and
    // network replicas always use observed displacement, even when blocked.
    const preview=!this.moved&&state.lean===undefined&&state.speed>0;
    if(preview){
      distance=dt*state.speed*3.6;
      dx=-sn*distance;dz=-cs*distance;
    }
    const pivot=Math.abs(dyaw)*.202;
    const metres=Math.hypot(distance,pivot);
    const raw=Math.min(10,metres/dt);
    const start=this.weight<.015;
    this.velocity=lerp(this.velocity,raw,start?1:1-Math.exp(-12*dt));
    const weight=fade(.018,.38,this.velocity);
    this.weight=lerp(this.weight,weight,1-Math.exp(-(weight>this.weight?24:20)*dt));
    if(this.weight<.002&&raw<.02){
      this.left.locked=this.right.locked=false;this.weight=0;return false;
    }
    // Positive forward means local -Z. Heading is the aim direction, not
    // necessarily the direction of travel during a firefight.
    if(metres>1e-6){
      const smoothing=start?1:1-Math.exp(-19*dt);
      this.fwd=lerp(this.fwd,(-dx*sn-dz*cs)/metres,smoothing);
      this.strafe=lerp(this.strafe,(dx*cs-dz*sn)/metres,smoothing);
      this.turn=lerp(this.turn,dyaw*.202/metres,smoothing);
    }
    const factor=this.scale.z;
    const speed=this.velocity/factor;
    const across=clamp(Math.abs(this.strafe)),turning=clamp(Math.abs(this.turn));
    this.run=fade(1.74,4.1,speed);
    // A lateral shuffle plants the lead foot then closes the gap. A run
    // instead increases stride length and introduces a brief flight phase.
    const stride=clamp(.448+.573*Math.min(1.6,speed)+.296*Math.max(0,speed-1.6),.46,2.87);
    const length=Math.max(.33,(stride*(1-.27*across)*(1-.51*turning)) * factor);
    const reach=(.332+.047*this.run-.147*across-.131*turning)*factor;
    this.duty=clamp(2*Math.max(.09,reach)/length,.195,.57-.155*this.run-.041*across);
    this.length=length;
    this.phase=(this.phase+metres/length)%1;
    this.cycle=this.phase*TAU;
    const a=this.cycle-Math.PI*this.duty;
    this.wave=-Math.sin(a);
    this.sway=Math.cos(a);
    this.lift=(.079+.086*this.run-.023*across-.021*turning)*fade(.024,.62,speed)+.012;
    this.preview=preview;
    return true;
  }
  target(s,foot,idleX,idleF,amplitude,drag){
    const u=(this.phase+(s<0?.5:0))%1;
    const grounded=u<this.duty;
    const t=grounded?0:(u-this.duty)/(1-this.duty);
    const half=this.length*this.duty*.5;
    const arch=Math.sin(Math.PI*t);
    const along=grounded?half-this.length*u:half*(2*smooth(t)-1);
    const across=Math.abs(this.strafe),w=amplitude*this.weight;
    const heading=this.yaw;
    const width=(.147+.071*across+.026*this.run)*this.scale.x;
    const forward=this.fwd+s*this.turn;
    let x=s*width+this.strafe*along;
    let f=forward*along-s*(.016+.088*across)*this.scale.z;
    const toeYaw=-.114*s-.154*this.strafe;
    let pivot=0;
    if(grounded&&!this.preview&&w>.8){
      if(foot.locked){
        const dx=foot.x-this.x,dz=foot.z-this.z;
        const holdX=dx*this.cs-dz*this.sn,holdF=-dx*this.sn-dz*this.cs;
        const err=(holdX-x)**2+(holdF-f)**2;
        // A rapid reversal unloads the old contact before a leg can cross
        // the other one or stretch behind its anatomical reach.
        if(err<.16*.16&&s*holdX>.027){
          x=holdX;f=holdF;pivot=clamp(wrap(foot.heading-heading),-.52,.52);
        }else foot.locked=false;
      }
      if(!foot.locked){
        foot.x=this.x+x*this.cs-f*this.sn;
        foot.z=this.z-x*this.sn-f*this.cs;
        foot.heading=heading;foot.locked=true;
      }
    }else foot.locked=false;
    foot.dx=lerp(idleX,x/this.scale.x,w);
    foot.forward=lerp(idleF,f/this.scale.z,w);
    foot.lift=this.lift*arch*(.8+.2*arch)*w*drag;
    foot.toe=-(.225+.203*this.run)*Math.sin(TAU*t)*w*forward*drag;
    foot.yaw=lerp(-.12*s,toeYaw+pivot,w);
    foot.swing=along/Math.max(.01,half);
  }
  // Project a world-space plant into the rotating pelvis frame, then use
  // the shared two-link solver. The first-person leg rig is never modified.
  solve(s,foot){
    const b=this.b,key=s<0?'L':'R',leg=b['leg'+key],shin=b['shin'+key],boot=b['boot'+key];
    end.set(foot.dx,ankle+foot.lift,-foot.forward).sub(b.hip.position).applyQuaternion(inverse).sub(leg.position);
    shin.rotation.z=0;
    plant(b,s,ankle-end.y,-end.z,end.x,0,foot.toe);
    parent.copy(b.hip.quaternion).multiply(leg.quaternion).multiply(shin.quaternion).invert();
    boot.quaternion.setFromEuler(footRotation.set(foot.toe,foot.yaw,0,'YXZ')).premultiply(parent);
  }
  fit(foot,joint){
    const h=this.b.hip;
    end.copy(joint.position).applyQuaternion(h.quaternion);
    const x=foot.dx-h.position.x-end.x,z=-foot.forward-h.position.z-end.z;
    const maxY=ankle+foot.lift+Math.sqrt(Math.max(.36,legLength*legLength-x*x-z*z))-end.y;
    if(maxY<h.position.y)h.position.y=maxY;
  }
  pose(idleWidth=.168,stagger=.102,amplitude=1,weak=0,back=0){
    this.target(-1,this.left,-idleWidth,stagger-back,amplitude,weak===-1?.69:1);
    this.target(1,this.right,idleWidth,-stagger-back,amplitude,weak===1?.69:1);
    this.fit(this.left,this.b.legL);this.fit(this.right,this.b.legR);
    inverse.copy(this.b.hip.quaternion).invert();
    this.solve(-1,this.left);this.solve(1,this.right);
  }
}

