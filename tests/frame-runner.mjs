// Long frames may require several physics slices. No repeated button edges
// or repeated mesh rebuilds are allowed between two presented frames.
import assert from 'node:assert/strict';
import {DirectionalLight} from 'three';
import {Mission} from '../src/game.js';
import {advanceFrame} from '../src/frame-runner.js';
import {Controls} from '../src/input.js';
import {normalize} from '../src/data.js';
const screen={lights(g){g.sun=new DirectionalLight()},configure(){},clear(){}};
const audio={play(){},motor(){},atmosphere(){}};
const inp=new Controls();
for(const mode of [3,4,5,8]){
 const p=normalize({quality:0,mode,teamSize:4,map:mode===5?2:7});
 const g=new Mission(screen,p,audio),vis=[];
 let n=0,edges=0,legs=0,world=0,fx=0;
 try{
  function watch(o,k,f){
   const fn=o[k];
   o[k]=function(...args){f(...args);return fn.apply(this,args)}
  }
  watch(g,'simulate',(dt,i)=>{n++;if(i.tap('KeyX'))edges++;assert(dt<=.02201);vis.push(g.deferPose)});
  watch(g.legs,'update',()=>legs++);
  watch(g.field,'update',()=>world++);
  watch(g.fx,'update',()=>fx++);
  inp.reset();inp.once.add('KeyX');inp.down.add('KeyW');inp.dx=5;
  const total=advanceFrame(g,inp,.170);
  assert.equal(total,.066);
  assert.equal(n,3);assert.equal(edges,1);assert.deepEqual(vis,[true,true,false]);
  assert.equal(legs,1);assert.equal(world,1);assert.equal(fx,1);
  assert.equal(inp.dx,0);assert.equal(g.deferPose,false);
  assert.equal(advanceFrame(g,inp,NaN),0);assert.equal(advanceFrame(g,inp,0),0);assert.equal(g.time,.066);
  const started=performance.now();
  for(let f=0;f<200;f++){
   if(f===9)inp.once.add('Digit6');
   if(f===55)inp.once.add('Digit4');
   if(f===92)inp.once.add('KeyR');
   inp.fire=f>22&&f<86;
   advanceFrame(g,inp,[1/60,1/30,1/144,1/90,.12][f%5]);
  }
  assert.equal(world,201);assert.equal(fx,201);assert.equal(g.ballistics.dropped,0);
  assert([g.pos.x,g.pos.y,g.camera.position.z,g.yaw,g.pitch,g.hp,g.stats.shots].every(Number.isFinite));
  assert(g.smoke.fields.length>0);
  console.log(mode,'slices',n,'presentation calls',world,Math.round(performance.now()-started),'ms');
 }finally{g.dispose()}
}
const fault={simulate(){throw Error('deliberate')}};
assert.throws(()=>advanceFrame(fault,inp,.05),/deliberate/);assert.equal(fault.deferPose,false);
