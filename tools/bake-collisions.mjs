// Compile the exact colliders produced by a game map for a headless host.
// No textures, JS scene graph, player inventories or art data are serialized.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {brotliCompressSync,brotliDecompressSync,constants} from 'node:zlib';
import {Scene} from 'three';
import {createField,FIELD_LAYOUT} from '../src/field.js';
import {classify} from '../src/field-cuts.js';
const dir=new URL('../server/maps/',import.meta.url);
mkdirSync(dir,{recursive:true});
function pack(b){
 const row=[b.x0,b.x1,b.y0,b.y1,b.z0,b.z1,b.kind,b.maxHp,classify(b)];
 if(b.hull){
  const pts=[],indices=[],ids=new Map();
  function index(point){
   if(!ids.has(point)){ids.set(point,pts.length);pts.push(point)}
   indices.push(ids.get(point));
  }
  for(const t of b.hull.faces){
   const dot=(t.uy*t.vz-t.uz*t.vy)*t.nx+(t.uz*t.vx-t.ux*t.vz)*t.ny+(t.ux*t.vy-t.uy*t.vx)*t.nz;
   index(t.a);index(dot<0?t.c:t.b);index(dot<0?t.b:t.c);
  }
  row.push(pts,indices);
 }
 return row;
}
for(const [map,layout] of FIELD_LAYOUT.entries()){
 const scene=new Scene(),field=createField(scene,map,undefined,0);
 try{
  const json=JSON.stringify({v:1,map,bound:layout.bound,boxes:field.boxes.map(pack)});
  const dest=new URL('map-'+map+'.br',dir);
  if(process.argv.includes('--check')){
   if(brotliDecompressSync(readFileSync(dest)).toString()!==json)throw Error('Collision data out of date for '+map+', run npm run maps:build');
  }else{
   const bytes=brotliCompressSync(json,{params:{[constants.BROTLI_PARAM_QUALITY]:6}});
   writeFileSync(dest,bytes);
   console.log(map,field.name,field.boxes.length,'colliders,',bytes.length,'bytes')
  }
 }finally{field.dispose()}
}
