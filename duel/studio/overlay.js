import {Vector3} from 'three';
import {weapons} from '../../src/gun-data.js';
import {operatorSkills} from '../../src/operator-skill-data.js';
import {clamp} from './timeline.js';
const accent=['#62e8ff','#ffac65'],white='#f4fafb',soft='#c4d3dc',ink='#07121b';
export const modes=['auto','eyes','follow','free','tactical','orbit'];
export const names=['自动导播','第一人称','越肩跟随','自由飞行','战术俯瞰','环绕视角'];
const tag=m=>m==='trace'?'击杀弹道':names[modes.indexOf(m)];
const vec=p=>new Vector3().fromArray(p);
export function overlay(canvas,studio,state,{minimal=false,clean=false,inset=0}={}){
 const {doc,g,selected:{mode,focus}}=studio,{time,r,tick,p,over,after}=state;
 const c=canvas.getContext('2d');
 const W=canvas.width,H=canvas.height;
 c.clearRect(0,0,W,H);
 const ratio=Math.min(W/1600,H/900);
 c.save();c.scale(ratio,ratio);
 const w=W/ratio,h=H/ratio,x=w/2,y=h/2;
 const text=(s,x,y,size=20,col=white,align='left',weight=650,max=500)=>{
  c.font=weight+' '+size+'px "Bahnschrift","Microsoft YaHei UI","Microsoft YaHei",sans-serif';
  c.textAlign=align;c.textBaseline='middle';c.fillStyle=col;c.fillText(String(s),x,y,max);
 };
 const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 const line=(a,b,col,l=2)=>{c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=col;c.lineWidth=l;c.stroke()};
 const dot=(x,y,r,color)=>{c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=color;c.fill()};
 const shadow=(on=true)=>{c.shadowColor=on?'rgba(0,0,0,.85)':'transparent';c.shadowBlur=on?6:0;c.shadowOffsetY=on?1:0};
 const point=pos=>{
  const q=vec(pos).project(g.camera);
  return q.z>=1||q.z<-1?null:[(q.x+1)*x,(1-q.y)*y];
 };
 const isPOV=mode==='eyes';
 const color=accent[focus];
 if(studio.trace&&over&&r.traces.length&&!isPOV){
  for(const shot of r.traces){
   const path=shot.path||[shot.a,...(shot.flight||[]),shot.b].filter(Boolean);
   const points=path.map(point),col=accent[shot.by==='A'?0:1];
   for(let k=1;k<points.length;k++){
    const a=points[k-1],b=points[k];if(!a||!b)continue;
    line(a,b,'#08131ccc',6);line(a,b,col,3.4);line(a,b,white,1);
   }
   const a=points[0],b=points.at(-1);
   const travel=clamp(after/.48,0,1)*(points.length-1),k=Math.floor(travel);
   if(points[k]&&points[k+1]){
    const px=points[k][0]+(points[k+1][0]-points[k][0])*(travel-k),py=points[k][1]+(points[k+1][1]-points[k][1])*(travel-k);
    dot(px,py,10,col+'60');dot(px,py,5,white);
   }
   if(a)dot(...a,5,col);
   if(b){
    shadow();dot(...b,7,'#ff573f');dot(...b,3,white);
    c.beginPath();c.arc(...b,12+Math.min(1,after*3)*5,0,Math.PI*2);c.lineWidth=2;c.strokeStyle=white;c.stroke();
    if(a&&!clean){
     const length=path.slice(1).reduce((s,v,i)=>s+vec(v).distanceTo(vec(path[i])),0);
     const cx=clamp((a[0]+b[0])/2,135,w-135),cy=clamp((a[1]+b[1])/2-32,140,h-130);
     const label=shot.path?'手雷抛物线':shot.type==='beam'?'哨戒机蜂':'致命弹道';
     rect(cx-96,cy-16,192,32,'#07131bef');text(label+'   '+length.toFixed(1)+' m',cx,cy,17,col,'center');
    }
    shadow(false);
   }
  }
 }
 if(clean){c.restore();return}
 if(!isPOV&&mode!=='follow'&&studio.labels){
  for(let j=0;j<2;j++){
   const eye=vec(p[j].eyePos),dir=eye.clone().sub(g.camera.position),dist=dir.length();
   if(g.field.ray(g.camera.position,dir.normalize(),dist-.15)||g.smoke.blocks(g.camera.position,eye))continue;
   eye.y+=.41;
   const pos=point(eye.toArray());if(!pos)continue;
   const [px,py]=pos;
   if(py<115)continue;
   shadow();text(doc.roster[j].name,px,py-22,18,accent[j],'center',750,134);shadow(false);
   rect(px-27,py-11,54,4,ink);rect(px-27,py-11,54*p[j].hp/100,4,accent[j]);
  }
 }
 if(isPOV){
  const impact=r.events.findLast(e=>e.type==='hit'&&e.by===p[focus].id&&e.t<=tick+.001);
  const age=impact?(tick-impact.t)/60+after:999;
  shadow();
  if(p[focus].ads>=.84){dot(x,y,2.8,'#360900');dot(x,y,1.85,'#ff4734')}else{
   const gap=6+p[focus].speed*4;
   for(let n of [-1,1]){line([x+gap*n,y],[x+(gap+6)*n,y],white,1.7);line([x,y+gap*n],[x,y+(gap+6)*n],white,1.7)}
  }
  if(age<.32){
   c.globalAlpha=Math.min(1,(.32-age)*6);
   for(const a of [-1,1])for(const b of [-1,1]){
    const gap=9+age*15,L=impact.kill?12:8;
    line([x+a*gap,y+b*gap],[x+a*(gap+L),y+b*(gap+L)],impact.kill?'#ff5959':white,2.6);
   }
   c.globalAlpha=1;
  }
  shadow(false);
 }
 if(minimal){c.restore();return}
 const gradient=c.createLinearGradient(0,0,0,135);
 gradient.addColorStop(0,'#020910ad');gradient.addColorStop(1,'#02091000');rect(0,0,w,135,gradient);
 const score=over?r.score:r.before;
 rect(x-75,18,150,66,'#06121ced');
 text(r.overtime?'换边加赛 '+(r.side+1)+' / 2':'第 '+String(r.index+1).padStart(2,'0')+' / '+(doc.config.pairs*2)+' 回合',x,36,15,soft,'center',600);
 const left=Math.ceil(Math.max(0,doc.config.seconds-tick/60));
 text(over?'结束':'0:'+String(left).padStart(2,'0'),x,63,over?21:29,white,'center',750);
 for(const j of [0,1]){
  const a=j?x+77:x-366,b=j?a+63:a+14,box=j?a:a+231;
  const col=accent[j],q=p[j];
  rect(a,18,289,66,'#08141fcf');rect(box,18,58,66,col);
  text(score[j],box+29,54,42,ink,'center',850);
  text(doc.roster[j].name,b+4,37,20,col,'left',750,135);
  text(Math.ceil(q.hp)+' HP',b+200,38,16,white,'right');
  rect(b+4,55,196,7,'#455663');rect(b+4,55,196*q.hp/100,7,white);
  rect(b+4,66,196,4,'#455663');rect(b+4,66,196*q.armor/75,4,col);
  if(q.active){shadow();text(operatorSkills[q.actor].name+'  ·  生效中',a+144,103,15,col,'center');shadow(false)}
 }
 shadow();text('R I F T L I N E',38,39,20,white,'left',850);
 text(doc.arena+'    /    1v1   '+(doc.demo?'脚本示范赛':'程序对抗赛'),38,67,16,soft);
 text(tag(mode),w-38,40,19,white,'right');text(studio.trace?'击杀轨迹  ON':'击杀轨迹  OFF',w-38,66,14,soft,'right');shadow(false);
 if(studio.senses&&studio.observation){
  const [stamp,v,a]=studio.observation;
  const top=h-284-inset/ratio;
  rect(36,top,346,175,'#04121ee8');rect(36,top,4,175,color);
  text('感知记录   /   延迟 '+(doc.config.delay/60*1000).toFixed()+' ms',52,top+21,17,color);
  text((stamp/60).toFixed(2)+' s',366,top+21,16,soft,'right');
  const target=v.visible[0],ear=v.audio[0];
  const seen=target?({chest:'胸',head:'头',low:'下身'}[target.part]+' · 约 '+target.range+' m · 水平 '+target.x+'°'):'没有可见目标';
  text('视线    '+seen,52,top+54,16,white);
  text('声音    '+(ear?(ear.kind==='step'?'脚步':'枪声')+' · 相对 '+ear.sector+'°':'无新声源'),52,top+82,16,white);
  const keys=Object.entries({forward:'W',back:'S',left:'A',right:'D',sprint:'Shift',crouch:'Ctrl',leanL:'Q',leanR:'E',ads:'开镜',fire:'开火',jump:'跳',reload:'换弹',secondary:'2',primary:'1'}).filter(([k])=>a[k]).map(([,k])=>k);
  text('操作    '+(keys.join('  ')||'保持')+(a.item?'  '+({frag:'手雷',skill:'技能',smoke:'烟雾弹'}[a.item]):''),52,top+111,16,white,'left',310);
  text('视角    '+v.yaw+'°   →   '+(Number.isFinite(a.yaw)?a.yaw.toFixed(1):v.yaw)+'°',52,top+143,16,soft);
 }
 const q=p[focus],st=q.slide>.02?'滑铲':q.reload>.05?'换弹':q.lean>.2?'右探身':q.lean<-.2?'左探身':q.sprint>.5?'冲刺':q.prone>.6?'卧倒':q.crouch>.6?'蹲姿':q.ads>.7?'开镜':'腰射';
 const Y=h-85-inset/ratio;
 rect(36,Y,5,53,color);
 const foot=c.createLinearGradient(41,0,465,0);foot.addColorStop(0,'#04111bea');foot.addColorStop(1,'#04111b00');
 rect(41,Y,424,53,foot);
 text(doc.roster[focus].name,56,Y+16,19,color,'left',750,145);
 text(weapons[q.weapon].name+'   /   '+q.ammo+' 发   ·   '+st,56,Y+39,16,white);
 text(operatorSkills[q.actor].name,216,Y+16,16,soft);
 if(over){
  const winner=r.winner,champ=doc.winner,last=r.index===doc.rounds.length-1&&after>1.1;
  const win=last?champ:winner,col=accent[win]||white;
  const title=win<0?'平局':doc.roster[win].name+(last?'  赢得比赛':'  拿下回合');
  const reason=last?doc.reason:r.kills.length>1?'同时击倒 · '+r.reason:r.kills[0]?.source==='frag'?'手雷击倒':r.kills[0]?.source==='drone'?'机蜂击倒':r.kills[0]?.head?'爆头击倒':r.reason;
  const cy=h-110-inset/ratio;
  rect(x-200,cy-34,400,74,'#06121ced');rect(x-200,cy-34,400,3,col);
  text(title,x,cy-4,25,col,'center',800,350);
  text((last?(doc.reason==='累计有效伤害'?'伤害   '+doc.totals.map(a=>Math.round(a.damage)).join('  :  '):'全场比分   '+score.join('  :  '))+'    /    ':'')+reason,x,cy+23,16,white,'center');
 }
 c.restore();
}
