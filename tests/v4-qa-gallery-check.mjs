// Exercise every local album link, loaded image and keyboard operation offline.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {existsSync} from 'node:fs';
import {options,file,ledger,save} from './v4-qa-lib.mjs';
const {check,errors,finish}=ledger();
const report={tested:[],layouts:[],errors};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-background-networking']});
const ctx=await browser.newContext({offline:true,viewport:{width:1576,height:936}});
const page=await ctx.newPage();
page.on('pageerror',e=>errors.push(['page',e.stack]));
page.on('requestfailed',r=>errors.push(['request',r.url().slice(0,130),r.failure()?.errorText]));
try{
  await page.goto(pathToFileURL(file('三视图.html')).href);
  const count=await page.locator('nav button').count();
  if(options.deliver)check(count===15,'roster length',count);
  const layout=async(name,width,height)=>{
    await page.setViewportSize({width,height});
    const sizes=await page.evaluate(()=>{
      const box=s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round)};
      return {scrollWidth:document.documentElement.scrollWidth,width:innerWidth,image:box('#image'),menu:box('#roster'),bar:box('#toolbar')};
    });
    report.layouts.push({name,...sizes});
    check(sizes.scrollWidth<=width+1,'overflow',name,sizes);
    if(options.shots)await page.screenshot({path:file('album-'+name+'.jpg'),type:'jpeg',quality:92});
  };
  await layout('desktop',1576,936);
  await layout('laptop',1280,720);
  await layout('mobile',390,820);
  await page.setViewportSize({width:1440,height:900});
  await page.keyboard.press('c');
  for(let i=0;i<count;i++){
    await page.locator('nav button').nth(i).click();
    for(const mode of ['a','b']){
      await page.keyboard.press(mode);
      const row=await page.evaluate(async()=>{
        const el=s=>document.getElementById(s);
        const id=document.querySelector('[aria-current="true"]').firstElementChild.textContent;
        await Promise.all(['image','ref'].map(k=>el(k).decode()));
        return {id,mode:el('a').getAttribute('aria-pressed')==='true'?'a':'b',image:el('image').getAttribute('src'),
          width:el('image').naturalWidth,height:el('image').naturalHeight,reference:el('ref').naturalWidth,
          viewer:el('live').href,compare:!el('comparison').hidden};
      });
      check(row.image.includes(row.id+'-'+mode.toUpperCase())&&row.mode===mode&&row.width>1200&&row.height>600&&row.reference>600&&row.compare,'wrong album image',row);
      report.tested.push(row);
    }
  }
  await page.keyboard.press('ArrowRight');
  check(await page.locator('nav button').first().getAttribute('aria-current')==='true','keyboard wrap');
  await page.keyboard.press('ArrowLeft');
  check(await page.locator('nav button').last().getAttribute('aria-current')==='true','reverse wrap');
}finally{await ctx.close();await browser.close();save('gallery-test.json',report,true)}
console.log(report.tested.length+' gallery panels',report.layouts);
finish();

