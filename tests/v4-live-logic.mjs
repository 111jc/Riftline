// Exercise the real offline simulation. No debug hooks, GL, sockets or saves.
import '../tools/v4/node-assets.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {DirectionalLight,Vector3} from 'three';
import assert from 'node:assert/strict';
import {Mission} from '../src/game.js';
import {Controls} from '../src/input.js';
import {advanceFrame} from '../src/frame-runner.js';
import {normalize} from '../src/data.js';
import {setOperatorQuality} from '../src/operators.js';
import {V4_LIST} from '../src/v4/catalog.js';
import {installOperators} from '../src/v4/bridge.js';
import {createV4Actor} from '../src/v4/actor.js';
import {disposeIdleWardrobe,wardrobeStats} from '../src/v4/wardrobe.js';
import {disposeIdleV4,v4Stats} from '../src/v4/assets.js';

const screen={lights(g){g.sun=new DirectionalLight()},configure(){},clear(){}};
const audio={play(){},motor(){},atmosphere(){}};
const path='tests/v4-output/lead';
await mkdir(path,{recursive:true});
const rows=[],issues=[];
installOperators(createV4Actor);
let seed=22;
Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const check=(condition,tag,detail)=>{if(!condition)issues.push({actor:rows.at(-1).id,tag,detail})};
const finite=v=>v.toArray().every(Number.isFinite);
for(const entry of V4_LIST){
 const fps=[30,60,120,45,24][entry.index%5],dt=1/fps;
 const p=normalize({actor:entry.index,primary:43,secondary:5,mode:3,map:4,quality:2,room:{bots:6},level:0});
 setOperatorQuality(p.quality);
 const g=new Mission(screen,p,audio),inp=new Controls(p.bindings),list=g.director.actors;
 g.camera.aspect=16/9;g.camera.updateProjectionMatrix();
 const row={id:entry.id,fps,poses:{},throws:{},frames:0,shots:0,npc:new Set()};
 rows.push(row);
 try{
  await Promise.all([g.body.ready,...list.map(e=>e.model.ready)]);
  assert.equal(g.body.rig.entry.id,entry.id);
  assert(list.every(e=>e.model.rig&&e.model.root.userData.v4));
  const keys=new Set();
  const tick=(held=[],ms=1000/fps,sample=null)=>{
   for(const k of keys)if(!held.includes(k)){inp.release(k);keys.delete(k)}
   for(const k of held)if(!keys.has(k)){inp.press(k);keys.add(k)}
   for(let i=0;i<Math.max(1,Math.round(ms*fps/1000));i++){
    advanceFrame(g,inp,dt);
    const m=g.body,pose=m.pose;
    if(g.following||g.drone){
     const n=pose.name;
     row.poses[n]=(row.poses[n]||0)+1;
     assert(m.root.visible&&finite(m.getMuzzle())&&finite(g.camera.position));
     assert(m.root.position.distanceTo(g.pos)<.0001);
     assert.equal(m.rig.entry.id,entry.id);
     assert(!g.legs.root.visible);
     if(g.following&&g.ads<.1&&!g.drone&&g.grounded){
      for(const name of ['FootL','FootR']){
       const foot=m.rig.bones[name].getWorldPosition(new Vector3());
       foot.y-=.09;foot.project(g.camera);
       row.minFootY=Math.min(row.minFootY||0,foot.y);
      }
     }
    }
    for(const e of list)if(e.model.pose)row.npc.add(e.model.pose.name);
    row.frames++;sample?.(m,pose);
   }
  };
  tick([],100);assert(!g.body.root.visible&&!g.following);
  g.toggleFollow();tick([],380);
  check(g.following,'enter camera');
  for(const k of ['KeyW','KeyD','KeyS','KeyA'])tick([k],520);
  tick([],440);
  tick(['Mouse2'],420);tick(['Mouse2','Mouse0'],230);
  tick([],90);tick(['KeyR'],330);tick([],3100);
  check(g.ammo.ammo===g.gun.mag,'reload',g.ammo);
  tick(['Digit2'],400);check(g.body.metrics().id===5,'slot');
  tick(['Space'],400);tick([],700);tick(['KeyQ'],310);tick([],230);
  tick(['ControlLeft','KeyE'],530);tick(['ControlLeft','KeyW'],380);tick([],370);
  tick(['KeyZ'],620);tick(['KeyW'],780);tick(['KeyZ'],220);tick([],710);
  tick(['KeyV'],380);tick(['Mouse0'],220);tick([],710);tick(['Mouse2'],400);tick([],800);
  tick(['Digit3'],390);tick(['Mouse0'],340);tick([],600);tick(['Digit1'],400);
  for(const [code,kind] of [['Digit4','frag'],['Digit6','smoke'],['Digit5','charge']]){
   const s=g.time;let release=0,delay=0,sawHeld=false,maxItems=0;
   tick([code],2440,(m,pose)=>{
    const live=g.projectiles.filter(q=>!q.enemy&&(kind==='smoke'?q.smoke:kind==='charge'?q.mine:!q.mine&&!q.smoke));
    maxItems=Math.max(maxItems,live.length);
    if(live.length&&!release){release++;delay=g.time-s}
    if(pose.grenadeHeld){sawHeld=true;assert(!live.length)}
   });
   row.throws[kind]={release,delay,sawHeld,maxItems};
   check(release===1&&maxItems===1&&sawHeld&&Math.abs(delay-1.076)<=dt*1.7,'single release',row.throws[kind]);
   tick([],280);
   if(kind==='charge'){tick([code],170);tick([],380);check(!g.mine,'detonate')}
  }
  tick(['KeyT'],320);tick([],140);assert(g.drone);tick(['KeyT'],340);tick([],140);
  assert(!g.drone);assert(g.following);
  g.toggleFollow();tick([],550);assert(!g.body.root.visible&&!g.following&&g.legs.root.visible);
  for(const clip of ['Rifle_Aim','Rifle_Run','Rifle_RunLeft','Rifle_RunRight','Rifle_RunBack',
    'Reload','Switch','Rifle_Jump','Rifle_LeanLeft','Rifle_CrouchRight','Rifle_CrouchWalk',
    'Rifle_Prone','Rifle_Crawl','Rifle_GetUp','Melee','MeleeHeavy','Punch','Grenade_Throw'])
   check(row.poses[clip]>0,'missing',clip);
  row.shots=g.stats.shots;row.npc=[...row.npc];
  console.log(row.id,row.fps,row.frames,Object.keys(row.poses).length,'clips',row.shots,'shots',row.minFootY.toFixed(3),issues.length);
  await Promise.all([g.body.pending,...list.map(e=>e.model.pending)]);
 }finally{g.dispose()}
}
disposeIdleWardrobe();disposeIdleV4();
const report={issues,rows,after:{assets:v4Stats(),wardrobe:wardrobeStats()}};
await writeFile(path+'/live-logic.json',JSON.stringify(report,null,2));
assert.equal(report.after.assets.refs+report.after.wardrobe.refs,0);
assert.deepEqual(issues,[]);

