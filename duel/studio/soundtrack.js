// Print the exact simulation timeline into a stereo in-game effects track,
// independent of how fast the machine can draw the 3D scene. No music/mic.
import {Sound} from '../../src/audio.js';
import {FeedbackBank} from '../../src/feedback-audio.js';
import {Vector3} from 'three';
import {sample,cameraPlan} from './timeline.js';
import rifle from '../../assets/rifle.wav';
import light from '../../assets/light.wav';
import blast from '../../assets/blast.wav';
import reload from '../../assets/reload.wav';
import impacts from '../../assets/impacts.wav';
// Mixing a full match in one context makes thousands of dormant sound
// nodes participate in every 128-sample audio quantum. Render one round at
// a time and concatenate on exact sample boundaries instead.
export async function soundtrack(tl,view){
 const samples=new Int16Array(Math.ceil(tl.total*48000)*2);
 for(const r of tl.rounds){
  const start=Math.round(r.start*48000),end=Math.round(r.end*48000);
  const round={...r,start:0,live:r.live-r.start,finish:r.finish-r.start,end:r.end-r.start};
  const chunk=await printRound({total:(end-start)/48000,rounds:[round]},view,end-start);
  samples.set(chunk,start*2);
 }
 const raw=new Uint8Array(samples.buffer);let data='';
 for(let i=0;i<raw.length;i+=24576)data+=btoa(String.fromCharCode(...raw.subarray(i,i+24576)));
 return data;
}
async function printRound(tl,view,length){
 const rate=48000,ctx=new OfflineAudioContext(2,length,rate);
 const bus=Object.create(Sound.prototype);let now=0;
 // Web Audio nodes use the original context, Sound's scheduling helpers see
 // a virtual event time. Never start a live device for offline exports.
 bus.ctx=new Proxy(ctx,{get(o,k){
  if(k==='currentTime')return now;
  const v=o[k];return typeof v==='function'?v.bind(o):v;
 }});
 bus.profile=view.g.profile;bus.samples={};bus.scale=1;bus.pan=0;
 const master=ctx.createGain(),lim=ctx.createDynamicsCompressor();
 lim.threshold.value=-15;lim.knee.value=12;lim.attack.value=.002;lim.release.value=.14;
 bus.mix=ctx.createGain();bus.mix.gain.value=.69;bus.mix.connect(lim).connect(master).connect(ctx.destination);
 master.gain.setValueAtTime(0,0);master.gain.linearRampToValueAtTime(.91,.12);
 master.gain.setValueAtTime(.91,tl.total-.4);master.gain.linearRampToValueAtTime(0,tl.total);
 bus.noise=ctx.createBuffer(1,rate*3,rate);
 const noise=bus.noise.getChannelData(0);
 for(let i=0;i<noise.length;i++)noise[i]=Math.random()*2-1;
 const wind=ctx.createBufferSource(),air=ctx.createBiquadFilter(),volume=ctx.createGain();
 wind.buffer=bus.noise;wind.loop=true;air.frequency.value=410;volume.gain.value=.062;
 wind.connect(air).connect(volume).connect(bus.mix);wind.start(0);
 await Promise.all(Object.entries({rifle,light,blast,reload,impacts}).map(async([id,url])=>{
  bus.samples[id]=await ctx.decodeAudioData(Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0)).buffer);
 }));
 bus.feedback=new FeedbackBank(bus);await Promise.all(bus.feedback.loading.values());
 const at=a=>new Vector3().fromArray(a);
 for(const r of tl.rounds){
  const cue=new Set();
  for(const e of r.events){
   now=r.live+e.t/60;
   const state=sample(tl,now),pilot=cameraPlan(state).focus,index=e.by==='A'?0:1;
   const me=pilot===index,who=state.p[pilot],listener=at(who.eyePos);
   if(e.type==='shot'){
    const key=e.t+e.by;
    if(cue.has(key))continue;
    cue.add(key);
    if(me)bus.play('gun',view.g.tuned[e.gun]);
    else bus.play('enemy',view.g.tuned[e.gun],at(e.a),listener,who.yaw);
   }else if(e.type==='blast')bus.play('blast',0,at(e.pos),listener,who.yaw);
   else if(e.type==='hit'){
    if(me||e.kill)bus.play(e.kill?e.head?'finish':'down':e.head?'crit':e.armor?'plate':'bodyHit');
    else bus.play('hurt');
   }else if(e.type==='beam')bus.play('enemy',1,at(e.a),listener,who.yaw);
   else if(e.type==='cloud'&&!cue.has('mist'+e.t)){bus.play('mist',0,at(e.pos),listener,who.yaw);cue.add('mist'+e.t)}
   else if(e.type==='throw')bus.play('switch');
   else if(e.type==='skill')bus.play('deploy',0,at(e.pos),listener,who.yaw);
   else if(e.type==='shock')bus.play('scan');
  }
  for(let j=0;j<2;j++){
   let walk=0,reloading=false,sliding=false;
   for(const frame of r.frames){
    now=r.live+frame.t/60;
    const q=frame.p[j],viewer=frame.p[cameraPlan(sample(tl,now)).focus];
    if(!sliding&&q.slide)bus.play('slide',0,at(q.pos),at(viewer.eyePos),viewer.yaw);
    sliding=q.slide>0;
    if(q.walk>walk+3.3&&q.grounded&&!q.slide){
     bus.play('step',q.sprint>.4?1:0,at(q.pos),at(viewer.eyePos),viewer.yaw);walk=q.walk;
    }
    if(q.reload>0&&!reloading)bus.play('reload',q.reload);
    reloading=q.reload>0;
   }
  }
 }
 const output=await ctx.startRendering(),n=output.length;
 const left=output.getChannelData(0),right=output.getChannelData(1),samples=new Int16Array(n*2);
 for(let k=0;k<n;k++)for(let j=0;j<2;j++)samples[k*2+j]=Math.min(32767,Math.max(-32767,Math.round((j?right:left)[k]*32767)));
 return samples;
}
