// Run from the repository root. The shipping file never requests a server.
// --fast reads unmodified art by file URL. --staging produces a complete
// offline candidate under tests without touching the current public copy.
import {build} from 'esbuild';
import {readFile,mkdir,open,rename,stat} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {promisify} from 'node:util';
import {gzip} from 'node:zlib';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {icons} from '../silhouettes.mjs';
import {wardrobePlugin} from './wardrobe.mjs';
import {V4_SOURCE_NAMES} from '../../src/v4/motion-actions.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const fast=process.argv.includes('--fast'),staging=process.argv.includes('--staging');
const assets=process.env.RIFTLINE_ASSET_ROOT||'D:/断层行动';
const v4=join(assets,'断层行动_M01_V4_男性干员完整包/Faultline_M01_V4');
const guides=join(assets,'FPS角色建模与动作参考包_v1/FPS_Reference');
const outfits=join(assets,'断层行动_干员着装建模参考_12套/Faultline_Operators');
const temp=join(root,'tests/v4-output/review'),release=join(assets,'V4实机验收');
const out=fast?join(temp,'preview.html'):staging?join(temp,process.argv.includes('--check-ui')?'candidate-ui.html':'candidate.html'):join(release,'动作验收.html');
const req=createRequire(import.meta.url),zip=promisify(gzip);
const read=path=>readFile(resolve(root,path),'utf8');
const scriptText=text=>text.replace(/<\/script/gi,'<\\/script');
const license=async name=>{
  let path=dirname(req.resolve(name));
  for(let i=0;i<6;i++,path=dirname(path)){
    try{return await read(join(path,'LICENSE'));}catch{}
  }
  throw Error('License missing for '+name);
};
async function artIndex(){
  const source=await read(join(v4,'Start.html'));
  // Read only the literal reference images and the hand-authored matching
  // table. No code or pre-rendered comparison plates from the GLB viewer.
  const prefix='const refs=',i=source.indexOf(prefix),j=source.indexOf(',thumbs=',i);
  if(i<0||j<=i)throw Error('Missing M01 reference art');
  const raw=JSON.parse(source.slice(i+prefix.length,j));
  const keys=source.match(/const refKeys='([^']+)'/)?.[1]?.split(' ');
  if(keys?.length!==V4_SOURCE_NAMES.length)throw Error('Reference/action count mismatch');
  return Object.fromEntries(V4_SOURCE_NAMES.map((name,index)=>{
    const key=keys[index],row=raw[key];
    return [name,{key,title:row.title,url:row.url}];
  }));
}
const art=await artIndex();
const manifest=JSON.parse(await read(join(outfits,'manifest.json')));
const thumbPath=join(temp,'thumbnails.json');
const thumbs=await read(thumbPath).then(JSON.parse).catch(()=>({}));
const links=new Map(),files=new Map(),sheets={};
for(const [name,row] of Object.entries(art)){
  const id='ref-'+row.key;
  links.set(id,row.url);art[name]={id,key:row.key,title:row.title};
}
// The original FPS sheets include indexed panel rectangles and the two
// source GIFs. Embed the user-provided files intact, replacing earlier JPEG
// previews wherever the source IDs coincide.
const fpsArt={};
const pack=JSON.parse(await read(join(guides,'manifest.json')));
for(const key of ['B08','C10','L02','L04','D02','D03','D04','A04','A05','A06']){
  const entry=pack.items.find(item=>item.id===key);
  if(!entry)throw Error('Missing motion art: '+key);
  const {title,format,note,panels,frames,frameDurationMs}=entry;
  const id='ref-'+key;
  links.delete(id);
  files.set(id,join(guides,entry.path));
  fpsArt[key]={id,title,format,note,panels,frames,frameDurationMs};
}
for(const item of manifest.outfits){
  const {id,design,notes,files:source}=item;
  const row=sheets[id]={design,notes};
  for(const [letter,file] of Object.entries(source)){
    row[letter]='ref-'+id+'-'+letter;files.set(row[letter],join(outfits,file));
  }
}
sheets.M01={A:'ref-M01-A',B:'ref-C01',C:'ref-A05',design:'M01 蓝灰基准套装',notes:'站立三视图、抵肩瞄准与双手接触参考取自 V4 原包。'};
files.set('ref-M01-A',join(v4,'Reference/A02.png'));
const credits=await Promise.all([read('LICENSE'),license('three'),license('lucide'),
  read('FIELD-CREDITS.md'),read('WEAPON-CREDITS.md'),read('third-party/retrofleshed.txt'),
  'Sky: Poly Haven, Evening Road 01 (Pure Sky), Kloofendal 48d Partly Cloudy Pure Sky and Kloppenheim 01 (Pure Sky), CC0.',
  'V4 models, animations and original concept artwork are supplied locally for this project.']);

const {outputFiles:[js]}=await build({
  absWorkingDir:root,entryPoints:['src/v4/review.js'],bundle:true,format:'iife',write:false,
  charset:'utf8',target:'chrome112',minify:!fast,legalComments:'none',
  define:{TEST:'false',GUN_ICONS:JSON.stringify(icons)},
  plugins:[wardrobePlugin(),{name:'operator-assets',setup(ctx){
    ctx.onLoad({filter:/\.glb$/},async({path})=>({
      contents:await zip(await readFile(path),{level:fast?1:6}),loader:'base64'
    }));
  }}],
  loader:{...Object.fromEntries(['.webp','.png','.jpg','.avif','.wav','.mp3','.ogg','.woff2'].map(k=>[k,'dataurl'])),'.hdr':'binary'}
});
const shell=await read('src/v4/review.tpl');
const [head,tail]=shell.replace('%CSS%',await read('src/v4/review.css')).split('<!-- BUNDLE -->');
if(!tail)throw Error('Missing HTML injection point');
await mkdir(dirname(out),{recursive:true});
const tmp=out+'.building-'+process.pid;
const f=await open(tmp,'w');
const block=(id,value)=>f.writeFile('<script type="application/octet-stream" id="'+id+'">'+value+'</script>\n');
try{
  await f.writeFile(head);
  await block('reviewData',scriptText(JSON.stringify({art,sheets,thumbs,fpsArt})));
  for(const [id,url] of links)await block(id,url);
  for(const [id,path] of files){
    const gif=path.toLowerCase().endsWith('.gif');
    const url=fast&&!gif?pathToFileURL(path).href:'data:image/'+(gif?'gif':'png')+';base64,'+(await readFile(path)).toString('base64');
    await block(id,url);
  }
  await f.writeFile('<script>'+scriptText(js.text)+'</script>\n');
  await f.writeFile('<!-- '+credits.join('\n').replaceAll('--','—')+' -->'+tail);
}finally{await f.close();}
await rename(tmp,out);
console.log(out,((await stat(out)).size/1048576).toFixed(2)+' MiB',
  links.size+' pose sheets',files.size+' original reference files',Object.keys(thumbs).length+' thumbnails');
