// 猎隼 · 突入型示范程序。参赛者只能看 think 的参数。角度单位是度。
const wrap=x=>(x+540)%360-180,limit=(x,a)=>Math.max(-a,Math.min(a,x));
let last=null,aim=null,first=-1,start=-1,drill={},pitchBias={},round=0,phase='',lastSeen=-10;
function think(s){
 if(s.phase==='briefing'){
  for(const paper of s.paper)drill[paper.gun]=paper.holes;
  for(const trial of s.trials)if(trial.holes.length>2)pitchBias[trial.gun]=limit(trial.holes.reduce((a,b)=>a+b[2],0)/trial.holes.length*1.15,.42);
  round=s.round||0;return {};
 }
 if(s.time===0||s.phase!==phase){first=start=-1;last=aim=null;phase=s.phase;lastSeen=-10}
 const t=s.time,hold=drill[s.gun]||[];
 const recoil=elapsed=>{
  const i=hold.filter(h=>(h[0]-31)/60<=elapsed+.022).length-1;
  const q=hold[Math.max(0,i)];return q?[q[1]*.82,q[2]*.91]:[0,0];
 };
 if(s.phase==='paper'){
  const r=recoil(t-.3);
  return {ads:true,fire:t>=.3&&t<2.1&&(s.gun!==5||Math.round(t*20)%4===0),yaw:-r[0],pitch:-r[1]};
 }
 const o={yaw:s.zoneYaw,pitch:-.65,forward:s.zoneRange>1.5,sprint:s.zoneRange>4.2};
 const target=s.visible.find(v=>v.part==='chest')||s.visible[0];
 const sign=round%2?1:-1;
 if(s.ready&&(s.phase==='practice'||s.skill===0||s.skill===4&&t>.75&&s.hp<92||s.skill===5&&t>.65||
   s.skill===2&&target||s.skill===3&&target?.range<=14||s.skill===1&&s.hp<96))o.item='skill';
 if(s.phase==='practice'&&t<.65)return {item:'skill',ads:true};
 if(target){
  const a=wrap(s.viewYaw+target.x),b=s.viewPitch+target.y;
  if(t-lastSeen>.34){first=t;start=-1;last=null}
  lastSeen=t;
  const slope=last?limit(wrap(a-last.a)/(t-last.t),60):0;
  const speed=last?.speed*.55+slope*.45||0;
  const lead=limit(speed*(.216+target.range/820),target.range<7?10:5);
  const pitch=target.part==='chest'?.18:0;
  last={a,b,t,speed};aim={a:wrap(a+lead),b:b+pitch};
  o.sprint=false;
  o.forward=target.range>14&&s.zoneRange>3;
  const rush=target.range>11&&s.zoneRange>5&&s.slideReady&&t-first<.11&&t>.33;
  if(rush){o.forward=true;o.sprint=true;o.crouch=true}
  if(!rush){
   o.ads=target.range>=5;
   const right=sign*Math.cos((t-first)*4)>0;
   o.right=right;o.left=!right;o.leanR=right;o.leanL=!right;
   o.crouch=(t-first)%1.4>.98;
   if(start<0)start=t;
   o.fire=(t-start)%1.05<.81&&(s.gun!==5||Math.round(t*20)%4===0);
  }
  const r=recoil(start<0?0:(t-start)%1.05);
  o.yaw=aim.a-r[0]+.15*Math.sin(t*17);
  o.pitch=aim.b-r[1]-(pitchBias[s.gun]||0);
 }else{
  if(aim&&t-lastSeen<.46){
   o.yaw=aim.a;o.pitch=aim.b;o.ads=true;o.sprint=false;o.fire=t-lastSeen<.16;
   o.left=sign>0;o.right=sign<0;
  }else{
   if(s.zoneRange<2.2){o.forward=false;o.right=sign>0;o.left=sign<0;o.yaw=s.yaw+8}
   if(s.zoneRange>5&&s.zoneRange<10.5&&s.slideReady&&t>.35&&!s.slide){o.crouch=true;o.sprint=true}
   if(s.audio.length)o.yaw=s.viewYaw+s.audio[0].sector;
   if(s.hurt&&s.hurtAngle!==null)o.yaw=s.hurtAngle;
   if(s.wall[0]<1.2){o.right=s.wall[2]>s.wall[1];o.left=!o.right;o.jump=true}
   if(s.frag&&t>1.1&&s.zoneRange>9&&!o.item&&s.skill===4){o.item='frag';o.pitch=-3}
   if(s.smoke&&s.hp<60&&!o.item)o.item='smoke';
  }
 }
 if(s.ammo===0){o.secondary=true;o.reload=s.gun===5}
 return o;
}
