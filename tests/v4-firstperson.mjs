// Actual viewmodels, including the active finger and sleeve morph targets.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {PerspectiveCamera,Raycaster,Scene,Vector3} from 'three';
import {createArms} from '../src/op-arms.js';
import {createLegs} from '../src/op-rig.js';
import {Melee,meleeWeapons} from '../src/melee.js';
import {weapons,gunCacheStats} from '../src/op-weapons.js';
import {setOperatorQuality,gearTier} from '../src/op-quality.js';
import {V4_LIST} from '../src/v4/catalog.js';
import {viewKit,viewGeometryStats} from '../src/v4/firstperson.js';

const dir='tests/v4-output/firstperson';
await mkdir(dir,{recursive:true});
const summary={weapons:weapons.length,suits:V4_LIST.length,fullMatrixAt:3,perKit:[],fails:[],
  states:0,rays:0,meleeStates:0,legStates:0,compatibility:0,extraLoadouts:0,
  worstContactMm:0,worstForearmMm:0,worstCuffMm:0,rotaryRadiusPx:Infinity,rotarySamples:0};
const check=(value,code,...info)=>{
  if(!value&&summary.fails.length<150)summary.fails.push([code,...info]);
};
const seen=new WeakSet();
function geometry(g,nBones=0){
  if(seen.has(g))return;
  seen.add(g);
  for(const a of [...Object.values(g.attributes),...Object.values(g.morphAttributes).flat()]){
    assert.ok(a.array.every(Number.isFinite),g.name+' geometry');
    assert.equal(a.count,g.attributes.position.count,g.name+' attribute count');
  }
  assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
  if(nBones){
    const {skinWeight:w,skinIndex:index}=g.attributes;
    assert.ok(index.array.every(i=>i<nBones));
    for(let j=0;j<w.count;j++){
      const sum=w.getX(j)+w.getY(j)+w.getZ(j)+w.getW(j);
      assert.ok(Math.abs(sum-1)<1e-5,'skin weights');
    }
  }
}
const joint=new Vector3(),target=new Vector3(),world=new Scene(),scene=new Scene();
const ray=new Raycaster(new Vector3(),new Vector3(0,0,-1),.012,1.66);
const handCam=new PerspectiveCamera(60,16/9,.012,5);
function grip(arm,run,w,phase){
  arm.root.updateMatrixWorld(true);summary.states++;
  for(const h of arm.root.children.slice(0,2)){
    const d=h.userData,cuff=h.children[0];
    const error=target.copy(d.wrist).applyQuaternion(h.quaternion).add(d.contact).distanceTo(h.position);
    const socket=joint.setFromMatrixPosition(h.matrixWorld).distanceTo(target.setFromMatrixPosition(cuff.matrixWorld));
    const forearm=Math.abs(joint.distanceTo(d.elbow)-.27);
    summary.worstContactMm=Math.max(summary.worstContactMm,error*1000);
    summary.worstCuffMm=Math.max(summary.worstCuffMm,socket*1000);
    summary.worstForearmMm=Math.max(summary.worstForearmMm,forearm*1000);
    check(error+socket+forearm<1e-5,'grip',run.id,w.id,phase,error,socket,forearm);
    check(h.matrixWorld.elements.every(Number.isFinite)&&cuff.matrixWorld.elements.every(Number.isFinite),'matrix',run.id,w.id);
    check(h.morphTargetInfluences.every(v=>v>=-1e-5&&v<1.00001)&&cuff.morphTargetInfluences.every(Number.isFinite),'morph',run.id,w.id);
  }
  check(arm.muzzle.toArray().every(Number.isFinite)&&Math.abs(arm.boreDir.length()-1)<1e-6,'muzzle',run.id,w.id);
  if(phase==='ads'&&arm.root.visible){
    const hits=ray.intersectObjects(arm.root.children.slice(0,2),true);
    summary.rays++;run.rays++;
    check(!hits.length,'blocked',run.id,w.id,hits[0]?.object.name);
  }
  if(w.rotary&&(phase==='ads'||phase==='hip')){
    for(const hand of arm.root.children.slice(0,2))for(const mesh of [hand,hand.children[0]]){
      for(let j=0;j<mesh.geometry.attributes.position.count;j++){
        mesh.getVertexPosition(j,joint);joint.applyMatrix4(mesh.matrixWorld);
        if(joint.z>-.012)continue;
        joint.project(handCam);
        summary.rotaryRadiusPx=Math.min(summary.rotaryRadiusPx,Math.hypot(joint.x*960,joint.y*540));
        summary.rotarySamples++;
      }
    }
  }
}
const risky=[0,3,5,7,14,17,26,27,28,33,43,44,47,59,84,87,98,105,110,111,
  112,113,114,115,116,117,118,119,129,133,141,149,151,161];
const stock=[0,0,0,0,0],custom=[2,2,3,1,3],vertical=[1,3,1,2,1];
function checkGun(w,kit,arm,run,basic=false){
  arm.set(w.id,w.id%8,kit);
  const [left,,gun]=arm.root.children;
  assert.equal(gun.name,w.name);
  assert.notEqual(left.material,gun.children[0].material);
  assert.equal(left.material.userData.gear.gearSkin.value,0);
  if(basic){summary.compatibility++;run.weapons++}
  else {summary.extraLoadouts++;run.loadouts++}
  for(const phase of ['hip','ads',.184,.27,.51,.644,.836,.93,'inspect']){
    arm.update(1/60,{time:45,ads:phase==='ads'?1:0,reload:Number.isFinite(phase)?phase:0,
      inspect:phase==='inspect'?.41:0,ammo:0,stock:120});
    grip(arm,run,w,phase);
  }
}
function inspect(a,m,l,run,k){
  const [left,right]=a.root.children;
  for(const [i,hand] of [left,right].entries()){
    const sleeve=hand.children[0],part=m.hands.limbs[i];
    for(const n of [sleeve,part.arm,hand,part.hand]){
      geometry(n.geometry);assert.equal(n.material.userData.viewKit,run.id);
      assert.equal(n.material.userData.gear.viewGlove.value.getHex(),k.Gloves);
    }
    assert.equal(sleeve.geometry,part.arm.geometry);
    assert.equal(sleeve.geometry.userData.kit,run.id);
    assert.equal(sleeve.geometry.userData.watch??null,i?null:k.watch??null);
    assert.equal(sleeve.geometry.userData.terminal??null,i?null:k.terminal??null);
    assert.equal(sleeve.geometry.userData.bracer,k.bracer);
  }
  const lower=l.root.children[0];
  geometry(lower.geometry,lower.skeleton.bones.length);
  assert.equal(lower.geometry.userData.kit,run.id);
  const slots=viewGeometryStats().filter(u=>u.key.endsWith('/'+run.id+'/'+gearTier()));
  assert.equal(slots.length,2);
  assert.equal(slots.find(u=>u.key.startsWith('sleeves/')).users,2);
  assert.equal(slots.find(u=>u.key.startsWith('legs/')).users,1);
  run.meshCounts[gearTier()]=slots;
  for(const motion of meleeWeapons){
    m.reset();m.equip(motion.id);m.update(.82,{});
    m.attack(motion.id%2===1);
    for(let i=0;i<=12;i++){
      m.update(.05,{time:.05*i,speed:i/12});m.root.updateMatrixWorld(true);
      m.root.traverse(n=>assert.ok(n.matrixWorld.elements.every(Number.isFinite)));
      summary.meleeStates++;
    }
  }
  m.reset();
  for(let i=0;i<=52;i++){
    const t=i/52;
    for(const s of [{pitch:-1.49,speed:1,forward:1},{pitch:-.79,speed:.55,strafe:-1,crouch:t},
      {pitch:-.21,slide:1},{pitch:-.83,air:1},{pitch:-1.5,prone:t,crawlCycle:t*6.28},
      {pitch:-1.2,climb:t,vault:1,grabHeight:-.1,grabDistance:.38}]){
      l.update(.016,s);l.root.updateMatrixWorld(true);
      for(const b of lower.skeleton.bones)assert.ok(b.matrixWorld.elements.every(Number.isFinite));
      for(let v=0;v<lower.geometry.attributes.position.count;v+=137){
        lower.getVertexPosition(v,joint);
        assert.ok(Number.isFinite(joint.lengthSq()));
      }
      summary.legStates++;
      if(s.climb){
        m.update(.016,s);m.root.updateMatrixWorld(true);
        m.root.traverse(n=>assert.ok(n.matrixWorld.elements.every(Number.isFinite)));
        summary.meleeStates++;
      }
    }
  }
}

const start=performance.now();
const sample=process.argv.includes('--sample');
summary.risky=risky;summary.extraRequests=[custom,vertical];
const crew=sample?V4_LIST.filter(v=>['M01','OP12','OP05','OP10'].includes(v.id)):V4_LIST;
for(const {id,index:actor} of crew){
  const p={actor,suit:actor%8,vest:actor%5,melee:3},k=viewKit(p);
  const a=createArms(scene,p),m=new Melee(scene,p),l=createLegs(world,p);
  const run={id,weapons:0,rays:0,loadouts:0,meshCounts:[]};
  summary.perKit.push(run);
  try{
    for(const q of [3,0,5]){
      setOperatorQuality(q);
      inspect(a,m,l,run,k);
      if(q===3)for(const w of weapons)checkGun(w,stock,a,run,true);
      for(const i of risky)checkGun(weapons[i],q===0?stock:q===3?custom:vertical,a,run);
    }
    assert.equal(run.weapons,weapons.length);
    console.log(id,run.weapons,run.loadouts,run.rays);
  }finally{
    a.dispose();l.dispose();
    assert.equal(viewGeometryStats().length,2);
    m.dispose();
    assert.equal(viewGeometryStats().length,0);
    assert.equal(scene.children.length+world.children.length,0);
    assert.equal(gunCacheStats().active,0);
  }
}
setOperatorQuality(1);
await Promise.resolve();
summary.elapsedSeconds=(performance.now()-start)*.001;
summary.suits=crew.length;
summary.postDispose={view:viewGeometryStats(),gun:gunCacheStats()};
check(summary.rotaryRadiusPx>180,'rotary reticle',summary.rotaryRadiusPx);
console.log({...summary,perKit:summary.perKit.length});
await writeFile(dir+'/'+(sample?'sample':'matrix')+'.json',JSON.stringify(summary,null,2));
assert.equal(summary.compatibility,crew.length*weapons.length);
assert.deepEqual(summary.fails,[]);
