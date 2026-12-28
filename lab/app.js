import {Sound} from '../src/audio.js';
import {sounds,visuals,events} from '../src/feedback-cues.js';
import {factoryCodes,variants as rows} from '../src/feedback-settings.js';
import {drawMark} from '../src/feedback-cues.js';
import bg from './bench.jpg';
const $=s=>document.getElementById(s),canvas=$('screen'),c=canvas.getContext('2d'),photo=new Image();
const picks='123OS';
let state={a:1,v:0,e:0,t:0,mix:true,picks:[...factoryCodes]},memory={a:0,v:0,e:0,t:1,mix:false,picks:[3,3,3,3,3,3]},ready,token=0,handle;
const player=new Sound({music:0,sound:55});
const num=n=>String(n+1).padStart(2,'0');
const ref=i=>i===0||i===2;
const soundCode=i=>(ref(i)?'A':'B')+num(i);
function code(x){return (x.mix?'C'+x.picks.map(n=>picks[n]).join(''):soundCode(x.a))+' + V'+num(x.v)+(!x.mix&&ref(x.a)?'':' · '+['短尾','自然','长尾'][x.t])}
function sync(){
 $('matrix').hidden=!state.mix;$('soundList').hidden=state.mix;
 $('mixTab').classList.toggle('active',state.mix);$('oldTab').classList.toggle('active',!state.mix);
 for(let i=0;i<6;i++){
  const row=$('row'+i);row.classList.toggle('now',i===state.e);
  Array.from(row.querySelectorAll('button')).forEach((b,n)=>b.classList.toggle('active',state.picks[i]===n))
 }
 $('cycle').textContent=state.mix?'整组试听':'逐个试听';

 for(const [list,key] of [['soundList','a'],['styles','v'],['ev','e']]){
  Array.from($(list).children).forEach((node,i)=>{node.classList.toggle('active',i===state[key]);node.setAttribute('aria-pressed',i===state[key])});
 }
 $('tail').value=state.t;$('tail').disabled=!state.mix&&ref(state.a);
 $('hudCode').textContent=code(state);
 $('selected').textContent=code(state)+'　'+(state.mix?'自由组合':sounds[state.a][0])+' / '+visuals[state.v];
 $('event').textContent=events[state.e];
}
function draw(e,age,total){
 if(!photo.naturalWidth)return;
 c.drawImage(photo,0,0,canvas.width,canvas.height);
 c.save();c.translate(canvas.width/2,canvas.height/2);
 const z=$('zoom').checked?3.6:1.85;c.scale(z,z);
 if(e>=0)drawMark(c,state.v,e,age,total);
 c.restore()
}
function stop(){
 token++;cancelAnimationFrame(handle);$('cycle').textContent=state.mix?'整组试听':'逐个试听';
 if(player.group)player.group.gain.setTargetAtTime(0,player.ctx.currentTime,.009);
 draw(-1,0);$('msg').textContent='已停止';
}
function animate(event,total){
 cancelAnimationFrame(handle);
 $('event').textContent=events[event]||'单独试听原枪声';
 const t=performance.now(),speed=+$('slow').value;
 function frame(){let age=(performance.now()-t)/1000/speed;draw(event,age,total);if(age<.91)handle=requestAnimationFrame(frame)}
 frame()
}
async function soundReady(){
 if(!ready){
  player.start();ready=(async()=>{for(let i=0;i<400;i++){
    if(player.samples.impacts&&player.samples.rifle)return;await new Promise(r=>setTimeout(r,10))
  }throw Error('decode')})();
 }
 await player.ctx.resume();await ready;
}
async function play(mode='one'){
 const id=++token;
 $('cycle').textContent=mode==='cycle'?'试听中…':state.mix?'整组试听':'逐个试听';
 $('msg').textContent='选好后把编号发给我即可';
 try{await soundReady()}catch{$('msg').textContent='音频无法启动，请用 Edge 或 Chrome 打开';return}
 if(id!==token)return;
 // Disconnect the previous group before a rapid switch, even during a decay.
 if(player.group){const g=player.group;g.gain.setTargetAtTime(0,player.ctx.currentTime,.033);setTimeout(()=>g.disconnect(),250)}
 const voice=Object.create(player),group=player.group=player.ctx.createGain();group.connect(player.mix);voice.mix=group;player.set();
 const sequence=mode==='triple'?[1,1,1]:mode==='burst'?[1,2,0,5]:mode==='cycle'?(state.mix?[0,1,2,3,4,5]:sounds.map(()=>state.e)):mode==='gun'?[-1]:[state.e],from=state.a;
 for(const [i,e] of sequence.entries()){
  if(id!==token)return;
  if(mode==='cycle'){
   if(state.mix)state.e=e;else state.a=(from+i)%sounds.length;
   sync();$('cycle').textContent='试听中…';$('msg').textContent='第 '+(i+1)+' / '+sequence.length+' 组'
  }
  const pick=state.mix?state.picks[e]:state.a===0?3:state.a===2?4:state.a===1?6:state.a+4;
  if(e>=0&&$('enable').checked){
   await voice.feedback.load(pick);
   if(id!==token)return;
  }
  if(e<0||$('gun').checked)voice.play('gun',0);
  if(e>=0&&$('enable').checked){
   voice.profile={...player.profile,feedback:{slots:Array(6).fill(pick),volume:100,tail:state.t}};
   voice.feedback.play(voice,e,true);
  }
  animate(e,mode==='burst'?[26,68,85,124][i]:0);
  if(i+1<sequence.length)await new Promise(r=>setTimeout(r,mode==='cycle'?1260:178))
 }
 if(id===token){$('cycle').textContent=state.mix?'整组试听':'逐个试听';if(mode==='cycle')$('msg').textContent='试听完毕，点编号可重播'}
}
function choose(k,n){if(k==='a'&&state.mix){const i=state.e;state.picks[i]=(state.picks[i]+(n===(state.a+1)%12?1:4))%5}else state[k]=n;sync();play()}
for(const [key,list,items] of [['a','soundList',sounds],['v','styles',visuals],['e','ev',events]]){
 items.forEach((row,i)=>{
  const button=document.createElement('button');
  if(key==='a')button.innerHTML='<b class="num">'+soundCode(i)+'</b><strong style="font-size:14px">'+row[0]+'</strong><small>'+row[1]+'</small>';
  if(key==='v'){
   button.innerHTML='<b class="num">V'+num(i)+'</b><canvas width="132" height="122"></canvas>'+row;
   const icon=button.querySelector('canvas').getContext('2d');icon.translate(66,66);icon.scale(2.1,2.1);drawMark(icon,i,5,.084,0,true);
  }
  if(key==='e')button.textContent=(i+1)+'　'+row;
  button.onclick=()=>choose(key,i);$(list).appendChild(button)
 })
}
for(const [i,names] of rows.entries()){
 const row=document.createElement('div');row.className='eventRow';row.id='row'+i;
 const title=document.createElement('span');title.textContent=['无甲命中','击中护甲','护甲破碎','命中头部','击倒确认','爆头击倒'][i];row.appendChild(title);
 [...names,'A01','A03'].forEach((n,j)=>{
  const b=document.createElement('button');b.textContent=(j<3?j+1+' ':'')+n;
  b.onclick=()=>{state.picks[i]=j;state.e=i;sync();play()};row.appendChild(b)
 });
 $('matrix').appendChild(row)
}
$('matrix').insertAdjacentHTML('beforeend','<div class="hint">每行选一个声音，点击「整组试听」按顺序回放。右两列保留你喜欢的原版。</div>');
$('favorite').onclick=()=>{state={a:1,v:0,e:0,t:0,mix:true,picks:[...factoryCodes]};sync();play('cycle')};
$('mixTab').onclick=()=>{stop();state.mix=true;sync()};
$('oldTab').onclick=()=>{stop();state.mix=false;sync()};
$('tail').onchange=()=>{state.t=+$('tail').value;sync();play()};
$('pin').onclick=()=>{memory={...state,picks:[...state.picks]};$('flip').textContent='对照 '+code(memory);$('msg').textContent='已记住，另选后可来回切换'};
$('flip').onclick=()=>{[state,memory]=[memory,state];$('flip').textContent='对照 '+code(memory);sync();play()};
$('copy').onclick=async()=>{
 const txt=code(state);
 try{await navigator.clipboard.writeText(txt);$('msg').textContent='已复制 '+txt}catch{$('msg').textContent='组合编号 '+txt;const r=document.createRange();r.selectNodeContents($('msg'));getSelection().removeAllRanges();getSelection().addRange(r)}
};
$('stop').onclick=stop;
$('replay').onclick=canvas.onclick=()=>play();$('burst').onclick=()=>play('burst');$('cycle').onclick=()=>play('cycle');$('gunOnly').onclick=()=>play('gun');
$('vol').oninput=()=>{player.profile.sound=+$('vol').value;player.set()};
$('zoom').onchange=$('slow').onchange=()=>play();$('enable').onchange=$('gun').onchange=()=>play();
addEventListener('keydown',e=>{
 if(e.target.matches('input,select')||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.key==='Escape')return stop();
 if(e.code==='Space'){e.preventDefault();return play()}
 if(/^[1-6]$/.test(e.key))return choose('e',Number(e.key)-1);
 if(e.key.startsWith('Arrow')){e.preventDefault();const k=['ArrowUp','ArrowDown'].includes(e.key)?'v':'a',count=k==='v'?10:12;choose(k,(state[k]+count+(['ArrowUp','ArrowLeft'].includes(e.key)?-1:1))%count)}
});
photo.onload=()=>draw(state.e,.081);photo.src=bg;sync();
