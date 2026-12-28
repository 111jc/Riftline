import {actionTitle,arenaAction,bindingActions,bindingGroups,bindingIndex,buttonCode,changeBinding,defaultBindings,
 keyName,physicalName,pointerChoices,wheelCode} from './keybindings.js';

// Only known physical codes reach UI strings. Escape stays outside the
// remappable set so it always dismisses capture or returns to the menu.
export function keySettings(p,selected=-1,note='',arena=false,native=false){
 const current=bindingActions[selected];
 const changed=bindingActions.filter(a=>(!arena||a.arena)&&p.bindings[a.code]!==a.initial);
 const row=(a,i)=>{
  const next=p.bindings[a.code],custom=next!==a.initial;
  const title=actionTitle(a.code,arena);
  return `<div class="keyRow${custom?' changed':''}${selected===i?' assigning':''}">
    <button type="button" data-act="bind" data-code="${a.code}" data-val="${i}" aria-pressed="${selected===i}" title="${title}　默认 ${physicalName(a.initial)}">
     <span>${title}</span><kbd>${selected===i?'请按键…':physicalName(next)}</kbd>
    </button>
    <button type="button" class="keyUndo" data-act="resetKey" data-val="${i}" aria-label="恢复${title}的默认按键" title="恢复为 ${physicalName(a.initial)}" ${custom?'':'disabled'}>↺</button>
  </div>`;
 };
 const groups=bindingGroups.map((title,j)=>{
  const content=bindingActions.map((a,i)=>a.group===j&&(!arena||a.arena)?row(a,i):'').join('');
  return content?'<section><h3>'+title+'</h3>'+content+'</section>':'';
 }).join('');
 const ctrl=p.bindings.KeyC.startsWith('Control');
 const notice=note||(current?'按下一个键，或选择下方鼠标按键。按 Esc 取消。':'点击某项后按新键。若该键已占用，两项将自动交换。');
 return `<section class="modal keyPanel${arena?' arenaKeys':''}" role="dialog" aria-label="按键设置">
  <div class="modalhead"><div class="cap"><i></i>按键设置 <small>KEY BINDINGS</small></div>
  <button class="sys" type="button" data-act="keysDone" aria-label="返回">×</button></div>
  <div class="keyInfo${current?' waiting':''}" role="status" aria-live="polite">
   <strong>${current?'正在设置　'+actionTitle(current.code,arena):'已自定义 '+changed.length+' 项'}</strong><span>${notice}</span>
  </div>
  ${current?`<div class="pointerChoices" data-key-catch>${pointerChoices.map((code,i)=>
   '<button class="outline" type="button" data-act="bindPointer" data-val="'+i+'">'+physicalName(code)+'</button>').join('')}
   <button type="button" class="minor" data-act="cancelBind">取消</button></div>`:''}
  <div class="bindingTable">${groups}</div>
  <div class="keyTip"><span>按住 <kbd>${keyName(p,'KeyC')}</kbd> 蹲下，冲刺时按下可滑铲。Esc 始终用于取消、暂停或返回。</span>
  ${native?'':`<small>浏览器可能优先处理 Ctrl+W、Ctrl+Tab 等组合。为避免切换或关闭标签页，可将蹲下改为独立按键。</small>`}
  ${arena?'<small>仅在此设备保存联机键位，单机存档与战斗进度不受影响。</small>':''}</div>
  <div class="actions">
   ${ctrl&&!native?'<button type="button" class="outline keySafe" data-act="safeCrouch">改用 C 蹲下</button>':''}
   <button type="button" class="outline" data-act="resetKeys">恢复默认键位</button>
   <button type="button" class="primary" data-act="keysDone">完成</button>
  </div>
 </section>`;
}

export class KeyEditor {
 constructor(profile,controls,{paint,save,close,arena=false,native=false}){
  this.p=profile;this.controls=controls;this.paint=paint;this.save=save;this.close=close;
  this.arena=arena;this.native=native;this.selected=-1;this.visible=false;
 }
 open(){
  this.visible=true;this.controls.reset();this.selected=-1;this.render();
 }
 render(message=''){this.paint(keySettings(this.p,this.selected,message,this.arena,this.native));}
 clear(){this.selected=-1;this.visible=false;}
 back(){
  if(this.selected!==-1){this.selected=-1;this.render('已取消按键录入。');return;}
  this.clear();this.close();
 }
 apply(bindings,notice){
  this.p.bindings=bindings;
  this.controls.configure(bindings);
  this.selected=-1;
  const saved=this.save();
  this.render(notice+(saved===false?' 当前无法访问本地存档，仅在本次运行有效。':''));
 }
 assign(physical,index=this.selected){
  const action=bindingActions[index];
  if(!action||this.arena&&!action.arena)return;
  const code=action.code,old=keyName(this.p,code);
  const result=changeBinding(this.p.bindings,code,physical);
  if(result.error){this.render(result.error);return;}
  if(!result.changed){this.selected=-1;this.render('已保留原按键。');return;}
  const hint=actionTitle(code,this.arena)+' 改为 '+physicalName(physical);
  const other=result.other&&(!this.arena||arenaAction(result.other));
  this.apply(result.bindings,hint+(other?'，'+actionTitle(result.other,this.arena)+' 改为 '+old+'。':'。'));
 }
 handle(action,value){
  if(!this.visible)return false;
  switch(action){
   case 'keysDone':this.clear();this.close();break;
   case 'bind':
    if(!bindingActions[value]||this.arena&&!bindingActions[value].arena)return true;
    this.selected=value;this.render();break;
   case 'cancelBind':this.selected=-1;this.render('已取消按键录入。');break;
   case 'resetKey':this.assign(bindingActions[value]?.initial,value);break;
   case 'resetKeys':this.apply({...defaultBindings},'已恢复默认键位。');break;
   case 'safeCrouch':this.assign('KeyC',bindingIndex('KeyC'));break;
   case 'bindPointer':this.assign(pointerChoices[value]);break;
   default:return false;
  }
  return true;
 }
 keydown(e){
  if(!this.visible)return false;
  if(e.code==='Escape'){e.preventDefault();if(!e.repeat)this.back();return true;}
  if(this.selected===-1)return true;
  e.preventDefault();
  if(e.repeat||e.isComposing)return true;
  if(e.altKey||e.metaKey||e.ctrlKey&&!e.code.startsWith('Control')||
     e.shiftKey&&!e.code.startsWith('Shift')){
   this.render('请使用单个按键，系统组合键不能绑定。');return true;
  }
  this.assign(e.code);
  return true;
 }
 pointer(e){
  if(!this.visible||this.selected===-1||e.type!=='wheel'&&e.button===0&&e.target.closest?.('button'))return false;
  const code=e.type==='wheel'?wheelCode(e.deltaY):buttonCode(e.button);
  if(!code)return false;
  e.preventDefault();this.assign(code);return true;
 }
}
