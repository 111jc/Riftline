// A separately built loopback team client. No sockets, room tickets or host
// dependencies are bundled into the portable single-player executable.
import './v4/client.js';
import {initUI} from './ui.js';
import {normalize,weapons,modes,clamp,profile} from './data.js';
import {KeyEditor} from './key-settings.js';
import {arenaAction,keyName,keyList,moveKeys,readArenaBindings,saveArenaBindings,
 buttonCode,wheelCode,shortcutGuard,pageShortcut} from './keybindings.js';
import {actors} from './op-actors.js';
import {weaponNames} from './weapon-names.js';
import {grades} from './quality.js';
import {setOperatorQuality} from './operators.js';
import {Controls,LookFilter,applyMouse} from './input.js';
import {canCapture} from './no-capture.js';
import {prepareFieldTextures} from './field.js';
import {Sound} from './audio.js';
import {Screen} from './renderer.js';
import {HUD} from './hud.js';
import {Mission} from './game.js';
import {Session,socketTransport} from './session.js';
import {ReplicaRoster,ArenaView} from './net/replica.js';

initUI();
const el=id=>document.getElementById(id);
const menu=el('screen'),world=el('world'),hud=new HUD(el('hud')),dialog=el('dialog');
const inp=new Controls(),mouse=new LookFilter(),session=new Session();
const p=normalize({quality:1,mode:4,music:0,hints:1,showFps:1,bindings:readArenaBindings(profile().bindings)}),audio=new Sound(p);
inp.configure(p.bindings);
let hudHidden=false;
const editor=new KeyEditor(p,inp,{
 arena:true,save:()=>saveArenaBindings(p.bindings),
 paint:html=>{
  const scroll=dialog.querySelector('.bindingTable')?.scrollTop||0;
  dialog.hidden=false;dialog.innerHTML=html;dialog.querySelector('.bindingTable').scrollTop=scroll;
 },
 close:()=>{if(paused)pausePanel();else{dialog.hidden=true;dialog.innerHTML=''}}
});
let game,screen,view,busy=false,stopped=false,paused=false,raf=0,last=0,readyAt=0,socket;
let watchdog,retryAt=0,resuming=null,retryTimer;
let ticket=new URLSearchParams(location.hash.slice(1)).get('seat')||'';
history.replaceState(null,'',location.pathname);
const options=(arr,k=0)=>arr.map((v,j)=>'<option value="'+j+'" '+(k===j?'selected':'')+'>'+v+'</option>').join('');
const gunList=weapons.map(w=>w.name+' · '+w.nick+(weaponNames[w.id]?'  /  '+weaponNames[w.id]:''));
function instruction(){
 const k=code=>keyName(p,code),pair=(a,b)=>keyList(p,[a,b]);
 return moveKeys(p)+' 移动　·　'+k('Space')+' 跳跃与攀爬　·　'+k('ShiftLeft')+' 冲刺 / 屏息　·　'+k('KeyC')+' 蹲下 / 冲刺滑铲　·　'+k('KeyZ')+' 趴下　·　'+pair('KeyQ','KeyE')+' 探身<br>'+
  pair('Mouse0','Mouse2')+' 射击与瞄准　·　'+k('KeyR')+' 换弹　·　'+k('KeyB')+' 射击模式　·　'+k('KeyY')+' 变倍<br>'+
  pair('Digit1','Digit2')+' 主副武器　·　'+pair('WheelUp','WheelDown')+' 切枪　·　'+k('KeyM')+' 地图　·　按住 '+k('Tab')+' 看战绩　·　'+k('F3')+' 隐藏界面　·　'+k('F1')+' 指南　·　Esc 菜单';
}
function stage(title,content){
 menu.hidden=false;
 menu.innerHTML='<div class="arenaStage"><div class="arenaCard"><span>RIFTLINE　 /　 本机联机测试</span><h1>'+title+'</h1>'+content+'</div></div>'
}
function lobby(){
 stage('团队作战','<div class="arenaSelect"><label>主武器<select id="primary">'+options(gunList,43)+'</select></label><label>副武器<select id="secondary">'+options(gunList,5)+'</select></label><label>干员外观　·　'+actors.length+' 套<select id="actor">'+options(actors)+'</select></label><label>画质<select id="quality">'+options(grades.map(v=>v.name),1)+'</select></label></div><p>服务器自动分队，所有干员使用相同的命中范围和基础装备。头顶蓝色标记表示队友。本房间开放枪战、攀爬和快速复活，关闭建筑破坏、穿透、道具及干员技能。</p><p id="status">使用本机房主提供的一次性链接进入，进度与单机存档独立。</p><div class="arenaJoin"><button id="arenaKeys" class="outline" data-act="keys">按键设置</button><button id="join" class="primary">进入房间</button></div>');
 if(!/^[a-zA-Z0-9_-]{32}$/.test(ticket)||location.hostname!=='127.0.0.1'||location.protocol!=='http:'){
  el('status').textContent='请使用本机服务端生成的完整房间链接。';el('join').disabled=true;return;
 }
 el('join').onclick=()=>{
  if(busy||editor.visible)return;
  for(const key of ['primary','secondary','actor','quality'])p[key]=Number(el(key).value);
  if(p.primary===p.secondary){el('status').textContent='请选择两把不同的武器。';return}
  busy=true;el('arenaKeys').disabled=el('join').disabled=true;el('status').textContent='正在连接本机房间…';
  audio.menuMode(false);audio.start();
  session.progress=performance.now();
  watchdog=setInterval(()=>{
   if(resuming&&performance.now()-retryAt>7600){stop('重连超时');return}
   if((!session.hello||session.admitted)&&performance.now()-session.progress>11000)stop('房间响应超时')
  },1000);
  openLink()
 }
}
function openLink(){
 const current=socket=new WebSocket('ws://'+location.host+'/match');
 current.onopen=()=>{
  if(current!==socket||stopped){current.close();return}
  const transport=socketTransport(current);
  if(resuming){
   if(!session.resume(transport,resuming.token,resuming.id))stop('重连失败');
  }else{
   if(!session.connect(transport,ticket,p,true))stop('无法加入房间');
   ticket='';
  }
 };
 current.onclose=e=>{
  if(current!==socket||stopped)return;
  if(!view||![1006,1011].includes(e.code)||!resuming&&!session.hello?.resume){stop('房间已断开');return}
  if(!resuming){
   cancelAnimationFrame(raf);release();editor.clear();paused=false;dialog.hidden=true;
   resuming={id:session.hello.id,token:session.hello.resume};retryAt=performance.now();
   stage('正在重新连接','<p>服务器短暂保留席位。对局继续进行，角色仍可受到伤害。</p>');
  }
  if(performance.now()-retryAt>7000){stop('重连超时');return}
  retryTimer=setTimeout(openLink,440);
 };
 // close carries the status and is responsible for recovery.
 current.onerror=()=>{};
}
function release(){
 inp.reset();mouse.reset(performance.now());
 if(document.pointerLockElement===world)document.exitPointerLock();
 if(game&&!stopped)session.push(inp,game.yaw,game.pitch,performance.now(),true);
}
function stop(msg){
 if(stopped)return;stopped=true;editor.clear();
 clearTimeout(retryTimer);clearInterval(watchdog);cancelAnimationFrame(raf);release();session.close();socket?.close();
 dialog.hidden=true;world.hidden=true;hud.canvas.hidden=true;
 game?.dispose();screen?.r.dispose();audio.music.pause();audio.ctx?.close().catch(()=>{});
 stage(msg,'<p>已停止此客户端。需要再次加入时，请从本机房主获取新的入场链接。</p>');
}
function toggle(){
 if(!view||stopped)return;
 paused=!paused;dialog.hidden=!paused;release();
 if(!paused){dialog.innerHTML='';return}
 pausePanel();
}
function pausePanel(){
 dialog.innerHTML='<section class="arenaCard"><span>对局仍在进行</span><h1>联机菜单</h1><p>'+instruction()+'</p><div class="actions"><button class="outline" data-act="keys">按键设置</button><button class="outline" id="leave">退出房间</button><button class="primary" id="resume">返回战斗</button></div></section>';
 el('leave').onclick=()=>stop('已退出房间');el('resume').onclick=toggle;
}
async function start(hello){
 Object.assign(p,{mode:hello.mode,map:hello.map,teamSize:hello.teamSize,teamGoal:hello.teamGoal,room:hello.rules});
 el('status').textContent='正在载入地图与装备…';
 setOperatorQuality(p.quality);world.hidden=false;
 screen=new Screen(world,p);await prepareFieldTextures();if(stopped)return;
 game=new Mission(screen,p,audio,null,new ReplicaRoster());
 // Preload the shared V4 rig and its shaders before the server starts the
 // spawn clock. The first visible peer can then clone the same resources.
 await Promise.all([game.field.ready,game.body?.ready]);if(stopped)return;
 const renderer=new ArenaView(game,session);
 Object.assign(game.state,{speed:0,strafe:0,forward:0});game.eyePos.copy(game.camera.position);
 game.view(.001,inp);screen.probe(game);
 el('status').textContent='正在准备干员外观与场景光照…';
 const reserve=game.director.prepared;
 try{
  await reserve.stage(game,hello.teamSize);if(stopped)return;
  await screen.warmup(game);
 }finally{reserve.unstage()}
 if(stopped)return;
 await hud.warmup(game);if(stopped)return;
 session.progress=performance.now();
 if(!session.ready()){stop('房间暂时无法加入');return}
 while(!session.last&&!stopped)await new Promise(requestAnimationFrame);
 if(stopped)return;
 renderer.draw(.001,inp,performance.now(),true);
 await game.director.whenReady();if(stopped)return;
 // Replace the warm-up buffer before uncovering the live player's view.
 screen.draw(game,0);
 view=renderer;menu.hidden=true;hud.canvas.hidden=false;
 mouse.reset(performance.now());last=readyAt=performance.now();
 raf=requestAnimationFrame(loop);
 if(TEST)window.riftTest={game,session,view,inp,get resuming(){return !!resuming}};
}
session.listen(m=>{
 if(m.type==='welcome'){
  if(m.payload.resumed){resuming={id:m.payload.id,token:m.payload.resume};return}
  start(m.payload).catch(e=>{console.error(e);stop('客户端启动失败')});
 }else if(m.type==='snapshot'&&resuming){
  resuming=null;last=performance.now();menu.hidden=true;
  inp.reset();mouse.reset(last);view.latest=null;
  raf=requestAnimationFrame(loop)
 }
});
function loop(now){
 if(stopped)return;
 const raw=clamp((now-last)/1000,.001,.25),dt=Math.min(.066,raw);last=now;
 try{
  view.draw(dt,inp,now,paused);inp.next();
  screen.draw(game,raw);hud.canvas.hidden=hudHidden&&!game.scoreboard;
  if(!hud.canvas.hidden)hud.draw(game);
  if(!game.scoreboard&&!hudHidden){
   const s=session.last,blue=s.player.team===1;
   hud.label((blue?'蓝队':'红队')+'   /   '+s.scoreboard.length+' 人在线   ·   '+modes[s.mode].name,hud.w/2,hud.h-36,14,blue?'#99e0ff':'#ff998a','center');
   if(now-readyAt<6800)hud.label('点击画面控制视角    ·    '+keyName(p,'F1')+' 操作指南    ·    Esc 菜单',hud.w/2,hud.h-65,13,'#ffcc86','center');
  }
  const end=session.last.end;
  if(end){stop((end.winner<0?'双方战平':end.winner===game.team?'胜利':'战败')+'　'+end.blue+' ∶ '+end.red);return}
 }catch(e){console.error(e);stop('渲染已中止');return}
 raf=requestAnimationFrame(loop)
}
const active=()=>view&&!stopped&&!paused&&!resuming&&!editor.visible;
function mappedDown(e,physical){
 const key=inp.resolve(physical);
 if(!arenaAction(key)||!view||stopped||resuming)return;
 if(key==='F1'){e.preventDefault();if(!e.repeat)toggle();return}
 if(!active())return;
 e.preventDefault();
 if(key==='F3'){if(!e.repeat)hudHidden=!hudHidden;return}
 inp.press(physical,e.repeat);
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-act]');
 if(b){
  const {act,val}=b.dataset;
  if(editor.handle(act,Number(val)))return;
  if(act==='keys'&&!stopped&&(!busy||paused))editor.open();
 }else if(e.target===dialog&&editor.visible)editor.back();
});
document.addEventListener('keydown',e=>{
 const live=!!view&&!stopped&&!resuming;
 if((live||editor.visible||busy&&!stopped)&&pageShortcut(e))e.preventDefault();
 if(editor.keydown(e)||!live||e.isComposing||e.keyCode===229)return;
 if(e.code==='Escape'){e.preventDefault();if(!e.repeat)toggle();return}
 if(shortcutGuard(e,inp,live)||e.target.matches?.('input,select,textarea,[contenteditable="true"]'))return;
 if(paused&&e.target.matches?.('button')&&['Space','Enter','Tab'].includes(e.code))return;
 if(!paused&&/^(?:F1|F3|Tab|Space)$/.test(e.code))e.preventDefault();
 mappedDown(e,e.code);
});
document.addEventListener('keyup',e=>inp.release(e.code));
document.addEventListener('mousedown',e=>{
 if(editor.visible&&e.target!==dialog){editor.pointer(e);return}
 if(e.target!==world||!active())return;
 e.preventDefault();
 if(shortcutGuard(e,inp,true))return;
 mappedDown(e,buttonCode(e.button));
 if(active()&&canCapture()&&!document.pointerLockElement&&world.requestPointerLock){
  try{world.requestPointerLock()?.catch(()=>{})}catch{}
 }
},true);
document.addEventListener('mouseup',e=>{
 if(e.button>=3&&(editor.visible||view&&!stopped))e.preventDefault();
 inp.release(buttonCode(e.button));
},true);
document.addEventListener('auxclick',e=>{if(editor.visible||view&&!stopped)e.preventDefault()});
document.addEventListener('pointermove',e=>{
 if(active()&&e.isPrimary&&e.pointerType==='mouse'&&(document.pointerLockElement===world||inp.fire||inp.aim))applyMouse(mouse,inp,e,p)
});
document.addEventListener('contextmenu',e=>{if(e.target===world||editor.visible)e.preventDefault()});
document.addEventListener('wheel',e=>{
 if(editor.pointer(e)||!active())return;
 e.preventDefault();if(!shortcutGuard(e,inp,true))mappedDown(e,wheelCode(e.deltaY));
},{passive:false});
document.addEventListener('pointerlockchange',()=>{mouse.reset(performance.now());if(!document.pointerLockElement)inp.reset()});
window.addEventListener('blur',release);
window.addEventListener('beforeunload',e=>{
 if(view&&!stopped){e.preventDefault();e.returnValue='对局仍在进行'}
});
window.addEventListener('pagehide',()=>stop('已离开房间'));
window.addEventListener('resize',()=>{hud.resize();screen?.resize()});
world.addEventListener('webglcontextlost',e=>{e.preventDefault();stop('显示设备已断开')});
lobby();
