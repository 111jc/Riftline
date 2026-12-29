import {setupSeries} from './series.js';
import {renderDrills} from './practice.js';
import {soundtrack} from './soundtrack.js';
import {createScene} from './scene.js';
import {timeline,sample,clamp,timeLabel} from './timeline.js';
import {overlay,modes,names} from './overlay.js';
import {FIELD_LAYOUT} from '../../src/field-layout.js';
import {weapons} from '../../src/gun-data.js';
import {operatorSkills} from '../../src/operator-skill-data.js';
const el=id=>document.getElementById(id);
const world=el('world'),hud=el('hud'),dock=el('dock'),modal=el('modal'),seek=el('seek');
const opt=(sel,text,value)=>el(sel).add(new Option(text,value));
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const embedded=JSON.parse(el('data').textContent);
const demoLogs=JSON.parse(el('logs').textContent);
async function sha(data){
 const bytes=new TextEncoder().encode(JSON.stringify(data));
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
}
async function linkAudit(record){
 if(record.hash!==doc.hash||record.audit?.length!==doc.rounds.length)throw Error('裁判记录不属于当前比赛');
 for(const r of doc.rounds)for(const i of [0,1]){
  const rows=record.audit[r.index][i];
  if(await sha(rows)!==r.stats[i].audit)throw Error('第 '+(r.index+1)+' 回合记录不一致');
 }
 audit=record.audit;el('audit').disabled=false;modal.close();view.senses=true;dirty=true;notice('裁判记录已关联 · V 开关感知面板');
}
let engine,view,doc,tl,time=0,playing=false,muted=false,dirty=true,drag=null,last=0,speed=1;
let hideTimer,toastTimer,audit=null,rec=null,parts=[],mix,worker,queued=false;
const fixed=location.hash.includes('export'),preset=new URLSearchParams(location.hash.slice(1));
const render=document.createElement('canvas'),ctx=render.getContext('2d',{alpha:false});
const ui=()=>!fixed&&!dock.classList.contains('away')&&!rec;
const engineData=()=>engine??=JSON.parse(el('engine').textContent);
function notice(msg){el('toast').textContent=msg;el('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el('toast').hidden=true,3100)}
function hide(){dock.classList.add('away');dirty=true}
function wake(){
 if(fixed)return;
 if(!ui()){dock.classList.remove('away');dirty=true}
 clearTimeout(hideTimer);
 if(playing)hideTimer=setTimeout(()=>{if(!dock.matches(':hover'))hide()},2700);
}
function download(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
const save=(data,name)=>download(new Blob([JSON.stringify(data)],{type:'application/json'}),name);
function resize(){
 if(!view)return;
 view.screen.resize();hud.width=innerWidth*devicePixelRatio;hud.height=innerHeight*devicePixelRatio;
 if(!rec){render.width=innerWidth;render.height=innerHeight}
 dirty=true;
}
function position(t){
 time=clamp(t,0,tl.total);seek.value=time;dirty=true;
 el('clock').textContent=timeLabel(time)+' / '+timeLabel(tl.total);
}
function setMode(mode){
 view.mode=mode;el('mode').value=mode;view.keys.clear();view.range=1;
 if(mode==='free')view.freeStart();
 dirty=true;
}
function sound(){
 const a=view.audio;
 a.muted=muted;if(!muted){a.start();a.menuMode(false)}
 a.set();el('vol').textContent=muted?'声音 ×':'声音 ✓';
}
function play(on){
 if(!view)return;
 if(on&&time>=tl.total)position(0);
 playing=on;last=performance.now();el('play').textContent=playing?'Ⅱ 暂停':'▶ 播放';
 if(on)sound();
 if(!on&&rec)finishRecording();
 wake();
}
function changeTime(t){
 position(t);view.last=null;wake();
}
function mark(delta,kill){
 const list=tl.markers.filter(x=>x.type===(kill?'kill':'round'));
 const mark=delta<0?list.findLast(x=>x.time<time-.2):list.find(x=>x.time>time+.05);
 play(false);changeTime(mark?.time??(delta<0?0:tl.total));if(kill)setMode('auto');
}
function renderAt(t,dt=1/60,output=false){
 const state=sample(tl,t),style=el('hudMode').selectedIndex;
 view.draw(state,dt,fixed||muted||!playing);
 view.observation=view.senses?audit?.[state.r.index]?.[view.selected.focus].findLast(row=>row[0]<=state.tick):null;
 overlay(hud,view,state,{minimal:style===1,clean:style===2,inset:ui()?dock.offsetHeight:0});
 const name=doc.roster[view.selected.focus].name;
 if(el('focus').textContent!==name)el('focus').textContent=name;
 if(output||rec){
  ctx.drawImage(world,0,0,render.width,render.height);
  ctx.drawImage(hud,0,0,render.width,render.height);
  if(output)return render.toDataURL('image/jpeg',.957).split(',')[1];
 }
}
function loop(now){
 requestAnimationFrame(loop);
 if(!view||fixed||queued)return;
 const elapsed=clamp((now-last)/1000,0,.5),dt=Math.min(.09,elapsed);last=now;
 if(playing)position(time+elapsed*speed);
 if(!dirty&&!view.keys.size&&!rec)return;
 dirty=false;
 try{renderAt(time,dt);if(playing&&time>=tl.total)play(false)}
 catch(e){queued=true;console.error(e);notice('渲染中断 · '+e.message)}
}
function unavailable(e){
 console.error(e);el('status').hidden=false;
 el('status').querySelector('p').textContent='加载失败 · '+e.message+'。请用支持 WebGL 2 的桌面版 Edge 或 Chrome 打开。';
}
async function load(data,logs=null){
 const track=timeline(data);
 const {hash,...raw}=data;
 if(await sha(raw)!==hash)throw Error('回放校验失败，文件可能已被改动或损坏');
 play(false);
 queued=true;modal.close();el('status').hidden=false;
 const q=el('quality').selectedIndex;
 try{
  if(view&&doc.map!==data.map){
   for(const a of view.actors)a.model?.dispose();
   const old=view;old.g.dispose();old.screen.r.dispose();await old.audio.ctx?.close();mix=null;view=null;
  }
  if(!view)view=await createScene(world,data,q);
  view.doc=doc=data;tl=track;audit=logs;view.last=null;view.focus=0;view.flight=null;view.senses=false;view.labels=el('labels').checked;
  el('audit').disabled=!audit;
  el('paperGun').replaceChildren();
  for(const trial of data.roster[0].training.trials)opt('paperGun',weapons[trial.gun].name+' · '+weapons[trial.gun].nick,trial.gun);
  el('map').value=data.map;el('seed').value=data.seed;el('pairs').value=data.config.pairs;
  seek.max=tl.total;el('marks').replaceChildren();
  for(const m of tl.markers){
   const tick=document.createElement('i');tick.className=m.type;tick.style.left=(m.time/tl.total*100)+'%';el('marks').append(tick);
  }
  setMode('auto');position(0);resize();
  renderAt(0);el('status').hidden=true;dock.hidden=fixed;queued=false;wake();
  if(fixed)window.riftExport={renderAt,soundtrack:()=>soundtrack(tl,view),rounds:tl.rounds.map(r=>[r.start,r.live,r.finish,r.end]),total:tl.total,gpu:view.screen.gpu,size:[world.width,world.height],get mode(){return view.selected},setMode,view};
 }catch(e){unavailable(e);throw e}
}
function report(){
 const title=doc.winner===-1?'平局':doc.roster[doc.winner].name+' 获胜';
 const headers=doc.roster.map(x=>escape(x.name));
 const rows=doc.rounds.map((r,i)=>{
  const winner=r.winner<0?'平局':headers[r.winner];
  return '<tr data-r="'+i+'"><td>'+(r.overtime?'加赛 '+(i+1-doc.config.pairs*2):String(i+1).padStart(2,'0'))+'</td><td>'+weapons[r.gun].name+' / '+operatorSkills[r.skill].name+'</td><td>'+r.stats.map(x=>x.hits+'/'+x.shots).join('　')+'</td><td>'+r.stats.map(x=>Math.round(x.damage)).join(' / ')+'</td><td>'+winner+' · '+escape(r.reason)+'</td><td>'+(r.ticks/60).toFixed(1)+'s</td></tr>';
 });
 el('report').innerHTML='<h2>'+headers[0]+'　'+doc.score.join('  :  ')+'　'+headers[1]+'</h2><p>'+escape(title)+' · '+escape(doc.reason)+'　|　种子 '+escape(doc.seed)+'　|　选中回合可跳转</p>'+
 '<table><thead><tr><th>局</th><th>装备与技能</th><th>命中枪数 / 开火</th><th>伤害</th><th>结果</th><th>时长</th></tr></thead><tbody>'+rows.join('')+'</tbody></table>'+
 '<p>回合内先看击倒，同时倒地或到时依次比较半径 4 米内的累计控区时间和伤害。胜场持平时自动追加一组换边加赛，之后依次比较胜场、有效伤害和控区时间。完全相同保留平局。手雷和哨机只计入伤害，不计入枪械命中。</p>'+
 doc.roster.map(p=>'<p>'+escape(p.name)+'　赛前训练 '+Number(p.training.seconds)+' 秒 · 使用 '+p.training.skills.filter(a=>a.used).length+' / 6 项技能<br>代码指纹　<code>'+escape(p.sha256)+'</code></p>').join('')+
 '<p>回放指纹　<code>'+escape(doc.hash)+'</code></p>';
 el('report').querySelectorAll('tr[data-r]').forEach(row=>row.onclick=()=>{modal.close();changeTime(tl.rounds[Number(row.dataset.r)].start)});
}
function show(section,title){
 play(false);view.keys.clear();
 if(section==='reports')report();
 if(section==='practice')renderDrills(doc,el('drills'),el('paperGun'));
 for(const node of modal.querySelectorAll('section'))node.hidden=node.id!==section;
 el('title').textContent=title;modal.showModal();
}
function finishRecording(){
 if(rec&&rec.state!=='inactive')rec.stop();
}
function record(){
 if(rec){finishRecording();return}
 if(!window.MediaRecorder||!render.captureStream)return notice('此浏览器不支持录制，请使用 Edge 或 Chrome');
 try{
  sound();const stream=render.captureStream(60),a=view.audio;
  if(a.ctx&&!muted){
   if(!mix){mix=a.ctx.createMediaStreamDestination();a.mix.connect(mix)}
   stream.addTrack(mix.stream.getAudioTracks()[0].clone());
  }
  const type=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
  parts=[];rec=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:16000000});
  rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
  rec.onstop=()=>{
   stream.getTracks().forEach(t=>t.stop());
   if(parts.length)download(new Blob(parts,{type:'video/webm'}),'Riftline-'+Date.now()+'.webm');
   rec=null;parts=[];el('record').textContent='● 录制';el('record').classList.remove('on');resize();wake();
  };
  rec.start(1000);el('record').textContent='■ 停止';el('record').classList.add('on');play(true);hide();notice('正在录制 · 按 R 停止并保存');
 }catch(e){notice('录制不可用 · '+e.message)}
}
function settings(demo=false){
  const config={demo,map:+el('map').value,seed:+el('seed').value,pairs:+el('pairs').value,seconds:+el('limit').value};
  if(el('gun').value!=='all')config.guns=[+el('gun').value];
  if(el('skill').value!=='all')config.skills=[+el('skill').value];
  return config;
}
async function simulate(players,config){
  const {worker:code,fields}=engineData();
  const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
  return await new Promise((resolve,reject)=>{
   worker=new Worker(url);
   const end=setTimeout(()=>reject(Error('运行超时，请检查策略')),90000);
   worker.onmessage=e=>{if(e.data.ready){worker.postMessage({players,config,field:fields[config.map]});return}clearTimeout(end);e.data.error?reject(Error(e.data.error)):resolve(e.data)};
   worker.onerror=e=>{clearTimeout(end);reject(Error(e.message||'策略环境不可用'))};

  }).finally(()=>{worker?.terminate();worker=null;URL.revokeObjectURL(url)});
}
async function run(){
 if(worker)return;
 const progress=el('progress');progress.textContent='准备同等训练…';el('go').disabled=true;
 try{
  const {defaults}=engineData(),players=[];
  let demo=true;
  for(const [i,key] of ['A','B'].entries()){
   const f=el('file'+key).files[0];if(f&&f.size>65536)throw Error('策略文件不能超过 64 KiB');
   const name=el('name'+key).value.trim();
   if(!name)throw Error('选手名称不能为空');
   if(f)demo=false;
   players.push({name,code:f?await f.text():defaults[i]});
  }
  if(players[0].name===players[1].name)throw Error('选手名称不能相同');
  progress.textContent='正在无头训练与对战，比赛结束后自动载入…';
  const output=await simulate(players,settings(demo));
  await load(output.doc,output.audit);
  progress.textContent='';notice('对战完成 · 可播放、查看战报或保存对局');
 }catch(e){progress.textContent='未完成 · '+e.message;notice(progress.textContent)}
 finally{worker?.terminate();worker=null;el('go').disabled=false}
}
function configure(){
 setupSeries({el,settings,simulate,load,show,save,escape,notice});
 modes.forEach((mode,i)=>opt('mode',i+' '+names[i],mode));FIELD_LAYOUT.forEach((m,i)=>opt('map',m.name,i));
 opt('skill','轮换技能','all');opt('gun','轮换主武器','all');
 operatorSkills.forEach((s,i)=>opt('skill',s.name,i));
 weapons.forEach((w,i)=>{if(i!==5&&!w.launcher)opt('gun',w.name+' · '+w.nick,i)});
 el('quality').selectedIndex=clamp(Number(preset.get('q')??1),0,5);
 el('play').onclick=()=>play(!playing);
 el('prev').onclick=()=>mark(-1,true);el('next').onclick=()=>mark(1,true);
 el('speed').onchange=e=>speed=parseFloat(e.target.value);seek.oninput=()=>changeTime(Number(seek.value));
 el('mode').onchange=e=>setMode(e.target.value);
 el('focus').onclick=()=>{view.focus=1-view.selected.focus;if(view.mode==='auto')setMode('eyes');dirty=true};
 el('trail').onclick=()=>{view.trace=!view.trace;el('trail').textContent=view.trace?'弹道 ✓':'弹道 ×';dirty=true};
 el('vol').onclick=()=>{muted=!muted;sound()};
 el('hide').onclick=hide;el('record').onclick=record;
 el('race').onclick=()=>show('setup','新建程序对抗赛');el('go').onclick=run;
 el('help').onclick=()=>show('config','观战设置与快捷键');
 el('library').onclick=()=>show('files','回放文件');
 el('trainingBtn').onclick=()=>show('practice','赛前训练 · 弹着与技能');
 el('paperGun').onchange=()=>renderDrills(doc,el('drills'),el('paperGun'));
 el('feedback').onclick=()=>save(doc.roster,'Riftline-'+doc.seed+'.practice.json');
 el('dataBtn').onclick=()=>show('reports','赛后战报');
 el('close').onclick=()=>modal.close();
 el('quality').onchange=e=>{view.g.profile.quality=e.target.selectedIndex;dirty=true};
 el('labels').onchange=e=>{view.labels=e.target.checked;dirty=true};
 el('hudMode').onchange=()=>{dirty=true};
 el('load').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{if(f.size>80*1024*1024)throw Error('文件过大');await load(JSON.parse(await f.text()))}
  catch(err){modal.close();notice('无法读取 · '+err.message)}finally{e.target.value=''}
 };
 el('loadAudit').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{if(f.size>80*1024*1024)throw Error('文件过大');await linkAudit(JSON.parse(await f.text()))}
  catch(err){modal.close();notice(err.message)}finally{e.target.value=''}
 };
 el('reset').onclick=()=>load(embedded,demoLogs);
 el('save').onclick=()=>save(doc,'Riftline-'+doc.seed+'-'+doc.hash.slice(0,8)+'.rift.json');
 el('audit').onclick=()=>save({hash:doc.hash,audit},'Riftline-'+doc.seed+'-'+doc.hash.slice(0,8)+'.audit.json');
 for(const [i,id] of ['A','B'].entries()){
  el('sample'+id).onclick=()=>download(new Blob([engineData().defaults[i]],{type:'text/javascript'}),i?'bastion.js':'falcon.js');
  el('file'+id).onchange=e=>{if(e.target.files[0])el('name'+id).value=e.target.files[0].name.replace(/\.[^.]+$/,'').slice(0,24)};
 }
 window.addEventListener('resize',resize);
 hud.onpointerdown=e=>{drag=[e.clientX,e.clientY]};
 window.addEventListener('pointerup',()=>drag=null);
 window.addEventListener('blur',()=>{drag=null;view?.keys.clear()});
 window.addEventListener('pointermove',e=>{
  if(!view||fixed)return;
  if(!drag||!(e.buttons&1)){wake();return}
  const dx=e.clientX-drag[0],dy=e.clientY-drag[1];drag=[e.clientX,e.clientY];
  if(view.mode==='free'){const f=view.flight;f.yaw-=dx*.004;f.pitch=clamp(f.pitch-dy*.004,-1.53,1.53)}
  if(view.mode==='orbit'){view.az-=dx*.005;view.el=clamp(view.el+dy*.005,.035,1.53)}
  dirty=true;
 });
 hud.onwheel=e=>{
  if(!view)return;e.preventDefault();
  if(view.mode==='free')view.flight.fov=clamp(view.flight.fov+e.deltaY*.03,18,100);
  else view.range=clamp(view.range+e.deltaY*.001,.25,3);dirty=true;
 };
 document.addEventListener('keydown',e=>{
  if(!view||modal.open||e.ctrlKey||e.metaKey||e.altKey)return;
  const k=e.code;
  if(view.mode==='free'&&['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ShiftLeft'].includes(k)){view.keys.add(k);return}
  if(e.repeat&&!['Comma','Period'].includes(k))return;
  const cmd={Space:'play',Tab:'focus',KeyR:'record',KeyH:'hide',KeyT:'trail',KeyM:'vol',ArrowLeft:'prev',ArrowRight:'next',Slash:'help'};
  if(cmd[k]){e.preventDefault();if(k==='KeyH'&&!ui())wake();else el(cmd[k]).click()}
  else if(/^Digit[0-5]$/.test(k))setMode(modes[+k.at(-1)]);
  else if(k==='KeyF'){view.shoulder*=-1;dirty=true}
  else if(k==='KeyV'){
   if(!audit)return notice('请从回放面板关联同场裁判记录');
   view.senses=!view.senses;dirty=true;
  }
  else if(k==='KeyU'){el('hudMode').selectedIndex=(el('hudMode').selectedIndex+1)%3;dirty=true}
  else if(k==='BracketLeft'||k==='BracketRight')mark(k==='BracketLeft'?-1:1,false);
  else if(k==='Period'||k==='Comma'){play(false);changeTime(time+(k==='Period'?1:-1)/60)}
  else if(k==='KeyG'){play(false);setMode('auto');changeTime(sample(tl,time).r.finish+.1)}
 });
 document.addEventListener('keyup',e=>view?.keys.delete(e.code));
}
configure();load(embedded,demoLogs).then(()=>{if(!fixed)requestAnimationFrame(loop)}).catch(unavailable);
