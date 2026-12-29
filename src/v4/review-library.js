import {operatorSkills} from '../operator-skill-data.js';
import {missionFor} from './missions.js';
import {V4_LIST} from './catalog.js';
import {V4_ACTIONS,ACTION} from './motion-actions.js';
import {weapons,skins,paints} from '../data.js';
import {attachmentSlots,attachmentOptions} from '../attachments.js';
import {displayOrder,families,familyOf} from '../arsenal.js';
import {weaponNames} from '../weapon-names.js';
import {meleeWeapons} from '../melee-data.js';

const $=id=>document.getElementById(id),all=query=>[...document.querySelectorAll(query)];
const pad=n=>String(n).padStart(2,'0');
const search=s=>String(s).normalize('NFKC').toLowerCase().replace(/[\s\-_/·\.]+/g,'');
const blank='<p class="empty">没有符合条件的条目。试试其他关键词或分类。</p>';
const groups=[...V4_LIST].sort((a,b)=>Number(b.original)-Number(a.original)||a.id.localeCompare(b.id));
export const kindLabel={source:'原始',added:'补做',procedural:'程序',check:'检查'};
export const toggle=(el,active)=>el.setAttribute('aria-pressed',String(!!active));
export const data=JSON.parse($('reviewData').textContent);
const icons=GUN_ICONS;
export const gunIcon=id=>icons[id];
const thumb=(key,fallback)=>data.thumbs[key]?`<img src="${data.thumbs[key]}" alt="">`:`<em>${fallback}</em>`;
const actions=V4_ACTIONS.map((a,i)=>({...a,i,query:search([a.name,a.label,
  a.armed?'持枪':a.melee>=0?'近战':'空手',kindLabel[a.kind],{
    Climb:'攀爬翻墙',Vault:'攀爬翻越',Reload:'换弹装填',Switch:'切枪换枪',
    Rifle_Fire:'开火射击扳机',Glove:'指节手套',Down:'倒地死亡',
    Hit:'受击',Grenade_Throw:'扔手雷投弹',Rifle_Aim:'瞄准',
    Crawl:'趴下爬行',Rifle_Crawl:'趴下爬行',Prone:'趴下',Rifle_Prone:'趴下',
    GetUp:'站起起立',Rifle_GetUp:'站起起立',Jump:'跳跃',Rifle_Jump:'跳跃',Bind:'A姿势'
  }[a.name]||'',pad(i+1)].join(' '))}));
const guns=displayOrder.flatMap(family=>weapons.filter(w=>familyOf(w)===family)).map(w=>({
  ...w,family:familyOf(w),query:search([w.name,w.nick,w.type,w.id,String(w.id).padStart(3,'0'),families[familyOf(w)],weaponNames[w.id]||''].join(' '))
}));
const blades=meleeWeapons.map(w=>({...w,family:9,query:search([w.name,w.nick,w.type,'近战'].join(' '))}));
function reveal(list,el){
  if(!el||!list.clientHeight)return;
  const box=list.getBoundingClientRect(),item=el.getBoundingClientRect();
  if(item.top<box.top||item.bottom>box.bottom)list.scrollTop+=item.top-box.top-(box.height-item.height)*.36;
}
function countMatch(list){return list.length+' 项';}
export class ReviewLibrary{
  constructor(ui){
    this.ui=ui;this.stage=ui.stage;this.s=ui.stage.state;
    this.actionSet=actions;this.gunSet=guns;
    $('actorCount').textContent=groups.length;
    $('actionCount').textContent=actions.length;
    $('gunCount').textContent=guns.length;
    $('family').innerHTML='<option value="-1">全部枪械</option>'+[...displayOrder,9].map(i=>
      `<option value="${i}">${families[i]||'近战'}</option>`).join('');
    $('actorsList').innerHTML=groups.map(a=>`<button class="tile actorTile" data-actor="${a.index}" title="${a.id} · ${a.name} · ${a.role}">
      ${thumb(a.id,a.id.replace('V4',''))}
      <span><b>${a.name}</b><small>${a.role}</small></span>
      <i>${a.original?'原装':a.id}</i></button>`).join('');
    $('findAction').oninput=$('kind').onchange=()=>this.filterActions();
    $('findGun').oninput=$('family').onchange=()=>this.filterGuns();
    const click=(id,selector,fn)=>$(id).onclick=e=>{const item=e.target.closest(selector);if(item)fn(item.dataset);};
    click('actorsList','[data-actor]',d=>ui.select({actor:Number(d.actor)}));
    click('actionsList','[data-clip]',d=>ui.clip(d.clip));
    click('gunsList','[data-gun]',d=>this.chooseWeapon(Number(d.gun),d.type==='melee'));
    click('paints','[data-skin]',d=>this.chooseWeapon(this.s.weapon,false,{skin:Number(d.skin)}));
    $('slots').onchange=e=>{
      const slot=e.target.dataset.slot;if(slot===undefined)return;
      const parts=[...this.s.parts];parts[Number(slot)]=Number(e.target.value);
      this.chooseWeapon(this.s.weapon,false,{parts});
    };
    click('slots','[data-factory]',()=>this.chooseWeapon(this.s.weapon,false,{skin:0,parts:null}));
    all('[data-tab]').forEach(b=>b.onclick=()=>this.tab(b.dataset.tab));
    $('showActor').onclick=()=>this.tab('actors');
    $('showGun').onclick=()=>this.tab('guns');
    $('prevGun').onclick=()=>this.stepGun(-1);$('nextGun').onclick=()=>this.stepGun(1);
    this.filterActions();this.filterGuns();this.tab('actions');
  }
  tab(name){
    this.active=name;
    for(const b of all('[data-tab]')){
      const key=b.dataset.tab;
      $(key+'Panel').hidden=key!==name;
      toggle(b,key===name);
    }
    this.sync(true);
  }
  filterActions(){
    const key=search($('findAction').value),kind=$('kind').value;
    this.actionSet=actions.filter(a=>(kind==='all'||a.kind===kind)&&a.query.includes(key));
    $('actionsList').innerHTML=this.actionSet.map(a=>`<button class="tile actTile" data-clip="${a.name}" title="${a.label} · ${a.name} · ${a.frames} 采样帧">
      ${thumb(a.name,pad(a.i+1))}
      <span><b>${a.label.replace(' · ','')}</b><small><i data-kind="${a.kind}">${kindLabel[a.kind]}</i> ${a.duration.toFixed(2)} s</small></span></button>`).join('')||blank;
    $('actionsList').scrollTop=0;
    this.sync(true);
  }
  filterGuns(){
    const key=search($('findGun').value),family=Number($('family').value);
    this.gunSet=(family===9?blades:guns).filter(w=>(family<0||w.family===family)&&w.query.includes(key));
    $('gunsList').innerHTML=this.gunSet.map(w=>{
      const blade=w.family===9;
      return `<button class="tile gunTile" data-gun="${w.id}" data-type="${blade?'melee':'gun'}" title="${weaponNames[w.id]&&!blade?weaponNames[w.id]:w.name} · ${w.desc}">
      ${blade?'<em>V'+w.id+'</em>':'<img loading="lazy" src="'+gunIcon(w.id)+'" alt="">'}
      <span><b>${w.name}</b><small>${w.nick} · ${w.type}</small></span>
      <i>${blade?'近战':'#'+String(w.id).padStart(3,'0')}</i></button>`;
    }).join('')||blank;
    $('gunsList').scrollTop=0;
    this.sync(true);
  }
  chooseWeapon(id,blade,extra={}){
    const s=this.s,a=ACTION[s.clip];
    if(blade){
      const clip=id===0?'Punch':s.clip==='MeleeHeavy'?'MeleeHeavy':'Melee';
      this.ui.select({clip,melee:id,tour:false,phase:s.clip===clip?s.phase:0,playing:s.clip===clip?s.playing:true});
    }else{
      const clip=a.armed?s.clip:ACTION[a.pair]?.armed?a.pair:'Rifle_Aim';
      this.ui.select({weapon:id,clip,armed:true,melee:-1,...extra});
    }
  }
  stepGun(n){
    const s=this.s,set=this.gunSet;
    if(!set.length)return;
    const index=set.findIndex(w=>w.family===9?s.melee===w.id:s.weapon===w.id);
    const w=set[index===-1?(n<0?set.length-1:0):(index+n+set.length)%set.length];
    this.chooseWeapon(w.id,w.family===9);
  }
  stepAction(n){
    const a=this.actionSet,i=a.findIndex(a=>a.name===this.s.clip);
    if(!a.length)return;
    const next=a[i<0?(n<0?a.length-1:0):(i+a.length+n)%a.length];
    this.ui.clip(next.name);
  }
  showAll(){
    if($('kind').value==='all'&&!$('findAction').value)return;
    $('kind').value='all';$('findAction').value='';this.filterActions();
  }
  brief(){
    const entry=V4_LIST[this.s.actor],skill=operatorSkills[entry.index],mission=missionFor(entry.index);
    $('brief').innerHTML=`<div class="briefTitle"><b>${entry.name} <span>${entry.role}</span></b><em>${entry.id} · ${entry.sex}</em></div>
      <div class="briefRow"><kbd>X</kbd><strong>${skill.name}</strong><em>冷却 ${skill.cooldown} 秒</em></div>
      <p>${skill.desc}</p>
      <div class="briefRow"><strong>专属任务 · ${mission.name}</strong><em>+${mission.reward} 行动币</em></div>
      <p>${mission.desc}</p><small>单机正式对局结算时计入，每项奖励一次。</small>`;
  }
  gunPreview(){
    const s=this.s,w=weapons[s.weapon],m=meleeWeapons[s.melee];
    if(m){
      $('gunIntro').innerHTML=`<b>${m.name}</b><span>${m.type}</span><button id="punchAlt">${s.clip==='MeleeHeavy'?'轻击':'重击'}</button>`;
      $('punchAlt').hidden=m.id===0;
      $('punchAlt').onclick=()=>this.ui.select({clip:s.clip==='MeleeHeavy'?'Melee':'MeleeHeavy',phase:0,playing:true,melee:m.id,tour:false});
    }else{
      $('gunIntro').innerHTML=`<img src="${gunIcon(w.id)}" alt=""><span><b>${w.name}</b><small>${w.nick} · ${w.type}</small></span>`;
    }
    $('paints').hidden=$('fittings').hidden=!!m;
    $('paints').innerHTML=`<span>${skins[s.skin]}</span>`+paints.map((color,i)=>
      `<button title="${skins[i]}" aria-label="${skins[i]}" data-skin="${i}" aria-pressed="${i===s.skin}" style="--paint:${color}"></button>`).join('');
    $('fitted').textContent=s.parts.filter(Boolean).length+' / 5';
    $('slots').innerHTML=attachmentSlots.map(({name},i)=>{
      const choices=attachmentOptions(w,i);
      return `<label>${name}<select data-slot="${i}">${choices.map(opt=>
        `<option value="${opt.id}" ${s.parts[i]===opt.id?'selected':''} ${opt.disabled?'disabled':''} title="${opt.reason||opt.desc}">${opt.name}${opt.disabled?' · 不兼容':''}</option>`).join('')}</select></label>`;
    }).join('')+'<button data-factory>恢复原厂</button>';
  }
  sync(reposition=false){
    const s=this.s;
    const key=s.weapon+'/'+s.melee+'/'+s.skin+'/'+s.parts.join('/')+'/'+s.clip;
    if(this.lastGun!==key){this.lastGun=key;this.gunPreview();}
    if(this.lastActor!==s.actor){this.lastActor=s.actor;this.brief();}
    const match=(id,query)=>{
      const list=$(id+'List'),item=list.querySelector(query);
      for(const prev of list.querySelectorAll('[aria-pressed="true"]'))if(prev!==item)toggle(prev,false);
      if(item){toggle(item,true);if(reposition&&this.active===id)reveal(list,item);}
    };
    match('actors',`[data-actor="${s.actor}"]`);
    match('actions',`[data-clip="${s.clip}"]`);
    match('guns',`[data-type="${s.melee>=0?'melee':'gun'}"][data-gun="${s.melee>=0?s.melee:s.weapon}"]`);
    const index=this.actionSet.findIndex(a=>a.name===s.clip);
    const gid=this.gunSet.findIndex(g=>g.family===9?s.melee===g.id:s.melee<0&&s.weapon===g.id);
    $('clipIndex').textContent=index>=0?pad(index+1)+' / '+this.actionSet.length:countMatch(this.actionSet);
    $('gunIndex').textContent=gid>=0?gid+1+' / '+this.gunSet.length:countMatch(this.gunSet);
    $('prevGun').disabled=$('nextGun').disabled=this.gunSet.length===0;
    $('prevClip').disabled=$('nextClip').disabled=this.actionSet.length===0;
  }
}
