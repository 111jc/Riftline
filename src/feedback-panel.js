import {eventLabel,variants,sourceLabels,tailNames,feedbackSettings,feedbackCode,factoryCodes} from './feedback-settings.js';
import {sounds,visuals,drawMark} from './feedback-cues.js';
const button=(act,id,label,active=false,disabled=false)=>'<button data-act="mix'+act+'" data-val="'+id+'" class="'+(active?'on':'')+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
function label(k,event){
 if(k<3)return (k+1)+' '+variants[event][k];
 if(k===3)return 'A01 旧版';
 if(k===4)return 'A03 短促';
 if(k===5)return 'A02 闭锁';
 if(k===16)return '本地音源';
 return sourceLabels[k]+' '+sounds[k===6?1:k-4][0]
}

export class FeedbackPanel{
 constructor(p,audio,notify,save,display){
  this.p=p;this.audio=audio;this.notify=notify;this.save=save;this.display=display;
  this.event=0;this.epoch=0;this.rid=0;this.timer=0;this.soundSource=false;
 }
 get value(){return this.p.feedback}
 get bank(){return this.audio.feedback}
 content(){
  const f=this.value,k=this.event,n=f.slots[k],local=this.bank?.local.has(k);
  return `<div class="feedbackPanel"><div class="mixSummary">
   <strong>${feedbackCode(f)}</strong><span>自动保存 · 仅本机</span>
   ${button('Factory',0,'恢复推荐组合')}</div>
   <div class="mixColumns"><section>
   <h3>命中音源</h3><div class="mixEvents">
   ${eventLabel.map((name,i)=>button('Event',i,'<span>'+name+'</span><small>'+label(f.slots[i],i)+'</small>',i===k)).join('')}</div>
   <div class="mixHeading"><b>${eventLabel[k]}</b><small>选中即试听</small></div>
   <div class="mixTypes">${[0,1,2,3,4,5].map(i=>button('Sound',i,label(i,k),i===n)).join('')}</div>
   <select id="mixOther" aria-label="其他音源"><option value="">其他候选音源</option>
   ${Array.from({length:10},(_,j)=>j+6).map(i=>'<option value="'+i+'" '+(n===i?'selected':'')+'>'+label(i,k)+'</option>').join('')}</select>
   <div class="mixFile">${button('Import',k,local?'替换音源':'导入音源')}${button('Sound',16,'本地音源',n===16,!local)}${button('Clear',k,'移除',false,!local)}<input hidden id="mixFile" type="file" accept="audio/wav,audio/ogg,audio/mpeg,.wav,.mp3,.ogg,.flac"></div>
   <p>支持 1.5 秒内 WAV、MP3 等短音频。每个事件独立保存一份，本地音频不随存档导出。</p>
   </section><section>
   <h3>命中特效</h3><canvas id="mixTarget" width="720" height="232"></canvas>
   <div class="mixVisuals">${visuals.map((name,i)=>button('Visual',i,'V'+String(i+1).padStart(2,'0')+' '+name,i===f.visual)).join('')}</div>
   <div class="mixRow">余音渐弱 ${tailNames.map((name,i)=>button('Tail',i,name,i===f.tail)).join('')}</div>
   <p>渐弱只影响 C、B 系列。A01、A03 和本地音源保留原声。</p>
   <div class="mixRow">命中音量 <input aria-label="命中音量" type="range" id="mixVolume" min="0" max="140" step="5" value="${f.volume}"><output>${f.volume}%</output></div>
   <div class="mixRow">开枪音量 <input aria-label="开枪音量" type="range" id="mixReport" min="0" max="120" step="5" value="${f.report}"><output>${f.report}%</output></div>
   <div class="mixRow">${button('Space',0,f.space?'枪声空间感 · 开':'枪声空间感 · 关',!!f.space)}${button('Number',0,f.numbers?'伤害数字 · 开':'伤害数字 · 关',!!f.numbers)}${button('Gun',0,this.soundSource?'已叠加枪声':'叠加枪声',this.soundSource)}</div>
   <p>${this.audio.muted||!this.p.sound?'战场音效已静音，请在系统设置调高音量并解除静音。':'叠加枪声仅供试听，不改变实战枪声。'}</p></section></div>
   <div class="actions">${button('Once',0,'重播')}${button('Burst',0,'护甲三连')}${button('All',0,'整组试听')}${button('Stop',0,'停止')}<button class="primary" data-act="close">完成</button></div></div>`
 }
 show(){this.display(this.content());this.frame(this.event,.078)}
 close(){
  ++this.epoch;clearTimeout(this.timer);cancelAnimationFrame(this.rid);
  if(this.bus){
   const b=this.bus;b.gain.setTargetAtTime(0,this.audio.ctx.currentTime,.024);this.bus=null;
   setTimeout(()=>b.disconnect(),230);
  }
 }
 frame(e,age){
  const target=document.getElementById('mixTarget');if(!target)return;
  const c=target.getContext('2d');
  c.clearRect(0,0,target.width,target.height);c.save();c.translate(360,100);c.scale(1.44,1.44);
  c.fillStyle='#ff8645';c.beginPath();c.arc(0,0,1.5,0,Math.PI*2);c.fill();
  drawMark(c,this.value.visual,e,age);
  c.restore();
 }
 animate(e){
  const start=performance.now();cancelAnimationFrame(this.rid);
  const tick=()=>{const age=(performance.now()-start)/1000;this.frame(e,age);if(age<.88)this.rid=requestAnimationFrame(tick)};
  tick();
 }
 async audition(ids,period){
  this.close();
  if(!this.bank){this.notify('音频设备未启动');return}
  const epoch=this.epoch,a=this.audio,ctx=a.ctx;
  await Promise.all(ids.map(i=>this.bank.load(this.value.slots[i])));
  if(epoch!==this.epoch||!document.getElementById('mixTarget'))return;
  const b=this.bus=ctx.createGain();b.connect(a.mix);
  const voice=Object.create(a);voice.mix=b;
  let j=0;
  const next=()=>{
   if(epoch!==this.epoch||!document.getElementById('mixTarget'))return;
   const k=ids[j++];this.animate(k);
   document.querySelectorAll('.mixEvents button').forEach((el,i)=>el.classList.toggle('audition',i===k));
   if(a.profile.sound&&!a.muted){
    if(this.soundSource)voice.play('gun',0);
    this.bank.play(voice,k,true);
   }
   if(j<ids.length)this.timer=setTimeout(next,period);
   else this.timer=setTimeout(()=>document.querySelectorAll('.mixEvents button').forEach(el=>el.classList.remove('audition')),480)
  };
  next()
 }
 async import(file){
  if(!file||!this.bank)return;
  const k=this.event;
  try{
   await this.bank.replace(k,file);
   this.value.slots[k]=16;this.save();this.bank.prepare();
   if(document.getElementById('mixTarget')){this.event=k;this.show();this.audition([k])}
   this.notify(eventLabel[k]+'音源已保存在本机');
  }catch(e){this.notify(e.message)}
 }
 handle(act,n){
  const f=this.value,k=this.event;
  switch(act){
   case 'mixEvent':this.event=n;break;
   case 'mixSound':f.slots[k]=n;break;
   case 'mixTail':f.tail=n;break;
   case 'mixVisual':f.visual=n;break;
   case 'mixGun':this.soundSource=!this.soundSource;break;
   case 'mixSpace':f.space=1-f.space;this.soundSource=true;break;
   case 'mixNumber':f.numbers=1-f.numbers;break;
   case 'mixImport':document.getElementById('mixFile').click();return;
   case 'mixClear':this.bank.remove(k);if(f.slots[k]===16)f.slots[k]=factoryCodes[k];break;
   case 'mixFactory':this.p.feedback=feedbackSettings();this.soundSource=false;break;
   case 'mixStop':this.close();this.show();return;
   case 'mixBurst':this.audition([1,1,1],182);return;
   case 'mixAll':this.audition([0,1,2,3,4,5],1110);return;
   case 'mixOnce':this.audition([k]);return;
  }
  this.save();this.bank?.prepare();this.show();this.audition([this.event]);
 }
}

