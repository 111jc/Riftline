import {feedbackSettings} from './feedback-settings.js';
import {defaultBindings,normalizeBindings} from './keybindings.js';
import {normalizeAttachments} from './attachments.js';
import {defaultRoom,roomRules} from './room.js';
import {actors,heads,suits,vests} from './op-actors.js';
import {normalizeDuties} from './v4/missions.js';
import {FIELD_LAYOUT} from './field-layout.js';
import {weapons,kits,tunedGun} from './gun-data.js';
export {weapons,kits,tunedGun};
export const modes=[
  {name:'数据撤离',en:'EXTRACTION',desc:'前往任意两处终端，按 F 取得数据，抵达绿色信标撤离。',secs:720},
  {name:'区域清剿',en:'ELIMINATION',desc:'清除区域内的全部守军。按 T 部署侦察机，标记敌人。',secs:600},
  {name:'据点守卫',en:'LAST STAND',desc:'前往 A 点按 F 启动中继，保护终端并击退三波敌军。',secs:720},
 {name:'自由训练',en:'TRAINING',desc:`按 F2 任选 ${weapons.length} 支武器，自动补给，生命不会耗尽。`,secs:0},
 {name:'团队竞技',en:'TEAM DEATHMATCH',desc:'蓝队对阵红队。阵亡后快速复活，率先达到击倒目标的一方获胜。',secs:600},
 {name:'感染围城',en:'OUTBREAK',desc:'抵御八波感染者。每波后补给，按 F2 选择强化。',secs:0},
 {name:'断线追踪',en:'CAMPAIGN',desc:'进入剧情战役，按无线电指引完成任务，解锁下一章。',secs:900},
 {name:'双点爆破',en:'SABOTAGE',desc:'抵达 A 或 B，按 F 安装爆破装置，阻止守军拆除。',secs:360},
 {name:'热点争夺',en:'HARDPOINT',desc:'控制轮换的热点为蓝队计分。双方同时在圈内时暂停计分。',secs:480}
];
export const skins=['原厂石墨','沙丘','冰川','炽焰','潮汐','星云','鎏金','赤蚀'];
export const paints=['#545e61','#c19c76','#accddb','#ff7043','#46ac96','#a77cda','#ffc755','#b23136'];
export const levels=['轻松','标准','精英','大师','极限'];
export const vehicles=['獾式装甲车','巡猎四轮车','岚隼直升机'];
export const tiers=['','战术','战术','精良','精良','史诗','传说','传说'];
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
export const ease=(x,y,s,dt)=>x+(y-x)*(1-Math.exp(-s*dt));
export const rand=(a,b)=>a+Math.random()*(b-a);
export const choose=a=>a[Math.floor(Math.random()*a.length)];
export const labels=['A','B','C'];
export const clock=t=>String(Math.floor(t/60)).padStart(2,0)+':'+String(Math.floor(t)%60).padStart(2,0);
export const storeKey='riftline.local.v1';
export const defaults={
 map:0,mode:0,level:1,primary:0,secondary:5,melee:1,actor:0,suit:0,vest:1,head:0,
 coins:600,xp:0,kills:0,wins:0,runs:0,boxes:0,chapter:0,unlocked:0,duties:normalizeDuties(),
 quality:3,limit:1,resolution:100,fov:72,sensitivity:1,sound:70,music:35,
 showFps:1,autoScale:1,shake:65,hints:1,driveMode:1,pointerGuard:1,bindings:{...defaultBindings},
 teamSize:6,teamGoal:40,feedback:feedbackSettings(),room:{...defaultRoom},
 parts:weapons.map(()=>[0,0,0,0,0]),savedKits:[null,null,null],kits:weapons.map(()=>0),skin:weapons.map(()=>0),
 owned:[],gear:[],load:[],cards:[0,0,0],claims:[0,0,0],tickets:[0,0,0],passXP:0,premium:0,redeemed:[],ledger:[]
};
export function normalize(data){
 const p=structuredClone(defaults);
 if(!data||typeof data!=='object')return p;
 const int=(n,m)=>Number.isInteger(n)&&n>=0&&n<=m;
 const ranges={melee:9,map:FIELD_LAYOUT.length-1,level:levels.length-1,mode:modes.length-1,actor:actors.length-1,suit:suits.length-1,vest:vests.length-1,head:heads.length-1,driveMode:2,pointerGuard:2,teamSize:8,teamGoal:80,chapter:3,unlocked:3,primary:weapons.length-1,secondary:weapons.length-1,quality:5,limit:4,autoScale:1,showFps:1,hints:1,premium:2,sound:100,music:100,shake:100};
 for(const k of Object.keys(p))if(typeof p[k]==='number'&&int(data[k],ranges[k]??9999999999))p[k]=data[k];
 p.sensitivity=Number.isFinite(data.sensitivity)?clamp(data.sensitivity,.2,2.6):1;
 p.fov=clamp(p.fov,55,90);p.resolution=clamp(p.resolution,50,100);
 if(p.primary===p.secondary)p.secondary=p.primary===5?0:5;
 // Fists have a dedicated slot on 3. Keep the V slot available for a blade.
 if(p.melee===0)p.melee=defaults.melee;
 const list=k=>Array.isArray(data[k])?data[k]:[];
 p.teamSize=[4,6,8].includes(p.teamSize)?p.teamSize:6;
 p.teamGoal=[20,40,60].includes(p.teamGoal)?p.teamGoal:40;
 p.chapter=Math.min(p.unlocked,p.chapter);
 p.duties=normalizeDuties(data.duties);
 const ids=(name,filter)=>[...new Set(list(name).filter(n=>int(n,weapons.length*10-1)&&filter(n)))];
 p.gear=ids('gear',i=>i<9);p.load=ids('load',i=>p.gear.includes(i)).slice(0,3);
 p.owned=ids('owned',i=>i<weapons.length*10&&i%10>0&&i%10<=7);
 p.redeemed=ids('redeemed',i=>i>=2&&i<=41);
 p.skin=p.skin.map((_,i)=>int(data.skin?.[i],7)&&p.owned.includes(i*10+data.skin[i])?data.skin[i]:0);
 p.kits=p.kits.map((_,i)=>int(data.kits?.[i],2)?data.kits[i]:0);
 for(const k of ['cards','claims','tickets'])p[k]=p[k].map((_,i)=>{
  const n=data[k]?.[i];return int(n,10000000)||k==='cards'&&n===-1?n:0;
 });
 p.room=roomRules(data.room);p.feedback=feedbackSettings(data.feedback);
 p.bindings=normalizeBindings(data.bindings);
 p.parts=weapons.map((w,i)=>normalizeAttachments(w,data.parts?.[i]));
 p.savedKits=Array.from({length:3},(_,i)=>{
  const a=data.savedKits?.[i];if(!a||!int(a.primary,weapons.length-1)||!int(a.secondary,weapons.length-1)||a.primary===a.secondary)return null;
  return {primary:a.primary,secondary:a.secondary,melee:int(a.melee,9)&&a.melee>0?a.melee:1,parts:[a.primary,a.secondary].map((id,k)=>normalizeAttachments(weapons[id],a.parts?.[k])),load:(Array.isArray(a.load)?[...new Set(a.load)].filter(n=>p.gear.includes(n)):[]).slice(0,3),mods:[0,1].map(k=>int(a.mods?.[k],2)?a.mods[k]:0)};
 });
 p.ledger=list('ledger').filter(a=>a&&Number.isInteger(a.delta)&&int(a.balance,9999999999)).slice(0,50).map(a=>({
  title:String(a.title??'').replace(/[<>&]/g,'').slice(0,100),
  time:String(a.time??'').replace(/[<>&]/g,'').slice(0,40),
  delta:a.delta||0,balance:a.balance
 }));
 p.passXP=Math.min(5700,Number.isFinite(data.passXP)?p.passXP:p.xp);
 return p;
}
export function profile(){
 try{return normalize(JSON.parse(localStorage.getItem(storeKey)))}catch{return normalize(null)}
}
export function save(p){try{localStorage.setItem(storeKey,JSON.stringify(p));return true}catch{return false}}

