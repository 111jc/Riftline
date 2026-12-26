import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
const tests=dirname(fileURLToPath(import.meta.url)),out=resolve(tests,'actor-out');
const names=process.argv.slice(2);
await mkdir(out,{recursive:true});
const pack=await build({entryPoints:[resolve(tests,'actor-preview.js')],bundle:true,write:false,format:'iife'});
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
  const page=await browser.newPage({viewport:{width:800,height:1000}});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e);console.log(e.stack)});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());console.log(m.text())});
  await page.addScriptTag({content:pack.outputFiles[0].text});
  for(const name of names.length?names:['team','helmets','infected','motion','angles','uniform']){
    const png=await page.evaluate(n=>window.compose(n),name);
    await writeFile(resolve(out,name+'.png'),Buffer.from(png.split(',')[1],'base64'));
  }
  if(errors.length)process.exitCode=1;
}finally{await browser.close()}
