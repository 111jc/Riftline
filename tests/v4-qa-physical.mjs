// In-game (no named clip) control probes. No projectile or damage simulation.
// A model-space gun can be deliberately raised by the game's floor constraint.
// Test that difference separately from a sight offset or incorrect shot socket.
import {Vector3,Scene} from 'three';
import {setOperatorQuality} from '../src/op-quality.js';
import {gunCacheStats} from '../src/op-weapons.js';
import {meleeWeapons} from '../src/melee-data.js';
import {options,select,ledger,provenance,runtime,describe,save,csv,round,weapons,visible} from './v4-qa-lib.mjs';
import {inspectGun,skeletal} from './v4-qa-observe.mjs';
const {check,warn,errors,warnings,finish}=ledger();
const {V4_LIST,createV4Actor,disposeIdleV4,v4Stats}=await runtime();
const {disposeIdleWardrobe,wardrobeStats}=await import('../src/v4/wardrobe.js');
const actors=select(V4_LIST,'id',options.actors),guns=select(weapons,'id',options.guns);
const scene=new Scene(),rows=[],groundRows=[],attacks=[],throws=[];
const report={provenance:provenance(),actors:actors.map(x=>x.id),guns:guns.length,errors,warnings};
setOperatorQuality(3);
const states=[
  ['stand',0,0,0,0],['leanL',1,0,-1,.15],['leanR',1,0,1,-.11],['prone',0,1,0,0],
  ['lookUp',0,0,0,1.31],['lookDown',0,0,0,-1.35],['crouchDown',1,0,0,-1.07],
  ['proneDown',0,1,0,-1.27],['proneFine',0,1,0,-.33],['proneUp',0,1,0,.72]
];
const q=new Vector3(),expected=new Vector3();
function floorY(gun,level){
  let min=Infinity,part='',count=0;
  gun.traverseVisible(n=>{
    if(!n.isMesh||n.name==='Spent magazine')return;
    const v=n.geometry.attributes.position,a=v.array,m=n.matrixWorld.elements;
    const x=m[1],y=m[5],z=m[9],dy=m[13]-level;
    if(v.isInterleavedBufferAttribute||v.itemSize!==3||v.normalized)throw Error('Non-float gun attribute '+n.name);
    count+=v.count;
    for(let i=0;i<a.length;i+=3){
      const h=x*a[i]+y*a[i+1]+z*a[i+2]+dy;
      if(h<min){min=h;part=n.name;}
    }
  });
  return {min:round(min*1000),part,count};
}
function apply(model,t,s){
  model.update(t,s);model.root.updateMatrixWorld(true);
  return model.metrics();
}
function file(){save('physical.json',report,true);csv('physical.csv',rows);csv('dropped.csv',groundRows);csv('melee.csv',attacks);csv('throws.csv',throws)}

for(const e of actors){
  const actor=e.id,level=1.45+e.index*.054,yaw=.371+e.index*.337;
  const model=createV4Actor(scene,{actor:e.index},0,0,null,{lod:'near'});await model.ready;
  model.root.position.set(-2.08+e.index*.13,level,3.175);model.root.rotation.y=yaw;
  const common={time:1.2,melee:-1,physical:true,armed:true,travel:0,speed:0,lean:0,aiming:true,ads:1,grounded:true,
    crouch:0,prone:0,aimPitch:0,groundAt:()=>level};
  try{
    for(const spec of guns){
      model.setWeapon(spec.id,0,null);
      for(const [pose,crouch,prone,lean,aimPitch] of states){
        model.resetGait();
        const m=apply(model,0,{...common,crouch,prone,lean,aimPitch});
        const bones=skeletal(model),r=inspectGun(model);
        const mu=(m.muzzle[1]-level)*1000;
        const low=floorY(model.rig.gun,level);
        const c=Math.cos(aimPitch);
        expected.set(-Math.sin(yaw)*c,Math.sin(aimPitch),-Math.cos(yaw)*c);
        const d=round(q.fromArray(m.direction).angleTo(expected)*180/Math.PI,6);
        const limit=round(m.groundLimit||0,6),lift=round((m.groundLift||0)*1000);
        const row={actor,id:spec.id,name:spec.name,pose,clip:model.pose.name,aimPitch,lean,prone,crouch,
          muzzle:round(mu),muzzleError:r.muzzleError,minGun:low.min,part:low.part,vertices:low.count,angle:d,
          limit,lift,unexplained:round(Math.abs(d-limit),6),wristL:bones.wristL,wristR:bones.wristR,
          ikL:r.targetErrorL,ikR:r.targetErrorR};
        rows.push(row);
        check(m.visible&&m.armed&&m.id===spec.id&&!m.dropped&&r.muzzleError!=null&&r.muzzleError<.05&&d!=null,
          'in-game gun state',actor,spec.id,pose,row);
      }
      model.resetGait();apply(model,0,common);
      let lowest=Infinity,last,held=0;
      for(const phase of [.01,.25,.63,.81,.924,1]){
        const m=apply(model,.016,{...common,death:phase});
        last=floorY(model.rig.gun,level);
        if(!m.dropped||m.armed||!m.visible)held++;
        lowest=Math.min(lowest,last.min);
      }
      const tail={actor,id:spec.id,name:spec.name,lowest:round(lowest),landed:last.min,part:last.part,held};groundRows.push(tail);
      check(!held&&last.min!=null,'death weapon',tail);
      model.resetGait();const again=apply(model,0,common);
      check(!again.dropped&&again.armed,'respawn gun',actor,spec.id);
    }

    for(const tool of meleeWeapons)for(const heavy of [false,true]){
      model.resetGait();model.setMelee(tool.id);
      let peak=0,turn=0,frames=0,visibleTools=0;
      for(let i=0;i<=12;i++){
        const m=apply(model,1/60,{...common,melee:tool.id,meleeHeavy:heavy,meleeSide:heavy?1:-1,
          meleeProgress:i/12,aiming:false,ads:0,armed:false});
        const count=model.rig.body.children.filter(n=>n.userData.v4Weapon&&n.visible).length;
        const bones=skeletal(model);
        peak=Math.max(peak,bones.maxLength);turn=Math.max(turn,bones.wristR,bones.wristL);
        visibleTools=Math.max(count,visibleTools);frames++;
        check(!m.armed&&!model.rig.gun.visible&&count===(tool.id===0?0:tool.id===7?2:1),'weapon after melee',actor,tool.id,count);
        check(m.muzzle.every(Number.isFinite),'nonfinite melee',actor,tool.id,i);
      }
      attacks.push({actor,id:tool.id,name:tool.name,heavy,frames,peak,turn,visibleTools});
    }
    model.setMelee(-1);
    for(const type of ['frag','charge','smoke']){
      model.resetGait();
      let released=0;
      for(const u of [.02,.25,.51,.5379,.538,.54,.65,.98]){
        const m=apply(model,1/60,{...common,throwProgress:u,throwType:type});
        const pose=model.pose;
        if(pose.release)released++;
        const frag=visible(model.rig.body.getObjectByName('GrenadeProp'));
        const others=model.rig.bones.Grenade.children.filter(visible).length;
        const n=+frag+others,expected=u<.538?1:0;
        throws.push({actor,type,u,release:pose.release,held:pose.grenadeHeld,frag,others,weapon:m.visible});
        check(n===expected&&!m.visible&&pose.grenadeHeld===!!expected&&pose.release===(u===.538),
          'physical grenade',actor,type,u,n,m.visible,pose.release);
      }
      check(released===1,'release count',actor,type,released);
    }
  }finally{model.dispose()}
  await Promise.resolve();
  check(!scene.children.length&&!v4Stats().refs&&!wardrobeStats().refs&&!gunCacheStats().active,'dangling resources',actor);
  console.log(actor,rows.length,'aim tests',errors.length,'errors');
}

disposeIdleWardrobe();disposeIdleV4();
report.aim=Object.fromEntries(['muzzle','muzzleError','minGun','angle','limit','lift','unexplained','wristL','wristR','ikL','ikR'].map(k=>[k,describe(rows.map(r=>r[k]))]));
report.counts={aim:rows.length,belowMuzzle:rows.filter(r=>r.muzzle<-1).length,belowGun:rows.filter(r=>r.minGun<-3).length,
  limited:rows.filter(r=>r.limit>.05).length,lifted:rows.filter(r=>r.lift>.1).length,
  unexpectedAim:rows.filter(r=>r.unexplained>.05).length,dropped:groundRows.length,melee:attacks.length,throws:throws.length,
  outsideGround:groundRows.filter(r=>r.landed<2||r.landed>10).length};
report.land=describe(groundRows.map(r=>r.landed));report.swing=describe(attacks.map(a=>a.turn));
warn(!report.counts.belowMuzzle,'muzzles underground',report.counts.belowMuzzle);
warn(!report.counts.belowGun,'gun surface below 3mm',report.counts.belowGun);
warn(!report.counts.unexpectedAim,'unexplained aim angle',report.counts.unexpectedAim);
warn(!report.counts.outsideGround,'dropped gun clearance',report.counts.outsideGround);
console.log(report.counts,report.aim,report.land,report.swing);
file();finish();

