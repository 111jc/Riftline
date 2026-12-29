// Independent replay-timing regression. No production mutation, no browser, no referee rerun.
// It executes source-extracted scheduling slices with render stubs; it is not a WebGL acceptance test.
// Once timing moves into a dedicated pure helper, replace the extraction anchors with that direct import.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import vm from 'node:vm';
import {timeline,sample,clamp} from '../duel/studio/timeline.js';

if(process.argv[2]||existsSync(new URL('../duel/studio/replay-clock.js',import.meta.url))){
 await import('./rift-replay-clock.mjs');
}else{
const scene=readFileSync(new URL('../duel/studio/scene.js',import.meta.url),'utf8');
const effects=readFileSync(new URL('../src/effects.js',import.meta.url),'utf8');
function extract(str,from,to) {
  const a=str.indexOf(from), b=str.indexOf(to,a+from.length);
  assert(a>=0&&b>a,'Replay implementation changed: update extraction anchors');
  return str.slice(a,b);
}
const timing=extract(scene,'const prev=studio.last,seek=','const plan=studio.mode');
const seekCleanup=extract(scene,'if(seek){screen.lastShadow=','g.time=time;');
const eventDispatch=extract(scene,'if(!seek&&tick>prev.tick){','if(!seek&&!silent)');
const advanceCode=extract(effects,'function advance(age,dt,life){','\n\n').trim();
const flashTTL=Number(effects.match(/this\.flashTime=(\.\d+);this\.flashAge=0;/)?.[1]);
assert(flashTTL>0,'Flash lifetime source not found');
const flashStep=effects.match(/this\.flashAge=advance\(this\.flashAge,dt,\.\d+\);this\.flashTime=Math\.max\(0,\.\d+-this\.flashAge\);/)?.[0];
assert(flashStep,'Flash advance source not found');
assert(scene.includes('g.fx.update(dt);screen.draw'),'Update ordering changed: adjust regression harness');
const context=vm.createContext({});
const run=vm.runInContext(
  '(function(s,studio,screen,actors,g,audio,v,eyes,i,silent,clamp,hz){' +
  'const {r,p,tick,time,over,after}=s;\n'+timing+'\n'+seekCleanup+'\n'+eventDispatch+
  '\n g.fx.update(dt); return {seek,dt};})',context);
const stepFlash=vm.runInContext('(function(dt){'+advanceCode+'\n'+flashStep+'})',context);
class Vec {
  constructor(a){this.a=[...a]}
  addScaledVector(v,s){this.a=this.a.map((x,i)=>x+v.a[i]*s);return this}
}
const vec=x=>new Vec(x);
function player(id,hp=100){
  return {id,weapon:0,actor:0,pos:[0,0,0],eyePos:[0,1,0],yaw:0,pitch:0,hp,armor:0};
}
function recording(){
  const frames=[{t:0,p:[player('A'),player('B')]},{t:2,p:[player('A'),player('B',80)]},{t:4,p:[player('A'),player('B',80)]}];
  return timeline({format:'riftline.duel/1',map:0,config:{hz:60},
    roster:[{name:'A'},{name:'B'}],rounds:[{index:0,ticks:4,frames,events:[{type:'hit',t:1,by:'A',to:'B',amount:20}],center:[0,0,0]}]});
}
const visualEvent=t=>({id:1,type:'shot',t,gun:0,by:'A',a:[1,0,0],b:[2,0,0]});
function replaySlice({time,prevTime,eventTick,eyes=true,seek=false,pose=[9,0,0]}){
  const r={index:0,events:[visualEvent(eventTick)]},p=[player('A'),player('B')];
  const s={r,p,tick:time*60,time,over:false,after:0};
  const studio={last:seek?null:{r,p,tick:prevTime*60,time:prevTime}};
  const screen={},calls=[],actors=[{model:{getMuzzle:()=>vec(pose)},pos:vec(pose)},{model:{getMuzzle:()=>vec([0,0,0])},pos:vec([0,0,0])}];
  const fx={
    flashAge:0,flashTime:0,
    weapon(){calls.push({kind:'weapon'});this.flashAge=0;this.flashTime=flashTTL},
    muzzle(point){calls.push({kind:'muzzle',origin:[...point.a]})},
    tracer(a,b){calls.push({kind:'tracer',origin:[...a.a]})},
    update(dt){if(this.flashTime>0)stepFlash.call(this,dt)}
  };
  const g={fx,arms:{muzzle:vec(pose),boreDir:vec([1,0,0])},aim:vec([1,0,0]),
    tuned:[{}],ads:0,camera:{position:vec([0,0,0])},yaw:0};
  const res=run(s,studio,screen,actors,g,{play(){}},vec,eyes,0,true,clamp,60);
  return {calls,flashAge:fx.flashAge,flashTime:fx.flashTime,...res};
}
function countEvents(result){return result.calls.filter(x=>x.kind==='weapon'||x.kind==='muzzle').length}
let fail=0;
function check(name,fn){
  try{fn();console.log('PASS '+name)}
  catch(e){fail++;console.error('FAIL '+name+'\n  '+e.message)}
}
// A browser RAF at 4x may advance 200-360ms of replay time continuously.
check('continuous playback keeps the event at all 50ms..360ms steps',()=>{
  const rows=[50,60,90,100,150,180,200,250,360].map(ms=>{
    const x=replaySlice({time:ms/1000,prevTime:0,eventTick:1});return {ms,seek:x.seek,count:countEvents(x)}
  });
  const lost=rows.filter(x=>x.count!==1);
  console.log('  observed '+JSON.stringify(rows));
  assert.equal(lost.length,0,'Continuous time jumps lost '+lost.map(x=>x.ms+'ms').join(', '));
});
check('same target time has the same effect when sequentially played or seeked',()=>{
  const target=0.050,options={time:target,prevTime:0.030,eventTick:3};
  const played=replaySlice(options),seeked=replaySlice({...options,seek:true});
  console.log('  sequential '+JSON.stringify(played)+'; seek '+JSON.stringify(seeked));
  assert.equal(countEvents(seeked),countEvents(played),'Same-frame seek drops the event');
  assert.equal(seeked.flashTime,played.flashTime,'Same-frame seek loses visual age');
});
check('discrete state changes at the recorded event, not before or after',()=>{
  const tl=recording(),live=tl.rounds[0].live;
  const actual=[.5,1,1.5].map(t=>sample(tl,live+t/60).p[1].hp);
  console.log('  at tick 0.5, 1.0, 1.5 '+JSON.stringify(actual));
  actual.forEach((x,i)=>assert(Math.abs(x-[100,80,80][i])<1e-6,'Discrete state stays at the older keyframe past its event: '+JSON.stringify(actual)));
});
check('a crossed third-person visual event uses its event-time origin',()=>{
  // Synthetic spatial coordinates are purely a rendering fixture; the event-time
  // and current-frame mock poses intentionally differ.
  const x=replaySlice({time:.05,prevTime:0,eventTick:1,eyes:false,pose:[9,0,0]});
  const origin=x.calls.find(e=>e.kind==='muzzle')?.origin;
  console.log('  recorded origin [1,0,0], current pose origin '+JSON.stringify(origin));
  assert.equal(JSON.stringify(origin),JSON.stringify([1,0,0]),'Visual event uses the current-frame pose instead of event-time pose');
});
check('transient visual age follows actual event timestamp instead of render turn',()=>{
  // Use actual effects.advance/flash-step source. Near and old events cross the
  // same frame interval; only the new one should still be visible.
  const early=replaySlice({time:.1,prevTime:0,eventTick:1});
  const late=replaySlice({time:.1,prevTime:0,eventTick:6});
  console.log('  TTL '+flashTTL+'s; 83ms-old '+JSON.stringify({age:early.flashAge,left:early.flashTime})+
    '; new '+JSON.stringify({age:late.flashAge,left:late.flashTime}));
  assert.equal(early.flashTime,0,'Expired visual event appears as a fresh event');
  assert(late.flashTime>0,'New visual event should remain visible');
  assert(early.flashAge>late.flashAge,'Aged visual states differ by playback timestamp');
});
console.log(fail?'BASELINE/REGRESSION: '+fail+' timing checks failed':'PASS: all replay timing checks');
process.exitCode=fail?1:0;


}
