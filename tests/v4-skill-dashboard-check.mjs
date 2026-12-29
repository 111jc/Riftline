// Keyboard, layout and PNG/JPEG asset checks for the local statistics page.
import assert from 'node:assert/strict';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {operatorSkills} from '../src/operator-skills.js';
const preview=process.argv.includes('--preview');
const root=resolve('tests/v4-output/skills');
const dir=preview?join(root,'preview'):resolve(process.argv[2]||'D:/断层行动/V4实机验收/质检/技能平衡');
const folder=join(root,'dashboard-'+(preview?'preview':'qa'));
await mkdir(folder,{recursive:true});
const result={checks:0,screens:[],errors:[],preview};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-background-networking','--disable-gpu','--mute-audio']});
try{
  result.browser=browser.version();
  const context=await browser.newContext({offline:true,viewport:{width:1440,height:960}});
  const page=await context.newPage();
  page.on('pageerror',e=>result.errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')result.errors.push(e.text().slice(0,320))});
  page.on('request',r=>{if(/^https?:/i.test(r.url()))result.errors.push(r.url())});
  await page.goto(pathToFileURL(join(dir,'平衡对照.html')).href);
  assert.equal(await page.evaluate(()=>navigator.onLine),false);
  const roles=await page.locator('#stats button').count();
  if(!preview)assert.equal(roles,15);
  assert.ok(roles>0);
  const links=await page.locator('nav a').evaluateAll(list=>list.map(x=>x.getAttribute('href')));
  assert.ok(links.every(x=>x&&!x.includes(':')));
  result.roles=roles;
  await page.screenshot({path:join(folder,'desktop.jpg'),quality:94});
  for(let i=0;i<roles;i++){
    const row=page.locator('#stats [data-actor="'+i+'"]');
    await row.click();
    assert.equal(await row.getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('#title').textContent(),operatorSkills[i].name);
    await page.waitForFunction(()=>document.getElementById('shot').naturalWidth>0);
    const shot=await page.locator('#shot').evaluate(async img=>{await img.decode();return [img.naturalWidth,img.naturalHeight]});
    assert.deepEqual(shot,[1440,810]);result.checks++;
  }
  await page.locator('#large').click();assert.equal(await page.locator('dialog').isVisible(),true);
  await page.keyboard.press('Escape');assert.equal(await page.locator('dialog').isVisible(),false);
  result.filters=await page.evaluate(count=>{
    const map=document.getElementById('map'),level=document.getElementById('level'),metric=document.getElementById('metric');
    let n=0;
    for(const region of map.options)for(const challenge of level.options)for(const name of metric.options){
      map.value=region.value;level.value=challenge.value;metric.value=name.value;
      metric.dispatchEvent(new Event('change'));
      const sample=16*(region.value==='*'?3:1)*(challenge.value==='*'?2:1);
      const buttons=document.querySelectorAll('#stats button');
      if(buttons.length!==count||!document.getElementById('context').textContent.includes('每组 '+sample+' 场'))throw Error('Bad filtered count');
      if(!document.getElementById('heading').textContent.includes(name.textContent))throw Error('Metric title');
      if(document.querySelectorAll('#stats [aria-pressed=true]').length!==1)throw Error('Missing selection');
      if([...document.querySelectorAll('.track i,.track u')].some(bar=>bar.getBoundingClientRect().width<0))throw Error('Negative width');
      if(/NaN|undefined|Infinity/.test(document.getElementById('stats').textContent))throw Error('Non-finite data');
      n++;
    }
    return n;
  },roles);
  assert.equal(result.filters,132);
  await page.locator('#map').selectOption('*');await page.locator('#level').selectOption('*');
  await page.locator('#metric').selectOption('objective');
  await page.locator('details summary').click();
  assert.equal(await page.locator('details tbody tr').count(),5);
  for(const [width,height] of [[1920,1080],[1440,900],[1180,768],[1031,740],[1024,768],[768,1024],[390,844],[360,800]]){
    await page.setViewportSize({width,height});
    const sample=await page.evaluate(()=>{
      const selection=document.querySelector('#stats [aria-pressed=true]');
      const needed=[...document.querySelectorAll('header,section,.stat,aside,.bar,dd,main')].filter(n=>n.scrollWidth-n.clientWidth>2).map(o=>o.nodeName+'.'+o.className);
      return {width:innerWidth,height:innerHeight,scroll:document.documentElement.scrollWidth,actor:selection.dataset.actor,needed};
    });
    result.screens.push(sample);assert.ok(sample.scroll<=width+1);
    if(width===390){
      await page.evaluate(()=>window.scrollTo(0,0));
      await page.screenshot({path:join(folder,'phone.jpg'),quality:94,fullPage:true});
    }
    assert.deepEqual(sample.needed,[]);
  }
  assert.deepEqual(result.errors,[]);
}finally{
  await browser.close();
  await writeFile(join(folder,'checks.json'),JSON.stringify(result,null,2));
}
console.log('Passed',result.roles,'outfits,',result.filters,'filter combinations and',result.screens.length,'viewports');
