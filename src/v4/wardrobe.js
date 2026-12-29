import * as T from 'three';
import {buildMissionKit} from './outfits/shared-builders.js';
import {tailorBody,factoryArms} from './outfits/shared-cloth.js';
import {conformArmGear,shapeSoftGear,driveVolume} from './outfits/shared-volume.js';
import {fitBrim,poseBrim} from './outfits/OP03.js';
import {fitContact,poseContact} from './outfits/shared-contact.js';
import {fitGear,poseGear} from './outfits/OP09-12-parts.js';
import {dressFace,disposeIdleFaces,faceStats} from './outfits/face.js';
import {prepareGear,readGear,clearPendingGear} from './outfits/shared-decoder.js';

const cache=new Set();
const plain=Object.freeze({update(){},dispose(){}});
function evict(item){
  if(item.refs||!cache.delete(item))return;
  clearTimeout(item.timer);
  item.base.removeEventListener('dispose',item.onDispose);
  for(const {geometry,material} of item.meshes){geometry.dispose();material.dispose();}
  for(const {geometry,material} of item.body.values()){geometry?.dispose();material?.dispose();}
}
function release(item){
  if(--item.refs)return;
  // Keep only a short, bounded LRU during repeated camera/wardrobe changes.
  const hi=item.lod==='original';
  item.timer=setTimeout(item.onDispose,hi?1100:8500);
  item.timer.unref?.();
  const idle=[...cache].filter(x=>!x.refs&&x.lod===item.lod);
  const limit=hi?1:item.lod==='near'?4:12;
  while(idle.length>limit)evict(idle.shift());
}
export function prepareWardrobe(entry,lod){
  if(entry.original)return;
  for(const item of cache)if(item.id===entry.id&&item.lod===lod)return;
  return prepareGear(entry,lod);
}
function acquire(rig,source){
  const {entry,lod}=rig,base=source.geometry;
  for(const item of cache)if(item.id===entry.id&&item.base===base&&item.lod===lod){
    clearTimeout(item.timer);item.refs++;
    cache.delete(item);cache.add(item);return item;
  }
  const baked=readGear(rig,source);
  let body,meshes=[];
  if(entry.original){
    // The factory heavy kit has two rigid thigh guards and a deep rear case.
    // Keep its exact GLB geometry in all poses except for surface contact.
    body=new Map();
    factoryArms(entry,rig.body,body);
    if(entry.id==='V4OP05')for(const name of ['Case','Belt','ThighArmor']){
      const g=rig.body.getObjectByName(name)?.geometry;
      if(!g)continue;
      const geometry=g.clone();
      geometry.userData={...g.userData};
      fitContact(geometry,source.skeleton.bones,name);
      body.set(name,{geometry,visible:true});
    }
  }else{
    const kit=baked||buildMissionKit(rig,source);
    meshes=kit.meshes;
    for(const {geometry:g} of meshes){
      if(lod!=='original'){
        conformArmGear(g,source.skeleton.bones,entry);
        shapeSoftGear(g,source.skeleton.bones);
      }
      fitContact(g,source.skeleton.bones);
    }
    fitGear(entry,meshes);
    if(entry.id==='OP03')for(const {geometry:g} of meshes)fitBrim(g);
    body=tailorBody({entry,lod,id:entry.id,female:entry.sex==='女',colors:kit.colors,visibility:kit.visibility},rig.body);
  }
  const item={id:entry.id,lod,base,refs:1,body,meshes,packed:!!baked};
  item.onDispose=()=>evict(item);
  base.addEventListener('dispose',item.onDispose);
  cache.add(item);return item;
}
export function disposeIdleWardrobe(){for(const item of cache)evict(item);clearPendingGear();disposeIdleFaces();}
export function wardrobeStats(){
  let refs=0,bytes=0;
  const layers=[];
  for(const item of cache){
    let size=0;
    for(const {geometry:g} of [...item.meshes,...item.body.values()]){
      if(!g)continue;
      for(const a of [g.index,...Object.values(g.attributes),...Object.values(g.morphAttributes).flat()])size+=a?.array.byteLength||0;
    }
    refs+=item.refs;bytes+=size;layers.push({id:item.id,lod:item.lod,refs:item.refs,bytes:size,packed:item.packed});
  }
  const faces=faceStats();
  return {refs,bytes:bytes+faces.bytes,layers,faces};
}
export function dressV4(rig){
  if(rig.entry.original&&rig.lod==='original')return plain;
  const {body}=rig,source=body.getObjectByName('Yoke');
  if(!source?.isSkinnedMesh)throw Error('V4 wardrobe needs the shared Yoke skin');
  const cacheItem=acquire(rig,source),originals=[],extras=[],contact=[],volume=[];
  let disposed=false,face;
  function dispose(){
    if(disposed)return;
    disposed=true;face?.dispose();
    for(const mesh of extras)mesh.removeFromParent();
    for(const [mesh,geometry,material,visible,influences,dict,count] of originals){
      mesh.geometry=geometry;mesh.material=material;mesh.visible=visible;
      if(influences)influences.length=count;
      mesh.morphTargetInfluences=influences;mesh.morphTargetDictionary=dict;
    }
    release(cacheItem);
  }
  try{
    for(const node of body.children){
      const piece=cacheItem.body.get(node.name);if(!piece)continue;
      originals.push([node,node.geometry,node.material,node.visible,node.morphTargetInfluences,node.morphTargetDictionary,node.morphTargetInfluences?.length]);
      node.visible=piece.visible;
      if(piece.geometry)node.geometry=piece.geometry;
      const keys=piece.geometry?.morphAttributes.position;
      if(keys?.length){
        // Sampled channels and the solver retain the exact original array
        // object. Add pose-only channels after the two authored bend keys.
        const values=node.morphTargetInfluences??=[];
        const dict=node.morphTargetDictionary={...node.morphTargetDictionary};
        for(let i=values.length;i<keys.length;i++){
          values.push(0);dict[keys[i].name||String(i)]=i;
        }
        if(dict.SidePress_R!==undefined||dict.PalmGrip_R!==undefined)volume.push(node);
        else if(dict.PackCompression!==undefined||dict.BeltContact!==undefined)contact.push(node);
      }
      if(piece.material)node.material=piece.material;
    }
    for(const {geometry,material,name} of cacheItem.meshes){
      const mesh=new T.SkinnedMesh(geometry,material);
      mesh.bind(source.skeleton,source.bindMatrix);
      mesh.name=name;mesh.castShadow=source.castShadow;mesh.receiveShadow=true;
      mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.89,0),1.64);
      mesh.userData.slot='kit';mesh.userData.outfit=rig.entry.id;
      if(mesh.morphTargetDictionary?.TwistKeep_R!==undefined||mesh.morphTargetDictionary?.ElbowFold_R!==undefined)volume.push(mesh);
      extras.push(mesh);contact.push(mesh);body.add(mesh);
    }
    face=dressFace(rig);
  }catch(error){dispose();throw error;}
  return {update(dt,state,pose){
    driveVolume(rig,volume);
    poseContact(rig,contact,pose);
    poseGear(rig,extras,pose);
    if(rig.entry.id==='OP03')for(const m of extras)poseBrim(rig,m,pose);
    face?.update?.(dt,state,pose);
  },dispose};
}
