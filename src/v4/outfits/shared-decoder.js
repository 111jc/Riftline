import * as T from 'three';
import bakes from './shared-bakes.js';
import {fabricUV,renderMaterial} from './shared-kit.js';

// The packed form uses native typed arrays, including all four weight values.
// It is lossless relative to buildMissionKit. Only the UVs are derived.
const types={Float32Array,Uint8Array,Uint16Array,Uint32Array,Int16Array,Int8Array};
const keyFor=(entry,lod)=>entry.id+'/'+(lod==='original'?'near':lod);
const ready=new Map();
function forget(key,ticket){
  if(ready.get(key)===ticket)ready.delete(key);
}
export function clearPendingGear(){
  for(const [key,ticket] of ready){
    if(!ticket.buffer)continue;
    clearTimeout(ticket.timer);ready.delete(key);
  }
}
async function inflate(data){
  let bytes;
  if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(data);
  else{
    const text=atob(data);bytes=new Uint8Array(text.length);
    for(let i=0;i<text.length;i++)bytes[i]=text.charCodeAt(i);
  }
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}
export function prepareGear(entry,lod){
  const key=keyFor(entry,lod),data=bakes?.[key];
  if(!data)return;
  if(ready.has(key))return ready.get(key).promise;
  const ticket={};
  ready.set(key,ticket);
  ticket.promise=inflate(data).then(buffer=>{
    if(new DataView(buffer).getUint32(0,true)!==0x3454494b)throw Error('Damaged V4 gear '+key);
    ticket.buffer=buffer;
    // A superseded LOD or discarded actor never consumes the result.
    ticket.timer=setTimeout(()=>forget(key,ticket),9000);
    ticket.timer.unref?.();
  }).catch(error=>{forget(key,ticket);throw error;});
  return ticket.promise;
}
export function readGear(rig,source){
  const key=keyFor(rig.entry,rig.lod),ticket=ready.get(key),buffer=ticket?.buffer;
  if(!buffer)return null;
  const size=new DataView(buffer).getUint32(4,true);
  const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,size)));
  const start=8+Math.ceil(size/4)*4;
  const detail=rig.lod==='far'?0:rig.lod==='mid'?1:2;
  const meshes=meta.meshes.map(m=>{
    const geometry=new T.BufferGeometry();
    geometry.name=m.name;geometry.userData.parts=m.parts;
    for(const [name,type,offset,count,itemSize,normalized] of m.buffers){
      const raw=new types[type](buffer,start+offset,count);
      const attr=new T.BufferAttribute(raw,itemSize,normalized);
      if(name==='index')geometry.setIndex(attr);
      else geometry.setAttribute(name,attr);
    }
    geometry.setAttribute('uv',fabricUV(geometry.attributes.position.array));
    geometry.boundingSphere=new T.Sphere(new T.Vector3().fromArray(m.bounds),m.bounds[3]);
    return {name:m.name,geometry,material:renderMaterial(source.material,m.visor,detail,m.double,rig.entry.id==='OP06')};
  });
  clearTimeout(ticket.timer);
  ticket.timer=setTimeout(()=>forget(key,ticket),50);
  ticket.timer.unref?.();
  return {meshes,visibility:meta.visibility,colors:meta.colors};
}
