// Real isolated WebGL validation of presentation-only replay boundaries.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const html=resolve(process.argv[2]||'tests/character-candidates/replay-d/观战台-候选.html');
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--disable-background-networking','--mute-audio','--autoplay-policy=no-user-gesture-required']});
const errs=[];
try{
 const page=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
 page.on('pageerror',e=>errs.push(String(e)));
 page.on('request',req=>{if(/^https?:/.test(req.url()))errs.push('unexpected network request')});
 await page.goto(pathToFileURL(html).href+'#export&q=1');
 await page.waitForFunction(()=>window.riftExport,null,{timeout:120000});
 const measurement=await page.evaluate(()=>{
  const exp=window.riftExport,view=exp.view,rows=view.doc.rounds;
  let match;
  for(const r of rows){
   const [,,finish]=exp.rounds[r.index];
   const [,live]=exp.rounds[r.index];
   const own=r.events.filter(e=>e.type==='shot'&&e.by==='A');
   const found=own.find(e=>e.t>=6&&live+e.t/60+.15<finish&&!own.some(x=>x!==e&&x.t>e.t&&x.t-e.t<10)&&
    r.frames[Math.min(r.frames.length-1,Math.floor(e.t/2))].p[0].ads<.6);
   if(found){match={r,e:found,live};break;}
  }
  if(!match)throw Error('No suitable recorded visual-only test event');
  const {r,e,live}=match,at=live+e.t/60,active=at+.004,prior=at-.06,expired=at+.135;
  exp.setMode('eyes');
  const get=t=>{
   exp.renderAt(t,1/60,false);
   const g=view.g,fx=g.fx,flash=!!(fx.flash?.visible||fx.jets?.visible);
   return {t,flash,traceCursor:fx.traceCursor,eventId:view.lastFlash?.e?.id??null,
    fixedFrame:view.fxCursor?.frame??null,actorFrame:view.actorCursor?.frame??null,
    pos:g.camera.position.toArray(),quat:g.camera.quaternion.toArray()};
  };
  get(prior);const forward=get(active);
  const paused=get(active);const pausedAgain=get(active);
  const late=get(expired);
  get(prior);const rewind=get(active);
  const lateAgain=get(expired);
  // Backward seek directly to exactly the same active time.
  const direct=get(active);
  return {round:r.index,eventId:e.id,at,forward,paused,pausedAgain,late,rewind,lateAgain,direct};
 });
 console.log(JSON.stringify(measurement,null,2));
 const {forward,paused,pausedAgain,late,rewind,lateAgain,direct,eventId}=measurement;
 for(const one of [forward,paused,pausedAgain,rewind,direct]){
  assert(one.flash,'Expected active short visual effect at target frame');
  assert.equal(one.eventId,eventId);
  assert.equal(one.traceCursor,forward.traceCursor,'Repeated or missing visual dispatch at same target time');
  assert.deepEqual(one.pos,forward.pos,'Different camera position at identical target time');
  assert(one.quat.every((v,i)=>Math.abs(v-forward.quat[i])<1e-10),'Different camera rotation at identical target time');
 }
 assert(!late.flash&&!lateAgain.flash,'Expired visual effect leaked into later frame');
 assert.deepEqual(late.pos,lateAgain.pos);
 assert.equal(late.traceCursor,lateAgain.traceCursor);
 assert.deepEqual(errs,[]);
 console.log('PASS real WebGL pause/forward/back seek/revisit/camera boundaries');
}finally{await browser.close()}
