import {gzipSync} from 'node:zlib';
import {build} from 'esbuild';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {dirname,join} from 'node:path';
import {icons} from './silhouettes.mjs';
import {wardrobePlugin} from './v4/wardrobe.mjs';
const req=createRequire(import.meta.url);
const read=path=>readFile(path,'utf8');
const {version}=JSON.parse(await read('package.json'));
if(!/^\d+\.\d+\.\d+$/.test(version))throw Error('Expected M.m.p version');
const test=process.argv.includes('--test'),arena=process.argv.includes('--arena');
const {outputFiles:[js],metafile}=await build({
  entryPoints:[arena?'src/arena-app.js':'src/main.js'],bundle:true,format:'iife',write:false,charset:'utf8',
  plugins:[wardrobePlugin(),{name:'operator-assets',setup(ctx){
    ctx.onLoad({filter:/\.glb$/},async({path})=>({
      contents:gzipSync(await readFile(path),{level:6}),loader:'base64'
    }));
  }}],
  target:'chrome112',metafile:true,minify:!test,legalComments:'none',define:{TEST:String(test),GUN_ICONS:JSON.stringify(icons)},
  loader:{...Object.fromEntries(['.webp','.png','.jpg','.avif','.wav','.mp3','.ogg','.woff2'].map(k=>[k,'dataurl'])),'.hdr':'binary'}
});
const archives=Object.keys(metafile.inputs).filter(x=>x.endsWith('.glb')).map(x=>x.replaceAll('\\','/')).sort();
if(archives.join('|')!=='assets/v4/far.glb|assets/v4/mid.glb|assets/v4/near.glb')
  throw Error('Unexpected playable character archives: '+archives.join(', '));
const license=async name=>{let path=dirname(req.resolve(name));for(let i=0;i<6;i++,path=dirname(path)){
  try{return await read(join(path,'LICENSE'))}catch{}
}throw Error(name+' license');};
const credits=await Promise.all([read('LICENSE'),license('three'),license('lucide'),read('FIELD-CREDITS.md'),read('WEAPON-CREDITS.md'),read('third-party/retrofleshed.txt'), 'Sky: Poly Haven, Evening Road 01 (Pure Sky), Kloofendal 48d Partly Cloudy Pure Sky and Kloppenheim 01 (Pure Sky), CC0.']);
const html=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><meta name="riftline-version" content="${version}"><title>断层行动  /  RIFTLINE</title><style>${await read('src/style.css')}${await read('src/v2.css')}${await read('src/v3.css')}${await read('src/v4/crew.css')}${arena?await read('src/arena.css'):''}</style></head><body><div id="app"></div><script>${js.text.replace(/<\/script/gi,'<\\/script')}</script><!-- ${credits.join('\n').replaceAll('--','—')} --></body></html>`;
const custom=process.argv.find(arg=>arg.startsWith('--out='))?.slice(6);
const out=custom||(arena?(test?'tests/arena-debug.html':'server/arena.html'):test?'tests/debug.html':'断层行动.html');
await mkdir(dirname(out),{recursive:true});
await writeFile(out,html);
if(!custom&&!arena&&!test&&process.argv.includes('--release-asset'))await writeFile('Riftline.html',html);
console.log(out,(Buffer.byteLength(html)/1048576).toFixed(2),'MB');
