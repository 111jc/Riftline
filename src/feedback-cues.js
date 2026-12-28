
export const events=['普通命中','击中护甲','破甲','爆头','击倒','爆头击倒'];
export const hitNames=['bodyHit','plate','crack','crit','down','finish'];
export const sounds=[
 ['旧版原声','A01 · 原样对照'],['柔和回落','旧版轮廓 · 低频收尾'],
 ['短促确认','A03 · 原样对照'],['皮革重击','厚实 · 自然消散'],
 ['细钢余振','高频短亮 · 细尾'],['圆润轻响','缓起 · 中频过渡'],
 ['陶瓷碎屑','薄脆散开 · 细颗粒'],['近场闷击','柔化冲击 · 厚尾'],
 ['双段回弹','两段释放 · 后段更轻'],['轻雾','慢起音 · 低响度'],
 ['旧版延音','保留提示感 · 余音'],['远场冲击','低沉 · 空间回声']
];
export const visuals=['精密收束','裂甲棱角','极简刻线','双翼夹击','短弧分段','四角锁定','红白双层','钢印切面','六向脉冲','浮动战报'];
export function shortCue(a,event){
  const heavy=event>3,head=event===3||event===5,armor=event===1||event===2;
  const power=heavy?1.18:1;
  const n=(freq,gain,len,at=0,Q=.75)=>a.hiss(freq,gain*power,len,.022+at,Q);
  const pick=(k,amp,rate=1,wait=0,cut=.22,hz=13500)=>{
   const ctx=a.ctx,s=ctx.createBufferSource(),g=ctx.createGain(),filter=ctx.createBiquadFilter(),start=ctx.currentTime+.022+wait;
   s.buffer=a.samples.impacts;s.playbackRate.value=rate*(.975+.05*Math.random());filter.frequency.value=hz;
   g.gain.setValueAtTime(amp*power,start);g.gain.setTargetAtTime(.00001,start+cut*.77,.008);
   s.connect(filter).connect(g).connect(a.mix);s.start(start,(k*3+Math.floor(Math.random()*3))*.4,Math.min(.394,cut*rate));
  };
  n(1500,.43,.062);n(5400,.24,.052,.004);a.tone(480,130,.22*power,.065,.022);if(heavy)pick(1,.5,.83,.048,.08);
  if(armor)n(4850,.22,.07,.009,2);
  if(event===2)pick(2,.45,1.18,.042,.21);
  if(head){n(6100,.29,.082,.004,1.9);pick(3,.31,1.25,.023,.07)}
}
// All coordinates below are relative to the reticle. No full-panel flashes.
export function drawMark(c,style,type,age,total=0,icon=false,reticleOnly=false){
 const down=type>3,head=type===3||type===5,shield=type===1||type===2;
 const tone=down?'#ff3844':shield?'#76e4ff':head?'#ffbd76':'#fffef4';
 const color=icon?'#ff5e53':tone;
 const life=[.23,.26,.155,.24,.29,.22,.25,.27,.235,.185][style]*(down?1.34:1);
 const f=age/life,settle=Math.exp(-f*8),rise=1-Math.exp(-age*8);
 const white='#fffaf2',red='#ff3949';
 function stroke(points,width,col=color){
  c.beginPath();for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.strokeStyle='#080e1977';c.lineWidth=width+1.8;c.stroke();c.strokeStyle=col;c.lineWidth=width;c.stroke()
 }
 function label(x,y,txt,size,col,align='center'){
  c.font='800 '+size+'px Arial,Microsoft YaHei';c.textAlign=align;c.textBaseline='middle';
  c.lineWidth=3;c.lineJoin='round';c.strokeStyle='#070e19bd';c.strokeText(txt,x,y);c.fillStyle=col;c.fillText(txt,x,y)
 }
 if(f<1){
  c.save();c.globalAlpha*=Math.min(1,2.1*(1-f));c.lineCap='butt';
  const count=style===8?6:style===3?2:4;
  if(style!==3)c.rotate(style===8?Math.PI/6:style===5?0:Math.PI/4);
  for(let k=0;k<count;k++){
   c.save();c.rotate(Math.PI*2*k/count);
   const d=6+settle*7,sz=down?14:10;
   switch(style){
   case 0:stroke([d,0,d+sz,0],down?2.7:1.9);if(down)stroke([d+sz+2,0,d+sz+5,0],1.35,white);break;
   case 1:stroke([d,0,d+6,0,d+11,4],2.4);stroke([d+11+6*f,-2,d+15+6*f,-5],1.5,white);break;
   case 2:stroke([5+settle*2,0,12+settle*5,0],1.7);break;
   case 3:stroke([d+12,-10,d+4,0,d+12,10],2.5);stroke([d+17,-7,d+12,0,d+17,7],1.35,white);break;
   case 4:c.beginPath();c.arc(0,0,11+f*11,-.49,.49);c.strokeStyle=color;c.lineWidth=2;c.stroke();stroke([5,0,8,0],1.45,white);break;
   case 5:{let q=10+settle*12;stroke([q-7,q,q,q,q,q-7],2);break}
   case 6:stroke([d,0,d+sz-4,0],2.6,white);stroke([d+sz-1,0,d+sz+5,0],2.6,down?red:color);break;
   case 7:c.beginPath();c.moveTo(d,0);c.lineTo(d+sz,3.3);c.lineTo(d+sz+2,-2);c.closePath();c.fillStyle=color;c.fill();break;
   case 8:stroke([8+f*7,0,14+f*12,0],2.1);if(down)stroke([6,0,8,0],1.35,white);break;
   case 9:stroke([7+f*5,0,11+f*6,0],2.1,white);break;
   }
   c.restore();
  }c.restore();
 }
 if(icon||reticleOnly||age>.88)return;
 c.save();c.globalAlpha=Math.min(1,(.88-age)*4.8);
 const text=events[type],dist=down?'   24 m':'',damage=String(total||[34,26,68,84,100,124][type]);
 if(style===1||style===4||style===8||style===9){
  const x=style===9?67:41,y=-26-20*rise;
  label(x,y,damage,style===9?26:19,color);
  if(shield){stroke([x-27,y-6,x-16,y-6,x-16,y+2,x-22,y+7,x-27,y+2,x-27,y-6],1.55);if(type===2)stroke([x-19,y-9,x-23,y,x-20,y,x-24,y+8],1.5,white)}
 }
 if(style===2){if(down)stroke([-14,41,14,41],2.3);c.restore();return}
 if(down||head||type===2){
  const y=style===9?-17:62+7*(1-rise);
  if(style===9)label(67,y,text,12,white);
  else if(style===3||style===6){
   label(0,y,text+dist,15,white);stroke([-74,y,-54,y],1.4);stroke([54,y,74,y],1.4)
  }else if(style===7){
   label(0,y,text,17,color);stroke([-19,y+13,19,y+13],1.6,white)
  }else label(0,y,text+dist,14,color)
 }
 c.restore();
}

