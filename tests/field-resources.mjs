import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import source from '../src/field-textures.js';
import hd from '../src/field-textures-hd.js';
import zones from '../src/field-zone-textures.js';
import {scans} from '../src/field-tree-data.js';

function size(b){
 if(b.toString('ascii',0,4)==='RIFF'){
  const chunk=b.toString('ascii',12,16);
  if(chunk==='VP8L')return [1+(b.readUInt16LE(21)&16383),1+((b.readUInt32LE(21)>>14)&16383)];
  if(chunk==='VP8X')return [1+b.readUIntLE(24,3),1+b.readUIntLE(27,3)];
  return [b.readUInt16LE(26)&16383,b.readUInt16LE(28)&16383];
 }
 if(b[0]===137&&b[1]===80)return [b.readUInt32BE(16),b.readUInt32BE(20)];
 if(b[0]===255&&b[1]===216){
  for(let i=2;i<b.length&&b[i]===255;){
   const c=b[++i];if(c>=192&&c<=195)return [b.readUInt16BE(i+6),b.readUInt16BE(i+4)];
   i+=1+b.readUInt16BE(i+1);
  }
 }
 throw Error('unknown format');
}
const existing=new Map(),mib=n=>+(n/1048576).toFixed(3);
let count=0,total=0,repeated=0;
for(const [group,data] of Object.entries({core:source,high:hd,zones,plants:{plant:scans}})){
 let payload=0,decoded=0,stored=0,savings=0;
 for(const [name,imgs] of Object.entries(data)){
   const dims=[];
   for(const [key,v] of Object.entries(imgs)){
     const b=Buffer.from(v.split(',')[1],'base64'),hash=createHash('sha256').update(b).digest('hex');
     const path=group+'/'+name+'/'+key;
     if(existing.has(hash)){console.log('duplicate',existing.get(hash),path);repeated++}
     existing.set(hash,path);count++;
     const [w,h]=size(b);payload+=b.length;total+=b.length;
     let pixels=0;for(let x=w,y=h;x||y;x=x>>1,y=y>>1)pixels+=Math.max(x,1)*Math.max(y,1);
     decoded+=w*h*4;stored+=pixels*4;
     if(key==='arm')savings+=pixels*2;
     if(key.endsWith('_alpha'))savings+=pixels*3;
     dims.push(key+'='+w+'x'+h);
   }
   console.log(name,dims.join(' '));
 }
 console.log(group,'MiB',mib(payload),'CPU',mib(decoded),'GPU',mib(stored),'lossless channel savings',mib(savings));
}
console.log({count,unique:existing.size,repeated,payloadMiB:mib(total)});
for(const name of ['evening_road_01_puresky','kloppenheim_01_puresky']){
 const b=await readFile('assets/'+name+'.hdr');
 const m=b.toString('ascii',0,850).match(/-Y (\d+) \+X (\d+)/);
 console.log(name,m[2],m[1],mib(b.length),'MiB','linear RGBA16F',mib(8*m[1]*m[2]));
}
