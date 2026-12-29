// Node-only collision loader. A room uses independent scratch state and
// broadphase tags and never imports any renderer, model or DOM code.
import {readFileSync} from 'node:fs';
import {brotliDecompressSync} from 'node:zlib';
import {FIELD_LAYOUT} from './field-layout.js';
import {restoreField} from './restore-field.js';
export function createServerField(map){
 if(!Number.isInteger(map)||!FIELD_LAYOUT[map])throw new RangeError('Invalid map');
 const path=new URL('../server/maps/map-'+map+'.br',import.meta.url);
 const packed=JSON.parse(brotliDecompressSync(readFileSync(path),{maxOutputLength:32<<20}));
 return restoreField(map,packed);
}
