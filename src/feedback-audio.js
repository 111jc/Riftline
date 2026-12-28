import pcm from './feedback-waves.js';
import {shortCue,hitNames} from './feedback-cues.js';
import {feedbackSettings,factoryCodes} from './feedback-settings.js';
const key=i=>'riftline.custom.hit.1.'+i;
const bytes=b64=>Uint8Array.from(atob(b64),s=>s.charCodeAt(0));
const rand=(lo,hi)=>lo+Math.random()*(hi-lo);

// v2.1.0 synthesis, retained verbatim for the O slots.
function classic(id){
 const v=rand(.94,1.06),t=(...a)=>this.tone(...a),n=(...a)=>this.hiss(...a);
 const down=id==='down'||id==='finish',crit=id==='crit'||id==='finish';
 const shield=id==='plate'||id==='crack',gap=.026;
 n(520,.51,.115,gap);t(196,65,.32,.125,gap);
 n(3300,.24,.113,gap+.006,1.5);t(shield?1650:1050,shield?720:530,.186,.094,gap,'triangle');
 if(shield){
  t(2560*v,1410,.176,.146,.044);n(6500,.17,.122,.033);
  if(id==='crack'){
   n(2500,.55,.21,.052);t(1510,490,.32,.17,.045,'triangle');
   for(let k=0;k<6;k++)t(rand(1820,5240),rand(800,1900),.101,.207,.039+k*.021);
  }
 }
 if(crit){t(2220,3180,.213,.185,.026);t(3720,1570,.136,.26,.061);n(5400,.38,.142,.032)}
 if(down){
  t(510,115,.24,.197,.047,'triangle');t(108,37,.36,.228,.035);
  n(1420,.42,.197,.066);t(1220,1820,.217,.27,.084);t(2180,2770,.114,.22,.127);
 }
}

export class FeedbackBank{
 constructor(a){
  this.a=a;this.ready=new Map();this.loading=new Map();this.local=new Map();
  for(let k=0;k<6;k++)try{
   const b64=localStorage.getItem(key(k));
   if(!b64||b64.length>100000)continue;
   const data=new Int16Array(bytes(b64).buffer);
   if(data.length>36000||data.length<400)continue;
   this.local.set(k,this.buffer(data));
  }catch{}
  this.prepare();
 }
 buffer(data){
  const b=this.a.ctx.createBuffer(1,data.length,24000);
  b.copyToChannel(Float32Array.from(data,n=>n/32768),0);return b;
 }
 async replace(k,file){
  if(!file||file.size>5242880)throw Error('请选择 5 MB 内的短音效');
  const ctx=new OfflineAudioContext(1,1,24000);
  let b;
  try{b=await ctx.decodeAudioData(await file.arrayBuffer())}catch{throw Error('无法解码，请尝试 WAV 或 MP3')}
  if(b.duration>1.5||b.duration<.02)throw Error('请选择 0.02 至 1.5 秒的单次音效');
  const data=new Float32Array(b.length);
  for(let ch=0;ch<b.numberOfChannels;ch++){
   const x=b.getChannelData(ch);
   for(let j=0;j<x.length;j++)data[j]+=x[j]/b.numberOfChannels;
  }
  let max=0;
  for(const x of data)max=Math.max(max,Math.abs(x));
  if(!(max>.0001))throw Error('声音太小，请检查文件');
  const samples=Int16Array.from(data,(x,j)=>Math.round(23000*x/max*Math.min(1,j/32,(data.length-1-j)/288)));
  const raw=new Uint8Array(samples.buffer);
  let text='';
  for(let j=0;j<raw.length;j+=8192)text+=String.fromCharCode(...raw.subarray(j,j+8192));
  try{localStorage.setItem(key(k),btoa(text))}catch{throw Error('本地存储不可用，未覆盖原音效')}
  this.local.set(k,this.buffer(samples));
 }
 remove(k){localStorage.removeItem(key(k));this.local.delete(k)}
 prepare(){
  const f=this.a.profile.feedback??feedbackSettings();
  const list=new Set([...factoryCodes,...f.slots]);
  for(const id of list)this.load(id);
  for(const id of this.ready.keys())if(!list.has(id))this.ready.delete(id);
 }
 load(id){
  if(!pcm[id]||this.ready.has(id))return Promise.resolve();
  if(!this.loading.has(id)){
   const promise=this.a.ctx.decodeAudioData(bytes(pcm[id]).buffer).then(b=>{
    if(Math.abs(b.duration-(id<3?21.6:19.8))>.003)throw Error('Invalid feedback bank');
    this.ready.set(id,b);
   }).catch(()=>{}).finally(()=>this.loading.delete(id));
   this.loading.set(id,promise);
  }
  return this.loading.get(id);
 }
 play(a,k,preview=false){
  const c=a.ctx,setting=a.profile.feedback??feedbackSettings();
  let id=setting.slots[k];
  if(id===16&&!this.local.has(k))id=factoryCodes[k];
  const now=c.currentTime;
  if(!preview&&k<2&&now-(this.last??-1)<.031)return;
  if(!preview)this.last=now;
  if(!setting.volume)return;
  const voice=Object.create(a);
  voice.scale=1;voice.pan=0;voice.mix=c.createGain();
  voice.mix.gain.value=setting.volume/100;
  voice.mix.connect(a.mix);
  if(id===3){classic.call(voice,hitNames[k]);return}
  if(id===4&&a.samples.impacts){shortCue(voice,k);return}
  if(id===5&&a.samples.impacts){a.sampleImpact.call(voice,k);return}
  const b=id===16?this.local.get(k):this.ready.get(id);
  if(b){
   const s=c.createBufferSource();s.buffer=b;s.connect(voice.mix);
   if(id===16)s.start(now+.019);
   else{
    const len=id<3?1.2:1.1;
    s.start(now+.019,(6*setting.tail+k)*len,len-.001);
   }
  }else{
   this.load(id);
   if(k<3)voice.hiss(1150,.28,.085,.018);else classic.call(voice,hitNames[k]);
  }
 }
}

