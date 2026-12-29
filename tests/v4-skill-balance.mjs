// Deterministic headless matches. No user save, network, key events or GPU.
// Uses the same Mission, maps, AI, line of sight, ballistics, scoring,
// inventory and skills as the local game. Only the player's input is scripted.
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {appendFileSync} from 'node:fs';
import {join} from 'node:path';
import {performance} from 'node:perf_hooks';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {DirectionalLight,Vector3} from 'three';
import {Mission} from '../src/game.js';
import {normalize} from '../src/data.js';
import {operatorSkills} from '../src/operator-skills.js';
import {getV4} from '../src/v4/catalog.js';
import {FIELD_LAYOUT} from '../src/field-layout.js';
import {ZONE_HEIGHT,ZONE_RADIUS} from '../src/team-rules.js';
import {installOperators} from '../src/v4/bridge.js';
import {registerV4,disposeIdleV4,v4Stats} from '../src/v4/assets.js';
import {createV4Actor} from '../src/v4/actor.js';
import {disposeIdleWardrobe,wardrobeStats} from '../src/v4/wardrobe.js';

const screen={lights(g){g.sun=new DirectionalLight()},configure(){},clear(){}};
const audio={play(){},motor(){},atmosphere(){}};
const vec=()=>new Vector3(),dt=.02,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
const originalRandom=Math.random;
// Prevent the normal settlement path from ever reaching an account store.
Object.defineProperty(globalThis,'localStorage',{value:{getItem:()=>null,setItem(){},removeItem(){}},configurable:true});
function randomStream(seed){
  let v=seed|0;
  return ()=>{
    v=(v+0x6D2B79F5)|0;
    let t=Math.imul(v^(v>>>15),1|v);
    t=t+Math.imul(t^(t>>>7),61|t)^t;
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}
const bearing=(a,b)=>Math.atan2(a.x-b.x,a.z-b.z);
function visible(g,e,origin,ray){
  if(!(e.hp>0)||e.safety>0)return false;
  origin.copy(g.pos).y+=g.eye;
  ray.copy(e.pos).y+=1.19;
  if(g.smoke.blocks(origin,ray))return false;
  ray.sub(origin);
  const d=ray.length();
  return d>0&&!g.cover(origin,ray.multiplyScalar(1/d),d-.08);
}
function controller(g,seed,ability){
  const rng=randomStream(seed^0x635ad3);
  const heading=vec(),origin=vec(),ray=vec(),lastPosition=vec();
  let nextShot=0,target=null,lastAim=0,pitchError=0,yawError=0;
  const input={dx:0,dy:0,aim:false,fire:false,trigger:false,wheel:0,run:false,crouch:false,
    key(k){return k==='ShiftLeft'?this.run:k==='KeyC'?this.crouch:false},
    tap(k){return k==='KeyR'?this.reload:k==='KeyX'?this.cast:false},
    axis(k){return k==='KeyW'?this.forward:k==='KeyD'?this.right:0}};
  return frame=>{
    const d=g.director,skill=g.skill,site=g.sites[d.zone].pos;
    const dist=g.pos.distanceTo(site),time=g.time;
    // Sample the scene at 10 Hz. The bot perceives a fixed sight cone and
    // live equipment cues only. It never draws a bead through smoke or walls.
    if(frame%5===0||target?.hp<=0){
      const errorA=(rng()+rng()-1),errorB=(rng()+rng()-1);
      const half=Math.atan(Math.tan(g.camera.fov*Math.PI/360)*16/9);
      const detected=skill.id===7||skill.id===9;
      let best=Infinity,next=null;
      const aimYaw=g.yaw+g.drift;
      for(const e of d.units){
        const da=Math.abs(angle(bearing(g.pos,e.pos)-aimYaw));
        const cue=detected&&skill.contacts.some(c=>c.actor===e);
        if(da>half&&!cue||!visible(g,e,origin,ray))continue;
        const cost=g.pos.distanceTo(e.pos)*(1+da)*(target===e?.65:1);
        if(cost<best){best=cost;next=e}
      }
      if(next){
        if(next!==target)nextShot=time+.28+Math.abs(errorA)*.18;
        lastPosition.copy(next.pos);lastAim=time;
        const spread=.011+.19/Math.max(3,g.pos.distanceTo(next.pos));
        yawError=errorA*spread*2.6;pitchError=errorB*spread*2.75;
      }
      target=next;
    }
    if(!d.nav[d.zone].steer(g.pos,heading))heading.subVectors(site,g.pos).normalize();
    let desired=Math.atan2(-heading.x,-heading.z);
    let pitch=-.035,range=Infinity;
    if(target){
      range=g.pos.distanceTo(lastPosition);desired=bearing(g.pos,lastPosition)+yawError;
      pitch=Math.atan2(lastPosition.y+1.13-g.pos.y-g.eye,Math.max(.1,range))+pitchError;
    }else if((skill.id===11||skill.id===14)&&skill.contacts.length){
      // These two devices expose only bearing to the movement policy.
      desired=g.yaw+Math.round(skill.contacts[0].bearing*4/Math.PI)*Math.PI/4;
    }else if(g.hurtTime>.1&&Number.isFinite(g.hurtDir))desired=-g.hurtDir;
    else if(dist<4.5)desired=(time*.88+seed)%(2*Math.PI);
    const da=angle(desired-g.yaw-g.drift),dp=pitch-g.pitch-g.rise;
    const scale=g.profile.sensitivity*.0021*(1-g.ads*(g.gun.magnified?1-clamp(g.scopeFov/67,.115,.63):.35));
    input.dx=-clamp(da*.29,-.082,.082)/scale;
    input.dy=-clamp(dp*.29,-.05,.05)/scale;
    const walk=dist>3.6;
    const ux=-Math.sin(g.yaw)*heading.x-Math.cos(g.yaw)*heading.z;
    const uz=Math.cos(g.yaw)*heading.x-Math.sin(g.yaw)*heading.z;
    const axis=x=>Math.abs(x)>.4?Math.sign(x):0;
    const pause=target&&range>13&&time%3<1.73;
    input.forward=walk&&!pause?axis(ux):0;
    input.right=walk&&!pause?axis(uz):0;
    input.crouch=dist<8||!!pause;
    input.aim=!!target&&range>5;
    input.run=!target&&walk&&dist>9||input.aim&&range>24&&!walk;
    input.fire=!!target&&target.hp>0&&time>nextShot&&time-lastAim<.15&&Math.abs(da)<.12&&Math.abs(dp)<.12&&time%.71<.46;
    input.reload=!g.reload&&(g.ammo.ammo===0||(!target&&g.ammo.ammo<13));
    const use=[
      input.run&&walk, g.hp<85||d.allies.some(a=>a.hp>0&&a.hp<a.fleshMax&&a.pos.distanceTo(g.pos)<5),
      !!target||g.hurtTime>.1,!!target&&range<15,
      dist>6&&dist<17&&(!!target||g.hurtTime>.1),dist<9||range<18,
      g.reload>.01,dist<21||!!target,!!target||g.hurtTime>.1,
      input.aim&&range>=12&&g.state.speed<.18,input.crouch||input.aim&&range>24,
      dist<12||g.hurtTime>.1,g.hp<=g.maxHp-24,
      range<18||dist<9,dist<10||g.hurtTime>.1
    ];
    input.cast=ability&&skill.ready&&!g.respawn&&!g.protection&&frame%5===0&&use[skill.id];
    return input;
  };
}
const rounded=x=>Math.round(x*1e4)/1e4;
const roundFields=obj=>Object.fromEntries(Object.entries(obj).map(([k,x])=>[k,typeof x==='number'?rounded(x):x]));
async function match({seed,actor,map,level,seconds,modifiers,useV4}){
  const profile=normalize({mode:8,teamSize:4,level,quality:0,actor:Math.max(actor,0),map,primary:0,
    parts:[[0,0,0,0,3]],room:{destruction:false,penetration:false},sound:0,music:0});
  Math.random=randomStream(seed);
  const g=new Mission(screen,profile,audio);
  try{
    const d=g.director;
    const models=useV4?[g.body,...d.actors.map(e=>e.model)]:null;
    const loads=models?.map(m=>m.pending);
    if(models){
      await Promise.all(models.map(m=>m.ready));
      assert.equal(g.body.rig.entry.index,Math.max(actor,0));
      assert.ok(models.every(m=>m.rig&&m.weapon&&m.root.userData.v4&&!m.root.userData.assetError));
    }
    // Reapply the same opening AI state after model/cache allocation. Each
    // frame receives the same random stream in each paired role, so cosmetic
    // emissions on frame N cannot reorder rolls on frame N+1.
    Math.random=randomStream(seed^0x3421d);
    for(const e of d.actors)d.spawn(e,e.team?d.blue[e.id+1]:d.red[e.id]);
    g.duration=seconds;
    const adjustment=modifiers?.[actor];
    if(adjustment){
      g.skill.spec={...g.skill.spec,...adjustment};
      g.skill.cooldown=g.skill.spec.cooldown;
    }
    const script=controller(g,seed,actor>=0);
    const metrics={casts:0,active:0,effectiveDamage:0,received:0,healed:0,blocked:0,objective:0,contacts:0,
      near:0,mid:0,far:0,service:0,aiShots:0,interruptedThrows:0,diverted:0,emptySeconds:0};
    const onHit=g.markHit.bind(g),onHurt=g.hurt.bind(g),credit=g.duty.credit.bind(g.duty),activate=g.skill.start.bind(g.skill);
    g.skill.start=()=>{
      const windups=actor===3?d.units.filter(e=>e.throwAt!=null&&!e.thrown):[];
      const ok=activate();
      if(ok){
        metrics.casts++;
        metrics.interruptedThrows+=windups.filter(e=>e.throwAt==null&&!e.thrown).length;
      }
      return ok;
    };
    if(actor===13){
      const divert=g.skill.divert.bind(g.skill);
      g.skill.divert=(e,v)=>{
        const before=g.skill.lured.size;
        divert(e,v);
        if(g.skill.lured.size>before)metrics.diverted++;
      };
    }
    if(models){
      const launch=g.ballistics.launch.bind(g.ballistics);
      g.ballistics.launch=(p,dir,muzzle,...args)=>{
        if(args[4]){
          assert.ok(Number.isFinite(p.x+p.y+p.z+dir.x+dir.y+dir.z));
          metrics.aiShots++;
        }
        return launch(p,dir,muzzle,...args);
      };
    }
    g.markHit=(e,head,damage,...args)=>{
      metrics.effectiveDamage+=damage;
      const range=e.pos.distanceTo(g.pos);
      metrics[range<12?'near':range<25?'mid':'far']+=damage;
      onHit(e,head,damage,...args);
    };
    g.hurt=(...args)=>{
      const before=g.hp+g.armor;onHurt(...args);
      metrics.received+=Math.max(0,before-g.hp-g.armor);
    };
    g.duty.credit=(kind,amount=1)=>{
      if(kind==='heal')metrics.healed+=amount;
      else if(kind==='block')metrics.blocked+=amount;
      else if(['identify','track','range'].includes(kind))metrics.contacts+=amount;
      else metrics.service+=amount;
      credit(kind,amount);
    };
    for(let frame=0;frame<=seconds/dt&&!g.end;frame++){
      const prior=d.points[1],site=g.sites[d.zone].pos;
      Math.random=randomStream(seed^Math.imul(frame+1,0x9e3779b1));
      g.simulate(dt,script(frame));
      // Settle requested distance changes between fixed slices. No NPC
      // fires from a missing rig or an asynchronous placeholder.
      if(models)for(let j=0;j<models.length;j++)if(models[j].pending!==loads[j]){
        loads[j]=models[j].pending;await loads[j];
        assert.ok(models[j].rig&&!models[j].root.userData.assetError);
      }
      if(g.skill.ttl>0)metrics.active+=dt;
      else if(g.skill.depleted&&!g.respawn)metrics.emptySeconds+=dt;
      if(g.hp>0&&!g.respawn&&Math.hypot(g.pos.x-site.x,g.pos.z-site.z)<ZONE_RADIUS&&Math.abs(g.pos.y-site.y)<=ZONE_HEIGHT){
        metrics.objective+=Math.max(0,d.points[1]-prior);
      }
    }
    assert.ok(g.end,'hardpoint must end under the real scorer');
    assert.ok(Object.values(metrics).every(x=>Number.isFinite(x)&&x>=0));
    assert.ok(metrics.active<=g.time+.001);
    if(actor<0)assert.equal(metrics.casts,0);
    return roundFields({actor,map,level,seed,...metrics,...{kills:g.stats.kills,deaths:g.stats.deaths,shots:g.stats.shots,
      win:+g.end.win,draw:+(Math.floor(d.points[1]+1e-8)===Math.floor(d.points[0]+1e-8)),blue:d.points[1],red:d.points[0],
      time:g.time,coverage:100*metrics.active/g.time,score:d.points[1]-d.points[0]}});
  }finally{
    g.dispose();Math.random=originalRandom;
    if(useV4){
      assert.equal(v4Stats().refs,0,'actor assets leaked');
      assert.equal(wardrobeStats().refs,0,'wardrobe refs leaked');
    }
  }
}
function summary(rows){
  const result=[];
  const ids=[...new Set(rows.map(r=>r.actor))];
  for(const id of ids){
    const trials=rows.filter(r=>r.actor===id);
    const mean=k=>rounded(trials.reduce((a,r)=>a+r[k],0)/trials.length);
    result.push({id,outfit:id<0?'control':getV4(id).id,name:id<0?'禁用技能':operatorSkills[id].name,n:trials.length,
      win:rounded(mean('win')*100),score:mean('score'),damage:mean('effectiveDamage'),healed:mean('healed'),
      blocked:mean('blocked'),capture:mean('objective'),uptime:mean('coverage'),casts:mean('casts'),
      contacts:mean('contacts'),service:mean('service')});
  }
  return result;
}
const option=(k,d)=>process.argv.find(x=>x.startsWith('--'+k+'='))?.slice(k.length+3)??d;
const list=(k,d)=>option(k,d).split(',').map(Number);
const maps=list('maps','4,5,3'),ids=list('actors','-1,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14');
const repeats=Number(option('repeats','8')),seedStart=Number(option('seed','11225'));
const levels=list('levels',option('level','3')),useV4=process.argv.includes('--v4');
const seconds=Number(option('seconds','135')),label=option('name','pilot'),modifiers=JSON.parse(option('modify','{}'));
assert.ok(/^[a-z0-9_-]+$/i.test(label));
assert.ok(maps.every(k=>FIELD_LAYOUT[k])&&ids.every(k=>k===-1||operatorSkills[k]));
assert.ok(levels.every(x=>Number.isInteger(x)&&x>=0&&x<=4));
assert.ok(seconds>0&&seconds<=480&&repeats>=1&&repeats<=256);
// The legacy headless NPC fallback intentionally varies its breathing/gait
// phase by construction order. A fresh module graph per role keeps both the
// initial muzzle transforms and encounter order identical in paired runs.
// Each worker owns its module graph and state. The coordinator alone writes
// the output. Each cohort's seed order is independent of worker scheduling.
function runActor(config,record){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:config});
    const results=[];
    worker.on('message',row=>{results.push(row);record(row)});
    worker.once('error',reject);
    worker.once('exit',code=>code?reject(Error('Match worker failed '+code)):resolve(results));
  });
}
if(!isMainThread){
  const {actor,maps,seedStart,repeats,levels,seconds,modifiers,useV4}=workerData;
  if(useV4){
    const root=process.env.RIFTLINE_SKILL_LOD||'assets/v4';
    for(const lod of ['near','mid','far'])registerV4(lod,async()=>{
      const b=await readFile(join(root,lod+'.glb'));
      return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
    });
    installOperators(createV4Actor);
  }
  for(let n=0;n<repeats;n++)for(const map of maps)for(const [i,level] of levels.entries()){
    const seed=seedStart+n*101+map*7919+i*1000003;
    parentPort.postMessage(await match({seed,actor,map,level,seconds,modifiers,useV4}));
  }
  if(useV4){disposeIdleWardrobe();disposeIdleV4();assert.equal(v4Stats().bytes,0)}
}else{
  const out='tests/v4-output/skills/'+label;
  await mkdir('tests/v4-output/skills',{recursive:true});
  const workers=Number(option('workers','1'));
  assert.ok(Number.isInteger(workers)&&workers>=1&&workers<=3);
  if(workers>1)assert.equal(new Set(ids).size,ids.length);
  const settings={maps,ids,dt,repeats,seedStart,levels,useV4,seconds,modifiers,workers,weapon:'AR-31 + 3×',mode:'4v4 hardpoint',
    definitions:operatorSkills.map(s=>({...s,...modifiers[s.id]}))};
  await writeFile(out+'.settings.json',JSON.stringify(settings,null,2));
  await writeFile(out+'.jsonl','');
  const t0=performance.now(),rows=[];
  let index=0;
  async function nextCohort(){
    while(index<ids.length){
      const actor=ids[index++];
      const trials=await runActor({actor,maps,seedStart,repeats,levels,seconds,modifiers,useV4},
        row=>appendFileSync(out+'.jsonl',JSON.stringify(row)+'\n'));
      assert.equal(trials.length,repeats*maps.length*levels.length);
      const same=rows.filter(r=>r.actor===actor);
      if(same.length)assert.deepEqual(trials,same.slice(0,trials.length),'repeatability');
      rows.push(...trials);
      console.log(label,'actor',actor,'rows',rows.length,'seconds',rounded((performance.now()-t0)/1000));
    }
  }
  await Promise.all(Array.from({length:workers},nextCohort));
  const results=summary(rows.sort((a,b)=>a.actor-b.actor));
  await writeFile(out+'.summary.json',JSON.stringify(results,null,2));
  console.table(results);
}
