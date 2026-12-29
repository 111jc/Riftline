import '../tools/v4/node-assets.mjs';
import {Scene,PerspectiveCamera,Vector3,Quaternion} from 'three';
import {mkdirSync,writeFileSync} from 'node:fs';
import {Arena} from '../src/net/arena.js';
import {ReplicaRoster} from '../src/net/replica.js';
import {pack,fromServer} from '../src/net/protocol.js';
import {installOperators} from '../src/v4/bridge.js';
import {V4_IDS} from '../src/v4/catalog.js';
import {createV4Actor} from '../src/v4/actor.js';
import {encodeKeys} from '../src/input-bits.js';
import {buildPhysics} from '../src/field-physics.js';
import {disposeIdleV4} from '../src/v4/assets.js';
import {disposeIdleWardrobe} from '../src/v4/wardrobe.js';
import {ankleHeight,RAD,relative} from '../src/v4/motion-ik.js';
import {SurfaceProbe,MASK} from './v4-qa-scan.mjs';
import {intersection} from './v4-qa-observe.mjs';
import {options} from './v4-qa-lib.mjs';
import assert from 'node:assert/strict';

const dir='tests/v4-output/motion/';
mkdirSync(dir,{recursive:true});
const actor=V4_IDS.indexOf(options.actor||'M01'),primary=Number(options.gun??43);
assert(actor>=0);
const hz=Number(options.hz||30),sub=Number(options.sub||2);
const field=Object.assign(buildPhysics(55,()=> 'dirt'),{bound:55,teams:[[[0,1]],[[6,1]]]});
const arena=new Arena({field,teamSize:8,hz,mode:4,rules:{physics:'instant',regen:false},random:()=>0});
const subject=arena.join('actor',{actor,primary,secondary:5}),observer=arena.join('viewer');
const scene=new Scene(),camera=new PerspectiveCamera(67,16/9,.03,250);
camera.position.copy(observer.eyePos);camera.lookAt(subject.eyePos);camera.updateMatrixWorld();
installOperators(createV4Actor);
const roster=new ReplicaRoster(),game={scene,camera,director:roster,field,rules:arena.rules,yaw:0,
  fx:{muzzle(){}},audio:{play(){}}};
const bits=(...keys)=>encodeKeys({key:k=>keys.includes(k)},'key');
const rows=[],transform=new Map(),eye=new Vector3(),head=new Vector3(),q=new Quaternion(),tip=new Quaternion(),at=new Vector3();
const rnd=x=>Math.round(x*10000)/10000;
let test='',fixture=null,probe=null;
async function step(ticks,keys=[],tap='',rest={}){
  for(let n=0;n<ticks;n++){
    arena.input(subject.id,{yaw:0,pitch:0,keys:bits(...keys),tap:!n&&tap?bits(tap):0,...rest});
    arena.step();
    roster.receive(game,fromServer(pack('snapshot',arena.tick,arena.snapshot(observer.id))).payload);
    await roster.whenReady();
    for(let j=0;j<sub;j++){
      roster.tick(1/hz/sub,arena.time+j/hz/sub);
      const e=roster.players.get(subject.id),m=e?.model;
      if(!m?.root.visible)continue;
      await m.pending;m.root.updateMatrixWorld(true);

      const {bones}=m.rig,s=e.pose,p=m.pose;
      head.copy(e.headAnchor).sub(e.pos);eye.copy(e.eyePos).sub(e.pos);
      const row={test,tick:arena.tick,clip:p.name,u:rnd(p.phase),eye:rnd(eye.y),actual:rnd(head.y),
        dx:rnd(head.x-eye.x),dy:rnd(head.y-eye.y),dz:rnd(head.z-eye.z),error:rnd(head.distanceTo(eye)),
        h:rnd(e.pos.y),z:rnd(e.pos.z),hip:rnd(bones.Hips.position.y),climb:rnd(s.climb),jump:rnd(s.jump),
        move:rnd(s.travel),prone:rnd(s.prone),crouch:rnd(s.crouch),slide:rnd(s.slide),delta:0,bone:''};
      for(const side of ['R','L']){
        const foot=bones['Foot'+side];
        relative(foot,at,q);
        tip.copy(q).multiply(bones['Toe'+side].quaternion);
        row['boot'+side]=rnd(at.y-ankleHeight(side==='R'?-1:1,q,tip)+e.pos.y);
      }
      for(const k of ['Hips','Spine','Head','Chest','ForearmR','ForearmL','UpperArmR','UpperArmL','ThighR','ThighL','ShinR','ShinL','FootL','FootR']){
        const rot=bones[k].quaternion;
        const old=transform.get(k);
        if(!old)transform.set(k,rot.clone());
        else{
          const d=old.angleTo(rot)/RAD;
          if(d>row.delta){row.delta=rnd(d);row.bone=k}
          old.copy(rot);
        }
      }

      if(options.scan&&(!options.select||options.select.split(',').includes(p.name))){
        if(!probe){probe=new SurfaceProbe(m);probe.gun()}
        probe.add(rows.length,MASK.BODY+(p.armed?MASK.GUN:0),fixture);
      }
      rows.push(row);
    }
  }
}
try{
  const ads={ads:true};
  test='standing';
  await step(22,[],'',ads);
  await step(16,['KeyC'],'',ads);
  await step(15,['KeyC','KeyW']);
  test='prone';
  await step(25,[],'KeyZ',ads);
  await step(21,['KeyW']);
  await step(28,[],'KeyZ');
  test='movement';
  for(const key of ['KeyA','KeyD','KeyS','KeyW'])await step(18,[key],'',ads);
  test='slide';
  await step(14,['KeyW','ShiftLeft']);await step(27,['KeyW'],'KeyC');
  test='jump';
  await step(18);await step(30,[],'Space');await step(8);
  for(const [height,depth] of [[1.42,1.62],[2.2968,2.3],[.91,.34]]){
    subject.spawn(0,1);observer.spawn(6,1);
    test='reset';
    const box=field.add(0,height/2,-depth/2,3,height,depth);
    await step(14);
    fixture={height,depth,width:3,ledge:0};
    test='edge'+height;
    await step(1,['KeyW'],'Space');await step(41);
    box.dead=true;fixture=null;
  }
  if(probe)probe.finish((i,m,labels)=>{
    const row=rows[i];
    row.floor=m.floor;
    row.hits=intersection(m,labels).filter(h=>!['hand','stock','mag'].includes(h.kind));
    if(m.fixture)row.inside=m.fixture.filter(v=>v[1]>0).map(v=>[labels[v[0]].label,v[2]]);
  });
}finally{
  probe?.close();roster.dispose();arena.dispose();disposeIdleWardrobe();disposeIdleV4();
}

const byClip={};
for(const row of rows){
  if(row.test==='reset')continue;
  const k=row.test.startsWith('edge')&&row.climb?row.test:row.clip;
  const m=byClip[k]??={frames:0,outside:0,max:0,rotation:0,body:0,inside:0};
  m.frames++;
  if(row.error>.25)m.outside++;
  if(row.error>m.max){m.max=row.error;m.phase=row.u;m.y=row.dy;m.z=row.dz}
  if(row.delta>m.rotation){m.rotation=row.delta;m.joint=row.bone}
  if(row.hits?.length)m.body++;
  if(row.inside?.length)m.inside++;
}
console.table(byClip);
const output={actor,primary,hz,sub,byClip,rows};
writeFileSync(dir+(options.tag||'physics')+'.json',JSON.stringify(output,null,2));
