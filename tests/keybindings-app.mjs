// Node-only integration. Bundle the real UI and the real client event routers
// in memory. Renderers, sound, timers, browser APIs and sockets are absent.
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {weapons} from '../src/data.js';
import {bindingIndex,defaultBindings} from '../src/keybindings.js';

const dir=fileURLToPath(new URL('../src/',import.meta.url));
const noop=()=>{};
const substitutes={
 'v4/embedded':'','v4/client':'',
 'no-capture':'export const simulation=true,canCapture=()=>false',
 'feedback-panel':'export class FeedbackPanel{close(){}}',
 'audio':'export class Sound{play(){}menuMode(){}motor(){}start(){}set(){}}',
 'renderer':'export class Screen{}','viewer':'export class Viewer{}','game':'export class Mission{}',
 'hud':'export class HUD{constructor(canvas){this.canvas=canvas}clear(){}}',
 'field':'export const prepareFieldTextures=()=>Promise.resolve()',
 'operators':'export const setOperatorQuality=()=>{}',
 'fleet':'export const setFleetQuality=()=>{}',
 'checkpoint':'export const readCheckpoint=()=>null,saveCheckpoint=g=>{g.saved=true},dropCheckpoint=()=>{},recoverCheckpoint=()=>{}',
 'net/replica':'export class ReplicaRoster{};export class ArenaView{}'
};
const controlled={name:'node-client-fixture',setup(api){
 api.onResolve({filter:/^\.\//},args=>{
  const key=args.path.slice(2,-3);
  if(Object.hasOwn(substitutes,key))return {path:key,namespace:'fixture'};
 });
 api.onLoad({filter:/.*/,namespace:'fixture'},args=>({contents:substitutes[args.path]}));
}};
const compile=async arena=>{
 const src=readFileSync(dir+(arena?'arena-app.js':'main.js'),'utf8');
 const hook='\nglobalThis.testHarness={p,inp,dialog,editor,world,hud,get paused(){return paused},'+
  (arena?'instruction,':'UI,handle,get overlay(){return overlay},')+
  'enter(g){game=g;game.profile=p;'+(arena?'view={};busy=true':'')+'}}';
 return (await build({stdin:{contents:src+hook,resolveDir:dir},plugins:[controlled],
  bundle:true,format:'iife',write:false,loader:{'.webp':'empty'},define:{TEST:'true'}})).outputFiles[0].text;
};
const storage=new Map();
function fixture(js){
 const nodes=new Map(),listeners=new Map();
 const context2D=new Proxy({},{get:()=>noop});
 const node=id=>{if(!nodes.has(id))nodes.set(id,{id,hidden:true,style:{setProperty:noop},
  innerHTML:'',value:'',scrollTop:0,addEventListener(){},querySelector:selector=>node(selector),
  getContext:()=>context2D,toDataURL:()=>'',closest:()=>null,matches:()=>false});
  return nodes.get(id)};
 const listen=(type,fn)=>{const list=listeners.get(type)||[];list.push(fn);listeners.set(type,list)};
 const ctx={console,performance,structuredClone,URLSearchParams,location:{hash:'',pathname:'/'},history:{replaceState:noop},
  GUN_ICONS:weapons.map(()=> 'icon'),requestAnimationFrame:()=>0,setTimeout:noop,clearTimeout:noop,
  localStorage:{getItem:key=>storage.get(key)??null,setItem:(key,v)=>storage.set(key,v)},
  document:{getElementById:id=>id==='viewer'?null:node(id),addEventListener:listen,createElement:node,querySelector:()=>({content:'test'})},
  window:{addEventListener:listen}};
 runInNewContext(js,ctx);
 const app=ctx.testHarness;
 function send(type,args={}){
  const e={type,target:node('doc'),preventDefault(){this.blocked=true},...args};
  for(const handler of listeners.get(type)||[])handler(e);
  return e;
 }
 const down=(code,opts={})=>send('keydown',{code,...opts}),up=code=>send('keyup',{code});
 const tap=(code,opts={})=>{const e=down(code,opts);up(code);return e};
 const click=(act,val=0)=>send('click',{target:{closest:()=>({dataset:{act,val},blur:noop})}});
 const bind=(code,key)=>{click('bind',bindingIndex(code));tap(key)};
 const game={mode:3,melee:{active:false},echo:{charge:1},slot:0,loadout:[0,1],
  tuned:weapons,inventory:[{ammo:1,stock:2},{ammo:2,stock:4}],
  profile:app.p,select(slot){this.slot=slot},equipMelee(id){this.meleeId=id},msg:noop};
 return {...app,app,node,send,click,bind,down,up,tap,game};
}
const main=await compile(false);
const arena=await compile(true);
{
 const {p,app,dialog,click,inp,tap,bind,node,send,game,down,up,world,UI}=fixture(main);
 assert(!send('beforeunload').blocked);
 assert(node('screen').innerHTML.includes('操作指南　F1'));
 click('settings');assert(dialog.innerHTML.includes('data-act="keys"'));click('keys');
 assert.equal(app.overlay,'keys');assert.equal(dialog.innerHTML.match(/data-code=/g).length,36);
 bind('KeyC','KeyK');bind('Space','KeyI');bind('KeyF','KeyU');bind('F1','F7');bind('F2','F8');
 bind('F3','F9');bind('F4','F10');bind('Tab','KeyJ');bind('KeyV','KeyP');bind('Digit2','Digit8');
 bind('Digit4','Digit9');bind('KeyB','KeyL');bind('KeyY','KeyO');
 click('keysDone');assert.equal(app.overlay,'settings');assert(dialog.innerHTML.includes('F9'));
 click('close');assert(node('screen').innerHTML.includes('操作指南　F7'));
 assert(UI.home({...p,mode:0}).includes('按 U 取得数据'));
 assert(UI.loading({...p,mode:3}).includes('按 F8 任选'));
 assert(UI.arsenal(p,18,0).includes('L 键切换单发'));
 assert(UI.modification(p,0,4).includes('按 O 变倍'));
 assert(UI.help(false,null,p).includes('按住 K 蹲下'));
 assert(UI.waveOptions(p).includes('按 1、8、3 选择'));
 tap('F7');assert.equal(app.overlay,'help');tap('F7');assert.equal(app.overlay,'');
 app.enter(game);
 tap('F7');assert.equal(app.overlay,'quickHelp');assert(app.paused);
 tap('F7');assert(!app.paused);
 tap('F8');assert.equal(app.overlay,'training');assert(dialog.innerHTML.includes('按 F8 或 Esc 返回'));
 const text={id:'rangeSearch',matches:()=>true};
 for(const code of ['KeyW','KeyK','KeyI','Space','F10'])assert(!tap(code,{target:text}).blocked);
 assert(!tap('KeyV',{target:text,ctrlKey:true}).blocked);
 assert(tap('KeyW',{target:text,ctrlKey:true}).blocked);
 tap('Enter',{target:text,isComposing:true});
 assert(!inp.down.size&&!inp.once.size);tap('F8',{target:text});assert(!app.paused);
 tap('F10');assert(app.paused&&app.overlay==='pack');
 for(const label of ['F10 / Esc','<kbd>9</kbd> 手榴弹','P　','8　副武器'])assert(dialog.innerHTML.includes(label),label);
 tap('Digit8');assert.strictEqual(game.slot,1);assert(!app.paused);
 tap('F10');tap('KeyP');assert.equal(game.meleeId,p.melee);assert(!app.paused);
 tap('F9');assert(app.hud.canvas.hidden);
 down('KeyJ');assert(game.scoreboard&&!app.hud.canvas.hidden&&!app.paused);up('KeyJ');
 assert(!game.scoreboard&&app.hud.canvas.hidden);
 down('KeyK');assert(inp.key('KeyC'));up('KeyK');
 down('KeyI');assert(inp.tap('Space'));up('KeyI');
 tap('Escape');click('settings');click('keys');click('resetKeys');click('keysDone');click('close');
 assert(app.paused&&app.overlay==='pause');assert(dialog.innerHTML.includes('按住 左 Ctrl 蹲下'));
 tap('Escape');assert(!app.paused);assert.equal(inp.resolve('ControlLeft'),'KeyC');
 assert(!tap('KeyC').blocked&&!inp.down.has('KeyC')&&!inp.tap('KeyC'));
 for(const code of ['KeyW','KeyT','KeyR','Digit1','Digit2','Digit3','Tab','F4']){
  assert(tap(code,{ctrlKey:true}).blocked);assert(!app.paused&&!inp.once.size&&!game.scoreboard);
 }
 assert(tap('F4',{altKey:true}).blocked&&!app.paused);
 assert(down('ControlLeft',{ctrlKey:true}).blocked);
 for(const code of ['KeyW','KeyT','KeyR','Digit1','Digit2','Digit3','Digit4','Digit5','Digit6']){
  assert(down(code,{ctrlKey:true}).blocked&&inp.key(code)&&inp.tap(code));up(code);
 }
 assert(down('Tab',{ctrlKey:true}).blocked&&game.scoreboard);up('Tab');assert(!game.scoreboard);
 assert(send('mousedown',{target:world,button:0,ctrlKey:true}).blocked);assert(inp.fire&&inp.trigger);
 send('mouseup',{button:0});assert(!inp.fire);
 assert(send('mousedown',{target:world,button:2,ctrlKey:true}).blocked);assert(inp.aim);
 send('mouseup',{button:2});assert(!inp.aim);
 assert(send('wheel',{target:world,deltaY:90,ctrlKey:true}).blocked&&inp.wheel===1);
 assert(send('beforeunload').blocked&&game.saved);up('ControlLeft');
 down('KeyW');send('blur');assert(!inp.down.size&&!inp.once.size&&!inp.controlHeld);
 tap('Escape');click('settings');click('keys');

 click('bind',bindingIndex('KeyC'));click('bindPointer',3);
 click('bind',bindingIndex('KeyX'));send('wheel',{deltaY:-80,target:node('dialog')});
 click('keysDone');click('close');tap('Escape');
 send('mousedown',{target:world,button:3});assert(inp.key('KeyC'));send('mouseup',{button:3});assert(!inp.key('KeyC'));
 send('wheel',{deltaY:-80,target:world});assert(inp.tap('KeyX'));inp.next();
 const again=fixture(main);assert.equal(again.inp.resolve('Mouse3'),'KeyC');
 assert.equal(again.inp.resolve('WheelUp'),'KeyX');
 click('settings');click('defaults');assert.equal(inp.resolve('ControlLeft'),'KeyC');
 assert.equal(JSON.stringify(p.bindings),JSON.stringify(defaultBindings));
}
{
 const {app,dialog,click,bind,tap,world,game,inp,send,down,up}=fixture(arena);
 click('keys');assert.equal(dialog.innerHTML.match(/data-code=/g).length,23);
 bind('Space','KeyJ');bind('KeyC','KeyK');bind('F1','F7');
 click('keysDone');assert(dialog.hidden);
 app.enter(game);tap('F7');assert(app.paused);
 assert(dialog.innerHTML.includes('K 蹲下')&&dialog.innerHTML.includes('J 跳跃'));
 click('keys');click('bind',bindingIndex('KeyC'));tap('Escape');assert(app.editor.visible);
 tap('Escape');assert(app.paused&&!app.editor.visible);tap('Escape');assert(!app.paused);
 down('KeyJ');assert(inp.tap('Space'));up('KeyJ');down('KeyK');assert(inp.key('KeyC'));up('KeyK');inp.next();
 for(const code of ['KeyF','KeyX','KeyT','Digit3','Digit4','F2','F4'])assert(!tap(code).blocked&&!inp.once.size);
 assert(tap('F4',{altKey:true}).blocked);assert(tap('KeyW',{ctrlKey:true}).blocked&&!inp.tap('KeyW'));
 assert(send('beforeunload').blocked);assert(!app.paused);
 send('mousedown',{target:world,button:0});assert(inp.fire&&inp.trigger);send('mouseup',{button:0});assert(!inp.fire);
 assert.equal(fixture(arena).p.bindings.KeyC,'KeyK');assert.equal(fixture(main).p.bindings.KeyC,'ControlLeft');
}
console.log('Both clients passed menu, help, focused search, pack, key capture, shortcut, pause, reset and persistence checks in Node.');

