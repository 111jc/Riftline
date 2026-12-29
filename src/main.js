import './v4/client.js';
import {advanceFrame} from './frame-runner.js';
import {FeedbackPanel} from './feedback-panel.js';
import {simulation,canCapture} from './no-capture.js';
import {ruleBook,rulePresets,roomRules} from './room.js';
import {normalizeAttachments} from './attachments.js';
import {meleeWeapons} from './melee-data.js';
import * as UI from './ui.js';
import {LookFilter,applyMouse,Controls} from './input.js';
import {defaultBindings,keyName,buttonCode,wheelCode,shortcutGuard,pageShortcut} from './keybindings.js';
import {KeyEditor} from './key-settings.js';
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
let dressTab=1,lockerTab=0,blade=p.melee,bench=-1,roomSub=false,search='';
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
let contextLost=false, recovering=false,incident=false;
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
 incident=true;paused=true;game.scoreboard=false;hud.canvas.hidden=hudHidden;unlock();audio.motor(-1,0,false);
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
const inp=new Controls(p.bindings);
const saveProfile=()=>{const saved=save(p);if(!saved)notify('当前浏览器禁止本地存档，此次进度仅在本页有效');return saved};
let keyReturn='settings';
const editor=new KeyEditor(p,inp,{
 native:nativeGame,save:saveProfile,
 paint:html=>{
  const scroll=dialog.querySelector('.bindingTable')?.scrollTop||0;
  show('keys',html);dialog.querySelector('.bindingTable').scrollTop=scroll;
 },
 close:()=>{
  if(keyReturn==='help'||keyReturn==='quickHelp')show(keyReturn,UI.help(false,game,p));
  else show(keyReturn,UI.settings(p));
 }
});
let audioReturn='settings';
const feedbackPanel=new FeedbackPanel(p,audio,notify,saveProfile,content=>show('feedback',UI.box('命中反馈　 /　 音效与标记',content,'soundPanel')));
function notify(s){
 let box=el('toast');box.innerText=s;box.className='on';clearTimeout(toastTimer);toastTimer=setTimeout(()=>box.className='',2350);
}
function show(kind,html){
 if(kind!=='keys'&&editor.visible)editor.clear();
 dialog.innerHTML=html;dialog.hidden=false;overlay=kind;
}
function hide(){if(overlay==='feedback')feedbackPanel.close();editor.clear();dialog.hidden=true;dialog.innerHTML='';overlay=''}
function clean(){
 incident=false;
 if(viewer){viewer.dispose();viewer=null}
 if(game){game.dispose();game=null}
 hudHidden=false;hud.canvas.hidden=world.hidden=true;hud.clear();main.hidden=false;paused=false;armed=false;inp.reset();hide();
}
function menu(name='home'){
 const oldScroll=el('gunRows')?.scrollTop||0;
 const crewScroll=el('crewRows')?.scrollTop;
 clean();page=name;roomSub=false;
 if(name!=='armory'){bench=-1;search=''}

 hostState('lobby');
 setOperatorQuality(p.quality);setFleetQuality(p.quality);
 audio.menuMode(true);
 main.innerHTML=name==='dress'?UI.wardrobe(p,dressTab):name==='inventory'?UI.inventory(p,lockerTab):name==='blades'?UI.blades(p,blade):name==='armory'?UI.arsenal(p,active,preview,bench):name==='store'?UI.store(p,reward):UI.home(p,readCheckpoint(p));
 if(name==='dress')UI.focusCrew(crewScroll);
 if(name==='armory'){
  if(search){
   el('searchWeapon').value=search;
   el('gunRows').innerHTML=UI.gunRows(p,active,search);
  }
  const parent=el('gunRows');
  parent.scrollTop=oldScroll;
  const s=parent.querySelector('.selected');
  if(s&&(s.offsetTop<parent.scrollTop||s.offsetTop+s.offsetHeight>parent.scrollTop+parent.clientHeight))parent.scrollTop=s.offsetTop-parent.clientHeight*.3;
 }
 if(el('viewer')){
  try{
   screen??=new Screen(world,p);
   viewer=name==='dress'?new Viewer(screen,el('viewer'),p.primary,p.skin[p.primary],p,pose,p.parts[p.primary]):name==='blades'?new Viewer(screen,el('viewer'),0,0,null,null,null,blade):new Viewer(screen,el('viewer'),name==='armory'?active:reward?.i??-1,name==='armory'?preview:reward?.s,null,null,name==='armory'?p.parts[active]:null);
   viewer.revealed=name==='store'&&!!reward;
  }catch(e){console.error(e);show('error',UI.problem())}
 }
 requestFrame();
}
function lock(){
 resetPointer();
 if(!canCapture()){armed=false;hasLock=false;return}
 armed=true;
 if(!world.requestPointerLock)return;
 if(document.pointerLockElement!==world){
  const pending=()=>{if(game&&!paused&&!load)notify('点击画面锁定鼠标，也可按住 '+keyName(p,'Mouse0')+' 拖动视角')};
  try{
   const req=world.requestPointerLock({unadjustedMovement:true});
   req?.catch(err=>{
    if(err.name==='NotSupportedError'&&armed&&canCapture())world.requestPointerLock()?.catch(pending);
    else pending();
   });
  }catch{try{if(armed&&canCapture())world.requestPointerLock()?.catch(pending)}catch{pending()}}
 }
}
function unlock(){
 resetPointer();
 armed=false;inp.reset();hasLock=false;
 if(document.pointerLockElement)document.exitPointerLock();
}
async function play(trial=null,previous=null,trialBlade=null){
 if(load)return;
 if(contextLost){notify('显卡仍在恢复中，请稍后再试');return}
 if(previous){
  if(Number.isInteger(previous.actor))p.actor=previous.actor;
  p.room=previous.room;if(previous.squad)p.teamSize=previous.squad.size;if(previous.campaign)p.chapter=previous.campaign.ch;
  p.map=previous.map;p.mode=previous.mode;p.level=previous.level;trial=previous.trial;
 }
 load=true;clean();audio.menuMode(false);audio.play('deploy');
 page='battle';hostState('battle');world.hidden=false;lock();main.innerHTML=UI.loading(trial===null?p:{...p,mode:3});
 try{
  await frame();await frame();
  screen??=new Screen(world,p);
  await prepareFieldTextures();el('loadLabel').textContent='正在构建地图与碰撞体';await frame();
  setOperatorQuality(p.quality);setFleetQuality(p.quality);
  game=new Mission(screen,p,audio,trial);
  el('loadLabel').textContent='正在装配干员、动作与武器';
  await Promise.all([game.field.ready,game.body.ready,...game.director.actors.map(e=>e.model.ready)]);
  if(trialBlade!==null)game.equipMelee(trialBlade);
  if(previous&&!recoverCheckpoint(game,previous))throw Error('incompatible checkpoint');
  el('loadLabel').textContent='正在生成环境反射与阴影';await frame();
  screen.probe(game);game.step(.001,inp);
  el('loadLabel').textContent='正在预加载枪火与破坏特效';await frame();
  await screen.warmup(game);
  screen.draw(game,0);await hud.warmup(game);
  if(contextLost||screen.r.getContext().isContextLost())throw Error('WebGL 初始化时中断');
  main.hidden=true;main.innerHTML='';hud.canvas.hidden=false;
  last=performance.now();load=false;inp.reset();
  saveCheckpoint(game,true);
  if(!hasLock&&!simulation)notify('点击画面锁定鼠标');
  requestFrame();
 }catch(e){console.error(e);incidentNote('载入异常',e?.message);load=false;unlock();clean();hostState('lobby');show('error',UI.problem())}
}
function togglePause(){
 if(!game||game.end||load)return;
 if(!paused){
  saveCheckpoint(game,true);
  paused=true;game.scoreboard=false;hud.canvas.hidden=hudHidden;unlock();audio.motor(-1,0,false);show('pause',UI.help(true,game));
 }else{
  paused=false;hide();inp.reset();lock();last=performance.now();requestFrame();
 }
}
function finish(){
 dropCheckpoint();
 hostState('lobby');
 paused=true;game.scoreboard=false;hud.canvas.hidden=hudHidden;unlock();audio.motor(-1,0,false);audio.play(game.end.win?'ping':'hurt');
 show('end',UI.summary(game));
}
function showRoom(){
 const top=dialog.querySelector('.roomPanel')?.scrollTop||0;
 roomSub=false;show('rules',UI.matchOptions(p));dialog.querySelector('.roomPanel').scrollTop=top;
}
function changedMatch(){
 saveProfile();
 if(roomSub)showRoom();else menu('home');
}
function closeDialog(){
 if(overlay==='keys'){editor.back();return}
 if(overlay==='feedback'){feedbackPanel.close();audio.menuMode(!game);show(audioReturn,UI.settings(p));return}
 if(roomSub){showRoom();return}
 if(overlay==='rules'){menu('home');return}
 if(overlay==='quit'){
  if(returnOverlay==='end')show('end',UI.summary(game));
  else if(game)show('pause',UI.help(true,game));
  else hide();
  return;
 }
 if(overlay==='fault')return;
 if(overlay==='end'||overlay==='error')menu();
 else if(overlay==='pause'||overlay==='training'||overlay==='upgrades'||overlay==='pack'||overlay==='quickHelp'||overlay==='quickSettings')togglePause();
 else if(paused)show('pause',UI.help(true,game));
 else if(overlay==='confirm')show('wallet',UI.wallet(p));
 else {hide();menu(page)}
}
function redraw(){saveProfile();menu(page)}
function choose(i){active=i;preview=p.skin[i]}
function handle(act,val){
 if(load)return;
 audio.start();
 if(editor.handle(act,val)){audio.play('click');return}
 if(act.startsWith('mix')){feedbackPanel.handle(act,val);return}
 if(act==='feedback'){audio.music.pause();audioReturn=overlay==='quickSettings'?'quickSettings':'settings';feedbackPanel.show();return}
 audio.play('click');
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
  case 'armory':bench=-1;search='';choose(p.primary);menu('armory');break;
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
  case 'map':p.map=val;changedMatch();break;
  case 'mode':
   if(val===6){show('chapters',UI.chapterBoard(p));break}
   if(p.mode!==val){
    if(val===4)p.map=4;if(val===8)p.map=5;if(val===7)p.map=3;
    if(val===5)p.map=2;
   }
   p.mode=val;changedMatch();break;
  case 'allModes':show('modes',UI.modeBoard(p));break;
  case 'zones':show('zones',UI.zoneBoard(p));break;
  case 'chapters':show('chapters',UI.chapterBoard(p));break;
  case 'nextChapter':p.chapter=Math.min(3,game.op.ch+1);p.map=chapters[p.chapter].map;saveProfile();play();break;
  case 'chapter':
   if(val>p.unlocked){notify('请先完成上一章');break}
   p.mode=6;p.chapter=val;p.map=chapters[val].map;changedMatch();break;
  case 'levels':show('levels',UI.levelBoard(p));break;
  case 'difficulty':p.level=val;changedMatch();break;
  case 'rules':showRoom();break;
  case 'roomMode':roomSub=true;show('modes',UI.modeBoard(p));break;
  case 'roomMap':roomSub=true;p.mode===6?show('chapters',UI.chapterBoard(p)):show('zones',UI.zoneBoard(p));break;
  case 'roomLevel':roomSub=true;show('levels',UI.levelBoard(p));break;
  case 'roomPreset':p.room=roomRules(rulePresets[val][1]);saveProfile();showRoom();break;
  case 'rule':{
   const key=Object.keys(ruleBook)[Math.floor(val/10)],value=ruleBook[key]?.[1][val%10];
   if(value!==undefined){p.room[key]=value;saveProfile();showRoom()}break;
  }
  case 'teamGoal':case 'teamSize':p[act]=(act==='teamSize'?[4,6,8]:[20,40,60])[val];saveProfile();showRoom();break;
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
  case 'presetSave':p.savedKits[val]={primary:p.primary,secondary:p.secondary,load:[...p.load],melee:p.melee,parts:[[...p.parts[p.primary]],[...p.parts[p.secondary]]],mods:[p.kits[p.primary],p.kits[p.secondary]]};redraw();notify('配装已保存至方案 0'+(val+1));break;
  case 'presetApply':{
   const a=p.savedKits[val];if(!a)break;p.primary=a.primary;p.secondary=a.secondary;p.load=[...a.load];
   p.melee=a.melee??1;
   for(const [j,i] of [a.primary,a.secondary].entries())p.parts[i]=normalizeAttachments(weapons[i],a.parts?.[j]);
   p.kits[p.primary]=a.mods[0];p.kits[p.secondary]=a.mods[1];redraw();notify('方案 0'+(val+1)+' 已应用');break;
  }
  case 'blades':blade=p.melee;menu('blades');break;
  case 'blade':blade=val;menu('blades');break;
  case 'bladeTrial':play(p.primary,null,val);break;
  case 'equipBlade':if(!val||!meleeWeapons[val])break;p.melee=val;redraw();notify('已装备 '+meleeWeapons[val].name+'　·　按 '+keyName(p,'KeyV')+' 取出');break;
  case 'packMelee':if(overlay==='pack'&&game&&!game.car&&!game.drone){game.equipMelee(val);togglePause()}break;
  case 'bench':bench=0;menu('armory');break;
  case 'partSlot':bench=val;menu('armory');break;
  case 'closeBench':bench=-1;menu('armory');break;
  case 'resetParts':p.parts[active]=normalizeAttachments(weapons[active]);redraw();break;
  case 'part':{
   if(bench<0)break;
   const parts=p.parts[active].slice();parts[bench]=val;
   p.parts[active]=normalizeAttachments(weapons[active],parts);
   redraw();break;
  }
  case 'packGun':
   if(overlay==='pack'&&game&&!game.car&&!game.drone){game.select(val);togglePause()}break;
  case 'weapon':choose(val);menu('armory');break;
  case 'family':search='';choose(weapons.findIndex(w=>familyOf(w)===val));menu('armory');break;
  case 'upgrade':if(overlay==='upgrades'&&game.mode===5){game.director.horde.upgrade(val);togglePause()}break;
  case 'rangeFamily':if(overlay==='training'){
   const grid=el('rangeCards');el('rangeSearch').value='';
   for(const b of dialog.querySelectorAll('[data-act="rangeFamily"]'))b.classList.toggle('on',Number(b.dataset.val)===val);
   grid.innerHTML=UI.rangeCards(game,val);grid.scrollTop=0;
  }break;
  case 'trainGun':if(overlay==='training'&&game?.mode===3){game.select(game.loadout.indexOf(val));togglePause()}break;
  case 'follow':if(overlay==='training'&&game?.mode===3){game.toggleFollow();togglePause()}break;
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
   Object.assign(p,pendingImport);pendingImport=null;inp.configure(p.bindings);
   p.feedback.slots.forEach((n,k)=>{if(n===16&&!audio.feedback?.local.has(k))p.feedback.slots[k]=defaults.feedback.slots[k]});
   audio.feedback?.prepare();dropCheckpoint();audio.set();choose(p.primary);reward=null;redraw();notify('已恢复本地存档');break;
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
  case 'keys':
   keyReturn=['help','quickHelp','quickSettings'].includes(overlay)?overlay:'settings';
   editor.open();break;
  case 'help':show('help',UI.help(false,game,p));break;
  case 'driveMode':case 'pointerGuard':case 'hints':case 'quality':case 'limit':case 'autoScale':case 'showFps':p[act]=val;saveProfile();show(overlay==='quickSettings'?'quickSettings':'settings',UI.settings(p));break;
  case 'defaults':for(const k of ['driveMode','pointerGuard','hints','quality','limit','resolution','fov','sensitivity','sound','music','shake','autoScale','showFps'])p[k]=defaults[k];
    p.bindings={...defaultBindings};inp.configure(p.bindings);
    audio.set();saveProfile();show(overlay==='quickSettings'?'quickSettings':'settings',UI.settings(p));break;
  case 'fullscreen':if(simulation)break;if(nativeGame)hostState('window-mode');else (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>notify('浏览器未允许全屏，请检查窗口设置'));break;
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
document.addEventListener('change',e=>{
 if(e.target.id==='mixFile'){feedbackPanel.import(e.target.files?.[0]);e.target.value=''}
 if(e.target.id==='mixOther'&&e.target.value!=='')feedbackPanel.handle('mixSound',Number(e.target.value));
});
document.addEventListener('input',e=>{
 if(e.target.id==='rangeSearch'){
  const grid=el('rangeCards');
  for(const b of dialog.querySelectorAll('[data-act="rangeFamily"]'))b.classList.toggle('on',b.dataset.val==='-1');
  grid.innerHTML=UI.rangeCards(game,-1,e.target.value);grid.scrollTop=0;return;
 }
 if(e.target.id==='mixVolume'||e.target.id==='mixReport'){p.feedback[e.target.id==='mixVolume'?'volume':'report']=Number(e.target.value);e.target.nextElementSibling.textContent=p.feedback.volume+'%';saveProfile();return}
 if(e.target.id==='searchWeapon'){search=e.target.value;el('gunRows').innerHTML=UI.gunRows(p,active,search);return}
 const k=e.target.dataset.pref;if(!k)return;
 const v=p[k]=+e.target.value;e.target.nextElementSibling.textContent=v+(k==='fov'?'°':k==='sensitivity'?'':'%');
 audio.set();if(k==='music'&&!game)audio.menuMode(true);saveProfile();
});
// Resolve keyboard, mouse and wheel through the same map. UI shortcuts stay
// local and never enter the simulation or its network action bitset.
function mappedDown(e,physical){
 const key=inp.resolve(physical),live=game&&!game.end;
 if(!key||load)return;
 if(live&&key==='Tab'&&!overlay){
  e.preventDefault();
  if(!paused&&inp.press(physical,e.repeat)){game.scoreboard=true;hud.canvas.hidden=false}
  return;
 }
 if(key==='F1'){
  e.preventDefault();if(e.repeat)return;
  if(overlay==='quickHelp'||overlay==='help'){closeDialog();return}
  if(!overlay){
   if(live)togglePause();
   show(live?'quickHelp':'help',UI.help(false,game,p))
  }
  return;
 }
 if(live&&key==='F4'){
  e.preventDefault();if(e.repeat)return;
  if(overlay==='pack')togglePause();
  else if(!overlay&&!game.respawn){togglePause();show('pack',UI.backpack(game))}
  return;
 }
 if(live&&key==='F2'){
  e.preventDefault();if(e.repeat)return;
  if(overlay==='training'||overlay==='upgrades'){togglePause();return}
  if(overlay||game.respawn||game.car||game.drone)return;
  if(game.mode===3){togglePause();show('training',UI.rangeSelector(game))}
  else if(game.mode===5){
   const horde=game.director.horde;
   if(!horde.active&&!horde.picked&&game.director.wave){togglePause();show('upgrades',UI.waveOptions(p))}
   else game.msg('在两波敌人之间按 F2 选择强化',1.42)
  }else notify(keyName(p,'F2')+' 用于训练选枪或感染围城波间强化');
  return;
 }
 if(live&&overlay==='upgrades'&&/^Digit[123]$/.test(key)){
  e.preventDefault();if(!e.repeat)handle('upgrade',Number(key.at(-1))-1);return;
 }
 if(live&&overlay==='pack'&&/^Digit[12]$/.test(key)){
  e.preventDefault();if(!e.repeat)handle('packGun',Number(key.at(-1))-1);return;
 }
 if(live&&overlay==='pack'&&(key==='KeyV'||key==='Digit3')){
  e.preventDefault();if(!e.repeat)handle('packMelee',key==='KeyV'?p.melee:0);return;
 }
 if(!live||paused||overlay)return;
 e.preventDefault();
 if(key==='F3'){
  if(!e.repeat){hudHidden=!hudHidden;hud.canvas.hidden=hudHidden&&!game.scoreboard}
  return;
 }
 inp.press(physical,e.repeat);
}
function mappedUp(physical){
 if(inp.release(physical)==='Tab'&&game){game.scoreboard=false;hud.canvas.hidden=hudHidden}
}
document.addEventListener('keydown',e=>{
 const live=!!game&&!game.end;
 if((live||load||editor.visible)&&pageShortcut(e))e.preventDefault();
 if(editor.keydown(e))return;
 if(e.isComposing||e.keyCode===229)return;
 if(overlay==='feedback'&&e.code!=='Escape')return;
 if(e.target.id==='rangeSearch'&&e.code!=='Escape'&&!(inp.resolve(e.code)==='F2'&&/^F\d+$/.test(e.code))){
  if(e.code==='Enter'){e.preventDefault();el('rangeCards').querySelector('button')?.click()}
  return;
 }
 if(e.target.id==='searchWeapon'){
  if(e.code==='Enter'){e.preventDefault();el('gunRows').querySelector('button')?.click()}
  if(e.code==='Escape'){
   e.preventDefault();search=e.target.value='';el('gunRows').innerHTML=UI.gunRows(p,active);e.target.blur()}
  return
 }
 if(e.code==='Escape'){
  if(!game&&!overlay&&page==='armory'&&bench>=0){bench=-1;menu('armory');return}
  e.preventDefault();if(e.repeat||load)return;
  if(overlay)closeDialog();else if(game)togglePause();else if(page!=='home')menu();return;
 }
 if(load||shortcutGuard(e,inp,live))return;
 if(e.target.id!=='rangeSearch'&&e.target.matches?.('input,select,textarea,[contenteditable="true"]'))return;
 if((!live||paused||overlay)&&e.target.matches?.('button')&&['Space','Enter','Tab'].includes(e.code))return;
 if(live&&!paused&&!overlay&&game.mode===3&&e.code==='Backquote'&&!inp.resolve(e.code)){
  e.preventDefault();if(!e.repeat)game.toggleFollow();return;
 }
 if(live&&!paused&&/^(?:F1|F3|Tab|Space)$/.test(e.code))e.preventDefault();
 mappedDown(e,e.code);
});
document.addEventListener('keyup',e=>mappedUp(e.code));
document.addEventListener('mousedown',e=>{
 if(editor.visible&&e.target!==dialog){editor.pointer(e);return}
 if(!game||load||game.end)return;
 if(!paused&&e.target===world){
  e.preventDefault();
  if(shortcutGuard(e,inp,true))return;
  audio.start();
  mappedDown(e,buttonCode(e.button));
  if(!paused&&!document.pointerLockElement)lock();
 }else if(paused&&e.button>0&&!e.target.closest?.('button,input,select,textarea')&&!shortcutGuard(e,inp,true)){
  // Remapped side buttons can dismiss a pack, help or training screen.
  mappedDown(e,buttonCode(e.button));
 }
},true);
document.addEventListener('mouseup',e=>{
 if(e.button>=3&&(editor.visible||game&&!game.end))e.preventDefault();
 mappedUp(buttonCode(e.button));
},true);
document.addEventListener('auxclick',e=>{if(editor.visible||game&&!game.end)e.preventDefault()});
document.addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse'||!e.isPrimary)return;
 if(!game||paused||load||(!hasLock&&!inp.fire&&!inp.aim&&!simulation))return;
 applyMouse(lookFilter,inp,e,p);
});
document.addEventListener('wheel',e=>{
 if(editor.pointer(e)||!game||paused||load||game.end)return;
 e.preventDefault();if(!shortcutGuard(e,inp,true))mappedDown(e,wheelCode(e.deltaY));
},{passive:false});
document.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('pointerlockchange',()=>{
 resetPointer();
 if(document.pointerLockElement===world){
  if(!armed||!canCapture())document.exitPointerLock();else hasLock=true;
 }else{
  const had=hasLock;hasLock=false;
  if(had&&game&&!paused&&!load&&!game.end)togglePause();
 }
});
document.addEventListener('fullscreenchange',()=>{resetPointer();if(!game&&!overlay&&!load)menu(page)});
window.addEventListener('focus',resetPointer);
window.addEventListener('resize',()=>{hud.resize();if(viewer)viewer.resize();else if(game)screen.resize()});
window.addEventListener('blur',()=>{if(armed||hasLock)unlock();inp.reset();if(game&&!paused&&!load&&!TEST)togglePause()});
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
 try{
  advanceFrame(game,inp,raw);
  screen.draw(game,raw);if(!hudHidden||game.scoreboard)hud.draw(game);saveCheckpoint(game);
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

