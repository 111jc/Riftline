export const hz=60;
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const lerp=(a,b,t)=>a+(b-a)*t;
export const angle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
export const blend=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
export const timeLabel=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')+'.'+Math.floor(t%1*10);
export function timeline(doc){
 if(doc.format!=='riftline.duel/1'||!Number.isInteger(doc.map)||doc.map<0||doc.map>7||doc.config?.hz!==60||
  !Array.isArray(doc.rounds)||!doc.rounds.length||doc.rounds.length>16||doc.roster?.length!==2||
  doc.roster.some(p=>typeof p.name!=='string'||p.name.length>24))throw Error('请选择本赛事系统生成的对局文件');
 let total=0;
 const markers=[],rounds=doc.rounds.map((r,i)=>{
  if(r.index!==i||!Number.isSafeInteger(r.ticks)||r.ticks<1||r.ticks>2700||r.frames.length!==Math.ceil(r.ticks/2)+1||
   !Array.isArray(r.events)||r.events.length>20000||!Array.isArray(r.center)||r.center.length!==3)throw Error('回合数据不完整');
  for(const [j,k] of r.frames.entries()){
   if(k.t!==Math.min(r.ticks,j*2)||k.p.length!==2||k.p.some(p=>!Number.isInteger(p.weapon)||p.weapon<0||p.weapon>=164||
    !Number.isInteger(p.actor)||p.actor<0||p.actor>5||![...p.pos,...p.eyePos,p.yaw,p.pitch,p.hp,p.armor].every(Number.isFinite)))throw Error('姿态数据损坏');
  }
  if(r.events.some((e,j)=>!Number.isInteger(e.t)||e.t<0||e.t>r.ticks||(j&&e.t<r.events[j-1].t)))throw Error('事件时间线损坏');
  const start=total,live=start+(i?.55:1),finish=live+r.ticks/hz,end=finish+(i===doc.rounds.length-1?3:1.45);
  const kills=r.events.filter(e=>e.type==='hit'&&e.kill),traces=kills.map(h=>r.events.find(x=>x.id===h.id&&['shot','beam','throw'].includes(x.type))).filter(Boolean);
  total=end;
  markers.push({time:start,type:'round',index:i});
  for(const e of kills)markers.push({time:live+e.t/hz,type:'kill',by:e.by,index:i});
  return {...r,start,live,finish,end,kills,traces};
 });
 return {total,markers,rounds};
}
const interpKeys='yaw pitch ads eye crouch lean sprint speed slide prone climb reload rise drift swayYaw swayPitch nearWall walk score'.split(' ');
export function sample(tl,time){
 const r=tl.rounds.find(r=>time<r.end)||tl.rounds.at(-1);
 return sampleRound(r,time);
}
export function sampleRound(r,time){
 const tick=clamp((time-r.live)*hz,0,r.ticks);
 const n=Math.min(Math.floor(tick/2),r.frames.length-2);
 const a=r.frames[n],b=r.frames[n+1],k=clamp((tick-a.t)/(b.t-a.t),0,1);
 const p=a.p.map((left,i)=>{
  const right=b.p[i],s={...(k>=1-1e-6?right:left)};
  for(const key of interpKeys)s[key]=key==='yaw'?angle(left[key],right[key],k):lerp(left[key]||0,right[key]||0,k);
   // These values are discrete observations in the immutable recording. Only
   // reconstruct an intermediate change from a recorded event; retain the
   // exact right keyframe whenever it is reached.
   if(k<1-1e-6&&(left.hp>right.hp||left.armor>right.armor)){
     const hits=r.events.filter(e=>e.type==='hit'&&e.to===left.id&&e.t>a.t&&e.t<=tick+1e-6&&Number.isFinite(e.amount));
     if(hits.length){
       const armor=hits.reduce((v,e)=>v+Math.max(0,e.armor||0),0);
       const hp=hits.reduce((v,e)=>v+Math.max(0,e.amount-(e.armor||0)),0);
       if(left.hp>right.hp)s.hp=clamp(left.hp-hp,right.hp,left.hp);
       if(left.armor>right.armor)s.armor=clamp(left.armor-armor,right.armor,left.armor);
     }
   }
  s.pos=blend(left.pos,right.pos,k);s.eyePos=blend(left.eyePos,right.eyePos,k);return s;
 });
 return {r,p,tick,time,after:Math.max(0,time-r.finish),over:time>=r.finish-1e-7};
}
// Prefer player eyes during play. The review camera is a separate world view
// and can be turned off. Neither the contestants nor their scripts are rerun.
export function cameraPlan(s){
 const {r,over}=s;
 const focus=(r.index>>1)%2;
 if(over&&r.traces.length&&s.after>=1/30-1e-6)return {mode:'trace',focus:r.traces[0].by==='A'?0:1};
 if([0,3,6,9].includes(r.index)&&s.time-r.live<Math.min(1.1,(r.ticks/hz)*.4))return {mode:'tactical',focus};
 return {mode:r.index%3===1?'follow':'eyes',focus};
}
