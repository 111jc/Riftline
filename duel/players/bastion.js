// 磐石 · 架枪型示范程序。把每支枪在纸靶上的平均偏移用于点射。
const angle=a=>(a+540)%360-180;
let comp={},ever=-5,lead=0,previous=null,phase='',base=null,first=-1,sign=1;
function think(s){
 if(s.phase==='briefing'){
  sign=(s.round||1)%2===0?1:-1;
  for(const p of s.paper)comp[p.gun]=p.holes.map(([tick,x,y])=>[(tick-31)/60,x,y]);
  return {};
 }
 const t=s.time;
 if(t===0||phase!==s.phase){ever=-5;previous=null;phase=s.phase;first=-1;lead=0;base=null}
 const pull=elapsed=>{
  const p=comp[s.gun]?.filter(h=>h[0]<=elapsed+.01).pop();
  return p?[p[1]*.95,p[2]*1.01]:[0,0];
 };
 if(phase==='paper'){
  const d=pull((t-.4)%1);return {ads:true,fire:t>=.4&&t<3.4&&(t-.4)%1<.67&&(s.gun!==5||Math.round(t*20)%4===0),yaw:-d[0],pitch:-d[1]};
 }
 const v=s.visible[0],o={forward:s.zoneRange>2.5,yaw:s.zoneYaw,pitch:-1.1};
 if(s.ready&&(phase==='practice'||s.skill===2&&v||s.skill===3&&v&&v.range<15||
   s.skill===1&&s.hp<98||s.skill===5&&t>.2||s.skill===4&&t>1.3&&s.hp<80||s.skill===0&&t>.19))o.item='skill';
 if(phase==='practice'&&t<.65)return {item:'skill',ads:true};
 if(v){
  if(t-ever>.25){first=t;previous=null;lead=0}
  ever=t;
  const az=angle(s.viewYaw+v.x),el=s.viewPitch+v.y;
  if(previous)lead=lead*.47+.53*Math.max(-7,Math.min(7,angle(az-previous.az)*4.5));
  previous={az,el};
  base=[az+lead,el];
  const phaseTime=(t-first)%.9,down=pull(phaseTime-.065);
  o.yaw=base[0]-down[0]+.14*Math.cos(t*13);
  o.pitch=base[1]-down[1]+(v.part==='chest'?Math.min(.8,8/v.range):0);
  o.ads=true;o.forward=false;o.fire=t-first>=.05&&phaseTime<.65&&(s.gun!==5||Math.round(t*20)%4===0);
  const peek=sign*Math.cos((t-first)*5.6);
  o.leanL=peek>0;o.leanR=!o.leanL;o.crouch=phaseTime>.36;
  o.left=peek>.25;o.right=peek<-.25;
  if(v.range<=6)o.back=true;
 }else if(base&&t-ever<.85){
  o.yaw=base[0];o.pitch=base[1];o.forward=false;o.ads=true;
  o.leanR=sign>0;o.leanL=sign<0;o.crouch=true;
  if(t-ever<.15)o.fire=true;
  if(t-ever>.35&&s.frag&&!o.item)o.item='frag';
 }else{
  if(s.frag&&s.skill===1&&s.zoneRange>=10&&t>.12&&t<.5&&!o.item){o.item='frag';o.pitch=-4}
  if(s.smoke&&s.hp<70&&!o.item)o.item='smoke';
  if(s.wall[0]<=1.5){o.left=s.wall[1]>s.wall[2];o.right=!o.left;o.jump=true}
  if(s.zoneRange>9){o.sprint=true;if(t>.65&&s.slideReady)o.crouch=true}
  else if(s.zoneRange>3){o.ads=true;o.leanL=sign>0;o.leanR=sign<0}
  else{o.yaw=s.yaw+11;o.right=true}
  if(s.audio.length)o.yaw=s.viewYaw+s.audio[0].sector;
  if(s.hurt&&s.hurtAngle!==null)o.yaw=s.hurtAngle;
 }
 if(s.ammo===0){o.secondary=true;o.reload=s.gun===5}
 return o;
}
