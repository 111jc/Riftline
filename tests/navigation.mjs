// Node-only parity checks against the same swept cylinder as moveUnit.
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {createServerField} from '../src/server-field.js';
import {buildPhysics} from '../src/field-physics.js';
import {hullSpan} from '../src/field-hulls.js';
import {prepareCut} from '../src/field-cuts.js';
import {Footprint,PatrolGrid,PatrolScheduler} from '../src/navigation.js';

const point=(x,z)=>new Vector3(x,0,z);
const field=bound=>Object.assign(buildPhysics(bound,()=> 'dirt'),{bound,revision:0});
function walk(f,grid,start,goal,step=.11){
 const p=point(...start),d=new Vector3(),last=p.clone();
 p.y=f.floor(p.x,p.z,.4,.3);
 let idle=0;
 for(let i=0;i<Math.ceil(254/step);i++){
  if(Math.hypot(p.x-goal.x,p.z-goal.z)<.67)return true;
  if(!grid.steer(p,d))return false;
  f.move(p,d.x*step,d.z*step,.305,1.79,.44);
  p.y=Math.max(f.floor(p.x,p.z,p.y+.04,.3),p.y-step*7/3.8);
  if(i%27===0){
   if(p.distanceTo(last)<.19)idle++;else idle=0;
   last.copy(p);if(idle>3)return false;
  }
 }
 return false;
}
function checkFresh(grid,f,dest){
 const exact=new PatrolGrid(f);exact.update(dest,.1);
 assert.ok(exact.cost.every((v,k)=>grid.cost[k]===v),'incremental cost must equal complete reference');
}
{
 const f=field(8),goal=point(0,-4),box=f.add(0,1.42,0,16,2.84,.31,'concrete',180);
 const base=new Footprint(f),grid=new PatrolGrid(f,base);grid.update(goal,.4);
 const revision=base.rev;
 const cut=(radius,open=true)=>{
  box.cuts=[prepareCut({axis:2,sign:1,cu:.5,cv:.9,radius,du:0,dv:0,seed:4021,depth:.04,open,blast:true},box)];
  f.revision++;grid.update(goal,.4);
 };
 cut(.168,false);cut(.168);cut(.62);cut(1.01);
 assert.equal(base.rev,revision);assert.equal(grid.builds,1);assert.equal(grid.repairs,0);
 assert.equal(grid.cost[base.index(0,3)],65535);
 cut(1.03);
 assert.equal(base.wall[base.index(0,0)],1);
 assert.equal(base.wall[base.index(.5,0)],0,'half-cell breach');
 assert.equal(base.wall[base.index(1,0)],1);
 for(const x of [-6,-3,-.25,0,.25,.5,1,4,6])assert.ok(walk(f,grid,[x,4],goal,.063));
 checkFresh(grid,f,goal);
 cut(1.2);assert.equal(grid.repairs,1);checkFresh(grid,f,goal);
 cut(.155);assert.equal(grid.cost[base.index(0,3)],65535);checkFresh(grid,f,goal);
}
{
 const f=field(8);
 const a=f.add(0,1,.5,16,2,.035),b=f.add(0,1,.5,16,2,.035);
 const g=new PatrolGrid(f),dest=point(0,-3);
 g.update(dest,.1);assert.equal(g.cost[g.base.index(0,3)],65535,'thin wall between whole metres');
 const rev=g.base.rev;a.dead=true;f.revision++;assert.equal(g.update(dest,.5),false);
 assert.equal(g.base.rev,rev,'overlapping support still blocks');
 b.dead=true;f.revision++;assert.ok(g.update(dest,.01));
 assert.ok(walk(f,g,[0,3],dest));checkFresh(g,f,dest);
}
{
 const f=field(12);
 // The original owner is small. The actual rock bulges beyond it on its
 // axes but leaves open space in the corners of its enclosing rectangle.
 const shape=f.add(0,1,0,2,2,2);
 f.hull([0,2].map(y=>[[0,y,3],[3,y,0],[0,y,-3],[-3,y,0]]),'concrete',0,shape);
 const g=new PatrolGrid(f),dest=point(6,0);g.update(dest,.4);
 assert.equal(g.base.wall[g.base.index(2.5,0)],1);
 assert.equal(g.base.wall[g.base.index(2.5,2.5)],0);
 assert.ok(walk(f,g,[-6,0],dest));
}
{
 const f=field(34),solids=[];
 for(let z=-22;z<23;z+=3)for(let x=-19;x<21;x+=3)solids.push(f.add(x,.81,z,1.05,1.62,.91));
 const base=new Footprint(f),dest=point(-27,-28),g=new PatrolGrid(f,base);
 g.update(dest,1);
 for(let step=1;step<=36;step++){
  for(let n=0;n<step%5+1;n++)solids[(step*67+n*17)%solids.length].dead=true;
  f.revision++;g.update(dest,.016);checkFresh(g,f,dest);
 }
 assert.ok(g.repairs>20);
}
{
 const f=field(16),objects=Array.from({length:6},(_,i)=>f.add(2*i-5,1,1,1,2,.64));
 const foot=new Footprint(f),grids=Array.from({length:6},()=>new PatrolGrid(f,foot));
 const schedule=new PatrolScheduler(grids),d=new Vector3();
 for(let i=0;i<6;i++)schedule.targets[i]=point(i-3,-7);
 function run(){
  const before=grids.reduce((a,g)=>a+g.repairs+g.builds,0);
  schedule.update(1/60);
  const work=grids.reduce((a,g)=>a+g.repairs+g.builds,0)-before;
  assert.ok(work<=1);
  for(const g of grids)g.steer(point(0,5),d);
  return work;
 }
 for(let i=0;i<6;i++)assert.equal(run(),1);
 for(let i=0;i<40;i++){f.revision++;assert.equal(run(),0)}
 for(const box of objects)box.dead=true;
 f.revision++;for(let i=0;i<6;i++)assert.equal(run(),1);
 for(let i=0;i<6;i++)checkFresh(grids[i],f,schedule.targets[i]);
 schedule.targets.fill(null);f.revision++;objects[0].dead=false;
 assert.equal(run(),0);
}
let courses=0,reachable=0,hulls=0;
for(let id=0;id<8;id++){
 const f=createServerField(id);f.revision=0;
 const base=new Footprint(f),grid=new PatrolGrid(f,base);
 const starts=f.teams.flat().concat(f.enemies);
 for(const [x,z] of f.sites){
  const goal=point(x,z);grid.update(goal,.5);
  for(const start of starts){
   assert.notEqual(grid.cost[base.index(...start)],65535,'isolated spawn on map '+id);
   for(const delta of [.032,.109,.19]){
    assert.ok(walk(f,grid,start,goal,delta),'stuck on map '+id+' from '+start+' to '+[x,z]+' at '+delta);
    courses++;
   }
   reachable++;
  }
 }
 // A full body intersecting the actual trunk/rock cannot be marked open.
 for(const b of f.boxes){
  const h=b.hull;if(!h||b.dead||h.y1<=.441||h.y0>=1.789)continue;
  hulls++;
  for(let x=Math.ceil(h.x0*2)/2;x<h.x1;x+=.5)for(let z=Math.ceil(h.z0*2)/2;z<h.z1;z+=.5){
   if(Math.abs(x)>f.bound||Math.abs(z)>f.bound)continue;
   const s=hullSpan(h,x,z,.305);
   if(s&&s.lo<1.78&&s.hi>.446)assert.equal(base.wall[base.index(x,z)],1);
  }
 }
 f.dispose();
}
console.log('Navigation geometry, real movement and incremental distances passed',{reachable,courses,hulls});

