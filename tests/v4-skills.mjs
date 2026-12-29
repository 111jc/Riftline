// V4 ability contracts, visual lifecycle, event idempotence, combinations.
// Runs under Node with in-memory state only. No renderer or player save.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {Scene,Vector3,PerspectiveCamera,DirectionalLight} from 'three';
import {OperatorSkills,operatorSkills} from '../src/operator-skills.js';
import {buildPhysics} from '../src/field-physics.js';
import {V4_IDS} from '../src/v4/catalog.js';
import {Mission} from '../src/game.js';
import {normalize,tunedGun,weapons} from '../src/data.js';
import {attachmentOptions} from '../src/attachments.js';
import {operatorMissions} from '../src/v4/missions.js';
import {readCheckpoint,recoverCheckpoint,saveCheckpoint} from '../src/checkpoint.js';

const storage=new Map();
Object.defineProperty(globalThis,'localStorage',{value:{
  getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)
},configurable:true});
const report={roles:0,frames:0,reloads:0,restores:0,remoteDenied:0,deathChecks:0,directionCases:0,combinations:0};
const vec=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const near=(actual,expected,m='')=>assert.ok(Math.abs(actual-expected)<1e-5,m+' '+actual+' != '+expected);
const enemy=(id,x,z,options={})=>({id,pos:vec(x,0,z),hp:100,maxHp:100,armor:10,team:0,spot:0,speed:.7,
  los:true,fire:0,brace:0,model:{root:{visible:true}},...options});
function probe(actor,options={}){
  const field=buildPhysics(96,()=> 'concrete');
  const events={},sounds=[];
  const g={field,profile:{actor},mode:0,camera:new PerspectiveCamera(72),scene:new Scene(),handScene:new Scene(),
    msg(s){this.message=s},audio:{play(token){sounds.push(token)}},pos:vec(),eye:1.62,hp:39,maxHp:100,armor:13,
    yaw:0,pitch:0,time:0,grounded:true,ads:1,state:{speed:0},slide:0,crouch:0,prone:0,breath:.61,protection:0,
    smoke:{fields:[],blocked:false,blocks(){return this.blocked},deploy(p){this.fields.push(p.clone())}},
    director:{units:[enemy(0,0,-6),enemy(1,0,-18),enemy(2,0,6)],allies:[],damage(e,amount){e.hp=Math.max(0,e.hp-amount)}},
    duty:{credit(label,amount=1){events[label]=(events[label]||0)+amount}},events,sounds,...options};
  g.skill=new OperatorSkills(g);
  return g;
}
function step(g,time,hz=60){
  for(let j=0;j<Math.round(time*hz);j++){
    g.time+=1/hz;g.skill.update(1/hz);report.frames++;
    if(j%20===0)for(const scene of [g.scene,g.handScene]){
      scene.updateMatrixWorld();
      scene.traverseVisible(o=>{
        assert.ok(o.matrixWorld.elements.every(Number.isFinite));
        if(o.isLineSegments){
          assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
          assert.ok(o.geometry.attributes.opacity.array.every(Number.isFinite));
          assert.ok(o.geometry.drawRange.count<=o.geometry.attributes.position.count);
        }
      });
    }
  }
}
function resume(g){
  const data=JSON.parse(JSON.stringify(g.skill.save()));
  const events={...g.events},oldHp=g.hp;
  g.skill.dispose();
  assert.equal(g.scene.children.length+g.handScene.children.length,0);
  g.skill=new OperatorSkills(g);g.skill.load(data);report.restores++;
  near(g.skill.ttl,data.ttl);near(g.skill.cd,data.cd);
  near(g.hp,oldHp);assert.deepEqual(events,g.events,'loading must not earn credit');
}
assert.equal(operatorSkills.length,15);
assert.equal(new Set(operatorSkills.map(s=>s.name)).size,15);
assert.equal(operatorMissions.length,15);
for(const [id,s] of operatorSkills.entries()){
  assert.equal(s.id,id);assert.equal(operatorMissions[id].key,V4_IDS[id]);
  assert.ok(s.cooldown>s.duration+3);assert.ok(s.duration/s.cooldown<=.4);
  report.roles++;
  for(const hz of [20,30,60,120,240]){
    const g=probe(id),skill=g.skill;
    for(const blocked of ['car','drone','respawn','end','mapOpen','heal','toss']){
      g[blocked]=1;assert.equal(skill.start(),false);g[blocked]=0;
    }
    g.mobility={climbing:true};assert.equal(skill.start(),false);g.mobility.climbing=false;
    g.protection=1;assert.equal(skill.start(),true,s.name);
    near(g.protection,0);assert.equal(skill.ready,false);
    step(g,.5,hz);assert.ok(skill.detail.length>0);
    const pending=skill.save();
    for(let n=0;n<12;n++)assert.equal(skill.start(),false);
    assert.deepEqual(skill.save(),pending,'spam must not refresh');
    resume(g);step(g,.2,hz);
    const cd=g.skill.cd;g.respawn=1;g.skill.update(.01,true);
    near(g.skill.cd,cd-.01);near(g.skill.ttl,0);
    assert.equal(g.skill.ready,false);assert.equal(g.skill.contacts.length,0);
    g.respawn=0;g.skill.reset(false);assert.equal(g.skill.ready,false);
    g.skill.update(cd);assert.equal(g.skill.ready,true);
    report.deathChecks++;
    g.remote=true;g.skill.load(pending);
    assert.equal(g.skill.ready,false);assert.equal(g.skill.start(),false);
    const prior=g.hp;g.skill.update(.1,true);near(g.hp,prior);near(g.skill.ttl,0);
    near(g.skill.absorb(40,vec(0,0,-2)),40);
    for(const v of [g.skill.move,g.skill.scopeSway,g.skill.breathCost,g.skill.timerRate('reload')])near(v,1);
    report.remoteDenied++;
    g.skill.dispose();assert.equal(g.scene.children.length+g.handScene.children.length,0);
  }
}
// A body, a wall and a smoke field are different occluders. Only living,
// visible enemies in range count. Reacquisition after a save is not a new mark.
for(const [id,event,max] of [[7,'identify',3],[9,'range',2],[11,'track',3]]){
  const g=probe(id);
  g.director.units=[enemy(0,0,-15),enemy(1,.3,-16),enemy(2,.5,-17),enemy(3,.7,-18),
    enemy(4,0,-13,{safety:1}),enemy(5,0,-14,{hp:0}),enemy(6,0,-12,{team:1}),
    enemy(7,0,-13,{model:{root:{visible:false}}}),enemy(8,0,-90)];
  g.smoke.blocked=true;assert.ok(g.skill.start());step(g,.15);assert.equal(g.skill.contacts.length,0);
  const wall=g.field.add(0,1,-9,8,3,.4);g.smoke.blocked=false;
  step(g,.95);assert.equal(g.skill.contacts.length,0);
  wall.dead=true;step(g,.95);assert.equal(g.skill.contacts.length,max);near(g.events[event],max);
  assert.ok(g.skill.contacts.every(c=>c.actor.id<4));
  assert.ok(g.director.units.every(e=>e.spot===0));
  if(id===11){
    const c=g.skill.contacts[0],before=c.pos.clone();
    c.actor.pos.x+=4;step(g,.05);assert.ok(c.pos.equals(before),'footprint is a sample, not continuous tracking');
  }
  g.smoke.blocked=true;step(g,.02);assert.equal(g.skill.contacts.length,0);
  g.smoke.blocked=false;resume(g);step(g,1);near(g.events[event],max);
  g.car={};step(g,.04);assert.equal(g.skill.contacts.length,0);
  g.skill.dispose();
}
// Effects should be reused across activations, then release their unique
// GPU resources once on teardown. Shared high-detail fleet resources are
// checked by tests/fleet-aircraft.mjs.
report.effects={casts:0,disposed:0};
for(const {id} of operatorSkills){
  const g=probe(id,{mode:3}),s=g.skill;
  let fx=null;
  for(let n=0;n<12;n++){
    g.hp=20;g.smoke.fields.length=0;
    for(const e of g.director.units){e.hp=200;e.fire=e.brace=0}
    assert.ok(s.start());s.update(.15);report.effects.casts++;
    if(fx)assert.equal(fx,s.visual);else fx=s.visual;
    s.update(s.cooldown+.01);
    assert.ok(!s.visual.lines.mesh.visible);
    assert.ok(g.scene.children.length+g.handScene.children.length<=2);
  }
  const owned=[fx.lines.geometry,fx.lines.mesh.material];
  if(fx.basic)owned.push(fx.basic.geometry,fx.basic.material);
  const releases=new Map(owned.map(item=>[item,0]));
  for(const obj of owned)obj.addEventListener('dispose',()=>releases.set(obj,releases.get(obj)+1));
  s.dispose();s.dispose();
  assert.equal(g.scene.children.length+g.handScene.children.length,0);
  assert.ok([...releases.values()].every(n=>n===1),'unreleased effect resources '+id);
  report.effects.disposed+=releases.size;
}
for(const id of [1,12]){
  const g=probe(id,{stats:{loot:0}});
  g.stats.loot++;assert.equal(g.skill.resupply(),false,'full pack');
  assert.ok(g.skill.start());near(g.skill.uses,g.skill.maxUses-1);
  assert.equal(g.skill.resupply(),false,'no banked spare pack');
  g.stats.loot++;assert.equal(g.skill.resupply(),true);near(g.skill.uses,g.skill.maxUses);
  g.stats.loot++;assert.equal(g.skill.resupply(),false,'overfill prevented');
  g.skill.dispose();
}
{
  const g=probe(7);g.director.units=[enemy(0,0,3),enemy(1,25,-2),enemy(2,0,-33)];
  assert.ok(g.skill.start());step(g,.5);assert.equal(g.events.identify,undefined);
  g.yaw=Math.PI;step(g,.25);near(g.events.identify,1);g.skill.dispose();
}
{
  const g=probe(9);
  g.ads=0;g.skill.start();step(g,.25);near(g.skill.scopeSway,1);
  g.ads=1;g.state.speed=.25;step(g,.25);near(g.skill.scopeSway,1);
  g.state.speed=0;step(g,.25);near(g.skill.scopeSway,.35);near(g.events.range,1);
  g.skill.dispose();
}
{
  const g=probe(9,{pitch:-.032});
  g.director.units=[enemy(0,0,-15),enemy(1,1,-14),enemy(2,-1,-12)];
  g.skill.start();step(g,.2);
  assert.equal(g.skill.contacts[0].actor.id,0,'nearest off-axis target should not steal the reticle');
  assert.equal(g.skill.detail,'15 米');near(g.events.range,2);
  g.skill.dispose();
}
{
  const g=probe(11);g.director.units=[enemy(0,0,-7,{speed:0})];
  g.skill.start();step(g,.3);assert.equal(g.events.track,undefined);
  g.director.units[0].shoot=1;step(g,1);near(g.events.track,1);g.skill.dispose();
}
{
  const g=probe(14);
  g.skill.start();step(g,.2);assert.equal(g.skill.contacts.length,1);
  assert.equal(g.skill.contacts[0].actor.id,2);g.smoke.blocked=true;step(g,.04);
  assert.equal(g.skill.contacts.length,0);g.skill.dispose();
}
for(const id of [2,8,14]){
  for(const yaw of [0,.79,Math.PI,-Math.PI/2]){
    const g=probe(id,{yaw}),s=g.skill.spec;
    for(const deg of [-179,-130,-108,-88,-64,0,63,88,111,130,180]){
      g.skill.reset();g.skill.start();
      const a=yaw+deg*Math.PI/180;
      const within=(id===14?180-Math.abs(deg):Math.abs(deg))<s.arc/2;
      const from=vec(-Math.sin(a)*10,0,-Math.cos(a)*10);
      near(g.skill.absorb(100,from),100-(within?Math.min(s.perHit||Infinity,s.pool,100*s.ratio):0));
      report.directionCases++;
    }
    g.skill.dispose();
  }
  const g=probe(id),s=g.skill.spec;g.skill.start();
  const from=vec(0,0,id===14?8:-8);
  const blocked=Array.from({length:10},()=>100-g.skill.absorb(100,from)).reduce((a,b)=>a+b,0);
  near(blocked,s.pool);near(g.events.block,s.pool);near(g.skill.ttl,0);
  g.skill.dispose();
}
{
  // Sweep the complete player armour range, fractional incoming damage,
  // common modes and large area hits. Compare identical hits with and
  // without the additional armour stack limiter.
  const g=probe(2,{scene:null,handScene:null});
  const from=vec(0,0,-4),s=g.skill;
  const tests=[.5,1,2,5,8.4,9.5,10,12,15,19,23,34,43,51,75,100,114,180,254,460];
  let maximumUncapped=0,maximumCapped=0,checks=0;
  for(let armor=0;armor<=160;armor++)for(const damage of tests){
    const residual=limit=>{
      g.armor=armor;s.reset();s.spec={...operatorSkills[2],stackLimit:limit};s.start();
      const remaining=s.absorb(damage,from);
      return remaining-Math.min(armor,.7*remaining);
    };
    const normal=residual(null),capped=residual(.85);
    assert.ok(normal>0&&capped>=normal-1e-8);
    assert.ok(capped>=.15*damage-1e-8);
    if(armor===0)near(capped,normal);
    maximumUncapped=Math.max(maximumUncapped,1-normal/damage);
    maximumCapped=Math.max(maximumCapped,1-capped/damage);checks++;
  }
  report.armorStudy={checks,maximumUncapped,maximumCapped};s.dispose();
}
{
  const g=probe(2,{armor:160}),s=g.skill,from=vec(0,0,-3);
  s.spec={...operatorSkills[2],stackLimit:.85,rated:true};
  s.start();near(s.absorb(100,from),50);near(s.pool,5);
  near(s.absorb(20,from),15);near(s.pool,0);near(g.events.block,55);
  near(s.absorb(20,from),20);
  s.reset();g.armor=0;s.start();near(s.absorb(100,from),30);near(s.pool,5);
  s.dispose();
}
{
  const g=probe(8);g.skill.start();near(g.skill.move,.86);
  const from=vec(0,0,-4);
  for(let i=0;i<3;i++)near(g.skill.absorb(1,from),.45);
  resume(g);near(g.skill.shots,3);
  for(let i=0;i<3;i++)near(g.skill.absorb(1,from),.45);
  near(g.skill.absorb(1,from),1);near(g.events.block,3.3);near(g.skill.move,1);g.skill.dispose();
}
{
  const g=probe(10);g.skill.start();near(g.skill.breathCost,.35);near(g.skill.move,1);
  g.crouch=.97;near(g.skill.move,1.34);
  g.slide=.3;near(g.skill.move,1);
  g.slide=0;g.prone=.9;near(g.skill.move,1);
  g.prone=0;g.grounded=false;near(g.skill.move,1);g.skill.dispose();
}
for(const hz of [20,60,240]){
  const g=probe(12);
  assert.ok(g.skill.start());near(g.hp,55);
  step(g,.5,hz);resume(g);step(g,1.6,hz);near(g.hp,75);near(g.events.heal,36);
  g.skill.reset();g.hp=100;assert.equal(g.skill.start(),false);
  g.hp=97;assert.equal(g.skill.start(),true);step(g,2.1,hz);near(g.hp,100);near(g.events.heal,39);
  g.skill.reset();g.hp=10;g.skill.start();step(g,.1,hz);
  near(g.skill.absorb(50,vec(0,0,-3)),50);step(g,1.8,hz);near(g.hp,27);
  g.skill.dispose();
}
{
  const g=probe(1);
  g.director.allies=Array.from({length:7},(_,i)=>enemy(i,1,1,{team:1,hp:20,maxHp:200,armor:0,fleshMax:200}));
  g.skill.start();step(g,1);resume(g);step(g,7.1);near(g.events.heal,112);near(g.armor,13);
  g.skill.dispose();
}
{
  const g=probe(13);
  const e=enemy(0,2,-8,{los:false});
  g.director.units=[e,enemy(1,0,-9),enemy(2,0,-8),enemy(3,0,-9,{safety:3}),
    enemy(4,0,-8,{team:1}),enemy(5,0,-30)];
  assert.ok(g.skill.start());
  const drive=vec(0,0,-1);g.skill.divert(e,drive);assert.ok(drive.x<0);
  step(g,.1);near(g.director.units[1].fire,.75);near(g.events.decoy,3);
  assert.ok(g.director.units.slice(3).every(e=>e.fire===0));
  resume(g);step(g,1);near(g.director.units[1].fire,.75);near(g.events.decoy,3);
  g.field.add(1,1,-8.5,.3,3,3);drive.set(0,0,-1);g.skill.divert(e,drive);near(drive.x,0);
  e.deaths=1;g.field.boxes[0].dead=true;
  g.skill.divert(e,drive);near(drive.x,0);assert.deepEqual(g.skill.save().lured,[]);
  g.skill.dispose();
}
{
  const g=probe(3),e=g.director.units[0];
  e.throwAt=.04;e.thrown=false;
  assert.ok(g.skill.start());assert.equal(e.throwAt,null);
  e.deaths=1;e.fire=e.brace=0;
  assert.ok(!g.skill.save().targets.includes(e.id));
  resume(g);near(e.brace,0);assert.ok(!g.skill.targets.includes(e));
  g.skill.reset();e.throwAt=.045;e.thrown=true;
  assert.ok(g.skill.start());near(e.throwAt,.045);
  g.skill.dispose();
}
// Verify the actual Mission hooks with the fastest live weapon variants.
// These use the game's timer, recoil, armor and restart code, not a formula.
const screen={lights(g){g.sun=new DirectionalLight()},configure(){},clear(){}};
const audio={play(){},motor(){},atmosphere(){}};
const none={key:()=>false,tap:()=>false,axis:()=>0,dx:0,dy:0,wheel:0};
// Real team checkpoints use a *new* Mission. Reloading in the old game
// hides the constructor's spawn-protection timer and missed this regression.
report.teamRestore=[];
for(const actor of [3,13]){
  const fresh=()=>new Mission(screen,normalize({mode:8,map:4,teamSize:4,actor,quality:0,level:1}),audio);
  let g=fresh();
  try{
    g.time=14;g.pos.set(0,0,29);g.protection=0;g.armor=0;
    const target=g.director.units[0];
    for(const e of g.director.actors)if(e!==target){
      e.hp=0;e.died=g.time;e.respawn=6;e.model.root.visible=false;
    }
    g.director.spawn(target,[0,25]);
    Object.assign(target,{safety:0,fire:.25,target:g,los:true});
    assert.ok(g.skill.start());
    g.time+=.1;g.skill.update(.1);g.director.prepare(target,.1);
    const remaining=g.skill.ttl,credit=g.duty.value,delay=target.fire,brace=target.brace;
    near(credit,1);near(delay,actor===3?2.59:.9);
    for(let n=0;n<3;n++){
      assert.ok(saveCheckpoint(g,true));
      const saved=readCheckpoint(g.profile);
      g.dispose();g=fresh();
      assert.ok(recoverCheckpoint(g,saved));
      const e=g.director.units[0];
      near(g.protection,0,'reload protection exploit');
      near(e.safety,0,'reload enemy protection');
      near(e.fire,delay);near(e.brace,brace);near(g.skill.ttl,remaining);near(g.duty.value,credit);
      assert.equal(e.target,g);
      if(actor===3)assert.deepEqual(g.skill.targets.map(t=>t.id),[e.id]);
    }
    const e=g.director.units[0],health=g.hp,enemyHealth=e.hp;
    g.hurt(5,e.pos);near(g.hp,health-5);
    g.director.damage(e,5);near(e.hp,enemyHealth-5);
    const fired=g.director.fire.bind(g.director),start=g.time;
    let shotDelay=null;
    g.director.fire=(a,...args)=>{
      if(a===e&&shotDelay===null)shotDelay=g.time-start;
      return fired(a,...args);
    };
    for(let n=0;n<180&&shotDelay===null;n++)g.simulate(.02,none);
    assert.ok(shotDelay>=delay-.021&&shotDelay<=delay+.04,actor+' shot delay '+shotDelay+' vs '+delay);
    near(g.duty.value,credit,'duplicate credit on reload');
    report.teamRestore.push({actor,consecutiveLoads:3,protection:0,safety:0,credit,brace,delay,shotDelay});
  }finally{g.dispose()}
}
{
  const g=new Mission(screen,normalize({mode:8,map:4,teamSize:4,actor:0,quality:0}),audio);
  try{
    g.protection=.58;g.director.units[0].safety=.47;
    assert.ok(saveCheckpoint(g,true));const saved=readCheckpoint(g.profile);
    assert.ok(recoverCheckpoint(g,saved));near(g.protection,.58);near(g.director.units[0].safety,.47);
    saved.scalar.protection=999;for(const e of saved.enemies)e[10]=999;
    assert.ok(recoverCheckpoint(g,saved));near(g.protection,1.75);near(g.director.units[0].safety,1.2);
    delete saved.scalar.protection;for(const e of saved.enemies)e.length=10;
    assert.ok(recoverCheckpoint(g,saved));near(g.protection,0);near(g.director.units[0].safety,0);
    report.legacyProtection=0;
  }finally{g.dispose()}
}
function game(actor,extra={}){
  const g=new Mission(screen,normalize({mode:8,map:4,teamSize:4,quality:0,actor,parts:[[0,0,0,0,3]],...extra}),audio);
  g.protection=0;g.director.update=()=>{};return g;
}
for(const id of [2,8,14]){
  const g=game(id,{gear:[0],load:[0],room:{health:200,armor:120}});
  try{
    const old=g.hp+g.armor;g.protection=5;g.skill.start();near(g.protection,0);
    const from=g.pos.clone().add(vec(0,0,id===14?3:-3));
    g.hurt(100,from);assert.ok(g.hp<g.maxHp,'stack must never cancel all damage');
    const expected=id===2?(g.skill.spec.stackLimit===.85?50:70):id===8?10:45;
    near(old-g.hp-g.armor,100-expected);
    const cd=g.skill.cd;g.hurt(1000,from);
    near(g.hp,0);near(g.skill.ttl,0);near(g.skill.cd,cd);
    g.resetForSpawn();near(g.skill.cd,cd);
    assert.equal(g.skill.ready,false);
  }finally{g.dispose()}
}
{
  const g=game(6,{parts:[[0,0,0,2,3]],kits:[2]});
  try{
    const initial=g.ammo.stock;
    for(const boost of [true,false]){
      g.ammo.ammo=0;g.startReload();
      if(boost)g.skill.start();
      let frames=0;
      while(g.reload&&frames<300){g.simulate(.01,none);frames++}
      assert.equal(g.ammo.ammo,g.gun.mag);
      near(frames,Math.ceil(g.gun.reload/.01/(boost?1.5:1)));
      report.reloads++;
    }
    near(g.ammo.stock,initial-2*g.gun.mag);near(g.duty.value,1);
    g.select(1);const fire=g.fireCD;g.simulate(.01,none);
    near(g.fireCD,fire-.01);near(g.swap,1-.01*3.8*1.4);
  }finally{g.dispose()}
}
{
  const g=game(10);
  try{
    const aim={...none,key:k=>k==='ShiftLeft',aim:true};
    assert.equal(g.gun.magnified,true);g.ads=1;g.skill.start();
    for(let i=0;i<100;i++)g.simulate(.01,aim);
    near(g.breath,1-.21*.35);
  }finally{g.dispose()}
}
{
  const g=game(9);
  try{
    const aim={...none,aim:true};g.ads=1;g.time=.7;
    g.view(0,aim);const unassisted=g.camera.rotation.x-g.pitch;
    g.skill.start();g.view(0,aim);
    assert.ok(Math.abs(unassisted)>1e-6);
    near(g.camera.rotation.x-g.pitch,unassisted*.35);
  }finally{g.dispose()}
}
const runner=probe(0,{ads:0}),loader=probe(6);
assert.ok(runner.skill.start()&&loader.skill.start());
let fastest=Infinity,peakSpeed=0,shortest=Infinity,highest=0;
let speedLimited=0,serviceLimited=0;
for(const w of weapons){
  const [muzzles,grips,stocks,mags,optics]=[0,1,2,3,4].map(k=>attachmentOptions(w,k).filter(o=>!o.disabled).map(o=>o.id));
  for(const kit of [0,1,2])for(const muzzle of muzzles)for(const grip of grips)for(const stock of stocks)
  for(const mag of mags)for(const optic of optics){
    const parts=[muzzle,grip,stock,mag,optic],gun=tunedGun(w.id,kit,parts);
    loader.gun=gun;
    const rawReload=gun.reload/operatorSkills[6].reload;
    const rawSpeed=gun.move*7.9*1.12;
    const boosted=rawSpeed*(1+operatorSkills[0].boost);
    const speed=runner.skill.applyMove(rawSpeed),reload=gun.reload/loader.skill.timerRate('reload');
    if(rawReload<fastest){
      fastest=rawReload;
      report.fastestService={weapon:w.name,id:w.id,kit,parts,before:rawReload,after:reload};
    }
    if(boosted>peakSpeed){
      peakSpeed=boosted;
      report.peakSprint={weapon:w.name,id:w.id,kit,parts,before:boosted,after:speed};
    }
    if(Math.abs(rawReload-reload)>.00001)serviceLimited++;
    if(Math.abs(boosted-speed)>.00001)speedLimited++;
    highest=Math.max(highest,speed);shortest=Math.min(shortest,reload);
    assert.ok(reload>0&&speed>0&&Number.isFinite(reload+speed));
    assert.ok(speed>=rawSpeed&&speed<=Math.max(rawSpeed,13.2));
    assert.ok(reload<=gun.reload&&reload>=Math.min(gun.reload,.6)-1e-6);
    report.combinations++;
  }
}
report.limited={speedLimited,serviceLimited,highest,shortest};
loader.gun={reload:.41};
near(loader.skill.timerRate('reload'),1,'no native slowdown');
near(runner.skill.applyMove(15),15,'no native slowdown');
runner.skill.dispose();loader.skill.dispose();
for(const [id,row] of [[0,report.peakSprint],[6,report.fastestService]]){
  const {id:primary,parts,kit}=row;
  const kits=[],slots=[];kits[primary]=kit;slots[primary]=parts;
  const g=game(id,{primary,parts:slots,kits,gear:[1],load:[1]});
  try{
    assert.ok(g.skill.start());assert.equal(g.gun.name,row.weapon);
    if(!id){
      const sprint={...none,key:k=>k==='ShiftLeft',axis:k=>k==='KeyW'?1:0};
      for(let i=0;i<90;i++)g.simulate(.02,sprint);
      near(Math.hypot(g.velocity.x,g.velocity.z),row.after);
    }else{
      g.ammo.ammo=0;g.startReload();let frames=0;
      while(g.reload&&frames<200){g.simulate(.01,none);frames++}
      assert.equal(g.ammo.ammo,g.gun.mag);
      assert.ok(Math.abs(frames/100-row.after)<=.010001);
    }
  }finally{g.dispose()}
}
await mkdir('tests/v4-output/skills',{recursive:true});
await writeFile('tests/v4-output/skills/contracts.json',JSON.stringify(report,null,2));
console.log(report);
