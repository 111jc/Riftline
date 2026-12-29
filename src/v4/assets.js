import {Group,Skeleton,Texture} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// One payload per distance. Each contains all three base wardrobes with
// common accessors stored once. Only the small far tier carries clips & maps.
const sources=new Map(),cache=new Map();
const bases=['M01','OP01','OP05'],tiers=['far','mid','near','original'];
export function registerV4(lod,read,{standalone=false}={}){
  if(!tiers.includes(lod)||typeof read!=='function')throw Error('Invalid V4 source: '+lod);
  sources.set(lod,{read,standalone});
}
export const hasV4=(lod='near')=>sources.has(lod);

export function registerEmbeddedV4(lod,data){
  registerV4(lod,async()=>{
    let bytes;
    if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(data);
    else{
      const text=atob(data);
      bytes=new Uint8Array(text.length);
      for(let i=0;i<text.length;i++)bytes[i]=text.charCodeAt(i);
    }
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).arrayBuffer();
  });
}

function resources(scene,animations){
  const geometries=new Set(),materials=new Set(),textures=new Set(),images=new Set(),buffers=new Set(),skeletons=new Set();
  let triangles=0;
  scene.traverse(n=>{
    if(!n.isSkinnedMesh)return;
    geometries.add(n.geometry);materials.add(n.material);skeletons.add(n.skeleton);
    triangles+=n.geometry.index.count/3;
  });
  for(const geo of geometries){
    for(const a of [geo.index,...Object.values(geo.attributes),...Object.values(geo.morphAttributes).flat()])buffers.add(a.array.buffer);
  }
  for(const clip of animations)for(const track of clip.tracks){
    buffers.add(track.times.buffer);buffers.add(track.values.buffer);
  }
  for(const mat of materials)for(const map of Object.values(mat)){
    if(!map?.isTexture)continue;
    textures.add(map);
    if(map.image)images.add(map.image);
  }
  const arrayBytes=[...buffers].reduce((sum,a)=>sum+a.byteLength,0);
  const imageBytes=[...images].reduce((sum,a)=>sum+(a.width*a.height*4||0),0);
  return {materials,info:{triangles,arrayBytes,imageBytes,geometries:geometries.size,textures:textures.size,clips:animations.length},dispose(){
    for(const s of skeletons)s.dispose();
    for(const geo of geometries)geo.dispose();
    for(const mat of materials)mat.dispose();
    for(const map of textures)map.dispose();
    for(const image of images)image.close?.();
  }};
}

// The GLB layout has one root bone plus sibling skinned meshes and one skin.
// A single palette per cloned actor prevents 20+ redundant bone textures.
function duplicate(source,base){
  const scene=new Group(),boneMap=new Map();
  scene.name=source.name;scene.userData={...source.userData};
  const root=source.children.find(n=>n.isBone&&n.name==='Root');
  if(!root)throw Error('V4 root missing');
  const hierarchy=root.clone();
  hierarchy.traverse(n=>{if(n.isBone)boneMap.set(n.name,n);});
  scene.add(hierarchy);
  let palette,triangles=0;
  for(const node of source.children){
    if(!node.isSkinnedMesh||base&&node.userData.outfit!==base)continue;
    if(!palette){
      const bones=node.skeleton.bones.map(b=>boneMap.get(b.name));
      if(bones.length!==70||bones.some(b=>!b))throw Error('V4 skeleton mismatch');
      palette=new Skeleton(bones,node.skeleton.boneInverses);
    }
    const mesh=node.clone(false);
    mesh.name=mesh.userData.part||mesh.name;
    if(mesh.name==='Carbine')mesh.name='Carbine_1';
    mesh.bind(palette,node.bindMatrix);
    triangles+=mesh.geometry.index.count/3;
    scene.add(mesh);
  }
  if(!palette)throw Error('V4 outfit missing: '+base);
  scene.userData.triangles=triangles;
  return scene;
}
export function cloneV4(template){return duplicate(template.scene);}

async function decode(item,read,base){
  const started=performance.now();
  const bytes=await read(base);
  const received=performance.now();
  const loader=new GLTFLoader();
  // Node exercises geometry and motion. Only the WebGL audit decodes images.
  if(typeof document==='undefined'&&typeof createImageBitmap==='undefined'){
    loader.register(()=>({name:'V4_node_no_images',loadTexture:async()=>new Texture()}));
  }
  const {scene,animations}=await loader.parseAsync(bytes,'');
  const res=resources(scene,animations);
  item.result={scene,animations,res};
  item.info={...res.info,glbBytes:bytes.byteLength,readMs:received-started,parseMs:performance.now()-received};
  return item.result;
}

function keyFor(base,lod){return sources.get(lod)?.standalone?base+'/'+lod:lod;}
function library(base,lod){
  const source=sources.get(lod),key=keyFor(base,lod);
  if(!source)throw Error('V4 source not registered: '+lod);
  if(cache.has(key))return cache.get(key);
  const item={key,lod,refs:0,templates:new Map(),counts:new Map(),standalone:source.standalone};
  cache.set(key,item);
  item.pending=decode(item,source.read,base).catch(error=>{if(cache.get(key)===item)cache.delete(key);throw error;});
  return item;
}
function take(item){clearTimeout(item.timer);item.refs++;}
function drop(item){
  if(!item||item.refs<=0||--item.refs)return;
  item.timer=setTimeout(()=>evict(item),item.lod==='original'?1500:20000);
  item.timer.unref?.();
}
function evict(item){
  if(item.refs||cache.get(item.key)!==item)return;
  // An idle template can still be reused within its grace period. If the
  // shared layer times out first, retire all of its idle dependants as well.
  if(item.lod==='far'&&!item.standalone){
    for(const other of cache.values())if(other!==item&&!other.standalone)evict(other);
  }
  clearTimeout(item.timer);
  cache.delete(item.key);
  for(const {scene} of item.templates.values())scene.children.find(n=>n.isSkinnedMesh)?.skeleton.dispose();
  item.templates.clear();
  if(item.result)item.result.res.dispose();
  else item.pending.then(r=>r.res.dispose(),()=>{});
}
export function disposeIdleV4(){for(const item of cache.values())evict(item);}

export async function loadV4(base='M01',lod='near',signal=null){
  if(signal?.aborted)return null;
  if(!bases.includes(base))throw Error('V4 unknown base: '+base);
  if(!sources.get(lod)?.standalone&&!sources.has('far'))throw Error('V4 shared source not registered');
  const item=library(base,lod);
  const common=item.standalone||lod==='far'?item:library(base,'far');
  take(item);
  if(item!==common)take(common);
  item.counts.set(base,(item.counts.get(base)||0)+1);
  let pinned=true;
  function cancel(){
    if(!pinned)return;
    pinned=false;
    item.counts.set(base,item.counts.get(base)-1);
    drop(item);if(item!==common)drop(common);
  }
  signal?.addEventListener('abort',cancel,{once:true});
  try{
    const [layer,shared]=await Promise.all([item.pending,common.pending]);
    if(!pinned)return null;
    let template=item.templates.get(base);
    if(!template){
      const scene=duplicate(layer.scene,base);
      if(shared!==layer){
        const materials=new Map([...shared.res.materials].map(m=>[m.name,m]));
        for(const mesh of scene.children)if(mesh.isSkinnedMesh){
          const material=materials.get(mesh.material.name);
          if(!material)throw Error('V4 material missing: '+mesh.material.name);
          mesh.material=material;
        }
      }
      const animations=shared.animations;
      if(animations.length!==39)throw Error('V4 animation count '+animations.length);
      template={scene,animations,base,lod,triangles:scene.userData.triangles};
      item.templates.set(base,template);
    }
    return template;
  }catch(error){cancel();throw error}
  finally{signal?.removeEventListener('abort',cancel)}
}
export function releaseV4(base='M01',lod='near'){
  const item=cache.get(keyFor(base,lod));
  if(!item||!(item.counts.get(base)>0))return false;
  item.counts.set(base,item.counts.get(base)-1);
  drop(item);
  if(!item.standalone&&lod!=='far')drop(cache.get('far'));
  return true;
}
export function v4Stats(){
  let refs=0,bytes=0;
  const layers=[];
  for(const item of cache.values()){
    const active=[...item.counts.values()].reduce((a,b)=>a+b,0);
    refs+=active;
    bytes+=(item.info?.arrayBytes||0)+(item.info?.imageBytes||0);
    layers.push({key:item.key,lod:item.lod,ready:!!item.result,refs:active,pins:item.refs-active,byBase:Object.fromEntries(item.counts),...item.info});
  }
  return {refs,bytes,layers};
}

