// Check the shipped GLB samplers against the original files as well as Three binding targets.
// Run: node tests/v4-qa-assets.mjs [--lod=original,near,mid,far] [--deliver]
import '../tools/v4/node-assets.mjs';
import {PropertyBinding} from 'three';
import {loadV4,releaseV4,disposeIdleV4,v4Stats,cloneV4} from '../src/v4/assets.js';
import {V4_LIST,V4_IDS} from '../src/v4/catalog.js';
import {V4_ACTIONS} from '../src/v4/motion-actions.js';
import {
  provenance,originalIds,expectedIds,read,hash,sourceHashes,workshop,ledger,save,sourceGLB,checkLists,
  options,round,references,clean,weapons,ballistics,gait,csv
} from './v4-qa-lib.mjs';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {project} from './v4-qa-lib.mjs';
const {check,warn,errors,warnings,finish}=ledger();
const report={provenance:provenance(),source:[],actors:V4_LIST,actions:V4_ACTIONS,tiers:[],errors,warnings};
checkLists(check);
check(V4_IDS.join()===expectedIds.join(),'unexpected numeric actor mapping',V4_IDS);
for(const e of references.outfits){
  const v=V4_LIST.find(x=>x.id===e.id);
  check(v?.ch===e.character_id&&v?.sex===e.gender&&v?.name===e.name&&v?.role===e.role,'outfit mismatch',e.id);
}
check(V4_LIST.filter(e=>e.original).length===3,'factory trio');
check(new Set(V4_ACTIONS.map(a=>a.name)).size===V4_ACTIONS.length,'duplicate action names');
check(V4_ACTIONS.filter(a=>['check','source'].includes(a.kind)).length===39,'original action count');
const between=(a,b)=>{
  if(a.length!==b.length)return Infinity;
  let max=0;
  for(let i=0;i<a.length;i++){
    const d=Math.abs(a[i]-b[i]);
    if(!Number.isFinite(d))return Infinity;
    if(d>max)max=d;
  }
  return max;
};
for(const f of ['gun-data.js','arsenal.js','attachments.js','op-weapons.js']){
  const before=join(project,'tests/v4-output/before/src',f),after=join(project,'src',f);
  if(!existsSync(before))continue;
  const a=hash(readFileSync(before)),b=hash(readFileSync(after));
  (report.gameFiles??=[]).push({file:f,before:a,after:b,equal:a===b});
  warn(a===b,'game file changed, review diff',f);
}
const sourceInfo=sourceGLB();
const sceneTracks=new WeakSet();
let refSkeleton;
for(const base of [...originalIds,'Mix']){
  const source=base==='M01'?sourceInfo:sourceGLB(base);
  check(source.hash===sourceHashes.get('Models/Faultline_'+base+'.glb'),'checksum',base);
  const jointNames=source.data.skins[0].joints.map(i=>source.data.nodes[i].name);
  check(jointNames.join()===workshop.joints.map(j=>j.name).join(),'joint order',base);
  const skin=source.attr(source.data.skins[0].inverseBindMatrices);
  refSkeleton??=skin;
  check(between(skin,refSkeleton)===0,'inverse bind matrices',base);
  const clips=source.clips.map((clip,index)=>{
    const action=V4_ACTIONS.find(a=>a.name===clip.name);
    check(action&&Math.abs(action.duration-clip.duration)<1e-5&&action.frames===clip.frames,'action metadata',base,clip.name);
    check(clip.tracks.length===77&&new Set(clip.tracks.map(t=>t.name)).size===77,'source channels',base,clip.name);
    const stride=gait[clip.name.replace('Rifle_','')];
    if(stride&&action)check(Math.abs(action.dx*1000-stride[0])<1e-5&&Math.abs(action.dz*1000-stride[1])<1e-5&&action.support===stride[2],'stride mismatch',clip.name);
    for(let t=0;t<clip.tracks.length;t++){
      const a=clip.tracks[t],b=sourceInfo.clips[index].tracks[t];
      check(a.name===b.name&&between(a.times,b.times)===0&&between(a.values,b.values)===0,'source sampler mismatch',base,clip.name,a.name);
    }
    return {name:clip.name,duration:round(clip.duration,5),frames:clip.frames,tracks:clip.tracks.length,values:clip.tracks.reduce((n,t)=>n+t.values.length,0)};
  });
  const summary={base,bytes:source.bytes,sha256:source.hash,triangles:source.triangles,joints:jointNames.length,
    clips:clips.length,frames:clips.reduce((n,c)=>n+c.frames,0),tracks:clips.reduce((n,c)=>n+c.tracks,0),values:clips.reduce((n,c)=>n+c.values,0)};
  report.source.push(summary);
  console.log('Source',base,summary);
  if(base==='M01')report.sourceClips=clips;
  if(base==='Mix')continue;
  for(const lod of String(options.lod||'original,near,mid,far').split(',')){
    const t=await loadV4(base,lod);
    const scene=cloneV4(t),other=cloneV4(t);
    const id=base+'/'+lod;
    const meshes=[],hierarchy=new Map(),skeletons=new Set();
    scene.traverse(n=>{
      if(n.isBone)hierarchy.set(n.name,n);
      if(n.isSkinnedMesh){meshes.push(n);skeletons.add(n.skeleton)}
    });
    const row={base,lod,meshes:meshes.length,bones:hierarchy.size,palettes:skeletons.size,triangles:0,visibleTriangles:0,vertices:0,
      maxWeightError:0,zeroNormals:0,morphChannels:0,clipCount:t.animations.length,boundTracks:0,keyTimes:0,keyValues:0,maxTimeError:0,maxValueError:0};
    check(hierarchy.size===70&&skeletons.size===1,'shared skeleton count',id);
    const skeleton=[...skeletons][0];
    const morphNames=new Set();
    for(const j of workshop.joints){
      const n=hierarchy.get(clean(j.name));
      check(n&&(!j.parent||n.parent.name===clean(j.parent))&&n===skeleton.bones[j.id],'bone binding',id,j.name);
      check(between(skeleton.boneInverses[j.id].elements,skin.subarray(j.id*16,j.id*16+16))<1e-6,'inverse bind',id,j.name);
    }
    check(other.getObjectByName('Hips')!==scene.getObjectByName('Hips'),'bone shared by live actors',id);
    const expected=source.data.nodes.filter(n=>n.mesh!=null).map(n=>n.name).filter(x=>!x.startsWith('Carbine'));
    for(const p of expected)check(meshes.some(n=>n.name===p),'missing body mesh',id,p);
    for(const m of meshes){
      const g=m.geometry,a=g.attributes,p=a.position,otherMesh=other.getObjectByName(m.name);
      const count=p.count;
      row.vertices+=count;row.triangles+=g.index.count/3;
      if(!/^(Carbine|Grenade)/.test(m.name))row.visibleTriangles+=g.index.count/3;
      check(g.index.count%3===0&&g.index.array.every(k=>k>=0&&k<count),'invalid triangle',id,m.name);
      check(a.uv&&a.normal&&a.color&&a.skinWeight?.itemSize===4&&a.skinIndex?.itemSize===4,'attribute layout',id,m.name);
      check(otherMesh?.geometry===m.geometry&&otherMesh?.material===m.material&&otherMesh?.skeleton!==m.skeleton,'resource sharing',id,m.name);
      for(const x of [...Object.values(a),...Object.values(g.morphAttributes).flat()])check(x.count===count&&x.array.every(Number.isFinite),'missing or non-finite values',id,m.name);
      let maxError=0,bad=0;
      for(let i=0;i<count;i++){
        let total=0;
        for(let k=0;k<4;k++){
          const j=a.skinIndex.getComponent(i,k),w=a.skinWeight.getComponent(i,k);
          if(j<0||j>=70||w<0||w>1)bad++;
          total+=w;
        }
        maxError=Math.max(maxError,Math.abs(total-1));
        const n=a.normal;
        if(n.getX(i)**2+n.getY(i)**2+n.getZ(i)**2<1e-6)row.zeroNormals++;
      }
      check(!bad&&maxError<.001,'invalid influence',id,m.name,bad,maxError);
      row.maxWeightError=Math.max(row.maxWeightError,maxError);
      if(['Yoke','Sleeves','Trousers'].includes(m.name)){
        morphNames.add(m.name);
        check(g.morphTargetsRelative&&g.morphAttributes.position?.length===2&&g.morphAttributes.normal?.length===2,'missing position / normal blend shapes',id,m.name);
        check(m.morphTargetDictionary?.Bend_R===0&&m.morphTargetDictionary?.Bend_L===1,'morph order',id,m.name);
        check(m.morphTargetInfluences!==otherMesh?.morphTargetInfluences,'shared morph state',id,m.name);
        row.morphChannels+=g.morphAttributes.position?.length||0;
      }
    }
    check(morphNames.size===3&&row.morphChannels===6,'morph coverage',id);
    warn(!row.zeroNormals,'zero-length normals',id,row.zeroNormals);
    check(t.animations.length===39,'clip count',id);
    for(const c of source.clips){
      const clip=t.animations.find(x=>x.name===c.name);
      check(clip&&Math.abs(clip.duration-c.duration)<1e-5&&clip.tracks.length===c.tracks.length,'missing clip / tracks',id,c.name);
      if(!clip)continue;
      const actual=new Map(clip.tracks.map(x=>[x.name,x]));
      for(const track of c.tracks){
        const received=actual.get(track.name);
        check(received,'missing track',id,c.name,track.name);
        if(!received)continue;
        const binding=PropertyBinding.create(scene,received.name);
        binding.bind();
        check(binding.node&&binding.targetObject&&binding.resolvedProperty,'unbound track',id,c.name,track.name);
        if(binding.node&&binding.targetObject&&binding.resolvedProperty)row.boundTracks++;
        binding.unbind();
        const dt=between(track.times,received.times),dv=between(track.values,received.values);
        check(dt===0&&dv===0,'different keys',id,c.name,track.name,dt,dv);
        row.keyTimes+=received.times.length;row.keyValues+=received.values.length;
        row.maxTimeError=Math.max(row.maxTimeError,dt);row.maxValueError=Math.max(row.maxValueError,dv);
      }
      sceneTracks.add(clip);
    }
    row.maxWeightError=round(row.maxWeightError,9);
    row.fraction=round(row.triangles/source.triangles,5);
    console.log(id,'faces',row.triangles,'tracks',row.boundTracks,'keys',row.keyValues,'Δ',row.maxValueError,'errors',errors.length);
    report.tiers.push(row);
    for(const sk of [skeleton,other.children.find(n=>n.isSkinnedMesh).skeleton])sk.dispose();
    check(releaseV4(base,lod),'release reference',id);
  }
}
report.cacheWarm=v4Stats();disposeIdleV4();report.cacheCold=v4Stats();
check(!report.cacheCold.refs&&!report.cacheCold.layers.length,'asset release',report.cacheCold);
save('assets.json',report,true);
csv('assets.csv',report.tiers);
csv('source-clips.csv',report.sourceClips);
csv('weapons.csv',weapons.map(w=>({id:w.id,name:w.name,action:w.action,proto:w.proto,damage:ballistics[w.id]?.damage,hand:w.hand,handX:w.handX??0,handY:w.handY??0,muzzle:w.muzzle,muzzleY:w.muzzleY??0})));
finish();

