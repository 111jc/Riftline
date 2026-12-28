import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {Ballistics,through} from '../src/ballistics.js';
import {createField} from '../src/field.js';
import {defaultRoom,roomRules} from '../src/room.js';
import {normalize,tunedGun} from '../src/data.js';
import {Director} from '../src/director.js';
import {feedbackCode} from '../src/feedback-settings.js';
import {contactStrike} from '../src/close-combat.js';

const V=(...x)=>new Vector3(...x);
const dir=V(0,0,-1),o=V(0,3,0);
const p=normalize({room:{health:-4,armor:0,friendly:1,repairs:999,bots:128},primary:99,melee:77,parts:[[1,1,1,1,1]]});
assert.equal(p.room.bots,0);assert.equal(p.room.health,100);assert.equal(p.room.armor,0);
assert.equal(p.primary,99);assert.equal(p.melee,1);assert.equal(feedbackCode(p.feedback),'C3SSOOO + V01 · 短尾');
assert.deepEqual(roomRules({}),defaultRoom);
const log=[],target={team:0,variant:0};
let distance=100;
const g={rules:roomRules(),stats:{hits:0},has:()=>false,fx:{burst(){},tracer(){}},camera:{position:o},audio:{play(){}},
 director:{damage:(e,amount,head,at)=>log.push({amount,y:at.y})},trace:(at,d,max)=>{
  const meters=(-distance-at.z)/d.z;
  if(meters<0||meters>max)return null;
  const point=at.clone().addScaledVector(d,meters);
  return {kind:'body',head:false,dist:meters,point,target}
 }};
const balls=new Ballistics(g);
for(const hz of [20,30,60,90,144,240])for(const mode of ['flight','flat','instant']){
 const w={...tunedGun(0,0,[]),velocity:500};
 g.rules.physics=mode;log.length=0;balls.launch(o,dir,o,w,34);
 let ticks=0;
 for(;ticks<100&&balls.active.length;ticks++)balls.update(1/hz);
 assert.equal(log.length,1);
 const flight=mode==='instant'?0:distance/w.velocity;
 assert(Math.abs(ticks/hz-flight)<=1/hz+1e-6);
 const expected=mode==='flight'?3-9.81*flight*flight/2:3;
 assert(Math.abs(log[0].y-expected)<.0031,[hz,mode,log[0].y,expected]);
}
const wall=(t,material)=>({box:{},exit:V(),material,thickness:t});
assert(through(wall(.3,'wood'),.62)>through(wall(.6,'wood'),.62));
assert.equal(through(wall(.24,'concrete'),.46),0);
assert(through(wall(.05,'thinMetal'),.59)>0);
assert.equal(through(wall(.51,'metal'),.83),0);
g.field=createField(new Scene(),0,undefined,1);
const trace=g.trace;
let targetZ;
g.trace=(at,d,max)=>{
 const hit=g.field.ray(at,d,max);
 const t=trace(at,d,max);return !hit||t&&t.dist<hit.dist?t:hit
};
const fire=(pos,energy=34)=>{
 const w=tunedGun(0,0,[]);g.rules.physics='flat';log.length=0;
 balls.launch(pos,dir,pos,w,energy);
 for(let j=0;j<90&&balls.active.length;j++)balls.update(.002);
 return log[0]?.amount??0
};
for(const [pos,limit] of [[V(-27,1.41,41),3],[V(-18.5,1.51,46),18]]){
 const h=g.field.ray(pos,dir,9);distance=h.exitDist-pos.z+.41;
 console.log('penetrating',h.material,h.thickness,h.dist);
 for(let k=1;k<limit;k++)assert.equal(fire(pos),0);
 const passed=fire(pos);
 assert(passed>0&&passed<34,passed);
 assert.equal(fire(pos),34,'subsequent shot through pre-existing aperture');
}
const board=V(-6.3,.65,46),box=g.field.ray(board,dir,9);
distance=box.exitDist-board.z+.03;
g.rules.penetration=false;g.rules.destruction=false;
assert.equal(fire(board),0);assert.equal(box.box.hp,box.box.maxHp);
g.rules.penetration=true;
const reduced=fire(board);
assert(reduced>0&&reduced<34,'wood penetration '+reduced);
assert.equal(box.box.hp,box.box.maxHp);
g.field.dispose();
for(const fraction of [0,.35,1]){
 const game={time:2,mode:4,rules:{friendly:fraction,respawn:3},stats:{kills:0},msg(){},markHit:()=>assert.fail('friendly hit scored'),fx:{strike(){}}};
 const d={g:game,team:true,score(){assert.fail('team kill scored')}};
 const e={team:1,hp:100,armor:0};
 Director.prototype.damage.call(d,e,100);
 assert.equal(e.hp,100*(1-fraction));
 assert.equal(game.stats.kills,0)
}
g.rules=roomRules();g.trace=()=>null;
const gun=tunedGun(0,0,[]);
for(let n=0;n<240;n++)balls.launch(o,dir,o,gun,34,0,false,{team:0});
assert.equal(balls.active.length,192);balls.launch(o,dir,o,gun,34);
assert.equal(balls.active.length,192);assert(balls.active.some(b=>!b.author));
for(let n=0;n<150;n++)balls.update(1/60);assert.equal(balls.active.length,0);
console.log('Swept flight, 20–240 Hz drop, attenuation, material damage, 3 friendly rules and round pool passed.');

