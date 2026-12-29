import {chromium} from 'playwright-core';
import {join,resolve} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {readFile,writeFile,mkdir,access} from 'node:fs/promises';
import {digest} from './glb.mjs';
import assert from 'node:assert/strict';

const out=resolve(process.env.V4_PROOF||'D:/断层行动/V4实机验收/模型优化');
const files=JSON.parse(await readFile(join(out,'数据/图像摘要.json'),'utf8'));
for(const file of files){
  const data=await readFile(join(out,file.path));
  assert.equal(data.length,file.bytes);
  assert.equal(digest(data),file.sha256);
}
const destination=resolve('tests/v4-output/assets/proof');
await mkdir(destination,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-gpu','--disable-webgl','--disable-accelerated-2d-canvas']});
try{
  const page=await browser.newPage({offline:true,viewport:{width:1440,height:900}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,300));});
  await page.goto(pathToFileURL(join(out,'同帧对照.html')).href);
  async function shot(name){
    await page.evaluate(()=>Promise.all(Array.from(document.images).map(i=>i.decode())));
    const layout=await page.evaluate(()=>({
      width:innerWidth,content:document.documentElement.scrollWidth,title:document.getElementById('title').textContent,
      change:document.getElementById('change').textContent,caption:document.getElementById('caption').textContent
    }));
    assert.equal(layout.width,layout.content);
    assert(layout.title&&layout.change.startsWith('−'));
    await page.screenshot({path:join(destination,name+'.png'),fullPage:true});
    return layout;
  }
  const output=[await shot('scene')];
  await page.click('[data-layout="wipe"]');
  await page.click('[data-shot="boot"]');
  await page.locator('#range').fill('36');
  output.push(await shot('wipe'));
  await page.click('[data-source="control"]');
  await page.selectOption('#actor','OP05');
  await page.click('[data-level="far"]');
  await page.click('[data-shot="stride"]');
  await page.click('[data-layout="pair"]');
  output.push(await shot('control'));
  await page.setViewportSize({width:390,height:844});
  await page.selectOption('#actor','OP01');
  await page.click('[data-source="scene"]');
  output.push(await shot('mobile'));
  const views=await page.evaluate(async()=>{
    const result=[];
    for(const actor of ['M01','OP01','OP05'])for(const pane of ['scene','control']){
      const sel=document.querySelector('#actor');
      sel.value=actor;sel.dispatchEvent(new Event('change'));
      document.querySelector('[data-source="'+pane+'"]').click();
      const shots=[...document.querySelectorAll('[data-shot]')].map(x=>x.dataset.shot);
      for(const name of shots)for(const layer of pane==='scene'?['near']:['near','mid','far']){
        document.querySelector('[data-shot="'+name+'"]').click();
        if(pane!=='scene')document.querySelector('[data-level="'+layer+'"]').click();
        const imgs=[document.getElementById('left'),document.getElementById('right')];
        await Promise.all(imgs.map(i=>i.decode()));
        if(imgs.some(i=>!i.naturalWidth)||document.body.innerText.includes('undefined'))throw Error(name);
        result.push([actor,pane,name,layer]);
      }
    }
    return result;
  });
  assert.equal(views.length,178);
  await page.goto(pathToFileURL(join(out,'资产核验.html')).href);
  const pages=await page.evaluate(()=>({
    tables:document.querySelectorAll('table').length,
    links:[...document.links].map(a=>a.href),size:[document.documentElement.scrollWidth,innerWidth]}));
  assert.equal(pages.tables,6);
  assert.equal(pages.size[0],pages.size[1]);
  for(const path of pages.links)await access(fileURLToPath(path));
  assert.equal(errors.length,0);
  const report={files:files.length,errors,documentLinks:pages.links.length,output,checks:views.length};
  await writeFile(join(destination,'proof-check.json'),JSON.stringify(report,null,2));
  console.log(report);
}finally{await browser.close();}

