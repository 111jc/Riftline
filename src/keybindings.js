// Logical codes are part of the simulation and network protocol. Only
// the local client translates physical keys, before a frame is sampled.
const sections=[
 ['移动与姿态',[
  ['KeyW','前进'],['KeyS','后退'],['KeyA','向左移动'],['KeyD','向右移动'],
  ['ShiftLeft','冲刺 / 屏息 / 刹车'],['Space','跳跃 / 攀爬 / 上升'],
  ['KeyC','蹲下 / 滑铲 / 下降','ControlLeft'],['KeyZ','趴下 / 起身'],
  ['KeyQ','左探身'],['KeyE','右探身']
 ]],
 ['武器与战斗',[
  ['Mouse0','射击 / 轻击 / 投弹'],['Mouse2','瞄准 / 重击'],['KeyR','换弹'],
  ['KeyB','射击模式 / 驾驶响应'],['KeyY','瞄具变倍'],['KeyH','检视武器'],
  ['Digit1','主武器'],['Digit2','副武器'],['Digit3','徒手格斗'],['KeyV','近战武器'],
  ['WheelUp','上一把武器'],['WheelDown','下一把武器']
 ]],
 ['装备与交互',[
  ['KeyF','交互 / 上下载具'],['KeyG','使用医疗包'],['Digit4','手榴弹'],
  ['Digit5','放置炸药 / 引爆'],['Digit6','烟雾弹'],['KeyT','部署 / 收回无人机'],
  ['KeyX','干员技能'],['KeyN','断层回声']
 ]],
 ['战术与界面',[
  ['KeyM','战术地图'],['Tab','按住查看战绩'],['F1','操作指南'],['F2','训练选枪 / 波间强化'],
  ['F3','隐藏 / 显示界面'],['F4','战术背包']
 ]]
];
const hold=new Set(['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','ShiftLeft','Space','KeyC','Mouse0','Mouse2','Tab']);
const local=new Set(['Digit3','Digit4','Digit5','Digit6','KeyF','KeyG','KeyT','KeyH','KeyV','KeyX','KeyN','F2','F4']);
const arenaTitles={ShiftLeft:'冲刺 / 屏息',Space:'跳跃 / 攀爬',KeyC:'蹲下 / 滑铲',
 Mouse0:'射击',Mouse2:'瞄准',KeyB:'射击模式'};
export const bindingGroups=Object.freeze(sections.map(([title])=>title));
export const bindingActions=Object.freeze(sections.flatMap(([,items],group)=>
 items.map(([code,title,initial=code])=>Object.freeze({code,title,group,initial,arena:!local.has(code),hold:hold.has(code)}))));
const actions=new Map(bindingActions.map(v=>[v.code,v]));
export const defaultBindings=Object.freeze(Object.fromEntries(bindingActions.map(a=>[a.code,a.initial])));
export const pointerChoices=Object.freeze(['Mouse0','Mouse2','Mouse1','Mouse3','Mouse4','WheelUp','WheelDown']);
const keyNames={
 Space:'空格',Tab:'Tab',Enter:'回车',Backspace:'退格',CapsLock:'Caps',
 ShiftLeft:'左 Shift',ShiftRight:'右 Shift',ControlLeft:'左 Ctrl',ControlRight:'右 Ctrl',
 ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',
 Backquote:'反引号',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',Backslash:'反斜杠',
 Semicolon:'分号',Quote:'单引号',Comma:'逗号',Period:'句点',Slash:'/',
 Insert:'Ins',Delete:'Del',Home:'Home',End:'End',PageUp:'PgUp',PageDown:'PgDn',
 NumpadAdd:'小键盘 +',NumpadSubtract:'小键盘 -',NumpadMultiply:'小键盘 ×',NumpadDivide:'小键盘 ÷',
 NumpadDecimal:'小键盘 .',NumpadEnter:'小键盘回车',
 Mouse0:'左键',Mouse2:'右键',Mouse1:'鼠标中键',Mouse3:'鼠标侧键 1',Mouse4:'鼠标侧键 2',
 WheelUp:'滚轮上',WheelDown:'滚轮下'
};
for(const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')keyNames['Key'+letter]=letter;
for(let i=0;i<=9;i++){keyNames['Digit'+i]=String(i);keyNames['Numpad'+i]='小键盘 '+i;}
for(const i of [1,2,3,4,6,7,8,9,10])keyNames['F'+i]='F'+i;
const compact={ShiftLeft:'Shift',ShiftRight:'右⇧',ControlLeft:'Ctrl',ControlRight:'右Ctrl',Mouse1:'中键',
 Mouse3:'侧键1',Mouse4:'侧键2',WheelUp:'滚↑',WheelDown:'滚↓',NumpadEnter:'N↵',Backslash:'＼',Backquote:'`'};
for(const code of Object.keys(keyNames))if(code.startsWith('Numpad')&&!compact[code])compact[code]='N'+keyNames[code].at(-1);
const valid=physical=>typeof physical==='string'&&Object.hasOwn(keyNames,physical);
export const isWheel=code=>code==='WheelUp'||code==='WheelDown';
export const canBind=(code,physical)=>actions.has(code)&&valid(physical)&&(!isWheel(physical)||!hold.has(code));
export function physicalName(physical,short=false){
 if(physical==='Escape')return 'Esc';
 if(!valid(physical))return '未设置';
 return short&&compact[physical]||keyNames[physical];
}
export function keyName(profile,code,short=false){
 return physicalName(profile?.bindings?.[code]??defaultBindings[code]??code,short);
}
export function keyList(profile,codes,separator=' / ',short=false){
 return codes.map(code=>keyName(profile,code,short)).join(separator);
}
export const moveKeys=p=>keyList(p,['KeyW','KeyA','KeyS','KeyD'],' ',true);
// Only rewrite key references in descriptive prose. Objective letters (A/B/C),
// compass directions, firearm names and serial numbers are never remapped.
export function keyText(profile,text){
 if(typeof text!=='string'||!profile?.bindings)return text;
 return text.replace(/(按住?\s+)(Shift|F[1-4]|[A-Z])(?=\s)|\b(B)(?=\s+键)|\b(F)(?=\s+离开载具)|\b(5)(?=\s+引爆)/g,
  (_,prefix,name,mode,leave,detonate)=>{
   const t=name||mode||leave||detonate;
   const code=t==='Shift'?'ShiftLeft':t==='5'?'Digit5':t.length===1?'Key'+t:t;
   return (prefix||'')+keyName(profile,code);
  });
}

function swap(target,code,physical){
 if(!canBind(code,physical))return {error:isWheel(physical)?'持续操作需要能按住的键，不能使用滚轮。':'该键由系统保留或暂不支持，请选择其他键。'};
 const from=target[code];
 if(from===physical)return {changed:false};
 const conflict=bindingActions.find(a=>target[a.code]===physical);
 if(conflict){
  if(!canBind(conflict.code,from))return {error:'「'+conflict.title+'」需要能按住的键，请先为它选择新按键。'};
  target[conflict.code]=from;
 }
 target[code]=physical;
 return {changed:true,other:conflict?.code};
}
// A partial old save may contain only one side of a swap. Applying changes
// relative to defaults preserves every action without creating two owners.
export function normalizeBindings(input){
 const target={...defaultBindings};
 if(!input||typeof input!=='object'||Array.isArray(input))return target;
 const entries=bindingActions.map(a=>[a.code,input[a.code]]);
 if(entries.every(([code,v])=>Object.hasOwn(input,code)&&canBind(code,v))&&
   new Set(entries.map(([,physical])=>physical)).size===entries.length)return Object.fromEntries(entries);
 const claimed=new Set();
 for(const {code,initial} of bindingActions){
  if(!Object.hasOwn(input,code))continue;
  const physical=input[code];
  if(physical===initial||claimed.has(physical)||!canBind(code,physical))continue;
  if(!swap(target,code,physical).error)claimed.add(physical);
 }
 return target;
}
export function changeBinding(map,code,physical){
 const bindings={...map};
 const result=swap(bindings,code,physical);
 return {...result,bindings:result.error?map:bindings};
}
export function actionTitle(code,arena=false){return arena&&arenaTitles[code]||actions.get(code)?.title||'';}
export function arenaAction(code){return actions.get(code)?.arena===true;}
export function bindingIndex(code){return bindingActions.findIndex(a=>a.code===code);}
export function wheelCode(delta){return delta<0?'WheelUp':delta>0?'WheelDown':'';}
export function buttonCode(button){return Number.isInteger(button)&&button>=0&&button<=4?'Mouse'+button:'';}

// Do not infer a crouch from a lone browser shortcut (for example when
// Ctrl was already down when the game became active). A genuine Ctrl
// binding must have reached this exact input session first.
export function shortcutGuard(e,controls,active){
 if(e.altKey||e.metaKey){if(active)e.preventDefault();return true;}
 if(!e.ctrlKey)return false;
 if(active)e.preventDefault();
 const control=e.code==='ControlLeft'||e.code==='ControlRight';
 return !active||!(control||controls.controlHeld);
}
export const arenaBindingKey='riftline.arena.bindings.v1';
// Keep text-editing combinations intact. These shortcuts can replace the
// active page even while a search field or pause menu has keyboard focus.
export function pageShortcut(e){
 return (e.altKey&&['F4','ArrowLeft','ArrowRight'].includes(e.code))||
  ((e.metaKey||e.ctrlKey)&&/^(?:Key[WRTNLSO]|Tab|Digit[0-9]|F4)$/.test(e.code));
}
export function readArenaBindings(fallback){
 try{return normalizeBindings(JSON.parse(localStorage.getItem(arenaBindingKey))||fallback);}
 catch{return normalizeBindings(fallback);}
}
export function saveArenaBindings(bindings){
 try{localStorage.setItem(arenaBindingKey,JSON.stringify(bindings));return true;}
 catch{return false;}
}
