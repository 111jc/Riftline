import * as T from 'three';
import {clamp} from './data.js';
const position=new T.Vector3(),point=new T.Vector3();
const aqua='#60e4ff',white='#f9f9ef',orange='#ffb54d',red='#ff5141';
const hue={hit:white,plate:aqua,crack:aqua,crit:orange,down:red,finish:orange};
const rank={hit:0,plate:1,crit:2,crack:3,down:4,finish:5};
const tag={hit:'',plate:'',crit:'爆头',crack:'破甲',down:'击倒',finish:'爆头击倒'};
const up=new T.Vector3(0,1,0);
function bracket(c,r,start,end){
 c.beginPath();c.moveTo(start,0);c.lineTo(end,0);
 if(r){c.moveTo(end-2,-4);c.lineTo(end+1,0);c.lineTo(end-2,4)}
 c.stroke()
}
export class ImpactSystem {
 constructor(game){
  this.g=game;this.list=[];this.current=null;this.streak=0;this.lastDown=-9;
  this.lastBreak=-2;this.lastHit=-2;this.comboTime=-2;
 }
 add(e,head,amount,armorHit,broken,pointOfImpact,dir){
  const g=this.g,t=g.time,killed=e.hp<=0;
  const kind=killed?(head?'finish':'down'):broken?'crack':head?'crit':armorHit?'plate':'hit';
  const prev=this.list.find(a=>a.unit===e);
  let item=prev;
  if(!item||t-item.at>.43){
   item={unit:e,at:t,amount:0,kind};
   if(prev)this.list.splice(this.list.indexOf(prev),1);
   this.list.push(item);if(this.list.length>8)this.list.shift();
  }
  const same=t===item.at&&item.amount>0;
  if(pointOfImpact&&(!same||killed||broken||head))g.fx.strike(pointOfImpact,dir,kind);
  item.at=t;item.amount+=amount;item.killed=killed;item.head=head||same&&item.head;
  if(!same||rank[kind]>=rank[item.kind])item.kind=kind;
  item.anchor=e.pos.clone();item.anchor.y+=1.9;
  item.broke=broken||same&&item.broke;
  item.until=t+(killed?.86:.57);
  if(!this.current||t!==this.lastHit||rank[item.kind]>=rank[this.current.kind])this.current=item;
  this.lastHit=t;
  e.feedbackUntil=t+.92;
  if(broken){
   this.lastBreak=t;
   const contact=pointOfImpact||point.copy(e.pos).addScaledVector(up,1.28);
   g.fx.armorCrack(contact,dir);
  }
  if(killed){
   this.streak=t-this.lastDown<3.6?this.streak+1:1;
   this.lastDown=t;this.comboTime=t+.88;
  }
  if(!this.pending||rank[kind]>rank[this.pending]){
   this.pending=kind;
  }
  e.flash=armorHit&&!head?1:0;
  if(dir){
   const rx=dir.x*Math.cos(e.yaw)-dir.z*Math.sin(e.yaw);
   e.stagger=clamp(rx*1.3+(e.id%2?1:-1)*.4,-1,1);
  }
  e.punch=clamp(.55+amount/105,.55,1.55);
  e.brace=broken?.23:.085;
 }
 update(){
  if(this.pending){
   this.g.audio.play(this.pending==='hit'?'bodyHit':this.pending);
   this.pending=null;
  }
  for(let i=this.list.length-1;i>=0;i--)if(this.g.time>=this.list[i].until)this.list.splice(i,1);
 }
 drawBar(h,e){
  const c=h.c,at=this.g.time;
  if(!e||e.hp<=0)return;
  position.copy(e.pos);position.y+=2.017;position.project(this.g.camera);
  if(position.z<0||position.z>=1)return;
  let x=Math.round(h.w*.5*(position.x+1)),y=Math.round(h.h*.5*(1-position.y));
  if(Math.abs(y-h.h*.5)<33&&Math.abs(x-h.w*.5)<45)y=h.h*.5-36;
  const length=74,x0=x-length*.5;
  const health=Math.min(e.hp,e.fleshMax)/e.fleshMax;
  c.save();c.globalAlpha=this.g.cursor?.target===e?1:clamp((e.feedbackUntil-at)*5);
  h.rect(x0-2,y-7,length+4,13,'rgba(8,16,20,.86)');
  const linger=clamp((e.hitDelay-at)*4.2);
  h.rect(x0,y,length*Math.max(health,Math.min(1,e.prevHp/e.fleshMax)*linger),4,'#ffb99f');
  h.rect(x0,y,length*health,4,'#ff6652');
  if(e.armor>0){
   const cells=e.variant===1?4:3,cell=length/cells;
   for(let i=0;i<cells;i++){
    h.rect(x0+cell*i,y-5,cell-1.5,3,'#335867');
    h.rect(x0+cell*i,y-5,(cell-1.5)*clamp(e.armor/e.maxArmor*cells-i),3,aqua);
   }
  }else if(at-e.cracked<.19)h.rect(x0,y-5,length,2,'#e7fcff');
  c.restore()
 }
 draw(h){
  const g=this.g,c=h.c,t=g.time,cx=h.w*.5,cy=h.h*.5;
  const a=this.current,elapsed=t-this.lastHit;
  if(a&&elapsed<(a.killed?.36:.205)){
   const k=elapsed/(a.killed?.36:.205),p=Math.exp(-k*11);
   const col=a.killed?'#ff2530':a.head?'#ff3526':'#ff3833',r0=6.5+9.1*p+2.8*k,r1=r0+(a.killed?19:a.head?15:11.5);
   c.save();c.translate(cx,cy);c.rotate(Math.PI/4);c.globalAlpha=clamp((1-k)*1.83);
   for(let j=0;j<4;j++){
    c.strokeStyle='rgba(14,19,23,.78)';c.lineWidth=a.killed?5.3:4;
    bracket(c,a.killed,r0,r1);
    c.strokeStyle=col;c.lineWidth=a.killed?4.1:a.head?3.65:3;bracket(c,a.killed,r0,r1);
    if(a.head||a.killed){
     h.line(r0+1,-3.4,r1-1,-3.4,'#5a0e15',3);
     h.line(r0+1,-3.4,r1-1,-3.4,a.head?'#ffb76b':'#ff5242',1.75);
    }
    if(k<.48)h.line(r0,0,r0+4.8,0,'#fff4de',1.35);
    c.rotate(Math.PI*.5);
   }
   c.restore();
  }
  if(t-this.lastBreak<.265){
   const k=(t-this.lastBreak)/.265;c.save();c.translate(cx,cy);c.globalAlpha=(1-k)*.93;
   for(let s of [-1,1]){
    for(let i=0;i<5;i++){
     const theta=(i-2)*.28,dist=19+24*k*(i%2?.68:1);
     const ax=s*Math.cos(theta),ay=Math.sin(theta);
     h.line(ax*dist,ay*dist,ax*(dist+4*(1-k)),ay*(dist+4*(1-k)),aqua,1.8);
    }
   }
   c.restore();
  }
  for(const mark of this.list){
   position.copy(mark.anchor);position.project(g.camera);
   if(position.z>1||position.z<0||Math.abs(position.x)>1||Math.abs(position.y)>1)continue;
   let x=(position.x+1)*cx,y=(1-position.y)*cy;
   const age=t-mark.at,sign=x>h.w*.85?-1:1;
   x+=sign*(66+8*Math.min(1,age*4));
   y=Math.max(74,y-13-21*Math.min(1,age*3));
   if(Math.hypot(x-cx,y-cy)>Math.max(230,h.h*.44)&&mark===a&&age<.12){x=cx+79;y=cy-43}
   if(Math.abs(y-cy)<71&&Math.abs(x-cx)<71)x=cx+(x<cx?-72:72);
   const sz=(mark.head||mark.killed?29:23)*(1+.21*Math.exp(-age*28));
   c.save();c.globalAlpha=clamp((mark.until-t)*4.7);
   c.font='800 '+sz+'px Bahnschrift, Arial';c.textAlign='center';c.textBaseline='middle';
   const score=String(Math.max(1,Math.round(mark.amount)));
   c.strokeStyle='#101a20cf';c.lineWidth=3.1;c.lineJoin='round';c.strokeText(score,x,y);
   c.fillStyle=hue[mark.kind];c.fillText(score,x,y);
   const label=mark.broke&&!mark.killed?(mark.head?'破甲 · 爆头':'破甲'):tag[mark.kind];
   if(label){
    const w=label.length*13+13;
    h.rect(x-w*.5,y+sz*.53,w,18,'rgba(7,16,23,.82)');
    h.text(label,x,y+sz*.53+9,12,hue[mark.kind],'center',750);
   }
   c.restore();
  }
  if(this.streak>=2&&this.comboTime>t){
   c.save();c.globalAlpha=clamp((this.comboTime-t)*4);
   h.rect(cx-60,cy+53,120,24,'#121f24d0');h.rect(cx-60,cy+53,3,24,orange);
   h.text(this.streak+' 连续击倒',cx,cy+65,14,orange,'center',750);c.restore();
  }
 }
}
