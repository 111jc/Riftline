// Pin the game source for every worker in one run, including when another
// development branch is changing the workspace during a long comparison.
import {build} from 'esbuild';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const options=process.argv.slice(2);
const label=options.find(x=>x.startsWith('--name='))?.slice(7)||'pilot';
assert.ok(/^[a-z0-9_-]+$/i.test(label));
const out=resolve('tests/v4-output/skills');
await mkdir(out,{recursive:true});
const {outputFiles:[bundle],metafile}=await build({entryPoints:['tests/v4-skill-balance.mjs'],bundle:true,platform:'node',
  packages:'external',format:'esm',target:'node22',charset:'utf8',metafile:true,write:false,legalComments:'none'});
const hash=value=>createHash('sha256').update(value).digest('hex');
const digest=hash(bundle.contents),runtime=resolve(out,'run-'+digest.slice(0,16)+'.mjs');
const manifest={node:process.version,runtime:digest,options,
  inputs:Object.fromEntries(await Promise.all(Object.keys(metafile.inputs).map(async k=>[k,hash(await readFile(k))])))};
if(options.includes('--v4')){
  const assets=await Promise.all(['near','mid','far'].map(async tier=>{
    const key=tier+'.glb',bytes=await readFile(resolve('assets/v4',key));
    manifest.inputs['assets/v4/'+key]=hash(bytes);return {key,bytes};
  }));
  const assetHash=hash(Buffer.concat(assets.map(a=>a.bytes))).slice(0,16);
  process.env.RIFTLINE_SKILL_LOD=resolve(out,'assets-'+assetHash);
  await mkdir(process.env.RIFTLINE_SKILL_LOD,{recursive:true});
  for(const {key,bytes} of assets)await writeFile(resolve(process.env.RIFTLINE_SKILL_LOD,key),bytes);
  manifest.assetHash=assetHash;
}
await writeFile(runtime,bundle.contents);
console.log('Pinned',Object.keys(metafile.inputs).length,'modules',digest);
async function run(name,args){
  await writeFile(resolve(out,name+'.sources.json'),JSON.stringify({...manifest,options:args},null,2));
  await new Promise((ok,fail)=>{
    const worker=spawn(process.execPath,[runtime,...args],{stdio:'inherit',windowsHide:true});
    worker.on('error',fail);worker.on('exit',code=>code===0?ok():fail(Error('simulation exit '+code)));
  });
}
if(options.includes('--stacked')||options.includes('--rated')){
  const shared=options.filter(s=>s!=='--stacked'&&s!=='--rated'&&!s.startsWith('--name=')&&!s.startsWith('--modify='));
  await run(label+'-before',[...shared,'--name='+label+'-before','--modify='+JSON.stringify({2:{stackLimit:null}})]);
  await run(label+'-after',[...shared,'--name='+label+'-after','--modify='+JSON.stringify({2:{stackLimit:.85,rated:options.includes('--rated')}})]);
}else if(options.includes('--paired')){
  const shared=options.filter(s=>s!=='--paired'&&!s.startsWith('--name=')&&!s.startsWith('--modify='));
  // Only these cooldowns differed in the pilot. Keep the game, controller
  // and all other stats identical, even if new code landed since that pilot.
  const before={0:{cooldown:22},2:{cooldown:30},3:{cooldown:25},8:{cooldown:24},10:{cooldown:24}};
  await run(label+'-before',[...shared,'--name='+label+'-before','--modify='+JSON.stringify(before)]);
  await run(label+'-after',[...shared,'--name='+label+'-after']);
}else await run(label,options);
