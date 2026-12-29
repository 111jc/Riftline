// Control run. No game IK, no new outfit and no in-game gun.
// Validates collision replay and establishes the unmodified source baseline.
import '../tools/v4/node-assets.mjs';
import {loadV4,releaseV4,disposeIdleV4,cloneV4} from '../src/v4/assets.js';
import {Group,Vector3} from 'three';
import {bindMotion} from '../src/v4/motion-sampler.js';
import {V4_ACTIONS} from '../src/v4/motion-actions.js';
import {ledger,options,originalIds,save,csv,sourceGLB,sync,describe,select,provenance,round} from './v4-qa-lib.mjs';
import {SurfaceProbe,MASK} from './v4-qa-scan.mjs';
const {check,warn,errors,warnings,finish}=ledger();
const source=sourceGLB();
const clips=select(source.clips,'name',options.actions);
const report={provenance:provenance(),control:'Raw source animation on templates, original carbine. No custom game weapon or outfit.',tiers:[],errors,warnings};
const summaries=[];
for(const base of options.actors?options.actors.split(','):originalIds)for(const lod of String(options.lod||'original,near,mid,far').split(',')){
  const t=performance.now(),template=await loadV4(base,lod);
  const body=cloneV4(template),root=new Group(),bones={},gun=new Group();
  root.add(body);body.rotation.y=Math.PI;
  body.traverse(n=>{if(n.isBone)bones[n.name]=n});
  const rig={root,body,bones,gun,animations:template.animations,lod},model={root,rig};
  for(const m of [...body.children])if(m.isMesh&&/^Carbine/.test(m.name))gun.add(m);
  body.add(gun);
  const motion=bindMotion(rig),scan=new SurfaceProbe(model);
  const sampled={base,lod,frames:0,selfContactFrames:0,pairs:0,contacts:{},bootMin:1e9,byClip:{},skinError:0,times:0,meshes:scan.summary};
  report.tiers.push(sampled);
  const tapsR=[],tapsL=[],direction=[];
  const shoes=body.getObjectByName('Boots'),pos=shoes.geometry.attributes.position,temp=new Vector3();
  let expected=0;
  scan.gun();
  for(const clip of clips){
    const program=V4_ACTIONS.find(a=>a.name===clip.name);
    const steps=options.baked?clip.frames:Number(options.samples||7);
    const poses=Array.from({length:steps},(_,i)=>i/Math.max(steps-1,1));
    for(const phase of poses){
      motion.sample(clip.name,phase);gun.visible=program.armed;sync(model);
      const tag={clip:clip.name,phase:round(phase,6)};
      if(expected++%107===0){
        const min=[Infinity,Infinity];
        for(let k=0;k<pos.count;k++){
          const side=pos.getX(k)<0?0:1;
          shoes.getVertexPosition(k,temp).applyMatrix4(shoes.matrixWorld);
          min[side]=Math.min(min[side],temp.y*1000);
        }
        tag.three=min;
      }
      scan.add(tag,MASK.BODY|(program.armed&&phase===poses[0]?MASK.CONTACT|MASK.GUN:0));
    }
  }
  scan.finish((tag,row,labels)=>{
    sampled.frames++;sampled.pairs+=row.pairs;
    if(tag.three)for(let i=0;i<2;i++){
      sampled.skinError=Math.max(sampled.skinError,Math.abs(tag.three[i]-row.floor[i]));sampled.times++;
    }
    sampled.bootMin=Math.min(sampled.bootMin,row.floor[0],row.floor[1]);
    const stats=sampled.byClip[tag.clip]??={minBoot:Infinity,minBody:Infinity,maxAir:-Infinity,frames:0,bootPhase:0,bodyPhase:0};
    stats.frames++;
    const minBoot=Math.min(row.floor[0],row.floor[1]);
    if(minBoot<stats.minBoot){stats.minBoot=minBoot;stats.bootPhase=tag.phase}
    if(row.floor[5]<stats.minBody){stats.minBody=row.floor[5];stats.bodyPhase=tag.phase}
    stats.maxAir=Math.max(stats.maxAir,minBoot);
    let self=false;
    for(const [u,v,n,len,x,y,z,sx,sy,sz] of row.h){
      const a=labels[u],b=labels[v];
      const kind=b.label.startsWith('gun/')?'carbine':'self';
      const key=[tag.clip,kind,a.type,a.label,b.type,b.label].join('/');
      const segment=sampled.contacts[key]??={clip:tag.clip,kind,a:a.label,b:b.label,frames:0,peak:0};
      segment.frames++;
      if(segment.peak<len)Object.assign(segment,{peak:len,triangles:n,phase:tag.phase,center:[x,y,z],extent:[sx,sy,sz]});
      self||=kind==='self';
    }
    if(self)sampled.selfContactFrames++;
    if(row.g){tapsR.push(row.g[0][0]);tapsL.push(row.g[1][0]);}
  });
  sampled.rawCarbineTapsR=describe(tapsR);sampled.rawCarbineTapsL=describe(tapsL);
  sampled.skinError=round(sampled.skinError,6);
  check(sampled.skinError<.02,'C++ vs Three.js skinning >0.02 mm',base,lod,sampled.skinError);
  check(sampled.frames===expected,'missing frames',base,lod);
  warn(!sampled.selfContactFrames,'baseline self contact',base,lod,sampled.selfContactFrames);
  const entries=Object.values(sampled.contacts).filter(x=>x.kind==='self').sort((a,b)=>b.peak-a.peak);
  const summary={base,lod,frames:sampled.frames,pairs:sampled.pairs,skinError:sampled.skinError,soleMin:sampled.bootMin,selfContacts:sampled.selfContactFrames,worst:entries[0],sec:round((performance.now()-t)/1000)};
  summaries.push(summary);console.log(summary,'R/L hand taps',sampled.rawCarbineTapsR,sampled.rawCarbineTapsL);
  save('controls.json',report);csv('controls.csv',summaries);
  shoes.skeleton.dispose();releaseV4(base,lod);
}
disposeIdleV4();finish();
