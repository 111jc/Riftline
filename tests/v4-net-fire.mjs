// Compare first-shot and burst direction to the server's unspread ray,
// including legal shots while airborne, sliding and turning.
import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import {Scene,Vector3,PerspectiveCamera} from 'three';
import '../tools/v4/node-assets.mjs';
import {installOperators} from '../src/v4/bridge.js';
import {createV4Actor} from '../src/v4/actor.js';
import {Arena} from '../src/net/arena.js';
import {ReplicaRoster} from '../src/net/replica.js';
import {buildPhysics} from '../src/field-physics.js';
import {encodeKeys} from '../src/input-bits.js';
import {fromServer,pack} from '../src/net/protocol.js';
import {V4_IDS} from '../src/v4/catalog.js';
import {weapons} from '../src/gun-data.js';

installOperators(createV4Actor);
const bits=(...keys)=>encodeKeys({key:k=>keys.includes(k)},'key');
const cases={
 aimed:{ads:true},walk:{keys:bits('KeyW'),ads:true},strafe:{keys:bits('KeyA'),ads:true},
 crouch:{keys:bits('KeyC'),ads:true},lean:{keys:bits('KeyQ'),ads:true},
 standHip:{},turn:{before:0,ads:true,yaw:.76},fastTurn:{before:0,ads:true,yaw:1.56},
 prone:{tap:bits('KeyZ'),ads:true},crawl:{tap:bits('KeyZ'),keys:bits('KeyW')},
 jump:{tap:bits('Space'),steps:10},landing:{tap:bits('Space'),steps:23},
 slide:{tap:bits('KeyC'),keys:bits('KeyW','ShiftLeft'),steps:10}
};
const matrix=process.argv.includes('--matrix'),catalog=process.argv.includes('--catalog');
const report={hz:30,kind:'No spread, rendered bore vs. real projectile. Magnified optics retain sight sway.',
 samples:[],maxError:0,flashes:0};
async function trial(actor,primary){
 const field=Object.assign(buildPhysics(60,()=> 'dirt'),{bound:60,teams:[[[0,0]],[[6,1]]]});
 const arena=new Arena({field,hz:30,teamSize:2,mode:4,random:()=>0,rules:{physics:'flat',armor:0}});
 const p=arena.join('p',{actor,primary,secondary:primary===5?0:5}),v=arena.join('v');
 const roster=new ReplicaRoster(),camera=new PerspectiveCamera(65,16/9,.05,250);
 camera.position.copy(v.eyePos);
 const game={scene:new Scene(),camera,field,rules:arena.rules,yaw:0,audio:{play(){}},
  fx:{muzzle(point,model){assert(point.distanceTo(model.getMuzzle())<.00001);report.flashes++}}};
 async function draw(){
  const s=fromServer(pack('snapshot',arena.tick,arena.snapshot(v.id))).payload;
  roster.receive(game,s);
  await roster.whenReady();
  roster.tick(1/60,arena.time);
  const e=roster.players.get(p.id);await e.model.pending;
  return e;
 }
 async function tick(input){
  assert(arena.input(p.id,input));arena.step();
  return draw();
 }
 function capture(e,name){
   const round=arena.rounds.find(b=>b.author===p&&b.distance<=p.gun.velocity*arena.dt+.0001);
   assert(round);
   const live=e.model.metrics(),actual=new Vector3().fromArray(live.direction);
   const expected=round.velocity.clone().normalize();
   const angle=actual.angleTo(expected)*180/Math.PI;
   assert(Number.isFinite(angle));assert(live.visible);
   report.maxError=Math.max(report.maxError,angle);
   report.samples.push({actor:V4_IDS[actor],gun:p.gun.name,name,clip:live.clip,phase:+live.phase.toFixed(3),angleDeg:+angle.toFixed(5),
    yaw:p.yaw,renderYaw:+e.facing.toFixed(5),pitch:p.pitch,lean:+p.lean.toFixed(3),pose:p.slide>0?'slide':!p.grounded?'air':'ground'});
 }
 try{
  for(const [name,c] of Object.entries(cases)){
   if(catalog&&!['aimed','fastTurn','jump','slide'].includes(name))continue;
   p.spawn(0,0);v.spawn(6,1);
   const pitch=.15;
   for(let i=0;i<24;i++){await tick({yaw:0,pitch});roster.tick(1/60,arena.time+1/60)}
   for(let i=0;i<(c.steps||18);i++){
    await tick({yaw:c.before??c.yaw??0,pitch,ads:!!c.ads,keys:c.keys||0,tap:!i?c.tap||0:0});
    roster.tick(1/60,arena.time+1/60);
   }
   const count=p.shots;
   const e=await tick({yaw:c.yaw||0,pitch,ads:!!c.ads,keys:c.keys||0,trigger:true});
   assert.equal(p.shots,count+1);
   capture(e,name);
  }
  if(p.gun.auto&&!catalog){
   p.spawn(0,0);v.spawn(6,1);
   for(let i=0;i<65;i++){
    const shots=p.shots;
    const e=await tick({yaw:.25+.1*Math.cos(i*.15),pitch:.08,ads:true,fire:i>=12});
    if(p.shots>shots)capture(e,'automatic');
    roster.tick(1/60,arena.time+1/60);
   }
  }
  assert.equal(report.flashes,report.samples.length);
 }finally{
  roster.dispose();arena.dispose();
 }
}
const selection=catalog?weapons.map(w=>w.id):matrix?[0,1,111,59,77,3,47,43,87,2,7,114,12,124,163]:[0];
for(const [actor,id] of selection.entries())await trial(catalog?0:actor,id);
await mkdir('tests/v4-output/net',{recursive:true});
await writeFile('tests/v4-output/net/'+(catalog?'fire-catalog':matrix?'fire-matrix':'fire')+'.json',JSON.stringify(report,null,2)+'\n');
if(!matrix&&!catalog)console.table(report.samples);
else console.table([...new Set(report.samples.map(r=>r.name))].map(name=>{
 const rows=report.samples.filter(r=>r.name===name);
 return {name,samples:rows.length,worstDeg:Math.max(...rows.map(r=>r.angleDeg))};
}));
assert(report.maxError<.01,'muzzle exceeds snapshot quantization tolerance: '+report.maxError);
if(catalog)assert.equal(report.samples.length,164*4);
