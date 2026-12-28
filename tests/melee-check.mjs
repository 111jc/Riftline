import assert from 'node:assert/strict';
import * as T from 'three';
import {createOperator,createLegs,setOperatorQuality} from '../src/operators.js';
import {Melee,createMeleeModel,meleeWeapons} from '../src/melee.js';
import {contactStrike} from '../src/close-combat.js';

const world=new T.Scene(),hands=new T.Scene();
const appearance={actor:3,suit:4,head:2,vest:2,melee:3};
const m=new Melee(hands,appearance);
const body=createOperator(world,appearance,0,0,[0,0,0,0,0]);
const legs=createLegs(world,appearance),seen=new Set();
const check=root=>{
  root.updateMatrixWorld(true);
  root.traverse(o=>{
    assert.ok(o.matrixWorld.elements.every(Number.isFinite),o.name);
    if(!o.geometry||seen.has(o.geometry))return;
    seen.add(o.geometry);
    for(const [key,v] of Object.entries(o.geometry.attributes))assert.ok(v.array.every(Number.isFinite),o.name+' '+key);
    if(o.geometry.index)assert.ok(o.geometry.index.array.every(i=>i<o.geometry.attributes.position.count),o.name);
  });
};
const box=root=>{root.updateMatrixWorld(true);return new T.Box3().setFromObject(root,true)};
assert.equal(meleeWeapons.length,10);
assert.equal(m.id,-1);assert.equal(m.attack(),false);
const signatures=new Set();
const dt=1/60,base={time:22,nearWall:.16,speed:.2};
let tested=0;
for(const q of [0,3,5]){
  setOperatorQuality(q);
  for(const item of meleeWeapons){
    const {id}=item;
    const preview=createMeleeModel(id);
    world.add(preview);check(preview);
    const dims=box(preview).getSize(new T.Vector3());
    assert.ok(dims.length()>.1&&dims.length()<1);
    if(q===0)signatures.add(dims.toArray().map(x=>x.toFixed(4)).join(' '));
    if(id===6){
      preview.userData.pose(0);const closed=box(preview).getSize(new T.Vector3());
      assert.ok(closed.y<dims.y*.53);
    }
    if(id===3){
      preview.userData.pose(.42,.49);
      assert.ok(Math.abs(preview.children[1].rotation.z)>.08);
      assert.ok(Math.abs(preview.children[2].rotation.z)>.08);
    }
    preview.userData.dispose();assert.equal(preview.parent,null);
    m.reset();m.equip(id);body.setMelee(id);
    assert.ok(m.active);assert.equal(m.spec.id,id);
    m.update(.8,base);assert.ok(m.root.visible);
    for(const heavy of [false,true]){
      const d=heavy?item.heavyDelay:item.delay,p=heavy?item.heavyImpact:item.impact;
      const effective=d*p;
      assert.ok(m.attack(heavy));assert.equal(m.attack(!heavy),false);
      const before=m.update(Math.max(0,effective-.005),base);
      assert.equal(before,null);
      const hit=m.update(.0051,base);
      assert.ok(hit,item.name+' missing contact');
      assert.equal(hit.damage,heavy?item.heavyDamage:item.damage);
      assert.equal(hit.heavy,heavy);assert.equal(hit.id,id);
      assert.ok(hit.arc>0&&hit.arc<Math.PI/2&&hit.range>1&&hit.targets>=1);
      body.update(dt,{...base,meleeProgress:m.progress,meleeHeavy:m.heavy,meleeSide:m.side});
      check(body.root);check(hands);
      assert.ok(body.getMuzzle().toArray().every(Number.isFinite));
      assert.equal(m.update(d-effective,base),null);
      assert.equal(m.busy,false);
      m.update(.52,base);
      // Damage is applied once, on the contact frame, even if a frame spans
      // the whole animation. No deferred hit survives cancelling the animation.
      assert.ok(m.attack(heavy));assert.equal(m.update(d*1.3,base)?.id,id);
      assert.equal(m.update(.01,base),null);
      m.attack(heavy);m.update(.024,base);m.cancel();assert.equal(m.update(d,base),null);
      tested++;
    }
    for(let i=0;i<16;i++){
      m.update(dt,{...base,inspect:i/15,sprint:0,prone:.9,crawlCycle:i*.14});
      check(m.root);
    }
  }
}
assert.equal(signatures.size,10);
for(const fps of [20,30,60,90,144,240]){
  for(const w of meleeWeapons){
    for(const heavy of [false,true]){
      m.reset();m.equip(w.id);
      const d=heavy?w.heavyDelay:w.delay,duration=d*8;
      const hits=[];
      let lastSide=0;
      for(let frame=0;frame/fps<duration;frame++){
        m.attack(heavy);
        const result=m.update(1/fps,{time:frame/fps});
        if(result){
          hits.push((frame+1)/fps);
          if(!heavy&&lastSide)assert.equal(result.side,-lastSide);
          lastSide=result.side;
        }
      }
      assert.equal(hits.length,8,w.name+' at '+fps);
      const p=heavy?w.heavyImpact:w.impact;
      for(let i=0;i<hits.length;i++)assert.ok(Math.abs(hits[i]-d*(p+i))<=1/fps+1e-7,w.name+' cadence');
    }
  }
}
m.reset();m.equip(4);m.attack(true);
assert.equal(m.update(.09,{climb:.24}),null);
assert.ok(!m.busy&&!m.attack());
for(let i=1;i<40;i++){
  const state={time:i*.01,pitch:-.92,climb:i/40,vault:1};
  assert.equal(m.update(.01,state),null);
  assert.equal(m.tool.visible,false);check(m.root);
  body.update(.01,state);legs.update(.01,state);check(world);
}
m.update(.026,{climb:0});assert.ok(m.tool.visible);
m.reset();body.setMelee(-1);
assert.equal(m.active,false);assert.equal(m.root.visible,false);
for(let i=0;i<=24;i++){
  const t=i/24,state={time:i*.03,pitch:-1.49,crouch:t,prone:t,speed:.21,crawlCycle:6.28*t,display:true};
  body.update(.03,state);legs.update(.03,state);check(world);
  const f=box(body.root),l=box(legs.root);
  assert.ok(f.min.y>-.064&&l.min.y>-.064,'pose clips under floor '+t);
  if(i===24){
    assert.ok(f.max.y<.80&&l.max.y<.60&&f.max.z>1.42&&l.max.z>1.42);
  }
}
const hits=[];
const g={
  camera:{position:new T.Vector3(0,1.57,0)},aim:new T.Vector3(0,0,-1),
  rules:{friendly:false},director:{units:[],damage:e=>hits.push(e.id)},
  cover:()=>null,trace:()=>null,shake:0,
};
g.director.units=[[-.01,-1.16],[-.59,-1.22],[.73,-1.35],[0,1],[0,-7]].map(([x,z],id)=>({id,hp:100,pos:new T.Vector3(x,0,z)}));
m.equip(5);m.attack(true);
const heavy=m.update(1.3,base);
contactStrike(g,heavy);assert.deepEqual(hits.sort(),[0,1,2]);
hits.length=0;g.cover=()=>true;contactStrike(g,heavy);assert.equal(hits.length,0,'cover blocks strikes');
m.dispose();body.dispose();legs.dispose();
assert.equal(world.children.length,0);assert.equal(hands.children.length,0);
console.log(tested+' light and heavy contacts verified, 10 distinct models. 20–240 Hz cadence, cover, climb cancellation, prone posture and cleanup passed.');
