import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {outputFiles:[bundle]}=await build({entryPoints:['src/audio.js'],bundle:true,format:'iife',globalName:'sfx',write:false,loader:{'.wav':'dataurl','.mp3':'dataurl'}});
const browser=await chromium.launch({headless:true,channel:'msedge'});
try{
 const p=await browser.newPage();
 await p.evaluate(()=>{for(const k of ['setPointerCapture','requestPointerLock','requestFullscreen'])Element.prototype[k]=()=>{throw Error(k)};window.focus=()=>{throw Error('focus')};});
 await p.addScriptTag({content:bundle.text});
 const result=await p.evaluate(async()=>{
  const snd=new sfx.Sound({sound:80,music:0});snd.start();
  for(let k=0;k<300&&(!snd.samples.impacts||!snd.samples.rifle);k++)await new Promise(r=>setTimeout(r,20));
  if(snd.samples.impacts?.duration!==7.2)throw Error('missing bank');
  await Promise.all([...snd.feedback.loading.values()]);
  if(!snd.feedback.ready.has(2))throw Error('Light body bank failed to decode');
  const names=['bodyHit','plate','crack','crit','down','finish'];
  const c=new OfflineAudioContext(1,48000*7,48000);
  const mix=c.createGain(),lim=c.createDynamicsCompressor();
  lim.threshold.value=-15;lim.ratio.value=5;lim.attack.value=.002;lim.release.value=.14;lim.knee.value=30;
  mix.gain.value=.72;mix.connect(lim).connect(c.destination);
  const a=Object.create(snd);a.ctx=c;a.mix=mix;
  const times=[...names.map((id,i)=>[i*.65,id,false]),...[0,1,2,0,4,1,3,5].map((v,i)=>[4.1+i*.22,names[v],true])];
  const jobs=times.map(([at,id,fire])=>c.suspend(at+.04).then(async()=>{if(fire)a.play('gun',0);a.play(id);await c.resume()}));
  const rendered=await c.startRendering();await Promise.all(jobs);const x=rendered.getChannelData(0);
  const peaks=times.map(([at])=>x.slice(at*48000,(at+.22)*48000).reduce((m,v)=>Math.max(m,Math.abs(v)),0));
  const pcm=Int16Array.from(x,n=>Math.round(32767*n));
  return {peaks,data:await new Promise(resolve=>{let fr=new FileReader();fr.onload=()=>resolve(fr.result.split(',')[1]);fr.readAsDataURL(new Blob([pcm]))})}
 });
 assert(result.peaks.every(x=>x>.03&&x<1));
 console.log('six impact cues + eight firing events',result.peaks.map(x=>x.toFixed(2)).join(' '));
 const x=Buffer.from(result.data,'base64'),w=Buffer.alloc(44);
 w.write('RIFF');w.writeUInt32LE(x.length+36,4);w.write('WAVEfmt ',8);w.writeUInt32LE(16,16);w.writeUInt16LE(1,20);w.writeUInt16LE(1,22);w.writeUInt32LE(48000,24);w.writeUInt32LE(96000,28);w.writeUInt16LE(2,32);w.writeUInt16LE(16,34);w.write('data',36);w.writeUInt32LE(x.length,40);
 await mkdir('tests/impact',{recursive:true});await writeFile('tests/impact/cues.wav',Buffer.concat([w,x]));
}finally{await browser.close()}
