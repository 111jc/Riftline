import {weaponNames} from './weapon-names.js';
import {keyName,keyList,keyText,moveKeys} from './keybindings.js';
import {operatorSkills} from './operator-skill-data.js';
import {defaultRoom,ruleBook,rulePresets,roundSeconds,supportsBots,teamMode} from './room.js';
import {meleeWeapons} from './melee-data.js';
import {attachmentSlots,attachmentOptions} from './attachments.js';
import {Settings,Maximize,Minimize,Box,ChevronRight,ChevronsRight,ChevronLeft,Plus,Keyboard,Volume2,VolumeX,Shield,Check,ShieldCheck,MapPin,Layers,Medal,Hexagon,Radio,PackageOpen,Lock,Mouse,ArrowLeft,ArrowRight,Crosshair,RotateCcw,X,Target,Users,Coins,ScanLine,Navigation,SquareStack,Warehouse,ShieldHalf,Mountain,Swords} from 'lucide';
import {Power} from 'lucide';
import {actors,suits,vests,heads,suitSwatches} from './op-actors.js';
import {V4_LIST,getV4} from './v4/catalog.js';
import {operatorMissions,missionFor,bankedDuty,dutyText} from './v4/missions.js';
import {chapters} from './campaign.js';
import level2 from '../assets/level-2.webp';
import level3 from '../assets/level-3.webp';
import level4 from '../assets/level-4.webp';
import level5 from '../assets/level-5.webp';
import level6 from '../assets/level-6.webp';
import level7 from '../assets/level-7.webp';
import modePhoto from '../assets/modes.webp';
import cover from '../assets/cover.webp';
import maps from '../assets/maps.webp';
import products from '../assets/gear.webp';
import {gear,cards,passes,crates,bundles,today,isActive,seasonLevel,passItem,prizeName,pool} from './market.js';
import {weapons,modes,skins,paints,tiers,levels,clamp,clock,kits,tunedGun} from './data.js';
import {FIELD_LAYOUT} from './field-layout.js';
import {grades} from './quality.js';
import {displayOrder,families,familyOf} from './arsenal.js';
export function icon(i,cls=''){
 return `<svg aria-hidden="true" class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${i.map(([name,atts])=>`<${name} ${Object.entries(atts).map(([k,v])=>k+'="'+v+'"').join(' ')}/>`).join('')}</svg>`
}
const slash=`<svg viewBox="0 0 64 44" class="symbol" fill="currentColor"><path d="M0 42 24 2H36L12 42ZM19 42 43 2h12L31 42ZM38 42l23-38v20L50 42Z"/></svg>`;
const coin=`<svg class="coin" viewBox="0 0 26 26"><path d="M13 2 23 7.5V18L13 24 3 18V7.5Z" fill="none" stroke="currentColor" stroke-width="2.1"/><path d="M5 17 11 8H14L8 17ZM10 17 16 8H19L13 17ZM15 17 21 8V13L18 17Z" fill="currentColor"/></svg>`;
const btn=(act,content,cls='',val='',title='')=>`<button class="${cls}" data-act="${act}" data-val="${val}" ${title?'aria-label="'+title+'" title="'+title+'"':''}>${content}</button>`;
const kbd=k=>`<kbd>${k}</kbd>`;
const cap=(s,b='')=>`<div class="cap"><i></i>${s} <small>${b}</small></div>`;
const money=n=>coin+'<b>'+n.toLocaleString('en-US')+'</b>';
const group=(act,arr,n,cls='')=>`<div class="seg ${cls}">${arr.map((s,i)=>btn(act,s,n===i?'on':'',i)).join('')}</div>`;
const head=(s,en)=>`<div class="sectionName"><h2>${s}</h2><small>${en}</small></div>`;
export function initUI(){
 const app=document.getElementById('app');
 [level2,level3,level4,level5,level6,level7].forEach((url,id)=>app.style.setProperty('--zone'+(id+2),'url('+url+')'));
 app.style.setProperty('--mode-art','url('+modePhoto+')');
 app.style.setProperty('--gear','url('+products+')');
 app.style.setProperty('--art','url('+cover+')');app.style.setProperty('--maps','url('+maps+')');
 app.innerHTML='<canvas id="world" hidden></canvas><canvas id="hud" hidden></canvas><div id="screen"></div><div id="dialog" hidden></div><div id="toast"></div>';
}
function header(page,p){
 return `<header>
  ${btn('home',slash+'<strong>RIFTLINE</strong>','brand','','作战大厅')}
  <nav>${['作战大厅','干员','军械库','仓库','补给站','通行证'].map((n,i)=>btn(['home','dress','armory','inventory','store','season'][i],n,[0,4,1,5,2,3][i]===(page===2&&shopState.tab===3?3:page)?'active':'')).join('')}</nav>
  <div class="system">
   ${btn('wallet',money(p.coins)+icon(Plus,'plus'),'wallet','','行动币 · 模拟充值')}
   <span></span>${btn('help',icon(Keyboard),'sys','','操作指南　'+keyName(p,'F1'))}
   ${btn('settings',icon(Settings),'sys','','系统设置')}
   ${btn('fullscreen',icon(document.fullscreenElement?Minimize:Maximize),'sys','','切换全屏')}
   ${btn('quit',icon(Power),'sys power','','退出游戏')}
  </div>
 </header>`
}
const footer=(p,back=false)=>`<footer>${back?btn('home',kbd('Esc')+' 返回大厅','minor'):`<div class="record">${icon(ShieldHalf)}<b>LV. ${String(Math.floor(p.xp/1000)+1).padStart(2,'0')}</b><div class="bar"><i style="width:${p.xp%1000/10}%"></i></div><span>${p.xp%1000} / 1000 XP</span></div>`}
 <div class="connection"><i></i>单机战局<span></span>${btn('updates','V'+document.querySelector('meta[name=riftline-version]').content+'　检查更新','updateLink')}<span></span>${btn('qualityMenu',icon(Layers)+'画质　<b>'+grades[p.quality].name+'</b>'+icon(ChevronRight),'qLink','','选择画质')}</div>
</footer>`;
// A distressed stencil painted at high resolution so it stays sharp on scaled displays.
let titleSrc;
export function title(){
 if(titleSrc)return titleSrc;
 const cv=document.createElement('canvas');cv.width=1600;cv.height=420;let c=cv.getContext('2d');
 c.fillStyle='#f2f2eb';c.font='900 356px "Microsoft YaHei",sans-serif';c.lineWidth=11;c.strokeStyle=c.fillStyle;
 c.save();c.setTransform(1.028,0,-.105,1,41,0);
 c.strokeText('断层行动',4,335);c.fillText('断层行动',4,335);c.restore();
 c.globalCompositeOperation='destination-out';
 let seed=21;const r=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 for(let i=0;i<9200;i++){
  c.globalAlpha=r()*.68;c.fillRect(r()*1540,r()*394,r()**3*9,r()*4);
 }
 c.globalAlpha=1;
 for(const [x,y,w] of [[0,268,364],[414,123,343],[772,254,329],[1130,152,470]])c.clearRect(x,y,w,5);
 return titleSrc=cv.toDataURL();
}
const viewMode=[6,4,5,0,7,8,1,2,3];
const details=['回收情报并撤离','猎杀全部守军','三波终端保卫战','全枪械自由试射','击倒计分 · 快速复活','八波感染潮 · 局间强化','四章连续行动','双点安装 · 限时防守','轮换区域 · 占领计分'];
const clearedDuties=p=>operatorMissions.filter(m=>bankedDuty(p,m)===m.goal).length;
const followShortcut=p=>!Object.values(p?.bindings||{}).includes('Backquote');
const modeArt=i=>`<div class="modeArt" style="--x:${(i%3)*50}%;--y:${Math.floor(i/3)*50}%"></div>`;
const regionArt=i=>`<div class="zoneArt zone${i}"></div>`;
const settingLevel=(p)=>btn('levels',icon(Layers)+'AI 难度　<b>'+levels[p.level]+'</b>'+icon(ChevronRight),'levelBtn');
export function home(p,previous=null){
 const mode=modes[p.mode],field=FIELD_LAYOUT[p.map],campaign=p.mode===6,teams=[4,8].includes(p.mode);
 return `<main class="lobby stage versionTwo">
  <div class="art"></div><div class="particles"></div>${header(0,p)}
  <section class="mission">
   <div class="eyebrow"><i></i>单机作战 <em></em> 本地房间</div>
   <img src="${title()}" class="gameTitle" alt="断层行动"/>
   <div class="modeLine">${[0,4,5,3].map(i=>btn('mode',i===5?'僵尸挑战':modes[i].name,p.mode===i?'active':'',i)).join('')}${btn('allModes','全部模式'+icon(SquareStack),'allModes')}</div>
   <div class="quickSetup">
    ${btn('allModes',modeArt(p.mode)+'<i>模式选择</i><b>'+mode.name+'</b><small>'+mode.en+'</small>'+icon(ChevronRight),'setupTile')}
    ${btn(campaign?'chapters':'zones',regionArt(p.map)+'<i>'+(campaign?'章节选择 · '+(p.chapter+1):'地图选择')+'</i><b>'+(campaign?chapters[p.chapter].title:field.name)+'</b><small>'+field.subtitle+'</small>'+icon(ChevronRight),'setupTile')}
   </div>
   <div class="matchOpts">${settingLevel(p)}${btn('rules',icon(Users)+'新建房间'+(teams?'　'+p.teamSize+' v '+p.teamSize:'　自定义规则')+icon(ChevronRight),'matchRule')}</div>
   <p class="brief">${keyText(p,campaign?chapters[p.chapter].intro:mode.desc)}</p>
   ${btn('play','<span>'+(previous?'另开新局':campaign?'进入剧情':'快速开始')+'</span><em>DEPLOY</em>'+icon(ChevronsRight),'primary deploy')}
   ${previous?btn('continueRun',icon(RotateCcw)+'继续上次对局　'+getV4(previous.actor).name+'　'+FIELD_LAYOUT[previous.map].name+'　'+clock(previous.scalar.time),'outline checkpoint'):''}
  </section>
  <aside class="fieldKit">
    ${btn('dress',icon(ShieldHalf)+'<div><small>出战干员　·　'+keyName(p,'KeyX')+' '+operatorSkills[p.actor].name+'</small><b>'+actors[p.actor]+'</b></div>'+icon(ChevronRight),'kitLink')}
    ${btn('inventory','<img class="gunMini" src="'+GUN_ICONS[p.primary]+'"><div><small>个人仓库</small><b>'+weapons[p.primary].name+'　/　'+weapons[p.secondary].name+'</b></div>'+icon(ChevronRight),'kitLink')}
  </aside>
  ${footer(p)}
 </main>`
}
export function modeBoard(p){
 return box('模式选择',`<div class="modeBoard">${viewMode.map(i=>btn('mode',modeArt(i)+
 '<div><small>'+modes[i].en+'</small><b>'+modes[i].name+'</b><span>'+details[i]+'</span></div>'+(i===p.mode?icon(Check):''),p.mode===i?'chosen':'',i)).join('')}</div>`,'modePanel')
}
export function zoneBoard(p){
 const order=[4,8].includes(p.mode)?[4,5,3,2,1,0]:p.mode===7?[3,0,2,1,4,5]:[0,1,2,3,4,5];
 order.unshift(...[6,7].filter(i=>FIELD_LAYOUT[i]));
 return box('地图选择',`<div class="zoneBoard">${order.map(i=>{
  const f=FIELD_LAYOUT[i];
  return btn('map',regionArt(i)+'<div><small>'+f.subtitle+'</small><b>'+f.name+'</b><span>'+f.bound*2+' m　·　'+['矿区','港口','雪地','沙漠','竞技场','竞技场','热带溪谷','白昼城区'][i]+'</span></div>'+(p.map===i?icon(Check):''),p.map===i?'chosen':'',i)
 }).join('')}</div><p class="note">翡翠雨林有溪谷和木桥，日曜中环有屋顶和人行天桥。小队快战推荐零号船坞、熔铸工坊。</p>`,'zonePanel')
}
export function levelBoard(p){
 const info=['入门练习，敌人反应较慢。','标准巡逻队，听见枪声后会追击。','快速侦测，敌方射手会迅速压制。','高强度近战、侧移包抄、主动投弹。','最高反应速度、瞄准精度与小队火力。'];
 return box('AI 难度',levels.map((n,i)=>btn('difficulty',`<b>${n}</b><span>${info[i]}</span>${p.level===i?icon(Check):''}`,'aiLevel '+(p.level===i?'chosen':''),i)).join('')+'<p class="note">感染围城中，难度会影响敌人的生命、速度与数量。</p>','aiPanel')
}
export function matchOptions(p){
 const r=p.room,team=teamMode(p.mode),coop=p.mode===5;
 const kv=(key,label='')=>{
  const [name,values,labels]=ruleBook[key];
  return '<div class="ruleItem"><label>'+ (label||name) +'</label><div class="choices">'+values.map((value,i)=>btn('rule',labels[i],r[key]===value?'on':'',Object.keys(ruleBook).indexOf(key)*10+i)).join('')+'</div></div>';
 };
 const opt=(text,values,act,selected)=>'<div class="ruleItem"><label>'+text+'</label>'+group(act,values.map(String),values.indexOf(selected),'choices')+'</div>';
 const info=team?'你在蓝队，其余席位由 AI 填充。友伤不会计入个人击倒。':coop?'共八波感染者。波次决定人数，难度影响敌群与精英强度。':p.mode===6?'战役使用章节地图和时限。':'本地单人对战，其他角色由 AI 操作。';
 const duration=roundSeconds(p.mode,r,modes[p.mode].secs);
 return box('新建房间　 /　 单机对战',`
 <div class="roomLead">
 ${btn('roomMode','<small>模式选择</small><b>'+modes[p.mode].name+'</b>'+icon(ChevronRight))}
 ${btn('roomMap','<small>'+(p.mode===6?'章节选择':'地图选择')+'</small><b>'+FIELD_LAYOUT[p.map].name+'</b>'+icon(ChevronRight))}
 ${btn('roomLevel','<small>AI 难度</small><b>'+levels[p.level]+'</b>'+icon(ChevronRight))}
 </div>
 <div class="presets"><small>规则预设</small>${rulePresets.map(([name,values],i)=>btn('roomPreset',name,Object.entries({...defaultRoom,...values}).every(([k,v])=>r[k]===v)?'on':'',i)).join('')}</div>
 <div class="roomCols">
 <section><h3>01　交战规则</h3>
 ${team?opt('每队人数',[4,6,8],'teamSize',p.teamSize):supportsBots(p.mode)?kv('bots'):''}
 ${p.mode===4?opt('目标击倒数',[20,40,60],'teamGoal',p.teamGoal):p.mode===8?'<p>率先积满 120 分获胜，每 45 秒轮换。</p>':''}
 ${team?kv('friendly')+kv('respawn'):''}
 ${p.mode!==6?kv('time'):''}
 ${kv('health')+kv('armor')+kv('enemyHP')+kv('regen')}
 </section>
 <section><h3>02　环境与战术</h3>
 ${kv('destruction')+(r.destruction?kv('durability'):'')+kv('penetration')+kv('physics')+kv('supplies')+kv('bars')+kv('radar')}
 <p class="ruleHelp">${!r.destruction?'墙面保持完整。':r.durability>=1.75?'加固墙面抗爆更强。':'同一位置反复命中可扩大弹孔。'}${r.penetration?'部分材料可穿透，伤害逐层衰减。':'关闭穿透后，子弹只能穿过已有开口。'}</p>
 </section></div>
 <div class="roomBottom"><span><b>${duration?duration/60+' 分钟':'不限时'}　·　${team?p.teamSize+' v '+p.teamSize:p.mode===3?'训练场':'单人'}</b><small>${info}</small></span>
 ${btn('close','保存并返回','outline')}${btn('play','创建并进入'+icon(ChevronsRight),'primary')}</div>`,'roomPanel')
}
export function chapterBoard(p){
 return box('剧情战役　/　断线追踪',`<div class="chapterBoard">${chapters.map((ch,i)=>btn('chapter',regionArt(ch.map)+'<section><small>CH. 0'+(i+1)+'　/　'+FIELD_LAYOUT[ch.map].name+'</small><b>'+ch.title+'</b><span>'+(i>p.unlocked?'完成上一章后解锁':ch.intro)+'</span></section>'+(i>p.unlocked?icon(Lock):icon(ChevronRight)),i>p.unlocked?'locked':i===p.chapter?'chosen':'',i)).join('')}</div>`,'chaptersPanel')
}
const crewOrder=V4_LIST.slice().sort((a,b)=>Number(b.original)-Number(a.original)||a.id.localeCompare(b.id));
const crewCode=e=>e.original?e.base:e.id;
function crewRows(p,original){
 return crewOrder.filter(e=>e.original===original).map(e=>{
  const i=e.index,m=missionFor(i),done=bankedDuty(p,m)===m.goal;
  const title=actors[i]+'　/　'+operatorSkills[i].name+(done?'　·　任务已完成':'');
  return `<button data-act="dressActor" data-val="${i}" aria-pressed="${p.actor===i}" class="${p.actor===i?'chosen':''}" title="${title}">
    <small>${crewCode(e)}</small><b>${e.name}</b><span>${e.role}</span>${done?icon(Medal,'dutyMedal'):''}${p.actor===i?icon(Check):''}
  </button>`;
 }).join('');
}
// Re-rendering an outfit should not send the roster back to row one.
let focusSelection=false,styleScroll=null;
export function focusCrew(scroll){
 const list=document.getElementById('crewRows'),selected=list?.querySelector('.chosen');
 if(!selected)return;
 list.scrollTop=scroll||0;
 if(selected.offsetTop<list.scrollTop||selected.offsetTop+selected.offsetHeight>list.scrollTop+list.clientHeight)
  list.scrollTop=selected.offsetTop-list.clientHeight*.42;
 if(focusSelection){selected.focus({preventScroll:true});focusSelection=false}
 const studio=list.closest('.wardrobe'),details=studio.querySelector('.outfit');
 if(styleScroll){
  studio.scrollTop=styleScroll.studio;details.scrollTop=styleScroll.details;styleScroll=null;
 }
 studio.addEventListener('click',e=>{
  if(e.target.closest('[data-act=style],[data-act=dressTab]'))
   styleScroll={studio:studio.scrollTop,details:details.scrollTop};
 });
 list.onkeydown=e=>{
  const rows=Array.from(list.querySelectorAll('button')),n=rows.indexOf(e.target);
  if(n<0)return;
  const index={ArrowDown:Math.min(rows.length-1,n+1),ArrowUp:Math.max(0,n-1),Home:0,End:rows.length-1}[e.key];
  if(Number.isInteger(index)){
   e.preventDefault();
   rows[index].focus();
  }else if(e.key==='Enter'||e.key===' ')focusSelection=true;
 };
}
export function wardrobe(p,tab=1){
 const spec=operatorSkills[p.actor],entry=getV4(p.actor),order=missionFor(p.actor);
 const value=bankedDuty(p,order),done=value===order.goal;
 const options=[actors,suits,vests,heads][tab],field=['actor','suit','vest','head'][tab];
 return `<main class="stage studio fitting fitV4">${header(4,p)}
 <section class="wardrobe">
 <aside>${head('干员整备','任务 '+clearedDuties(p)+' / '+actors.length)}
  <div id="crewRows" class="crew" role="group" aria-label="选择出战干员">
   <div class="crewDivider">V4 原装</div>${crewRows(p,true)}
   <div class="crewDivider">任务装</div>${crewRows(p,false)}
  </div>
 </aside>
 <div class="modelArea"><div class="viewer" id="viewer"></div><div>${btn('spin',icon(RotateCcw)+' 360° 自动旋转','minor')}<small>拖动旋转 · 滚轮缩放</small></div></div>
 <section class="outfit">
  <div class="crewTitle"><small>${entry.original?'V4 原装':'任务装'}　/　${crewCode(entry)}　·　${spec.role}</small>
  <h1>${entry.name}<span>${entry.role}</span></h1></div>
  <section class="aptitude" style="--skill:${spec.color}"><div>${kbd(keyName(p,'KeyX'))} <b>${spec.name}</b> <small>冷却 ${spec.cooldown} 秒</small></div><p>${spec.desc}</p></section>
  <section class="dutyCard" aria-label="专属任务">
   <div>${icon(Medal)}<span>专属任务</span><b>${order.name}</b><small>${done?'奖励已领取':'首次完成 +'+order.reward+' 行动币'}</small></div>
   <p>${order.desc}</p>
   <div class="dutyTrack"><progress aria-label="专属任务进度" value="${value}" max="${order.goal}"></progress><strong>${done?'已完成':dutyText(order,value)}</strong></div>
   <small>单机对局结算时累计进度。训练或中途放弃不计。</small>
  </section>
  <section class="legacyStyles">
   <div class="legacyHeader"><b>旧版装扮存档</b><small>仅供旧版使用</small></div>
   ${group('dressTab',['作战服','防弹衣','头部'],tab-1)}
   <div class="wardItems">${options.map((name,i)=>btn('style',`<i style="background:${tab===1?'linear-gradient(114deg,'+suitSwatches[i].map(c=>'#'+c.toString(16).padStart(6,'0')).join(',')+')':'#ffffff0d'}">${tab===1?'':icon(tab===2?Shield:ScanLine)}</i>${name}${p[field]===i?icon(Check):''}`,p[field]===i?'chosen':'',i)).join('')}</div>
  </section>
  <small>V4 整套穿着，受击范围相同。护甲由装备和规则决定。</small>
  ${btn('home','完成整备'+icon(ChevronsRight),'primary wide')}
 </section>
 </section>${footer(p,true)}</main>`
}
export function inventory(p,tab){
 let body='';
 if(tab===0){
  body=`<div class="inventoryLoad"><section>
   ${cap('当前配装','ACTIVE LOADOUT')}
   <div class="lockerGuns">${[p.primary,p.secondary].map((i,j)=>btn('inspectWeapon','<img alt="" src="'+GUN_ICONS[i]+'"><div><small>'+(j?'副武器':'主武器')+'</small><b>'+weapons[i].name+'</b><span>'+kits[p.kits[i]].name+' / '+skins[p.skin[i]]+'</span></div>'+icon(ChevronRight),'',i)).join('')}</div>
    ${btn('blades',icon(Swords)+'近战武器　/　'+meleeWeapons[p.melee].name+icon(ChevronRight),'outline wide meleeShortcut')}
   ${btn('dress',icon(ShieldHalf)+actors[p.actor]+'　/　'+operatorSkills[p.actor].name+icon(ChevronRight),'outline wide')}
   </section><aside>${cap('预设方案','PRESETS')}
   ${[0,1,2].map(j=>{
   const a=p.savedKits[j];
   return `<div><small>方案 0${j+1}</small><b>${a?weapons[a.primary].name+'　/　'+weapons[a.secondary].name:'空闲栏位'}</b>
   <section>${btn('presetSave',a?'覆盖保存':'保存当前配装','outline',j)}${a?btn('presetApply','使用','primary',j):''}</section></div>`}).join('')}
   <small>方案保存主副武器、五类配件、近战与战术装备。</small></aside></div>`
 }else if(tab===1){
  body=`<section class="lockerGear">${gear.map((a,i)=>btn(p.gear.includes(i)?'lockerEquip':'shopItem',showGear(i)+`<b>${a.name}</b><small>${p.load.includes(i)?'已携带 · 卸下':p.gear.includes(i)?'已拥有 · 携带':'未拥有 · 直购'}</small>`,p.load.includes(i)?'chosen':'',i,a.desc)).join('')}</section>`
 }else{
  body=`<div class="skinShelf">${p.owned.length?p.owned.map(k=>{
   const id=Math.floor(k/10),s=k%10;return btn('openPaint',`<img src="${GUN_ICONS[id]}"/><b style="color:${paints[s]}">${skins[s]}</b><small>${weapons[id].name}　${p.skin[id]===s?'已应用':'预览'}</small>`,'',k)
  }).join(''):`<div class="newShelf">${icon(Box)}<b>暂未获得额外涂装</b>${btn('store','前往补给站','primary')}</div>`}</div>`
 }
 return `<main class="stage studio depot">${header(5,p)}<div class="shopNav">${['我的配装','战术装备  '+p.load.length+' / 3','永久涂装  '+p.owned.length].map((n,i)=>btn('lockerTab',n,i===tab?'picked':'',i)).join('')}${btn('exportSave','备份存档','topup')}</div>
 <section class="inventoryBody">${body}</section>${footer(p,true)}</main>`
}
function weaponDetails(p,i,s){
 const w=tunedGun(i,p.kits[i],p.parts[i]);
 const specs=[['伤害',w.damage+(w.pellets>1?' × '+w.pellets:''),Math.min(100,w.damage*(w.pellets?4:1))],['射速',w.rpm+' RPM',w.rpm/10],['弹匣',w.mag+' 发',w.mag*1.2],w.launcher?['爆炸半径',w.blastRadius+' m',w.blastRadius*15]:['有效射程',w.range+' m',w.range]];
 return `<div class="weaponDetails">${cap(w.type,String(i+1).padStart(2,'0')+' / '+weapons.length)}
 <h1>${w.name} <span>${w.nick}</span></h1>
 ${weaponNames[i]?'<small class="gunReferences">'+weaponNames[i]+'</small>':''}
 <p>${keyText(p,w.desc)}</p>
 <div class="specs">${specs.map(([k,v,n])=>`<div><label>${k}</label><div class="bar"><i style="width:${Math.min(100,n)}%"></i></div><b>${v}</b></div>`).join('')}</div>
 ${partsLink(w,p)}${group('kit',kits.map(k=>k.name),p.kits[i])}<p class="kitInfo">${kits[p.kits[i]].label}</p>
 <div class="skinName">枪械涂装　 <b style="color:${s?paints[s]:'#fff'}">${skins[s]}</b><span>${s?tiers[s]:''}</span></div>
 <div class="colors">${paints.map((col,j)=>{
 const locked=j&&!p.owned.includes(i*10+j);
 return btn('skin',`<div style="background:${col}">${locked?icon(Lock):p.skin[i]===j?icon(Check):''}</div>`,j===s?'selected':'',j,skins[j]+(locked?' · 预览':''))}).join('')}</div>
 ${s&&!p.owned.includes(i*10+s)?btn('store','前往补给站'+icon(ChevronRight),'outline wide'):btn('paint',s===p.skin[i]?'已应用涂装':'应用此涂装','outline wide')}
 </div>`
}
const partsLink=(w,p)=>btn('bench',icon(Settings)+'配件改装　'+p.parts[w.id].filter(Boolean).length+' / 5'+icon(ChevronRight),'partsLink');
export function modification(p,id,k){
 const gun=weapons[id],w=tunedGun(id,p.kits[id],p.parts[id]),values=w.attachments;
 const metrics=[['伤害',w.damage],['弹匣',w.mag],['弹速',w.velocity+' m/s'],['换弹',w.reload.toFixed(2)+' s'],['后坐力',Math.round(w.kick/gun.kick*100)+'%'],['开镜',Math.round(w.adsSpeed*100)+'%']];
 return `<div class="modBench">
 <div class="benchHead"><strong>${gun.name}</strong>${btn('closeBench','返回详情 '+icon(ChevronRight),'minor')}</div>
 <div class="modMetrics">${metrics.map(([s,v])=>'<div><small>'+s+'</small><b>'+v+'</b></div>').join('')}</div>
 ${group('partSlot',attachmentSlots.map(s=>s.name),k,'slotTabs')}
 <div class="modItems">${attachmentOptions(gun,k).map(o=>`<button data-act="part" data-val="${o.id}" class="${values[k]===o.id?'on':''}" ${o.disabled?'disabled':''}><strong>${o.name} ${o.disabled?icon(Lock):values[k]===o.id?icon(Check):''}</strong><small>${keyText(p,o.reason||o.desc)}</small></button>`).join('')}</div>
 <div class="benchBottom"><small>修改即时保存到该枪</small>${btn('resetParts','卸下全部','minor')}</div>
 </div>`
}
function categories(family){
 return '<div class="shopNav families">'+displayOrder.map(k=>btn('family',families[k]+'<small>'+weapons.filter(w=>familyOf(w)===k).length+'</small>',family===k?'picked':'',k)).join('')+btn('blades',icon(Swords)+'近战 / 徒手',family===-1?'picked':'')+'</div>';
}
export function blades(p,i){
 const w=meleeWeapons[i];
 return `<main class="stage studio">${header(1,p)}${categories(-1)}
 <section class="rack meleeRack"><aside>${head('近战','MELEE')}
 ${meleeWeapons.map(o=>btn('blade','<div><b>'+o.name+'</b><span>'+o.nick+'　/　'+o.type+'</span></div>'+(o.id===p.melee?'<em>已装备</em>':''),i===o.id?'selected':'',o.id)).join('')}</aside>
 <div class="showcase"><div class="viewer" id="viewer"></div><small>${icon(Mouse)}拖动旋转　·　滚轮缩放</small>
 <div class="equip">${i===0?'<small>3　随时可用</small>':btn('equipBlade',p.melee===i?icon(Check)+'当前近战':'设为近战武器','primary',i)}${btn('bladeTrial','进入训练','outline',i)}</div></div>
 <div class="weaponDetails"><small>MELEE　/　${w.nick}</small><h1>${w.name}</h1><p>${w.desc}</p>
 <div class="meleeStat"><div><small>操作</small><small>${keyName(p,'Mouse0')} 轻击</small><small>${keyName(p,'Mouse2')} 重击</small></div>${[['伤害',w.damage,w.heavyDamage],['距离',w.range+' m',w.heavyRange+' m'],['间隔',w.delay.toFixed(2)+' s',w.heavyDelay.toFixed(2)+' s']].map(row=>'<div>'+row.map(t=>'<b>'+t+'</b>').join('')+'</div>').join('')}</div>
 <p>${keyName(p,'KeyV')}　取出已装备近战<br>${keyName(p,'Digit3')}　空手格斗　　 ${keyName(p,'KeyH')}　检视<br>${keyList(p,['Digit1','Digit2'])}　切回主副武器</p></div></section>${footer(p,true)}</main>`;
}
const normalizedName=s=>s.toLowerCase().replace(/[\s\-_.·]/g,'');
function matchesGun(w,q){
 const alt=weaponNames[w.id]||'';
 return normalizedName(w.name+' '+w.nick+' '+w.type+' '+alt+' '+families[familyOf(w)]).includes(q)
}
export function gunRows(p,i,query=''){
 const q=normalizedName(query);
 const found=weapons.filter(w=>q?matchesGun(w,q):familyOf(w)===familyOf(weapons[i]));
 return found.map(w=>btn('weapon',`<div title="${weaponNames[w.id]||w.name}"><b>${w.name}</b><span>${w.nick}　·　${tunedGun(w.id,p.kits[w.id],p.parts[w.id]).mag} 发</span></div><img class="gunMini" alt="" src="${GUN_ICONS[w.id]}">${w.id===p.primary?'<em>主</em>':w.id===p.secondary?'<em>副</em>':''}`,i===w.id?'selected':'',w.id)).join('')||'<small>没有匹配的武器</small>'
}
export function arsenal(p,i,s,tab=-1){
 const family=familyOf(weapons[i]);
 return `<main class="stage studio">${header(1,p)}${categories(family)}
 <section class="rack"><aside><div class="searchWrap"><input id="searchWeapon" maxlength="32" placeholder="搜索 ${weapons.length} 把枪 · 型号或名称" aria-label="搜索全部枪械" autocomplete="off"></div>
 <div class="gunRows" id="gunRows">${gunRows(p,i)}</div></aside>
  <div class="showcase"><div class="viewer" id="viewer"></div><small>${icon(Mouse)}按住拖动旋转　·　滚轮缩放</small>
 <div class="equip">${btn('primary',p.primary===i?icon(Check)+'当前主武器':'设为主武器','primary')+btn('secondary',p.secondary===i?icon(Check)+'当前副武器':'设为副武器','outline')+btn('trial',icon(Crosshair)+'试射','outline trial','','进入自由训练试射')}</div></div>
 ${tab>=0?modification(p,i,tab):weaponDetails(p,i,s)}
 </section>
 ${footer(p,true)}</main>`;
}
export function rangeCards(g,category=-1,query=''){
 const q=normalizedName(query);
 const list=weapons.filter(w=>q?matchesGun(w,q):category<0||familyOf(w)===category);
 return list.map(w=>btn('trainGun','<img class="gunMini" alt="" src="'+GUN_ICONS[w.id]+'"><b>'+w.name+'</b><small>'+w.nick+' · '+g.tuned[w.id].mag+' 发</small>',g.index===w.id?'held':'',w.id)).join('')||'<p class="emptySearch">没有匹配的武器</p>'
}
export function rangeSelector(g){
 const labels=[-1,...displayOrder].map(k=>btn('rangeFamily',k<0?'全部':families[k],k<0?'on':'',k)).join('');
 const follow=btn('follow',icon(g.followMode?Crosshair:ScanLine)+(g.followMode?'切回第一人称':'跟拍干员'),'outline followToggle');
 const shortcut=followShortcut(g.profile)?'也可用 Esc 下方的反引号键切换跟拍视角。':'';
 return box('训练武器库　/　'+weapons.length+' 支','<div class="rangeFilters"><div class="seg">'+labels+'</div><input id="rangeSearch" maxlength="32" placeholder="搜索全部枪械" aria-label="搜索全部训练武器" autocomplete="off">'+follow+'</div><div class="rangeGrid" id="rangeCards">'+rangeCards(g)+'</div><p class="note">选枪后回到训练，不会覆盖主副武器。按 '+keyName(g.profile,'F2')+' 或 Esc 返回。'+shortcut+'</p>','rangePanel');
}
export function waveOptions(p){
 const choices=[['强化火力','武器伤害 +18%'],['加固防护','护甲上限 +28，立即补满'],['后勤支援','手榴弹上限和医疗包各 +1']];
 return box('波间强化　/　三选一','<div class="waveChoices">'+choices.map(([name,desc],i)=>btn('upgrade',kbd(keyName(p,'Digit'+(i+1)))+'<b>'+name+'</b><small>'+desc+'</small>','outline',i)).join('')+'</div><p class="note">按 '+keyList(p,['Digit1','Digit2','Digit3'],'、')+' 选择。按 '+keyName(p,'F2')+' 或 Esc 返回，补给时间结束后默认强化火力。</p>','upgradePanel')
}
export const shopState={tab:0,crate:0,focus:0,passPage:0};
function merchandise(i,p){
 const a=gear[i],owned=p.gear.includes(i),worn=p.load.includes(i);
 const name=worn?'卸下装备':owned?'装备到战备栏':'购买　'+money(a.price);
 return btn(owned?'equip':'buygear',name,(worn?'outline':'primary')+' wide',i);
}
function showGear(i){
 return `<div class="product"><div style="background-position:${(i%3)*50}% ${Math.floor(i/3)*50}%"></div></div>`
}
function gearShelf(p){
 const i=shopState.focus,o=gear[i],owned=p.gear.includes(i),inUse=p.load.includes(i);
 return `<section class="merchant gearMarket">
 <div class="geargrid">${gear.map((g,n)=>btn('focus',`${showGear(n)}<small>0${n+1} / ${g.category}</small><div class="gearLabel"><strong>${g.name}</strong><span>${p.load.includes(n)?icon(Check)+'已装备':p.gear.includes(n)?'已拥有':money(g.price)}</span></div>`,n===i?'picked':'',n)).join('')}</div>
 <div class="gearInfo">${cap('战备栏',p.load.length+' / 3')}
 <div class="worn">${[0,1,2].map(n=>p.load[n]!==undefined?btn('focus',showGear(p.load[n]),'',p.load[n],gear[p.load[n]].name):`<span>${icon(Plus)}</span>`).join('')}</div>
 <small>最多同时装备三件，可随时卸下或替换。</small>
 <div class="division"></div>
 <small class="orange">${o.code}　/　永久</small>
 <h2>${o.name}</h2><p>${o.desc}</p>
 ${merchandise(i,p)}
 </div></section>`
}
function crateStore(p,reward){
 const id=shopState.crate,boxType=crates[id],ticket=p.tickets[id],left=pool(p,id).length;
 const gift=reward?.gear;
 const pickName=reward?gift?gear[reward.i].name:weapons[reward.i].name:boxType.name;
 const list=id===1?`<p>每件未拥有的装备中选概率相同。前三件获得的装备将自动加入战备栏。</p>`:`<p>每款涂装按权重抽取。${id===2?'星云 12，鎏金和赤蚀各 5。':'沙丘和冰川各 22，炽焰和潮汐各 17，星云 12，鎏金和赤蚀各 5。'}</p>`;
 return `<section class="shop">
 <aside>${head(reward?'永久解锁':'补给箱',reward?'UNLOCKED':'SUPPLY DROP')}
 <h1>${pickName}</h1>
 ${reward?`<h2 style="color:${gift?'#ffab58':paints[reward.s]}">${gift?gear[reward.i].code:tiers[reward.s]+'　/　'+skins[reward.s]}</h2><p>${gift?gear[reward.i].desc:'已加入军械库，可无限次装备。'}</p>
 ${btn('useReward',gift?'查看战备栏':'立即装备'+icon(Check),'primary wide')+btn('store','返回补给站','outline wide')}`:`<p>${boxType.desc}<br>抽到后移出奖池，永久拥有，无使用次数限制。</p>
 <div class="progresslabel"><span>剩余奖品</span><b>${left} / ${[weapons.length*7,9,weapons.length*3][id]}</b></div><div class="bar"><i style="width:${100-left/[weapons.length*7,9,weapons.length*3][id]*100}%"></i></div>
 ${btn('openCase',left===0?'奖品已集齐':ticket?'使用箱券开启　× 1':'购买并开启　'+money(boxType.price),'primary wide')}
 ${btn('wallet','模拟充值'+icon(Plus),'outline wide')}
 <small>可用箱券 ${ticket} 张，开启时优先使用箱券。模拟充值仅供本机试玩，不会产生真实交易。</small>`}
 </aside>
 <div class="showcase">${gift?showGear(reward.i):`<div class="viewer" id="viewer"></div><small>${icon(Mouse)}拖动旋转</small>`}</div>
 <div class="crateList">${cap('选择补给箱','SUPPLY')}
 ${crates.map((a,i)=>btn('crate',`${icon(i===0?Box:i===1?Shield:Hexagon)}<div><strong>${a.name}</strong><small>${p.tickets[i]} 张券</small></div><span>${money(a.price)}</span>`,id===i?'picked':'',i)).join('')}
 ${list}</div>
 </section>`
}
function membership(p){
 const now=today();
 return `<section class="merchant cardsArea">${cards.map((card,i)=>{
 const live=isActive(p,i),collected=p.claims[i]>=now;
 const expiry=live?card.days?'剩余 '+(p.cards[i]-now)+' 天':'永久有效':card.days?card.days+' 天':'永久';
 return `<section class="member">
 <div class="plastic pass${i}">${slash}<small>RIFTLINE　/　${card.code}</small><b>${card.name}</b><span>${expiry}</span></div>
 <div class="dailyReward"><small>每日可领</small>${money(card.daily)}</div>
 <p>开卡即赠 ${card.bonus} 张${crates[i===2?1:0].name}券。${i===2?'永久有效。':'到期不自动续费。'}</p>
 ${live?btn('daily',collected?icon(Check)+'今日已领取':'领取今日补给',collected?'outline wide':'primary wide',i):btn('buycards','开通　'+money(card.price),'primary wide',i)}
 </section>`}).join('')}
 <small>各类卡可同时生效，按本机自然日重置领取状态。开出的装备和涂装在到期后依然可用。</small>
 </section>`;
}
function pass(p){
 const current=seasonLevel(p),start=1+shopState.passPage*5,end=start+4;
 let ready=0;
 for(let i=1;i<=current;i++)for(let track=0;track<=(p.premium?1:0);track++)if(!p.redeemed.includes(i*2+track))ready++;
 const prize=(l,paid)=>{
  const r=passItem(l,paid),claimed=p.redeemed.includes(l*2+paid);
  const locked=l>current||paid&&!p.premium;
  return btn(!locked&&!claimed?'claimPass':paid&&!p.premium?'buypasses':'prize',`<small>${claimed?'已领取':locked?'未解锁':'可领取'}</small>${r.type==='coin'?coin:icon(r.id===1?Shield:r.id===2?Hexagon:Box)}<b>${prizeName(r)}</b>`,(paid?'paid ':'')+(claimed?'claimed':locked?'locked':'ready'),paid&&!p.premium?0:l)
 };
 return `<section class="merchant passArea">
 <div class="passHead"><div>${cap('行动通行证','S01　/　裂谷危机')}<h2>等级 ${String(current).padStart(2,'0')} <small> / 20</small></h2></div>
 <div class="xp"><small>${current===20?'已达到最高等级':'本级进度　'+p.passXP%300+' / 300 XP'}</small><div class="bar"><i style="width:${current===20?100:p.passXP%300/3}%"></i></div></div>
 ${btn('buypasses','提升等级'+icon(Plus),'outline',2)+btn('claimPass','一键领取　'+ready,'primary')}
 </div>
 <div class="passGrid">
 <div class="track"><small>等级</small><b>免费路线</b><b>高级路线</b></div>
 ${Array.from({length:5},(_,i)=>`<div class="track ${start+i===current?'cur':''}"><small>LV. ${String(start+i).padStart(2,'0')}</small>${prize(start+i,0)}${prize(start+i,1)}</div>`).join('')}
 </div>
 <div class="pagination">${btn('passPage',icon(ChevronLeft),'outline',-1,'上一页')}<span>${start} – ${end}　/　20</span>${btn('passPage',icon(ChevronRight),'outline',1,'下一页')}</div>
 <div class="passFoot"><p>每 300 对局经验提升一级。<br>本期不设截止日期，解锁高级路线后可以补领。</p>
 ${p.premium?`<strong>${icon(ShieldCheck)}${passes[p.premium-1].name}已开通</strong>`:passes.slice(0,2).map((a,i)=>btn('buypasses',(i===0?'精英版':'豪华版 +5 级')+money(a.price),i?'primary':'outline',i)).join('')}
 </div>
 </section>`;
}
function historyPanel(p){
 return `<section class="merchant history"><div class="historyHead">${cap('行动币明细','最近 50 笔')}${btn('exportSave','导出存档','outline')}${btn('importSave','导入存档','outline')}</div>
 <div class="table"><div><b>本机时间</b><b>项目</b><b>收支</b><b>余额</b></div>
 ${p.ledger.length?p.ledger.map(a=>`<div><small>${a.time}</small><span>${a.title}</span><b class="${a.delta>0?'earn':''}">${a.delta>0?'+':''}${a.delta}</b><span>${a.balance}</span></div>`).join(''):'<p>暂无交易。这里会记录对局奖励、模拟充值、开箱和购买装备的行动币变化。</p>'}</div></section>`
}
export function store(p,reward){
 const panels=[crateStore,gearShelf,membership,pass,historyPanel],tab=shopState.tab;
 return `<main class="stage studio depot">${header(2,p)}
 <div class="shopNav">${['补给箱','装备直购','会员卡','通行证','交易记录'].map((n,i)=>btn('category',n,i===tab?'picked':'',i)).join('')}${btn('wallet','模拟充值 '+icon(Plus),'topup')}</div>
 ${panels[tab](p,reward)}
 ${footer(p,true)}</main>`
}
export function offer(p,type,i){
 const o={gear,cards,passes}[type][i];
 const extra=type==='cards'?'每日手动领取 '+o.daily+' 行动币，开通即赠 '+o.bonus+' 张'+crates[i===2?1:0].name+'券。':o.desc;
 return box('确认兑换',`<h2>${o.name}</h2><p>${extra}</p><h2>${money(o.price)}<span>余额 ${p.coins}</span></h2>
 <p>仅使用本地行动币，无真实扣款。</p><div class="actions">${btn('close','取消','outline')+btn('checkout'+type,'确认兑换','primary',i)}</div>`,'pay')
}
export function confirmLoad(profile){
 return box('确认恢复本地存档',`<p>存档有 ${profile.coins} 行动币、${profile.gear.length} 件装备和 ${profile.owned.length} 款涂装，已完成 ${clearedDuties(profile)} 项干员任务。恢复将覆盖当前本地账户的进度、奖励和设置，并清除未结束的对局。</p><div class="actions">${btn('close','取消','outline')+btn('restore','确认恢复','primary')}</div>`,'pay')
}
export function box(name,content,cls=''){
 return `<div class="modal ${cls}"><div class="modalhead">${cap(name)}${btn('close',icon(X),'sys','','关闭')}</div>${content}</div>`
}
export function wallet(p){
 return box('模拟充值',`<h2>${money(p.coins)}<span>可用行动币</span></h2><p>本地演示账户，仅增加游戏内余额。无真实扣款，余额与物品均保存在当前浏览器。</p>
 <div class="bundles">${bundles.map(n=>btn('topup',money(n*100)+'<span>模拟 ¥'+n+'</span>','outline',n)).join('')}</div>`,'pay')
}
export function topup(n){
 return box('确认模拟充值',`<h2>${money(n*100)}</h2><p>按 ¥${n} 档位模拟充值，仅向本地账户增加 ${n*100} 行动币。本次不会扣款。</p>
 <div class="actions">${btn('wallet','取消','outline')+btn('confirm','确认模拟','primary',n)}</div>`,'pay');
}
export function settings(p){
 const range=(name,key,min,max,step,unit='')=>`<label class="setting"><span>${name}</span><input type="range" data-pref="${key}" min="${min}" max="${max}" step="${step}" value="${p[key]}"><output>${p[key]}${unit}</output></label>`;
 const choice=(name,k,arr)=>`<div class="setting"><span>${name}</span>${group(k,arr,p[k])}</div>`;
 const preset=grades[p.quality];
 return box('系统设置',`<div class="gradeTitle">${cap('画质预设','GRAPHICS')} <small>在此选择画质　·　${kbd(keyName(p,'F3'))}　隐藏界面</small></div>
 <div class="presets">${grades.map((gr,i)=>btn('quality',`<span class="meter">${grades.map((_,j)=>'<i class="'+(j<=i?'lit':'')+'"></i>').join('')}</span><strong>${gr.name}</strong><small>${gr.short} 上限</small>${p.quality===i?icon(Check):''}`,p.quality===i?'picked':'',i)).join('')}</div>
 <div class="gradeNote"><b>${preset.name}</b><p>${preset.note}</p><small>${p.quality>=4?'高显卡负载':p.quality<=1?'低显卡负载':'中等显卡负载'}</small></div>
 <div class="settings">
 <div>${choice('动态分辨率','autoScale',['关闭','开启'])}
 ${range('渲染比例','resolution',50,100,5,'%')}
 ${choice('帧率上限','limit',['30','60','90','120','不限'])}
 ${choice('显示帧率','showFps',['关闭','开启'])}
 ${choice('新手提示','hints',['关闭','开启'])}
 ${choice('驾驶响应','driveMode',['慢速','标准','运动'])}</div>
 <div>${range('垂直视野','fov',55,90,1,'°')}
 ${range('鼠标灵敏度','sensitivity',.2,2.6,.05)}
 ${range('镜头震动','shake',0,100,5,'%')}
 ${range('战场音效','sound',0,100,1,'%')}
 ${range('大厅音乐','music',0,100,1,'%')}
 ${choice('鼠标防跳','pointerGuard',['弱','标准','强'])}</div>
 </div><p class="note">动态分辨率会在交火时按帧率降低渲染比例。想看原生 4K 细节，请全屏选择超级写实，将比例调至 100% 并关闭动态分辨率。</p>
 <div class="actions">${btn('keys',icon(Keyboard)+'按键设置','outline keyEntry')+btn('feedback',icon(Volume2)+'命中音效与特效','outline feedbackEntry')+btn('defaults',icon(RotateCcw)+'恢复默认','outline')+btn('close','完成','primary')}</div>`,'prefs')
}
export function backpack(g){
 const p=g.profile;
 const slots=[0,1,...(g.slot>1?[g.slot]:[])];
 const guns=slots.map(i=>{
  const id=g.loadout[i],w=g.tuned[id],a=g.inventory[id];
  return btn('packGun',`<img src="${GUN_ICONS[id]}" alt=""><section><small>${i===0?keyName(p,'Digit1')+'　主武器':i===1?keyName(p,'Digit2')+'　副武器':'训练武器'}${i===g.slot&&!g.melee.active?'　·　使用中':''}</small><b>${w.name}　${w.nick}</b><small>${kits[p.kits[id]].name}　/　${skins[p.skin[id]]}</small></section><strong>${a.ammo} / ${a.stock}</strong>`,i===g.slot&&!g.melee.active?'chosen':'',i)
 }).join('');
 const items=[['Digit4','手榴弹',g.grenades],['Digit5','遥控炸药',g.mine?'已部署':g.charges],['Digit6','烟雾弹',g.smokes],['KeyT','无人机',g.drone?'飞行中':g.droneCD?Math.ceil(g.droneCD)+' s':'就绪'],['KeyG','医疗包',g.meds],['KeyN','断层回声',Math.floor(g.echo.charge*100)+'%']];
 return box('战术背包　/　已暂停',`<div class="packLayout"><section><div class="packVitals">${actors[p.actor]}　/　${operatorSkills[p.actor].name}</div><p>生命　${Math.ceil(g.hp)} / ${g.maxHp}　　 护甲　${Math.ceil(g.armor)} / ${g.maxArmor}</p><div class="packGuns">${guns}</div><div class="quickBlade">${btn('packMelee',keyName(p,'KeyV')+'　'+meleeWeapons[p.melee].name,'outline',p.melee)}${btn('packMelee',keyName(p,'Digit3')+'　徒手','outline',0)}</div></section>
 <section>${cap('随身物资','SUPPLIES')}<div class="packItems">${items.map(([k,n,v])=>`<div>${kbd(keyName(p,k,true))} ${n}<b>${v}</b></div>`).join('')}</div>
 ${cap('战术装备',p.load.length+' / 3')}<div class="packGear">${p.load.length?p.load.map(id=>`<div title="${gear[id].desc}">${showGear(id)}<small>${gear[id].name}</small></div>`).join(''):'<p>未携带装备，可在大厅仓库中配置。</p>'}</div></section></div>
 <div class="actions"><small>${g.car||g.drone?'返回步战后可以切枪':'点击武器或按 '+keyList(p,['Digit1','Digit2'])+' 切换'}　·　${keyName(p,'F4')} / Esc 返回</small>${btn('resume','继续行动','primary')}</div>`,'packPanel')
}
const controls=[
 ['移动与战斗',['move','移动'],['ShiftLeft','冲刺 / 开镜屏息'],['Space','跳跃 / 翻越 / 攀爬'],['KeyZ','趴下 / 起身'],['KeyC','蹲下 / 冲刺滑铲'],['KeyQ KeyE','左探身 / 右探身'],['Mouse0 Mouse2','射击 / 瞄准'],['KeyR KeyB','换弹 / 射击模式'],['KeyY KeyH','变倍 / 检视']],
 ['武器与物资',['Digit1 Digit2','主武器 / 副武器'],['Digit3','徒手格斗'],['Digit4','投掷手榴弹'],['Digit5','投放炸药 / 引爆'],['Digit6','投掷烟雾弹'],['KeyV','取出近战武器'],['KeyG','使用医疗包'],['WheelUp WheelDown','上把 / 下把武器'],['KeyF','交互 / 上下载具']],
 ['战术与驾驶',['KeyX','干员专属技能'],['KeyN','断层回声'],['KeyT','放飞 / 收回无人机'],['KeyM','战术地图'],['KeyW KeyS','前进 / 后退'],['KeyA KeyD','转向 / 横移'],['ShiftLeft','地面载具刹车'],['KeyB','切换驾驶响应'],['Space KeyC','飞行器升降'],['Mouse0','载具射击 / 侦察投弹']],
 ['对局与菜单',['Tab','按住看战绩 · 不暂停'],['F1','按键指南'],['F2','训练选枪 / 波间强化'],['F3','隐藏 / 显示界面'],['F4','战术背包 · 暂停'],['Escape','暂停 / 设置 / 返回']]
];
export function help(paused,g,p=g?.profile){
 const title=paused?'行动暂停':'操作指南';
 const label=code=>code==='move'?moveKeys(p):keyList(p,code.split(' '));
 return box(title,`<div class="manual">${controls.map(([heading,...arr])=>`<section><h3>${heading}</h3>${arr.map(([k,n])=>`<div>${kbd(label(k))}<span>${n}</span></div>`).join('')}</section>`).join('')}</div>
 <p class="note">按住 ${label('KeyC')} 蹲下，冲刺时按下可滑铲。面向墙沿按住 ${label('KeyW')} 再按 ${label('Space')} 翻越或攀爬。近战用 ${label('Mouse0')} 轻击、${label('Mouse2')} 重击。<br>${g?keyText(p,modes[g.mode].desc):'画质、帧率和音量均在系统设置里调整。战斗中按 Esc 即可进入设置。'}${!g||g.mode===3?' 自由训练可用'+(followShortcut(p)?'反引号键或 ':' ')+label('F2')+' 面板切换跟拍。':''}</p>
 <div class="actions">${paused?btn('abort',g.mode===3?'结束训练':'放弃行动','outline')+btn('saveLeave','保存并回大厅','outline')+btn('quit',icon(Power)+'退出游戏','outline')+btn('settings',icon(Settings)+'系统设置','outline')+btn('resume','继续行动'+icon(ChevronsRight),'primary'):btn('keys',icon(Keyboard)+'按键设置','outline')+btn('close','了解','primary')}</div>`,'guide')
}
export function quit(active,native){
 return box('退出游戏',`<p>${active?'退出前会保留当前战局，重新打开后可从大厅继续。':'确认退出断层行动？'}${native?'':' 部分浏览器需要手动关闭标签页。'}</p><div class="actions">${btn('close','取消','outline')+btn('exitNow',active?'保存并退出':'退出游戏','primary')}</div>`)
}
export function abort(){return box('结束本次行动',`<p>返回作战大厅将放弃本局进度，不发放本局奖励。</p><div class="actions">${btn('home','返回大厅','outline')+btn('resume','继续行动','primary')}</div>`)}
export function summary(g){
 const {win,reason,coins,xp,training,duty}=g.end,s=g.stats;
 const rows=[['击倒',s.kills],['爆头',s.heads],['命中率',Math.round(100*s.hits/Math.max(1,s.shots))+'%'],['用时',clock(g.time)]];
 const status=!duty?'':duty.reward?'首次完成，本局奖励含 '+duty.reward+' 行动币':
   duty.value===duty.goal?'已完成，奖励已领取':dutyText(duty,duty.value);
 return `<div class="modal result"><small>${g.field.name}　 /　${modes[g.mode].name}</small>
 <h1>${training?'训练结束':win?'行动成功':'行动失败'}</h1>
 <p>${reason}</p>
 <div class="rows">${rows.map(([k,v])=>`<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>
 ${duty?`<p class="dutyResult">专属任务　${duty.name}　·　${status}</p>`:''}
 ${training?'':`<p class="gain">${money(coins)}　 + ${xp} XP</p>`}
 <div class="actions">${btn('home','返回大厅','outline')+(win&&g.mode===6&&g.op.ch<3?btn('nextChapter','下一章','primary'):'')+(training?btn('backToGun','返回军械库','outline'):'')+btn('play','再来一局'+icon(ChevronsRight),'primary')}</div></div>`
}
export function loading(p){
 return `<div class="loading"><div class="loadingMap zoneArt zone${p.map}"></div><section>${cap('正在部署','DEPLOYING')}<h1>${FIELD_LAYOUT[p.map].name}</h1><p>${keyText(p,modes[p.mode].desc)}</p><div class="bar"><i></i></div><small id="loadLabel">正在准备装备</small></section></div>`
}
export function problem(){return box('无法启动 3D 画面',`<p>请用启用硬件加速的 Microsoft Edge 或 Chrome 打开游戏。</p><div class="actions">${btn('home','返回大厅','primary')}</div>`)}

