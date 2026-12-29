import {
  Ruler,MapPin,Layers,SquareSplitHorizontal,Images,Bone,CircleHelp,Focus,Orbit,Camera,Maximize2,Minimize2,
  X,ZoomIn,UserRound,Plus,Minus,RotateCcw,Activity,ChevronRight,StepBack,Pause,Play,StepForward,Repeat,
  ListVideo,Search,ChevronLeft,SlidersHorizontal,ChevronDown
} from 'lucide';
import {GuidePane,suggestedGuide} from './review-guide.js';
import {FIELD_LAYOUT} from '../field-layout.js';
import {grades} from '../quality.js';
import {weapons,clamp} from '../data.js';
import {meleeWeapons} from '../melee-data.js';
import {V4_LIST} from './catalog.js';
import {ACTION,V4_ACTIONS,V4_FIRE_PHASES,V4_RELEASE} from './motion-actions.js';
import {lenses,lensTable,initialCamera} from './review-camera.js';
import {ReviewLibrary,toggle,kindLabel,gunIcon,data} from './review-library.js';

const icons={Ruler,MapPin,Layers,SquareSplitHorizontal,Images,Bone,CircleHelp,Focus,Orbit,Camera,Maximize2,Minimize2,
  X,ZoomIn,UserRound,Plus,Minus,RotateCcw,Activity,ChevronRight,StepBack,Pause,Play,StepForward,Repeat,
  ListVideo,Search,ChevronLeft,SlidersHorizontal,ChevronDown};
const $=id=>document.getElementById(id);
const all=query=>[...document.querySelectorAll(query)];
const pressed=(id,active)=>toggle($(id),active);
const tier={near:'近景',mid:'中景',far:'远景',original:'原模'};
const icon=key=>`<svg viewBox="0 0 24 24" aria-hidden="true" class="ico" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${icons[key].map(([tag,attrs])=>`<${tag} ${Object.entries(attrs).map(([k,v])=>k+'="'+v+'"').join(' ')}/>`).join('')}</svg>`;
const opts=(items,fn)=>items.map((item,i)=>`<option value="${i}">${fn(item,i)}</option>`).join('');
const list=(items)=>items.map(([a,b])=>`<div class="infoRow"><dt>${a}</dt><dd>${b}</dd></div>`).join('');
const fmt=n=>n.toLocaleString('en-US');
const size=n=>(n/1048576).toFixed(1)+' MiB';
const views=[[0,.08],[-Math.PI/2,.08],[Math.PI,.08],[.66,.095]];
const directions={KeyW:'',KeyA:'Left',KeyS:'Back',KeyD:'Right'};
const controls=[
  ['W A S D','从干员自身方向选择走跑动作，可连续查看一个步态。按住 Shift 选择奔跑。'],
  ['空格 · ← →','播放或暂停，按原片采样帧逐帧检查。'],
  ['[　]','查看筛选结果中的上一个或下一个动作。'],
  ['L · P','切换单段循环、全动作巡览。巡览按原始清单从头播放，播完回到首段。'],
  ['1 2 3 4','正面、侧面、背面和斜视。'],
  ['左拖 · 右拖','环绕旋转、平移镜头。滚轮缩放，双击复位。'],
  ['O · R','自动环绕、复位镜头。'],
  ['V · C · B','原模对照、原画参考、骨架。'],
  ['G','移动时切到侧视跟拍和地面标尺，检查脚掌相对地面是否打滑。'],
  ['F · Esc','沉浸画面、退出沉浸画面。']
];
const presets=[
  ['检查右手扳机','Rifle_Fire',.135,'right'],['检查左手前托','Rifle_Aim',.42,'left'],
  ['左肘避让胸挂','Rifle_Run',.42,'elbow'],['肩托接触','Rifle_Aim',.5,'shoulder'],
  ['双脚支撑','Walk',.09,'feet'],['鞋带弯折','Run',.22,'boot'],
  ['护膝贴合','Crouch',.62,'knees'],['投掷离手','Grenade_Throw',V4_RELEASE,'auto'],
  ['左腕袖口','Rifle_Run',.37,'wrist'],['右腕袖口','Rifle_Run',.72,'wristR'],
  ['空手左前掌','Run',.18,'forefoot'],['持枪右前掌','Rifle_Run',.68,'forefootR'],
  ['攀爬支撑','Climb',.42,'auto'],['翻越矮墙','Vault',.52,'auto']
];
export class ReviewUI{
  constructor(stage,commands){
    this.stage=stage;this.s=stage.state;this.camera=stage.camera;
    Object.assign(this,commands);
    all('[data-icon]').forEach(el=>{el.outerHTML=icon(el.dataset.icon);});
    $('map').innerHTML=opts(FIELD_LAYOUT,x=>x.name);
    $('quality').innerHTML=opts(grades,x=>x.name);
    $('follow').innerHTML=lenses.map(([id,name])=>`<option value="${id}">${name}</option>`).join('');
    this.library=new ReviewLibrary(this);
    this.guide=new GuidePane(this);
    this.listen();this.listenCamera();this.artControls();
    this.intervals=[];this.lastUi=0;
  }
  toast(text,delay=2500){
    clearTimeout(this.timer);
    const el=$('toast');el.textContent=text;el.hidden=false;
    this.timer=setTimeout(()=>el.hidden=true,delay);
  }
  dispose(){clearTimeout(this.timer);this.guide.dispose();}
  clip(name,phase=0){
    this.aimFor(name);
    return this.select({clip:name,phase,tour:false,playing:true,fast:name.includes('Run')});
  }
  aimFor(name){
    if(this.camera.track==='auto'&&(name==='Climb'||name==='Vault')&&Math.abs(Math.sin(this.camera.azimuth))<.84){
      this.camera.azimuth=-1.28;this.camera.elevation=.15;
    }
  }
  move(dir,fast=this.s.fast){
    const armed=this.s.armed;
    const name=(armed?'Rifle_':'')+(fast?'Run':'Walk')+dir;
    this.select({clip:name,phase:0,playing:true,fast,tour:false});
  }
  arm(armed){
    const s=this.s,a=ACTION[s.clip];
    if(a.armed===armed&&a.melee<0&&s.armed===armed)return;
    const clip=a.armed===armed&&a.melee<0?s.clip:a.pair||(armed?'Rifle_Aim':'Idle');
    this.select({clip,armed,tour:false});
  }
  run(fast){
    const match=/^(Rifle_)?(Walk|Run)(Left|Right|Back)?$/.exec(this.s.clip);
    this.move(match?.[3]||'',fast);
  }
  play(){
    if(this.s.phase>=1)this.seek(0,false);
    this.s.playing=!this.s.playing;this.transport();this.redraw();
  }
  step(n){
    const max=ACTION[this.s.clip].frames-1;
    this.seek((Math.round(this.s.phase*max)+n)/max);
  }
  tour(){
    if(this.s.tour){this.s.tour=false;this.transport();return;}
    this.library.showAll();this.library.tab('actions');this.lens('auto');
    this.select({clip:V4_ACTIONS[0].name,phase:0,playing:true,tour:true,spin:false});
  }
  focusMode(value){
    document.body.classList.toggle('focusMode',value??!document.body.classList.contains('focusMode'));
    this.stage.screen.resize();this.redraw();
  }
  listen(){
    const s=this.s;
    $('map').onchange=e=>this.select({map:Number(e.target.value)});
    $('quality').onchange=e=>this.select({quality:Number(e.target.value)});
    $('lod').onchange=e=>this.select({lod:e.target.value,compare:e.target.value==='original'?false:s.compare});
    $('compare').onclick=()=>this.select({compare:!s.compare,reference:false,compareMotion:false});
    $('skeleton').onclick=()=>this.select({skeleton:!s.skeleton});
    $('reference').onclick=()=>this.select({reference:!s.reference,compare:false,compareMotion:false});
    $('closeSheet').onclick=()=>this.select({reference:false});
    $('sourceMotion').onclick=()=>this.select({sourceMotion:true,compareMotion:false});
    $('naturalMotion').onclick=()=>this.select({sourceMotion:false,compareMotion:false});
    $('compareMotion').onclick=()=>this.select({compareMotion:!s.compareMotion,compare:false,reference:false});
    $('climbHeight').onchange=e=>this.select({climbHeight:Number(e.target.value)});
    $('runReference').onclick=()=>this.openGuide(s.armed?'L04':'L02');
    $('climbReference').onclick=()=>this.openGuide(s.clip==='Vault'?'D02':s.climbHeight<1?'D03':'D04');
    $('gauge').onclick=()=>{
      if(!ACTION[s.clip].stride)return;
      if(!s.gauge)this.gaugeView();
      this.select({gauge:!s.gauge});
    };
    $('bare').onclick=()=>this.arm(false);$('armed').onclick=()=>this.arm(true);
    $('run').onclick=()=>this.run(true);$('walk').onclick=()=>this.run(false);
    all('[data-dir]').forEach(b=>b.onclick=()=>this.move(b.dataset.dir));
    $('play').onclick=()=>this.play();
    $('seek').oninput=e=>this.seek(Number(e.target.value));
    $('stepNext').onclick=()=>this.step(1);$('stepBack').onclick=()=>this.step(-1);
    $('speed').onchange=e=>s.speed=Number(e.target.value);
    $('loop').onclick=()=>{s.loop=!s.loop;s.tour=false;this.transport();};
    $('tour').onclick=()=>this.tour();
    $('prevClip').onclick=()=>this.library.stepAction(-1);
    $('nextClip').onclick=()=>this.library.stepAction(1);
    $('help').onclick=()=>this.help();
    $('stats').onclick=()=>this.stats();
    $('focusMode').onclick=()=>this.focusMode();
    $('exitFocus').onclick=()=>this.focusMode(false);
    $('snap').onclick=()=>{
      const canvas=this.stage.frame({cycle:this.stage.lastCycle||0});
      const link=document.createElement('a');
      link.download=`${V4_LIST[s.actor].id}-${s.clip}-${Math.round(s.phase*(ACTION[s.clip].frames-1))}-${s.compare?'vs-':''}${s.lod}.png`;
      canvas.toBlob(blob=>{
        if(!blob)return this.toast('未能生成截图');
        const url=URL.createObjectURL(blob);
        link.href=url;link.click();setTimeout(()=>URL.revokeObjectURL(url),1200);
      });
    };
    document.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing||s.clean||$('detail').open||$('fullArt').open)return;
      if(e.target.matches('input:not([type="range"]),select,textarea,[contenteditable]'))return;
      if(e.key==='Escape'){
        if(document.body.classList.contains('focusMode'))this.focusMode(false);
        else if(s.reference||s.compare||s.compareMotion)this.select({reference:false,compare:false,compareMotion:false});
        return;
      }
      if(e.repeat&&!['ArrowLeft','ArrowRight'].includes(e.code))return;
      if(e.code in directions)this.move(directions[e.code],e.shiftKey||s.fast);
      else if(e.code==='Space')this.play();
      else if(e.code==='ArrowLeft'||e.code==='ArrowRight')this.step(e.code==='ArrowLeft'?-1:1);
      else if(/^(Digit|Numpad)[1-4]$/.test(e.code))this.view(Number(e.code.at(-1))-1);
      else{
        const key={KeyG:'gauge',KeyR:'reset',KeyB:'skeleton',KeyC:'reference',KeyV:'compare',KeyO:'spin',
          KeyF:'focusMode',KeyL:'loop',KeyP:'tour',BracketLeft:'prevClip',BracketRight:'nextClip',Slash:'help'}[e.code];
        if(!key)return;
        $(key).click();
      }
      e.preventDefault();
    });
  }
  openGuide(key){
    this.requestedGuide=key;
    this.select({reference:true,compare:false,compareMotion:false});
  }
  gaugeView(){
    const {dx,dz}=ACTION[this.s.clip];
    Object.assign(this.camera,initialCamera(),{azimuth:Math.atan2(-dz,-dx),elevation:.059});
    this.s.spin=false;this.viewState();
  }
  view(i){
    const [azimuth,elevation]=views[i];
    Object.assign(this.camera,{azimuth,elevation,panX:0,panY:0});
    this.s.spin=false;this.viewState();this.redraw();
  }
  lens(track,refresh=true){
    const [, , ,azimuth,elevation]=lensTable[track];
    Object.assign(this.camera,initialCamera(),{azimuth,elevation,track});
    if(refresh&&this.s.reference&&this.artMode==='guide'){
      const key=suggestedGuide(this.s,track);
      if(key)this.guide.show(key);
    }
    this.s.spin=false;this.viewState();this.redraw();
  }
  viewState(){
    const c=this.camera;
    $('follow').value=c.track;
    pressed('spin',this.s.spin);
    all('[data-view]').forEach(btn=>{
      const [a,e]=views[btn.dataset.view];
      toggle(btn,!this.s.spin&&Math.abs(Math.cos(a-c.azimuth)-1)<.0001&&Math.abs(e-c.elevation)<.01);
    });
  }
  listenCamera(){
    const host=this.stage.host,c=this.camera;
    const zoom=amount=>{c.zoom=clamp(c.zoom*amount,.45,8);this.redraw();};
    $('zoomIn').onclick=()=>zoom(1.22);$('zoomOut').onclick=()=>zoom(1/1.22);
    $('reset').onclick=()=>this.lens('auto');
    $('spin').onclick=()=>{this.s.spin=!this.s.spin;this.viewState();this.redraw();};
    $('follow').onchange=e=>this.lens(e.target.value);
    all('[data-view]').forEach(b=>b.onclick=()=>this.view(Number(b.dataset.view)));
    host.oncontextmenu=e=>e.preventDefault();
    host.ondblclick=e=>{if(!e.target.closest('button'))this.lens('auto');};
    host.addEventListener('wheel',e=>{
      e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-160,160)*.00164));
    },{passive:false});
    const pointers=new Map();
    const pinch=()=>{
      const [a,b]=pointers.values();
      return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
    };
    host.onpointerdown=e=>{
      if(e.target.closest('button'))return;
      host.focus({preventScroll:true});host.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,pan:e.button!==0||e.shiftKey});
      this.s.spin=false;this.viewState();
      host.classList.add('grabbing');e.preventDefault();
    };
    host.onpointermove=e=>{
      const pointer=pointers.get(e.pointerId);if(!pointer)return;
      const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
      const prior=pointers.size===2?pinch():0;
      pointer.x=e.clientX;pointer.y=e.clientY;
      if(prior){zoom(pinch()/prior);return;}
      if(pointer.pan){
        const m=this.stage.distance*.65/host.clientHeight;
        c.panX=clamp(c.panX-dx*m,-2.3,2.3);c.panY=clamp(c.panY+dy*m,-1.6,1.6);
      }else{
        c.azimuth+=dx*.009;c.elevation=clamp(c.elevation+dy*.007,-1,1.45);
      }
      this.viewState();this.redraw();
    };
    host.onpointerup=host.onpointercancel=host.onlostpointercapture=e=>{
      pointers.delete(e.pointerId);if(!pointers.size)host.classList.remove('grabbing');
    };
  }
  sync(changes){
    const s=this.s;
    document.body.classList.toggle('manual',s.clean);
    if(s.clean)return;
    const a=ACTION[s.clip],entry=V4_LIST[s.actor],armed=a.armed&&s.armed&&s.melee<0;
    if(s.tour)this.aimFor(s.clip);
    if(changes.clip&&/^(Rifle_)?(Run|Walk)/.test(s.clip))s.fast=s.clip.includes('Run');
    this.library.sync(changes.actor!==undefined||changes.weapon!==undefined||Boolean(changes.clip));
    for(const key of ['map','quality','lod'])$(key).value=s[key];
    const pair=s.compare||s.compareMotion,running=/^(Rifle_)?Run/.test(s.clip);
    $('sheet').hidden=!s.reference;$('pairLabels').hidden=!pair;
    $('viewport').classList.toggle('compare',pair);
    $('viewport').classList.toggle('inspecting',s.reference||pair);
    $('runTools').hidden=!running;
    $('climbTools').hidden=!['Climb','Vault'].includes(s.clip);
    $('climbHeight').hidden=s.clip!=='Climb';
    $('climbHeight').value=String(s.climbHeight);
    $('climbReference').textContent=s.clip==='Vault'?'D02 · 撑越矮墙参考':s.climbHeight<1?'D03 · 低台参考':'D04 · 高墙参考';
    $('gauge').hidden=!a.stride;$('rulerInfo').hidden=!s.gauge;
    pressed('gauge',s.gauge);pressed('sourceMotion',s.sourceMotion&&!s.compareMotion);
    pressed('naturalMotion',!s.sourceMotion&&!s.compareMotion);pressed('compareMotion',s.compareMotion);
    if(s.gauge&&changes.clip&&this.camera.track==='auto')this.gaugeView();
    if(s.reference)this.renderArt(changes);
    else this.guide.hide();
    if(s.compareMotion){
      $('labelLeft').textContent='原轨 · '+tier[s.lod];
      $('labelRight').textContent='新跑姿 · '+tier[s.lod];
    }else if(s.compare){
      const tag=running?s.sourceMotion?' · 原轨':' · 新跑姿':'';
      $('labelLeft').textContent=(entry.original?'原模':'原模底体 · 同任务装')+tag;
      $('labelRight').textContent='优化 · '+tier[s.lod]+tag;
    }
    for(const key of ['compare','reference','skeleton'])pressed(key,s[key]);
    pressed('armed',armed);pressed('bare',!armed&&s.melee<0);
    pressed('run',s.fast);pressed('walk',!s.fast);
    all('[data-dir]').forEach(el=>toggle(el,s.clip===(armed?'Rifle_':'')+(s.fast?'Run':'Walk')+el.dataset.dir));
    const clipClass=running?(s.sourceMotion?'V4 原始跑姿':'优化跑姿'):kindLabel[a.kind]+(a.kind==='check'?'姿势':'动作');
    $('code').textContent=entry.id+'  /  '+clipClass;
    $('clipName').textContent=s.clip==='Climb'?(s.climbHeight<1?'跳上低台':s.climbHeight>1.5?'攀上高墙':a.label):a.label;
    $('clipId').textContent=s.clip;
    $('showActor').querySelector('span').textContent=entry.name+' · '+entry.role;
    const image=$('showGun').querySelector('img');
    image.hidden=!armed;image.src=gunIcon(s.weapon);
    $('showGun').querySelector('span').textContent=s.melee>=0?meleeWeapons[s.melee].name:armed?weapons[s.weapon].name:'空手';
    if(a.name==='Switch'&&s.switchFrom>=0)$('showGun').querySelector('span').textContent=
      weapons[s.switchFrom].name+' → '+weapons[s.weapon].name;
    const points=a.name==='Rifle_Fire'?V4_FIRE_PHASES:a.name==='Grenade_Throw'?[V4_RELEASE]:a.name==='Switch'?[.46]:[];
    $('marks').replaceChildren(...points.map(t=>{
      const b=document.createElement('button');
      b.title=(a.name==='Rifle_Fire'?'击发':a.name==='Switch'?'换枪':'离手')+' · '+(t*a.duration).toFixed(3)+' s';
      b.setAttribute('aria-label',b.title);
      b.style.left=(t*100)+'%';b.onclick=()=>this.seek(t);
      return b;
    }));
    this.intervals.length=0;
    this.interval=0;this.lastUi=0;
    this.viewState();this.transport();this.tick(0);
  }
  transport(){
    const s=this.s,label=s.playing?'暂停':'播放';
    const btn=$('play');
    btn.innerHTML=icon(s.playing?'Pause':'Play');
    btn.title=label+' · 空格';btn.setAttribute('aria-label',label);
    pressed('loop',s.loop&&!s.tour);pressed('tour',s.tour);
    $('speed').value=String(s.speed).replace(/^0\./,'.');
    $('tour').querySelector('span').textContent=s.tour?'巡览 '+(V4_ACTIONS.indexOf(ACTION[s.clip])+1)+'/'+V4_ACTIONS.length:'全动作巡览';
  }
  tick(dt){
    if(this.s.clean)return;
    const s=this.s,a=ACTION[s.clip],time=s.phase*a.duration;
    this.guide.tick();
    const soles=this.stage.lastFrame?.soles;
    $('supportReadout').hidden=!soles;
    if(soles){
      const format=a=>a?'左 '+(a[0]??'—')+'/'+(a[1]??'—')+'　右 '+(a[2]??'—')+'/'+(a[3]??'—'):'';
      $('leftFootReadout').hidden=!soles.reference;
      $('leftFootReadout').textContent=(s.compareMotion?'原轨  ':'原模  ')+format(soles.reference);
      $('rightFootReadout').textContent=(s.compareMotion?'新版  ':s.compare?'优化  ':'')+format(soles.primary);
    }
    $('clock').textContent=time.toFixed(2)+' / '+a.duration.toFixed(2)+' s';
    $('frame').textContent='帧 '+(1+Math.round(s.phase*(a.frames-1)))+' / '+a.frames;
    $('seek').value=s.phase;
    $('seek').style.setProperty('--progress',(s.phase*100)+'%');
    $('seek').setAttribute('aria-valuetext',$('clock').textContent+' '+$('frame').textContent);
    if(dt>0&&dt<4000){
      this.intervals.push(dt);if(this.intervals.length>48)this.intervals.shift();
      this.interval=this.intervals.reduce((a,b)=>a+b,0)/this.intervals.length;
    }
    const now=performance.now();
    if(now-this.lastUi<220&&(s.playing||s.spin))return;
    this.lastUi=now;
    const {current,reference,width,height}=this.stage.stats();
    $('triangles').textContent='人物三角面 '+(reference?fmt(reference.body)+' → ':'')+fmt(current.body);
    $('resolution').textContent=width+' × '+height;
    $('timing').textContent=!s.playing&&!s.spin?'已暂停':this.interval?this.interval.toFixed(1)+' ms':'采样中';
  }
  artControls(){
    this.artMode='A';
    $('closeDetail').onclick=()=>$('detail').close();
    $('closeArt').onclick=()=>$('fullArt').close();
    for(const id of ['fullArt','detail'])$(id).onclick=e=>{
      if(e.target===$(id))$(id).close();
    };
    const large=$('originalImage'),area=$('artArea');
    $('enlarge').onclick=()=>{
      large.src=$('paper').src;large.alt=$('paper').alt;
      $('artTitle').textContent=large.alt;
      area.classList.remove('enlarged');$('artZoom').textContent='放大';
      $('fullArt').showModal();
    };
    $('fullArt').onclose=()=>large.removeAttribute('src');
    large.onclick=$('artZoom').onclick=e=>{
      const bounds=large.getBoundingClientRect();
      const x=e.target===large?(e.clientX-bounds.left)/bounds.width:.5;
      const y=e.target===large?(e.clientY-bounds.top)/bounds.height:.5;
      const enlarged=area.classList.toggle('enlarged');
      $('artZoom').textContent=enlarged?'适应窗口':'放大';
      area.scrollLeft=large.clientWidth*x-area.clientWidth*.5;
      area.scrollTop=large.clientHeight*y-area.clientHeight*.5;
    };
  }
  renderArt(changes={}){
    const {clip,actor}=this.s,a=V4_LIST[actor];
    const sheet=data.sheets[a.id.replace(/^V4/,'')],pose=data.art[clip];
    const modes={A:'空手',B:'持枪',C:a.id==='M01'?'双手':'拆件'};
    if(pose&&clip!=='Grenade_Throw'&&!(pose.key in data.fpsArt))modes.pose='动作';
    modes.guide='专项';
    const suggestion=suggestedGuide(this.s,this.camera.track);
    let key=this.requestedGuide;
    this.requestedGuide=null;
    if(changes.reference&&!key)key=suggestion;
    if(changes.reference&&!key)this.artMode='A';
    if(key)this.artMode='guide';
    if(!modes[this.artMode])this.artMode='A';
    if(!key&&this.artMode==='guide'&&(changes.clip||changes.climbHeight!==undefined)){
      key=suggestion;
      if(this.guide.key?.startsWith('L')&&/^(Rifle_)?Run/.test(clip))key=this.s.armed?'L04':'L02';
    }
    const k=this.artMode,ref=k==='pose'?pose.id:sheet[k];
    $('artName').textContent=a.name+' · '+a.role;
    $('artTabs').replaceChildren(...Object.entries(modes).map(([id,name])=>{
      const b=document.createElement('button');b.textContent=name;
      b.dataset.art=id;
      toggle(b,k===id);b.onclick=()=>{this.artMode=id;this.renderArt();};return b;
    }));
    if(k==='guide'){
      this.guide.show(key||this.guide.key||suggestion||'B08');
      return;
    }
    const photo=$('paper');
    this.guide.hide();
    if(photo.dataset.source!==ref){
      photo.src=$(ref).textContent;photo.dataset.source=ref;
    }
    photo.alt=k==='pose'?'M01 · '+pose.key+' · '+pose.title:a.id.replace(/^V4/,'')+' · '+modes[k]+'参考';
    $('artCaption').textContent=k==='pose'?pose.key+' · '+pose.title+'。相近姿势取自 M01 参考。':sheet.notes;
  }
  open(title,body){
    $('dialogTitle').textContent=title;
    $('detailContent').innerHTML=body;
    $('detail').showModal();$('detailContent').scrollTop=0;
  }
  help(){
    this.open('验收说明与快捷键',`<p>画面使用游戏地图、材质、灯光和角色代码。此处按相位编排动作，不计入对局和任务。</p>
      <h3>重点检查</h3><div id="presets">${presets.map(([label],i)=>`<button data-preset="${i}">${label}</button>`).join('')}</div>
      <dl>${list(controls)}</dl>
      <h3>跑姿与攀越</h3>
      <p>选中任一方向的奔跑片段后，可切换原始轨道和新版跑姿。选择「跑姿对照」并排检查同一个模型的前后变化。选择「原模对照」会给两侧同时套用当前跑姿，便于检查身体减面的影响。</p>
      <p>移动时点击「侧视标尺」或按 G，长线相隔 50 厘米，短线相隔 10 厘米。下方数字取渲染鞋底前后两个区域的最低顶点到地面的垂直距离，四舍五入至毫米。负值表示低于地面。此读数不涵盖鞋弓和侧帮。</p>
      <p>攀爬可切换 0.72 米低台、1.42 米平台和 1.76 米高墙。参考图的「专项」提供跑步、手掌、手腕和鞋靴图纸。L02 和 L04 为原包 GIF 参考，可随动作进度暂停、逐帧，也可单独原速循环。</p>
      <h3>原模对照</h3>
      <p>左侧是原始高模，右侧是选定的优化层级。两侧共用机位、战区、光照、动作相位和游戏武器。任务装没有原厂高模，对照时将同一套任务装备分别穿在 M01 原模和优化版上。</p>
      <p>原始清单含绑定姿势、手套检查。手套检查的原始鞋底低于地面，两侧在展示时统一抬高 16 毫米，骨骼轨道不变。攀爬与翻越使用按参考动作路径放置的训练障碍。</p>
      <p>橙色时间点可跳到击发、切枪或投掷离手。涂装和配件遵循游戏兼容表。此页不读取或写入游戏存档。</p>`);
    all('[data-preset]').forEach(b=>b.onclick=()=>{
      const [,clip,phase,track]=presets[b.dataset.preset];
      $('detail').close();this.lens(track);this.aimFor(clip);
      this.select({clip,phase,playing:false,tour:false});
    });
  }
  stats(){
    const r=this.stage.stats(),s=this.s,asset=r.assets;
    const m=this.stage.model.metrics(),number=n=>Number.isFinite(n)?n.toFixed(1):'—';
    const rows=[
      ['实际画幅',r.width+' × '+r.height+' · '+grades[s.quality].name+(r.hdr?' · HDR':'')],
      ['人物三角面',fmt(r.current.body)],['可见武器三角面',fmt(r.current.weapon)],
      ['当前渲染总面数',fmt(r.right.triangles)+' · '+r.right.calls+' 次绘制']
    ];
    if(r.reference&&s.compareMotion)rows.push(['原轨同装三角面',fmt(r.reference.body)]);
    else if(r.reference)rows.push(['原模人物三角面',fmt(r.reference.body)],
      ['同装人物减面',number((1-r.current.body/r.reference.body)*100)+'%']);
    if(m.visible&&Number.isFinite(m.errorR))rows.push(['手腕到目标 · 左 / 右',
      number(m.errorL*1000)+' / '+number(m.errorR*1000)+' 毫米']);
    rows.push(['平均帧间隔',this.interval?number(this.interval)+' ms · '+this.intervals.length+' 帧':'等待播放采样'],
      ['本帧 CPU 提交',number(r.ms)+' ms'],
      ['上次切换及首帧提交',number(r.switchMs)+' ms'],
      ['V4 骨架与网格缓存',size(asset.bytes)+' · 使用中 '+asset.refs+' 份'],
      ['任务装与头部缓存',size(r.wardrobe.bytes)+' · 使用中 '+r.wardrobe.refs+' 份'],
      ['场景几何 / 纹理 / 程序',[r.memory.geometries,r.memory.textures,r.memory.programs].join(' / ')],
      ['浏览器渲染设备',r.gpu]);
    this.open('实机数据',`<dl>${list(rows)}</dl>
      <p>人物面数包括可见着装，武器另计。渲染总面数含地图、阴影和后期通道，在对照模式下取右侧。帧间隔是最近最多 48 次浏览器动画回调的均值，包含垂直同步与双画面开销。CPU 提交耗时不等于 GPU 耗时。</p>
      <p>缓存为活动和暂存资产的数组及贴图估算，不代表显存或进程占用。腕部误差只表示骨骼对目标点的距离，换弹、松手时不作为接触标准。</p>`);
  }
}
