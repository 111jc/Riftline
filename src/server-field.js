// Node-only collision loader. A room uses independent scratch state and
// broadphase tags and never imports any renderer, model or DOM code.
import {readFileSync} from 'node:fs';
import {brotliDecompressSync} from 'node:zlib';
import {FIELD_LAYOUT} from './field-layout.js';
import {terrainAt} from './field-ground-data.js';
import {buildPhysics} from './field-physics.js';
export function createServerField(map){
 if(!Number.isInteger(map)||!FIELD_LAYOUT[map])throw new RangeError('Invalid map');
 const layout=FIELD_LAYOUT[map],path=new URL('../server/maps/map-'+map+'.br',import.meta.url);
 const packed=JSON.parse(brotliDecompressSync(readFileSync(path),{maxOutputLength:32<<20}));
 if(packed.v!==1||packed.map!==map||packed.bound!==layout.bound)throw Error('Mismatched collision map');
 const p=buildPhysics(layout.bound,(x,z)=>terrainAt(map,x,z),map===6?.04:-1.25);
 for(const [x0,x1,y0,y1,z0,z1,kind,hp,mat,vertices,indices] of packed.boxes){
  const owner=p.addBounds(x0,x1,y0,y1,z0,z1,kind,hp);owner.material=mat;
  if(vertices)p.hull([vertices],kind,hp,owner,indices);
 }
 return {...layout,boxes:p.boxes,queryXZ:p.queryXZ,ray:p.ray,floor:p.floor,ceiling:p.ceiling,move:p.move,dispose(){p.boxes.length=0}};
}
