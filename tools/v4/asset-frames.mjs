import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {resolve,join,basename} from 'node:path';
import {gzipSync} from 'node:zlib';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const folder=resolve(process.env.V4_FRAMES||'tests/v4-output/assets/final');
await mkdir(folder,{recursive:true});
const entry=join(folder,'control.html');
const bundle=await build({
  entryPoints:['tools/v4/asset-screen.js'],bundle:true,minify:true,format:'iife',write:false,target:'chrome112',
  loader:{'.webp':'dataurl'},
  plugins:[{name:'raw-v4',setup(ctx){
    ctx.onLoad({filter:/\.glb$/},async({path})=>({contents:gzipSync(await readFile(process.env.V4_BAKE?join(resolve(process.env.V4_BAKE),basename(path)):path),{level:6}),loader:'base64'}));
  }}]
});
const code=bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
await writeFile(entry,'<!doctype html><meta charset=utf-8><script>'+code+'</script>');
const views=[
  ['front',{az:0,el:.025}],['side',{az:Math.PI/2,el:.025}],['back',{az:Math.PI,el:.025}],
  ['stride',{clip:'Run',phase:.46,az:1.2,el:.13,span:2.23,w:900}],
  ['jump',{clip:'Rifle_Jump',phase:.43,az:1.14,el:.09,dy:.24,span:2.44,w:900}],
  ['crouch',{clip:'Rifle_Crouch',phase:.52,az:-.58,el:.06,dy:-.26,span:1.55,w:900}],
  ['prone',{clip:'Prone',phase:.65,az:1.41,el:.48,dy:-.67,span:1.48,w:1176,h:720}],
  ['helmet',{bone:'Head',dy:.067,span:.51,az:.68,el:.10,w:860,h:700}],
  ['trigger',{clip:'Glove',phase:.42,bone:'HandR',second:'Middle1R',span:.302,az:1.66,el:.18,w:860,h:700}],
  ['open-hand',{clip:'Grenade_Throw',phase:.58,bone:'Middle1R',span:.30,az:.88,el:.075,w:860,h:700}],
  ['shoulder',{clip:'Rifle_Walk',phase:.68,bone:'UpperArmR',dy:-.047,span:.52,az:1.92,el:.28,w:860,h:700}],
  ['elbow',{clip:'Rifle_Run',phase:.24,bone:'ForearmL',second:'HandL',mix:.23,span:.42,az:-1.39,el:.22,w:860,h:700}],
  ['chest',{bone:'Chest',dy:.09,span:.66,az:.48,el:.18,w:860,h:700}],
  ['pack',{clip:'Walk',phase:.36,bone:'Chest',dy:.09,span:.73,az:2.67,el:.12,w:860,h:700}],
  ['knees',{clip:'Rifle_Crouch',phase:.46,bone:'ShinR',span:.56,az:.84,el:.12,w:860,h:700}],
  ['pockets',{clip:'WalkLeft',phase:.34,bone:'ThighR',dy:-.18,span:.52,az:1.75,el:.11,w:860,h:700}],
  ['boot',{clip:'Walk',phase:.37,bone:'FootR',second:'ToeR',mix:.5,dy:.065,span:.36,az:.78,el:.32,w:860,h:700}]
];
const brief=process.argv.includes('--brief'),all=process.argv.includes('--all');
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--disable-background-timer-throttling']});
const errors=[];
try{
  const page=await browser.newPage({offline:true,viewport:{width:1440,height:900}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600));});
  await page.goto(pathToFileURL(entry).href);
  const results={browser:browser.version(),gpu:await page.evaluate(()=>assetsAudit.gpu),errors,views:{}};
  console.log(results.browser,results.gpu);
  for(const base of (brief?['M01']:['M01','OP01','OP05'])){
    for(const [view,opts] of views){
      if(!all&&base!=='M01'&&!['front','side','back','stride','helmet','pack','chest'].includes(view))continue;
      const key=base+'-'+view;
      const entry=results.views[key]={base,view,opts,layers:{}};
      for(const lod of ['original','near','mid','far']){
        if(!all&&opts.bone&&(lod==='far'||lod==='mid'))continue;
        const {image,...metrics}=await page.evaluate(s=>assetsAudit.record(s),{base,lod,...opts});
        const filename=key+'-'+lod+'.png';
        await writeFile(join(folder,filename),Buffer.from(image.split(',')[1],'base64'));
        entry.layers[lod]={...metrics,filename};
      }
    }
    console.log('rendered',base);
  }
  results.dispose=await page.evaluate(()=>assetsAudit.clear());
  console.log('dispose',results.dispose.after,results.dispose.memory);
  await writeFile(join(folder,'frames.json'),JSON.stringify(results,null,2));
  if(errors.length)throw Error(JSON.stringify(errors));
}finally{await browser.close();}

