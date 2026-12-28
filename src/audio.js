import {FeedbackBank} from './feedback-audio.js';
import {rand,clamp} from './data.js';
import score from '../assets/score.mp3';
import rifle from '../assets/rifle.wav';
import light from '../assets/light.wav';
import reload from '../assets/reload.wav';
import blast from '../assets/blast.wav';
import impacts from '../assets/impacts.wav';
const cues={bodyHit:0,plate:1,crack:2,crit:3,down:4,finish:5};
export class Sound {
 constructor(profile){this.profile=profile;this.samples={};this.music=new Audio(score);this.music.loop=true;this.menu=true;this.ready=false;this.pan=0;this.scale=1;}
 start(){
  if(this.ctx){if(this.ctx.state==='suspended')this.ctx.resume();return}
  if(!window.AudioContext)return;
  const c=this.ctx=new AudioContext({latencyHint:'interactive'});
  let mix=this.mix=c.createGain(),lim=c.createDynamicsCompressor();
  lim.threshold.value=-15;lim.ratio.value=5;lim.attack.value=.002;lim.release.value=.14;mix.connect(lim).connect(c.destination);
  this.set();this.menuMode(this.menu);
  let noise=this.noise=c.createBuffer(1,c.sampleRate*2,c.sampleRate),buf=noise.getChannelData(0);
  for(let i=0;i<buf.length;i++)buf[i]=Math.random()*2-1;
  for(const [id,url] of Object.entries({rifle,light,reload,blast,impacts}))c.decodeAudioData(Uint8Array.from(atob(url.split(',')[1]),ch=>ch.charCodeAt(0)).buffer).then(b=>{this.samples[id]=b}).catch(()=>{});
  this.feedback=new FeedbackBank(this);
  const loop=(type,freq,vol)=>{
   let s=type==='ambient'?c.createBufferSource():c.createOscillator();
   const g=c.createGain(),b=c.createBiquadFilter();
   b.type='lowpass';b.frequency.value=freq;
   if(type==='ambient'){s.buffer=noise;s.loop=true}else{s.type=type;s.frequency.value=freq*.3}
   s.connect(b).connect(g).connect(mix);g.gain.value=vol;s.start();return {g,s,b};
  };
  this.wind=loop('ambient',380,0);this.engine=loop('sawtooth',172,0);this.hum=loop('triangle',250,0);
  // Rotor downwash is a periodic pressure envelope around turbulent air.
  const waves=c.createBuffer(1,c.sampleRate*4,c.sampleRate),air=waves.getChannelData(0);
  let low=0;
  for(let i=0;i<air.length;i++){
   const t=i/c.sampleRate;
   const a=(t*17+.093*Math.sin(3.141593*t))%1;
   low=low*.96+(Math.random()-.5)*.28;
   const kick=Math.exp(-a*5.2)*Math.sin(a*27);
   air[i]=low*(.25+.77*Math.pow(.5+.5*Math.cos(a*6.283),4))+kick*.73;
  }
  const rot=this.rotor=c.createBufferSource(),rg=this.downwash=c.createGain();
  rot.buffer=waves;rot.loop=true;rg.gain.value=0;rot.connect(rg).connect(mix);rot.start();this.ready=true;
 }
 set(){this.music.muted=!!this.muted;this.music.volume=this.profile.music*.004;if(this.mix)this.mix.gain.value=this.muted?0:this.profile.sound*.009}
 menuMode(b){
  this.menu=b;
  if(!this.ctx)return;
  if(b&&this.profile.music)this.music.play().catch(()=>{});else this.music.pause();
  this.motor(-1,0,false);
 }
 motor(id,speed,on=true){
  if(!this.ready)return;
  let t=this.ctx.currentTime,heli=id===2;
  if(on&&t<this.motorTick&&this.motorId===id)return;
  this.motorTick=t+.035;this.motorId=id;
  this.downwash.gain.setTargetAtTime(heli?.25:id===3?.021:0,t,.19);
  this.rotor.playbackRate.setTargetAtTime(id===3?3.2:.91+Math.abs(speed)*.006,t,.17);
  this.wind.g.gain.setTargetAtTime(on?(this.ambientVolume||.048):0,t,.1);
  this.engine.g.gain.setTargetAtTime(id<0?0:id===3?.023:heli?.045:.072,t,.1);
  this.hum.g.gain.setTargetAtTime(id<0?0:id===3?.021:heli?.028:.055,t,.08);
  this.engine.s.frequency.setTargetAtTime((id===3?143:heli?26:id===1?60:34)+Math.abs(speed)*(heli?.35:3.3),t,.1);
  this.hum.s.frequency.setTargetAtTime((id===3?176:heli?68:57)+Math.abs(speed)*(heli?1.1:4.7),t,.11);
 }
 atmosphere(g){
  if(!this.ready)return;
  const t=this.ctx.currentTime;
  if(this.nextAtmosphere>t)return;
  this.nextAtmosphere=t+.17;
  const c=g.camera.position;
  const interior=g.field.ceiling(c.x,c.z,c.y,.19)-c.y<13;
  this.insideRoom=interior;
  const wind=this.wind,coast=g.field.theme==='port';
  const elevation=Math.min(1,c.y/22);
  wind.b.frequency.setTargetAtTime((interior?230:coast?680:470)+150*elevation,t,.24);
  const volume=interior?.017:coast?.082:.071;
  this.ambientVolume=volume*(.87+.17*Math.sin(g.time*.73)+.2*elevation);
  if(g.profile.quality>=3&&coast&&!interior){
   this.pan=rand(-.73,.73);this.scale=.62;
   this.hiss(rand(3900,6400),.019,.54,0,.42);
   this.hiss(rand(1000,1800),.038,.63,.093,.66);
   this.hiss(rand(2900,6500),.024,.021,.042);
  }
  if(g.profile.quality>=3&&!interior&&Math.random()<.032){
   this.pan=rand(-.64,.64);this.scale=.5;
   this.hiss(coast?190:260,.164,1.33,0,.72);
   this.hiss(coast?960:390,.086,1.15,.21,.72);
  }
  this.pan=0;this.scale=1;
 }
 emit(s,gain,duration,wait,filter=null,decay=0){
  const c=this.ctx,g=c.createGain(),t=c.currentTime+wait,peak=Math.max(.0001,gain*this.scale);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+.0015);
  if(decay)g.gain.exponentialRampToValueAtTime(.00001,t+duration);
  else{g.gain.setValueAtTime(peak,t+duration*.8);g.gain.linearRampToValueAtTime(0,t+duration)}
  (filter?s.connect(filter):s).connect(g);
  if(this.pan){let p=c.createStereoPanner();p.pan.value=this.pan;g.connect(p).connect(this.mix)}
  else g.connect(this.mix);
  if(s.buffer===this.noise)s.start(t,Math.random()*.35);else s.start(t);s.stop(t+duration+.005);
 }
 tone(hz,to,vol,duration,wait=0,type='sine'){
  const c=this.ctx,s=c.createOscillator(),t=c.currentTime+wait;s.type=type;
  s.frequency.setValueAtTime(hz,t);s.frequency.exponentialRampToValueAtTime(to,t+duration);
  this.emit(s,vol,duration,wait,null,1);
 }
 hiss(freq,vol,duration,delay=0,q=.6){
  let s=this.ctx.createBufferSource(),f=this.ctx.createBiquadFilter();s.buffer=this.noise;f.type='bandpass';f.frequency.value=freq;f.Q.value=q;
  this.emit(s,vol,duration,delay,f,1);
 }
 sample(id,rate,gain,delay=0,cutoff=14500){
  const b=this.samples[id];if(!b)return;
  let s=this.ctx.createBufferSource();s.buffer=b;s.playbackRate.value=rate;
  let f=this.ctx.createBiquadFilter();f.frequency.value=cutoff;this.emit(s,gain,b.duration/rate,delay,f);
 }
 point(pos,listener,yaw){
  if(!pos||!listener){this.scale=1;this.pan=0;return 0}
  const d=Math.max(1,pos.distanceTo(listener));
  this.scale=clamp(14/(d+8),.095,1);
  this.pan=clamp(((pos.x-listener.x)*Math.cos(yaw)-(pos.z-listener.z)*Math.sin(yaw))/d,-.91,.91);return d;
 }
 sampleImpact(kind){
  const b=this.samples.impacts;
  if(!b)return;
  const variant=this.lastCue===undefined?Math.floor(Math.random()*3):(this.lastCue+1+Math.floor(Math.random()*2))%3;
  this.lastCue=variant;
  const s=this.ctx.createBufferSource(),g=this.ctx.createGain();
  s.buffer=b;s.playbackRate.value=rand(.978,1.022);
  g.gain.value=[.57,.54,.63,.65,.79,.8][kind];s.connect(g).connect(this.mix);
  s.start(this.ctx.currentTime+.022,(kind*3+variant)*.4,.398);
 }
 play(id,value=0,pos=null,listener=null,yaw=0){
  if(!this.ctx||!this.profile.sound)return;
  const d=this.point(pos,listener,yaw),v=rand(.94,1.06),t=(...a)=>this.tone(...a),n=(...a)=>this.hiss(...a);
  switch(id){
   case 'gun':case 'enemy':{
    const gun=typeof value==='object'?value:null;
    let far=id==='enemy',i=gun?.base??value,rate=[1,1.32,.77,.66,.86,1.16,.72][i]*v*(gun?.pitch||1);
    if(far)this.scale*=.7;
    else{
     const level=this.profile.feedback?.report??100;
     if(!level)return;
     this.scale*=level/100;
     // Optional reflections are deliberately confined to the player gun bus.
     if(this.profile.feedback?.space&&!gun?.quiet){
      const time=this.insideRoom?.035:.111;
      this.sample(i===1||i===5?'light':'rifle',rate*.965,this.insideRoom?.15:.09,time,this.insideRoom?4400:1860);
      n(this.insideRoom?1810:570,.145,this.insideRoom?.26:.47,time+.035,.61)
     }
    }
    if(gun?.quiet){
     this.sample('light',rate,.32,0,1540);t(710,75,.29,.103);n(1840,.17,.114);n(6200,.091,.053,.051);
     t(1200,620,.057,.034,.071,'triangle');break;
    }
    this.sample(i===1||i===5&&!gun?.revolver?'light':'rifle',rate,far?.8:.68,0,far?clamp(9500-d*140,1900,7900):15600);
    t(162*rate,38,.48,.18/rate);n(275*rate,.5,.24/rate);n(4650*rate,.19,.06);t(1580,245,.08,.036,.037,'triangle');
    if(i===3){n(1020,.5,.4);if(gun?.id===3||gun?.id===38)this.sample('reload',1.9,.4,.22)}
    if(gun?.bolt||gun?.heavy){
     t(124,32,.49,.41);n(178,.55,.57);n(850,.23,.65,.18);
     this.sample('rifle',rate*.89,.2,.14,2820);
     this.sample('rifle',rate*.76,.11,.39,1450);
     if(gun.bolt){
      const cycle=60/gun.rpm;
      for(const part of [.24,.39,.66,.77]){
       n(1860,.27,.078,cycle*part);t(980,473,.08,.063,cycle*part,'triangle');
      }
     }
    }
    if(gun?.revolver){t(295,105,.23,.17,.022);n(2500,.19,.055,.16)}
    break;
   }
   case 'swing':n(390*v,value?.44:.26,value?.29:.18,.054);n(1670*v,.119,.14,.088);break;
   case 'reload':this.sample('reload',2.6/value,.57);n(780,.3,.1);n(1720,.25,.08,value*.74);break;
   case 'mist':n(840,.26,1.48);n(4740,.29,1.54,.07);t(483,135,.067,.46);break;
   case 'horde':t(158,68,.35,1.2,0,'triangle');n(240,.34,1.6);n(410,.21,1.1,.36);break;
   case 'growl':n(344,.33,.88,0,4);n(983,.18,.51,.14,3);t(value?83:125,51,.16,.69,0,'sawtooth');t(value?97:154,61,.15,.82,.05,'triangle');break;
   case 'claw':n(1120,.36,.27);n(580,.26,.21,.05);t(840,135,.12,.23);break;
   case 'blast':this.sample('blast',.84*v,1.4);t(137,25,.88,.61);n(97,.92,1.5);n(580,.9,.66);n(2800,.46,.31);n(380,.49,.97,.19);break;
   case 'bodyHit':case 'plate':case 'crack':case 'crit':case 'down':case 'finish':{
    this.feedback.play(this,cues[id]);break;
   }
   case 'metal':n(3840,.32,.12);t(2140*v,1160,.18,.31);t(3670*v,2930,.098,.33);break;
   case 'wood':n(880,.62,.16);t(330,112,.22,.1);n(520,.2,.11,.045);break;
   case 'glass':for(let i=0;i<7;i++)t(rand(1800,5700),rand(1500,3500),.085,.19,i*.029);n(8500,.42,.36);break;
   case 'water':n(900,.46,.32);t(430,1100,.14,.15);break;
   case 'dirt':case 'concrete':n(id==='dirt'?390:1570,.5,.15);n(4300,.25,.17,.025);t(158,86,.16,.093);break;
   case 'hurt':t(114,40,.38,.45);n(540,.42,.11);n(130,.5,.31);break;
   case 'step':n(value===2?2500:780*v,.105+value*.043,.12);t(125,55,.1+value*.045,.124);n(2400,.047,.12,.06);break;
   case 'slide':n(370,.39,.86);n(990,.23,.7,.17);break;
   case 'ping':t(1420,1280,.095,.2);t(1860,1580,.065,.24,.12);break;
   case 'click':n(3900,.1,.048);t(780,570,.065,.064);break;
   case 'empty':t(1720,1080,.19,.039);n(2900,.18,.08);break;
   case 'deploy':t(150,44,.33,.57);n(910,.21,.3);t(609,980,.09,.18,.19);break;
   case 'scan':t(1840,820,.105,.45);n(4500,.12,.45);break;
   case 'switch':n(1000,.16,.19);n(2750,.25,.09,.1);t(780,410,.09,.088,.12);break;
  }
 }
}
