// Full gun/outfit matrix. --control restricts a preliminary fit check to M01 + raw source animation.
// node tests/v4-qa-guns.mjs [--actors=M01] [--guns=43,111] [--quick] [--deliver]
import '../tools/v4/node-assets.mjs';
import {Scene,Group} from 'three';
import {gzipSync} from 'node:zlib';
import {V4_LIST} from '../src/v4/catalog.js';
import {ACTION} from '../src/v4/motion-actions.js';
import {bindMotion} from '../src/v4/motion-sampler.js';
import {createWeapon} from '../src/v4/weapon.js';
import {loadV4,releaseV4,cloneV4,disposeIdleV4,v4Stats} from '../src/v4/assets.js';
import {normalizeAttachments} from '../src/attachments.js';
import {gunCacheStats} from '../src/op-weapons.js';
import {setOperatorQuality} from '../src/op-quality.js';
import {options,select,runtime,sourceGLB,save,csv,provenance,ledger,checkLists,weapons,write,riskIds,alternateKits,poseState,round,describe,top,range} from './v4-qa-lib.mjs';
import {inspectGun,receiverFrame,jointDrift,validateFrame,bindingSummary,intersection,contacts,mergeHits,skeletal} from './v4-qa-observe.mjs';
import {SurfaceProbe,MASK} from './v4-qa-scan.mjs';
const lod=options.lod||'near',report={provenance:provenance(),lod,mode:options.control?'Raw V4 M01, live gameplay weapon module':'Live createV4Actor',runs:[],errors:[],warnings:[]};
const {check,warn,errors,warnings,finish}=ledger();checkLists(check);
if(options.uncorrected){
  if(!process.execArgv.some(v=>v.includes('v4-qa-candidate.mjs')))throw Error('Pass --import ./tests/v4-qa-candidate.mjs before this script');
  report.mode='Live createV4Actor with generated finger table disabled (A/B control only)';
}else if(process.env.V4_FINGER_TABLE&&process.execArgv.some(v=>v.includes('v4-qa-candidate.mjs'))){
  report.mode='Isolated trial, candidate: '+process.env.V4_FINGER_TABLE;
}
report.errors=errors;report.warnings=warnings;
const actors=select(V4_LIST,'id',options.control?'M01':options.actors),selection=select(weapons,'id',options.guns);
const combos=[],intersections=[],grips=[];
const rt=options.control?null:await runtime();
setOperatorQuality(Number(options.quality||3));
async function baseline(scene,e){
  const template=await loadV4('M01',lod),body=cloneV4(template),root=new Group(),axis=new Group();
  scene.add(root);root.add(axis);axis.rotation.y=Math.PI;axis.add(body);
  const bones={};body.traverse(n=>{if(n.isBone)bones[n.name]=n;if(n.isMesh&&/^(Carbine|Grenade)/.test(n.name))n.visible=false});
  const rig={root,body,bones,entry:e,lod,animations:template.animations};
  const motion=bindMotion(rig),gun=createWeapon(rig);
  const model={root,rig,setWeapon:gun.setWeapon,getMuzzle:gun.getMuzzle,metrics:gun.metrics,dispose(){
    gun.dispose();body.getObjectByName('Yoke').skeleton.dispose();root.removeFromParent();releaseV4('M01',lod);
  },update(dt,state){
    gun.restore();motion.resetBind();motion.sample(state.clip,state.phase);
    model.pose={...ACTION[state.clip],phase:state.phase};
    gun.update(dt,state,model.pose);
  }};
  return model;
}
const baselinePoses=[['Rifle_Aim',.31],['Rifle_Aim',.72],['Rifle_Run',.26],['Rifle_Crouch',.9],['Rifle_Fire',.15]];
const dynamicPoses=[['Rifle_WalkLeft',.63],['Rifle_RunBack',.53],['Rifle_Slide',.8],['Rifle_Jump',.39],
  ['Rifle_LeanRight',.5],['Rifle_Pitch',.66],['Rifle_Prone',.98],['Rifle_Crawl',.41],
  ...[.1,.23,.31,.46,.56,.7,.83,.94,1].map(p=>['Reload',p]),... [.135,.255,.375,.65,.77].map(p=>['Rifle_Fire',p])];

for(const entry of actors){
  const start=performance.now(),actor=entry.id,scene=new Scene();
  const model=options.control?await baseline(scene,entry):rt.createV4Actor(scene,{actor:entry.index},0,0,null,{lod,autoLOD:false});
  await model.ready;
  const probe=new SurfaceProbe(model),rows=[],events=new Map(),details=[],byIndex=[];
  const gunLog={actor,combos:0,total:0,parts:0,pairs:0,watch:0};
  try{
    for(const spec of selection){
      const id=spec.id,risk=riskIds.includes(id)||options.risk==='all';
      const variants=options.allgrips?[null,[0,1,0,0,0],[0,2,0,0,0],[0,3,0,0,0]]:
        [null,...(!options.quick&&risk&&!options.control?alternateKits:[])];
      const used=new Set();
      for(const kit of variants){
        const normalized=normalizeAttachments(spec,kit),partCode=normalized.join('');
        if(used.has(partCode))continue;
        used.add(partCode);
        const skin=kit?(id+used.size)%7+1:0;
        model.setWeapon(id,skin,kit);
        model.update(0,{clip:'Rifle_Aim',phase:.31,armed:true,melee:-1});
        model.root.updateMatrixWorld(true);
        const bindings=bindingSummary(model);
        check(model.rig.gunRig?.spec?.id===id&&model.rig.gun?.name===spec.name,'wrong weapon mesh',actor,id);
        check(model.rig.gun.userData.attachments?.join('')===partCode,'wrong attachments',actor,id,partCode);
        probe.gun();
        gunLog.parts+=!!kit;
        const poses=options.quick?baselinePoses.slice(0,1):[...baselinePoses,...(risk&&!options.control?dynamicPoses:[])];
        let first;
        for(const [clip,phase] of poses){
          const state=poseState(ACTION[clip],phase,clip==='Reload'?{ammo:0,stock:24}:{});
          model.update(0,state);model.root.updateMatrixWorld(true);
          const validation=validateFrame(model,bindings),snap=inspectGun(model,{rim:!first}),bones=skeletal(model);
          check(!validation.bad&&validation.maxQuaternionError<.002,'bad pose',actor,id,clip,phase,validation);
          check(snap.id===id&&snap.meshName===spec.name&&snap.visible,'missing mesh',actor,id,clip,phase);
          check(snap.muzzleError!=null&&snap.muzzleError<.1&&snap.axisError!=null&&snap.axisError<.02,'muzzle deviation',actor,id,clip,phase,snap.muzzleError,snap.axisError);
          check(Math.max(snap.wristReadbackL,snap.wristReadbackR)<.1,'wrist readback mismatch',actor,id,clip,phase);
          first??=snap;
          const {localL,localR,...metrics}=snap;
          const row={actor,id,clip,phase,skin,...metrics,...bones};
          if(clip==='Rifle_Aim'){
            const l=jointDrift(first,snap,'L'),r=jointDrift(first,snap,'R');
            row.sameGrip=Math.max(l.wrist,l.digits,r.wrist,r.digits);
            check(row.sameGrip<.5,'drift in fixed grip',actor,id,clip,phase,row.sameGrip);
            check(snap.aimAngle<12,'wrong forward',actor,id,clip,phase,snap.aimAngle);
          }
          rows.push(row);details.push({localL,localR,receiver:receiverFrame(model)});
          probe.add(rows.length-1,MASK.BODY|MASK.GUN|MASK.CONTACT|MASK.FINGERS|(options.dense?MASK.DENSE:0));
        }
      }
    }

    probe.finish((idx,surface,labels)=>{
      const row=rows[idx],spec=weapons[row.id],hits=intersection(surface,labels,details[idx].receiver);
      Object.assign(row,contacts(surface,hits,spec.proto===5));
      const {actor,clip,phase,id,parts}=row;
      mergeHits(events,{actor,clip,phase,id,parts},hits);
      for(const group of ['hand','mag','palms','stock','face','weapon','self','equipment','boots']){
        row[group]=round(hits.filter(x=>x.kind===group).reduce((s,t)=>s+t.len,0));
      }
      row.pairs=surface.pairs;gunLog.pairs+=surface.pairs;gunLog.total++;
      details[idx].hits=hits;
      details[idx].finger=surface.finger.map(([s,f,n,j,lo,hi])=>({side:s?'L':'R',name:['index','thumb','middle','ring','pinky'][f],segment:n+1,
        part:labels[j].type+'/'+labels[j].label,lo,hi}));
      for(const side of ['R','L']){
        const overlap=details[idx].finger.filter(x=>x.side===side);
        row['crossedDigits'+side]=new Set(overlap.map(x=>x.name)).size;
        row['maxSpan'+side]=round(Math.max(0,...overlap.map(x=>x.hi-x.lo)));
      }
      const strict=clip==='Rifle_Aim';
      if(strict){
        check(row.gripL!=null&&row.gripR!=null,'no grip probe',actor,id,parts,phase);
        warn(row.gripL<5&&row.gripR<5,'grip gap >5 mm',actor,id,parts,phase,row.gripL,row.gripR);
        warn(row.indexR<18,'trigger finger >18mm from gun',actor,id,parts,phase,row.indexR);
        warn(Math.max(row.targetErrorL,row.targetErrorR)<2,'IK target >2mm',actor,id,parts,phase,row.targetErrorL,row.targetErrorR);
      }
      if(strict&&phase===.31&&parts==='00000')byIndex.push(row);
    });
    gunLog.combos=byIndex.length;
    check(byIndex.length===selection.length&&new Set(byIndex.map(x=>x.id)).size===selection.length,'not every selected gun ran',actor);
    const hitRows=[...events.values()].sort((a,b)=>b.peak-a.peak);
    const strict=rows.filter(r=>r.clip==='Rifle_Aim');
    for(const key of ['muzzleError','axisError','targetErrorL','targetErrorR','gripL','gripR','indexR','nearR','nearL','wristL','wristR','stockBody','face','self','equipment','weapon','hand','mag','sameGrip']){
      gunLog[key]=describe(strict.map(x=>x[key]));
    }
    gunLog.allMuzzleErrors=describe(rows.map(x=>x.muzzleError));
    gunLog.ports=[...new Set(rows.filter(x=>x.id===111&&x.parts==='00000').map(x=>x.port))].sort();
    if(!options.quick&&!options.control&&selection.some(s=>s.id===111))check(gunLog.ports.length===6,'not all rotary ports',actor,gunLog.ports);
    gunLog.seconds=round((performance.now()-start)/1000);
    write('gun-frames/'+actor+'.json.gz',gzipSync(JSON.stringify({actor,lod,rows,details,events:hitRows})));
    combos.push(...byIndex);intersections.push(...hitRows);
    grips.push(...strict.filter(x=>x.phase===.31));
    console.log(actor,gunLog.total+' frames',gunLog.combos+' guns',gunLog.parts+' kits',gunLog.seconds+'s','aim R/L',gunLog.gripR.max,gunLog.gripL.max,'index',gunLog.indexR.max,'errors',errors.length);
  }finally{probe.close();model.dispose();}
  await Promise.resolve();
  const caches={v4:v4Stats().refs,...gunCacheStats()};
  check(scene.children.length===0&&!caches.v4&&!caches.active&&!caches.users&&!caches.ownedBytes,'leaked actor or weapon',actor,caches);
  report.runs.push({...gunLog,caches});
  save('guns.json',report,true);
  csv('gun-matrix.csv',combos);
  csv('gun-grips.csv',grips);
  csv('gun-hits.csv',intersections);
}
disposeIdleV4();report.cold=v4Stats();
save('guns.json',report,true);finish();
