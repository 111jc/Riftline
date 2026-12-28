// Pure Node checks. No browser, native input, display, network or OS events.
import assert from 'node:assert/strict';
import {Controls} from '../src/input.js';
import {bindingActions,bindingIndex,canBind,normalizeBindings,changeBinding,defaultBindings,
 keyName,keyText,arenaAction,arenaBindingKey,readArenaBindings,saveArenaBindings,buttonCode,
 wheelCode,shortcutGuard,pageShortcut} from '../src/keybindings.js';
import {KeyEditor,keySettings} from '../src/key-settings.js';
import {profile,normalize,save} from '../src/data.js';
import {intent} from '../src/session.js';
import {ArenaPlayer} from '../src/net/player.js';
import {Mission} from '../src/game.js';

const store=new Map();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
 getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value)
}});
const assertValid=map=>{
 assert.equal(Object.keys(map).length,bindingActions.length);
 assert.equal(new Set(Object.values(map)).size,bindingActions.length);
 for(const {code} of bindingActions)assert(canBind(code,map[code]),code);
};
assert.equal(bindingActions.length,36);
const old=normalize({primary:5,secondary:43,coins:153});
assert.equal(old.primary,5);assert.equal(old.coins,153);
assert.deepEqual(old.bindings,defaultBindings);
assert.equal(defaultBindings.KeyC,'ControlLeft');
assert.equal(Object.values(defaultBindings).includes('KeyC'),false);
assert.equal(normalizeBindings({KeyC:'Space'}).Space,'ControlLeft');
assert.equal(normalizeBindings({KeyC:'Space',ShiftLeft:'Space'}).ShiftLeft,'Space');
assert.equal(normalizeBindings(Object.create({KeyC:'KeyC'})).KeyC,'ControlLeft');
for(const type of [null,3,{},[],{KeyC:'__proto__'},{KeyC:'Escape'},{KeyW:'WheelUp'},{KeyF:'<script>'},
 {KeyR:'KeyC',KeyC:'KeyC',Mouse0:'WheelDown',Mouse2:'Mouse2',Tab:[]},Object.create(null)])assertValid(normalizeBindings(type));
for(const bad of ['Escape','MetaLeft','AltRight','F5','F11','F12','Unidentified','mouse0','constructor',null,'']){
 assert(changeBinding(defaultBindings,'KeyC',bad).error,String(bad));
}
assert(changeBinding(defaultBindings,'Mouse0','WheelUp').error);
assert(changeBinding(defaultBindings,'WheelUp','Mouse0').error);
assert(changeBinding(defaultBindings,'KeyC','WheelDown').error);
assert(changeBinding(defaultBindings,'KeyT','WheelDown').changed);
assert.equal(buttonCode(0),'Mouse0');assert.equal(buttonCode(4),'Mouse4');assert.equal(buttonCode(5),'');
assert.equal(wheelCode(-120),'WheelUp');assert.equal(wheelCode(0),'');assert.equal(wheelCode(5),'WheelDown');

let iteration=0;
for(const a of bindingActions){
 for(const b of bindingActions){
  const s=changeBinding(defaultBindings,a.code,b.initial);iteration++;
  if(s.error){
   assert(!canBind(a.code,b.initial)||!canBind(b.code,a.initial));
   assert.deepEqual(s.bindings,defaultBindings);continue;
  }
  assertValid(s.bindings);
  assert.equal(s.bindings[a.code],b.initial);assert.equal(s.bindings[b.code],a.initial);
  const after=normalizeBindings(JSON.parse(JSON.stringify(s.bindings)));
  assert.deepEqual(after,s.bindings);
  const inp=new Controls(s.bindings);
  assert.equal(inp.resolve(b.initial),a.code);
  inp.press(b.initial);
  if(a.code==='Mouse0')assert(inp.fire&&inp.trigger);
  else if(a.code==='Mouse2')assert(inp.aim);
  else if(a.code==='WheelUp'||a.code==='WheelDown')assert.equal(inp.wheel,a.code==='WheelUp'?-1:1);
  else assert(inp.tap(a.code));
  inp.release(b.initial);assert(!inp.key(a.code));assert(!inp.fire&&!inp.aim);
  inp.next();assert(!inp.tap(a.code)&&!inp.trigger&&!inp.wheel);
  assert.deepEqual(changeBinding(s.bindings,a.code,a.initial).bindings,defaultBindings);
 }
}

const event=(code,opts={})=>({code,preventDefault(){this.blocked=true},target:{},...opts});
const p=profile(),inp=new Controls(p.bindings);
assert.equal(inp.resolve('KeyC'),undefined);assert.equal(inp.press('KeyC'),false);
assert.equal(inp.press('ControlRight'),false);
for(const code of ['KeyW','KeyR','KeyT','Digit1','Digit6','Tab','F4']){
 const e=event(code,{ctrlKey:true});
 assert(pageShortcut(e));assert(shortcutGuard(e,inp,true));assert(e.blocked);assert(!inp.key(code));
}
for(const opts of [{altKey:true},{metaKey:true}]){
 const e=event('F4',opts);assert(shortcutGuard(e,inp,true));assert(e.blocked);
}
for(const code of ['KeyC','KeyV','KeyA','KeyX','KeyZ'])assert(!pageShortcut(event(code,{ctrlKey:true})));
for(const code of ['ControlLeft','KeyW','KeyR','KeyT','Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Mouse0','Mouse2']){
 const e=event(code,{ctrlKey:true});
 assert(!shortcutGuard(e,inp,true));assert(e.blocked);assert(inp.press(code));
}
assert(inp.key('KeyC')&&inp.tap('KeyC')&&inp.controlHeld);
assert(inp.key('KeyW')&&inp.tap('KeyR')&&inp.key('Digit3')&&inp.key('KeyT')&&inp.fire&&inp.aim&&inp.trigger);
const msg=intent(inp,0,0);
assert(msg.keys&(1<<6));assert(msg.tap&(1<<6));assert(msg.fire&&msg.ads&&msg.trigger);
assert(!JSON.stringify(msg).includes('ControlLeft'));
inp.next();assert(!inp.tap('KeyC')&&inp.key('KeyC'));
assert.equal(inp.press('ControlLeft',true),false);assert(!inp.tap('KeyC'));
inp.release('ControlLeft');assert(!inp.controlHeld&&!inp.key('KeyC'));assert(inp.key('KeyW'));
inp.reset();assert(!inp.fire&&!inp.aim&&!inp.down.size&&!inp.pressed.size);
assert.equal(inp.axis('Space','KeyC'),0);
inp.press('ControlLeft');assert.equal(inp.axis('Space','KeyC'),-1);
inp.press('Space');assert.equal(inp.axis('Space','KeyC'),0);
inp.release('ControlLeft');assert.equal(inp.axis('Space','KeyC'),1);

let html='',closed=0,saves=0;
const editor=new KeyEditor(p,inp,{paint:t=>html=t,save:()=>{saves++;return save(p)},close:()=>closed++});
const bind=code=>editor.handle('bind',bindingIndex(code));
editor.open();assert(!inp.down.size);assert.equal(html.match(/data-act="bind"/g).length,bindingActions.length);
bind('KeyC');assert(html.includes('请按键'));editor.keydown(event('Escape'));assert(editor.visible);assert(!saves);
bind('KeyC');editor.keydown(event('KeyR'));
assert.equal(inp.resolve('KeyR'),'KeyC');assert.equal(inp.resolve('ControlLeft'),'KeyR');
assert.equal(profile().bindings.KeyC,'KeyR');assert.equal(profile().bindings.KeyR,'ControlLeft');
assert(html.includes('已自定义 2 项'));assert(html.includes('换弹 改为 左 Ctrl'));
editor.handle('resetKey',bindingIndex('KeyC'));assert.deepEqual(profile().bindings,defaultBindings);
bind('Space');editor.keydown(event('F4',{altKey:true}));assert(html.includes('组合键'));assert(editor.selected>=0);
editor.keydown(event('KeyM',{isComposing:true}));assert(editor.selected>=0);
editor.keydown(event('KeyK'));assert.equal(profile().bindings.Space,'KeyK');
bind('KeyC');editor.pointer(event('',{type:'wheel',deltaY:42}));assert(html.includes('不能使用滚轮'));
editor.pointer(event('',{type:'mousedown',button:3}));assert.equal(inp.resolve('Mouse3'),'KeyC');
bind('Mouse0');editor.handle('bindPointer',1);assert.equal(inp.resolve('Mouse2'),'Mouse0');assert.equal(inp.resolve('Mouse0'),'Mouse2');
bind('KeyV');editor.pointer(event('',{type:'wheel',deltaY:-1}));assert.equal(inp.resolve('WheelUp'),'KeyV');
editor.handle('resetKeys');assert.deepEqual(profile().bindings,defaultBindings);
editor.handle('safeCrouch');assert.equal(inp.resolve('ControlLeft'),undefined);assert.equal(inp.resolve('KeyC'),'KeyC');
editor.handle('keysDone');assert.equal(closed,1);assert(!editor.visible);
const remap=normalize({bindings:{KeyC:'KeyJ',KeyF:'KeyK',Digit5:'Digit9',KeyB:'KeyU',KeyY:'KeyP',F2:'F8',ShiftLeft:'ShiftRight'}});
assert.equal(keyName(remap,'KeyC'),'J');
assert.equal(keyText(remap,'抵达 A 或 B，按 F 拾取数据，按 F2 选枪。'),'抵达 A 或 B，按 K 拾取数据，按 F8 选枪。');
assert.equal(keyText(remap,'按住 Shift 屏息，按 Y 变倍，B 键切换。'),'按住 右 Shift 屏息，按 P 变倍，U 键切换。');
assert.equal(keyText(remap,'驾驶模式 · F 离开载具，5 引爆。'),'驾驶模式 · K 离开载具，9 引爆。');
assert.equal(keyText(remap,'C 点、M4-R、B 区、1 / 2 波、AS-VAL'),'C 点、M4-R、B 区、1 / 2 波、AS-VAL');
assert.deepEqual(readArenaBindings(remap.bindings),remap.bindings);assert(saveArenaBindings(defaultBindings));
assert.deepEqual(readArenaBindings(remap.bindings),defaultBindings);assert.equal(profile().bindings.KeyC,'KeyC');
store.set(arenaBindingKey,'{broken');assert.deepEqual(readArenaBindings(remap.bindings),remap.bindings);
const aa=keySettings(remap,-1,'',true);
for(const a of bindingActions)assert.equal(aa.includes('data-code="'+a.code+'"'),arenaAction(a.code));
assert(!aa.includes('data-code="KeyV"'));assert(aa.includes('data-code="KeyC"'));
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{setItem(){throw Error('test')},getItem(){throw Error('test')}}});
assert.equal(saveArenaBindings(remap.bindings),false);assert.equal(save(p),false);
editor.open();editor.handle('resetKeys');assert(html.includes('仅在本次运行有效'));

// Exercise the real movement functions on an empty floor for both modes.
const flat={boxes:[],bound:90,ceiling:()=>Infinity,floor:()=>0,ray:()=>null,
 move(pos,x,z){pos.x+=x;pos.z+=z}};
const arena={field:flat,tick:0,time:0,hz:60,rules:{health:100,armor:100,supplies:1}};
for(const solo of [true,false]){
 for(const [logical,physical] of [['KeyC','ControlLeft'],['KeyC','KeyJ'],['KeyC','Mouse3'],['Space','Space'],['Space','KeyI']]){
  for(const run of [false,true]){
   const al=new ArenaPlayer(arena,'p0',1,{primary:0,secondary:5});al.spawn(0,0);
   Object.assign(al,{audio:{play(){}},melee:{active:false},fleet:{cars:[]},props:[],has:()=>false,heal:0});
   const controls=new Controls(changeBinding(defaultBindings,logical,physical).bindings);
   if(run){controls.press('KeyW');controls.press('ShiftLeft')}
   controls.press(physical);
   if(solo)Mission.prototype.move.call(al,controls,1/60);
   else{assert(al.input(intent(controls,0,0)));al.move(al.controls,1/60)}
   if(logical==='Space')assert(!al.grounded&&al.velocity.y>5&&al.pos.y>0);
   else if(run)assert(al.slide>0&&al.velocity.z< -10);
   else assert(al.slide===0&&al.crouch>0&&al.grounded);
  }
 }
}
// HUD labels must read the live profile, including when an overlay changed
// bindings during this exact round. The simulation keeps its original labels.
globalThis.Path2D=class{};
const {HUD}=await import('../src/hud.js');
const labels=[];
const hud=Object.assign(Object.create(HUD.prototype),{
 w:1280,h:720,modeUntil:8,zoomUntil:8,c:{save(){},restore(){},measureText(){return {width:110}}},
 label:v=>labels.push(String(v)),number(){},rect(){},line(){},dot(){},ribbon(){},ring(){},glyph(){},
 key:k=>{labels.push(k);return 24},prompt:(_,title,key)=>labels.push(key+' '+title)
});
const scene={profile:remap,mode:3,time:1,impacts:{comboTime:0},intro:5,state:{speed:0},mobility:{},
 ammo:{ammo:30},gun:{magnified:true},echo:{ttl:0,charge:1},melee:{active:false}};
hud.hints(scene,0);
assert(labels.some(v=>v.includes('J 蹲下')&&v.includes('K 交互')));
scene.action={text:'离开载具'};hud.hints(scene,0);assert(labels.includes('K 离开载具'));
scene.action=null;scene.drone={bomb:1};hud.hints(scene,0);assert(labels.some(v=>v.includes('J 下降')));
scene.drone=null;scene.car={kind:0};hud.hints(scene,0);
assert(labels.some(v=>v.includes('U 驾驶模式')));
scene.car=null;scene.ads=1;scene.scopeFov=24;scene.breath=1;
hud.optic(scene);assert(labels.includes('P'));
scene.msgTime=1;scene.message='遥控炸药已投放  ·  5 引爆';
hud.announcements(scene,0);assert(labels.some(v=>v.includes('9 引爆')));
assert.equal(scene.message,'遥控炸药已投放  ·  5 引爆');
scene.profile.bindings=changeBinding(scene.profile.bindings,'Digit5','Mouse4').bindings;
hud.gadgets(scene,0);assert(labels.includes('侧键2'));
console.log('Verified '+iteration+' key pairings, 36 actions, legacy and malformed saves, editor capture, modifier guards, live HUD, single-player and network movement.');

