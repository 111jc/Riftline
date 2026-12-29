// Optional no-WebGL check. This runs an actual Mission and V4 bodies on the
// same route as the on-screen capture. It produces no footage or user saves.
import '../tools/v4/node-assets.mjs';
import {join} from 'node:path';
import {writeFile,mkdir} from 'node:fs/promises';
import {DirectionalLight,Vector3} from 'three';
import {strict as assert} from 'node:assert';
import {Mission} from '../src/game.js';
import {Controls,LookFilter} from '../src/input.js';
import {advanceFrame} from '../src/frame-runner.js';
import {normalize} from '../src/data.js';
import {setOperatorQuality} from '../src/operators.js';
import {installOperators} from '../src/v4/bridge.js';
import {createV4Actor} from '../src/v4/actor.js';
import {scheduleInputs} from './v4-record-input.mjs';
import {args,verify} from './v4-record-core.mjs';

const fps=+(args.fps||30),duration=+(args.duration||40),seed=+(args.seed||9017);
let rng=seed>>>0;Math.random=()=>((rng=Math.imul(rng,1664525)+1013904223>>>0)/4294967296);
const samples=[],changes=[],events=[];
const screen={lights(g){g.sun=new DirectionalLight()},configure(){},clear(){}};
const audio={play(){},motor(){},atmosphere(){}};
const profile=normalize({actor:+(args.actor??1),primary:43,secondary:93,mode:3,map:4,quality:2,room:{bots:6},level:0});
installOperators(createV4Actor);setOperatorQuality(profile.quality);scheduleInputs();
const g=new Mission(screen,profile,audio),inp=new Controls(profile.bindings),look=new LookFilter();
const keys=new Set(),v=new Vector3();
const fmt=n=>+n.toFixed(4),point=v=>v.toArray().map(fmt);
g.camera.aspect=16/9;g.camera.updateProjectionMatrix();
try{
  await Promise.all([g.body.ready,...g.director.actors.map(a=>a.model.ready)]);
  g.step(.001,inp);
  let prev='',wasDrone=false,held=false;
  for(let i=0;i<duration*fps;i++){
    const {keys:list,dx,dy}=globalThis.__routeInput(i,fps,true,g),now=i*1000/fps;
    for(const k of keys)if(!list.includes(k)){inp.release(k);keys.delete(k)}
    for(const k of list)if(!keys.has(k)){
      if(k==='Backquote')g.toggleFollow();
      else inp.press(k);
      if(k.startsWith('Mouse'))look.reset(now);
      keys.add(k);
    }
    look.push(inp,dx,dy,now,profile.pointerGuard);
    rng=(seed+Math.imul(i,16807))>>>0;
    advanceFrame(g,inp,1/fps);
    g.body.root.updateMatrixWorld(true);
    const b=g.body.rig.bones,pose=g.body.pose;
    const projected=(name,offset)=>{
      v.setFromMatrixPosition(b[name].matrixWorld);v.y+=offset;
      return v.project(g.camera).toArray().map(fmt);
    };
    const projectedFoot=Math.min(projected('Foot.L',-.09)[1],projected('Foot.R',-.09)[1]);
    const top=projected('Head',.22)[1],t=fmt(i/fps),pos=point(g.pos);
    const state={t,pos,clip:pose.name,phase:fmt(pose.phase),foot:projectedFoot,head:top,visible:g.body.root.visible,
      follow:g.following,air:!g.grounded,drone:!!g.drone,ads:fmt(g.ads),plan:g.mobility.plan?.kind||null,
      stairs:g.slide>0&&g.pos.y>.01,ammo:g.ammo.ammo,projectiles:g.projectiles.length,health:fmt(g.hp)};
    samples.push(state);
    if(pose.name!==prev||!!g.drone!==wasDrone){
      changes.push([t,pose.name,pos.join('/'),g.drone?'drone':''].join(' '));
      prev=pose.name;wasDrone=!!g.drone;
    }
    if(g.toss&&!g.toss.released&&!held){held=true;events.push({kind:'throw',t})}
    if(g.toss?.released&&held){held=false;events.push({kind:'release',t,after:fmt(g.time-g.toss.at),projectiles:g.projectiles.length})}
  }
}finally{g.dispose()}
const loose=s=>s.follow&&!s.drone&&s.ads<.01;
const issues=samples.filter(s=>loose(s)&&(s.foot< -1||s.head>1||!s.visible));
const hidden=samples.filter(s=>!s.visible);
const steps=samples.filter(s=>s.stairs);
const bins=a=>[...new Set(a.map(s=>s.clip))];
const report={method:'Node Mission preflight, no GPU or audio',fps,seed,events,changes,issues,hidden,steps,samples};
await mkdir(verify,{recursive:true});
await writeFile(join(verify,'training-input.json'),JSON.stringify(report,null,2),'utf8');
console.log(changes.join('\n'));
console.log({events,issues:issues.length,problemClips:bins(issues),hidden:hidden.length,slidesOnSteps:steps.length});
if(duration>=40){
  for(const name of ['Rifle_Slide','Climb','Vault','Rifle_Jump','Rifle_Crawl','Reload','Grenade_Throw','Inspect','Punch']){
    assert(samples.some(s=>s.clip===name),'Missing '+name);
  }
  assert(steps.length===0,'Slide was not on the flat route');
  assert(events.some(e=>e.kind==='release'&&Math.abs(e.after-1.076)<.026),'Grenade release missed intended time');
}
