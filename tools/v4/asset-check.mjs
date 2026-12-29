// Verify the shared library without rendering. Browser tests decode textures.
import './node-assets.mjs';
import {loadV4,cloneV4,releaseV4,v4Stats,disposeIdleV4} from '../../src/v4/assets.js';
import {AnimationMixer,LoopOnce} from 'three';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
import {parseGlb,readSource,outfits,digest,widths} from './glb.mjs';
import {soleIndices} from './sole.mjs';

const path=resolve(process.env.V4_BAKE||'assets/v4');
const output=resolve(process.env.V4_FRAMES||'tests/v4-output/assets/final');
await mkdir(output,{recursive:true});
const tiers=['near','mid','far','original'];
const manifest=JSON.parse(await readFile(join(path,'manifest.json'),'utf8'));
const report={checks:{},cache:{},feet:[]};
const data={};
for(const lod of tiers){
  const layer=parseGlb(await readFile(join(path,lod+'.glb')));
  assert.equal(manifest.tiers[lod].sha256,digest(layer.raw));
  data[lod]=layer;
}
function layout(src,pr){
  const indices=[...Object.values(pr.attributes),...(pr.targets||[]).flatMap(item=>Object.values(item))];
  return indices.map(i=>[src.read(i),widths[src.doc.accessors[i].type]]);
}
function sameVertex(a,b,i,j){
  for(let k=0;k<a.length;k++){
    const w=a[k][1];
    for(let m=0;m<w;m++)if(a[k][0][w*i+m]!==b[k][0][w*j+m])return false;
  }
  return true;
}
function matchPrimitive(source,layer,from,to,exact){
  const a=layout(source,from),b=layout(layer,to);
  assert.equal(a.length,b.length);
  assert.equal(from.material,to.material);
  const count=b[0][0].length/3;
  const ix=layer.read(to.indices);
  assert(ix.length%3===0&&ix.length>0&&ix.every(i=>i<count));
  let collapsed=0;
  const p=b[0][0];
  for(let j=0;j<ix.length;j+=3){
    const i0=ix[j]*3,i1=ix[j+1]*3,i2=ix[j+2]*3;
    const x=p[i1]-p[i0],y=p[i1+1]-p[i0+1],z=p[i1+2]-p[i0+2];
    const u=p[i2]-p[i0],v=p[i2+1]-p[i0+1],w=p[i2+2]-p[i0+2];
    if((y*w-z*v)**2+(z*u-x*w)**2+(x*v-y*u)**2<1e-28)collapsed++;
  }
  if(exact){
    assert.equal(digest(ix),digest(source.read(from.indices)));
    for(let i=0;i<a.length;i++)assert.equal(digest(a[i][0]),digest(b[i][0]));
    return {count,collapsed};
  }
  const lookup=new Map(),values=a[0][0],map=new Uint32Array(count);
  for(let i=0;i<values.length;i+=3){
    const x=values[i];
    if(!lookup.has(x))lookup.set(x,[]);
    lookup.get(x).push(i/3);
  }
  for(let i=0;i<count;i++){
    const id=lookup.get(b[0][0][3*i])?.find(j=>sameVertex(a,b,j,i));
    if(id===undefined)throw Error('New or mismatched vertex '+i);
    map[i]=id;
  }
  return {count,collapsed,map};
}
const masks=[];
let referenceBoot;
for(const base of outfits){
  const source=await readSource(base);
  assert.equal(manifest.sources[base].sha256,digest(source.raw));
  const reportRow=report.checks[base]={};
  const rig=data.far;
  assert.deepEqual(source.doc.materials,rig.doc.materials);
  assert.deepEqual(source.doc.images.map(i=>digest(source.view(i.bufferView))),rig.doc.images.map(i=>digest(rig.view(i.bufferView))));
  for(const [level,lod] of tiers.entries()){
    const layer=data[lod];
    const stats=reportRow[lod]={parts:0,vertices:0,triangles:0,zeroArea:0};
    assert.deepEqual(layer.doc.nodes.slice(0,70),source.doc.nodes.slice(0,70));
    assert.equal(digest(layer.read(layer.doc.skins[0].inverseBindMatrices)),digest(source.read(source.doc.skins[0].inverseBindMatrices)));
    for(const mesh of source.doc.meshes){
      const node=layer.doc.nodes.find(n=>n.extras?.outfit===base&&n.extras.part===mesh.name);
      assert(node,base+'/'+mesh.name+' missing');
      const target=layer.doc.meshes[node.mesh].primitives[0],from=mesh.primitives[0];
      const {count,collapsed,map}=matchPrimitive(source,layer,from,target,lod==='original');
      stats.parts++;stats.vertices+=count;stats.zeroArea+=collapsed;
      stats.triangles+=layer.read(target.indices).length/3;
      if(mesh.name==='Boots'){
        const key=digest(source.read(from.attributes.POSITION));
        referenceBoot??=key;assert.equal(key,referenceBoot);
        if(lod==='original')continue;
        if(base==='M01')masks.push(map);
        else assert.equal(digest(masks[level]),digest(map));
        const kept=new Set(map),anchors=soleIndices(source);
        stats.soleAnchors=anchors.size;
        stats.soleMissing=[...anchors].filter(i=>!kept.has(i));
      }
    }
    assert.equal(stats.triangles,manifest.tiers[lod].outfits[base].triangles);
    if(lod!=='original'){
      assert.equal(stats.soleMissing.length,0,'support hull lost');
      assert.equal(stats.zeroArea,0,'collapsed triangle in '+base+'/'+lod);
    }
  }
  console.log(base,JSON.stringify(reportRow));
}

// Compare every lowest world-space boot vertex with the untouched source at
// every baked sample. All poses use the same clips and skin matrices.
function footWeights(boots,side){
  const {position:p,skinWeight:w,skinIndex:j}=boots.geometry.attributes;
  const present=new Uint8Array(p.count);
  for(let k=0;k<masks.length;k++)for(const i of masks[k])present[i]|=1<<k;
  const names=boots.skeleton.bones.map(n=>n.name);
  const palette=['Shin','Foot','Toe'].map(name=>names.indexOf(name+(side<0?'R':'L')));
  const rows=[];
  for(let i=0;i<p.count;i++){
    if(p.getX(i)*side<0)continue;
    const ws=[0,0,0];
    for(let k=0;k<4;k++){
      if(!w.getComponent(i,k))continue;
      const slot=palette.indexOf(j.getComponent(i,k));
      assert(slot>=0);
      ws[slot]+=w.getComponent(i,k);
    }
    for(const v of ws)rows.push(p.getX(i)*v,p.getY(i)*v,p.getZ(i)*v,v);
    rows.push(present[i],i);
  }
  const array=Float64Array.from(rows);
  return function sample(){
    const matrices=boots.skeleton.boneMatrices;
    const lo=[Infinity,Infinity,Infinity,Infinity];
    const a=palette[0]*16,b=palette[1]*16,c=palette[2]*16;
    const ax=matrices[a+1],ay=matrices[a+5],az=matrices[a+9],at=matrices[a+13];
    const bx=matrices[b+1],by=matrices[b+5],bz=matrices[b+9],bt=matrices[b+13];
    const cx=matrices[c+1],cy=matrices[c+5],cz=matrices[c+9],ct=matrices[c+13];
    let index=-1;
    for(let j=0;j<array.length;j+=14){
      const y=(ax*array[j]+ay*array[j+1]+az*array[j+2]+at*array[j+3])+
        (bx*array[j+4]+by*array[j+5]+bz*array[j+6]+bt*array[j+7])+
        (cx*array[j+8]+cy*array[j+9]+cz*array[j+10]+ct*array[j+11]);
      const tags=array[j+12];
      if((tags&1)&&lo[0]>y)lo[0]=y;
      if((tags&2)&&lo[1]>y)lo[1]=y;
      if((tags&4)&&lo[2]>y)lo[2]=y;
      if(lo[3]>y){lo[3]=y;index=array[j+13];}
    }
    return {lo,index};
  };
}
const template=await loadV4('M01','original'),body=cloneV4(template),boots=body.getObjectByName('Boots');
const feet=[footWeights(boots,-1),footWeights(boots,1)];
const mixer=new AnimationMixer(body);
const supportVertices=new Set();
let frames=0;
for(const clip of template.animations){
  const action=mixer.clipAction(clip);
  action.setLoop(LoopOnce,1);action.clampWhenFinished=true;action.paused=true;action.play();
  const times=clip.tracks.find(t=>t.name==='Hips.position').times;
  const row={clip:clip.name,frames:times.length,contact:0,max:[0,0,0],maxContact:[0,0,0],over1mm:[0,0,0]};
  for(const t of times){
    frames++;
    action.time=t;mixer.update(0);
    body.updateMatrixWorld(true);boots.skeleton.update();
    for(const sample of feet){
      const {lo,index}=sample(),touch=lo[3]<.002;
      if(touch){row.contact++;supportVertices.add(index);}
      for(let i=0;i<3;i++){
        const d=1000*Math.abs(lo[i]-lo[3]);
        row.max[i]=Math.max(row.max[i],d);
        if(touch){
          row.maxContact[i]=Math.max(row.maxContact[i],d);
          if(d>1)row.over1mm[i]++;
        }
      }
    }
  }
  report.feet.push(row);action.stop();
}
const summary={frames,samples:frames*2,supportVertices:[...supportVertices].sort((x,y)=>x-y),
  contact:report.feet.reduce((a,x)=>a+x.contact,0),max:[],maxContact:[],over1mm:[]};
for(let i=0;i<3;i++){
  summary.max[i]=Math.max(...report.feet.map(r=>r.max[i]));
  summary.maxContact[i]=Math.max(...report.feet.map(r=>r.maxContact[i]));
  summary.over1mm[i]=report.feet.reduce((a,r)=>a+r.over1mm[i],0);
}
assert.equal(frames,4419);
assert(summary.maxContact.every(mm=>mm<.1),'sole point mismatch');
report.soles=summary;
console.log('boot samples',summary);
boots.skeleton.dispose();mixer.uncacheRoot(body);
releaseV4('M01','original');
disposeIdleV4();
assert.equal(v4Stats().bytes,0);

// Concurrent loading must return the same template, but changing a character's
// joints and sleeve folds must not change a second character.
const jobs=outfits.flatMap(base=>tiers.flatMap(lod=>[loadV4(base,lod),loadV4(base,lod)]));
const templates=await Promise.all(jobs);
for(let i=0;i<templates.length;i+=2){
  const t=templates[i];
  assert.equal(templates[i+1],t);
  assert.equal(t.animations,templates[0].animations);
  const a=cloneV4(t),b=cloneV4(t);
  const first=a.getObjectByName('Sleeves'),second=b.getObjectByName('Sleeves');
  assert.equal(first.geometry,second.geometry);
  assert.equal(first.material,templates[0].scene.getObjectByName('Sleeves').material);
  assert.notEqual(first.skeleton,second.skeleton);
  assert.notEqual(first.morphTargetInfluences,second.morphTargetInfluences);
  assert.equal(first.skeleton,a.getObjectByName('Gloves').skeleton);
  first.skeleton.dispose();second.skeleton.dispose();
}
report.cache.active=v4Stats();
for(const t of templates)assert(releaseV4(t.base,t.lod));
assert.equal(v4Stats().refs,0);
disposeIdleV4();
report.cache.released=v4Stats();assert.equal(v4Stats().bytes,0);

// A damaged payload must not poison the cache or invalidate a ready tier.
// The fault injection runs in this test process only. Both requests share one
// failed read and the next request performs one fresh decode.
const {registerV4}=await import('../../src/v4/assets.js');
for(const broken of ['near','far']){
  let reads=0;
  registerV4(broken,async()=>{
    if(++reads===1)throw Error('test source unavailable');
    const b=await readFile(join(path,broken+'.glb'));
    return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
  });
  const aborts=await Promise.allSettled([loadV4('M01','near'),loadV4('OP05','near')]);
  assert(aborts.every(x=>x.status==='rejected'&&x.reason.message==='test source unavailable'));
  assert.equal(reads,1);assert.equal(v4Stats().refs,0);
  const [first,second]=await Promise.all([loadV4('M01','near'),loadV4('OP05','near')]);
  assert.equal(reads,2);assert.equal(v4Stats().refs,2);
  assert.equal(first.animations,second.animations);
  assert(releaseV4('M01','near'));
  assert(!releaseV4('M01','near'));
  disposeIdleV4();
  assert.equal(v4Stats().refs,1);
  assert.equal(v4Stats().layers.length,2);
  assert(releaseV4('OP05','near'));
  disposeIdleV4();
  assert.equal(v4Stats().bytes,0);
  (report.cache.retry??=[]).push({broken,requests:4,reads,failed:aborts.length,after:v4Stats()});
}
await assert.rejects(loadV4('UNKNOWN','near'),/unknown base/);
await assert.rejects(loadV4('M01','UNKNOWN'),/not registered/);

await writeFile(join(output,'asset-check.json'),JSON.stringify(report,null,2));
console.log('V4 source accessors, palettes and releases verified');

