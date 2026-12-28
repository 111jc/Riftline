import {CanvasTexture,Texture,SRGBColorSpace} from 'three';
import {randomSequence,TAU} from './field-mesh.js';

// Shared atlas for stencils, wayfinding, weathered cargo markings, safety
// placards and alpha-tested vegetation. No web fonts or online asset fetches.
export function makeAtlas(id,zone=id) {
  const size=2048,rects={},rng=randomSequence(96735);
  const canvas=typeof document==='undefined'?null:document.createElement('canvas');
  if(canvas)canvas.width=canvas.height=size;
  const c=canvas?.getContext('2d');
  const white='#ecebe1',amber='#ffb233',navy='#18333d',cyan='#157586',black='#182125';
  let wide=0,square=0;
  function tile(name,large,draw,wear=0) {
    const w=large?512:256,h=large?128:256;
    const n=large?wide++:square++,cols=size/w;
    const x=(n%cols)*w,y=(large?0:768)+Math.floor(n/cols)*h;
    if(y+h>size)throw Error('Field atlas overflow: '+name);
    rects[name]=[(x+3)/size,1-(y+h-3)/size,(x+w-3)/size,1-(y+3)/size];
    if(!c)return;
    c.save();c.translate(x,y);c.beginPath();c.rect(1,1,w-2,h-2);c.clip();
    draw(w,h);
    if(wear>0) {
      c.globalCompositeOperation='source-atop';
      for(let i=0;i<wear;i++){
        c.fillStyle=rng()<.5?'rgba(34,23,15,.25)':'rgba(238,237,205,.32)';
        c.fillRect(w*rng(),h*rng(),.8+Math.pow(rng(),4)*36,.5+rng()*2);
      }
      c.globalCompositeOperation='destination-out';
      for(let i=0;i<wear*.45;i++){
        c.fillStyle='rgba(0,0,0,.8)';
        c.fillRect(w*rng(),h*rng(),1+Math.pow(rng(),3)*10,.7+rng()*3);
      }
    }
    c.restore();
  }
  function rect(x,y,w,h,color) {c.fillStyle=color;c.fillRect(x,y,w,h);}
  function text(s,x,y,fontSize,color,width=1000,align='center',font='Arial Black, Arial, Microsoft YaHei, sans-serif'){
    c.font='900 '+fontSize+'px '+font;c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(s,x,y,width);
  }
  function frame(x,y,w,h,color,line=3) {
    c.strokeStyle=color;c.lineWidth=line;c.strokeRect(x,y,w,h);
  }
  function poly(color,points) {
    c.fillStyle=color;c.beginPath();c.moveTo(...points[0]);
    for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
    c.closePath();c.fill();
  }
  function stripes(w,h,a,b,step) {
    rect(0,0,w,h,a);
    for(let k=-h;k<w+step;k+=step*2)
      poly(b,[[k,0],[k+step,0],[k+step+h*.7,h],[k+h*.7,h]]);
  }
  function mark(x,y,scale,color) {
    c.save();c.translate(x,y);c.scale(scale,scale);
    poly(color,[[0,0],[24,-46],[46,-46],[22,0],[46,46],[24,46]]);
    poly(color,[[32,0],[56,-46],[78,-46],[54,0],[78,46],[56,46]]);c.restore();
  }
  function sign(name,label,sub,num,base=navy,col=white,accent=amber) {
    tile(name,true,()=>{
      rect(0,0,512,128,base);frame(5,5,502,118,col,2);
      rect(12,12,98,104,accent);text(num,61,69,70,base,88);
      text(label,127,48,56,col,361,'left');text(sub,129,94,22,col,357,'left','Consolas,Microsoft YaHei,sans-serif');
    },220);
  }
  sign('entry',zone===2?'霜脊联合指挥部':zone===4?'零号船坞':zone===5?'熔铸工坊':zone===6?'翡翠观测站':zone===7?'中环物流站':id?'潮汐港务管理站':'赭岩联合采矿','SECURITY   /   RESTRICTED AREA',id?'12':'07');
  sign('plant','压滤车间','FILTRATION   /   M-01','A',cyan);
  sign('lab','调度中心','CONTROL    /    DISPATCH','B');
  sign('service','检修装配','SERVICE    /    WORKSHOP','02',navy,white,'#f16d33');
  sign('depot','货物转运','TRANSIT   /   LOADING  BAY','04',cyan);
  sign('tower',zone===2?'雪线观测站':'海事雷达站','RADAR  OPERATIONS   /   R-3','03',navy,white,'#f16d33');
  sign('dispatch','装卸调度','QUAY  OFFICE   /   SOUTH','06',cyan);
  sign('power','动力机房','POWER  STATION  •  HV','09');
  sign('out','北线出口','NORTH   /   GATE  2','↑','#145447');
  sign('sectorA','一号作业区','SECTOR  A     /     01','A',navy);
  sign('sectorB','二号作业区','SECTOR  B     /     02','B',navy);
  sign('sectorC','三号作业区','SECTOR  C     /     03','C',navy);
  tile('cargo',true,()=>{
    mark(16,64,1,white);text('HAILINE',290,62,89,white,375);
    rect(111,107,363,4,white);
  },650);
  tile('mine',true,()=>{
    mark(10,60,1.05,white);text(zone===2?'FROST RIDGE':zone===5?'HOT FORGE':zone===7?'MERIDIAN':zone===6?'CANOPY':'RED MESA',293,47,73,white,398);
    text(zone===2?'AIR    •    COMMAND':'INDUSTRIAL     •     RESOURCES',295,101,24,white,383);
  },460);
  tile('serial',true,()=>{
    text('TMRK  071628   0',256,49,56,white,478,'center','Consolas,monospace');
    text('22G1     30 480 KG      67 200 LB',255,97,26,white,471,'center','Consolas,monospace');
  },140);
  tile('danger',true,()=>stripes(512,128,amber,black,63),380);
  tile('warning',true,()=>stripes(512,128,white,'#be3527',70),285);
  tile('serviceStripe',true,()=>stripes(512,128,white,navy,56),335);
  tile('white',true,()=>rect(0,0,512,128,'#fefcf2'),540);
  tile('line',true,()=>rect(0,0,512,128,'#ffb128'),850);
  tile('chevron',true,()=>{
    rect(0,0,512,128,black);
    for(let i=0;i<6;i++)mark(7+i*85,64,.9,amber);
  },180);
  tile('clear',true,()=>{
    rect(0,0,512,128,'#c04426');text('保持通畅   KEEP  CLEAR',256,68,48,white,475);
  },350);
  tile('load',true,()=>{
    rect(0,0,512,128,amber);text('SWL    32 t',257,66,91,black,473);
  },125);
  tile('restricted',true,()=>{
    rect(0,0,512,128,black);text('DANGER    /    危险区域',255,65,56,amber,482);
  },240);
  for(const s of ['A','B','C','01','02','03','04','05','06','07','08','09']){
    tile('mark'+s,false,()=>{
      text(s,126,136,238,white,227);
      c.globalCompositeOperation='destination-out';rect(0,122,256,6,'#000');rect(125,0,5,256,'#000');
    },800);
  }
  tile('arrow',false,()=>{
    poly(white,[[129,5],[225,104],[158,104],[158,245],[98,245],[98,104],[29,104]]);
  },850);
  tile('speed',false,()=>{
    c.fillStyle='#d72017';c.beginPath();c.arc(128,128,121,0,TAU);c.fill();
    c.fillStyle=white;c.beginPath();c.arc(128,128,101,0,TAU);c.fill();text('20',128,133,132,black,175);
  },90);
  tile('fragile',false,()=>{
    rect(0,0,256,256,'#e3ddbd');frame(10,10,236,236,black,7);
    for(const x of [79,175]){rect(x-14,69,28,72,black);poly(black,[[x,24],[x-40,78],[x+40,78]]);}
    rect(34,148,187,8,black);text('THIS WAY UP',128,188,32,black,204);text('小 心 轻 放',128,222,25,black,210);
  },160);
  tile('hazard',false,()=>{
    rect(0,0,256,256,white);frame(10,10,236,236,black);
    poly(black,[[128,12],[238,187],[18,187]]);
    poly(amber,[[128,32],[219,175],[37,175]]);
    poly(black,[[128,65],[107,118],[130,118],[119,163],[157,104],[134,104],[154,65]]);
    text('HIGH VOLTAGE',128,216,30,black,212);
  },170);
  tile('freight',false,()=>{
    rect(0,0,256,256,'#f5edcb');frame(9,9,238,238,black);
    text('SHIPMENT',127,34,32,black,208);
    text('L-0178 / R04',127,71,25,black);rect(23,90,206,3,black);
    text('T03',73,123,48,black);text('KG  1200',181,115,18,black);text('BOL 076',179,137,18,black);
    for(let n=24;n<=225;n+=3+rng()*5)rect(n,161,1+rng()*4,50,black);
    text('7 58413 06211 5',128,227,17,black);
  },160);
  tile('fan',false,()=>{
    rect(0,0,256,256,'#677172');frame(5,5,246,246,black,8);
    c.fillStyle=black;c.beginPath();c.arc(128,128,113,0,TAU);c.fill();
    c.save();c.translate(128,128);
    for(let i=0;i<8;i++) {poly('#465154',[[8,0],[70,-34],[102,-28],[99,14],[23,22]]);c.rotate(TAU/8);}
    c.restore();
    for(let r=25;r<=112;r+=11){c.beginPath();c.arc(128,128,r,0,TAU);c.lineWidth=3;c.strokeStyle='#919992';c.stroke();}
    rect(126,14,4,228,'#919992');rect(14,126,228,4,'#919992');
  },110);
  tile('vent',false,()=>{
    rect(0,0,256,256,'#172125');
    for(let i=12;i<244;i+=16){rect(8,i,240,8,'#505d60');rect(8,i,240,2,'#849191');}
    frame(5,5,246,246,'#728080',7);rect(122,7,9,244,'#6b7677');
  },290);
  tile('mesh',false,()=>{
    c.lineWidth=3.2;c.strokeStyle='#797e77';
    for(let i=-256;i<256;i+=32){
      c.beginPath();c.moveTo(0,i);c.lineTo(256,i+256);c.moveTo(0,-i);c.lineTo(256,-i-256);c.stroke();
      c.beginPath();c.moveTo(0,256-i);c.lineTo(256,-i);c.stroke();
    }
  });
  tile('drain',false,()=>{
    rect(0,0,256,256,'#222426');
    for(let i=0;i<256;i+=18){rect(i,0,8,256,'#66665c');rect(i,0,2,256,'#908f82');}
    frame(6,6,244,244,'#73756f',9);rect(0,124,256,8,'#75786c');
  },100);
  tile('logo',false,()=>{mark(33,128,2.35,white);},360);
  tile('helicopter',false,()=>{
    rect(49,34,29,188,white);rect(177,34,29,188,white);rect(67,115,120,28,white);
  },385);
  tile('cross',false,()=>{rect(0,0,256,256,'#2f805e');rect(38,102,180,52,white);rect(102,38,52,180,white);},100);
  tile('flag',false,()=>{
    rect(0,0,256,256,id?'#df6c2d':'#087889');rect(0,0,17,256,'#e9ece1');
    mark(59,128,1.85,white);
  },380);
  for(let d=0;d<4;d++)tile('grass'+d,false,()=>{
    const green=['#555c38','#a19b56','#7c8a49','#757b39','#4f572d'];
    const dry=['#9c7335','#cc9e50','#d9b05a','#c49652','#a27d3e'];
    const colors=d>1?green:dry;
    for(let j=0;j<130;j++){
      const x=125+(rng()-.5)*80,h=28+Math.pow(rng(),2)*205;
      const end=clamp01(x+(x-128)*1.35+(rng()-.5)*68);
      const step=(end-x)*.34;
      c.fillStyle=colors[Math.floor(rng()*colors.length)];
      c.beginPath();c.moveTo(x,256);c.quadraticCurveTo(x+step,256-h*.83,end,256-h);
      c.quadraticCurveTo(x+step+4,256-h*.77,x+3+rng()*6,256);c.closePath();c.fill();
      if(h>155&&rng()>.68){
        for(let k=0;k<9;k++){const t=k/9;c.fillRect(end-(end-x)*.12*t-2,256-h+t*29,5,7);}
      }
    }
    const grad=c.createLinearGradient(0,185,0,256);grad.addColorStop(0,'rgba(0,0,0,0)');grad.addColorStop(1,'rgba(25,17,8,.75)');
    c.globalCompositeOperation='source-atop';rect(0,0,256,256,grad);
  });
  tile('shrub',false,()=>{
    for(let n=0;n<39;n++){
      const root=130+rng()*30-15,tip=18+rng()*222,h=58+rng()*174;
      c.strokeStyle='#665438';c.lineWidth=4;c.beginPath();c.moveTo(root,255);c.lineTo(tip,255-h);c.stroke();
      for(let j=0;j<19;j++){
        const t=.53+rng()*.47;
        const x=root+(tip-root)*t+rng()*35-16,y=250-t*h+rng()*28-14;
        c.fillStyle=['#616c35','#4f6136','#80824a','#58683d','#909445'][Math.floor(rng()*5)];
        c.beginPath();c.ellipse(x,y,4,10,rng()*TAU,0,TAU);c.fill();
      }
    }
  });
  tile('pine',false,()=>{
    rect(124,26,7,230,'#4d463b');
    for(let i=0;i<53;i++){
      const y=12+4*i,w=(y/220)*104;
      for(const side of [-1,1]){
        const length=w*(.55+rng()*.6);
        for(let j=0;j<=length;j+=2.2)poly(rng()<.5?'#214034':'#375441',[[128+side*j,y+j*.22-9],[128+side*(j+4),y+j*.23+5],[128+side*(j+13),y+j*.28+rng()*10]]);
      }
    }
  });
  tile('seagull',false,()=>{poly('#f8f8f2',[[5,98],[85,97],[123,113],[176,93],[250,88],[177,109],[124,131],[86,112]]);});
  tile('stain',false,()=>{
    for(let i=0;i<75;i++){
      const x=rng()*256,h=12+Math.pow(rng(),2)*238,w=2+Math.pow(rng(),2)*39;
      const grad=c.createLinearGradient(0,0,0,h);
      grad.addColorStop(0,'rgba(50,35,23,.19)');grad.addColorStop(.37,'rgba(53,43,37,.075)');grad.addColorStop(1,'rgba(65,50,35,0)');
      rect(x,0,w,h,grad);
    }
  });
  tile('tread',false,()=>{
    for(let n=-10;n<30;n++){
      c.save();c.translate(128,n*10+4);
      for(const sign of [-1,1]){
        c.save();c.scale(sign,1);
        poly('rgba(26,20,14,.53)',[[1,-3],[16,-2],[60,4],[102,4],[102,9],[60,9],[1,4]]);
        rect(95,0,16,13,'rgba(34,24,16,.4)');c.restore();
      }
      c.restore();
    }
  },1750);
  for(const type of ['oil','contact'])tile(type,false,()=>{
    for(let n=0;n<(type==='contact'?1:58);n++) {
      const r=type==='contact'?127:5+rng()*34,a=rng()*TAU;
      const d=type==='contact'?0:Math.pow(rng(),2)*98;
      const x=128+Math.sin(a)*d,y=128+Math.cos(a)*d;
      const grad=c.createRadialGradient(x,y,0,x,y,r);
      grad.addColorStop(0,'rgba(23,18,14,.9)');grad.addColorStop(.52,'rgba(33,29,27,.67)');grad.addColorStop(1,'rgba(25,20,14,0)');
      rect(x-r,y-r,r*2,r*2,grad);
    }
  });
  tile('manhole',false,()=>{
    c.fillStyle='#303438';c.beginPath();c.arc(128,128,120,0,TAU);c.fill();
    c.strokeStyle='#6f7476';c.lineWidth=9;
    for(const r of [20,59,88,110]){c.beginPath();c.arc(128,128,r,0,TAU);c.stroke();}
    for(let j=0;j<24;j++){
      c.save();c.translate(128,128);c.rotate(j*TAU/24);
      rect(18,-3,87,6,'#606369');c.restore();
    }
  },290);
  tile('cracks',false,()=>{
    const fissure=(x,y,a,length,width,depth)=>{
      const n=11;
      c.lineWidth=width;c.strokeStyle='rgba(32,25,25,.86)';
      c.beginPath();c.moveTo(x,y);
      const branch=[];
      for(let j=0;j<n;j++){
        const angle=a+(rng()-.5)*1.8;
        x+=Math.cos(angle)*length/n;y+=Math.sin(angle)*length/n;
        c.lineTo(x,y);
        if(depth&&rng()<.26)branch.push([x,y,angle+(rng()>.5?1:-1),length*.45,width*.5,depth-1]);
      }
      c.stroke();for(const b of branch)fissure(...b);
    };
    for(let i=0;i<5;i++)fissure(128,128,rng()*TAU,45+rng()*78,1.2+rng()*2,2);
  });
  tile('exit',false,()=>{rect(0,0,256,256,'#176142');text('出口',128,79,75,white,221);text('EXIT',128,172,91,white,215);},150);
  tile('grid',false,()=>{
    frame(6,6,244,244,white,8);
    for(let i=0;i<4;i++)rect(9,53+47*i,237,8,white);
  },420);
  const texture=c?new CanvasTexture(canvas):new Texture();
  texture.colorSpace=SRGBColorSpace;
  texture.anisotropy=4;
  return {rects,texture};
}
function clamp01(v){return Math.min(253,Math.max(3,v));}

