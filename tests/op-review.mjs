import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {writeFile,mkdir} from 'node:fs/promises';
const tests=dirname(fileURLToPath(import.meta.url));
const output=resolve(tests,'op-render');
await mkdir(output,{recursive:true});
const args=process.argv.slice(2);
const bundle=await build({entryPoints:[resolve(tests,'op-scene.js')],write:false,bundle:true,format:'iife'});
const errors=[];
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror',e=>{errors.push(e);console.log(e)});
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text());console.log(e.text())});
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  for(const name of args.length?args:['catalog','angle']){
    const img=await page.evaluate(n=>window.renderSample(n),name);
    await writeFile(resolve(output,name+'.png'),Buffer.from(img.split(',')[1],'base64'));
  }
}finally{await browser.close()}
if(errors.length)process.exitCode=1;
