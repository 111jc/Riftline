// Read and write the single-buffer glTF layout produced by the V4 workshop.
// Accessors are de-duplicated across outfits after vertex selection.
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';

export const directory=process.env.V4_MODELS||join(process.env.RIFTLINE_ASSET_ROOT||'D:/断层行动','断层行动_M01_V4_男性干员完整包/Faultline_M01_V4/Models');
export const outfits=['M01','OP01','OP05'];
export const widths={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
const arrays={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
export const digest=b=>createHash('sha256').update(b).digest('hex');
const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
const align=n=>(n+3)&~3;
export function parseGlb(raw){
  assert.equal(raw.toString('ascii',0,4),'glTF');
  assert.equal(raw.readUInt32LE(4),2);
  assert.equal(raw.readUInt32LE(8),raw.length);
  const jsonLength=raw.readUInt32LE(12),doc=JSON.parse(raw.toString('utf8',20,20+jsonLength)),start=28+jsonLength;
  const view=id=>{
    const v=doc.bufferViews[id];
    assert.ok(!v.byteStride&&v.buffer===0);
    const p=start+(v.byteOffset||0);
    return raw.subarray(p,p+v.byteLength);
  };
  function read(i){
    const a=doc.accessors[i],v=view(a.bufferView),Type=arrays[a.componentType];
    if(!Type||a.sparse)throw Error('Unsupported V4 accessor '+i);
    return new Type(v.buffer,v.byteOffset+(a.byteOffset||0),a.count*widths[a.type]);
  }
  return {doc,read,view,raw};
}
export async function readSource(name){
  return parseGlb(await readFile(join(directory,'Faultline_'+name+'.glb')));
}

export function libraryWriter(){
  const parts=[],accessors=[],bufferViews=[],access=new Map(),chunks=new Map();
  let offset=0;
  function view(array,target){
    const data=bytes(array),id=target+'/'+digest(data);
    if(chunks.has(id))return chunks.get(id);
    const i=bufferViews.length;
    chunks.set(id,i);
    bufferViews.push({buffer:0,byteOffset:offset,byteLength:data.length,target});
    parts.push(data);
    const pad=align(data.length)-data.length;
    if(pad)parts.push(Buffer.alloc(pad));
    offset+=data.length+pad;
    return i;
  }
  function accessor(src,i,order){
    const a=src.doc.accessors[i],size=widths[a.type];
    const v=src.doc.bufferViews[a.bufferView];
    let values=src.read(i);
    if(order){
      if(v.target===34963)values=values.constructor.from(order);
      else{
        const tmp=new values.constructor(size*order.length);
        for(let j=0;j<order.length;j++)for(let k=0;k<size;k++)tmp[j*size+k]=values[order[j]*size+k];
        values=tmp;
      }
    }
    const bufferView=view(values,v.target);
    const id=[bufferView,a.type,a.componentType,!!a.normalized,!!a.min].join('/');
    if(access.has(id))return access.get(id);
    const next={...a,bufferView,count:values.length/size};
    delete next.byteOffset;
    if(order&&a.min){
      next.min=Array(size).fill(Infinity);next.max=Array(size).fill(-Infinity);
      for(let j=0;j<values.length;j++){
        const k=j%size,x=values[j];
        if(next.min[k]>x)next.min[k]=x;
        if(next.max[k]<x)next.max[k]=x;
      }
    }
    const index=accessors.length;
    accessors.push(next);access.set(id,index);
    return index;
  }
  function finish(doc){
    const json=Buffer.from(JSON.stringify({...doc,accessors,bufferViews,buffers:[{byteLength:offset}]}));
    const n=align(json.length),header=Buffer.alloc(28+n,32);
    header.write('glTF');
    header.writeUInt32LE(2,4);
    header.writeUInt32LE(header.length+offset,8);
    header.writeUInt32LE(n,12);
    header.write('JSON',16);json.copy(header,20);
    header.writeUInt32LE(offset,20+n);
    header.write('BIN\0',24+n);
    return Buffer.concat([header,...parts]);
  }
  return {view,accessor,finish};
}

