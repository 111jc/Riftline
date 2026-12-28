// Pure simulation with the game collision world. No browser, keys or GPU.
import assert from 'node:assert/strict';
import {Scene,Vector3,PerspectiveCamera} from 'three';
import {buildPhysics} from '../src/field-physics.js';
import {OperatorSkills,operatorSkills} from '../src/operator-skills.js';
import {actors} from '../src/op-actors.js';
const vec=(x=0,y=0,z=0)=>new Vector3(x,y,z),near=(x,y)=>assert.ok(Math.abs(x-y)<.00002,x+' vs '+y);
let scenes=0,casts=0,frames=0,restored=0;
function npc(id,x,z,extra={}){
 return {id,hp:150,maxHp:150,team:0,pos:vec(x,0,z),fire:0,spot:0,...extra};
}
function create(actor,mode=0){
 const field=buildPhysics(40,()=> 'dirt');field.bound=40;
 const g={field,mode,profile:{actor,sound:true},time:0,hp:25,maxHp:100,armor:0,pos:vec(),eye:1.62,grounded:true,
  yaw:0,pitch:0,ads:0,slideCd:1,scene:new Scene(),handScene:new Scene(),camera:new PerspectiveCamera(),messages:[],events:[],
  state:{speed:.9},audio:{play(name){g.events.push(name)}},smoke:{fields:[],deploy(p,age){this.fields.push([p.clone(),age]);if(!age)g.audio.play('mist')},blocks(){return false}},
  msg(text){this.messages.push(text)},director:{units:[],allies:[],damage(e,n){e.hp-=n;g.damage=(g.damage||0)+n}},
  fx:{tracer(a,b){assert.ok(a!==b&&a.distanceTo(b)<=22.1)}}};
 g.skill=new OperatorSkills(g);scenes++;return g;
}
function start(g){
 assert.equal(g.skill.ready,true);near(g.skill.charge,1);assert.ok(g.skill.start());casts++;
 assert.ok(g.skill.ttl>0&&g.skill.cd>0&&g.skill.detail.length>0&&g.events.length);
 assert.equal(g.skill.ready,false);
 const data=g.skill.save();assert.equal(g.skill.start(),false);
 assert.deepEqual(g.skill.save(),data,'repeated tap must not reactivate');
}
function step(g,duration,hz){
 const n=Math.round(duration*hz);
 for(let j=0;j<n;j++){
  g.time+=1/hz;g.skill.update(1/hz);frames++;
  assert.ok(g.skill.charge>=0&&g.skill.charge<=1);
  if(j===0||j===n-1||j%149===1)for(const scene of [g.scene,g.handScene]){
   scene.updateMatrixWorld(true);
   scene.traverseVisible(o=>{
    if(o.isScene)return;
    assert.ok(o.matrixWorld.elements.every(Number.isFinite));
    assert.ok(o.geometry.attributes.position.array.every(Number.isFinite),o.name);
    if(o.isLineSegments)assert.ok(o.geometry.drawRange.count<=o.geometry.attributes.position.count);
   });
  }
 }
}
function resume(g){
 const data=JSON.parse(JSON.stringify(g.skill.save())),before=g.smoke.fields.length;
 g.skill.dispose();assert.equal(g.scene.children.length+g.handScene.children.length,0);
 g.skill=new OperatorSkills(g);g.skill.load(data);restored++;
 near(g.skill.ttl,data.ttl);near(g.skill.cd,data.cd);
 assert.equal(g.smoke.fields.length,before);
}
function finish(g){
 const old=g.skill.cd;g.skill.reset(false);
 near(g.skill.cd,old);near(g.skill.ttl,0);
 g.skill.update(old+.1);assert.ok(g.skill.ready);
 g.skill.dispose();assert.equal(g.scene.children.length+g.handScene.children.length,0);
}
assert.equal(operatorSkills.length,actors.length);
for(const hz of [20,30,60,120,240]){
 {
  const g=create(0);start(g);near(g.skill.move,1.28);near(g.slideCd,0);
  g.ads=1;near(g.skill.move,1.14);g.ads=0;
  g.prone=1;near(g.skill.move,1);g.prone=0;
  step(g,2,hz);resume(g);step(g,4.1,hz);near(g.skill.move,1);
  assert.ok(!g.skill.ready);finish(g);
 }
 {
  const g=create(1);
  const allies=g.director.allies=[npc(0,1,-2,{team:1,hp:52,armor:12,fleshMax:78}),npc(1,4,-1,{team:1,hp:50}),
    npc(2,1,-10,{team:1,hp:23}),npc(3,1,-1,{team:1,hp:0})];
  g.field.add(2,1,-1,.3,2,4);
  start(g);step(g,3,hz);resume(g);step(g,5.1,hz);
  near(g.hp,81);near(g.armor,0);near(allies[0].hp,90);
  near(allies[1].hp,50);near(allies[2].hp,23);near(allies[3].hp,0);finish(g);
 }
 {
  const g=create(2);start(g);
  near(g.skill.absorb(25,vec(0,0,2)),25);near(g.skill.absorb(25,g.pos),25);
  near(g.skill.absorb(100,vec(0,0,-2)),30);near(g.skill.pool,5);
  step(g,.1,hz);resume(g);near(g.skill.pool,5);
  g.yaw=Math.PI/2;
  near(g.skill.absorb(26,vec(2,0,0)),26);
  near(g.skill.absorb(26,vec(-2,0,0)),21);near(g.skill.pool,0);near(g.skill.ttl,0);
  near(g.skill.absorb(26,vec(-2,0,0)),26);finish(g);
 }
 {
  const g=create(3);
  assert.equal(g.skill.start(),false);assert.ok(g.skill.ready);
  const u=g.director.units=[npc(1,0,-4,{attack:.45,zombie:true,variant:1}),npc(2,2,-5),npc(3,3,-6),npc(4,4,-8),
    npc(5,4,-10),npc(6,3,-12),npc(7,-2,-4),npc(8,1,-4,{safety:1}),npc(9,0,-4,{team:1})];
  g.field.add(-1,1,-4,.21,2.3,8);
  start(g);assert.equal(g.skill.targets.length,5);near(u[0].attack,0);
  assert.ok(u.slice(0,5).every(e=>e.fire>2.6&&e.brace>=2.6));
  assert.ok(u.slice(5).every(e=>e.fire===0));
  step(g,1,hz);u.forEach(e=>e.brace=e.fire=0);resume(g);
  near(u[0].brace,1.6);step(g,2,hz);finish(g);
 }
 {
  const g=create(4);g.field.add(0,1,-7,10,2,.2);
  g.field.add(2,1,-6,.18,2,2);
  start(g);assert.equal(g.smoke.fields.length,2,'skip the side obstructed by a wall');
  for(const [at] of g.smoke.fields)assert.ok(at.z> -7&&at.x<2&&at.y>=0);
  step(g,2,hz);resume(g);step(g,11.1,hz);
  assert.equal(g.smoke.fields.length,2);finish(g);
 }
 {
  const g=create(5),victim=npc(1,0,-11,{hp:400}),friend=npc(3,0,-6,{team:1});
  g.director.units=[victim,npc(2,1,-30),npc(3,2,-9,{safety:5})];start(g);
  const wall=g.field.add(0,1,-5,12,3,.3);
  step(g,1,hz);near(victim.hp,400);wall.dead=true;
  g.smoke.blocks=()=>true;step(g,.5,hz);near(victim.hp,400);g.smoke.blocks=()=>false;
  friend.pos.lerpVectors(g.skill.origin,victim.pos,.5).setY(0);
  g.director.allies.push(friend);step(g,.5,hz);near(victim.hp,400);
  friend.pos.x+=4;step(g,2,hz);assert.ok(victim.hp<400);resume(g);step(g,6.1,hz);
  assert.ok(g.damage>=132&&g.damage<=176);near(g.damage,(16-g.skill.shots)*11);
  near(friend.hp,150);finish(g);
 }
}
for(const spec of operatorSkills){
 const g=create(spec.id,3);assert.equal(g.skill.cooldown,spec.duration+3);
 for(const key of ['car','drone','heal','respawn','mapOpen']){
  g[key]=1;assert.equal(g.skill.start(),false);g[key]=0;assert.ok(g.skill.ready);
 }
 g.skill.load({v:1,point:[Infinity,0,1],id:spec.id,aim:[0,0,-1],ttl:Infinity,cd:-4});
 assert.ok(g.skill.ready);finish(g);
}
console.log({scenes,casts,frames,restored});

