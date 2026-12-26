// All angles are radians. Positive yaw looks left, positive pitch looks up.
// The short spring is the muzzle impulse. A second, slower spring carries the
// shot-to-shot climb, releasing only after a pause in the string of shots.

const profile=(name,attack,carry,returnRate,ads,first,feed,bloom,yaw,lift)=>({
  name,attack,carry,returnRate,ads,first,feed,bloom,yaw,lift
});

// Yaw is a signed percentage of the weapon's current kick, authored shot by
// shot. Lift describes the vertical rhythm within a burst. The action repeats
// independently of the render cadence. The first cycle has its own breakaway.
const profiles=[
  profile('AR-31',39,.57,16,.72,1.13,.35,.106,
    [-14,-22,-19,-8,18,37,57,44,23,7,-28,-46,-62,-36,-9,19,32,15],
    [100,111,106,98,91,95,101,105,92,87,101,92]),
  profile('V9',52,.41,20,.76,1.05,.59,.073,
    [8,12,23,35,48,19,-18,-41,-46,-16,-21,11],
    [100,93,106,89,104,97,91,89]),
  profile('MR-72',30,.38,16.5,.54,1.04,.86,.082,
    [-12,-17,-3,17,13,8,-24,-8],[100,89,95,106,90,98]),
  profile('S12',25,.34,12.9,.81,1.09,1.21,.067,
    [19,-23,26,-14,11],[100,109,89,106]),
  profile('LMG-6',34,.54,13.5,.68,1.29,.41,.123,
    [-21,-39,-35,-6,18,41,34,25,55,7,-12,-32,-26,-11,26,17],
    [100,115,110,104,93,88,82,84,85,81]),
  profile('P17',42,.42,19.1,.73,1.14,.78,.086,
    [12,23,7,-36,-22,9,25,-12],[100,96,106,103,93,95]),
  profile('P9-C',53,.39,21.4,.8,1.18,.85,.091,
    [24,8,-14,-37,-16,12,25,15],[100,108,98,93,97,111]),
  profile('R-44',25,.49,12.7,.69,1.16,.8,.119,
    [-27,-8,11,-19,31,6],[100,92,107,102,94,109]),
  profile('PX-45',34,.48,18.5,.66,1.03,.76,.068,
    [6,-12,-24,-9,13,14,7,-8],[100,96,92,90,97,98]),
  profile('AP-18',48,.62,18,.78,1.18,.43,.136,
    [21,34,47,61,44,13,-27,-48,-55,-23,-5,28],
    [100,114,121,105,98,96,112,101]),
  profile('H-50',27,.49,13.7,.71,1.25,.78,.128,
    [28,15,-12,-32,6,19,-7],[100,110,97,103,91,94]),
  profile('K-5SD',46,.4,20,.68,1.01,.57,.061,
    [-5,-13,-26,-28,-9,13,21,29,31,8,-21,-14],
    [100,97,99,88,94,102,93,86]),
  profile('VX-9',56,.48,18.6,.8,1.08,.54,.102,
    [-19,-33,-47,-11,22,35,53,32,9,-22,-47,-9,19,36],
    [100,101,115,106,97,98,90,113]),
  profile('UMP-40',36,.57,17.2,.73,1.19,.54,.103,
    [-19,-15,17,35,38,37,22,-9,-32,-36,-31,4],
    [100,109,104,96,93,101,106,91]),
  profile('B90',51,.43,19.8,.74,1.02,.53,.063,
    [4,-11,6,15,22,21,-3,-25,-23,-14,21,-10],
    [100,94,99,103,97,91,87,99]),
  profile('VK-47',33,.65,13.8,.74,1.25,.31,.138,
    [-24,-43,-29,-12,-8,27,48,61,49,33,13,-13,-38,-62,-41,23,41,28],
    [100,122,116,109,104,93,110,94,117,109]),
  profile('CAR-11',43,.5,17.5,.76,1.16,.48,.096,
    [22,26,9,-15,-31,-22,-46,-25,13,51,37,19],
    [100,108,106,94,88,106,101,94]),
  profile('QB-6',47,.51,19,.67,1.04,.44,.076,
    [-13,-10,8,-9,16,29,37,15,-10,-33,-25,4],
    [100,104,96,98,106,97,91,90]),
  profile('T-93',49,.49,23.5,.68,1.11,.48,.064,
    [5,-27,21,-6,32,-26],[100,91,124,105,96,117]),
  profile('BR-7',30,.63,13.6,.65,1.18,.35,.145,
    [23,29,32,21,-15,-44,-55,-21,31,46,26,-11,-30,-12],
    [100,119,108,97,93,106,119,114]),
  profile('LX-98',21,.41,11.6,.41,1.17,1.12,.097,
    [-11,18,-21,13,8],[100,92,105,94]),
  profile('SR-40',30,.36,15.1,.49,1.1,1.19,.084,
    [17,-11,9,14,-8],[100,96,105,109]),
  profile('M-105',19,.46,10.4,.34,1.19,1.06,.113,
    [-9,-18,15,21,6],[100,108,97,96]),
  profile('XR-50',18,.51,10.9,.42,1.16,.95,.141,
    [14,22,-18,9,-14],[100,110,103,96]),
  profile('DR-16',36,.46,18,.59,1.13,.7,.088,
    [-19,-10,11,24,14,-23,-18],[100,102,105,94,91,97]),
  profile('CR-8',32,.39,17.3,.55,1.06,.79,.075,
    [8,19,3,-21,-11,9],[100,97,101,91,99]),
  profile('SP-8',27,.45,14.4,.79,1.1,.72,.086,
    [-26,-15,26,13,-17,31,8],[100,94,107,101,114,98]),
  profile('AG-12',29,.58,12.7,.84,1.16,.54,.134,
    [17,41,28,-19,-13,-39,-22,21,35,13,-18,-36],
    [100,119,115,98,107,111,104,102]),
  profile('MG-42X',39,.59,12.1,.63,1.38,.59,.115,
    [31,41,34,2,-33,-51,-52,-18,-13,25,51,48,24,12,-39,-33,-17,9],
    [100,125,104,97,89,87,81,83,78,84,83,87]),
  profile('RK-74',36,.52,15.8,.69,1.19,.47,.119,
    [-23,-32,-18,-7,16,43,36,13,4,-21,-35,-22,32,21],
    [100,113,105,104,96,92,96,91,87,101]),
  profile('A-58',42,.451,18.45,.63,1.051,.514,.071,
    [6,-9,-24,-19,-11,3,27,36,26,7,-20,-26,-17,11],
    [100,92,101,94,89,108,113,92,88,91]),
  profile('FT-21',51,.537,22.74,.69,1.045,.59,.067,
    [-11,8,25,8,-18,-22,5,14,-29],[100,86,133,100,89,121,102,91,127]),
  profile('L-86D',31,.598,14.31,.637,1.213,.331,.128,
    [-27,-42,-49,-24,4,11,36,57,25,41,-4,-27,-44,-18,7,28,43,7],
    [100,115,111,105,99,93,96,112,103,102]),
  profile('PD-57',53,.449,19.45,.72,1.023,.552,.079,
    [14,-6,-17,-11,22,39,32,15,-12,-36,-29,-2,6,13,-15,9],
    [100,94,106,93,93,98,102,111,98,91,95,93]),
  profile('KX-9',46,.524,18.29,.756,1.117,.498,.093,
    [-14,19,35,46,28,19,4,-22,-39,-26,11,-17,21,-44],
    [100,119,105,86,99,88,109,112,87,111]),
  profile('SR-21',24,.403,13.24,.407,1.133,1.15,.104,
    [14,7,-19,-15,-2,24,10],[100,94,105,102,108,91,95]),
  profile('MK-11D',38,.421,18.13,.562,1.07,.84,.074,
    [9,-15,-19,8,17,21,-13,-9,12],[100,95,91,104,98,106,93,99]),
  profile('SG-14',28,.49,14.6,.761,1.127,.717,.094,
    [18,-26,-18,8,32,21,-9,-19,-10,28],[100,103,94,112,104,94,102]),
  profile('VR-6',22,.436,12.13,.802,1.136,.931,.104,
    [-21,17,29,-18,-8,21,13,-19],[100,93,109,114,96,101]),
  profile('LM-58',38,.566,13.7,.674,1.281,.464,.11,
    [-12,-29,-47,-16,17,29,21,34,11,-34,-40,-24,1,32,41,9,-5,8],
    [100,123,109,93,89,95,93,84,87,79,83,89,92,81]),
  profile('P8-S',47,.412,20.8,.693,1.091,.818,.059,
    [-11,8,17,-4,-23,-7,13,16,-21],[100,93,101,107,96,94]),
  profile('DX-10',45,.552,19.4,.786,1.169,.487,.116,
    [12,35,-23,-13,-36,29,6,17,-27],[100,115,128,103,109,119,97,112,134])
];

// A turret isn't a backpack weapon. Keep its dynamics outside the numbered
// inventory so adding future weapons never moves or reassigns this profile.
const mountedProfile=profile('Mounted',44,.32,22,.94,1.05,1.34,.058,
  [-12,18,-28,26,-6,21,-26,8],[100,95,109,92]);
const MOUNTED=-2;

const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const finite=x=>Number.isFinite(x)?x:0;
const epsilon=1e-8;

class Axis {
  constructor(){this.clear()}
  clear(){this.fast=this.fastV=this.base=this.baseV=0}
  get value(){return this.fast+this.base}
  impulse(delta,profile,rate,limit){
    // A soft stop limits very long automatic strings, but a correction in
    // the other direction is never attenuated by the stop.
    const fraction=delta*this.value>0?Math.abs(this.value)/limit:0;
    delta*=Math.max(0,1-fraction*fraction);
    const offset=profile.carry*delta;
    const snap=delta-offset;
    this.fast+=snap*.53;
    this.fastV+=snap*rate*1.57;
    this.base+=offset;
    this.baseV=0;
  }
  step(dt,hold,rate,baseRate,feed){
    // Exact solution of x'' + 2 w x' + w² x = 0, with the hold interval
    // split out when the recovery starts part way through this frame.
    const v=this.fastV+rate*this.fast;
    const f=Math.exp(-rate*dt);
    this.fast=(this.fast+v*dt)*f;
    this.fastV=(this.fastV-rate*v*dt)*f;
    if(hold>0)this.base*=Math.exp(-feed*hold);
    const t=dt-hold;
    if(t>0){
      const vb=this.baseV+baseRate*this.base;
      const fb=Math.exp(-baseRate*t);
      this.base=(this.base+vb*t)*fb;
      this.baseV=(this.baseV-baseRate*vb*t)*fb;
    }
    if(Math.abs(this.fast)+Math.abs(this.fastV)+Math.abs(this.base)+Math.abs(this.baseV)<epsilon)this.clear();
  }
  look(delta){
    const x=this.value;
    if(x*delta>=0)return delta;
    if(Math.abs(delta)>=Math.abs(x)){
      this.clear();
      return x+delta;
    }
    // Pay down the view displacement and its pending velocity together.
    // The aim origin moves only after the player has cancelled all recoil.
    const f=(x+delta)/x;
    this.fast*=f;this.fastV*=f;this.base*=f;this.baseV*=f;
    return 0;
  }
}

export class Recoil {
  constructor(){
    this._pitch=new Axis();
    this._yaw=new Axis();
    this.reset();
  }
  get rise(){return this._pitch.value}
  get drift(){return this._yaw.value}
  get spread(){return 1+this._heat}
  reset(){
    this._pitch.clear();this._yaw.clear();
    this._weapon=-1;this._elapsed=Infinity;this._hold=0;
    this._heat=0;this.shots=0;this.lastKick=0;
    this._profile=profiles[0];this._attack=39;this._return=16;
  }
  step(dt){
    if(!Number.isFinite(dt)||dt<=0||this._weapon===-1)return;
    const hold=clamp(this._hold-this._elapsed,0,dt),p=this._profile;
    this._pitch.step(dt,hold,this._attack,this._return,p.feed);
    this._yaw.step(dt,hold,this._attack*1.18,this._return*1.19,p.feed*1.54);
    this._heat*=Math.exp(-1.7*hold-8.6*(dt-hold));
    if(this._heat<1e-6)this._heat=0;
    this._elapsed+=dt;
  }
  look(dYaw=0,dPitch=0){
    return {yaw:this._yaw.look(finite(dYaw)),pitch:this._pitch.look(finite(dPitch))};
  }
  fire(w={},pose={}){
    const mounted=!!pose.vehicle;
    const id=mounted?MOUNTED:(Number.isInteger(w.id)&&w.id>=0&&w.id<profiles.length?w.id:0);
    if(this._weapon!==id){this.reset();this._weapon=id;}
    const p=this._profile=mounted?mountedProfile:profiles[id];
    const period=mounted?.115:60/clamp(finite(w.rpm)||720,30,1800);
    if(this._elapsed>clamp(period*1.61+.005,.193,2.71))this.shots=0;
    const i=this.shots++;
    this._elapsed=0;
    this._hold=clamp(period*1.19+.011,.107,.188);
    const ads=mounted?0:clamp(finite(pose.ads));
    const crouch=mounted?0:clamp(finite(pose.crouch));
    const speed=mounted?0:clamp(finite(pose.speed));
    const steady=pose.steady&&ads>.25&&!pose.air?ads:0;
    const instability=mounted?0:speed*.29+(pose.air?.52:0)+(pose.slide?.31:0);
    const brace=(1-(1-p.ads)*ads)*(1-crouch*(w.base===4?.43:.27))*(1-.235*steady);
    const amplitude=(mounted?.0044:clamp(finite(w.kick),0,.17))*brace*(1+instability);
    this._attack=p.attack*(1+.07*crouch+.067*steady);
    this._return=p.returnRate*(1+.16*ads+.13*crouch+.17*steady)/(1+.27*instability);
    const rhythm=p.lift[i%p.lift.length]*.01;
    const lift=amplitude*rhythm*(i===0?p.first:1);
    const deviation=instability*.31*Math.sin((i+1)*2.493+id*1.737);
    const sideways=amplitude*(p.yaw[i%p.yaw.length]*.01+deviation)*(1-.14*ads);
    this._pitch.impulse(lift,p,this._attack,mounted?.045:.285);
    this._yaw.impulse(sideways,p,this._attack*1.18,mounted?.022:.126);
    this._heat=Math.min(1.16,this._heat+p.bloom*(1+instability)*(1-.3*ads)*(1-.21*crouch)*(1-.21*steady));
    this.lastKick=lift;
    return lift;
  }
}
