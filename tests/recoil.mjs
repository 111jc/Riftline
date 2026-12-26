import assert from 'node:assert/strict';
import {Recoil} from '../src/recoil.js';
import {weapons,tunedGun} from '../src/data.js';

const toDegrees=x=>x*180/Math.PI;
const near=(a,b,eps=1.e-10)=>assert.ok(Math.abs(a-b)<=eps,`${a} vs ${b}`);
const pose={ads:0,crouch:0,speed:0,steady:false,slide:false,air:false,vehicle:false};
const snapshot=r=>[r.rise,r.drift,r.spread];
const zero=r=>assert.deepEqual(snapshot(r),[0,0,1]);
const hip=weapons[0];

// Reconstruct the same physical instants at a range of renderer frequencies.
// Event boundaries deliberately fall between frames, especially at 980 rpm.
function run(w,hz,p=pose,count=Math.min(32,w.mag)){
  const r=new Recoil(),out=[];
  let t=0;
  const advance=target=>{
    while(t+1e-11<target){
      const end=Math.min(t+1/hz,target);
      r.step(end-t);t=end;
    }
  };
  const cycle=60/w.rpm;
  for(let i=0;i<count;i++){
    const time=i*cycle;
    advance(time);out.push(...snapshot(r));
    r.fire(w,p);out.push(...snapshot(r));
    advance(time+.028);out.push(...snapshot(r));
    advance(time+.76*cycle);out.push(...snapshot(r));
  }
  for(const f of [.12,.24,.49,.95,2.95]){
    advance(count*cycle+f);out.push(...snapshot(r));
  }
  zero(r);
  return out;
}

function string(w,p=pose){
  const r=new Recoil();
  let first=0,peak=0,left=0,right=0;
  for(let i=0;i<w.mag;i++){
    r.fire(w,p);
    for(let j=0;j<28;j++){
      r.step(60/w.rpm/28);
      if(i===0)first=Math.max(first,r.rise);
      peak=Math.max(peak,r.rise);left=Math.max(left,r.drift);right=Math.min(right,r.drift);
      assert.ok(r.rise>=-1.e-12&&r.rise<.42);
      assert.ok(Math.abs(r.drift)<.185);
      assert.ok(r.spread>=1&&r.spread<=2.16);
    }
  }
  return {first,peak,left,right};
}

const signatures=new Set();
let maxFrameDifference=0;
for(const w of weapons){
  const ref=run(w,240);
  signatures.add(ref.slice(0,36).map(n=>n.toFixed(6)).join(','));
  for(const hz of [20,30,50,60,75,90,120,144,165]){
    const result=run(w,hz);
    result.forEach((v,i)=>{
      const delta=Math.abs(v-ref[i]);
      maxFrameDifference=Math.max(delta,maxFrameDifference);
      near(v,ref[i],2.e-8);
    });
  }
  const base=string(w);
  const ads=string(w,{ads:1});
  const brace=string(w,{ads:1,crouch:1});
  const steady=string(w,{ads:1,crouch:1,steady:true});
  const runOff=string(w,{speed:1});
  const airborne=string(w,{speed:1,air:true});
  assert.ok(base.first>ads.first&&ads.first>brace.first&&brace.first>steady.first,w.name+' stance');
  assert.ok(airborne.first>runOff.first&&runOff.first>base.first,w.name+' airborne');
  assert.ok(base.peak>ads.peak&&ads.peak>brace.peak,w.name+' spray');
  if(w.auto)assert.ok(base.peak>base.first*2,w.name+' climb');
  const r=new Recoil();
  const kick=r.fire(tunedGun(w.id));
  assert.ok(kick>0&&r.rise>0&&r.rise<kick);
  const first=r.rise;r.step(.026);
  assert.ok(r.rise>first,w.name+' snap');
  near(new Recoil().fire(tunedGun(w.id,1)),kick*1.2);
  near(new Recoil().fire(tunedGun(w.id,2)),kick*.78);
  const x=r.drift,y=r.rise;
  const half=r.look(-x/2,-y/2);
  near(half.yaw,0);near(half.pitch,0);near(r.drift,x/2);near(r.rise,y/2);
  const rest=r.look(-r.drift,-r.rise);
  near(rest.yaw,0);near(rest.pitch,0);
  for(let i=0;i<120;i++){
    r.step(1/90);near(r.drift,0);near(r.rise,0);
  }
  r.reset();zero(r);
}
assert.equal(signatures.size,weapons.length);

// Also test unsplit frames with a carried fire cooldown. Here even the shot
// timestamps are quantised to renderer frames, as they are during gameplay.
function framePeak(w,hz){
  const r=new Recoil(),dt=1/hz;
  let count=0,cooldown=0,peak=0;
  while(count<w.mag){
    r.step(dt);
    if(cooldown<=1e-9){
      r.fire(w,pose);cooldown+=60/w.rpm;count++;
    }
    cooldown-=dt;
    peak=Math.max(peak,r.rise);
  }
  return peak;
}
let maxPeakDifference=0;
for(const w of weapons.filter(w=>w.auto)){
  const ref=framePeak(w,240);
  for(const hz of [20,30,50,60,90,120,144]){
    const diff=Math.abs(framePeak(w,hz)/ref-1);
    assert.ok(diff<.035,w.name+' frame-quantised recoil at '+hz+' Hz');
    maxPeakDifference=Math.max(maxPeakDifference,diff);
  }
}

// Cancelling the visible offset and some extra mouse movement should move the
// resting aim by exactly the extra amount, even during the initial upstroke.
for(const t of [0,.007,.021,.138,.28]){
  const r=new Recoil();
  for(let i=0;i<12;i++){r.fire(hip);r.step(60/hip.rpm)}
  r.step(t);
  const yaw=-Math.sign(r.drift)*.014;
  const moved=r.look(-r.drift+yaw,-r.rise-.031);
  near(moved.yaw,yaw);near(moved.pitch,-.031);
  for(let i=0;i<100;i++){
    r.step(.02);near(r.rise+moved.pitch,-.031);near(r.drift+moved.yaw,yaw);
  }
}

const z=new Recoil();
z.fire(hip);const a=z.rise,b=z.drift;
const onward=z.look(b*.5,a*.5);
near(onward.yaw,b*.5);near(onward.pitch,a*.5);
near(z.rise,a);near(z.drift,b);
for(const dt of [0,-2,Infinity,NaN])z.step(dt);
near(z.rise,a);near(z.drift,b);
z.step(3);zero(z);
z.fire(hip);near(z.rise,a);near(z.drift,b);
z.fire(weapons[4]);near(z.shots,1);
const m1=new Recoil(),m2=new Recoil();
m1.fire(weapons[1],{vehicle:true});m2.fire(weapons[23],{vehicle:true});
assert.deepEqual(snapshot(m1),snapshot(m2));
if(weapons[30]){
  const standalone=new Recoil();
  standalone.fire(weapons[30]);
  assert.notDeepEqual(snapshot(standalone),snapshot(m1),'ID 30 is distinct from a mounted weapon');
  m1.fire(weapons[30]);
  assert.deepEqual(snapshot(m1),snapshot(standalone),'leaving a turret clears the turret spring');
  m1.fire(weapons[30],{vehicle:true});
  assert.deepEqual(snapshot(m1),snapshot(m2),'mounting a turret clears the weapon spring');
}
const car=string(hip,{vehicle:true});
const full=string(hip),crouched=string(hip,{ads:1,crouch:1});
assert.ok(car.peak<crouched.peak&&full.left>0&&full.right<0);
console.log(signatures.size+' recoil signatures passed. 20–240 Hz max absolute error',maxFrameDifference);
console.log('Automatic fire, shot timestamps quantised to frames, worst peak deviation:',(maxPeakDifference*100).toFixed(2)+'%');
console.log('AR-31 full magazine peak in degrees, hip and crouched ADS:',
  toDegrees(full.peak).toFixed(3),toDegrees(crouched.peak).toFixed(3));
console.log('Stance, recoil control, recovery, stability, kits and vehicle checks passed.');
