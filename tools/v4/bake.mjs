// Run from the game checkout: node tools/v4/bake.mjs
// V4_MODELS may point at an unmodified copy of the Workshop's Models directory.
import assert from 'node:assert/strict';
import {mkdir,writeFile,rename} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve,sep} from 'node:path';
import {gzipSync} from 'node:zlib';
import {digest,libraryWriter,outfits,readSource} from './glb.mjs';
import {simplify} from './simplify.mjs';
const out=process.env.V4_BAKE?pathToFileURL(resolve(process.env.V4_BAKE)+sep):new URL('../../assets/v4/',import.meta.url);
await mkdir(out,{recursive:true});
const source=await Promise.all(outfits.map(readSource)),main=source[0];
const rig=main.doc,n=rig.skins[0].joints.length;
assert.equal(n,70);
assert.equal(rig.animations.length,39);
const summary={profile:rig.asset.extras.profile,sources:{},tiers:{}};

function identity(src){
  const {doc,view,read}=src;
  return {
    skeleton:doc.nodes.slice(0,n),inverse:digest(read(doc.skins[0].inverseBindMatrices)),
    materials:doc.materials,textures:doc.images.map(i=>digest(view(i.bufferView))),
    actions:doc.animations.map(a=>[a.name,a.channels.map(c=>{
      const s=a.samplers[c.sampler];
      return [doc.nodes[c.target.node].name,c.target.path,s.interpolation,digest(read(s.input)),digest(read(s.output))];
    })])
  };
}
const common=identity(main);
for(const src of source){
  const id=src.doc.asset.extras.outfit;
  assert.deepEqual(identity(src),common,'non-shared rig, materials or animation for '+id);
  summary.sources[id]={bytes:src.raw.length,sha256:digest(src.raw)};
}

function bake(lod){
  const geometry=new Map(),writer=libraryWriter();
  const carrier=lod==='far',stats={};
  const doc={
    asset:{...rig.asset,extras:{...rig.asset.extras,outfit:'V4_library',lod}},
    scene:0,scenes:[{name:'V4_'+lod,nodes:[0]}],
    nodes:rig.nodes.slice(0,n),meshes:[],
    skins:[{...rig.skins[0],inverseBindMatrices:writer.accessor(main,rig.skins[0].inverseBindMatrices)}],
    materials:structuredClone(rig.materials)
  };
  if(carrier){
    doc.textures=rig.textures;
    doc.images=rig.images.map(i=>({...i,bufferView:writer.view(main.view(i.bufferView))}));
  }else for(const material of doc.materials){
    delete material.normalTexture;
    delete material.pbrMetallicRoughness.baseColorTexture;
    delete material.pbrMetallicRoughness.metallicRoughnessTexture;
  }
  for(const src of source){
    const outfit=src.doc.asset.extras.outfit;
    const s=stats[outfit]={triangles:0,vertices:0,bodyTriangles:0,parts:{}};
    for(const [j,m] of src.doc.meshes.entries()){
      const originalNode=src.doc.nodes[n+j];
      assert.equal(originalNode.mesh,j);
      assert.equal(m.primitives.length,1);
      const p=m.primitives[0],name=m.name;
      const key=[name,p.indices,...Object.entries(p.attributes).filter(([k])=>k!=='COLOR_0').map(([,i])=>i),...(p.targets||[]).flatMap(m=>Object.values(m))].map((i,k)=>k===0?i:digest(src.read(i))).join(':');
      if(!geometry.has(key))geometry.set(key,simplify(src,m,lod));
      const {triangles,vertices,error,interior}=geometry.get(key);
      const attributes=at=>Object.fromEntries(Object.entries(at).map(([k,i])=>[k,writer.accessor(src,i,vertices)]));
      const part={...p,attributes:attributes(p.attributes),indices:writer.accessor(src,p.indices,triangles)};
      if(p.targets)part.targets=p.targets.map(attributes);
      const alias=outfit==='M01'?name:outfit+'_'+name;
      const extras={...originalNode.extras,part:name};
      doc.scenes[0].nodes.push(doc.nodes.length);
      doc.nodes.push({...originalNode,name:alias,mesh:doc.meshes.length,extras});
      doc.meshes.push({...m,name:alias,primitives:[part]});
      const count=(triangles||src.read(p.indices)).length/3,points=vertices?.length??src.doc.accessors[p.attributes.POSITION].count;
      s.triangles+=count;s.vertices+=points;
      if(extras.slot!=='weapon')s.bodyTriangles+=count;
      s.parts[name]={triangles:count,vertices:points,interiorPass:interior,qemCost:error};
    }
  }
  // M01 nodes come first, preserving every original morph target node index.
  if(carrier)doc.animations=rig.animations.map(anim=>({
    ...anim,samplers:anim.samplers.map(z=>({...z,input:writer.accessor(main,z.input),output:writer.accessor(main,z.output)}))
  }));
  const payload=writer.finish(doc),gzipBytes=gzipSync(payload,{level:6}).length;
  summary.tiers[lod]={bytes:payload.length,gzipBytes,base64Bytes:4*Math.ceil(gzipBytes/3),sha256:digest(payload),outfits:stats};
  console.log(lod,Math.round(payload.length/1024)+' KiB, gzip '+Math.round(gzipBytes/1024)+' KiB',Object.values(stats).map(s=>s.triangles).join('/'));
  return payload;
}

async function store(file,data){
  const tmp=new URL(file+'.baking',out);
  await writeFile(tmp,data);
  await rename(tmp,new URL(file,out));
}
for(const lod of ['far','near','mid','original'])await store(lod+'.glb',bake(lod));
await store('manifest.json',JSON.stringify(summary,null,2)+'\n');

