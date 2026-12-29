// Real CSS and UI components in an isolated offline Edge context. By default
// this exercises the built game. --layout renders just the menu components in
// memory to test breakpoints while model files are being generated.
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile,stat} from 'node:fs/promises';
import {resolve,basename} from 'node:path';
import {pathToFileURL} from 'node:url';
import {V4_LIST} from '../src/v4/catalog.js';
import {operatorMissions} from '../src/v4/missions.js';
import {operatorSkills} from '../src/operator-skill-data.js';
import {normalize,storeKey} from '../src/data.js';
import {icons} from '../tools/silhouettes.mjs';
const layout=process.argv.includes('--layout');
const file=process.argv.find(a=>a.endsWith('.html'))||'断层行动.html';
const dir='tests/v4-output/missions/'+(layout?'layout':'built');
const legacy=normalize({actor:1,suit:4,head:7,vest:3,gear:[1,2,7],load:[2],coins:437,
 chapter:2,unlocked:3,primary:43,secondary:5,quality:1,music:0,sound:0});
delete legacy.duties;
await mkdir(dir,{recursive:true});
const errors=[],log={mode:layout?'Isolated UI components (no 3D)':'Offline built game with 3D',rows:[],screens:[]};
if(!layout){
 const meta=await stat(file);
 Object.assign(log,{file:basename(file),fileTimeUTC:meta.mtime.toISOString(),size:meta.size});
}
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-background-networking','--mute-audio','--autoplay-policy=no-user-gesture-required']});
try{
 const context=await browser.newContext({offline:true,viewport:{width:1440,height:810}});
 const page=await context.newPage();
 log.browser=browser.version();
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,320))});
 await page.addInitScript(([key,p])=>{
  window.__RIFTLINE_NO_CAPTURE__=true;
  if(location.protocol==='file:'&&!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(p));
 },[storeKey,legacy]);
 if(layout){
  const css=await Promise.all(['style','v2','v3','v4/crew'].map(n=>readFile('src/'+n+'.css','utf8')));
  const js=await build({stdin:{contents:`
   import * as UI from './src/ui.js';
   import {normalize,tunedGun,weapons} from './src/data.js';
   import {missionFor} from './src/v4/missions.js';
   UI.initUI();
   const p=normalize(${JSON.stringify(legacy)});p.duties.OP02=75;p.duties.OP12=12;
   let tab=1;const main=document.getElementById('screen');
   function paint(){
    const scroll=document.getElementById('crewRows')?.scrollTop;
    main.innerHTML=UI.wardrobe(p,tab);UI.focusCrew(scroll);
   }
   document.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    const val=Number(b.dataset.val),act=b.dataset.act;
    if(act==='dressActor')p.actor=val;
    else if(act==='dressTab')tab=val+1;
    else if(act==='style')p[['actor','suit','vest','head'][tab]]=val;
    else return;
    paint();
   });
   window.component={p,paint,range(){
    const d=document.getElementById('dialog');d.hidden=false;
    d.innerHTML=UI.rangeSelector({profile:p,index:0,tuned:weapons});
   },summary(){
    const d=document.getElementById('dialog');d.hidden=false;
    d.innerHTML=UI.summary({profile:p,mode:0,field:{name:'赭岩矿区'},stats:{kills:1,hits:2,shots:3,heads:0},time:113,
      end:{win:true,reason:'成功带回数据',coins:176,xp:225,duty:{...missionFor(p.actor),value:missionFor(p.actor).goal}}});
   }};
   paint();
  `,resolveDir:process.cwd()},bundle:true,write:false,charset:'utf8',format:'iife',
   define:{GUN_ICONS:JSON.stringify(icons)},
   loader:Object.fromEntries(['.webp','.png','.jpg','.avif','.wav','.mp3','.ogg','.woff2'].map(k=>[k,'dataurl']))});
  await page.setContent('<!doctype html><html lang="zh-CN"><head><meta charset="utf8"><meta name="riftline-version" content="4"><style>'+css.join('\n')+'</style></head><body><div id="app"></div></body></html>');
  await page.addScriptTag({content:js.outputFiles[0].text});
 }else{
  await page.goto(pathToFileURL(resolve(file)).href,{timeout:150000});
  assert.equal(await page.evaluate(()=>typeof window.dev),'undefined');
  assert.equal(await page.evaluate(()=>navigator.onLine),false);
  await page.locator('nav [data-act=dress]').click({timeout:60000});
 }
 const select=(i)=>page.locator('#crewRows [data-act="dressActor"][data-val="'+i+'"]').click({timeout:15000});
 const snap=async name=>page.screenshot({path:dir+'/'+name+'.jpg',quality:93,animations:'disabled'});
 const profile=()=>page.evaluate(key=>window.component?.p??JSON.parse(localStorage.getItem(key)),storeKey);
 // The offline client has no debug object. Check actual composed viewer pixels,
 // not just DOM labels. Distinct edges across most of the frame height reject
 // the empty studio backdrop while an outfit is still being decoded.
 async function actualFrame(id){
  const viewer=page.locator('#viewer');
  let frame;
  for(let i=0;i<12;i++){
   const pic=await viewer.screenshot({type:'jpeg',quality:95,path:dir+'/'+id+'.jpg'});
   frame=await page.evaluate(async data=>{
    const image=new Image();image.src='data:image/jpeg;base64,'+data;await image.decode();
    const {width:w,height:h}=image,cv=document.createElement('canvas');cv.width=w;cv.height=h;
    const ctx=cv.getContext('2d');ctx.drawImage(image,0,0);
    const a=ctx.getImageData(0,0,w,h).data;let edges=0,rows=0,first=h,last=0;
    for(let y=2;y<h-2;y++){
     let n=0;
     for(let x=2;x<w-2;x++){
      const k=4*(y*w+x);
      if(Math.abs(a[k]-a[k-4])+Math.abs(a[k+1]-a[k-3])+Math.abs(a[k+2]-a[k-2])>55)n++;
     }
     if(n>=3){edges+=n;rows++;first=Math.min(first,y);last=y}
    }
    return {edges,rows,first,last,w,h};
   },pic.toString('base64'));
   if(frame.rows>frame.h*.45&&frame.edges>frame.h*3)return frame;
   await page.waitForTimeout(275);
  }
  throw Error(id+' did not render a full character '+JSON.stringify(frame));
 }
 assert.equal(await page.locator('#crewRows button').count(),15);
 for(const e of V4_LIST){
  await select(e.index);if(!layout)await page.waitForTimeout(360);
  const chosen=await page.locator('#crewRows .chosen').getAttribute('data-val');
  assert.equal(Number(chosen),e.index);
  assert.equal(await page.locator('.aptitude b').textContent(),operatorSkills[e.index].name);
  assert.equal(await page.locator('.dutyCard b').textContent(),operatorMissions[e.index].name);
  assert.equal(await page.locator('.dutyCard p').textContent(),operatorMissions[e.index].desc);
  assert.equal((await profile()).actor,e.index);
  const frame=layout?undefined:await actualFrame(e.id);
  log.rows.push({id:e.id,skill:operatorSkills[e.index].name,mission:operatorMissions[e.index].name,frame});
 }
 await page.locator('#crewRows .chosen').focus();await page.keyboard.press('Home');await page.keyboard.press('Enter');
 assert.equal((await profile()).actor,0);
 await page.keyboard.press('End');await page.keyboard.press('Enter');
 assert.equal((await profile()).actor,14);
 if(!layout)await page.waitForTimeout(1400);
 for(const [width,height] of [[1920,1080],[1440,810],[1280,720],[1024,768],[960,540],[844,390],[640,360],[568,320],[768,1024],[390,844],[320,640]]){
  await page.setViewportSize({width,height});
  await page.waitForTimeout(layout?65:250);
  await select(14);
  await page.waitForTimeout(layout?40:320);
  const visual=await page.evaluate(()=>{
   const find=q=>document.querySelector(q),rect=q=>find(q).getBoundingClientRect();
   const details=q=>{const e=find(q);return {w:e.clientWidth,h:e.clientHeight,overflowX:e.scrollWidth-e.clientWidth,overflowY:e.scrollHeight-e.clientHeight}};
   const card=rect('.crew .chosen'),rail=rect('.crew');
   const overlaps=(a,b)=>{const A=rect(a),B=rect(b);return A.left<B.right&&A.right>B.left&&A.bottom>B.top&&A.top<B.bottom};
   const clipped=Array.from(document.querySelectorAll('.crew button,.legacyStyles button,.crewTitle h1,.sectionName,button[data-act=spin],.aptitude>div,.dutyCard>div')).filter(e=>e.scrollWidth>e.clientWidth+1);
   return {viewer:details('#viewer'),list:details('.crew'),right:details('.outfit'),body:details('.wardrobe'),
    clipped:clipped.map(e=>e.innerText.slice(0,32)),shown:card.top>=rail.top-1&&card.bottom<=rail.bottom+1,
    overlap:overlaps('.crew','#viewer')||overlaps('#viewer','.outfit')||overlaps('.crew','.outfit')||overlaps('header','.wardrobe')||overlaps('footer','.wardrobe')};
  });
  log.screens.push({width,height,...visual});
  if([1440,960,844,568,390,320].includes(width))await snap(width+'x'+height);
  console.log(width,height,JSON.stringify(visual));
 }
 await page.setViewportSize({width:1440,height:810});
 for(const [act,val] of [['style',6],['dressTab',1],['style',4],['dressTab',2],['style',5]])await page.locator('[data-act="'+act+'"][data-val="'+val+'"]').first().click();
 const result=await profile();
 assert.deepEqual([result.actor,result.suit,result.vest,result.head,result.coins,result.primary,result.unlocked,result.gear],[14,6,4,5,437,43,3,[1,2,7]]);
 if(layout){
  await page.evaluate(()=>component.range());
  assert.equal(await page.locator('[data-act=trainGun]').count(),164);
  assert.equal(await page.locator('[data-act=follow]').count(),1);
  await snap('range');
  await page.evaluate(()=>component.summary());
  assert.match(await page.locator('.dutyResult').textContent(),/守住侧翼.*60 行动币/);await snap('summary');
 }else{
  await page.reload({timeout:120000});await page.locator('nav [data-act=dress]').click();
  assert.equal(await page.locator('.crew .chosen').getAttribute('data-val'),'14');
  assert.equal(await page.locator('#viewer canvas').count(),1);
  await page.waitForTimeout(1600);await snap('restored');
 }
 log.error=errors;
 await writeFile(dir+'/audit.json',JSON.stringify(log,null,2));
 assert.deepEqual(errors,[]);
 for(const s of log.screens){
  assert.ok(s.viewer.w>110&&s.viewer.h>155&&s.shown&&!s.overlap,'framing '+s.width);
  assert.deepEqual(s.clipped,[],'clipped '+s.width);
  assert.ok(s.body.overflowX<=1&&s.right.overflowX<=1&&s.list.overflowX<=1,'horizontal overflow '+s.width);
 }
 console.log('All 15 operators + '+log.screens.length+' viewport sizes passed',dir);
}finally{await browser.close()}
