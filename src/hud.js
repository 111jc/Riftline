import {actors as actorNames} from './op-actors.js';
import {dutyText} from './v4/missions.js';
import * as T from 'three';
import {keyName,keyText,moveKeys} from './keybindings.js';
const bound=(g,code)=>keyName(g.profile,code,true);
import {gunMode} from './arsenal.js';
import {weapons,vehicles,clock,clamp,modes,labels} from './data.js';
import {ruleBook,defaultRoom} from './room.js';

const white='#f8fbfb',dim='#cedbdf',blue='#93dcff',teal='#66f2d0',amber='#ffc16d',alert='#ff6657';
const mist='#b6c8cf',hair='#0a171f82';
const pi=Math.PI,tau=2*pi,deg=180/pi;
const mixed='Bahnschrift, "Microsoft YaHei UI", "Microsoft YaHei", Arial, sans-serif';
const condensed='Bahnschrift, "Segoe UI", "Microsoft YaHei", Arial, sans-serif';
const projected=new T.Vector3();
const sources=typeof GUN_ICONS==='undefined'?[]:GUN_ICONS;
const silhouettes=[];
function gunImage(id){
 if(!sources[id])return;
 if(!silhouettes[id]){const item=new Image();item.src=sources[id];silhouettes[id]=item}
 return silhouettes[id].naturalWidth?silhouettes[id]:null;
}
const glyphs={
  smoke:'M7 10H17V22H7Z M8 14H16 M8 18H16 M12 10V7C5 7 8 2 12 4C14 0 20 3 17 7',
  grenade:'M8 8H16L19 13 17 20 12 23 6 20 5 14Z M9 8V4H15V8 M11 2H18L21 9 M6 15H18 M12 9V21',
  drug:'M3 7H21V21H3Z M9 7V4H15V7 M12 10V18 M8 14H16',
  mine:'M4 10H20V21H4Z M7 9V5L11 3 16 7H23 M7 14H14 M16 17H18',
  drone:'M1 4H8 M16 4H23 M4 5V8L10 13H14L20 8V5 M1 18H7 M17 18H23 M4 18V16L9 12 M20 18V16L15 12 M9 8H15V15H9Z',
  sight:'M12 1V7 M12 17V23 M1 12H7 M17 12H23 M12 4A8 8 0 1 1 11.99 4 M11 12H13',
  watch:'M12 3A9 9 0 1 1 11.99 3 M12 7V12L16 14',
  target:'M2 9V3H8 M16 3H22V9 M22 15V21H16 M8 21H2V15 M12 7L17 12 12 17 7 12Z',
  backpack:'M7 7V5Q7 2 10 2H14Q17 2 17 5V7 M7 6H17A3 3 0 0 1 20 9V21H4V9A3 3 0 0 1 7 6 M8 10H16 M7 20V14H17V20',
  shield:'M12 2L20 5V12Q20 18 12 22Q4 18 4 12V5Z M8 8H16',
  echo:'M2 13H6L9 5 13 19 16 10 18 13H22',
  exit:'M10 3H4V21H10 M10 12H22 M16 6L22 12 16 18',
  car:'M3 11L7 5H17L21 11V19H3Z M3 11H21 M6 14H9 M15 14H18 M6 19V22 M18 19V22',
  rotor:'M2 13H10Q12 7 17 10L22 14L19 17H10L2 13 M13 9V5 M5 5H22 M2 10V16 M11 20H20 M17 17V20',
  crate:'M2 8L12 3 22 8V18L12 22 2 18Z M2 8L12 12 22 8 M12 12V22 M7 6L17 10',
  hand:'M5 16L3 11Q3 9 6 9V7Q6 5 9 6V4Q9 2 12 3L14 7V5Q18 3 18 8L19 9Q22 8 21 12L19 17 16 21H8Z M6 9L9 13 M10 6L12 10 M14 7L16 10',
  knife:'M2 19L7 14 10 17 5 22Z M5 12L12 19 M8 14L15 5 22 2 20 9 11 17 M13 13L19 6',
  axe:'M4 21L15 4 M6 20L17 5 M14 7L7 3 3 10 10 12 M16 4L22 8 20 11 14 8',
  bat:'M5 21L12 11 18 3Q20 1 22 4Q23 5 20 8L13 14 7 21 M3 19L8 23',
  spade:'M5 21L13 10 M8 21L15 12 M10 9L17 3 23 2 22 9 16 15Z M17 9L20 5',
  climb:'M3 21V16H11V9H20V3 M4 12L10 6 13 6 M8 5L13 6 12 11',
  prone:'M3 18L10 16 14 18 20 17 M7 15L11 11 17 12 M16 12L19 16 23 14 M17 9A2 2 0 1 1 16.99 9',
  crouch:'M10 6A2 2 0 1 1 9.99 6 M11 10L8 14 15 15 11 21 M8 14L4 21 M11 10L15 13 19 11 M14 10H23',
  running:'M15 3A2 2 0 1 1 14.99 3 M4 12L8 8H13L16 12H21 M12 9L9 15 15 17 13 22 M9 15L6 19H1',
  reload:'M18 6A8 8 0 1 0 20 13 M13 6H19V1',
  aim:'M2 12H7 M17 12H22 M12 2V7 M12 17V22 M12 8A4 4 0 1 1 11.99 8',
  lock:'M5 11H19V21H5Z M8 11V7A4 4 0 1 1 16 7V11 M12 15V17',
  wave:'M3 8H20 M3 12H16 M3 16H11',
  health:'M9 3H15V9H21V15H15V21H9V15H3V9H9Z'
};
const icons=Object.fromEntries(Object.entries(glyphs).map(([key,value])=>[key,new Path2D(value)]));
const equipIcons=['grenade','mine','smoke','drone','drug','echo'],equipKeys=['Digit4','Digit5','Digit6','KeyT','KeyG','KeyN'];
const bladeIcons=['hand','knife','knife','knife','axe','bat','bat','hand','knife','spade'];
const headings=['北','东北','东','东南','南','西南','西','西北'];
const stanceKeys=['','冲刺','蹲姿','滑铲','匍匐','攀爬','翻越'];
const numerical=(v,d=0)=>Number.isFinite(v)?v:d;
const ratio=(v,m)=>m>0?clamp(numerical(v)/m):0;
const fade=(v,a,b)=>clamp((v-a)/(b-a));
const pad=v=>String(Math.max(0,Math.ceil(v))).padStart(2,'0');
const timer=g=>g.duration??modes[g.mode].secs;
const clockText=g=>timer(g)>0?clock(Math.max(0,Math.ceil(timer(g)-g.time))):clock(g.time);

export class HUD{
 constructor(canvas){
  this.canvas=canvas;this.c=canvas.getContext('2d');
  this.map=document.createElement('canvas');this.map.width=this.map.height=768;
  this.resize();this.clear();
 }
 resize(){
  const s=Math.min(devicePixelRatio||1,1.5,2304/innerWidth,1536/innerHeight);
  const scale=Math.min(innerWidth/1280,innerHeight/760);
  this.w=innerWidth/scale;this.h=innerHeight/scale;
  this.canvas.width=Math.round(innerWidth*s);this.canvas.height=Math.round(innerHeight*s);
  this.px=s*scale;this.c.setTransform(this.px,0,0,this.px,0,0);
  const c=this.c;
  // Background only at the screen edges, feathered into the rendered world.
  const band=(y,depth,a,b)=>{
   const g=c.createLinearGradient(0,y,0,y+depth);
   g.addColorStop(0,a);g.addColorStop(.5,b);g.addColorStop(1,'#09111a00');return g;
  };
  this.topShade=band(0,86,'#07141e58','#0b192724');
  this.baseShade=band(this.h,-103,'#06121b70','#08182336');
 }
 clear(){
  this.c.clearRect(0,0,this.w,this.h);
  this.rev=-1;this.field=null;this.game=null;this.lastMode='';this.lastStance=-1;
  this.modeUntil=-1;this.stanceUntil=-1;this.zoomUntil=-1;this.lastZoom=null;
  this.lastQuality=null;this.qualityUntil=-1;
 }
 // These primitives are also the drawing interface used by ImpactSystem.
 text(str,x,y,size=14,color=white,align='left',weight=600,face=mixed){
  const c=this.c;c.fillStyle=color;c.font=weight+' '+size+'px '+face;c.textAlign=align;c.textBaseline='middle';c.fillText(str,x,y);
 }
 rect(x,y,w,h,color){this.c.fillStyle=color;this.c.fillRect(x,y,w,h)}
 line(x,y,a,b,col,width=1){
  const c=this.c;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.strokeStyle=col;c.lineWidth=width;c.stroke();
 }
 diamond(x,y,size,fill,stroke){
  const c=this.c;c.beginPath();c.moveTo(x,y-size);c.lineTo(x+size,y);c.lineTo(x,y+size);c.lineTo(x-size,y);c.closePath();
  c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=1.5;c.stroke()}
 }
 dot(x,y,r,col){const c=this.c;c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=col;c.fill()}
 label(str,x,y,size=14,color=white,align='left',weight=650,face=mixed){
  const c=this.c;
  c.font=weight+' '+size+'px '+face;c.textAlign=align;c.textBaseline='middle';c.lineJoin='round';
  c.lineWidth=Math.max(2.2,Math.min(3.15,size*.17));c.strokeStyle='#04111b85';c.strokeText(str,x,y);
  c.fillStyle=color;c.fillText(str,x,y);
 }
 number(str,x,y,size=15,color=white,align='left'){
  this.label(str,x,y,size,color,align,700,condensed);
 }
 outline(col,w=1.45){
  const c=this.c;
  c.strokeStyle=hair;c.lineWidth=w+1.83;c.stroke();c.strokeStyle=col;c.lineWidth=w;c.stroke();
 }
 ring(x,y,r,col,w=1.8,portion=1,angle=-pi*.5){
  if(portion<=0)return;
  const c=this.c;c.beginPath();c.arc(x,y,r,angle,angle+tau*clamp(portion));c.lineWidth=w;c.strokeStyle=col;c.stroke();
 }
 glyph(name,x,y,size=20,col=white,weight=1.75,fill=false){
  const c=this.c,i=icons[name];if(!i)return;
  c.save();c.translate(x-size*.5,y-size*.5);c.scale(size/24,size/24);
  c.lineCap='round';c.lineJoin='round';
  c.lineWidth=weight+2.13;c.strokeStyle='#06101b94';c.stroke(i);
  c.lineWidth=weight;c.strokeStyle=col;c.stroke(i);
  if(fill){c.fillStyle=col;c.fill(i)}
  c.restore();
 }
 key(k,x,y,col=white,size=12){
  const c=this.c;
  c.save();c.font='700 '+size+'px '+mixed;
  const w=Math.max(17,c.measureText(k).width+10);
  c.beginPath();c.roundRect(x-w*.5,y-9.5,w,19,3);
  c.fillStyle='#08121a57';c.fill();c.lineWidth=1.07;c.strokeStyle=col;c.stroke();
  this.text(k,x,y+.65,size,col,'center',700);c.restore();
  return w;
 }
 boundLabel(g,code,x,y,title,size,color=white,col=white){
  const w=this.key(bound(g,code),x,y,col);
  this.label(title,x+w*.5+7,y+1,size,color);
 }
 ribbon(x,y,w,h,opacity=.66){
  const c=this.c,g=c.createLinearGradient(x-w*.5,0,x+w*.5,0);
  g.addColorStop(0,'#09162100');g.addColorStop(.21,'#09162186');
  g.addColorStop(.5,'#091621ad');g.addColorStop(.79,'#09162186');g.addColorStop(1,'#09162100');
  const before=c.globalAlpha;c.globalAlpha*=opacity;this.rect(x-w*.5,y-h*.5,w,h,g);c.globalAlpha=before;
 }
 timeSync(g){
  const first=this.game!==g||g.time<this.lastTime-.1;
  if(first){this.clear();this.game=g}
  this.lastTime=g.time;
  const posture=g.mobility?.climbing||g.presentClimb?(g.mobility.kind==='vault'?6:5):g.prone>.31?4:g.slide>0?3:g.crouch>.46?2:g.sprinting?1:0;
  if(posture!==this.lastStance){
   this.lastStance=posture;this.stanceUntil=g.time+1.38;
  }
  const mode=g.car?'car':g.drone?'drone':g.melee?.active?'melee'+g.melee.id:'gun'+g.index;
  if(mode!==this.lastMode){
   this.lastMode=mode;this.modeUntil=g.time+3.44;
  }
  if(this.lastZoom!==g.lowZoom||!!this.zooming!==(g.ads>.78)){
   this.zoomUntil=g.time+1.86;this.lastZoom=g.lowZoom;this.zooming=g.ads>.78;
  }
  if(this.lastQuality!==g.screen.quality){
   if(!first)this.qualityUntil=g.time+2.5;
   this.lastQuality=g.screen.quality;
  }
 }

 rebuild(g){
  const f=g.field;
  this.field=f;this.rev=f.revision;
  const c=this.map.getContext('2d'),b=f.bound,S=this.map.width,s=S/(b*2);
  c.clearRect(0,0,S,S);
  c.fillStyle='#152b37';c.fillRect(0,0,S,S);
  const jungle=f.theme==='jungle'||g.map===6;
  if(jungle){c.fillStyle='#1c3834';c.fillRect(0,0,S,S)}
  // Major squares support distance estimates. The centre grid lines are
  // stronger; minor lines remain quiet behind points of interest.
  for(let i=0;i<=24;i++){
   c.fillStyle=i===12?'#ebfafc2e':i%4?'#d8eaf00e':'#e4f9fa22';
   c.fillRect(0,i*S/24,S,1.4);c.fillRect(i*S/24,0,1.4,S);
  }
  for(let j=0;j<2;j++){
   for(const box of f.boxes){
    if(box.dead||box.y1<.41)continue;
    const x=(box.x0+b)*s,z=(box.z0+b)*s,w=(box.x1-box.x0)*s,h=(box.z1-box.z0)*s;
    c.fillStyle=!j?'#071721':box.y0>2.2?'#516570':box.y1>2?'#a5b6b9':'#617881';
    c.fillRect(x+(j?0:3),z+(j?0:3),Math.max(1.56,w),Math.max(1.56,h));
   }
  }
  c.lineWidth=3;c.strokeStyle='#cbdae373';c.strokeRect(1,1,S-2,S-2);
 }
 radar(g,x,y,size,big=false){
  if(!big&&g.rules?.radar===false)return;
  if(this.field!==g.field||this.rev!==g.field.revision)this.rebuild(g);
  const c=this.c,b=g.field.bound,s=big?size/(b*2):size/75,p=g.drone?.pos||g.pos;
  const r=size*.5,cx=x+r,cy=y+r,range=big?1e4:(r+16)/s;
  const baseAlpha=c.globalAlpha;
  c.save();c.translate(cx,cy);
  if(!big){
   this.ring(0,0,r+2.4,'#0815228c',2.1);
   this.ring(0,0,r+2.4,'#d8f5f8ad',.94);
   this.ring(0,0,r+4.6,teal,1.4,.075,-pi*.575);
  }
  c.save();c.beginPath();if(big)c.rect(-r,-r,size,size);else c.arc(0,0,r,0,tau);c.clip();
  this.rect(-r,-r,size,size,big?'#0e1b26':'#0a17235f');
  if(!big&&(Math.abs(p.x)+range>b||Math.abs(p.z)+range>b)){
   c.save();c.beginPath();
   c.rect(-r,-r,size,size);c.rect((-b-p.x)*s,(-b-p.z)*s,b*2*s,b*2*s);
   c.clip('evenodd');
   c.beginPath();
   for(let j=-size;j<size;j+=7.2){c.moveTo(j-r,r);c.lineTo(j+r,-r)}
   c.strokeStyle='#d7e9ee38';c.lineWidth=1.08;c.stroke();c.restore();
  }
  c.translate(big?0:-p.x*s,big?0:-p.z*s);
  c.globalAlpha=baseAlpha*(big?.94:.732);
  c.drawImage(this.map,-b*s,-b*s,2*b*s,2*b*s);
  c.globalAlpha=baseAlpha;
  const visible=pos=>Math.abs(pos.x-p.x)<range&&Math.abs(pos.z-p.z)<range;
  const marker=(o,name,color)=>{
   if(!o?.pos||!visible(o.pos))return;
   const x=o.pos.x*s,y=o.pos.z*s;
   this.diamond(x,y,big?13:8,'#0c1d28d9',color);this.text(name,x,y+.2,big?14:10.7,color,'center',750);
  };
  for(const cloud of g.smoke?.fields||[])if(visible(cloud.center))this.dot(cloud.center.x*s,cloud.center.z*s,cloud.r*s,'#c5dfe161');
  for(const box of g.supplies)if(!box.used&&visible(box.pos)){
   if(big)this.glyph('crate',box.pos.x*s,box.pos.z*s,16,blue,2);
   else this.rect(box.pos.x*s-2,box.pos.z*s-2,4,4,'#a0d9ffcc');
  }
  for(const car of g.fleet.cars)if(!car.dead&&!car.exploded&&car!==g.car&&visible(car.pos)){
   this.glyph(car.kind===2?'rotor':'car',car.pos.x*s,car.pos.z*s,big?18:11,'#ebf4fae3',big?2:2.39);
  }
  if(g.mode!==1)for(const o of g.sites)if(o.alive){
   const active=g.mode===8&&g.director.zone===o.id||g.op?.target===o.id;
   if(active)this.ring(o.pos.x*s,o.pos.z*s,big?19:10.4,'#ffc57f94',1.43);
   marker(o,labels[o.id],g.mode===7&&o.id===g.op?.armed?alert:o.used?teal:amber);
  }
  if(g.mode===0||g.mode===3||g.mode===6)marker(g.exit,'↑',g.stats.intel>=2||g.op?.target===-1?teal:'#8aada4');
  if(g.mine)marker(g.mine,'5',amber);
  if(g.rules?.radar!==false){
   for(const e of g.director.units){
    if(e.hp<=0||!visible(e.pos)||g.smoke?.obscures?.(g.camera.position,e))continue;
    if(e.spot>0||g.mode===1||g.mode===3||g.mode===2&&g.director.alive<=2){
     const x=e.pos.x*s,y=e.pos.z*s;
     if(e.zombie&&e.variant===2)this.ring(x,y,big?10:6.2,alert,1.1);
     this.diamond(x,y,big?5.7:3.83,alert,'#3e2c31');
    }
   }
  }
  for(const m of g.director.allies||[])if(m.hp>0&&visible(m.pos)){
   this.dot(m.pos.x*s,m.pos.z*s,big?5:3.4,blue);
  }
  if(g.drone)marker(g,'P',blue);
  c.translate(p.x*s,p.z*s);c.rotate(-g.yaw);
  const reach=big?62:r*.78;
  const gr=c.createRadialGradient(0,0,0,0,0,reach);
  gr.addColorStop(0,'#a7ffdd9b');gr.addColorStop(1,'#8dffeb0b');
  c.fillStyle=gr;c.beginPath();c.moveTo(0,0);c.arc(0,0,reach,-2.27,-.87);c.closePath();c.fill();
  c.beginPath();c.moveTo(0,-9);c.lineTo(6.47,7);c.lineTo(0,4);c.lineTo(-6.47,7);c.closePath();
  c.fillStyle='#ebfffa';c.strokeStyle='#112f3c';c.lineWidth=2.8;c.stroke();c.fill();
  this.dot(0,.9,1.8,teal);
  c.restore();
  if(!big){
   c.beginPath();
   for(let i=1;i<32;i++){
    const a=i*tau/32;
    const length=i%8===0?6.8:i%4===0?4.47:2.8;
    c.moveTo(Math.sin(a)*(r-1),-Math.cos(a)*(r-1));
    c.lineTo(Math.sin(a)*(r-length),-Math.cos(a)*(r-length));
   }
   c.strokeStyle='#c9e5ea94';c.lineWidth=1;c.stroke();
   this.label('N',0,-r+11,11.1,white,'center',800,condensed);
   if(g.echo?.ttl>0)this.ring(0,0,r+3,teal,1.7,g.echo.ttl/5);
  }else{
   c.strokeStyle='#d8f5fb7b';c.lineWidth=1;c.strokeRect(-r,-r,size,size);
   for(let i=0;i<8;i++){
    const z=-r+size*(i+.5)/8;
    this.text(String.fromCharCode(65+i),z,-r-11,11,dim,'center',650);
    this.text(i+1,-r-12,z,11,dim,'center',650);
   }
   this.label('N',r-14,-r+17,13,white,'center',820);
  }
  c.restore();
 }
 compass(g){
  const c=this.c,heading=((-g.yaw*deg)%360+360)%360,cx=this.w*.5;
  const opacity=c.globalAlpha;
  c.save();c.translate(cx,24);
  const nearest=Math.round(heading/5);
  for(let i=nearest-13;i<=nearest+13;i++){
   const d=i*5,x=(d-heading)*3.02,k=(d+720)%360,major=k%45===0;
   if(Math.abs(x)<24)continue;
   c.globalAlpha=opacity*fade(Math.abs(x),204,111);
   this.line(x,0,x,major?8:k%15===0?6:3,'#071a2584',2.9);
   this.line(x,0,x,major?8:k%15===0?6:3,major?white:'#f5fcffe5',1.23);
   if(major||k%15===0)this.label(major?headings[k/45]:k,x,17.6,major?13:11.1,major?white:'#f4f8fbdc','center',650);
  }
  c.globalAlpha=opacity;
  this.number(String(Math.round(heading)%360).padStart(3,'0')+'°',0,4.6,15.9,white,'center');
  c.beginPath();c.moveTo(-4.7,15.2);c.lineTo(0,20.1);c.lineTo(4.7,15.2);this.outline(amber,2.05);
  c.restore();
 }
 objective(g){
  const d=g.director,s=g.stats;
  if(g.op)return g.op.instruction();
  if(g.mode===0)return s.intel>=2?'前往撤离信标':'截取数据   '+s.intel+' / 2';
  if(g.mode===1)return '清剿守军   '+d.alive;
  if(g.mode===2)return d.defend?'第 '+d.wave+' 波    中继 '+Math.max(0,Math.ceil(d.health))+'%':'前往 A 点启动中继';
  if(g.mode===3)return '自由训练';
  if(g.mode===5)return d.wave?'第 '+d.wave+' / 8 波    剩余 '+(d.horde?.pending??0):'准备迎战';
  if(g.squad)return g.mode===8?'热点争夺':'团队竞技';
  return modes[g.mode]?.name||'';
 }
 drawNavigation(g,quiet){
  const c=this.c,p=g.profile,hasRadar=g.rules?.radar!==false;
  const w=this.w,right=w-27;
  const training=g.mode===3&&!g.car&&!g.drone;
  const initial=g.intro>0&&p.hints&&!g.msgTime&&!g.squad&&!g.drone;
  const t=timer(g),urgent=t>0&&t-g.time<31;
  if(quiet>.989){
   // Keep the sight picture clear; only a critical round timer or the
   // explicitly requested performance counter remain in the upper corners.
   if(urgent)this.number(clockText(g),right,34.75,17.4,alert,'right');
   if(p.showFps)this.label(Math.max(0,Math.round(g.screen.fps||0))+' FPS',right,urgent?57:32,12,dim,'right',600,condensed);
   if(g.feed?.length)g.impacts.drawFeed(this,right);
   return;
  }
  c.save();c.globalAlpha=1-quiet;
  if(hasRadar)this.radar(g,26,26,118);
  const x=hasRadar?163:28;
  const caption=g.squad||training?g.field.name:g.mode===6?g.op?.story?.title:modes[g.mode]?.name;
  this.label(caption||g.field.name,x,35,12.4,dim);
  this.glyph('target',x+7.7,58,15.4,amber,2.05);
  this.label(this.objective(g),x+22,58.5,14.75,white,'left',700);
  if(training&&p.hints){
   this.boundLabel(g,'F2',x+11,86,'训练武器库',12.4,dim);
  }else if(initial&&hasRadar){
   this.label(bound(g,'KeyM')+'  战术地图',x,83.5,11.7,dim);
  }
  if(g.mode===0&&g.stats.intel<2){
   for(let j=0;j<2;j++)this.rect(x+22+j*38,71.6,34,2.05,j<g.stats.intel?teal:'#f2f6f287');
  }
  const duty=g.duty;
  if(!g.remote&&duty?.enabled&&duty.start<duty.spec.goal){
   const {spec,value}=duty,progress=dutyText(spec,value),ink=duty.complete?amber:teal;
   this.glyph('shield',x+7.7,106,15.4,ink,2.05);
   this.label(spec.name,x+22,106,12.7,white);
   this.label(duty.complete?'待结算':progress,x+180,106,12.4,ink,'right');
   this.rect(x+22,117.5,158,2.5,hair);
   this.rect(x+22,117.5,158*ratio(value,spec.goal),2.5,ink);
  }
  const timed=clockText(g);
  this.glyph('watch',right-60,34,15.8,urgent?alert:dim,1.98);
  this.number(timed,right,34.75,17.4,urgent?alert:white,'right');
  this.line(right-79,27,right-79,42,'#e6f2f587',1.12);
  this.glyph('sight',right-110-8.4*String(g.stats.kills).length,34.5,17.7,white,1.96);
  this.number(g.stats.kills,right-91,34.7,17,white,'right');
  if(p.showFps){
   this.label(Math.max(0,Math.round(g.screen.fps||0))+' FPS',right,57.7,12,g.screen.fps&&g.screen.fps<34?amber:dim,'right',640,condensed);
   if(g.time<this.qualityUntil)this.label((g.screen.grade?.name||'')+'  '+g.screen.width+' × '+g.screen.height,right-57,57.7,11.6,dim,'right');
  }
  c.restore();
  c.save();c.globalAlpha=1-quiet;this.compass(g);c.restore();
  if(g.feed?.length)g.impacts.drawFeed(this,right);
 }

 markers(g){
  const c=this.c,w=this.w,h=this.h,cx=w/2,cy=h/2;
  const d=g.director,hidden=g.ads>.16||g.inspect||g.mobility?.climbing;
  const mark=(pos,offset,label,col,distance=true,edge=false)=>{
   if(!pos||distance&&hidden&&!g.drone)return;
   const range=g.camera.position.distanceTo(pos);
   if(range<2&&!edge)return;
   if(!distance&&g.smoke.blocks(g.camera.position,pos))return;
   projected.copy(pos);projected.y+=offset;projected.project(g.camera);
   let x=cx*(1+projected.x),y=cy*(1-projected.y);
   const off=projected.z>1||projected.z< -1||x<23||x>w-23||y<78||y>h-119;
   if(off){
    if(!edge)return;
    const turn=Math.atan2(pos.x-g.camera.position.x,g.camera.position.z-pos.z)+g.yaw;
    const side=Math.sin(turn)>=0?1:-1;
    x=side===1?w-38:38;y=cy+31;
    c.beginPath();c.moveTo(x+15*side,y-5);c.lineTo(x+20*side,y);c.lineTo(x+15*side,y+5);
    this.outline(col,1.65);
   }
   if(!distance){
    if(Math.abs(x-cx)<22&&Math.abs(y-cy)<24)y=cy-30;
    this.diamond(x,y,4.4,col,'#68271b');return;
   }
   if(Math.abs(x-cx)<63&&Math.abs(y-cy)<62)y=cy-67;
   const r=range>60?9.5:11.66;
   this.diamond(x,y,r+1.1,'#0a1c27a0','#0c182799');
   this.diamond(x,y,r,'#0b1d281b',col);this.text(label,x,y+.4,range>60?11.3:13,col,'center',810);
   this.number(Math.round(range)+' m',x,y+r+10.4,11.6,white,'center');
  };
  if(g.mode===0&&g.stats.intel>=2)mark(g.exit.pos,3.12,'↑',teal,true,true);
  else if(g.mode===0||g.mode===2)for(const a of g.sites)if(a.alive&&(!a.used||g.mode===2))mark(a.pos,2.76,labels[a.id],amber,true,g.mode===2);
  if(g.mode===6){
   if(g.op.target===-1)mark(g.exit.pos,3.12,'↑',teal,true,true);
   else mark(g.sites[g.op.target].pos,2.84,labels[g.op.target],amber,true,true);
  }
  if(g.mode===7)for(let n=0;n<2;n++)if(g.op.armed===-1||g.op.armed===n)mark(g.sites[n].pos,2.84,labels[n],g.op.armed===n?alert:amber,true,g.op.armed===n);
  if(g.mode===8)mark(g.sites[d.zone].pos,3.15,labels[d.zone],amber,true,true);
  if(g.drone)mark(g.pos,2.15,'P',teal);
  if(g.mode===3&&g.intro>0&&g.profile.hints)mark(g.sites[0].pos,2.67,'A',amber);
  for(const e of d.units){
   if(e.hp>0&&!g.smoke?.obscures?.(g.camera.position,e)&&(g.mode===5&&d.alive<4||e.spot>2.1||g.drone&&e.spot>0||g.mode===1&&d.alive<4)){
    mark(e.pos,e.zombie?[2.04,1.87,2.55][e.variant]:2.12,'',alert,false);
   }
  }
  for(const enemy of d.units)if((enemy===g.cursor?.target||g.time<enemy.feedbackUntil)&&!g.smoke?.obscures?.(g.camera.position,enemy)&&!g.smoke.blocks(g.camera.position,enemy.pos))g.impacts.drawBar(this,enemy);
  if(g.mine)mark(g.mine.pos,.39,'5',amber);
  if(g.squad)for(const mate of d.allies||[]){
   if(mate.hp<=0||g.smoke?.obscures?.(g.camera.position,mate))continue;
   projected.copy(mate.headAnchor||mate.pos);projected.y+=mate.headAnchor ? .465 : 2.117;projected.project(g.camera);
   if(projected.z<0||projected.z>1||Math.abs(projected.y)>1||Math.abs(projected.x)>1)continue;
   const x=cx*(1+projected.x),y=cy*(1-projected.y);
   if(Math.abs(x-cx)<27&&Math.abs(y-cy)<25)continue;
   c.beginPath();c.moveTo(x-4.7,y);c.lineTo(x,y+3.8);c.lineTo(x+4.7,y);
   this.outline(blue,2.1);
  }
 }
 cross(g){
  const cx=this.w/2,cy=this.h/2,c=this.c;
  c.save();c.translate(cx,cy);c.lineCap='butt';
  if(g.ads<.72&&!g.mobility?.climbing&&!g.sprinting&&!g.heal&&!g.reload&&!g.inspect){
   const size=g.melee?.active?3.6+Math.sin(g.melee.progress*pi)*5:5.5+(g.recoil+g.bloom)*8+(g.gun.base===3?12:0)+(g.state.speed||0)*3;
   const bladeLength=g.melee?.active?3.1:7.6;
   const hit=clamp((g.impacts.lastHit+.15-g.time)*8.3);
   c.globalAlpha=(1-g.ads)*(1-.59*hit);
   c.beginPath();
   for(let j=0;j<4;j++){c.moveTo(0,size);c.lineTo(0,size+bladeLength);c.rotate(pi/2)}
   c.lineWidth=2.73;c.strokeStyle='#081116aa';c.stroke();
   c.lineWidth=1.32;c.strokeStyle=white;c.stroke();
   c.globalAlpha=1-g.ads;
   this.dot(0,0,1.64,'#081116b9');this.dot(0,0,1.06,white);c.globalAlpha=1;
  }
  if(g.hurtTime>0&&g.hurtDir!==null){
   c.save();c.rotate((g.hurtDir||0)+g.yaw);
   const pulse=clamp(g.hurtTime/.42),r=88+7*(1-pulse);
   c.globalAlpha=clamp(pulse*1.68);
   c.beginPath();c.arc(0,0,r,-pi*.581,-pi*.419);
   c.strokeStyle='#510f1bb3';c.lineWidth=4.2;c.stroke();
   c.strokeStyle='#ff4044';c.lineWidth=2.6;c.stroke();
   c.fillStyle='#ff6a5a';c.beginPath();c.moveTo(-4.6,-r-4.1);c.lineTo(0,-r-9.2);c.lineTo(4.6,-r-4.1);c.closePath();c.fill();
   c.globalAlpha*=.62;c.strokeStyle='#ff5948';c.lineWidth=1.08;
   c.beginPath();c.arc(0,0,r-3.4,-pi*.62,-pi*.38);c.stroke();c.restore();
  }
  c.restore();
 }

 vitals(g,quiet){
  const c=this.c,x=28,y=this.h-41;
  const car=g.car,health=car?ratio(car.hp,car.maxHp):ratio(g.hp,g.maxHp||100);
  const armor=!car&&g.maxArmor>0?ratio(g.armor,g.maxArmor):0;
  const hurt=health<.3,lifeColor=hurt?alert:white;
  const rail=171;
  c.save();c.globalAlpha=hurt||g.hurtTime>0?1:1-.45*quiet;
  this.glyph(car?car.kind===2?'rotor':'car':'health',x+10,y-16,car?22:18.6,lifeColor,1.25,!car);
  const hp=car?Math.ceil(car.hp):Math.max(0,Math.ceil(g.hp));
  this.number(hp,x+26,y-15,28.4,lifeColor);
  if(!car&&g.maxHp!==100&&g.maxHp>0)this.number('/ '+g.maxHp,x+79,y-12,12.5,dim);
  if(car)this.label('耐久',x+rail,y-13,13,dim,'right');
  else if(g.maxArmor>0){
   this.glyph('shield',x+rail-43,y-14.5,17.2,blue,1.95);
   this.number(Math.max(0,Math.ceil(g.armor)),x+rail,y-13.6,18,blue,'right');
  }
  if(g.drone)this.label('本体',x,y-46,12,teal);
  this.rect(x-1,y+4,rail+2,8,'#07111b95');
  this.rect(x,y+5,rail,6,'#b4c2c647');
  this.rect(x,y+5,rail*health,6,lifeColor);
  for(let j=1;j<4;j++)this.rect(x+rail*j*.25,y+5,1.7,6,'#142431ae');
  if(!car&&g.maxArmor>0){
   this.rect(x-1,y-1.6,rail+2,4.7,'#06141d85');
   this.rect(x,y-.84,rail*armor,2.9,blue);
  }
  if(!car&&!g.drone){
   const posture=this.lastStance;
   const showPose=posture===4||posture>0&&g.time<this.stanceUntil;
   if(showPose){
    const color=posture>=4?teal:dim;
    const glyph=posture===4?'prone':posture>=5?'climb':posture===1?'running':'crouch';
    this.glyph(glyph,x+10,y-52,19,color);
    this.label(stanceKeys[posture],x+25,y-51,12.4,color);
    if(posture===4&&g.profile.hints&&g.time<this.stanceUntil){
     this.boundLabel(g,'KeyZ',x+78,y-52,'起身',12);
    }
   }else if(hurt&&g.meds&&!g.heal&&g.profile.hints){
    this.boundLabel(g,'KeyG',x+9,y-52,'使用医疗包',13);
   }else if(g.protection>0){
    this.glyph('shield',x+8,y-52,17,teal);
    this.label('保护中  '+g.protection.toFixed(1)+' s',x+24,y-51,12.2,teal);
   }
   if(!quiet&&g.profile.hints&&!g.remote){
    this.line(x+188,y-18,x+188,y+9,'#cbdadc88',1.03);
    this.glyph('backpack',x+211,y-12,21,white);
    this.label(bound(g,'F4'),x+211,y+8,11.4,dim,'center',570,condensed);
   }
  }
  c.restore();
 }
 gadgets(g,quiet){
  if(g.remote||g.car||g.drone||quiet>=.98||g.mobility?.climbing)return;
  const c=this.c,cx=this.w*.5,h=this.h,echo=g.echo;
  const numbers=[g.grenades,g.mine?'引爆':g.charges,g.smokes,g.droneCD?Math.ceil(g.droneCD)+'s':'',g.meds,
   echo.ttl>0?echo.ttl.toFixed(1)+'s':echo.charge>=.999?'':Math.floor(echo.charge*100)+'%'];
  c.save();c.globalAlpha=1-quiet;
  const y=h-(g.profile.hints?52:41),pitch=57.8;
  const left=cx-(g.skill?3.18:2.5)*pitch;
  for(let j=0;j<6;j++){
   const x=left+j*pitch,number=numbers[j];
   const ready=j===3&&!g.droneCD||j===5&&(echo.ttl>0||echo.charge>=.999);
   const disabled=number===0;
   const color=ready?teal:g.mine&&j===1?amber:disabled?'#d4dbe2aa':white;
   const xx=x-(number===''?0:9);
   this.glyph(equipIcons[j],xx,y,21.5,color,1.89);
   if(j===5)this.ring(xx,y,13.8,color,1.37,echo.ttl>0?echo.ttl/5:echo.charge);
   if(j===3&&!g.droneCD)this.dot(xx+11,y-8,2.07,teal);
   if(number!=='')this.label(number,x+9,y+1,typeof number==='number'?16.8:11.9,color,'center',720);
   if(g.profile.hints)this.label(bound(g,equipKeys[j]),x,y+21,11.7,disabled?mist:dim,'center');
   if(j===2)this.line(x+pitch*.5,y-8,x+pitch*.5,y+9,'#d5dfe297',1);
  }
  if(g.skill?.spec){
   const a=g.skill,s=a.spec,x=left+6.17*pitch,live=a.ttl>0,ready=a.ready;
   const empty=a.depleted&&!live;
   const color=ready||live?s.color:empty?amber:dim,remaining=live?a.ttl:a.cd;
   this.line(x-36,y-8,x-36,y+9,'#d5dfe297',1);
   this.ring(x,y,14.75,'#1524318c',3.4);
   this.ring(x,y,14.75,color,live?2.45:1.75,live?a.ttl/s.duration:a.charge);
   this.label(ready||live?s.icon:empty?'空':Math.ceil(a.cd),x,y+.35,ready||live?13.1:12.2,color,'center',730);
   if(s.uses)this.label(a.maxUses?'×'+a.uses:'∞',x+14,y-15,11.4,color,'left',710);
   if(g.profile.hints)this.label(bound(g,'KeyX'),x,y+21,11.7,dim,'center');
   if(ready&&g.profile.hints||live||empty){
    const detail=live?a.detail+'  '+remaining.toFixed(1)+'s':empty?'需补给'+(a.cd>0?' · '+Math.ceil(a.cd)+'s':''):s.name;
    this.label(detail,x+21,y,12.3,color,'left',660)
   }
  }
  c.restore();
 }
 weapon(g,quiet){
  const c=this.c,x=this.w-27,y=this.h-49,hints=g.profile.hints;
  c.save();c.globalAlpha=1-.39*quiet;
  if(g.car){
   const car=g.car,i=g.fleet.cars.indexOf(car),air=i===2;
   this.glyph(air?'rotor':'car',x-211,y-5,24,teal);
   this.label(vehicles[i]||'载具',x-192,y-5,16,white);
   this.number(Math.round(Math.abs(car.speed||0)*3.6),x-46,y-7,30,white,'right');
   this.label('km/h',x,y-2,13,dim,'right',600,condensed);
   this.label(air?'飞行模式':['慢速','标准','运动'][g.profile.driveMode]+'   '+(car.gear<0?'R':car.gear||'N')+' 挡',x-192,y+18,12.5,teal);
   this.label(bound(g,'KeyF')+'   离开载具',x,y+18,12.6,white,'right');
  }else if(g.drone){
   this.glyph('drone',x-160,y-11,25,teal);
   this.label('侦察机',x-139,y-9,16,white);
   this.number(Math.ceil(g.drone.life)+' s',x,y-10,25,teal,'right');
   this.rect(x-171,y+11,171,3,'#d2eaec4b');this.rect(x-171,y+11,171*ratio(g.drone.life,g.drone.duration),3,teal);
   this.label('投弹  '+g.drone.bomb,x-170,y-39,12.7,white);this.label(bound(g,'KeyT')+'   返回',x,y-39,12.7,teal,'right');
  }else if(g.melee?.active){
   const m=g.melee,a=m.spec;
   this.glyph(bladeIcons[m.id]||'knife',x-146,y-5,28,white,1.93);
   this.label(a.name,x-120,y-6,19.6,white,'left',735);
   if(hints)this.key(bound(g,m.id===0?'Digit3':'KeyV'),x-15,y-6,dim,11.5);
   this.rect(x-156,y+14,156,2.2,'#c6d2db6c');
   this.rect(x-156,y+14,156*(m.busy?m.progress:1),2.2,m.busy?amber:teal);
   if(m.busy)this.label(m.heavy?'重击':'轻击',x,y-32,12.4,amber,'right');
  }else{
   const w=g.gun,load=g.ammo,n=Math.max(0,load.ammo),fraction=ratio(n,w.mag);
   const danger=n<1?alert:fraction<=.25?amber:white;
   const capacity=g.rules?.supplies===0?'∞':load.stock;
   const mode=gunMode(w,load);
   const silhouette=gunImage(g.index);
   const left=x-223;
   let nameX=left;
    if(hints)nameX+=16+this.key(bound(g,g.slot<2?'Digit'+(g.slot+1):'F2'),left+9,y-26.5,dim,11.7)*.5;
    this.label(w.name,nameX,y-26.5,15.4,white,'left',710,condensed);
   this.label(mode,x,y-26.5,12.4,dim,'right',605);
   if(silhouette){
    c.save();c.shadowColor='#09161cc7';c.shadowBlur=2.8*this.px;c.shadowOffsetY=this.px;
    c.drawImage(silhouette,left,y-12,101,35);c.restore();
   }
   const stock=String(capacity);
   const slot=stock.length>=4?57:stock==='∞'?42:49;
   this.number(pad(n),x-slot-7,y+5,35.8,danger,'right');
   this.line(x-slot+1,y-4,x-slot-4,y+15,'#d8eaf1c2',1.45);
   this.number(stock,x,y+8,stock==='∞'?24:17.5,load.stock||capacity==='∞'?dim:alert,'right');
   this.rect(left,y+24,223,3.2,'#0d1b249a');this.rect(left,y+24,223*fraction,2.4,fraction<=.25?danger:amber);
  }
  c.restore();
 }

 teamStatus(g,quiet){
  if(!g.squad)return;
  const c=this.c,d=g.director,cx=this.w*.5;
  const cap=Math.max(1,d.cap||1);
  const r=clamp(Math.floor(d.points[0]),0,cap),b=clamp(Math.floor(d.points[1]),0,cap);
  c.save();c.globalAlpha=1-.59*quiet;
  const y=72;
  this.number(b,cx-62,y,23.5,blue,'right');this.number(r,cx+62,y,23.5,alert);
  this.label(g.mode===8?'热点  '+labels[d.zone]:'目标  '+cap,cx,y,13,white,'center',650);
  this.line(cx-112,y+15,cx-5,y+15,hair,3.5);this.line(cx+112,y+15,cx+5,y+15,hair,3.5);
  this.line(cx-112,y+15,cx-112+107*b/cap,y+15,blue,2.6);
  this.line(cx+112,y+15,cx+112-107*r/cap,y+15,alert,2.6);
  if(g.mode===8){
   const color=d.contested?amber:d.zoneTeam===1?blue:d.zoneTeam===0?alert:white;
   const status=d.contested?'争夺中':d.zoneTeam<0?'待占领':d.zoneTeam?'蓝队控制':'红队控制';
   this.label(status+'   '+Math.max(0,Math.ceil(d.zoneIn))+' s',cx,y+31,12.4,color,'center');
  }
  c.restore();
 }
 survival(g,quiet){
  const d=g.director,z=d.horde,cx=this.w*.5,cy=this.h*.5,c=this.c;
  if(!z)return;
  if(!z.active&&d.wave){
   const y=cy-133;
   this.ribbon(cx,y,592,83,.85);
   this.label('波次补给    '+Math.max(0,Math.ceil(z.next-g.time))+' s',cx,y-23,16.5,teal,'center');
   if(z.picked)this.label('强化已装载',cx,y+5,15,white,'center');
   else{
    this.boundLabel(g,'F2',cx-53,y+4,'选择本波强化',13.5,white,amber);
   }
   this.label('火力 '+z.upgrades[0]+'     护甲 '+z.upgrades[1]+'     后勤 '+z.upgrades[2],cx,y+28,11.5,dim,'center');
  }
  const boss=d.units.find(e=>e.variant===2&&e.hp>0);
  if(z.active&&boss&&g.rules?.bars!==false){
   c.save();c.globalAlpha=1-.55*quiet;
   this.label('巨魁',cx-105,76,13,white);this.number(Math.ceil(boss.hp),cx+105,76,14,alert,'right');
   this.line(cx-105,89,cx+105,89,hair,5);this.rect(cx-105,87,210*ratio(boss.hp,boss.maxHp),3.4,alert);
   c.restore();
  }
 }
 announcements(g,quiet){
  const c=this.c,cx=this.w*.5,h=this.h,mode=g.mode;
  if(g.msgTime>0&&g.message){
   const y=g.squad?mode===8?138:114:mode===5?119:83;
   c.save();c.globalAlpha=clamp(g.msgTime*4.6);
   c.font='650 14.2px '+mixed;
   const message=keyText(g.profile,g.message);
   const width=Math.max(215,Math.min(this.w*.7,c.measureText(message).width+113));
   this.ribbon(cx,y,width,28,.57);
   this.label(message,cx,y+.7,14.2,amber,'center');
   c.restore();
  }else if(g.profile.hints&&g.intro>0&&!g.squad&&!g.car&&!g.drone&&mode!==3&&mode!==6&&mode!==5&&!quiet&&!g.melee?.active){
   c.save();c.globalAlpha=clamp(g.intro-1.8)*clamp(1-(g.state.speed||0)*1.2);
   this.label(keyText(g.profile,modes[mode].desc),cx,79,13.5,white,'center',580);
   c.restore();
  }
  if(mode===6&&g.op.voice>0){
   c.save();c.globalAlpha=clamp(g.op.voice*4);
   const line=g.op.line||'';
   c.font='600 14px '+mixed;
   const wid=c.measureText(line).width;
   const y=h-138;
   this.ribbon(cx,y,wid+225,33,.94);
   this.label(g.op.story.call,cx-wid*.5+7,y+.5,14,amber,'right');
   this.line(cx-wid*.5+16,y-7,cx-wid*.5+16,y+7,'#e1edf4aa',1);
   this.label(line,cx-wid*.5+27,y+.5,14,white);
   c.restore();
  }
  if(mode===7&&g.op.defuse>0){
   const y=g.msgTime>0?114:77;
   this.label('守军正在拆除装置',cx,y,14.5,alert,'center');
   this.rect(cx-82,y+14,164,3,hair);this.rect(cx-82,y+14,164*clamp(g.op.defuse/5),3,alert);
  }
 }
 optic(g){
  if(g.car||g.drone||g.melee?.active||!g.gun.magnified||g.ads<.8)return;
  const c=this.c,cx=this.w*.5,cy=this.h*.5;
  const magnification=Math.tan(g.profile.fov*pi/360)/Math.tan(Math.max(1,g.scopeFov)*pi/360);
  const x=cx+Math.min(this.w*.345,this.h*.492),y=cy+this.h*.232;
  const shown=g.profile.hints&&g.time<this.zoomUntil;
  c.save();c.globalAlpha=fade(g.ads,.8,.99);
  this.number(magnification.toFixed(1)+'×',x,y,19,white,'center');
  if(shown){
   this.boundLabel(g,'KeyY',x-20,y+26,'变倍',12.5,dim,dim);
  }
  if(g.steady||g.recoverBreath||shown){
   const caption=g.recoverBreath?'恢复呼吸':g.steady?'屏息中':bound(g,'ShiftLeft')+'   屏息';
   const color=g.recoverBreath?amber:teal;
   this.label(caption,x,y+(shown?54:29),12.4,g.steady?teal:dim,'center');
   this.rect(x-38,y+(shown?65:40),76,2.2,'#c9d9e050');
   this.rect(x-38,y+(shown?65:40),76*clamp(g.breath),2.2,color);
  }
  c.restore();
 }
 prompt(g,caption,key,color=white,progress=null,y=this.h*.5+106){
  const c=this.c,cx=this.w*.5;
  c.save();
  c.font='650 14px '+mixed;
  const w=c.measureText(caption).width;
  const keyW=key?Math.max(18,c.measureText(key).width+6):0;
  const total=w+(key?keyW+10:0);
  this.ribbon(cx,y,total+91,27,.59);
  if(key)this.key(key,cx-total*.5+keyW*.5,y+1,color);
  this.label(caption,cx+(key?keyW*.5+5:0),y+.9,14,color,'center',690);
  if(progress!==null){
   const span=Math.max(96,total+12);
   this.rect(cx-span*.5,y+14,span,3.65,hair);
   this.rect(cx-span*.5,y+14,span*clamp(progress),2.65,color);
  }
  c.restore();
 }
 hints(g,quiet){
  const cx=this.w*.5,cy=this.h*.5,c=this.c,hints=g.profile.hints;
  const melee=g.melee?.active;
  const killNotice=g.impacts.comboTime>g.time;
  const y=cy+(killNotice&&!g.action?157:105);
  if(g.lean&&Math.abs(g.lean)>.3){
   const sign=Math.sign(g.lean),x=cx+sign*46;
   c.beginPath();c.moveTo(x-sign*5.2,cy+32);c.lineTo(x,cy+27);c.lineTo(x-sign*5.2,cy+22);this.outline(white,1.63);
  }
  if(g.echo.ttl>0&&g.cursor?.box?.maxHp&&!g.cursor.box.dead&&g.cursor.dist<28&&g.rules?.destruction!==false){
   const a=g.cursor.box;
   this.label('结构强度   '+Math.ceil(a.hp/a.maxHp*100)+'%',cx,cy+46,12.4,teal,'center');
  }
  if(g.drone||g.car){
   if(!hints||g.time>=this.modeUntil)return;
   const aerial=g.drone||g.car.kind===2;
   const text=aerial?bound(g,'Space')+' 上升    '+bound(g,'KeyC')+' 下降    '+bound(g,'Mouse0')+(g.drone?' 投弹':' 开火'):
    moveKeys(g.profile)+' 驾驶    '+bound(g,'ShiftLeft')+' 刹车    '+bound(g,'KeyB')+' 驾驶模式';
   this.label(text,cx,this.h-41,13.2,white,'center');return;
  }
  if(g.mobility?.climbing||g.presentClimb){
   const t=clamp(g.climb);
   this.ring(cx,cy,15.5,'#0c1a267e',3.6);
   this.ring(cx,cy,15.5,teal,1.98,t);
   this.glyph('climb',cx,cy,16,white,2.16);
  }else if(g.extract>0)this.prompt(g,'正在撤离','',teal,g.extract/3,y);
  else if(g.heal>0)this.prompt(g,'正在治疗','',teal,1-g.heal/g.healTime,y);
  else if(g.reload>0&&!melee)this.prompt(g,'换弹中','',amber,1-g.reload/g.gun.reload,y);
  else if(g.action&&quiet<.5)this.prompt(g,g.action.text,bound(g,'KeyF'),white,null,y);
  else if(!melee&&!g.ammo.ammo){
   const spare=g.ammo.stock>0||g.rules?.supplies===0;
   this.prompt(g,spare?'换弹':'弹药耗尽，切换武器',spare?bound(g,'KeyR'):'',amber,null,y);
  }else if(g.mobility?.canClimb&&hints&&quiet<.5&&g.prone<.1){
   this.prompt(g,g.mobility.kind==='vault'?'翻越':g.mobility.height>2?'攀上  '+g.mobility.height.toFixed(1)+' m':'攀上',bound(g,'Space'),white,null,y);
  }
  if(g.remote||!hints||quiet>.33||g.mobility?.climbing||g.inspect||g.op?.voice>0)return;
  let text='';
  if(melee&&g.time<this.modeUntil&&!g.melee.busy)text=bound(g,'Mouse0')+' 轻击    '+bound(g,'Mouse2')+' 重击    '+bound(g,'KeyH')+' 检视';
  else if(g.intro>0&&!melee&&!g.msgTime&&g.state.speed<.6){
   text=g.intro>3?bound(g,'KeyC')+' 蹲下 / 冲刺时滑铲    '+bound(g,'KeyZ')+' 趴下    '+bound(g,'Space')+' 翻越    '+bound(g,'KeyF')+' 交互':
    bound(g,'KeyV')+' 近战    '+bound(g,'Digit3')+' 徒手    '+bound(g,'KeyX')+' 技能    '+bound(g,'Tab')+' 战绩';
  }
  if(text){
   const a=melee?this.modeUntil-g.time:g.intro;
   c.save();c.globalAlpha=clamp(a*3)*.935;
   this.label(text,cx,this.h-93,12.4,white,'center',580);c.restore();
  }
 }

 openMap(g){
  const {w,h}=this,cx=w*.5,cy=h*.5;
  const size=Math.min(h-149,w-350,720),x=cx-size*.5,y=cy-size*.5;
  this.rect(0,0,w,h,'#06111eac');
  this.radar(g,x,y,size,true);
  this.label(g.field.name,x,y-38,22,white,'left',700);
  this.label(g.field.subtitle||'',x+110,y-36,13.2,teal,'left',600,condensed);
  this.key(bound(g,'KeyM'),x+size-78,y-38);this.label('收起地图',x+size,y-37,13.2,white,'right');
  const points=g.sites.filter(o=>o.alive&&g.mode!==1).map(o=>labels[o.id]);
  const info=[];
  if(points.length)info.push(['target','终端 '+points.join(' / '),amber]);
  if(g.supplies.some(o=>!o.used))info.push(['crate','补给',blue]);
  if(g.fleet.cars.some(car=>!car.dead&&!car.exploded))info.push(['car','载具',white]);
  if(g.mode===0||g.mode===3||g.mode===6)info.push(['exit','撤离',teal]);
  if(g.rules?.radar!==false)info.push(['enemy','敌方',alert]);
  const dx=size/Math.max(1,info.length);
  for(let j=0;j<info.length;j++){
   const at=x+dx*(j+.5),v=y+size+28,[icon,tag,color]=info[j];
   if(icon==='target')this.diamond(at-28-7*points.length,v,6.7,color);
   else if(icon==='enemy')this.diamond(at-25,v,5.8,color);
   else this.glyph(icon,at-24,v,16,color);
   this.label(tag,at+7,v,13,white,'center');
  }
  this.label(this.objective(g),cx,y+size+52,13.5,amber,'center');
 }
 board(g){
  const {w,h,c}=this,cx=w/2,cy=h/2;
  const left=cx-402,right=cx+402,top=cy-255,bottom=top+514,d=g.director,s=g.stats;
  const skill=g.skill,me=actorNames[g.profile.actor]||'干员';
  c.save();
  const back=c.createLinearGradient(0,top-92,0,bottom+92);
  for(const [position,alpha] of [[0,'00'],[.11,'d5'],[.45,'d8'],[.89,'cf'],[1,'00']])back.addColorStop(position,'#091923'+alpha);
  this.rect(0,top-92,w,698,back);
  this.text(g.field.name+'   /   '+modes[g.mode].name,left,top+12,22,white,'left',750);
  this.dot(right-171,top+12,3.5,teal);
  this.text('实时战况',right-158,top+12,13.5,teal);
  this.text('松开 '+bound(g,'Tab')+' 收起',right,top+12,13,dim,'right');
  this.line(left,top+36,right,top+36,'#e0f3fc6e');
  this.rect(left,top+34,62,3,teal);
  if(g.squad){
   this.text('蓝队',left,top+69,15,blue);
   this.number(Math.floor(d.points[1]),left+53,top+70,34,blue);
   this.text('红队',right,top+69,15,alert,'right');
   this.number(Math.floor(d.points[0]),right-53,top+70,34,alert,'right');
   const sizes=d.roster?[d.roster.filter(p=>p.team===1).length,d.roster.filter(p=>p.team===0).length]:[d.allies.length+1,d.units.length];
   this.text(sizes.join(' 对 ')+'     /     '+clockText(g)+'     /     目标 '+d.cap,cx,top+69,15,white,'center');
  }else{
   this.text(this.objective(g),left,top+69,16.5,amber);
   this.text((timer(g)>0?'剩余时间    ':'已用时    ')+clockText(g),right,top+69,15,dim,'right');
  }
  const stats=[['击杀',s.kills],['阵亡',s.deaths],['爆头击杀',s.heads],['命中率',Math.round(s.hits/Math.max(1,s.shots)*100)+'%'],['生命',Math.ceil(g.hp||0)],['护甲',Math.ceil(g.armor||0)]];
  for(let i=0;i<stats.length;i++){
   const x=left+67+134*i;
   this.text(stats[i][0],x,top+110,12.8,dim,'center');
   this.number(stats[i][1],x,top+140,26,i===4&&g.hp<30?alert:white,'center');
   if(i)this.line(x-67,top+107,x-67,top+150,'#e6f4fc38');
  }
  this.line(left,top+169,right,top+169,'#e0f3fc45');
  if(g.squad){
   const table=(x,team)=>{
    const col=team?blue:alert,list=d.roster?d.roster.filter(p=>p.team===team):team?[{me:true,kills:s.kills,deaths:s.deaths,hp:g.hp},...d.allies]:d.units.slice();
    list.sort((a,b)=>(b.kills||0)-(a.kills||0)||(a.deaths||0)-(b.deaths||0));
    for(const [label,offset] of [['干员',10],['击杀',199],['阵亡',255],['状态',371]])this.text(label,x+offset,top+190,12.8,col,offset===10?'left':'right');
    for(let k=0;k<list.length;k++){
     const e=list[k],y=top+217+k*28,delay=e.me?g.respawn:(e.respawn||0)-(g.time-e.died);
     const call=e.me?me+'    /    我':d.roster?actorNames[e.actor]+'   /   '+e.id:(team?'蓝队':'红队')+'  '+pad((e.id??k)+1)+'    ·    '+(['突击','重装','射手'][e.variant]||'队员');
     const ink=e.me?teal:e.hp>0||d.roster?white:mist;
     if(e.me){this.rect(x,y-12,383,24,'#64f7dc22');this.rect(x,y-12,2,24,teal)}
     this.text(call,x+10,y,13.6,ink,'left',e.me?730:570);
     this.number(e.kills||0,x+199,y,15.5,ink,'right');
     this.number(e.deaths||0,x+255,y,15.5,ink,'right');
     this.text(d.roster&&!e.me?'在线':e.hp>0?'作战中':delay>0?'复活 '+delay.toFixed(1)+' s':'阵亡',x+371,y,12.6,e.hp>0||d.roster?ink:amber,'right');
    }
   };
   table(left,1);table(cx+19,0);
  }else{
   this.text('本局规则',left,top+201,15,teal);
   this.text('已搜索补给   '+s.loot,right,top+201,14,white,'right');
   const entries=Object.entries(ruleBook),rules=g.rules||defaultRoom;
   for(let i=0;i<entries.length;i++){
    const [key,[name,options,values]]=entries[i];
    const value=rules[key]??defaultRoom[key],v=values[options.indexOf(value)]||String(value);
    const x=left+Math.floor(i/5)*282,y=top+238+(i%5)*39;
    this.text(name,x,y,13.4,dim,'left',530);
    this.text(key==='time'?(timer(g)>0?clock(timer(g)):'不限时'):v,x+238,y,13.6,value===defaultRoom[key]?white:amber,'right',660);
   }
  }
  this.line(left,top+435,right,top+435,'#e0f3fc48');
  const status=g.respawn>0?'等待复活':g.drone?'侦察机控制':g.car?'驾驶载具':g.mobility?.climbing?'攀爬中':g.prone>.5?'卧姿':'步战';
  this.text(me+'   ·   '+status+'     /     '+(g.melee?.active?g.melee.spec.name:g.gun?.name||''),left,top+459,14.5,white);
  if(skill?.spec&&!g.remote){
   const stock=skill.maxUses?'  '+skill.uses+'/'+skill.maxUses+' 次':skill.spec.uses?'  不限次数':'';
   const status=skill.ttl>0?skill.detail+'   '+skill.ttl.toFixed(1)+' s':
    skill.ready?'就绪':skill.depleted?'需补给'+(skill.cd>0?' · '+Math.ceil(skill.cd)+' s':''):'冷却 '+Math.ceil(skill.cd)+' s';
   this.text(bound(g,'KeyX')+'    '+skill.spec.name+stock+'    /    '+status,right,top+459,14,skill.spec.color,'right');
  }
  const shot=g.ballistics?.report;
  if(g.mode===3&&shot?.distance){
   const material={body:'目标',wood:'木质',thinMetal:'薄金属',metal:'金属',glass:'玻璃',dirt:'土壤',concrete:'混凝土',water:'水面',supply:'补给箱',barrel:'油桶',car:'载具'};
   this.text('上次弹着   '+(material[shot.kind]||'地表')+'  '+shot.distance.toFixed(1)+' m    '+Math.round(shot.seconds*1000)+' ms    下坠 '+(shot.drop*100).toFixed(1)+' cm    穿透 '+shot.travel+' 层    动能伤害 '+Math.round(shot.power*100)+'%',left,top+491,13.2,teal);
  }else this.text(g.remote?'本机联机测试    /    服务器计分    ·    地图破坏关闭':g.profile.hints?bound(g,'KeyM')+'   战术地图        '+bound(g,'F4')+'   战术背包        '+bound(g,'F1')+'   按键说明':'',left,top+491,13.4,dim);
  if(g.profile.showFps&&!(g.mode===3&&shot?.distance))this.text((g.screen.grade?.name||'')+'   '+g.screen.width+' × '+g.screen.height+'    '+Math.round(g.screen.fps||0)+' FPS',right,top+491,13.3,dim,'right');
  if(!g.remote&&g.duty){
   const {spec,value,enabled,complete,start}=g.duty;
   const status=!enabled?'训练不计进度':complete?start===spec.goal?'已完成':'待结算  +'+spec.reward+' 行动币':dutyText(spec,value);
   this.text('专属任务    '+spec.name+'    /    '+spec.desc,left,top+523,13.6,teal);
   this.text(status,right,top+523,13.6,complete?amber:dim,'right');
  }
  c.restore();
 }
 respawning(g){
  const cx=this.w*.5,cy=this.h*.5;
  this.rect(0,0,this.w,this.h,'#07111e8d');
  this.ring(cx,cy-33,26,'#cbe8eb48',3.3);
  this.ring(cx,cy-33,26,blue,2.9,1-ratio(g.respawn,g.rules?.respawn||.85));
  this.number(g.respawn.toFixed(1),cx,cy-32,19,white,'center');
  this.label('即将复活',cx,cy+24,18,white,'center',670);
 }
 damageVignette(g){
  const {w,h,c}=this;
  const hp=g.car?1:ratio(g.hp,g.maxHp||100);
  if(hp>=.36&&!(g.hurtTime>0))return;
  const gr=c.createRadialGradient(w*.5,h*.5,h*.26,w*.5,h*.5,w*.61);
  gr.addColorStop(0,'#6d060600');
  gr.addColorStop(1,'rgba(170,25,15,'+clamp(Math.max(0,.36-hp)/.65+g.hurtTime*1.4,0,.82)+')');
  this.rect(0,0,w,h,gr);
 }
 // Prime the browser's first text/gradient pipelines behind the load screen.
 // No temporary weapon or player state is applied to the live simulation.
 async warmup(g){
  this.canvas.hidden=false;
  this.draw(g);
  this.prompt(g,'换弹',bound(g,'KeyR'),amber);
  this.prompt(g,'换弹中','',amber,.58,this.h*.5+144);
  const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  await frame();
  this.draw(g);
  // Some drivers do final work after the first composite. Wait for two
  // regular intervals without advancing the match or sending any controls.
  const start=performance.now();let last=await frame(),smooth=0;
  while(smooth<2&&last-start<380){
   const t=await frame();
   smooth=t-last<37?smooth+1:0;last=t;
  }
 }
 draw(g){
  const {w,h,c}=this;
  c.clearRect(0,0,w,h);
  this.timeSync(g);
  c.save();
  if(g.scoreboard){this.board(g);c.restore();return}
  if(g.mapOpen){this.openMap(g);c.restore();return}
  if(g.respawn>0){this.respawning(g);c.restore();return}
  const quiet=g.car||g.drone?0:Math.max(fade(g.ads,.22,.84),g.inspect?.76:0);
  this.rect(0,0,w,86,this.topShade);this.rect(0,h-103,w,103,this.baseShade);
  this.damageVignette(g);
  this.markers(g);
  this.cross(g);
  g.impacts.draw(this);
  this.drawNavigation(g,quiet);
  this.teamStatus(g,quiet);
  this.survival(g,quiet);
  this.announcements(g,quiet);
  this.optic(g);
  this.vitals(g,quiet);
  this.gadgets(g,quiet);
  if(!g.mobility?.climbing&&!g.presentClimb)this.weapon(g,quiet);
  this.hints(g,quiet);
  c.restore();
 }
}
