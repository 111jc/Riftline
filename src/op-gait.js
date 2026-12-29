import {Vector3,Quaternion,Euler} from 'three';
import {plant} from './op-rig.js';
import {terrainFoot} from './op-ground-contact.js';

// The trajectory lives in metres, independent of clip duration or visibility.
// Each planted sole owns a world-space contact until that foot swings again.
const TAU=2*Math.PI;
const clamp=(a,lo=0,hi=1)=>Math.max(lo,Math.min(hi,a));
const smooth=a=>a*a*(3-2*a);
const fade=(a,b,x)=>smooth(clamp((x-a)/(b-a)));
const lerp=(x,y,a)=>x+(y-x)*a;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const legLength=.876,terrainLegReach=.850,ankle=.112;
const end=new Vector3(),inverse=new Quaternion(),footRotation=new Euler(),parent=new Quaternion();
function shoe(){
  return {locked:false,x:0,z:0,heading:0,dx:0,forward:0,lift:0,toe:0,yaw:0,swing:0,depart:false,departX:0,departZ:0};
}
const planarFields=Object.keys(shoe());
function copyPlanar(dst,src){for(const key of planarFields)dst[key]=src[key]}


export class Gait{
  constructor(root,bones,scale,seed=0){
    this.root=root;this.b=bones;this.scale=scale;this.seed=seed;
    this.left=shoe();this.right=shoe();this.planarLeft=shoe();this.planarRight=shoe();this.reset();
  }
  reset(){
    const p=this.root.position;
    this.x=p.x;this.z=p.z;this.rootY=p.y;this.yaw=this.root.rotation.y;
    this.visualSampleSeen=false;
    this.phase=(this.seed/TAU)%1;this.weight=this.velocity=this.run=this.wave=this.sway=0;
    this.fwd=1;this.strafe=this.turn=0;
    this.left.locked=this.right.locked=this.planarLeft.locked=this.planarRight.locked=false;
    this.left.depart=this.right.depart=this.planarLeft.depart=this.planarRight.depart=false;
    this.planarActive=false;this.surface=null;this.surfaceRevision=undefined;this.moved=false;
    this.cycle=this.phase*TAU;
    this.visualVx=this.visualVz=this.visualYawRate=this.visualPhaseRate=this.visualDt=0;
    this.left.terrainCache=this.right.terrainCache=null;
    this.left.terrainPrevious=this.right.terrainPrevious=null;
    this.terrainHip=null;
  }
  sample(dt,state,inactive=false){
    const root=this.root,p=root.position,yaw=root.rotation.y;
    let dx=p.x-this.x,dz=p.z-this.z,dyaw=wrap(yaw-this.yaw);
    const prevRootY=this.rootY;
    this.x=p.x;this.z=p.z;this.rootY=p.y;this.yaw=yaw;
    if(inactive||dt>.32){this.reset();return false}
    if(!(dt>0))return false;
    this.surface=state.terrainVisual===true&&typeof state.groundAt==='function'?state.groundAt:null;
    this.surfaceRevision=this.surface?state.terrainRevision:undefined;
    if(!this.surface)this.terrainHip=null;
    else if(!this.terrainHip&&this.visualSampleSeen&&Number.isFinite(prevRootY)){
      // At a stand-to-walk boundary capture the actually displayed last
      // local knee and pelvis before the caller rewrites the next posture.
      this.terrainHip={query:this.surface,revision:this.surfaceRevision,rootY:prevRootY,
        y:prevRootY+this.b.hip.position.y*this.scale.y,blending:false,
        angles:[Math.abs(this.b.shinL.rotation.x),Math.abs(this.b.shinR.rotation.x)]};
    }
    this.visualSampleSeen=true;
    const chord=Math.hypot(dx,dz);
    if(chord>Math.max(.92,dt*19)||Math.abs(dyaw)>1.72){
      this.reset();
      // This update displays the caller's planar fallback. Preserve that
      // newly displayed pose as the valid history for the next small step,
      // not any pre-teleport terrain contact.
      this.visualSampleSeen=true;
      return false;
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
      this.left.locked=this.right.locked=this.planarLeft.locked=this.planarRight.locked=false;
      this.left.depart=this.right.depart=this.planarLeft.depart=this.planarRight.depart=false;
      this.planarActive=false;this.terrainHip=null;this.weight=0;return false;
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
    // Read-only prediction for visual swing clearance; the real root and
    // collision remain governed by the caller. Rate is observed, not input.
    this.visualDt=dt;
    this.visualVx=dx/dt;this.visualVz=dz/dt;
    this.visualYawRate=dyaw/dt;this.visualPhaseRate=metres/(length*dt);
    this.phase=(this.phase+metres/length)%1;
    this.cycle=this.phase*TAU;
    const a=this.cycle-Math.PI*this.duty;
    this.wave=-Math.sin(a);
    this.sway=Math.cos(a);
    this.lift=(.079+.086*this.run-.023*across-.021*turning)*fade(.024,.62,speed)+.012;
    this.preview=preview;
    return true;
  }
  target(s,foot,idleX,idleF,amplitude,drag,visual=true){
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
    let pivot=0,posWeight=w;
    if(grounded&&!this.preview&&(foot.locked||w>.8)){
      if(!foot.locked){
        // Fade into the initial plant without shifting from the partially
        // weighted moving pose as motion starts.
        const px=lerp(idleX*this.scale.x,x,w);
        const pf=lerp(idleF*this.scale.z,f,w);
        foot.x=this.x+px*this.cs-pf*this.sn;
        foot.z=this.z-px*this.sn-pf*this.cs;
        const prior=foot.terrainPrevious;
        if(visual&&this.surface&&prior?.shifted&&!prior.grounded){
          // Settle where the visibly swept foot actually reached, not at
          // a discontinuously displaced nominal stance point.
          foot.x=prior.cx;foot.z=prior.cz;
        }
        foot.heading=heading;foot.locked=true;foot.depart=false;
      }
      // A stance is a world-space contact, not a procedural stride target.
      // Direction changes alter the NEXT landing, not the current plant.
      // Release only during unloading/swing; fit() keeps IK reach finite.
      const dx=foot.x-this.x,dz=foot.z-this.z;
      x=dx*this.cs-dz*this.sn;f=-dx*this.sn-dz*this.cs;
      pivot=clamp(wrap(foot.heading-heading),-.52,.52);
      posWeight=fade(0,.8,w);
    }else{
      if(foot.locked&&!this.preview&&!grounded){
        foot.depart=true;
        foot.departX=foot.x-(this.x+x*this.cs-f*this.sn);
        foot.departZ=foot.z-(this.z-x*this.sn-f*this.cs);
      }
      foot.locked=false;
      if(grounded||this.preview)foot.depart=false;
      if(foot.depart){
        // The lifted foot starts at its real previous plant. Blend into
        // the next swing trajectory smoothly and finish at the new landing.
        const decay=1-smooth(t);
        x+=(foot.departX*this.cs-foot.departZ*this.sn)*decay;
        f+=(-foot.departX*this.sn-foot.departZ*this.cs)*decay;
        if(decay<=1e-6)foot.depart=false;
      }
    }
    foot.dx=lerp(idleX,x/this.scale.x,posWeight);
    foot.forward=lerp(idleF,f/this.scale.z,posWeight);
    foot.lift=this.lift*arch*(.8+.2*arch)*w*drag;
    foot.toe=-(.225+.203*this.run)*Math.sin(TAU*t)*w*forward*drag;
    if(!grounded){
      // The existing boot sole extends in front of and behind the ankle.
      // When the lifted foot rolls, especially while settling to idle,
      // reserve the geometric clearance its tilt requires. A flat bearing
      // foot is unaffected. This is only the drawn boot's IK height.
      const tip=foot.toe<0?.195:.084;
      const clearance=tip*Math.abs(Math.sin(foot.toe))-.111*(1-Math.cos(foot.toe));
      foot.lift=Math.max(foot.lift,clearance);
    }
    foot.yaw=lerp(-.12*s,toeYaw+pivot,w);
    foot.swing=along/Math.max(.01,half);
    let forecast=null;
    if(visual&&this.surface&&!grounded&&!this.preview&&this.visualPhaseRate>1e-5){
      // Predict this SAME analytic swing towards its next landing. A floor
      // riser must affect the swing BEFORE the boot first reaches it, not
      // teleport the sole on the frame when its toe crosses the riser.
      // No future gameplay sample, root mutation, or simulation prediction.
      const remaining=(1-u)/this.visualPhaseRate;
      const scale=this.scale,rate=this.visualPhaseRate;
      forecast=seconds=>{
        const dt=Math.min(seconds,remaining),v=clamp(t+dt*rate/(1-this.duty));
        const theta=heading+this.visualYawRate*dt,cs=Math.cos(theta),sn=Math.sin(theta);
        const along2=half*(2*smooth(v)-1);
        let x2=s*width+this.strafe*along2,f2=forward*along2-s*(.016+.088*across)*scale.z;
        if(foot.depart){
          const decay=1-smooth(v);
          x2+=(foot.departX*cs-foot.departZ*sn)*decay;
          f2+=(-foot.departX*sn-foot.departZ*cs)*decay;
        }
        x2=lerp(idleX*scale.x,x2,w);f2=lerp(idleF*scale.z,f2,w);
        return {time:dt,cx:this.x+this.visualVx*dt+x2*cs-f2*sn,
          cz:this.z+this.visualVz*dt-x2*sn-f2*cs,cs,sn,
          yaw:lerp(-.12*s,toeYaw,w),
          toe:-(.225+.203*this.run)*Math.sin(TAU*v)*w*forward*drag};
      };
      forecast.remaining=remaining;
    }
    if(visual)terrainFoot(this,foot,grounded,arch,forecast);
    else{foot.height=foot.lift;foot.groundPitch=foot.groundRoll=0;}
  }
  // Project a world-space plant into the rotating pelvis frame, then use
  // the shared two-link solver. The first-person leg rig is never modified.
  solve(s,foot){
    const b=this.b,key=s<0?'L':'R',leg=b['leg'+key],shin=b['shin'+key],boot=b['boot'+key];
    end.set(foot.dx,ankle+(foot.height??foot.lift),-foot.forward).sub(b.hip.position).applyQuaternion(inverse).sub(leg.position);
    shin.rotation.z=0;
    plant(b,s,ankle-end.y,-end.z,end.x,0,foot.toe+(foot.groundPitch||0));
    parent.copy(b.hip.quaternion).multiply(leg.quaternion).multiply(shin.quaternion).invert();
    boot.quaternion.setFromEuler(footRotation.set(foot.toe+(foot.groundPitch||0),foot.yaw,foot.groundRoll||0,'YXZ')).premultiply(parent);
  }
  fit(foot,joint,groundAware=true){
    const h=this.b.hip;
    end.copy(joint.position).applyQuaternion(h.quaternion);
    const x=foot.dx-h.position.x-end.x,z=-foot.forward-h.position.z-end.z;
    const reach=groundAware&&this.surface?terrainLegReach:legLength;
    const maxY=ankle+(groundAware?(foot.height??foot.lift):foot.lift)+Math.sqrt(Math.max(.36,reach*reach-x*x-z*z))-end.y;
    if(maxY<h.position.y)h.position.y=maxY;
  }
  pose(idleWidth=.168,stagger=.102,amplitude=1,weak=0,back=0,hipReserve=0){
    const leftDrag=weak===-1?.69:1,rightDrag=weak===1?.69:1;
    if(this.surface){
      if(!this.planarActive){
        copyPlanar(this.planarLeft,this.left);copyPlanar(this.planarRight,this.right);this.planarActive=true;
      }
      // Maintain an independent, no-query planar support history. The
      // visual swept foot may land short of a stair edge; that altered
      // plant must NEVER leak into the existing upper-body/read anchor.
      this.target(-1,this.planarLeft,-idleWidth,stagger-back,amplitude,leftDrag,false);
      this.target(1,this.planarRight,idleWidth,-stagger-back,amplitude,rightDrag,false);
    }else if(this.planarActive){
      copyPlanar(this.left,this.planarLeft);copyPlanar(this.right,this.planarRight);this.planarActive=false;
    }
    this.target(-1,this.left,-idleWidth,stagger-back,amplitude,leftDrag);
    this.target(1,this.right,idleWidth,-stagger-back,amplitude,rightDrag);
    const reserve=Number.isFinite(hipReserve)?clamp(hipReserve,0,.08):0;
    if(this.surface||reserve>0){
      // Fit the original planar support first. Optional visual reach reserve
      // and the uneven terrain support can lower the pelvis. Compensate
      // ONLY their additional drop to keep the existing body anchor exact.
      const nominalY=this.b.hip.position.y;
      this.fit(this.surface?this.planarLeft:this.left,this.b.legL,false);
      this.fit(this.surface?this.planarRight:this.right,this.b.legR,false);
      const baseY=this.b.hip.position.y;
      if(this.surface){this.fit(this.left,this.b.legL);this.fit(this.right,this.b.legR);}
      if(reserve>0)this.b.hip.position.y=Math.min(this.b.hip.position.y,nominalY-reserve);
      if(this.surface&&this.visualDt>0&&this.visualDt<=.10){
        // The authoritative root may rise a whole collision tread in one
        // frame. Keep the *displayed* pelvis moving through that change
        // rather than jolting the fixed planted knee; the torso receives
        // the exact inverse local translation below. Never move the root.
        const rootY=this.root.position.y,sy=this.scale.y,
          immediate=this.b.hip.position.y,world=rootY+immediate*sy,prior=this.terrainHip,
          limit=1.65*this.visualDt;
        let blending=false;
        if(prior&&prior.query===this.surface&&prior.revision===this.surfaceRevision){
          const abrupt=Math.abs(rootY-prior.rootY)>.04||prior.blending;
          const wanted=abrupt?prior.y+clamp(world-prior.y,-limit,limit):world;
          const highAnkle=ankle+Math.max(this.left.height??this.left.lift,this.right.height??this.right.lift);
          const wantedH=(wanted-rootY)/sy;
          let lo=Math.max(immediate-.21,Math.min(immediate,highAnkle+.45)),hi=immediate+.18;
          // A reachable knee-angle interval from the actual two-link rig.
          // Both feet retain their world contact; we only choose pelvis
          // height from the common solution interval. If no interval
          // exists, minimize the worst angle change within reach instead
          // of silently stretching the legs or rotating a locked ankle.
          const thigh=.445,shin=.433,parts=[];
          for(const [i,foot,joint] of [[0,this.left,this.b.legL],[1,this.right,this.b.legR]]){
            end.copy(joint.position).applyQuaternion(this.b.hip.quaternion);
            const dx=foot.dx-this.b.hip.position.x-end.x,dz=-foot.forward-this.b.hip.position.z-end.z,
              r2=dx*dx+dz*dz,offset=ankle+(foot.height??foot.lift)-end.y;
            hi=Math.min(hi,offset+Math.sqrt(Math.max(.36,terrainLegReach*terrainLegReach-r2)));
            parts.push({r2,offset,prior:prior.angles?.[i]});
          }
          if(hi<lo)lo=hi;
          const step=18*Math.PI/180*60*this.visualDt;
          let a=lo,b=hi;
          for(const p of parts){
            if(!Number.isFinite(p.prior))continue;
            const minAngle=Math.max(0,p.prior-step),maxAngle=Math.min(Math.PI,p.prior+step);
            const dist2=theta=>thigh*thigh+shin*shin+2*thigh*shin*Math.cos(theta);
            a=Math.max(a,p.offset+Math.sqrt(Math.max(0,dist2(maxAngle)-p.r2)));
            b=Math.min(b,p.offset+Math.sqrt(Math.max(0,dist2(minAngle)-p.r2)));
          }
          let h=clamp(wantedH,lo,hi);
          if(a<=b)h=clamp(wantedH,a,b);
          else{
            let best=Infinity;
            for(let i=0;i<=20;i++){
              const y=lo+(hi-lo)*i/20;
              let worst=0;
              for(const p of parts){
                if(!Number.isFinite(p.prior))continue;
                const d2=p.r2+(y-p.offset)*(y-p.offset);
                const angle=Math.acos(clamp((d2-thigh*thigh-shin*shin)/(2*thigh*shin),-1,1));
                worst=Math.max(worst,Math.abs(angle-p.prior));
              }
              const score=worst+.035*Math.abs(y-wantedH);
              if(score<best){best=score;h=y}
            }
          }
          this.b.hip.position.y=h;
          this.fit(this.left,this.b.legL);this.fit(this.right,this.b.legR);
          blending=Math.abs(this.b.hip.position.y-immediate)>1e-5;
        }
        this.terrainHip={query:this.surface,revision:this.surfaceRevision,rootY,
          y:rootY+this.b.hip.position.y*sy,blending};
      }
      const drop=baseY-this.b.hip.position.y;
      if(Math.abs(drop)>1e-12&&this.b.body){
        inverse.copy(this.b.hip.quaternion).invert();
        this.b.body.position.add(end.set(0,drop,0).applyQuaternion(inverse));
      }
    }else{
      this.fit(this.left,this.b.legL);this.fit(this.right,this.b.legR);
    }
    inverse.copy(this.b.hip.quaternion).invert();
    this.solve(-1,this.left);this.solve(1,this.right);
    if(this.surface&&this.terrainHip)this.terrainHip.angles=[Math.abs(this.b.shinL.rotation.x),Math.abs(this.b.shinR.rotation.x)];
  }
}

