import * as T from 'three';
import {gunMode} from './arsenal.js';
import {weapons,vehicles,clock,clamp,modes,labels} from './data.js';
const gold='#ffa656',orange='#ff792d',teal='#54f2c8',red='#ff6a5b',white='#f5f6f4',blue='#9edbff',dim='#c5d0d2',shade='rgba(10,18,21,.73)';
const pi=Math.PI,deg=180/pi;
const projected=new T.Vector3();
const silhouettes=GUN_ICONS.map(src=>{const i=new Image();i.src=src;return i});
const icons={
 smoke:new Path2D('M7 10H17V22H7Z M8 14H16 M8 18H16 M12 10V7C5 7 8 2 12 4C14 0 20 3 17 7'),
 grenade:new Path2D('M8 8H16L19 13 17 20 12 23 6 20 5 14Z M9 8V4H15V8 M11 2H18L21 9 M6 15H18 M12 9V21'),
 drug:new Path2D('M3 7H21V21H3Z M9 7V4H15V7 M12 10V18 M8 14H16'),
 mine:new Path2D('M4 10H20V21H4Z M7 9V5L11 3 16 7H23 M7 14H14 M16 17H18'),
 drone:new Path2D('M1 4H8 M16 4H23 M4 5V8L10 13H14L20 8V5 M1 18H7 M17 18H23 M4 18V16L9 12 M20 18V16L15 12 M9 8H15V15H9Z'),
};
export class HUD{
 constructor(canvas){
  this.canvas=canvas;this.c=canvas.getContext('2d');this.map=document.createElement('canvas');this.map.width=this.map.height=720;
  this.resize();this.rev=-1;
 }
 resize(){
  const s=Math.min(devicePixelRatio,1.5,2200/innerWidth),scale=Math.min(innerWidth/1280,innerHeight/760);
  this.w=innerWidth/scale;this.h=innerHeight/scale;
  this.canvas.width=innerWidth*s;this.canvas.height=innerHeight*s;this.c.setTransform(s*scale,0,0,s*scale,0,0);
 }
 clear(){this.c.clearRect(0,0,this.w,this.h);this.rev=-1}
 text(str,x,y,size=14,color=white,align='left',weight=600,face='Bahnschrift,Microsoft YaHei,Arial'){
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
 dot(x,y,r,col){const c=this.c;c.beginPath();c.arc(x,y,r,0,pi*2);c.fillStyle=col;c.fill()}
 key(k,x,y){
  const w=Math.max(19,k.length*8+7);this.rect(x-w/2,y-10,w,19,'#eceeea');this.text(k,x,y+1,13,'#131d22','center',750)
 }
 rebuild(g){
  this.rev=g.field.revision;
  const m=this.map.getContext('2d'),b=g.field.bound,scale=360/b;
  m.fillStyle='#202a2f';m.fillRect(0,0,720,720);
  m.fillStyle='#344248';
  for(let i=0;i<=12;i++){m.fillRect(0,i*60,720,2);m.fillRect(i*60,0,2,720)}
  for(let pass=0;pass<2;pass++)for(let a of g.field.boxes)if(!a.dead&&a.y1>.39){
   const x=(a.x0+b)*scale,y=(a.z0+b)*scale,w=(a.x1-a.x0)*scale,h=(a.z1-a.z0)*scale;
   m.fillStyle=pass===0?'#111a20':a.y0>2?'#485459':a.y1>2?'#839197':'#586569';
   m.fillRect(x+(!pass?4:0),y+(!pass?4:0),w,h);
  }
 }
 radar(g,x,y,size,big=false){
  if(this.rev!==g.field.revision)this.rebuild(g);
  let c=this.c,b=g.field.bound,scale=big?size/(b*2):size/78,p=g.drone?.pos||g.pos;
  c.save();c.translate(x,y);c.beginPath();c.rect(0,0,size,size);c.clip();
  this.rect(0,0,size,size,'#101a1e');
  c.translate(size/2-(big?0:p.x*scale),size/2-(big?0:p.z*scale));c.globalAlpha=big?1:.865;c.drawImage(this.map,-b*scale,-b*scale,2*b*scale,2*b*scale);c.globalAlpha=1;
  const marker=(a,name,col)=>{
   const x=a.pos.x*scale,y=a.pos.z*scale;
   this.diamond(x,y,big?15:9,'#1b252d',col);this.text(name,x,y+1,big?16:11,col,'center',800);
  };
  c.save();c.translate(p.x*scale,p.z*scale);c.rotate(-g.yaw);
  const r=big?67:41,gr=c.createRadialGradient(0,0,0,0,0,r);gr.addColorStop(0,'#fefefe66');gr.addColorStop(1,'#fefefe05');
  c.fillStyle=gr;c.beginPath();c.moveTo(0,0);c.arc(0,0,r,-2.33,-.81);c.closePath();c.fill();c.restore();
  for(const a of g.supplies)if(!a.used){this.rect(a.pos.x*scale-3,a.pos.z*scale-3,6,6,blue)}
  for(const a of g.fleet.cars)if(!a.dead)marker(a,'V',dim);
  if(g.mode!==1)for(const a of g.sites)if(a.alive)marker(a,labels[a.id],a.used?teal:gold);
  if(g.mode===6||g.mode===0||g.mode===3)marker(g.exit,'↑',g.stats.intel>=2?teal:'#72ad98');
  for(const e of g.director.units)if(e.hp>0&&(e.spot>0||g.mode===1||g.mode===3||g.mode===2&&g.director.alive<=2)){
   this.diamond(e.pos.x*scale,e.pos.z*scale,big?6:4,red);
  }
  for(const ally of g.director.allies)if(ally.hp>0)this.dot(ally.pos.x*scale,ally.pos.z*scale,big?5:3,blue);
  for(const cloud of g.smoke.fields)this.dot(cloud.center.x*scale,cloud.center.z*scale,cloud.r*scale,'#e8f3f766');
  if(g.drone)marker(g,'P',blue);
  c.translate(p.x*scale,p.z*scale);c.rotate(-g.yaw);
  c.beginPath();c.moveTo(0,-10);c.lineTo(7,7);c.lineTo(0,4);c.lineTo(-7,7);c.closePath();c.fillStyle=white;c.fill();
  c.restore();
  c.strokeStyle='#dce8ee77';c.lineWidth=1;c.strokeRect(x,y,size,size);
  this.rect(x,y,22,2,white);this.rect(x,y,2,22,white);
  this.rect(x+size-20,y+size-2,20,2,white);this.rect(x+size-2,y+size-20,2,20,white);
  this.text('N',x+size-14,y+15,13,white,'center',800);
 }
 compass(g){
  const c=this.c,cx=this.w/2,heading=((-g.yaw*deg)%360+360)%360;
  const marks=['北','东北','东','东南','南','西南','西','西北'];
  c.save();c.translate(cx,22);c.shadowColor='#0f191c';c.shadowBlur=3;
  for(let i=Math.floor(heading/5)-15;i<=Math.floor(heading/5)+15;i++){
   const d=i*5,x=(d-heading)*3.26,k=(d+720)%360;
   if(Math.abs(x)<25)continue;
   c.globalAlpha=clamp((255-Math.abs(x))/77);
   this.line(x,5,x,k%15?10:14,white,1.4);
   if(k%15===0)this.text(k%45?k:marks[k/45],x,26,k%45?12:15,white,'center');
  }
  c.globalAlpha=1;c.shadowBlur=0;this.rect(-23,0,46,25,shade);this.text(String(Math.round(heading)%360).padStart(3,'0'),0,14,16,white,'center',700);
  this.line(-5,29,0,34,gold,2);this.line(5,29,0,34,gold,2);
  c.restore();
 }
 markers(g){
  const c=this.c,cx=this.w/2,cy=this.h/2;
  const mark=(pos,h,label,color,showDist=true,edge=false)=>{
   const d=g.camera.position.distanceTo(pos);if(d<2&&!edge)return;
   if(!showDist&&g.smoke.blocks(g.camera.position,pos)&&g.echo.ttl<=0)return;
   projected.copy(pos);projected.y+=h;projected.project(g.camera);
   let x=cx*(1+projected.x),y=cy*(1-projected.y);
   if(g.ads>.16&&showDist&&!g.drone)return;
   if(showDist&&Math.abs(x-cx)<68&&Math.abs(y-cy)<74)y=cy-78;
   if(projected.z>1||projected.z< -1||x<30||x>this.w-30||y<65||y>this.h-130){
    if(!edge)return;
    const angle=Math.atan2(pos.x-g.camera.position.x,g.camera.position.z-pos.z)+g.yaw;
    x=Math.sin(angle)>=0?this.w-42:42;y=cy+42;
   }
   if(!showDist){this.diamond(x,y,5,color,'#501e15');return}
   const r=d>60?11.5:14;
   this.diamond(x,y,r,shade,color);this.text(label,x,y+1,14,color,'center',800);
   c.shadowColor='#13191b';c.shadowBlur=4;this.text(Math.round(d)+' m',x,y+r+11,12,white,'center');c.shadowBlur=0;
  };
  if(g.mode===0&&g.stats.intel>=2)mark(g.exit.pos,3.12,'↑',teal,true,true);
  else if(g.mode===0||g.mode===2)for(const a of g.sites)if(a.alive&&(!a.used||g.mode===2))mark(a.pos,2.76,labels[a.id],gold,true,g.mode===2);
  if(g.mode===6){
   if(g.op.target===-1)mark(g.exit.pos,3.12,'↑',teal,true,true);
   else mark(g.sites[g.op.target].pos,2.84,labels[g.op.target],gold,true,true);
  }
  if(g.mode===7)for(let n=0;n<2;n++)if(g.op.armed===-1||g.op.armed===n)mark(g.sites[n].pos,2.84,labels[n],g.op.armed===n?red:gold,true,g.op.armed===n);
  if(g.mode===8)mark(g.sites[g.director.zone].pos,3.15,labels[g.director.zone],gold,true,true);
  if(g.drone)mark(g.pos,2.15,'P',teal);
  if(g.mode===3)mark(g.sites[0].pos,2.67,'A',gold);
  for(const e of g.director.units)if(e.hp>0&&(g.mode===5&&g.director.alive<4||e.spot>0&&e.spot>2.1||g.drone&&e.spot>0||g.mode===1&&g.director.alive<4))mark(e.pos,2.12,'',red,false);
  if(!g.mapOpen)for(const enemy of g.director.units)if((enemy===g.cursor?.target||g.time<enemy.feedbackUntil)&&!g.smoke.blocks(g.camera.position,enemy.pos))g.impacts.drawBar(this,enemy);
  if(g.mine)mark(g.mine.pos,.39,'5',orange);
 }
 cross(g){
  const cx=this.w/2,cy=this.h/2,c=this.c;
  c.save();c.translate(cx,cy);
  if(g.ads<.72&&!g.sprinting&&!g.heal&&!g.reload&&!g.inspect){
   c.globalAlpha=1-g.ads;const size=6+(g.recoil+g.bloom)*8+(g.gun.base===3?12:0)+(g.state.speed||0)*3;
   for(let j=0;j<4;j++){this.line(0,size,0,size+8,'#0007',3.2);this.line(0,size,0,size+8,white,1.6);c.rotate(pi/2)}
   this.dot(0,0,1.5,white);c.globalAlpha=1;
  }
  if(g.hurtTime>0){
   c.save();c.rotate(g.hurtDir+g.yaw);c.strokeStyle='#fa4f3a';c.lineWidth=5;c.beginPath();c.arc(0,0,90,-pi*.62,-pi*.38);c.stroke();c.restore();
  }
  c.restore();
 }
 combat(g){
  const c=this.c,{w,h}=this,cx=w*.5,cy=h*.5,d=g.director;
  if(g.squad){
   const [r,b]=d.points.map(n=>Math.min(d.cap,Math.floor(n)));
   this.rect(cx-134,64,268,42,shade);
   this.rect(cx-134,102,134*b/d.cap,4,blue);this.rect(cx+134-134*r/d.cap,102,134*r/d.cap,4,red);
   this.text('蓝队',cx-123,85,12,blue);this.text(b,cx-73,85,24,blue,'center',750);
   this.text(g.mode===8?'热点 '+labels[d.zone]:'目标 '+d.cap,cx,85,14,white,'center');
   this.text(r,cx+73,85,24,red,'center',750);this.text('红队',cx+123,85,12,red,'right');
   if(g.mode===8){
    this.rect(cx-104,108,208,22,shade);
    this.text((d.contested?'双方争夺中':d.zoneTeam<0?'无人控制':d.zoneTeam?'蓝队控制':'红队控制')+'  /  '+Math.ceil(d.zoneIn)+' s',cx,120,13,d.contested?gold:d.zoneTeam===0?red:d.zoneTeam===1?blue:white,'center');
   }
   for(const mate of d.allies)if(mate.hp>0){
    projected.copy(mate.pos);projected.y+=2.15;projected.project(g.camera);
    if(projected.z<0||projected.z>1||Math.abs(projected.y)>1||Math.abs(projected.x)>1)continue;
    const x=cx*(1+projected.x),y=cy*(1-projected.y);
    this.line(x-5,y,x,y+4,blue,2.4);this.line(x+5,y,x,y+4,blue,2.4);
   }
   if(g.scoreboard){
    this.rect(cx-240,cy-115,480,230,'#0a161bef');
    this.text('战术记分板',cx,cy-80,20,white,'center');
    this.text('蓝队 '+b+'   /   红队 '+r,cx,cy-32,25,blue,'center');
    this.text('个人击倒  '+g.stats.kills+'     阵亡  '+g.stats.deaths+'     爆头  '+g.stats.heads,cx,cy+17,17,white,'center');
    this.text('命中率  '+Math.round(g.stats.hits/Math.max(g.stats.shots,1)*100)+'%     '+d.units.length+' v '+d.units.length,cx,cy+62,16,dim,'center');
   }
   if(g.respawn){
    this.rect(0,0,w,h,'#0c131bc0');
    this.text('即将复活',cx,cy-17,26,white,'center');this.rect(cx-100,cy+17,200*(1-g.respawn/.85),4,blue)
   }
  }
  if(!g.squad&&g.scoreboard){
   this.rect(cx-230,cy-62,460,124,'#09161cf2');
   this.text(g.field.name+'   /   '+modes[g.mode].name,cx,cy-31,18,gold,'center');
   this.text('击倒 '+g.stats.kills+'     爆头 '+g.stats.heads+'     命中率 '+Math.round(100*g.stats.hits/Math.max(1,g.stats.shots))+'%',cx,cy+2,16,white,'center');
   this.text('补给 '+g.stats.loot+'    已用时 '+clock(g.time),cx,cy+32,14,dim,'center');
  }
  if(d.horde){
   const z=d.horde;
   if(!z.active&&d.wave){
    this.rect(cx-237,cy-95,474,125,'#06141be3');
    this.text('波次补给  /  '+Math.ceil(z.next-g.time)+' s',cx,cy-66,19,white,'center');
    this.text(z.picked?'强化已装载':'J  火力 +18%       K  护甲 +28       L  手榴弹与医疗包 +1',cx,cy-27,15,gold,'center');
    this.text('火力 '+z.upgrades[0]+'  ·  护甲 '+z.upgrades[1]+'  ·  后勤 '+z.upgrades[2],cx,cy+4,13,dim,'center')
   }
   const boss=d.units.find(e=>e.variant===2&&e.hp>0);
   if(boss){this.rect(cx-141,126,282,24,shade);this.rect(cx-140,146,280*boss.hp/boss.maxHp,4,red);this.text('巨魁  /  '+Math.ceil(boss.hp),cx,137,14,white,'center')}
  }
  if(g.mode===6&&g.op.voice>0){
   this.rect(cx-245,h-168,490,38,'#0a171ddd');this.rect(cx-245,h-168,3,38,gold);
   this.text(g.op.story.call+'    /    '+g.op.line,cx,h-149,14,white,'center');
  }
  if(g.mode===7&&g.op.defuse>0){
   this.rect(cx-124,133,248,27,shade);this.rect(cx-124,157,248*g.op.defuse/5,3,red);this.text('敌方正在拆除装置',cx,146,15,red,'center')
  }
  if(g.lean&&Math.abs(g.lean)>.3){
   const x=cx+Math.sign(g.lean)*48;
   this.line(x-6*Math.sign(g.lean),cy+36,x,cy+31,white,2);
   this.line(x-6*Math.sign(g.lean),cy+26,x,cy+31,white,2);
  }
  if(!g.car&&!g.drone){
   this.rect(30,h-154,139,26,shade);this.key('Tab',54,h-141);this.text('战术背包',82,h-140,13)
  }
 }
 draw(g){
  const {w,h,c}=this,cx=w/2,cy=h/2,f=g.field,s=g.stats,mode=g.mode;
  c.clearRect(0,0,w,h);
  if(!g.car&&g.hp<36||g.hurtTime>0){
   const gr=c.createRadialGradient(cx,cy,cy*.5,cx,cy,w*.61);
   gr.addColorStop(0,'#6d060600');gr.addColorStop(1,'rgba(170,25,15,'+clamp((g.car?0:Math.max(0,36-g.hp)/65)+g.hurtTime*1.4,0,.82)+')');
   this.rect(0,0,w,h,gr);
  }
  if(g.drone){
   this.rect(0,0,w,h,'#4edbcc0f');
   for(let y=0;y<h;y+=5)this.rect(0,y,w,.5,'#11322c33');
   this.rect(cx-153,137,306,32,shade);this.text('侦察视角    /    '+Math.ceil(g.drone.life)+' s    /    投弹  '+g.drone.bomb,cx,154,16,teal,'center');
  }
  this.compass(g);this.markers(g);this.cross(g);g.impacts.draw(this);
  this.radar(g,28,26,164);
  this.rect(28,191,164,25,shade);this.text(f.name,37,204,13);this.text('M   战术地图',181,204,12,dim,'right');
  const line=g.op?g.op.instruction():g.squad?'个人战绩   '+s.kills+' 击倒  /  '+s.deaths+' 阵亡':mode===5?'第 '+g.director.wave+' / 8 波    剩余 '+g.director.horde.pending:mode===0?s.intel>=2?'前往绿色信标撤离':'截取数据   '+s.intel+' / 2':mode===1?'清剿守军   剩余 '+g.director.alive+' 人':mode===2?g.director.defend?'第 '+g.director.wave+' 波    中继 '+Math.ceil(g.director.health)+'%':'前往 A 点启动中继':'自由训练    ∞';
  this.rect(28,226,206,34,shade);this.rect(28,226,3,34,gold);
  this.text(line,42,244,14,white);
  const right=w-28;
  if(g.profile.showFps){
   this.rect(right-77,23,77,23,shade);this.text(g.screen.fps+' FPS',right-10,36,14,white,'right',600);
   this.rect(right-144,47,144,19,shade);this.text(g.screen.grade.name+'   '+g.screen.width+' × '+g.screen.height,right-7,57,11,dim,'right',500)
  }
  this.rect(right-211,23,129,23,shade);this.text('击倒  '+s.kills,right-201,36,13);this.text(!modes[mode].secs?clock(g.time):clock(modes[mode].secs-g.time),right-91,36,14,white,'right');
  for(let i=0;i<g.feed.length;i++){
   const k=g.feed[i];this.rect(right-149,74+31*i,149,26,shade);this.text(k.msg,right-13,88+31*i,14,gold,'right');
  }
  if(!g.squad&&g.intro>0&&!g.msgTime&&g.profile.hints&&!g.drone&&g.ads<.2){
   this.rect(cx-241,74,482,33,shade);this.text(modes[mode].desc,cx,91,14,white,'center')
  }
  if(g.msgTime>0){
   const y=g.squad?140:81;this.rect(cx-188,y,376,33,shade);this.text(g.message,cx,y+17,15,gold,'center')
  }
  const echo=g.echo,ready=echo.charge>=1;
  if(!g.drone){
   this.rect(30,h-121,177,30,shade);this.key('8',46,h-106);
   this.text('断层回声',65,h-105,13,white);
   this.text(echo.ttl?echo.ttl.toFixed(1)+' s':ready?'就绪':Math.floor(echo.charge*100)+'%',197,h-105,13,ready||echo.ttl?teal:dim,'right');
   this.rect(30,h-93,177*(echo.ttl?echo.ttl/5:echo.charge),2,teal);
   if(echo.ttl&&g.cursor?.box?.maxHp){
    const a=g.cursor.box;
    if(!a.dead&&g.cursor.dist<28){
     this.rect(cx-65,cy+43,130,25,shade);
     this.text('结构强度   '+Math.ceil(a.hp/a.maxHp*100)+'%',cx,cy+56,13,teal,'center');
    }
   }
  }
  const status=g.car?'耐久':g.drone?'本体':'生命';
  const health=g.car?g.car.hp/g.car.maxHp:g.hp/100;
  const bx=30,by=h-83,sw=202;
  this.rect(bx,by,sw+20,58,shade);
  this.rect(bx+12,by+16,16,5,white);this.rect(bx+17.5,by+10.5,5,16,white);
  this.text(Math.ceil(health*100),bx+37,by+21,24,health<.32?red:white);
  this.text(status,bx+93,by+20,13,dim);
  this.text(g.car?Math.ceil(g.car.hp)+' HP':'护甲 '+Math.ceil(g.armor),bx+sw+9,by+20,14,blue,'right');
  this.rect(bx+10,by+35,sw,4,'#869ead66');this.rect(bx+10,by+35,sw*(g.car?1:g.armor/g.maxArmor),4,blue);
  this.rect(bx+10,by+42,sw,8,'#7c868855');this.rect(bx+10,by+42,sw*health,8,health<.3?red:white);
  for(let i=1;i<=3;i++)this.rect(bx+10+sw*i/4,by+42,2,8,shade);
  if(!g.car&&!g.drone){
   const arr=[['3','grenade',g.grenades],['4','smoke',g.smokes],['5','mine',g.mine?'引爆':g.charges],['6','drone',g.droneCD?Math.ceil(g.droneCD)+'s':'就绪'],['7','drug',g.meds]];
   for(let i=0;i<arr.length;i++){
    const [k,icon,n]=arr[i],x=cx-189+i*77,y=h-69;
    this.rect(x,y,70,44,shade);
    c.save();c.translate(x+7,y+10);c.lineWidth=1.8;c.strokeStyle=white;c.stroke(icons[icon]);c.restore();
    this.text(n,x+49,y+25,typeof n==='number'?19:13,icon==='drone'&&!g.droneCD?teal:white,'center');
    this.rect(x,y-8,16,15,'#e9eeee');this.text(k,x+8,y,12,'#172227','center');
   }
  }
  const ax=right-248,ay=h-114;
  this.rect(ax,ay,248,89,shade);
  if(g.car||g.drone){
   this.text(g.drone?'侦察无人机':vehicles[g.fleet.cars.indexOf(g.car)],ax+14,ay+24,21);
   this.text(g.drone?'6 返回':Math.round(Math.abs(g.car.speed)*3.6)+' km/h',right-10,ay+24,16,gold,'right');
   this.text(g.drone?'左键投弹   空格上升   C 下降':g.car===g.fleet.cars[2]?'空格上升   C 下降   左键开火':'WASD 驾驶   Shift 刹车   左键开火',ax+14,ay+63,13);
  }else{
   this.key(g.slot<2?String(g.slot+1):'B',ax+21,ay+20);this.text(g.gun.name,ax+41,ay+21,20);
   this.text(gunMode(g.gun,g.ammo),right-14,ay+21,13,dim,'right');
   const sil=silhouettes[g.index];
   if(sil?.naturalWidth)c.drawImage(sil,ax+7,ay+36,114,40);
   this.text(String(g.ammo.ammo).padStart(2,'0'),right-78,ay+61,38,g.ammo.ammo<=g.gun.mag*.25?gold:white,'right');
   this.text('/  '+g.ammo.stock,right-15,ay+65,18,dim,'right');
   this.rect(ax,ay+86,248*clamp(g.ammo.ammo/g.gun.mag),3,orange);
  }
  if(g.action&&!g.mapOpen&&!g.car){
   this.rect(cx-105,cy+81,210,39,shade);this.key('F',cx-79,cy+101);this.text(g.action.text,cx+15,cy+101,15,white,'center');
  }
  if(g.car){
   this.rect(right-248,ay-27,248,25,shade);
   this.text('B  '+['慢速','标准','运动'][g.profile.driveMode]+(g.car.kind<2?'    '+(g.car.gear<0?'R':g.car.gear||'N')+' 挡':''),ax+12,ay-14,13,teal);
   this.text('F  离开载具',right-11,ay-14,13,white,'right');
  }
  if(!g.drone&&!g.car&&mode===3){
   this.rect(right-167,ay-29,167,26,shade);this.text('B   训练武器库   /   '+weapons.length+' 支',right-11,ay-15,13,white,'right');
  }
  if(g.gun.base===2&&g.ads>.83){
   const mag=Math.tan(g.profile.fov*Math.PI/360)/Math.tan(g.scopeFov*Math.PI/360);
   this.rect(cx-92,cy+221,184,22,shade);this.text('Z   切换倍率     '+mag.toFixed(1)+'×',cx,cy+233,12,white,'center');
   this.rect(cx-92,cy+189,184,29,shade);
   this.text(g.steady?'屏息中':g.recoverBreath?'恢复呼吸':'Shift  屏息稳枪',cx,cy+203,14,white,'center');
   this.rect(cx-92,cy+216,184*g.breath,3,g.recoverBreath?gold:teal)
  }
  let prog=0,tick='';
  if(g.extract){prog=g.extract/3;tick='正在撤离'}
  else if(g.heal){prog=1-g.heal/g.healTime;tick='正在治疗'}
  else if(g.reload){prog=1-g.reload/g.gun.reload;tick='更换弹匣'}
  else if(!g.ammo.ammo&&!g.car&&!g.drone){tick=g.ammo.stock?'R  换弹':'弹药耗尽  ·  切换武器'}
  if(tick){
   this.rect(cx-98,cy+135,196,31,shade);this.text(tick,cx,cy+151,14,white,'center');this.rect(cx-98,cy+163,196*prog,3,gold)
  }
  if(g.profile.hints&&g.time<10&&!g.car&&!g.drone&&g.ads<.2){
   this.rect(cx-198,h-111,396,25,shade);
   this.text('Q / E 探身　F 交互　Tab 背包　F4 战绩　F1 按键',cx,h-98,13,white,'center',550);
  }
  this.combat(g);
  if(g.mapOpen){
   this.rect(0,0,w,h,'#061215ba');const size=Math.min(600,h-154);
   this.radar(g,cx-size/2,cy-size/2,size,true);
   this.text(f.name+'   /   '+f.subtitle,cx-size/2,cy-size/2-26,20);
   this.text('M  收起地图',cx+size/2,cy-size/2-26,14,dim,'right');
   this.text('A B C   中继终端     ↑   撤离信标     V   载具     ■   军需箱     ◆   敌人',cx,cy+size/2+29,15,white,'center');
  }
 }
}
