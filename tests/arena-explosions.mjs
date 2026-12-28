import assert from 'node:assert/strict';
import {Arena} from '../src/net/arena.js';
import {buildPhysics} from '../src/field-physics.js';
import {weapons} from '../src/gun-data.js';
let rounds=0;
for(const w of weapons.filter(w=>w.launcher))for(const physics of ['instant','flight','flat'])for(const blocked of [true,false]){
 const f=Object.assign(buildPhysics(35,()=> 'dirt'),{bound:35,teams:[[[0,6],[4,6]],[[0,-6],[3,-6]]],sites:[[0,0],[2,0],[4,0]],dispose(){}});
 const g=new Arena({field:f,mode:4,hz:30,teamSize:2,random:()=>0,rules:{health:200,armor:0,physics,friendly:0,regen:false}});
 const p=g.join('me',{primary:w.id}),a=g.join('direct'),mate=g.join('mate'),b=g.join('splash');
 p.spawn(0,6);a.spawn(0,-6);mate.spawn(-1.1,-6);b.spawn(1.36,-6);
 for(const actor of [p,a,mate,b])actor.protection=0;
 if(blocked)f.add(.62,1,-6,.14,2,2.5);
 g.input('me',{keys:0,tap:0,fire:true,trigger:true,yaw:0,pitch:0,wheel:0});
 for(let i=0;i<30&&!g.blasts.length;i++)g.step();
 assert.equal(g.blasts.length,1);assert.equal(p.shots,1);
 assert.equal(p.hits,1,'area hits count once in accuracy');
 const center=a.pos.clone();center.y+=1;
 const damage=w.damage*(1-center.distanceTo(g.blasts[0].pos)/w.blastRadius);
 assert.ok(a.hp<200&&Math.abs(a.hp-Math.max(0,200-damage))<1e-5,'exact single explosion '+w.name);
 assert.equal(mate.hp,200,'friendly splash respects room');
 assert.equal(b.hp===200,blocked,'solid cover');
 const pic=g.snapshot(p.id);assert.equal(pic.explosions.length,1);
 assert.equal(pic.explosions[0].radius,w.blastRadius);
 assert.equal(g.snapshot(b.id).explosions.length,Number(!blocked));
 for(let i=0;i<12;i++)g.step();
 assert.equal(g.snapshot(p.id).explosions.length,0);
 g.dispose();rounds++;
}
console.log(rounds,'network launcher scenarios: one hit, multiple targets, cover, friendly immunity, visibility, expiry');
