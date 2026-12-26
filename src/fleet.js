import * as T from 'three';
import {buildRover} from './fleet-rover.js';
import {buildQuad} from './fleet-quad.js';
import {buildHeli} from './fleet-heli.js';
import {tickStencils,finish,disposeFinish} from './fleet-forge.js';
import {disposeProps} from './fleet-props.js';
import {buildVehicleTree} from './fleet-bvh.js';
import {installDetail} from './fleet-lod.js';
import {cabinState,strutTravel} from './fleet-surface.js';
import {fidelity} from './fleet-quality.js';
import {upgradeVehicle} from './fleet-detail.js';
export {createProp} from './fleet-props.js';
export {setFleetQuality} from './fleet-quality.js';

const models=[buildRover,buildQuad,buildHeli];
const tuning=[
  {maxHp:620,radius:1.045,height:2.54,half:1.362,step:.38,wheelbase:2.868,lock:.55,grip:9.4,brake:11.8},
  {maxHp:310,radius:.619,height:1.39,half:.473,step:.344,wheelbase:1.398,lock:.58,grip:10.4,brake:13.6},
  {maxHp:485,radius:1.137,height:3.13,half:1.056,step:.113}
];
// Top speed in metres per second, acceleration in m/s² and yaw rate in rad/s.
// The map is only 144 m across, so a low road gear suits the depot better
// than an open-highway tune. All modes share collision and damage rules.
export const driveModes=[
  {name:'慢速',speed:[7.8,9.6,10.1],accel:[4.42,5.93,7.4],turn:[1.03,1.41,1.39],climb:4.2,coast:1.17,steering:5.8},
  {name:'标准',speed:[11.8,14.6,14.9],accel:[6.12,8.37,10.1],turn:[1.34,1.83,1.77],climb:6.18,coast:1,steering:7.3},
  {name:'运动',speed:[15.8,19.4,19.6],accel:[8.21,11.47,13.8],turn:[1.58,2.13,2.12],climb:7.22,coast:.88,steering:9.3}
];
function applyMode(c,mode){
  mode=mode===0||mode===2?mode:1;
  if(c.driveMode===mode)return;
  const limits=driveModes[mode];
  c.driveMode=mode;c.maxSpeed=limits.speed[c.kind];c.accel=limits.accel[c.kind];c.turn=limits.turn[c.kind];
}
const up=new T.Vector3(0,1,0),probe=new T.Vector3(),dir=new T.Vector3(),q=new T.Quaternion();
const clamp=(x,min=-1,max=1)=>Math.max(min,Math.min(max,x));
const ease=(a,b,h,dt)=>a+(b-a)*(1-Math.exp(-h*dt));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const approach=(a,b,x)=>a<b?Math.min(b,a+x):Math.max(b,a-x);
const none=()=>{};
const trees=new WeakMap();

// A small ground-contact shadow also works if dynamic shadows are throttled.
function footprint(kind){
  const w=64,h=96,scaleX=[3.54,2.139,4.724][kind],scaleZ=[6.265,3.158,6.778][kind];
  const grid=new Uint8Array(w*h*4);
  for(let i=0;i<w*h;i++){
    const x=Math.abs((i%w+.5)/w-.5)*scaleX,z=Math.abs((Math.floor(i/w)+.5)/h-.5)*scaleZ;
    const ellipse=(cx,cz,rx,rz)=>Math.exp(-(((x-cx)/rx)**2+((z-cz)/rz)**2));
    let a;
    if(kind===2)a=.43*ellipse(0,0,1.18,2.134)+.4*ellipse(.925,0,.136,1.342);
    else{
      const k=kind===1;
      a=.48*ellipse(0,0,k?.573:1.026,k?.907:1.946)
        +.73*ellipse(k?.485:.867,k?.698:1.434,k?.177:.241,k?.164:.288);
    }
    grid[i*4]=grid[i*4+1]=grid[i*4+2]=255;
    grid[i*4+3]=Math.min(255,Math.round(a*255));
  }
  const t=new T.DataTexture(grid,w,h);
  t.needsUpdate=true;t.magFilter=T.LinearFilter;t.minFilter=T.LinearFilter;
  const m=new T.MeshBasicMaterial({map:t,color:0x100d0a,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  const mesh=new T.Mesh(new T.PlaneGeometry(scaleX,scaleZ),m);
  mesh.rotation.x=-Math.PI/2;mesh.position.y=.035;mesh.name='Ground contact';
  return mesh;
}

function initCar(scene,field,kind){
  const rig=models[kind](),t=tuning[kind],spawn=field.vehicles[kind];
  const [x,z,yaw=0]=spawn;
  const y=field.floor(x,z,.45,t.radius);
  rig.root.position.set(x,y,z);rig.root.rotation.y=yaw;
  const contact=footprint(kind);
  scene.add(rig.root);
  const c={
    ...t,...rig,contact,pos:rig.root.position,kind,index:kind,yaw,hp:t.maxHp,dead:false,
    speed:0,rpm:0,ground:y,grounded:true,velocity:new T.Vector3(),muzzle:new T.Vector3(),
    steer:0,steeringAngle:0,yawRate:0,wheelAngle:0,mileage:0,spring:0,bounce:0,bank:0,attack:0,slip:0,
    throttle:0,brakePressure:0,gear:0,shiftTime:0,pitchRate:0,rollRate:0,ax:0,az:0,
    damageCooldown:0,smokeClock:0,dustClock:0,deadTime:0,gunKick:0,recoilClock:0,
    samples:[-t.half,0,t.half],targets:[],parked:false
  };
  applyMode(c,1);
  for(const w of c.wheels)w.angle=0;
  c.root.traverse(o=>{
    if(o.isMesh&&o.material===finish()){
      if(!trees.has(o.geometry))trees.set(o.geometry,buildVehicleTree(o.geometry.attributes.position.array,o.geometry.index.array));
      c.targets.push(o);
    }
  });
  c.lod=installDetail(c.root,kind);
  c.stopUpgrade=upgradeVehicle(c);
  c.root.add(contact);
  rig.weapon.muzzle.getWorldPosition(c.muzzle);
  return c;
}

function wreck(c){
  c.hp=0;c.dead=true;c.deadTime=0;c.parked=false;
  c.root.traverse(o=>{if(o.material===finish())o.material=finish(true);});
  c.weapon.pivot.rotation.x=-.31;
  if(c.rider)c.rider.visible=false;
  if(c.rotor){c.rotor.visible=false;c.tail.visible=false;c.lod.levels[1].distance=Infinity;}
  if(c.wheels.length)c.wheels[0].steer.rotation.z=.24;
}

// Return the closest point on the capsule's centre line for foot traffic.
function closest(c,x,z){
  const u=Math.sin(c.yaw),v=Math.cos(c.yaw),p=c.pos;
  const d=clamp((x-p.x)*u+(z-p.z)*v,-c.half,c.half);
  return {x:p.x+d*u,z:p.z+d*v};
}

// A cheap whole-vehicle reject runs before narrow-phase triangle tests.
// Visible armour, tires, windows, the tail and the mounted gun are hittable.
// Rotor blur, shadow planes and invisible occupants never absorb shots.
const inverse=new T.Matrix4(),localOrigin=new T.Vector3(),localDir=new T.Vector3(),hitNormal=new T.Vector3();
const mark=new T.Vector3(),normalTransform=new T.Matrix3();
function ray(c,origin,direction,max=240){
  const center=mark.copy(c.pos);center.y+=c.height*.5;
  const r=c.kind===2?6.68:c.kind===1?1.95:3.21;
  const dx=center.x-origin.x,dy=center.y-origin.y,dz=center.z-origin.z;
  const t=clamp(dx*direction.x+dy*direction.y+dz*direction.z,0,max);
  if((dx-t*direction.x)**2+(dy-t*direction.y)**2+(dz-t*direction.z)**2>r*r)return null;
  c.root.updateWorldMatrix(true,true);
  let best=max,normal=null;
  for(const mesh of c.targets)if(mesh.visible){
    inverse.copy(mesh.matrixWorld).invert();
    const o=localOrigin.copy(origin).applyMatrix4(inverse);
    const d=localDir.copy(direction).applyMatrix3(normalTransform.setFromMatrix4(inverse));
    const dist=trees.get(mesh.geometry).nearest(o.x,o.y,o.z,d.x,d.y,d.z,best,hitNormal,.002);
    if(dist<best){
      best=dist;normal=hitNormal.clone().applyMatrix3(normalTransform.transpose()).normalize();
    }
  }
  if(!normal)return null;
  return {dist:best,point:origin.clone().addScaledVector(direction,best),normal,kind:'car',target:c};
}

// A three-circle horizontal capsule follows the heading, rather than using a
// single wide radius that would keep narrow vehicles out of alleys. Test the
// rotation as well as translation so a parked truck cannot pivot through walls.
function overlapsCar(c,cars,x,z,x0,z0){
  for(const other of cars){
    if(other===c||c.pos.y>=other.pos.y+other.height||c.pos.y+c.height<=other.pos.y)continue;
    const dx=x-other.pos.x,dz=z-other.pos.z;
    const limit=c.radius+other.radius;
    if(Math.abs(dx)>limit+other.half||Math.abs(dz)>limit+other.half)continue;
    const u=Math.sin(other.yaw),v=Math.cos(other.yaw);
    const axis=clamp(u*dx+v*dz,-other.half,other.half);
    const da=dx-axis*u,db=dz-axis*v;
    if(da*da+db*db<limit*limit&&da*(x-x0)+db*(z-z0)<0)return true;
  }
  return false;
}

function rotateHull(c,cars,field,delta){
  if(!delta)return;
  const {pos:p,radius:r,height:h}=c;
  const sn=Math.sin(c.yaw),cs=Math.cos(c.yaw);
  for(let trial=0;trial<3;trial++){
    const a=c.yaw+delta,ns=Math.sin(a),nc=Math.cos(a);
    let ok=true;
    for(const k of [-c.half,c.half]){
      const x=p.x+k*sn,z=p.z+k*cs,tx=p.x+k*ns,tz=p.z+k*nc;
      probe.set(x,p.y,z);field.move(probe,tx-x,tz-z,r,h,0);
      if(Math.abs(probe.x-tx)+Math.abs(probe.z-tz)>.00002||overlapsCar(c,cars,tx,tz,x,z)){ok=false;break;}
    }
    if(ok){c.yaw=wrap(a);return;}
    delta*=.5;
  }
}

function impact(c,fx,v,normal){
  if(c.dead||v<5.75||c.damageCooldown>0)return;
  c.damageCooldown=.59;
  const pt=c.pos.clone().addScaledVector(normal,-(c.radius+.46*c.half));
  pt.y=c.pos.y+c.height*.36;
  fx(pt,normal,'metal',Math.min(14,v));
  c.hp=Math.max(0,c.hp-Math.round((v-5.4)**1.45*(c.kind===0?1.38:1.11)));
  c.bounce-=Math.min(.73,.031*v);
}

function translate(c,cars,field,dt,fx){
  const p=c.pos,v=c.velocity,r=c.radius,h=c.height;
  let dx=v.x*dt,dz=v.z*dt,rise=p.y;
  const sn=Math.sin(c.yaw),cs=Math.cos(c.yaw);
  // field.move resolves world X and Z separately. Recheck all three contact
  // circles if a component was clipped at a corner by an earlier contact.
  if(dx||dz)for(let pass=0;pass<2;pass++){
    let clipped=false;rise=p.y;
    for(const off of c.samples){
      const x=p.x+sn*off,z=p.z+cs*off;
      probe.set(x,p.y,z);
      field.move(probe,dx,dz,r,h,c.grounded?c.step:0);
      if(overlapsCar(c,cars,probe.x,probe.z,x,z)){
        if(!overlapsCar(c,cars,x+dx,z,x,z))probe.set(x+dx,p.y,z);
        else if(!overlapsCar(c,cars,x,z+dz,x,z))probe.set(x,p.y,z+dz);
        else probe.set(x,p.y,z);
      }
      if(Math.abs(probe.x-x-dx)>.00001){dx=probe.x-x;clipped=true;}
      if(Math.abs(probe.z-z-dz)>.00001){dz=probe.z-z;clipped=true;}
      rise=Math.max(rise,probe.y);
    }
    if(!clipped)break;
  }
  p.x+=dx;p.z+=dz;
  const blockedX=Math.abs(dx-v.x*dt)>.00001,blockedZ=Math.abs(dz-v.z*dt)>.00001;
  if(blockedX||blockedZ){
    const x=blockedX?v.x:0,z=blockedZ?v.z:0;
    impact(c,fx,Math.hypot(x,z),new T.Vector3(-x,0,-z).normalize());
    if(blockedX)v.x=0;if(blockedZ)v.z=0;
    c.speed=c.kind===2?Math.hypot(v.x,v.z):-sn*v.x-cs*v.z;
    c.slip=cs*v.x-sn*v.z;
  }
  if(rise>p.y){c.spring=Math.max(-.136,c.spring-(rise-p.y)*.52);p.y=rise;}
  let floor=0,ceiling=Infinity;
  for(const off of c.samples){
    const x=p.x+sn*off,z=p.z+cs*off;
    floor=Math.max(floor,field.floor(x,z,p.y+.001,r));
    if(v.y>0)ceiling=Math.min(ceiling,field.ceiling(x,z,p.y+h-.001,r)-h);
  }
  c.ground=floor;
  p.y+=v.y*dt;
  if(p.y<=floor+.0001){
    if(v.y<-.8){c.bounce-=Math.min(1.47,-v.y*.186);impact(c,fx,-v.y*.79,up);}
    p.y=floor;v.y=0;c.grounded=true;
  }else{
    c.grounded=false;
    if(p.y>ceiling||p.y>23.5){p.y=Math.max(floor,Math.min(ceiling,23.5));v.y=Math.min(v.y,0);}
  }
}

function groundPilot(c,cars,field,input,dt,fx){
  if(!dt)return;
  const quad=c.kind===1,mode=driveModes[c.driveMode],forward=clamp(input?.forward||0);
  const right=clamp(input?.strafe||0),handbrake=!!input?.brake,old=c.speed,s=Math.abs(old);
  const opposing=old*forward<-.035;
  const stopping=handbrake||!input||opposing;
  const throttle=stopping?0:Math.abs(forward);
  c.throttle=ease(c.throttle,throttle,throttle>c.throttle?(quad?12.4:10.1):17,dt);
  c.brakePressure=ease(c.brakePressure,stopping?1:0,stopping?20:14,dt);
  c.steer=ease(c.steer,right,mode.steering*(quad?1.17:1)*(right?1:1.35),dt);
  c.shiftTime=Math.max(0,c.shiftTime-dt);
  const t=clamp(s/c.maxSpeed,0,1);
  // Opposite throttle first uses the service brake, then engages reverse.
  // Coasting keeps momentum. A dismounted vehicle uses the parking brake.
  if(stopping||!forward){
    const coast=(2.15+.174*s+.0193*s*s)*mode.coast;
    const stop=c.brake*(handbrake?1.12:opposing?.858:1);
    const loss=coast+(stop-coast)*c.brakePressure;
    c.speed=approach(old,0,(c.grounded?loss:.16)*dt);
  }else{
    const target=forward*c.maxSpeed*(forward<0?(quad?.383:.409):1);
    const torque=(1-.41*t*t)*(forward<0?.76:1)*(c.shiftTime>0?.71:1);
    const traction=c.grounded?1:.019;
    const downshift=s>Math.abs(target)&&old*target>0;
    const acceleration=downshift?3.64:c.accel*c.throttle*torque;
    c.speed=approach(old,target,acceleration*traction*dt);
  }
  if(c.grounded){
    // Tire scrub costs speed through a tight turn, more so on the wet docks.
    const scrub=(.125+.016*s)*Math.abs(c.slip)+s*t*c.steer*c.steer*(quad?.134:.166);
    c.speed=approach(c.speed,0,scrub*dt);
  }
  const speed=Math.abs(c.speed);
  // Bicycle-model steering gives the truck and the shorter ATV their own
  // turning circles. Lateral grip limits the yaw increment at high speed.
  c.steeringAngle=c.steer*c.lock*(1-.39*t*t);
  const kinematic=-c.speed*Math.tan(c.steeringAngle)/c.wheelbase;
  const grip=c.grip*(field.subtitle==='TIDEMARK'?.915:1)*(c.driveMode===2?1.07:1);
  const maxTurn=Math.min(c.turn,grip/Math.max(1,speed))*(handbrake?1.31:1);
  const turning=clamp(kinematic,-maxTurn,maxTurn);
  const previousYaw=c.yaw;
  const yaw=approach(c.yawRate,turning,dt*(quad?9.2:6.9));
  if(speed>.026)rotateHull(c,cars,field,yaw*dt*(c.grounded?1:.09));
  const delta=wrap(c.yaw-previousYaw);
  c.yawRate=delta/dt;
  const lateral=c.slip*Math.cos(delta)+Math.sin(delta)*c.speed;
  const friction=c.grounded?(handbrake?2.89:grip*.91):.52;
  c.slip=ease(lateral,0,friction,dt);
  if(Math.abs(c.slip)<.003)c.slip=0;
  const u=Math.sin(c.yaw),v=Math.cos(c.yaw);
  c.velocity.x=-u*c.speed+v*c.slip;c.velocity.z=-v*c.speed-u*c.slip;
  c.velocity.y-=18.8*dt;
  translate(c,cars,field,dt,fx);
  // A damped pair of load-transfer springs separates acceleration squat
  // from brake dive. Counter-lean of the rider is applied independently.
  const acceleration=clamp((c.speed-old)/dt,-17,13);
  const pitch=acceleration*(quad?.00481:.00386);
  const roll=clamp(-c.speed*c.yawRate/9.81)*(quad?-.089:.059);
  c.pitchRate+=((pitch-c.attack)*(quad?168:123)-c.pitchRate*(quad?21:16.9))*dt;
  c.rollRate+=((roll-c.bank)*(quad?135:101)-c.rollRate*(quad?17:14.1))*dt;
  c.attack+=c.pitchRate*dt;c.bank+=c.rollRate*dt;
  c.mileage+=c.speed*dt;
  c.wheelAngle=(c.wheelAngle-c.speed*dt/c.wheels[0].r)%(2*Math.PI);
  for(const w of c.wheels){
    const pathSpeed=(c.speed+c.yawRate*w.x)/(w.end<0?Math.cos(c.steeringAngle):1);
    w.angle=(w.angle-pathSpeed*dt/w.r)%(2*Math.PI);
  }
  const gear=c.speed<-.071?-1:Math.abs(c.speed)<.07?0:t<.381?1:t<.708?2:3;
  if(c.gear>0&&gear>c.gear)c.shiftTime=.105;
  c.gear=gear;
  const revs=gear===1?t/.4:gear===2?(t-.22)/.5:gear===3?(t-.53)/.47:gear<0?t*2.09:0;
  const rpm=input?clamp(.173+.145*c.throttle+.642*revs,0,1):0;
  c.rpm=ease(c.rpm,rpm,8.2,dt);
}

function airPilot(c,cars,field,input,dt,fx){
  if(!dt)return;
  const mode=driveModes[c.driveMode];
  const forward=clamp(input?.forward||0),strafe=clamp(input?.strafe||0),lift=clamp(input?.ascend||0);
  const heading=Number.isFinite(input?.yaw)?input.yaw:c.yaw;
  const off=wrap(heading-c.yaw);
  const live=input||(!c.dead&&!c.grounded);
  c.rpm=ease(c.rpm,live?1:0,live?3.6:1.09,dt);
  const thrust=clamp((c.rpm-.28)/.6,0,1);
  const desiredYaw=input?clamp(off*2.29,-c.turn,c.turn):0;
  c.yawRate=ease(c.yawRate,desiredYaw,6.7,dt);
  if(input)rotateHull(c,cars,field,c.yawRate*dt*thrust);
  const strength=c.maxSpeed*thrust/Math.max(1,Math.hypot(forward,strafe));
  const sx=Math.sin(heading),cz=Math.cos(heading);
  const stop=input?.brake||!input;
  const vx=stop?0:strength*(strafe*cz*.766-forward*sx),vz=stop?0:strength*(-strafe*sx*.766-forward*cz);
  const vel=c.velocity,oldX=vel.x,oldZ=vel.z;
  const dx=vx-oldX,dz=vz-oldZ;
  const delta=Math.hypot(dx,dz);
  const coasting=!forward&&!strafe;
  const force=stop?16.4:coasting?8.43:c.accel;
  // Limit the acceleration vector, not each axis. Diagonal flight therefore
  // has the same inertia as a straight run and no instantaneous strafing.
  const amount=Math.min(1-Math.exp(-dt*(stop?7.51:coasting?4.48:2.81)),force*dt/Math.max(delta,.0001));
  vel.x+=dx*amount;vel.z+=dz*amount;
  if(Math.abs(vel.x)+Math.abs(vel.z)<.005)vel.x=vel.z=0;
  const clearance=c.pos.y-c.ground;
  if(c.dead)vel.y-=17*dt;
  else{
    const automatic=lift===0&&(forward||strafe)&&clearance<1.5?Math.min(3.52,(1.5-clearance)*4.2):0;
    const descend=Math.min(mode.climb*.844,2.05+clearance*2.7);
    const vy=input?thrust*(lift*(lift>0?mode.climb:descend)+automatic):-2.81;
    vel.y=ease(vel.y,vy,lift?5.02:6.46,dt);
    if(Math.abs(vel.y)<.002)vel.y=0;
  }
  c.speed=Math.hypot(vel.x,vel.z);
  translate(c,cars,field,dt,fx);
  const gain=clamp((c.pos.y-c.ground)*1.97,0,1);
  c.ax=ease(c.ax,(vel.x-oldX)/dt,6,dt);c.az=ease(c.az,(vel.z-oldZ)/dt,6,dt);
  const fAccel=clamp((-c.ax*sx-c.az*cz)/c.accel),lAccel=clamp((c.ax*cz-c.az*sx)/c.accel);
  c.attack=ease(c.attack,(-fAccel*.141-forward*.059+vel.y*.004)*gain,5.83,dt);
  c.bank=ease(c.bank,(-lAccel*.18-strafe*.075+c.yawRate*.073)*gain,5.3,dt);
  c.rotor.rotation.y-=dt*41.4*c.rpm;
  c.tail.rotation.x-=dt*114.3*c.rpm;
  for(const m of c.blurs){m.visible=c.rpm>.25;m.material.opacity=clamp((c.rpm-.25)*1.3,0,1);}
}

function suspension(c,field,dt){
  const sn=Math.sin(c.yaw),cs=Math.cos(c.yaw);
  const high=fidelity.value>=2&&!c.dead;
  let pitch=0,roll=0,sag=0,i=0;
  for(const w of c.wheels){
    const x=c.pos.x+cs*w.x+sn*w.z,z=c.pos.z-sn*w.x+cs*w.z;
    const y=field.floor(x,z,c.pos.y+.013,w.r*.29);
    let target=clamp(y-c.pos.y,-w.r*.38,w.r*.12);
    if(high){
      // Spatial road noise follows the tire track along the ground. The
      // trailing wheel sees the same bump one wheelbase later, even in reverse.
      const phase=c.mileage-w.z+w.side*.09;
      const road=(Math.sin(phase*3.71)+.43*Math.sin(phase*7.24)+.31*Math.cos(phase*13.11))*.0078;
      const tireLoad=clamp(.55+c.attack*8*w.end-c.bank*4*w.side,0,1);
      const squeeze=.0115*tireLoad;
      target+=road*clamp(Math.abs(c.speed)*.3,0,1)-squeeze*w.r;
      w.steer.scale.y=1.-squeeze;
      const spring=c.kind===1?522:384,damping=c.kind===1?34:29;
      let d=dt;
      while(d>0){
        const step=Math.min(1/90,d);
        w.damper=(w.damper||0)+((w.r+target-w.steer.position.y)*spring-(w.damper||0)*damping)*step;
        w.steer.position.y+=step*w.damper;d-=step;
      }
      const droop=w.steer.position.y-w.r;
      w.steer.rotation.z=w.side*(droop*.23-.014);
      // The inboard tire tracks a smaller radius in a turn.
      w.steer.rotation.y=w.end<0?-Math.atan2(c.wheelbase*Math.tan(c.steeringAngle),
        c.wheelbase-w.x*Math.tan(c.steeringAngle)):0;
      if(c.kind===1)strutTravel.value.setComponent(i,clamp(droop-c.spring+c.attack*w.z-c.bank*w.x,-.196,.116));
    }else{
      w.steer.scale.y=1;
      if(!c.dead)w.steer.rotation.z=0;
      w.steer.position.y=ease(w.steer.position.y,w.r+target,21,dt);
      w.steer.rotation.y=w.end<0?-c.steeringAngle:0;
    }
    i++;
    w.roll.rotation.x=w.angle;
    pitch-=target*w.end;roll+=target*w.side;sag+=target;
  }
  c.groundPitch=ease(c.groundPitch||0,pitch/(4*Math.abs(c.wheels[0].z)),9,dt);
  c.groundRoll=ease(c.groundRoll||0,roll/(4*Math.abs(c.wheels[0].x)),9,dt);
  c.sag=ease(c.sag||0,sag*.195,11,dt);
}

function updateRig(c,field,input,dt,t,fx){
  c.root.rotation.y=c.yaw;
  if(c.rider)c.rider.visible=!!input&&!c.dead;
  if(c.wheels.length)suspension(c,field,dt);
  c.contact.visible=c.pos.y-c.ground<3.2;
  c.contact.position.y=c.ground-c.pos.y+.036;
  c.contact.material.opacity=clamp(1-(c.pos.y-c.ground)*.31,0,1);
  const wobble=c.kind===2?.006*c.rpm:Math.min(.011,Math.abs(c.speed)*.00089)*(fidelity.value>=2?.42:1);
  c.body.rotation.set(c.attack+(c.groundPitch||0)+wobble*Math.sin(t*14.9),
    0,c.bank+(c.groundRoll||0)+wobble*Math.cos(t*18.4)+(c.dead?-.106:0),'YXZ');
  c.body.position.y=c.spring+(c.sag||0)+wobble*Math.sin(t*28.7)+(c.dead?-.085:0);
  if(c.rider&&fidelity.value>=2){
    c.rider.rotation.z=ease(c.rider.rotation.z,-.046*c.steer*clamp(Math.abs(c.speed)*.23,0,1),7,dt);
    c.rider.position.x=c.rider.rotation.z*.84;
    c.rider.rotation.x=ease(c.rider.rotation.x,clamp(c.attack*-.34,-.019,.019),7,dt);
    c.rider.position.z=-c.rider.rotation.x*.78;
  }
  if(input&&!c.dead){
    // Transform the aim vector into the sprung chassis's moving local frame.
    const yaw=input.yaw??c.yaw,pitch=input.pitch||0,cp=Math.cos(pitch);
    c.body.getWorldQuaternion(q);
    dir.set(-Math.sin(yaw)*cp,Math.sin(pitch),-Math.cos(yaw)*cp).applyQuaternion(q.invert());
    c.weapon.base.rotation.y=Math.atan2(-dir.x,-dir.z);
    c.weapon.pivot.rotation.x=clamp(Math.asin(clamp(dir.y)),c.kind===2?-1.32:-.38,c.kind===2?.53:1.04);
    c.recoilClock-=dt;
    if(input.fire&&c.recoilClock<=0){c.gunKick=.062;c.recoilClock=.077;}
  }
  c.gunKick=Math.max(0,c.gunKick-.91*dt);
  c.weapon.mesh.position.z=c.gunKick;
  c.weapon.muzzle.getWorldPosition(c.muzzle);
  c.dustClock-=dt;c.smokeClock-=dt;
  if(input&&!c.dead&&c.dustClock<=0){
    if(c.kind===2&&c.rpm>.55&&c.pos.y-c.ground<2.42){
      const a=t*8.2;
      const p=new T.Vector3(c.pos.x+1.48*Math.sin(a),c.ground+.073,c.pos.z+1.48*Math.cos(a));
      fx(p,new T.Vector3(Math.sin(a),.26,Math.cos(a)),'dirt',3);c.dustClock=.109;
    }else if(c.kind!==2&&c.grounded&&Math.abs(c.speed)>3.7){
      const p=c.wheels[t%1<.5?2:3].steer.getWorldPosition(new T.Vector3());p.y=c.pos.y+.077;
      fx(p,up,'dirt',input.brake?4:2);c.dustClock=clamp(1.19/Math.abs(c.speed),.086,.218);
    }
  }
  if(c.hp<c.maxHp*.39&&c.smokeClock<=0&&c.deadTime<16){
    const p=c.pos.clone();p.y+=c.kind===2?2.254:c.kind===1?.806:1.261;
    if(c.kind!==2){p.x-=Math.sin(c.yaw)*c.half;p.z-=Math.cos(c.yaw)*c.half;}
    fx(p,up,'smoke',c.dead?5:2);c.smokeClock=c.dead?.152:.338;
  }
}

export function createFleet(scene,field){
  let t=0;
  cabinState.value.set(-1,0,0,field.subtitle==='TIDEMARK'?1:0);
  const cars=models.map((_,i)=>initCar(scene,field,i));
  function update(raw,active=null,input={},fx=none){
    const dt=Number.isFinite(raw)?clamp(raw,0,.1667):0,steps=Math.max(1,Math.ceil(dt*120)),h=dt/steps;
    t+=dt;tickStencils(t);
    cabinState.value.x=active?.kind??-1;
    cabinState.value.y=active?.kind===1?-active.steer*.296:0;
    for(const c of cars){
      if(c.hp<=0&&!c.dead)wreck(c);
      const u=c===active&&!c.dead?input:null;
      if(u)applyMode(c,u.driveMode);
      if(c.dead)c.deadTime+=dt;
      c.damageCooldown=Math.max(0,c.damageCooldown-dt);
      const idle=!u&&c.grounded&&Math.abs(c.speed)+Math.abs(c.slip)+c.rpm<.0003;
      // Even parked vehicles can lose their support if a platform collapses.
      if(idle&&c.parked&&c.pos.y===0&&c.hp>c.maxHp*.39)continue;
      c.parked=idle&&c.pos.y===0&&Math.abs(c.spring)+Math.abs(c.bounce)<.0001;
      if(!idle||c.pos.y>.0001){
        for(let step=0;step<steps;step++){
          if(c.kind===2)airPilot(c,cars,field,u,h,fx);
          else groundPilot(c,cars,field,u,h,fx);
          c.bounce+=(-c.spring*156-c.bounce*16)*h;c.spring+=c.bounce*h;
          if(c.hp<=0&&!c.dead){wreck(c);break;}
        }
      }
      updateRig(c,field,u,dt,t,fx);
    }
  }
  let disposed=false;
  function dispose(){
    if(disposed)return;
    disposed=true;
    const geo=new Set(),mats=new Set();
    for(const c of cars){
      c.stopUpgrade();
      scene.remove(c.root);
      c.root.traverse(o=>{if(o.geometry)geo.add(o.geometry);if(o.material)mats.add(o.material);});
      c.contact.material.map.dispose();
      c.root.clear();
    }
    for(const geometry of geo)geometry.dispose();
    mats.delete(finish());
    if(cars.some(c=>c.dead))mats.delete(finish(true));
    for(const mat of mats)mat.dispose();
    disposeProps();disposeFinish();
  }
  return {cars,update,dispose,closest,ray};
}
