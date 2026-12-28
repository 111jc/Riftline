// Sensor, AI and render checks are intentionally independent. A smoke cloud
// hides the target from a camera without mutating health or stopping physics.
import assert from 'node:assert/strict';
import {Vector3 as V,DirectionalLight} from 'three';
import {Mission} from '../src/game.js';
import {normalize} from '../src/data.js';
import {Smoke} from '../src/smoke.js';
import {readCheckpoint,saveCheckpoint,recoverCheckpoint} from '../src/checkpoint.js';
import {Controls} from '../src/input.js';
let save;
globalThis.localStorage={setItem:(k,v)=>save=v,getItem:()=>save};
const screen={lights(g){g.sun=new DirectionalLight()},configure(){},clear(){}};
const audio={play(){},motor(){},atmosphere(){}};
const profile=normalize({mode:4,map:7,quality:1,teamSize:4,actor:4});
const g=new Mission(screen,profile,audio),smoke=g.smoke;
assert(smoke instanceof Smoke);
const e=g.director.units[0],mate=g.director.allies[0];
const input=new Controls(),dt=1/60,eye=g.camera.position;
try{
 g.pos.set(0,0,51);eye.set(0,1.62,51);g.time=14;g.protection=0;
 e.pos.set(0,0,41);mate.pos.set(.6,0,42);
 for(const actor of g.director.actors){actor.safety=0;actor.fire=99}
 g.director.update(0);
 e.model.root.visible=e.shade.visible=mate.model.root.visible=true;
 e.target=g;e.los=true;e.clock=3;e.burst=3;e.fire=0;
 const before=eye.clone(),end=new V(0,1.62,41);
 const solid=g.trace(eye,new V(0,0,-1),15);
 assert.equal(solid?.target,e,'clear line to target');
 smoke.deploy(new V(0,0,46),1.9);smoke.update(dt);
 assert(smoke.blocks(eye,end)&&smoke.blocks(end,eye));
 assert(smoke.obscures(eye,e)&&smoke.obscures(eye,mate));
 assert(!smoke.blocks(eye,new V(0,1.62,50.5)));
 assert(!smoke.blocks(eye,new V(0,1.62,51)));
 assert(!smoke.blocks(new V(0,10,51),new V(0,10,41)));
 assert(!smoke.blocks(new V(8,1.62,51),new V(8,1.62,41)));
 assert.deepEqual(eye.toArray(),before.toArray());
 const fired=g.ballistics.active.length;
 g.director.update(dt);assert(!e.los&&!e.target&&!e.burst);assert.equal(g.ballistics.active.length,fired);
 e.spot=0;g.echo.start();g.echo.update(.9,false);assert.equal(e.spot,0,'scan must not reveal hidden actors');
 const hp=e.hp;smoke.coverActors();
 try{
  assert(!e.model.root.visible&&!e.shade.visible&&!mate.model.root.visible);
  assert.equal(g.trace(eye,new V(0,0,-1),15)?.target,e);
  assert.equal(e.hp,hp);
 }finally{smoke.restoreActors()}
 assert(e.model.root.visible&&e.shade.visible&&mate.model.root.visible);
 assert(saveCheckpoint(g,true));
 const d=readCheckpoint(profile);assert.equal(d.clouds.length,1);
 smoke.fields.length=0;smoke.update(0);
 assert(recoverCheckpoint(g,d));smoke.update(dt);
 assert(smoke.obscures(eye,e));smoke.update(15);
 assert(!smoke.obscures(eye,e)&&!smoke.mesh.visible);
 for(let j=0;j<16;j++)smoke.deploy(new V(0,0,46),1);
 smoke.update(dt);assert.equal(smoke.fields.length,4);
 assert(smoke.mesh.geometry.instanceCount<=smoke.state.count);
 smoke.fields.length=0;smoke.update(0);g.skill.reset();input.once.add('KeyX');g.step(dt,input);
 assert.equal(g.smoke.fields.length,3,'skill wall');
}finally{g.dispose();delete globalThis.localStorage}
console.log('Smoke: line of sight, front/side/overhead, scan, queued fire, render restoration, ballistic hits, checkpoint, expiry, cap and skill passed');
