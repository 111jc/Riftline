import {drawMark} from './feedback-cues.js';
import * as T from 'three';
import {clamp} from './data.js';
const position=new T.Vector3(),point=new T.Vector3();
const aqua='#a4deed',white='#fffaf2',amber='#ffcc8a',red='#ff3742';
const ink='#10171dd9',hair='#0b1015ba';
const hue={hit:white,plate:aqua,crack:aqua,crit:amber,down:white,finish:amber};
const rank={hit:0,plate:1,crit:2,crack:3,down:4,finish:5};
const up=new T.Vector3(0,1,0);

// Compact line symbols for the projected damage figures and the kill feed.
// Keep the path cache independent of camera scale or palette.
const paths=typeof Path2D==='undefined'?null:{
 hit:new Path2D('M-5 -5 L-2 -2 M2 -2 L5 -5 M-5 5 L-2 2 M2 2 L5 5'),
 plate:new Path2D('M-5 -4 L0 -6 5 -4 5 0 3 4 0 6 -3 4 -5 0 Z M-2 -2 L2 -2'),
 crack:new Path2D('M-1 -6 L-5 -4 -5 0 -3 4 -1 5 M2 -5 L5 -4 5 0 3 4 1 5 M1 -7 L-1 0 1 0 -1 7'),
 down:new Path2D('M-6 -5 L-2 -1 M2 -1 L6 -5 M-6 5 L-2 1 M2 1 L6 5 M0 -1 L0 1'),
 crit:new Path2D('M0 -5 A5 5 0 1 1 -.01 -5 M0 -8 V-3 M0 3 V8 M-8 0 H-3 M3 0 H8'),
};
function symbol(c,kind,x,y,color,scale=1){
 if(!paths)return;
 const icon=kind==='finish'?'crit':kind;
 c.save();c.translate(x,y);c.scale(scale,scale);
 c.lineCap='butt';c.lineJoin='round';
 c.lineWidth=2.94;c.strokeStyle='#0a101589';c.stroke(paths[icon]||paths.hit);
 c.lineWidth=1.45;
 c.strokeStyle=color;c.stroke(paths[icon]||paths.hit);
 if(kind==='finish'||kind==='crit'){c.fillStyle=color;c.fillRect(-1,-1,2,2)}
 c.restore();
}
function fadingPlate(h,x,y,w,height,alpha=.92){
 const c=h.c,gradient=c.createLinearGradient(x,0,x+w,0);
 const old=c.globalAlpha;c.globalAlpha*=alpha;
 gradient.addColorStop(0,'#0a121800');gradient.addColorStop(.19,'#0a1218ce');
 gradient.addColorStop(.84,'#10171ce8');gradient.addColorStop(1,'#111a2100');
 h.rect(x,y,w,height,gradient);c.globalAlpha=old;
}
function scoreText(c,text,x,y,size,color,align='left'){
 c.textAlign=align;c.textBaseline='middle';
 c.font='700 '+size+'px Bahnschrift,Arial,Microsoft YaHei,sans-serif';
 c.lineJoin='round';c.lineWidth=size>15?2.5:2.1;c.strokeStyle=ink;
 c.strokeText(text,x,y);c.fillStyle=color;c.fillText(text,x,y);
}
const eventIndex={hit:0,plate:1,crack:2,crit:3,down:4,finish:5};
export class ImpactSystem {
 constructor(game){
  this.g=game;this.list=[];this.current=null;this.streak=0;this.lastDown=-9;
  this.lastBreak=-2;this.lastHit=-2;this.comboTime=-2;
  this.confirms=[];this.taken=new Float32Array(16);
 }
 add(e,head,amount,armorHit,broken,pointOfImpact,dir){
  const g=this.g,t=g.time,killed=e.hp<=0;
  const kind=killed?(head?'finish':'down'):broken?'crack':head?'crit':armorHit?'plate':'hit';
  const prev=this.list.find(a=>a.unit===e);
  let item=prev;
  if(!item||t-item.at>.43||item.killed){
   item={unit:e,at:t,amount:0,kind,anchor:new T.Vector3()};
   if(prev)this.list.splice(this.list.indexOf(prev),1);
   this.list.push(item);if(this.list.length>8)this.list.shift();
  }
  const same=t===item.at&&item.amount>0;
  if(pointOfImpact&&(!same||killed||broken||head))g.fx.strike(pointOfImpact,dir,kind);
  item.at=t;item.amount+=amount;item.killed=killed;item.head=head||same&&item.head;
  if(!same||rank[kind]>=rank[item.kind])item.kind=kind;
  item.anchor.copy(e.pos);item.anchor.y+=1.89;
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
   this.lastDown=t;this.comboTime=t+1.03;
   const origin=g.camera?.position;
   const metres=e.confirmedMetres??(origin?Math.round(origin.distanceTo(pointOfImpact||e.pos)):0);
   const weapon=(pointOfImpact||g.remote)&&!g.car&&!g.drone?(g.melee?.active?g.melee.spec.name:g.gun?.name):'';
   this.confirms.unshift({at:t,head,kind,metres,weapon,streak:this.streak});
   if(this.confirms.length>4)this.confirms.pop();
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
  while(this.confirms.length&&this.g.time-this.confirms[this.confirms.length-1].at>3.4)this.confirms.pop();
 }
 drawBar(h,e){
  if(this.g.rules?.bars===false)return;
  const c=h.c,t=this.g.time;
  if(!e||e.hp<=0)return;
  position.copy(e.headAnchor||e.pos);
  position.y+=e.headAnchor ? .39 : 2.042;
  position.project(this.g.camera);
  if(position.z<0||position.z>=1||Math.abs(position.x)>.992||Math.abs(position.y)>.968)return;
  const cx=h.w*.5,cy=h.h*.5;
  let x=Math.round(cx*(position.x+1)),y=Math.round(cy*(1-position.y));
  if(Math.abs(x-cx)<59&&Math.abs(y-cy)<49)y=cy-53;
  const length=e.variant===1?74:62,x0=Math.round(x-length*.5);
  const flesh=e.fleshMax||e.maxHp||1,ratio=clamp(e.hp/flesh);
  const armor=e.armor>0,breaking=t-e.cracked<.248;
  const previous=clamp((e.prevHp||e.hp)/flesh);
  const fade=clamp((e.hitDelay-t)*5);
  c.save();
  c.globalAlpha=this.g.cursor?.target===e ? .97 : clamp((e.feedbackUntil-t)*4.7);
  h.rect(x0-1,y-1,length+2,5,'#0b1017d9');
  h.rect(x0,y,length,3,'#50252ace');
  if(previous>ratio)h.rect(x0,y,length*(ratio+(previous-ratio)*fade),3,'#fff4dc');
  h.rect(x0,y,length*ratio,3,'#ed5853');
  if(armor||breaking){
   const cells=e.variant===1?4:3,cell=length/cells;
   for(let j=0;j<cells;j++){
    const left=x0+cell*j;
    h.rect(left-.5,y-5,cell-.38,3.5,'#111e29d8');
    if(armor){
     h.rect(left,y-4.55,cell-1.38,2.24,'#405662');
     h.rect(left,y-4.55,(cell-1.38)*clamp(e.armor/(e.maxArmor||1)*cells-j),2.24,aqua);
    }else{
     const drop=clamp((t-e.cracked)/.248);
     h.rect(left+cell*.5*drop,y-4.55-1.84*drop,(cell-1.3)*(1-drop),1.93,'#e5faff');
    }
   }
  }
  c.restore();
 }
 drawFeed(h,right){
  const {g}=this,c=h.c,t=g.time;
  for(let i=0;i<g.feed.length;i++){
   const k=g.feed[i],event=this.confirms[i];
   if(!event){
    c.save();scoreText(c,k.msg,right-11,87+29*i,13,white,'right');c.restore();continue;
   }
   const age=t-event.at,enter=Math.exp(-age*27);
   const x=right+enter*5,y=87+29*i;
   const target=k.msg.slice(k.msg.lastIndexOf('·')+1).trim();
   const action=event.head?'爆头':'击倒';
   const label=event.weapon||'';
   const accent=event.head?'#ffb77b':'#ff6566',w=label?226:146;
   c.save();c.globalAlpha=clamp(k.ttl*3.6)*(1-i*.105);
   c.shadowColor='#030a12bf';c.shadowBlur=2.8;c.shadowOffsetY=1;
   if(label){
    scoreText(c,label,x-w+11,y+.8,13,white,'left');
   }
   symbol(c,event.kind,x-132,y,accent,.87);
   scoreText(c,action,x-118,y+.6,12,accent,'left');
   scoreText(c,target,x-12,y+.5,13,white,'right');
   c.restore();
  }
 }
 damageReadouts(h){
  const {g,taken}=this,{c,w,h:height}=h,t=g.time,cx=w*.5,cy=height*.5;
  let count=0;
  for(let j=this.list.length-1;j>=0;j--){
   const mark=this.list[j],age=t-mark.at;
   if(age<0||t>=mark.until||g.smoke?.obscures?.(g.camera.position,mark.unit)||g.smoke?.blocks?.(g.camera.position,mark.anchor))continue;
   position.copy(mark.anchor).project(g.camera);
   if(position.z>1||position.z<0||Math.abs(position.x)>1||Math.abs(position.y)>1)continue;
   const targetX=(position.x+1)*cx,targetY=(1-position.y)*cy;
   const slide=1-Math.exp(-age*8.7),sign=targetX>w*.72?-1:1;
   let x=targetX+sign*(55+slide*4+(g.ads||0)*32);
   let y=targetY-9-17*slide;
   if(Math.abs(x-cx)<84&&Math.abs(y-cy)<69)x=cx+(x<cx?-88:88);
   x=clamp(x,44,w-45);y=clamp(y,81,height-149);
   if(x<218&&y<248)x=245;
   if(x>w-247&&y<202)y=208;
   if(Math.abs(x-cx)<155&&y<131)y=132;
   // Projected targets can overlap at range. Keep each damage total in a
   // distinct lane and never move it over the reticle to make room.
   let conflict=true;
   for(let pass=0;pass<=count&&conflict;pass++){
    conflict=false;
    for(let k=0;k<count;k++)if(Math.abs(x-taken[k*2])<65&&Math.abs(y-taken[k*2+1])<29){
     if(y>121)y-=31;else x+=sign*66;
     conflict=true;break;
    }
   }
   if(x<22||x>w-28||y<72)continue;
   if(Math.abs(x-cx)<69&&Math.abs(y-cy)<55)x=cx+sign*77;
   taken[count*2]=x;taken[count*2+1]=y;count++;
   const color=hue[mark.kind],number=String(Math.max(1,Math.round(mark.amount)));
   const sz=mark.head||mark.killed?21:18;
   const hasGlyph=mark.kind!=='hit';
   const left=Math.round(x-(number.length*sz*.29)+(hasGlyph?5:0));
   c.save();c.globalAlpha=clamp((mark.until-t)*(mark.killed?3.7:5.9));
   if(hasGlyph){
    const glyphColor=mark.killed?'#ff4a52':mark.broke?aqua:color;
    symbol(c,mark.kind,left-12,y,glyphColor,mark.head?.86:.94);
   }
   scoreText(c,number,left,y+.5,sz,color);
   if(!mark.killed&&(mark.broke||mark.head)){
    const label=mark.broke?(mark.head?'破甲 · 爆头':'破甲'):'爆头';
    scoreText(c,label,x,y+18,11.5,mark.broke?aqua:amber,'center');
   }
   c.restore();
  }
 }
 draw(h){
  const {g}=this,c=h.c,t=g.time,cx=h.w*.5,cy=h.h*.5;
  if(g.mapOpen||g.scoreboard||g.respawn)return;
  const a=this.current;
  const style=g.profile?.feedback?.visual??0;
  if(a&&t-this.lastHit<.42){
   c.save();c.translate(cx,cy);
   drawMark(c,style,eventIndex[a.kind],t-this.lastHit,0,false,true);
   c.restore()
  }
  const fracture=t-this.lastBreak;
  if(fracture>=0&&fracture<.21){
   const k=fracture/.21,gap=17+12*(1-(1-k)**3);
   c.save();c.globalAlpha=(1-k)*.91;
   for(let side=-1;side<=1;side+=2){
    const x=cx+side*gap;
    h.line(x,cy-4.3,x+side*2.2,cy-1,'#c6e8f2',1.27);
    h.line(x+side*.8,cy+1.3,x+side*3.4,cy+4.3,aqua,1.17);
   }
   c.restore();
  }
  if(this.list.length&&g.profile?.feedback?.numbers!==0&&style!==2)this.damageReadouts(h);
  if(this.comboTime<=t||!this.confirms.length||style===2)return;
  const event=this.confirms[0],age=t-event.at;
  const streak=event.streak>1,head=event.head;
  const y=cy+(g.action?64:110)+Math.exp(-age*23)*3;
  const label=head?'爆头击倒':'击倒确认';
  const meters=event.metres>0?event.metres+' m':'';
  const width=(meters?165:119)+(streak?68:0);
  c.save();c.globalAlpha=clamp((this.comboTime-t)*4.45);
  fadingPlate(h,cx-width/2,y-13,width,26);
  const x=cx-(meters?52:36)-(streak?34:0);
  symbol(c,head?'finish':'down',x,y,'#ff565c',1.06);
  h.text(label,x+15,y+.85,13.5,white,'left',700);
  if(meters){
   h.rect(x+79,y-5,.93,11,'#d4dbdc80');
   h.text(meters,x+89,y+.69,13,'#d9dede','left',600);
  }
  const k=clamp(age/.16),span=(width*.365)*(1-(1-k)**3);
  h.rect(cx-span,y+12,span*2,1.13,head?'#ffc489':'#f14a53');
  if(streak){
   const dx=x+(meters?133:79);
   h.rect(dx,y-5,.93,11,'#d4dbdc80');
   h.text(event.streak+' 连杀',dx+11,y+.83,13,amber,'left',700);
  }
  c.restore();
 }
}
