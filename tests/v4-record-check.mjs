// Offline end-to-end player tests. No cookies, saved profiles or external URLs.
import {args,output,verify,url,openPage} from './v4-record-core.mjs';
import {join,resolve} from 'node:path';
import {readFile,writeFile,access} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
const preview=!!args.preview,dir=preview?verify:output;
const file=join(dir,'播放目录.html');
const {page,browser,errors}=await openPage({width:1600,height:900});
const network=[];
page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))network.push(r.url())});
const wait=async()=>page.waitForFunction(()=>!screenPlayer().error&&!screenPlayer().seeking&&screenPlayer().readyState>=2,null,{timeout:10000});
const state=async()=>page.evaluate(()=>{
  const video=screenPlayer(),current=document.querySelector('.chapter[aria-current="true"]');
  return {file:decodeURIComponent(video.currentSrc),w:video.videoWidth,h:video.videoHeight,duration:video.duration,
    chapter:current?.querySelector('b').innerText,seconds:video.currentTime,speed:video.playbackRate,
    paused:video.paused,hash:location.hash,failed:!document.querySelector('#failure').hidden};
});
const checks={resolution:[],files:[],network,errors};
try{
  await page.addInitScript(()=>{window.screenPlayer=()=>document.getElementById('screen')});
  await page.goto(url(file));
  const data=await page.evaluate(()=>JSON.parse(document.getElementById('bundle').textContent));
  if(!preview)assert.equal(data.length,6);
  assert.equal(await page.locator('.entry').count(),data.length);
  for(const [index,v] of data.entries()){
    for(const p of [v.file,v.sheet,v.poster,v.json])await access(resolve(dir,p));
    const button=page.locator('.entry').nth(index);
    await button.click();
    await wait();
    await page.evaluate(()=>screenPlayer().pause());
    const s=await state();
    assert.equal(s.failed,false);assert(s.file.endsWith(v.file));
    assert(Math.abs(s.duration-v.duration)<.045,'Incorrect duration for '+v.key);
    assert.equal(await page.locator('.chapter').count(),v.chapters.length);
    const n=v.chapters.length;
    const testChapters=[Math.floor(n/2),n-1,0];
    for(const j of testChapters){
      const c=v.chapters[j];
      await page.evaluate(index=>{
        document.querySelectorAll('.chapter')[index].click();
        screenPlayer().pause();
      },j);
      await wait();
      const snap=await state();
      assert(Math.abs(snap.seconds-c.start/v.fps)<.044,'Seek mismatch '+v.key+' #'+j+' '+JSON.stringify(snap));
      assert.equal(snap.chapter,c.name);
    }
    checks.files.push({key:v.key,width:s.w,height:s.h,duration:s.duration,testChapters});
  }
  const first=data[0],chapter=first.chapters.findIndex(c=>c.short==='Climb');
  await page.goto(url(file)+'#'+first.key+'/'+(chapter+1));
  await page.reload();
  await wait();
  assert.equal((await state()).chapter,first.chapters[chapter].name,'Chapter deep-link failed');
  await page.fill('#search','Climb');
  const visible=await page.locator('.chapter:visible').count();assert(visible>=1&&visible<first.chapters.length);
  await page.fill('#search','zzz-none');assert(await page.isVisible('#empty'));
  await page.fill('#search','');
  await page.selectOption('#speed','0.5');assert.equal((await state()).speed,.5);
  await page.click('#repeat');assert.equal(await page.locator('#repeat').getAttribute('aria-pressed'),'true');
  await page.evaluate(t=>{screenPlayer().currentTime=t},first.chapters[chapter].end/first.fps-.04);
  await wait();
  await page.evaluate(()=>screenPlayer().play());
  await page.waitForFunction(t=>screenPlayer().currentTime<t,timer(first,chapter),{timeout:3000});
  await page.evaluate(()=>screenPlayer().pause());
  await page.click('#repeat');
  await page.selectOption('#speed','1');
  await page.locator('h1').click();
  await page.keyboard.press('ArrowRight');await wait();
  assert.equal((await state()).chapter,first.chapters[chapter+1].name);
  await page.keyboard.press('ArrowLeft');await wait();
  const t=(await state()).seconds;
  await page.keyboard.press('.');await wait();
  assert(Math.abs((await state()).seconds-t-1/first.fps)<.002,'Frame advance failed');
  await page.keyboard.press(',');await wait();
  assert(Math.abs((await state()).seconds-t)<.002,'Frame rewind failed');
  const other=data.findIndex((v,i)=>i>0&&v.linked&&v.duration===first.duration);
  if(other>0){
    const wanted=t+.41;
    await page.evaluate(t=>{screenPlayer().currentTime=t},wanted);
    await wait();
    await page.locator('.entry').nth(other).click();await wait();
    const moved=await state();
    assert(moved.paused&&Math.abs(moved.seconds-wanted)<.002,'Did not preserve phase on operator switch');
    assert.equal(moved.chapter,first.chapters[chapter].name);
    await page.locator('.entry').nth(0).click();await wait();
    assert(Math.abs((await state()).seconds-wanted)<.002,'Lost frame position on return to mix');
    checks.matchFrameSwitch=true;
  }
  for(const [width,height] of [[1600,900],[1366,768],[1024,768],[430,932]]){
    await page.setViewportSize({width,height});
    await page.evaluate(async()=>{await document.fonts.ready;window.scrollTo(0,0)});
    const layout=await page.evaluate(()=>{
      const bad=[];
      for(const node of document.querySelectorAll('button,h1,.controls,.player,.links,.chapter b')){
        if(node.hidden||!node.offsetWidth)continue;
        if(node.scrollWidth>node.clientWidth+3)bad.push(node.textContent.slice(0,42));
      }
      return {bad,outer:document.documentElement.scrollWidth,inner:innerWidth,
        video:screenPlayer().getBoundingClientRect().toJSON()};
    });
    assert(layout.outer<=layout.inner+1,'Page overflow at '+width);
    assert.equal(layout.bad.length,0,'Text overflow at '+width+' '+JSON.stringify(layout.bad));
    await page.screenshot({path:join(verify,'index-'+width+'.png')});
    checks.resolution.push({width,height,layout});
  }
  assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
  await writeFile(join(verify,'player-tests.json'),JSON.stringify(checks,null,2),'utf8');
  console.log('[player] checked',checks.files.length,'files,',checks.resolution.length,'layouts and controls');
}finally{await browser.close()}
function timer(v,i){const ch=v.chapters[i];return (ch.start+ch.end)/2/v.fps}
