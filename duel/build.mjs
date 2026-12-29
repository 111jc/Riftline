import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {brotliDecompressSync,gzipSync} from 'node:zlib';
import {resolve} from 'node:path';
import {icons} from '../tools/silhouettes.mjs';
const read=p=>readFile(p,'utf8');
const path=process.argv[2]||'duel-output/match.rift.json';
const out=process.argv[3]||'duel-output/断层行动-观战台.html';
const doc=JSON.parse(await read(path));
const sidecar=path.endsWith('.rift.json')?path.replace(/\.rift\.json$/,'.audit.json'):null;
const logs=sidecar?await read(sidecar).then(JSON.parse).catch(()=>null):null;
const wasm=(await readFile('node_modules/@jitl/quickjs-wasmfile-release-sync/dist/emscripten-module.wasm')).toString('base64');
const {outputFiles:[worker]}=await build({entryPoints:['duel/studio/worker.js'],bundle:true,write:false,format:'esm',charset:'utf8',target:'chrome112',minify:true,
 define:{'import.meta.url':'self.location.href',DUEL_WASM:JSON.stringify(wasm)},plugins:[{name:'duel-field',setup(b){
  b.onResolve({filter:/server-field\.js$/},()=>({path:resolve('duel/studio/field.js')}));
 }}]});
const fields=await Promise.all(Array.from({length:8},async(_,i)=>gzipSync(brotliDecompressSync(await readFile('server/maps/map-'+i+'.br'))).toString('base64')));
const defaults=await Promise.all(['falcon','bastion'].map(name=>read('duel/players/'+name+'.js')));
const boot='(async()=>{\n'+worker.text+'\n;self.postMessage({ready:true})})().catch(e=>self.postMessage({error:String(e)}));';
const payload={worker:boot,fields,defaults};
const {outputFiles:[js]}=await build({entryPoints:['duel/studio/app.js'],bundle:true,write:false,format:'iife',charset:'utf8',target:'chrome112',
 minify:true,legalComments:'none',define:{TEST:'false',GUN_ICONS:JSON.stringify(icons)},
 loader:{...Object.fromEntries(['.webp','.png','.jpg','.avif','.wav','.mp3','.ogg','.woff2'].map(k=>[k,'dataurl'])),'.hdr':'binary'}});
const safe=s=>s.replace(/<\/script/gi,'<\\/script');
const credits=(await Promise.all(['LICENSE','THIRD_PARTY.md','FIELD-CREDITS.md','WEAPON-CREDITS.md','third-party/three.txt','third-party/retrofleshed.txt','third-party/lucide.txt','third-party/quickjs.txt','third-party/noble-hashes.txt'].map(read))).join('\n');
const html=(await read('duel/studio/base.html')).replace('/*game*/',()=>safe(js.text))
 .replace('__AUDIT__',()=>JSON.stringify(logs?.hash===doc.hash?logs.audit:null).replaceAll('<','\\u003c')).replace('__ENGINE__',()=>JSON.stringify(payload).replaceAll('<','\\u003c')).replace('__DATA__',()=>JSON.stringify(doc).replaceAll('<','\\u003c'))+'<!--'+credits.replaceAll('--','—')+'-->';

await mkdir('duel-output',{recursive:true});
const css=await read('duel/studio/style.css');
await writeFile(out,html.replace('/*style*/',()=>css));
console.log(out,(Buffer.byteLength(html)/1048576).toFixed(1),'MiB');
