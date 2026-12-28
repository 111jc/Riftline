import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {Mobility,findClimb} from '../src/mobility.js';
import {buildPhysics} from '../src/field-physics.js';
const input=(pressed=[],taps=[])=>({
  key:k=>pressed.includes(k),tap:k=>taps.includes(k),
  axis:(a,b)=>Number(pressed.includes(a))-Number(pressed.includes(b))
});
const empty=input(),jump=input(['KeyW'],['Space']),toggle=input([],['KeyZ']);
const forward=input(['KeyW']),run=input(['KeyW','ShiftLeft']);
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);
function testGame(){
  const field=buildPhysics(28,()=> 'sand');
  field.bound=28;
  const g={field,eye:1.62,pos:new Vector3(),eyePos:new Vector3(0,1.62,0),velocity:new Vector3(),
    prevY:0,grounded:true,time:0,yaw:0,pitch:0,heal:0,slide:0,ads:0,crouch:0,sprinting:false,
    gun:{move:1},props:[],fleet:{cars:[]},state:{},msg(t){this.message=t}};
  g.mob=new Mobility(g);
  return g;
}
function tick(g,dt,keys=empty){
  g.time+=dt;
  const ours=g.mob.step(keys,dt);
  for(const p of [g.pos,g.velocity,g.eyePos])assert.ok(p.toArray().every(Number.isFinite));
  assert.ok(g.prone>=0&&g.prone<=1&&g.climb>=0&&g.climb<=1);
  return ours;
}
const barrier=(g,h,d,z=.55)=>g.field.add(0,h/2,-z-d/2,4,h,d);
let count=0;
for(const hz of [20,30,60,120,165,240]){
  const dt=1/hz;
  for(const [h,d,kind] of [
    [.16,.2,null],[.61,.21,'vault'],[1.25,.34,'vault'],[1.53,.81,'vault'],
    [.93,2.2,'mantle'],[1.49,2.4,'mantle'],[2.06,2,'mantle'],[2.25,.41,null],
  ]){
    const g=testGame();barrier(g,h,d);
    const plan=findClimb(g);
    assert.equal(plan?.kind??null,kind,'height '+h);
    if(!kind){assert.equal(tick(g,dt,jump),false);continue;}
    assert.equal(tick(g,dt),false);assert.ok(g.mob.canClimb);
    assert.equal(tick(g,dt,jump),true);
    let last=0,prior=g.eyePos.clone(),iterations=0;
    do{
      assert.ok(g.mob.climbing);assert.ok(g.climb>=last);last=g.climb;
      assert.ok(g.eyePos.y-g.pos.y>.53,'camera cleared ground');
      if(-g.pos.z>.55-.304&&-g.pos.z<.55+d+.304)assert.ok(g.pos.y>h-.016);
      tick(g,dt);
      assert.ok(g.eyePos.distanceTo(prior)<dt*15+.04,'no discontinuous camera crossing');
      prior.copy(g.eyePos);assert.ok(++iterations<hz*1.48);
    }while(g.mob.climbing);
    assert.ok(g.grounded);assert.equal(g.climb,0);
    near(g.pos.y,kind==='vault'?0:h);
    near(g.pos.z,plan.stop.z);near(g.prevY,g.pos.y);near(g.eyePos.y,g.pos.y+g.eye);
    count++;
  }
  const g=testGame();
  assert.equal(tick(g,dt,empty),false);
  assert.equal(tick(g,dt,jump),false,'normal jump stays available');
  assert.ok(tick(g,dt,toggle));assert.ok(g.prone>0);
  for(let i=0;i<hz;i++)tick(g,dt);
  near(g.prone,1);near(g.eyePos.y,.426,.003);
  const d=g.pos.z;
  for(let i=0;i<hz;i++)tick(g,dt,forward);
  assert.ok(d-g.pos.z>1.42&&d-g.pos.z<=1.6);
  assert.equal(g.sprinting,false);
  tick(g,dt,run);
  for(let i=0;i<hz;i++)tick(g,dt);
  near(g.prone,0);near(g.eyePos.y,1.62,.006);assert.equal(g.mob.down,false);
}
{
  const g=testGame(),dt=1/60;
  g.field.add(0,.845,-2.1,4,.31,2.2);
  tick(g,dt,toggle);
  for(let j=0;j<100;j++)tick(g,dt,forward);
  assert.ok(g.pos.z<-1.15&&g.pos.z> -2.95);
  tick(g,dt,toggle);assert.ok(g.mob.down);assert.match(g.message,/空间/);
  tick(g,dt,jump);assert.ok(g.mob.down);
  for(let j=0;j<118;j++)tick(g,dt,forward);
  assert.ok(g.pos.z< -3.6);tick(g,dt,toggle);
  for(let j=0;j<35;j++)tick(g,dt);
  near(g.prone,0);
}
{
  const g=testGame();
  g.field.add(0,1.575,0,3,.25,2);
  g.crouch=1;g.eye=1.01;
  tick(g,.04,toggle);for(let j=0;j<24;j++)tick(g,.02);
  tick(g,.02,jump);for(let j=0;j<23;j++)tick(g,.02);
  near(g.prone,0);near(g.eye,1.01);near(g.crouch,1);
}
{
  const g=testGame();
  barrier(g,1.24,.13);g.field.add(0,1.985,-.85,4,.19,1.2);
  assert.equal(findClimb(g),null,'headroom');
}
{
  const g=testGame();
  barrier(g,.92,.16);
  g.field.add(0,1.8,-1.31,4,3.6,.36);
  assert.equal(findClimb(g),null,'no through-wall landing');
}
{
  const g=testGame();barrier(g,1.27,.28);
  g.props.push({pos:new Vector3(0,0,-1.32),width:.86,height:1.13,alive:true});
  assert.equal(findClimb(g),null,'obstructed by props');
  g.props.length=0;g.fleet.cars.push({pos:new Vector3(0,0,-1.62),radius:.76,height:1.26});
  assert.equal(findClimb(g),null,'obstructed by vehicles');
}
{
  const g=testGame(),obstacle=barrier(g,1.43,.7);
  tick(g,.016,jump);assert.ok(g.mob.climbing);obstacle.dead=true;
  tick(g,.016);assert.equal(g.mob.climbing,false);assert.equal(g.grounded,false);
  assert.equal(g.climb,0);assert.equal(g.velocity.length(),0);
}
{
  const g=testGame();
  barrier(g,1.25,.54);
  g.yaw=.23;
  assert.ok(findClimb(g));g.yaw=2.71;assert.equal(findClimb(g),null);
  g.yaw=0;g.grounded=false;assert.equal(findClimb(g),null);
  g.grounded=true;g.drone={};assert.equal(tick(g,.01,toggle),false);
  g.drone=null;g.car={};assert.equal(tick(g,.01,toggle),false);
}
console.log(count+' complete paths at 20–240 Hz. Crouch exits, crawl tunnel, overhead clearance, props, vehicles and destroyed supports passed.');
