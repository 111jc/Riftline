// Compile procedural equipment for the offline game. No files are generated in
// the asset tree. Data is rebuilt directly from the versioned workshop sources.
import {gzipSync} from 'node:zlib';
import {readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import './node-assets.mjs';
import {loadV4,releaseV4} from '../../src/v4/assets.js';
import {V4_LIST} from '../../src/v4/catalog.js';
import {buildMissionKit} from '../../src/v4/outfits/shared-builders.js';

function encode({colors,visibility,meshes}){
  const chunks=[];let cursor=0;
  const layout=meshes.map(({geometry:g,material,name})=>{
    const buffers=[],bounds=g.boundingSphere.center.toArray().concat(g.boundingSphere.radius);
    function write(key,attr){
      const a=attr.array;
      const size=a.byteLength,pad=(4-size%4)%4;
      chunks.push(Buffer.from(a.buffer,a.byteOffset,size));
      if(pad)chunks.push(Buffer.alloc(pad));
      buffers.push([key,a.constructor.name,cursor,a.length,attr.itemSize,attr.normalized]);
      cursor+=size+pad;
    }
    for(const [key,attr] of Object.entries(g.attributes))if(key!=='uv')write(key,attr);
    write('index',g.index);
    const row={name,bounds,parts:g.userData.parts,buffers,visor:material.transparent,double:material.side===2};
    g.dispose();material.dispose();return row;
  });
  const meta=Buffer.from(JSON.stringify({colors,visibility,meshes:layout}));
  const header=Buffer.alloc(8+Math.ceil(meta.length/4)*4);
  header.writeUInt32LE(0x3454494b,0);
  header.writeUInt32LE(meta.length,4);meta.copy(header,8);
  return gzipSync(Buffer.concat([header,...chunks]),{level:6}).toString('base64');
}
export async function bakeWardrobe(){
  const template=await loadV4('M01','far');
  const source=template.scene.getObjectByName('Yoke');
  const data={};
  try{
    for(const entry of V4_LIST){
      if(entry.original)continue;
      for(const lod of ['far','mid','near']){
        data[entry.id+'/'+lod]=encode(buildMissionKit({entry,lod},source));
      }
    }
  }finally{releaseV4('M01','far');}
  return data;
}
export function wardrobePlugin(){
  return {name:'v4-mission-equipment',setup(ctx){
    ctx.onLoad({filter:/[\\/]outfits[\\/]shared-bakes\.js$/},async()=>{
      const folder=fileURLToPath(new URL('../../src/v4/outfits/',import.meta.url));
      const data=await bakeWardrobe(),json=JSON.stringify(data);
      console.log('V4 mission kit cache:',Object.keys(data).length,'packs,',(json.length/1048576).toFixed(2),'MiB');
      return {contents:'export default '+json,loader:'js',
        watchFiles:(await readdir(folder)).filter(f=>f.endsWith('.js')).map(f=>join(folder,f))};
    });
  }};
}
