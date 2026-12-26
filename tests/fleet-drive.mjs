import assert from 'node:assert/strict';
import * as T from 'three';
import {createFleet,driveModes,setFleetQuality} from '../src/fleet.js';
import {buildPhysics} from '../src/field-physics.js';

// A long isolated straight lets each profile reach its limiter before a
// comparison of pedal release, braking, reverse and mid-drive mode changes.
const testGround=()=>({...buildPhysics(360,()=>0),vehicles:[[-124,260,0],[0,260,0],[124,260,0]]});
const finite=c=>{
  for(const n of [...c.pos.toArray(),...c.velocity.toArray(),...c.muzzle.toArray(),c.speed,c.yaw,c.rpm,c.attack,c.bank,c.spring,c.yawRate]){
    assert.ok(Number.isFinite(n),c.root.name+' invalid chassis state');
  }
  for(const w of c.wheels){
    assert.ok(Number.isFinite(w.roll.rotation.x)&&Number.isFinite(w.steer.position.y));
    assert.ok(w.steer.position.y>.51*w.r&&w.steer.position.y<1.32*w.r);
  }
};
function drive(f,c,mode,dt,frames,input){
  const u={driveMode:mode,...input};
  for(let i=0;i<frames;i++)f.update(dt,c,u);
  finite(c);
}
const summaries=[];
for(let mode=0;mode<3;mode++){
  const f=createFleet(new T.Scene(),testGround());
  for(const c of f.cars){
    const run=(seconds,input)=>drive(f,c,mode,1/60,Math.round(seconds*60),input);
    const start=c.pos.clone();
    run(1,{forward:1});
    const pickup=c.speed,firstMetre=c.pos.distanceTo(start);
    assert.ok(pickup>0&&pickup<c.maxSpeed*.86,'no instantaneous full power');
    run(4,{forward:1});
    const max=c.speed;
    assert.ok(Math.abs(max-driveModes[mode].speed[c.kind])<.03);
    const pedal=c.pos.clone();run(1,{});
    assert.ok(c.speed>0&&c.speed<max,'coast slows without a snap');
    const roll=c.pos.distanceTo(pedal);
    run(4,{});
    assert.ok(c.speed<.007);
    run(5,{forward:1});
    const brake=c.pos.clone();run(1,{brake:true});const braking=c.pos.distanceTo(brake);
    assert.ok(braking<roll*.91,'braking beats neutral');
    run(2,{brake:true});
    assert.ok(c.speed<.008);
    if(c.kind!==2){
      run(.65,{forward:-1});assert.ok(c.speed<0&&c.gear===-1);
      run(.95,{forward:-1,strafe:1});assert.ok(c.yaw>.05,'reverse steering');
      run(2.1,{brake:true});
      const a=c.yaw;
      run(.5,{strafe:-1});assert.ok(Math.abs(c.yaw-a)<.002,'no steering rotation at rest');
      run(1.25,{forward:1,strafe:1});
      assert.ok(c.yaw<a&&c.wheels[0].angle!==c.wheels[1].angle);
      assert.ok(Math.abs(c.attack)<.15&&Math.abs(c.bank)<.16);
    }else{
      run(1.61,{ascend:1});assert.ok(c.pos.y>4);
      run(1.8,{});const hover=c.pos.y;run(1,{});assert.ok(Math.abs(hover-c.pos.y)<.002);
      run(1.1,{forward:1,strafe:1});assert.ok(c.speed<c.maxSpeed);
    }
    summaries.push({mode:driveModes[mode].name,kind:c.kind,pickup,firstMetre,max,roll,braking});
  }
  f.dispose();
}
for(let i=0;i<6;i++){
  assert.ok(summaries[i].max<summaries[i+3].max);
  assert.ok(summaries[i].pickup<summaries[i+3].pickup);
}
const steady=(hz,quality)=>{
  setFleetQuality(quality);
  const f=createFleet(new T.Scene(),testGround());
  const out=[];
  for(const c of f.cars){
    const run=(seconds,u={})=>drive(f,c,1,1/hz,Math.round(hz*seconds),u);
    run(2,{forward:1});run(1,{forward:1,strafe:.8,yaw:-.77});
    run(1,{brake:true});run(1,{forward:-1,strafe:-.51,ascend:1,yaw:-.77});
    out.push([...c.pos.toArray(),c.yaw,c.speed]);
  }
  f.dispose();return out;
};
const reference=steady(120,1);
let worst=0;
for(const hz of [20,30,60,75,90,120,144,240]){
  const sample=steady(hz,hz%6);
  for(let k=0;k<3;k++)for(let i=0;i<5;i++){
    const diff=Math.abs(reference[k][i]-sample[k][i]);
    worst=Math.max(worst,diff);
    assert.ok(diff<(i<3?.32:.089),'cadence '+hz+' vehicle '+k+' axis '+i+' drift '+diff);
  }
}
{
  const f=createFleet(new T.Scene(),testGround());
  for(const c of f.cars){
    drive(f,c,2,1/60,280,{forward:1});const speed=c.speed;
    drive(f,c,0,1/60,1,{forward:1});assert.ok(speed-c.speed>0&&speed-c.speed<.25);
    drive(f,c,0,1/60,275,{forward:1});
    assert.ok(Math.abs(c.speed-driveModes[0].speed[c.kind])<.035);
    f.update(0,c,{forward:1});assert.equal(c.driveMode,1);
    f.update(NaN,c,{driveMode:91});assert.equal(c.driveMode,1);finite(c);
  }
  f.dispose();
}
console.table(summaries.map(x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,typeof v==='number'?+v.toFixed(3):v]))));
console.log('Three drive modes, all chassis, live transitions, hover, coasting and braking passed. Largest 20–240 Hz component deviation:',worst);
