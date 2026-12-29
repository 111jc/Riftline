import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const where=process.argv[2]?pathToFileURL(resolve(process.argv[2])+'/'):new URL('../duel/studio/',import.meta.url);
const {framePlan,crossed,audibleCrossed,visualLifetime,recordedOrigin,visualRandom}=await import(new URL('replay-clock.js',where));
const {timeline,sample,cameraPlan}=await import(new URL('timeline.js',where));
const scene=readFileSync(new URL('scene.js',where),'utf8');
const round={start:0,index:0},event={type:'shot',t:1,a:[1,0,0],b:[2,0,0]};
function walk(times){
 let cursor=null,old=-1,seen=[],frames=[];
 for(const t of times){
  const p=framePlan(cursor,round,t);
  if(p.reset){old=-1;seen=[];frames=[];}
  for(let n=p.first;n<=p.end;n++){frames.push(n);seen.push(...crossed([event],old,n));old=n}
  cursor=p.cursor;
 }
 return {seen:seen.map(e=>({age:visualLifetime(e,old).age,remaining:visualLifetime(e,old).remaining})),frames};
}
let failures=0;
function check(name,fn){
 try{fn();console.log('PASS '+name)}catch(e){failures++;console.error('FAIL '+name+' :: '+e.message)}
}
check('continuous 50ms..360ms steps retain the event once',()=>{
 const rows=[50,60,90,100,150,180,200,250,360].map(ms=>({ms,events:walk([0,ms/1000]).seen.length}));
 console.log(JSON.stringify(rows));assert(rows.every(x=>x.events===1));
});
check('same target time has the same canonical history after seek or low-FPS playback',()=>{
 const regular=Array.from({length:121},(_,n)=>n/60);
 const a=walk(regular),b=walk([0,.2,.5,.9,1.4,2]),c=walk([0,2.1,1,2]);
 assert.deepEqual(a,b);assert.deepEqual(a,c);
 assert.equal(a.frames.length,121);
 console.log('121 canonical recorded frames and identical event age in all three histories');
});
check('discrete recorded state changes at event tick',()=>{
 const p=(id,hp=100)=>({id,weapon:0,actor:0,pos:[0,0,0],eyePos:[0,1,0],yaw:0,pitch:0,hp,armor:0});
 const doc={format:'riftline.duel/1',map:0,config:{hz:60},roster:[{name:'A'},{name:'B'}],
   rounds:[{index:0,ticks:4,center:[0,0,0],frames:[{t:0,p:[p('A'),p('B')]},{t:2,p:[p('A'),p('B',80)]},
   {t:4,p:[p('A'),p('B',80)]}],events:[{type:'hit',t:1,by:'A',to:'B',amount:20,armor:0}]}]};
 const tl=timeline(doc),live=tl.rounds[0].live;
 const values=[.5,1,1.5].map(t=>sample(tl,live+t/60).p[1].hp);
 console.log(JSON.stringify(values));assert.deepEqual(values,[100,80,80]);
});
check('crossed third-person visual uses the immutable recorded origin',()=>{
 assert.deepEqual(recordedOrigin(event),[1,0,0]);
 assert(scene.includes('const origin=recordedOrigin(e)')&&scene.includes('else g.fx.muzzle(point)'));
});
check('short visual lifetime uses event timestamp, not draw interval',()=>{
 const early=visualLifetime({t:1},6),late=visualLifetime({t:6},6);
 console.log(JSON.stringify({early,late}));assert.equal(early.remaining,0);assert.equal(late.remaining,.057);
 assert(scene.includes('visualLifetime(studio.lastFlash.e,s.tick+s.after*hz)'));
 const previous=Math.random,run=()=>visualRandom(round,event,0,()=>[Math.random(),Math.random()]);
 assert.deepEqual(run(),run());assert.equal(Math.random,previous);
});
check('pause and explicit seek do not re-emit crossed audio or stale short effects',()=>{
 const prev={r:round,tick:0,time:0},target={r:round,tick:1,time:1/60};
 assert.equal(audibleCrossed([event],prev,target,true).length,0);
 assert.equal(audibleCrossed([event],null,target,false).length,0);
 assert.equal(audibleCrossed([event],target,target,false).length,0);
 const cursor=framePlan(null,round,.05).cursor,paused=framePlan(cursor,round,.05);
 assert(paused.first>paused.end,'Same target must not re-run animation events');
 assert.equal(visualLifetime(event,7).remaining,0);
});
check('rewind then normal playback traverses each visual event once',()=>{
 const before={r:round,tick:0,time:0},after={r:round,tick:2,time:2/60};
 assert.equal(audibleCrossed([event],after,before,false).length,0);
 assert.equal(audibleCrossed([event],before,after,false).length,1);
 assert.equal(audibleCrossed([event],after,after,false).length,0);
 assert.deepEqual(walk([0,2/60,0,2/60]),walk([0,2/60]));
});
check('same camera time and plan remain history independent',()=>{
 const r0={index:0,start:0,live:1,ticks:120,finish:3,end:4,traces:[],kills:[]};
 const s={r:r0,time:2,tick:60,after:0,over:false};
 const first=cameraPlan(s);cameraPlan({...s,time:1.05,tick:3});
 assert.deepEqual(cameraPlan(s),first);
});
assert(scene.includes('framePlan(studio.actorCursor')&&scene.includes('framePlan(studio.povCursor'));
console.log(failures?'FAIL '+failures+' replay clock checks':'PASS all replay clock and boundary checks');
process.exitCode=failures?1:0;
