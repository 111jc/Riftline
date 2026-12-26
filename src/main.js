import * as UI from './ui.js';
import {LookFilter,applyMouse} from './input.js';
import {profile,normalize,defaults,save,skins,weapons,clamp,paints} from './data.js';
import {order,equip,daily,draw,claimPass,topup,crates,pool,seasonLevel} from './market.js';
const shop=UI.shopState;
import {Sound} from './audio.js';
import {Screen} from './renderer.js';
import {Viewer} from './viewer.js';
import {Mission} from './game.js';
import {HUD} from './hud.js';
import {prepareFieldTextures} from './field.js';
import {grades,limits} from './quality.js';
import {chapters} from './campaign.js';
import {FIELD_LAYOUT} from './field-layout.js';
import {familyOf} from './arsenal.js';
import {setOperatorQuality} from './operators.js';
import {setFleetQuality} from './fleet.js';
import {saveCheckpoint,readCheckpoint,dropCheckpoint,recoverCheckpoint} from './checkpoint.js';

UI.initUI();
const el=id=>document.getElementById(id);
const p=profile(),audio=new Sound(p),world=el('world'),hud=new HUD(el('hud')),main=el('screen'),dialog=el('dialog');
const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
const nativeGame=!!window.chrome?.webview;
let screen,viewer,game,page='home',overlay='',load=false,paused=false,last=0,active=p.primary,preview=p.skin[active],reward,toastTimer,animID;
let armed=false,hasLock=false,hudHidden=false,frameAt=0;
let dressTab=1,lockerTab=0;
const pose={yaw:Math.PI+.35,pitch:0,zoom:1,auto:false};
let updateStatus=nativeGame?'正在读取桌面版更新设置…':'网页为独立离线版，自动更新仅在 Windows 桌面版启用。';
if(nativeGame)window.chrome.webview.addEventListener('message',e=>{
 if(typeof e.data!=='string'||!e.data.startsWith('update:'))return;
 updateStatus=e.data.slice(7);
 const status=el('updateStatus');if(status)status.textContent=updateStatus;
 if(updateStatus.startsWith('已安装'))notify(updateStatus)
});
let pendingImport,exiting=false,returnOverlay='';
const lookFilter=new LookFilter();
function resetPointer(){
 lookFilter.reset(performance.now());
 inp.dx=inp.dy=0;
}
let contextLost=false, recovering=false,incident=false,ctrlHint=false;
function incidentNote(reason,detail=''){
 try{
  const prev=JSON.parse(localStorage.getItem('riftline.health')||'[]');
  const event={time:new Date().toISOString(),reason,detail:String(detail).slice(0,148),quality:p.quality,map:game?.map,seconds:Math.round(game?.time||0),vehicle:game?.car?.kind,shots:game?.stats?.shots,fragments:game?.fx?.chips?.length};
  localStorage.setItem('riftline.health',JSON.stringify([event,...prev].slice(0,8)));
 }catch{}
}
function exitGuard(e){
 if(!nativeGame&&!exiting&&(load||game&&!game.end)){
  if(!load)saveCheckpoint(game,true);
  e.preventDefault();e.returnValue='退出将中断当前行动';
 }
}
window.addEventListener('beforeunload',exitGuard);
function hostState(value){if(nativeGame)window.chrome.webview.postMessage(value)}
function pauseFault(reason,detail,wait=false){
 if(incident&&!wait)return;
 incident=true;paused=true;unlock();audio.motor(-1,0,false);
 incidentNote(reason,detail);
 const msg=wait?'画面暂时中断，正在等待显卡恢复，当前对局已暂停。':'对局已暂停。可尝试用均衡画质恢复当前场景，或返回大厅。';
 const buttons=(wait?'':'<button class="primary" data-act="recover">恢复对局</button>')+'<button class="outline" data-act="home">返回大厅</button>';
 show('fault',UI.box(reason,'<p>'+msg+'</p><div class="actions">'+buttons+'</div>'));
}
async function restoreScene(){
 if(recovering||contextLost||!incident)return;
 if(!game||game.end){menu();return}
 recovering=true;
 try{
  const match=game;await frame();
  if(game!==match)return;
  p.quality=Math.min(1,p.quality);p.autoScale=1;
  screen.configure(match);
  await match.field.ready;
  if(game!==match||contextLost)return;
  screen.draw(match,0);hud.draw(match);
  incident=false;show('pause',UI.help(true,match));notify('场景已恢复，点击继续行动');
 }catch(e){
  incidentNote('恢复失败',e?.message);
  show('fault',UI.box('显示设备暂时不可用','<p>请返回大厅再开局，已保存的装备和账户不受影响。</p><div class="actions"><button class="primary" data-act="home">返回大厅</button></div>'));
 }finally{recovering=false}
}
world.addEventListener('webglcontextlost',e=>{
 e.preventDefault();contextLost=true;
 if(game&&!game.end&&!load){saveCheckpoint(game,true);pauseFault('显卡连接中断','webglcontextlost',true)}
 else incidentNote('显卡连接中断','webglcontextlost');
});
world.addEventListener('webglcontextrestored',()=>{
 contextLost=false;
 if(incident)restoreScene();else if(viewer)requestFrame();
});
function exportSave(){
 const blob=new Blob([JSON.stringify({game:'Riftline',version:1,profile:p},null,2)],{type:'application/json'});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='断层行动-本地存档.json';a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
function importSave(){
 const f=document.createElement('input');f.type='file';f.accept='.json,application/json';
 f.onchange=async()=>{
  const file=f.files?.[0];if(!file)return;
  try{
   if(file.size>120000)throw Error();
   const payload=JSON.parse(await file.text());
   if(payload?.game!=='Riftline'||payload.version!==1||!Array.isArray(payload.profile?.gear)||!Number.isSafeInteger(payload.profile?.coins))throw Error();
   pendingImport=normalize(payload.profile);
   show('import',UI.confirmLoad(pendingImport));
  }catch{notify('请选用该游戏导出的 JSON 存档')}
 };
 f.click()
}
const inp={
 down:new Set(),once:new Set(),dx:0,dy:0,wheel:0,trigger:false,fire:false,aim:false,
 key(k){return this.down.has(k)},tap(k){return this.once.has(k)},axis(a,b){return +this.key(a)-this.key(b)},
 next(){this.once.clear();this.dx=this.dy=this.wheel=0;this.trigger=false},
 reset(){this.next();this.down.clear();this.fire=this.aim=false}
};
const saveProfile=()=>{if(!save(p))notify('当前浏览器禁止本地存档，此次进度仅在本页有效')};
function notify(s){
 let box=el('toast');box.innerText=s;box.className='on';clearTimeout(toastTimer);toastTimer=setTimeout(()=>box.className='',2350);
}
function show(kind,html){dialog.innerHTML=html;dialog.hidden=false;overlay=kind}
function hide(){dialog.hidden=true;dialog.innerHTML='';overlay=''}
function clean(){
 incident=false;
 if(viewer){viewer.dispose();viewer=null}
 if(game){game.dispose();game=null}
 hudHidden=false;hud.canvas.hidden=world.hidden=true;hud.clear();main.hidden=false;paused=false;armed=false;inp.reset();hide();
}
function menu(name='home'){
 clean();page=name;
 hostState('lobby');
 setOperatorQuality(p.quality);setFleetQuality(p.quality);
 audio.menuMode(true);
 main.innerHTML=name==='dress'?UI.wardrobe(p,dressTab):name==='inventory'?UI.inventory(p,lockerTab):name==='armory'?UI.arsenal(p,active,preview):name==='store'?UI.store(p,reward):UI.home(p,readCheckpoint(p));
 if(el('viewer')){
  try{
   screen??=new Screen(world,p);
   viewer=name==='dress'?new Viewer(screen,el('viewer'),p.primary,p.skin[p.primary],p,pose):new Viewer(screen,el('viewer'),name==='armory'?active:reward?.i??-1,name==='armory'?preview:reward?.s);
   viewer.revealed=name==='store'&&!!reward;
  }catch(e){console.error(e);show('error',UI.problem())}
 }
 requestFrame();
}
function lock(){
 resetPointer();
 armed=true;
 if(!world.requestPointerLock)return;
 if(document.pointerLockElement!==world){
  const pending=()=>{if(game&&!paused&&!load)notify('点击画面锁定鼠标，也可按住左键拖动视角')};
  try{
   const req=world.requestPointerLock({unadjustedMovement:true});
   req?.catch(err=>{
    if(err.name==='NotSupportedError'&&armed)world.requestPointerLock()?.catch(pending);
    else pending();
   });
  }catch{try{world.requestPointerLock()?.catch(pending)}catch{pending()}}
 }
}
function unlock(){
 resetPointer();
 armed=false;inp.reset();hasLock=false;
 if(document.pointerLockElement)document.exitPointerLock();
}
async function play(trial=null,previous=null){
 if(load)return;
 if(contextLost){notify('显卡仍在恢复中，请稍后再试');return}
 if(previous){if(previous.squad)p.teamSize=previous.squad.size;if(previous.campaign)p.chapter=previous.campaign.ch;p.map=previous.map;p.mode=previous.mode;p.level=previous.level;trial=previous.trial}
 load=true;clean();audio.menuMode(false);audio.play('deploy');
 page='battle';ctrlHint=false;hostState('battle');world.hidden=false;lock();main.innerHTML=UI.loading(trial===null?p:{...p,mode:3});
 try{
  await frame();await frame();
  screen??=new Screen(world,p);
  await prepareFieldTextures();el('loadLabel').textContent='正在构建地图与碰撞体';await frame();
  setOperatorQuality(p.quality);setFleetQuality(p.quality);
  game=new Mission(screen,p,audio,trial);await game.field.ready;
  if(previous&&!recoverCheckpoint(game,previous))throw Error('incompatible checkpoint');
  el('loadLabel').textContent='正在生成环境反射与阴影';await frame();
  screen.probe(game);game.step(.001,inp);
  el('loadLabel').textContent='正在预加载枪火与破坏特效';await frame();
  await screen.warmup(game);
  screen.draw(game,0);await frame();await frame();
  if(contextLost||screen.r.getContext().isContextLost())throw Error('WebGL 初始化时中断');
  main.hidden=true;main.innerHTML='';hud.canvas.hidden=false;
  last=performance.now();load=false;inp.reset();
  saveCheckpoint(game,true);
  if(!hasLock&&!TEST)notify('点击画面锁定鼠标');
  requestFrame();
 }catch(e){console.error(e);incidentNote('载入异常',e?.message);load=false;unlock();clean();hostState('lobby');show('error',UI.problem())}
}
function togglePause(){
 if(!game||game.end||load)return;
 if(!paused){
  saveCheckpoint(game,true);
  paused=true;unlock();audio.motor(-1,0,false);show('pause',UI.help(true,game));
 }else{
  paused=false;hide();inp.reset();lock();last=performance.now();requestFrame();
 }
}
function finish(){
 dropCheckpoint();
 hostState('lobby');
 paused=true;unlock();audio.motor(-1,0,false);audio.play(game.end.win?'ping':'hurt');
 show('end',UI.summary(game));
}
function closeDialog(){
 if(overlay==='quit'){
  if(returnOverlay==='end')show('end',UI.summary(game));
  else if(game)show('pause',UI.help(true,game));
  else hide();
  return;
 }
 if(overlay==='fault')return;
 if(overlay==='end'||overlay==='error')menu();
 else if(overlay==='pause'||overlay==='training'||overlay==='pack'||overlay==='quickHelp'||overlay==='quickSettings')togglePause();
 else if(paused)show('pause',UI.help(true,game));
 else if(overlay==='confirm')show('wallet',UI.wallet(p));
 else {hide();menu(page)}
}
function redraw(){saveProfile();menu(page)}
function choose(i){active=i;preview=p.skin[i]}
function handle(act,val){
 if(load)return;
 audio.start();audio.play('click');
 switch(act){
  case 'updates':
   show('updates',UI.box('版本更新','<h2>RIFTLINE　'+document.querySelector('meta[name=riftline-version]').content+'</h2><p id="updateStatus" class="note"></p><p class="note">桌面版会在启动时检查已配置的 GitHub 正式发布。更新源可在桌面版文件夹的 GitHub.txt 中设置。</p><div class="actions">'+(nativeGame?'<button class="outline" data-act="checkChannel">立即检查</button>':'')+'<button class="primary" data-act="close">完成</button></div>'));
   el('updateStatus').textContent=updateStatus;hostState('update-status');break;
  case 'checkChannel':
   if(nativeGame){el('updateStatus').textContent='正在检查…';hostState('check-updates')}break;
  case 'quit':
   returnOverlay=overlay;
   if(game&&!game.end&&!paused)togglePause();
   show('quit',UI.quit(game&&!game.end,nativeGame));break;
  case 'exitNow':
   if(game&&!game.end)saveCheckpoint(game,true);
   if(nativeGame){hostState('exit-confirmed');break}
   exiting=true;window.close();
   setTimeout(()=>{exiting=false;if(game){unlock();menu()}else hide();notify('当前浏览器需手动关闭此标签页')},150);break;
  case 'saveLeave':
   if(game&&!game.end)saveCheckpoint(game,true);unlock();menu();break;
  case 'home':if(overlay==='abort')dropCheckpoint();reward=null;menu();break;
  case 'continueRun':{const old=readCheckpoint(p);if(old)play(null,old);else menu();break}
  case 'armory':choose(p.primary);menu('armory');break;
  case 'store':reward=null;shop.tab=0;menu('store');break;
  case 'season':reward=null;shop.tab=3;shop.passPage=Math.floor((seasonLevel(p)-1)/5);menu('store');break;
  case 'category':reward=null;shop.tab=val;if(val===3)shop.passPage=Math.floor((seasonLevel(p)-1)/5);menu('store');break;
  case 'crate':shop.crate=val;reward=null;menu('store');break;
  case 'focus':shop.focus=val;menu('store');break;
  case 'equip':notify(equip(p,val));redraw();break;
  case 'buygear':case 'buycards':case 'buypasses':show('offer',UI.offer(p,act.slice(3),val));break;
  case 'checkoutgear':case 'checkoutcards':case 'checkoutpasses':{
   const error=order(p,act.slice(8),val);
   if(error==='余额不足'){show('wallet',UI.wallet(p));notify(error);break}
   if(shop.tab===3)shop.passPage=Math.floor((seasonLevel(p)-1)/5);
   redraw();notify(error||'兑换成功，已保存至本地账户');if(!error)audio.play('ping');break;
  }
  case 'daily':notify(daily(p,val)?'今日补给已到账':'今天的奖励已领取');redraw();break;
  case 'claimPass':notify(claimPass(p));redraw();break;
  case 'passPage':shop.passPage=(shop.passPage+val+4)%4;menu('store');break;
  case 'prize':notify(val<=seasonLevel(p)?'此奖励已领取':'达到 '+val+' 级后可以领取');break;
  case 'play':play(game?.end?game.trial:null);break;
  case 'trial':play(active);break;
  case 'backToGun':choose(game.index);menu('armory');break;
  case 'map':p.map=val;redraw();break;
  case 'mode':
   if(val===6){show('chapters',UI.chapterBoard(p));break}
   if(p.mode!==val){
    if(val===4)p.map=4;if(val===8)p.map=5;if(val===7)p.map=3;
    if(val===5)p.map=2;
   }
   p.mode=val;menu('home');saveProfile();break;
  case 'allModes':show('modes',UI.modeBoard(p));break;
  case 'zones':show('zones',UI.zoneBoard(p));break;
  case 'chapters':show('chapters',UI.chapterBoard(p));break;
  case 'nextChapter':p.chapter=Math.min(3,game.op.ch+1);p.map=chapters[p.chapter].map;saveProfile();play();break;
  case 'chapter':
   if(val>p.unlocked){notify('请先完成上一章');break}
   p.mode=6;p.chapter=val;p.map=chapters[val].map;redraw();break;
  case 'levels':show('levels',UI.levelBoard(p));break;
  case 'difficulty':p.level=val;redraw();break;
  case 'rules':show('rules',UI.matchOptions(p));break;
  case 'teamGoal':case 'teamSize':p[act]=(act==='teamSize'?[4,6,8]:[20,40,60])[val];saveProfile();show('rules',UI.matchOptions(p));break;
  case 'dress':menu('dress');break;
  case 'dressActor':p.actor=val;redraw();break;
  case 'dressTab':dressTab=val+1;menu('dress');break;
  case 'style':p[['actor','suit','vest','head'][dressTab]]=val;redraw();break;
  case 'spin':pose.auto=!pose.auto;notify(pose.auto?'开始自动旋转':'已停止旋转');break;
  case 'inventory':lockerTab=0;menu('inventory');break;
  case 'lockerTab':lockerTab=val;menu('inventory');break;
  case 'lockerEquip':notify(equip(p,val));redraw();break;
  case 'shopItem':shop.tab=1;shop.focus=val;reward=null;menu('store');break;
  case 'inspectWeapon':choose(val);menu('armory');break;
  case 'openPaint':choose(Math.floor(val/10));preview=val%10;menu('armory');break;
  case 'presetSave':p.savedKits[val]={primary:p.primary,secondary:p.secondary,load:[...p.load],mods:[p.kits[p.primary],p.kits[p.secondary]]};redraw();notify('配装已保存至方案 0'+(val+1));break;
  case 'presetApply':{
   const a=p.savedKits[val];if(!a)break;p.primary=a.primary;p.secondary=a.secondary;p.load=[...a.load];
   p.kits[p.primary]=a.mods[0];p.kits[p.secondary]=a.mods[1];redraw();notify('方案 0'+(val+1)+' 已应用');break;
  }
  case 'packGun':
   if(overlay==='pack'&&game&&!game.car&&!game.drone){game.select(val);togglePause()}break;
  case 'weapon':choose(val);menu('armory');break;
  case 'family':choose(weapons.findIndex(w=>familyOf(w)===val));menu('armory');break;
  case 'trainGun':if(overlay==='training'&&game?.mode===3){game.select(game.loadout.indexOf(val));togglePause()}break;
  case 'skin':preview=val;menu('armory');break;
  case 'kit':p.kits[active]=val;redraw();notify('已更新 '+weapons[active].name+' 改装方案');break;
  case 'paint':p.skin[active]=preview;redraw();notify('已应用「'+skins[preview]+'」');break;
  case 'primary':case 'secondary':{
   const other=act==='primary'?'secondary':'primary';
   if(p[other]===active)p[other]=p[act];
   p[act]=active;redraw();notify(weapons[active].name+' 已加入配装');break;
  }
  case 'wallet':show('wallet',UI.wallet(p));break;
  case 'exportSave':exportSave();break;
  case 'importSave':importSave();break;
  case 'restore':
   if(!pendingImport)break;
   Object.assign(p,pendingImport);pendingImport=null;dropCheckpoint();audio.set();choose(p.primary);reward=null;redraw();notify('已恢复本地存档');break;
  case 'topup':show('confirm',UI.topup(val));break;
  case 'confirm':topup(p,val);redraw();notify('已模拟充值  +'+val*100+' 行动币');break;
  case 'openCase':
   if(!pool(p,shop.crate).length){notify('已集齐此箱全部奖品');break}
   if(!p.tickets[shop.crate]&&p.coins<crates[shop.crate].price){show('wallet',UI.wallet(p));break}
   if(viewer.opening||reward)break;
   reward=draw(p,shop.crate);audio.play('switch');
   viewer.open(reward.gear?'#ff9d53':paints[reward.s]);
   const current=viewer;
   setTimeout(()=>{if(current===viewer){audio.play('deploy');redraw()}},770);break;
  case 'useReward':
   if(reward.gear){shop.focus=reward.i;shop.tab=1;reward=null;menu('store');break}
   p.skin[reward.i]=reward.s;choose(reward.i);reward=null;saveProfile();menu('armory');notify('永久涂装已装备');break;
  case 'settings':case 'qualityMenu':show('settings',UI.settings(p));break;
  case 'help':show('help',UI.help(false));break;
  case 'driveMode':case 'pointerGuard':case 'hints':case 'quality':case 'limit':case 'autoScale':case 'showFps':p[act]=val;saveProfile();show(overlay==='quickSettings'?'quickSettings':'settings',UI.settings(p));break;
  case 'defaults':for(const k of ['driveMode','pointerGuard','hints','quality','limit','resolution','fov','sensitivity','sound','music','shake','autoScale','showFps'])p[k]=defaults[k];
    audio.set();saveProfile();show(overlay==='quickSettings'?'quickSettings':'settings',UI.settings(p));break;
  case 'fullscreen':if(nativeGame)hostState('window-mode');else (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>notify('请使用 F11 键进入全屏'));break;
  case 'resume':togglePause();break;
  case 'recover':restoreScene();break;
  case 'abort':if(game.mode===3){game.finish(true,'自由训练不计入战绩');finish()}else show('abort',UI.abort());break;
  case 'close':closeDialog();break;
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-act]');
 if(b){b.blur();handle(b.dataset.act,Number(b.dataset.val))}
 else if(e.target===dialog&&overlay!=='end')closeDialog();
});
document.addEventListener('input',e=>{
 const k=e.target.dataset.pref;if(!k)return;
 const v=p[k]=+e.target.value;e.target.nextElementSibling.textContent=v+(k==='fov'?'°':k==='sensitivity'?'':'%');
 audio.set();if(k==='music'&&!game)audio.menuMode(true);saveProfile();
});
document.addEventListener('keydown',e=>{
 if(nativeGame&&e.code==='F11'){e.preventDefault();if(!e.repeat)hostState('window-mode');return}
 if(game&&!game.end&&(e.code==='ControlLeft'||e.code==='ControlRight')&&!nativeGame&&!ctrlHint){
  ctrlHint=true;notify('用 C 蹲下、滑铲或下降，避免 Ctrl + W 关闭浏览器标签页');
 }
 if(e.code==='Escape'){
  e.preventDefault();if(e.repeat||load)return;
  if(overlay)closeDialog();else if(game)togglePause();else if(page!=='home')menu();return;
 }
 if(!load&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
  const key=e.code,live=game&&!game.end;
  if(live&&key==='Tab'){
   e.preventDefault();if(e.repeat)return;
   if(overlay==='pack')togglePause();
   else if(!overlay&&!game.respawn){togglePause();show('pack',UI.backpack(game))}
   return;
  }
  if(overlay==='pack'&&['Digit1','Digit2','Numpad1','Numpad2'].includes(key)){
   e.preventDefault();if(!e.repeat)handle('packGun',Number(key.at(-1))-1);return;
  }
  if(key==='F1'||key==='F10'){
   e.preventDefault();if(e.repeat)return;
   if(['quickSettings','quickHelp','help','settings'].includes(overlay)){closeDialog();return}
   if(!overlay){
    if(live)togglePause();
    show(key==='F1'?(live?'quickHelp':'help'):(live?'quickSettings':'settings'),key==='F1'?UI.help(false,game):UI.settings(p))
   }
   return;
  }
  if(live&&!overlay&&['F6','F7','F8','F9'].includes(key)){
   e.preventDefault();if(e.repeat)return;
   if(key==='F6'){
    if(game.respawn){notify('复活后可保存');return}
    notify(saveCheckpoint(game,true)?'当前对局已保存':'未能保存，请检查本地存储');
   }
   if(key==='F7'){p.showFps=1-p.showFps;saveProfile();notify(p.showFps?'已显示帧率':'已隐藏帧率')}
   if(key==='F8'){audio.muted=!audio.muted;audio.set();notify(audio.muted?'已静音':'已恢复声音')}
   if(key==='F9')game.mapOpen=!game.mapOpen;
   return;
  }
 }
 if(e.code==='KeyB'&&!e.repeat&&!load&&game?.mode===3&&!game.end){
  if(overlay==='training'){togglePause();return}
  if(!overlay&&!game.car&&!game.drone){togglePause();show('training',UI.rangeSelector(game));return}
 }
 if(overlay||load)return;
 if(e.code==='F2'&&!e.repeat){
  e.preventDefault();p.quality=(p.quality+1)%grades.length;saveProfile();
  if(!game)menu(page);notify('画质已切换至「'+grades[p.quality].name+'」');return;
 }
 if(e.code==='F3'&&game&&!e.repeat){
  e.preventDefault();hudHidden=!hudHidden;hud.canvas.hidden=hudHidden;return;
 }
 if(!game){
  if(e.code==='Enter'&&page==='home'&&document.activeElement?.tagName!=='BUTTON'&&!e.repeat)handle('play');
  return;
 }
 if(e.ctrlKey&&['KeyR','KeyW','KeyS','KeyD','KeyF','KeyG','KeyQ','KeyT','KeyM','KeyH','KeyI','KeyE','KeyP','KeyC','Digit1','Digit2'].includes(e.code))e.preventDefault();
 if(e.altKey||e.metaKey||e.code==='F11')return;
 e.preventDefault();
 const mapped=e.code.replace(/^Numpad([1-8])$/,'Digit$1');
 if(!e.repeat)inp.once.add(mapped);inp.down.add(mapped);
});
document.addEventListener('keyup',e=>inp.down.delete(e.code.replace(/^Numpad([1-8])$/,'Digit$1')));
world.addEventListener('mousedown',e=>{
 if(!game||paused||load)return;
 audio.start();
 if(!document.pointerLockElement)lock();
 if(e.button===0)inp.trigger=inp.fire=true;if(e.button===2)inp.aim=true;
});
document.addEventListener('mouseup',e=>{if(e.button===0)inp.fire=false;if(e.button===2)inp.aim=false});
document.addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse'||!e.isPrimary)return;
 if(!game||paused||load||(!hasLock&&!inp.fire&&!inp.aim))return;
 applyMouse(lookFilter,inp,e,p);
});
document.addEventListener('wheel',e=>{if(!game||paused||load)return;e.preventDefault();inp.wheel+=e.deltaY},{passive:false});
document.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('pointerlockchange',()=>{
 resetPointer();
 if(document.pointerLockElement===world){
  if(!armed)document.exitPointerLock();else hasLock=true;
 }else{
  const had=hasLock;hasLock=false;
  if(had&&game&&!paused&&!load&&!game.end)togglePause();
 }
});
document.addEventListener('fullscreenchange',()=>{resetPointer();if(!game&&!overlay&&!load)menu(page)});
window.addEventListener('focus',resetPointer);
window.addEventListener('resize',()=>{hud.resize();if(viewer)viewer.resize();else if(game)screen.resize()});
window.addEventListener('blur',()=>{inp.reset();if(game&&!paused&&!load&&!TEST)togglePause()});
window.addEventListener('pagehide',()=>{if(!load&&game&&!game.end)saveCheckpoint(game,true)});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){audio.music.pause();if(game&&!paused&&!load)togglePause()}
 else if(!game&&!load)audio.menuMode(true);
});
function requestFrame(){if(!animID)animID=requestAnimationFrame(loop)}
function loop(now){
 animID=0;
 if(load||contextLost||incident)return;
 if(TEST&&window.dev?.frozen){requestFrame();return}
 if(viewer){viewer.tick(now);requestFrame();return}
 if(!game||paused||game.end)return;
 const cap=limits[p.limit];
 if(cap&&now<frameAt-2.3){requestFrame();return}
 frameAt=cap?Math.max(frameAt+1000/cap,now+1000/cap*.52):now;
 const raw=clamp((now-last)/1000,.001,.45);last=now;
 let dt=Math.min(raw,.066),steps=Math.ceil(dt/.022);
 try{
  for(let i=0;i<steps;i++){game.step(dt/steps,inp);inp.next()}
  screen.draw(game,raw);if(!hudHidden)hud.draw(game);saveCheckpoint(game);
 }catch(e){
  console.error(e);
  pauseFault('场景运行异常',e?.message||'frame');return;
 }
 if(TEST)window.dev?.measure?.(now,raw,game,screen);
 if(game.end)finish();else requestFrame();
}
if(TEST)window.dev={get g(){return game},get screen(){return screen},get paused(){return paused},get loading(){return load},get page(){return page},p,inp,hud,handle,play,menu,redraw,togglePause,finish,step(n=1){for(let j=0;j<n;j++){game.step(1/60,inp);inp.next()}screen.draw(game,1/60);hud.draw(game)}};
menu();
setTimeout(()=>prepareFieldTextures().catch(()=>{}),350);

