// Exercise the actual game director without constructing a renderer or
// sending simulated input to the user's device.
import assert from 'node:assert/strict';
import {DirectionalLight,Scene,Vector3} from 'three';
import {createField} from '../src/field.js';
import {Footprint,PatrolGrid} from '../src/navigation.js';
import {Mission} from '../src/game.js';
import {normalize} from '../src/data.js';

{
 const field=createField(new Scene(),0,()=>{},0);
 const foot=new Footprint(field),grid=new PatrolGrid(field,foot);
 const dest=new Vector3(-17,0,39),from=foot.index(-17,44),gate=foot.index(-17,42);
 grid.update(dest,.016);const old=grid.cost[from],topology=foot.rev,initial=field.revision;
 const dir=new Vector3(0,0,-1),eye=new Vector3(-18.5,1.51,45);
 for(let k=0;k<8;k++){
  const hit=field.ray(eye,dir,6);if(!hit)break;
  field.damage(hit,30,dir);grid.update(dest,.016);
 }
 assert.ok(field.revision>initial);assert.equal(foot.rev,topology);
 assert.equal(grid.builds,1);assert.equal(grid.repairs,0);
 const wall=field.boxes.filter(b=>b.y0<1.79&&b.x0<=-17&&b.x1>=-17&&b.z0<=42&&b.z1>=42);
 assert.equal(foot.wall[gate],1);
 field.blast(new Vector3(-17.08,1.54,42.174),5.36,206);
 grid.update(dest,.016);
 assert.equal(foot.wall[gate],0);assert.ok(grid.cost[from]<old);
 assert.ok(wall.some(b=>!b.dead&&b.cuts?.some(c=>c.open)),'an open cut, not only deleted panels');
 assert.equal(grid.builds,1);assert.equal(grid.repairs,1);
 const p=new Vector3(-17,0,44),v=new Vector3();
 for(let k=0;k<65;k++){
   assert.ok(grid.steer(p,v));field.move(p,.081*v.x,.081*v.z,.305,1.79,.44);
   p.y=Math.max(field.floor(p.x,p.z,p.y+.04,.3),p.y-.15);
 }
 assert.ok(p.distanceTo(dest)<.2,'walking agent crossed the actual breach');
 const records=field.saveDamage();
 const copy=createField(new Scene(),0,()=>{},0),again=new PatrolGrid(copy);
 again.update(dest,.02);
 copy.loadDamage(records);again.update(dest,.02);
 assert.equal(again.cost[from],grid.cost[from]);assert.equal(again.base.wall[gate],0);
 console.log('Breach recovery: path reduced from',old/2,'to',grid.cost[from]/2,'m');
 copy.dispose();field.dispose();
}
const screen={lights(g){g.sun=new DirectionalLight()},configure(){},clear(){}};
const audio={play(){},motor(){},atmosphere(){}};
for(const mode of [0,4,5,8]){
 const g=new Mission(screen,normalize({mode,map:0,quality:0,teamSize:8}),audio),d=g.director;
 try{
  const routes=[d.grid,...d.nav],jobs=()=>routes.reduce((n,r)=>n+r.builds+r.repairs,0);
  let peak=0;
  for(let tick=0;tick<160;tick++){
   if(tick===28&&mode===8)d.zoneIn=.001;
   if(tick===50&&mode===4)g.time=19.5;
   if(tick===81||tick===105)g.field.blast(new Vector3(-17.08+(tick===81?0:32),1.54,42.174),5.36,253);
   g.time+=1/30;
   const count=jobs();d.update(1/30);peak=Math.max(peak,jobs()-count);
   for(const e of d.actors)assert.ok(e.pos.toArray().every(Number.isFinite));
  }
  assert.ok(peak<=1&&jobs()>0,'multiple path jobs in one update');
  if(mode===8){
   assert.ok(d.nav[0].builds&&d.nav[1].builds);
   for(const k of [2,3,4])assert.equal(d.nav[k].builds,0);
  }
  if(mode===4||mode===8)assert.equal(d.grid.builds,0);
  if(mode===4)assert.ok(d.nav.every(r=>r.builds>0));
  console.log('Director mode',mode,'max jobs per frame',peak,'jobs per route',routes.map(r=>r.builds+r.repairs));
 }finally{g.dispose()}
}

