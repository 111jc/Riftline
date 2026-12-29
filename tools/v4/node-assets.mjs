import {readFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {directory as original} from './glb.mjs';
import {existsSync} from 'node:fs';
import {registerV4} from '../../src/v4/assets.js';
async function raw(path){
  const b=await readFile(path);
  return b.byteOffset===0&&b.byteLength===b.buffer.byteLength?b.buffer:b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
}
export function registerSourceV4(){
  registerV4('original',base=>raw(join(original,'Faultline_'+base+'.glb')),{standalone:true});
}
for(const lod of ['far','mid','near','original']){
  const path=process.env.V4_BAKE?resolve(process.env.V4_BAKE,lod+'.glb'):new URL('../../assets/v4/'+lod+'.glb',import.meta.url);
  if(lod==='original'&&!existsSync(path))registerSourceV4();
  else registerV4(lod,()=>raw(path));
}
