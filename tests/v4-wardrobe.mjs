// Offline, source-vs-compiled verification. Independent of the UI and of saves.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir,writeFile,unlink} from 'node:fs/promises';
import {wardrobePlugin} from '../tools/v4/wardrobe.mjs';
import {V4_LIST} from '../src/v4/catalog.js';
import {loadV4,cloneV4,releaseV4,disposeIdleV4,v4Stats} from '../src/v4/assets.js';
import * as source from '../src/v4/wardrobe.js';
import {bindMotion} from '../src/v4/motion-sampler.js';
const dir=new URL('./v4-output/wardrobe/',import.meta.url);
const moduleURL=new URL('verify-'+process.pid+'.mjs',dir);
await mkdir(dir,{recursive:true});
const {outputFiles:[bundle]}=await build({entryPoints:['src/v4/wardrobe.js'],bundle:true,write:false,minify:true,
  external:['three'],platform:'node',format:'esm',target:'node20',plugins:[wardrobePlugin()]});
let shipping;
try{
  await writeFile(moduleURL,bundle.contents);
  shipping=await import(moduleURL.href);
}finally{await unlink(moduleURL);}
function makeRig(tpl,entry,lod){
  const body=cloneV4(tpl),bones={};
  body.traverse(n=>{if(n.isBone)bones[n.name]=n;});
  const rig={entry,lod,body,bones,root:body,animations:tpl.animations};
  assert.equal(Object.keys(bones).length,70);
  return rig;
}
const toBytes=a=>Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength);
function exact(g,h,label){
  assert.equal(g.index.count,h.index.count,label+' index count');
  assert.ok(toBytes(g.index).equals(toBytes(h.index)),label+' indices');
  assert.deepEqual(g.userData.parts,h.userData.parts,label+' part indices');
  const keys=Object.keys(g.attributes).sort();
  assert.deepEqual(keys,Object.keys(h.attributes).sort(),label+' schema');
  for(const key of keys){
    const a=g.attributes[key],b=h.attributes[key];
    assert.equal(a.itemSize,b.itemSize,label+' / '+key);
    assert.ok(toBytes(a).equals(toBytes(b)),label+' / '+key+' bytes');
  }
  assert.deepEqual(Object.keys(g.morphAttributes),Object.keys(h.morphAttributes));
  for(const [key,attrs] of Object.entries(g.morphAttributes)){
    for(const [i,a] of attrs.entries()){
      const b=h.morphAttributes[key][i];
      assert.equal(a.count,g.attributes.position.count,label+' morph size');
      assert.ok(toBytes(a).equals(toBytes(b)),label+' / '+key+' bend '+i);
    }
  }
}
function validateSkin(g,label){
  const {position:p,skinIndex:j,skinWeight:w}=g.attributes;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    if(!Number.isFinite(x+y+z)||Math.max(Math.abs(x),Math.abs(y),Math.abs(z))>2.5)assert.fail(label+' position '+i);
    let sum=0;
    for(let k=0;k<4;k++){
      const weight=w.getComponent(i,k),bone=j.getComponent(i,k);
      if(!(weight>=0&&weight<=1&&Number.isInteger(bone)&&bone>=0&&bone<70))assert.fail(label+' skin '+i);
      sum+=weight;
    }
    if(!(Math.abs(sum-1)<.0001))assert.fail(label+' weights '+i+' = '+sum);
  }
}
const report=[],now=()=>performance.now();
for(const lod of ['far','mid','near','original'])for(const entry of V4_LIST){
  const label=entry.id+'/'+lod;
  const tpl=await loadV4(entry.base,lod);
  const a=makeRig(tpl,entry,lod),b=makeRig(tpl,entry,lod),c=makeRig(tpl,entry,lod);
  const base=b.body.children.map(n=>[n,n.geometry,n.material,n.visible]);
  const t0=now();
  await Promise.all([shipping.prepareWardrobe(entry,lod),shipping.prepareWardrobe(entry,lod)]);
  const t1=now(),dressed=shipping.dressV4(b),t2=now();
  const shared=shipping.dressV4(c),t3=now();
  const workshop=source.dressV4(a),t4=now();
  if(!entry.original){
    const layers=shipping.wardrobeStats().layers;
    const current=layers.find(x=>x.id===entry.id&&x.lod===lod);
    assert.ok(current?.packed,label+' was not precompiled');
    assert.equal(current.refs,2,label+' references');
  }
  assert.deepEqual(a.body.children.map(n=>n.name),b.body.children.map(n=>n.name));
  assert.equal(b.body.children.length,c.body.children.length);
  let tris=0,kitTris=0,vertices=0;
  const palette=b.body.getObjectByName('Yoke').skeleton;
  for(const [i,n] of b.body.children.entries()){
    if(!n.isSkinnedMesh||n.name.startsWith('Carbine')||n.name==='GrenadeProp')continue;
    assert.equal(n.skeleton,palette,label+' separate skeleton');
    const sharedGeometry=c.body.children[i].geometry;
    if(n.geometry.userData.plait){
      assert.notEqual(n.geometry,sharedGeometry,label+' live hair must be instance-local');
      exact(n.geometry,sharedGeometry,label+' live hair at rest');
    }else assert.ok(n.geometry===sharedGeometry,label+' missing sharing for '+n.name);
    assert.equal(n.visible,a.body.children[i].visible);
    if(!n.visible)continue;
    exact(n.geometry,a.body.children[i].geometry,label+'/'+n.name);
    validateSkin(n.geometry,label+'/'+n.name);
    tris+=n.geometry.index.count/3;vertices+=n.geometry.attributes.position.count;
    if(n.name.startsWith('V4Kit_'))kitTris+=n.geometry.index.count/3;
  }
  assert.equal(kitTris>0,!entry.original);
  const tracks=bindMotion(b);
  for(const clip of b.animations){
    tracks.resetBind();tracks.sample(clip.name,.67);
    dressed.update(0,{clip:clip.name},{name:clip.name,phase:.67,duration:clip.duration});
    for(const key of ['Yoke','Sleeves','Trousers']){
      const n=b.body.getObjectByName(key);
      const count=key==='Trousers'||lod==='original'?2:8;
      assert.equal(n.morphTargetInfluences?.length,count,label+' '+key+' bend and pose keys');
      if(count>2){
        assert.equal(n.morphTargetDictionary.SidePress_R,2);
        assert.equal(n.morphTargetDictionary.ElbowFold_R,4);
        assert.equal(n.morphTargetDictionary.TwistKeep_R,6);
      }
      assert.ok(n.morphTargetInfluences.every(Number.isFinite));
      for(const attr of ['position','normal'])assert.equal(n.geometry.morphAttributes[attr]?.length,count);
    }
  }
  dressed.dispose();dressed.dispose();shared.dispose();workshop.dispose();
  for(const [n,g,m,v] of base){assert.equal(n.geometry,g);assert.equal(n.material,m);assert.equal(n.visible,v);}
  assert.equal(base.length,b.body.children.length);
  for(const rig of [a,b,c])rig.body.getObjectByName('Yoke').skeleton.dispose();
  source.disposeIdleWardrobe();shipping.disposeIdleWardrobe();
  for(const api of [shipping,source]){
    const stats=api.wardrobeStats();
    assert.equal(stats.refs,0);assert.equal(stats.bytes,0);assert.equal(stats.faces.heads,0);
  }
  const ms=t=>+t.toFixed(3);
  report.push({id:entry.id,lod,tris,kitTris,vertices,clips:b.animations.length,
    inflateMs:ms(t1-t0),bindMs:ms(t2-t1),sharedMs:ms(t3-t2),sourceMs:ms(t4-t3)});
  releaseV4(entry.base,lod);
}
disposeIdleV4();assert.equal(v4Stats().bytes,0);
assert.equal(report.length,60);
const output={at:new Date().toISOString(),node:process.version,bundle:bundle.contents.length,report};
await writeFile(new URL('audit.json',dir),JSON.stringify(output,null,2));
console.log(report.length,'wardrobe and quality variants. All kit buffers identical, 70 joints and all cloth tracks retained.');
