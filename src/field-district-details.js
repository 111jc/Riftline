import {CanvasTexture,Texture,MeshStandardMaterial,SRGBColorSpace} from 'three';
import {randomSequence,tint,TAU} from './field-mesh.js';
import {facade} from './field-buildings.js';

const sides=[-1,1],opposite={e:'w',w:'e',s:'n',n:'s'};
const black=0x26333a,metal=0x657375,aluminium=0xa5ada8,ivory=0xe6dfc8;
const vermilion=0xbf4a2a,amber=0xe6a434,brass=0xb68b47,blue=0x246575;
const forest=0x405a40,timber=0x7a6047,teak=0xb69162,coal=0x34352e;
const mid=(o,k)=>(o[k+'0']+o[k+'1'])*.5;
const paint='paint',sign='districtType';
const flip=s=>s>0?'s':'n';
const sideX=s=>s>0?'e':'w';
const dist=(g,k,p,w,h,normal,rot=0,col=0xffffff)=>g.card(k,...p,w,h,normal,rot,col,sign);
const mark=(g,k,p,w,h,normal,rot=0,col=0xffffff)=>g.card(k,...p,w,h,normal,rot,col,'grime');

// Each district has its own small atlas. It is constructed only on the first
// high-quality visit. Stencilling, paper fibres and route diagrams are seeded.
function atlas(s,city){
 if(s.materials[sign])return;
 const rng=randomSequence(city?559920:755114);
 const canvas=typeof document==='undefined'?null:document.createElement('canvas');
 if(canvas)canvas.width=canvas.height=1024;
 const c=canvas?.getContext('2d');
 const warm='#f6edd6',amber='#fdad42',blue='#16435a',dark='#192c34',red='#a13c2d',green='#125449';
 const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
 function line(x,y,x2,y2,col,width=2){
  c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.lineWidth=width;c.strokeStyle=col;c.stroke();
 }
 function words(str,x,y,size,col=warm,w=235,anchor='left'){
  c.fillStyle=col;c.font='bold '+size+'px "Microsoft YaHei", Arial, sans-serif';c.textAlign=anchor;
  c.textBaseline='middle';c.fillText(str,x,y,w);
 }
 function disc(x,y,r,col){
  c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
 }
 let index=0;
 const tile=(id,draw)=>{
  const x=(index%4)*256,y=(index>>2)*128;index++;
  if(y>896)throw Error('District atlas full');
  s.atlas.rects[id]=[(x+3)/1024,1-(y+125)/1024,(x+253)/1024,1-(y+3)/1024];
  if(!c)return;
  c.save();c.translate(x,y);c.beginPath();c.rect(0,0,256,128);c.clip();draw();
  c.globalCompositeOperation='source-atop';
  for(let i=0;i<412;i++){
   const u=rng()*257,v=rng()*128;
   rect(u,v,.44+rng()**5*8,.45+rng()*1.7,rng()>.56?'#ffffff24':'#24180831');
  }
  c.restore();
 };
 const board=(id,a,b,bg,accent=amber)=>{
  tile(id,()=>{
   rect(0,0,256,128,bg);rect(8,7,5,114,accent);
   rect(22,83,222,2,accent);words(a,23,46,38,warm,214);words(b,24,103,16,accent,213);
  });
 };
 board('firstKit','急 救 箱','MEDICAL   •   01',red,warm);
 board('panelPower','配电柜','DANGER     /     380 V',dark,amber);
 board('wayOut','出口  →','E X I T     /    02',green,warm);
 board('svcOnly','维护通道','SERVICE    /    STAFF',blue,warm);
 board('freshAir','循环机组','AC     /     02 - B',dark,'#aee3e1');
 tile('wiring',()=>{
  rect(0,0,256,128,'#d4d3ba');rect(9,9,238,25,dark);words('CONTROL    /    017',17,22,16);
  for(let i=0;i<5;i++){
   rect(14,44+i*14,75+rng()*29,5,metalCSS(i));rect(128,44+i*14,52+rng()*48,4,'#474d46');
  }
  for(let x=197;x<241;x+=4)rect(x,73,1+rng()*2,38,dark);
 });
 function metalCSS(i){return ['#264553','#58726a','#84644d'][i%3];}
 tile('drainLid',()=>{
  rect(0,0,256,128,'#656d67');rect(6,7,244,114,'#383e3d');
  for(let j=0;j<2;j++)for(let i=0;i<16;i++){
   rect(12+14.7*i,13+j*53,9.5,47,'#11191c');
   rect(12+14.7*i,13+j*53,1.8,45,'#9c9d8a');
  }
  for(const x of [12,244])for(const y of [12,116])disc(x,y,3,'#afb5a6');
 });
 tile('workChevrons',()=>{
  rect(0,0,256,128,'#db7133');for(let i=-1;i<5;i++)line(i*76-69,133,i*76,0,'#f2e8d4',35);
  for(const x of [9,247])for(const y of [11,117])disc(x,y,3.6,dark);
 });
 tile('trailMap',()=>{
  rect(0,0,256,128,city?'#e8e7d9':'#b2b882');
  if(city){
   for(let i=0;i<6;i++)for(let j=0;j<4;j++)rect(7+41*i,8+29*j,37,24,i===2&&j===2?'#8ebb99':'#c8d0cb');
   for(let j=0;j<3;j++){
    const col=[red,'#008579','#25718d'][j],y=34+j*28;
    line(15,y,110,y,col,6);line(110,y,151,y-21,col,6);line(151,y-21,241,y-21,col,6);
    for(let i=0;i<7;i++){const x=18+i*36;disc(x,x<112?y:x<150?y-15:y-21,5,col);disc(x,x<112?y:x<150?y-15:y-21,2.5,warm);}
   }
  }else{
   for(let j=0;j<20;j++){
    c.beginPath();c.strokeStyle=j%5?'#465f3b66':'#607944';c.lineWidth=1;
    for(let i=0;i<=90;i++)c.lineTo(128+(22+j*6)*Math.cos(i*TAU/90)+8*Math.sin(i*.36),64+(13+j*4)*Math.sin(i*TAU/90)+5*Math.cos(i*.74));
    c.stroke();
   }
   c.beginPath();c.moveTo(0,88);c.bezierCurveTo(67,8,129,134,256,43);c.strokeStyle='#27798d';c.lineWidth=9;c.stroke();
   for(let j=0;j<3;j++){
    const x=51+j*72;
    line(x-11,22,x+6,112,warm,7);line(x-11,22,x+6,112,'#995125',3);
    disc(x,61,7,red);disc(x,61,3,warm);
   }
  }
  rect(6,6,83,19,dark);words(city?'中环站 07':'流域图 64',12,16,12,warm,72);
  rect(178,102,72,18,warm);words(city?'LINE   07':'1 : 12 500',183,112,12,dark,59);
 });
 tile('note',()=>{
  rect(0,0,256,128,'#e8dfc6');words(city?'中 环 日 报':'采样日志',10,22,27,dark,142);rect(8,38,238,2,red);
  for(let h=0;h<2;h++)for(let j=0;j<8;j++)rect(12+116*h,48+8.5*j,76+24*rng(),3.6,'#454f48');
  rect(155,46,86,47,city?'#326d8b':'#6b7d49');
  for(let j=0;j<12;j++)rect(159+j*6.2,81-j%3*7,4,9+j%3*7,'#e1ddd3');
  disc(221,22,11,red);
 });
 tile('meter',()=>{
  rect(0,0,256,128,'#122021');rect(6,6,244,116,'#374441');rect(13,15,230,64,'#0a2728');
  words(city?'07    18:42':'VHF  156.70',21,48,37,'#85ecaf',209);
  for(let j=0;j<9;j++)rect(17+25*j,87,18,22,j>6?amber:'#728679');
 });
 tile('slat',()=>{
  rect(0,0,256,128,'#202a2b');
  for(let i=0;i<13;i++){
   rect(5,6+i*9,246,5,'#647071');rect(5,6+i*9,246,1.3,'#a1aba2');
  }
  for(const x of [7,126,246])rect(x,2,3,123,'#849492');
 });
 tile('wetFilm',()=>{
  c.save();c.translate(128,64);c.scale(1,.5);
  c.beginPath();
  for(let j=0;j<94;j++){
   const a=TAU*j/94,r=84+11*Math.sin(a*3.1)+8*Math.cos(a*7.2)+18*rng();
   c.lineTo(Math.sin(a)*r,Math.cos(a)*r);
  }
  c.closePath();
  const pool=c.createRadialGradient(0,0,16,0,0,113);
  pool.addColorStop(0,'#fdfbedd9');pool.addColorStop(.64,'#fcfffcc8');
  pool.addColorStop(.93,'#faf9fa32');pool.addColorStop(1,'#faf9fa07');
  c.fillStyle=pool;c.fill();c.restore();
 });
 if(city){
  const stores=[
   ['见 山 书 店','HILLSIDE  BOOKS','本月新书','READING CLUB','#193644','#f3bf6d'],
   ['南 岸 咖 啡','SOUTH  BANK  CAFE','手冲咖啡','HOUSE BLEND','#793420','#ffd59b'],
   ['十四号便利店','OPEN   24  /  7','每日鲜食','FRESH DAILY','#136459','#8feaba'],
   ['云 上 影 城','SKYLINE  CINEMA','今日放映','SCREEN  01','#242840','#fe7658']
  ];
  stores.forEach(([name,brand,title,sub,bg,ink],i)=>{
   board('brand'+i,name,brand,bg,ink);
   tile('display'+i,()=>{
    rect(0,0,256,128,bg);rect(9,8,238,112,ink);rect(12,11,232,106,bg);
    words(title,22,42,28,warm,130);words(sub,22,74,14,ink,124);
    rect(22,91,89,3,ink);
    if(i===0){
     for(let j=0;j<4;j++){rect(151+j*20,46-j*4,18,59+j*4,[warm,ink,'#63878c','#d86b41'][j]);rect(153+j*20,83,13,5,bg);}
    }else if(i===1){
     disc(212,70,19,ink);disc(212,70,12,bg);rect(146,52,62,39,ink);rect(143,94,77,5,warm);
     for(let i=0;i<3;i++)line(155+i*16,44,163+i*16,29,warm,2.4);
    }else if(i===2){
     disc(189,64,39,ink);words('24h',158,66,35,bg,63);
    }else{
     disc(189,60,36,ink);
     for(let j=0;j<5;j++)disc(189+22*Math.sin(TAU*j/5),60+22*Math.cos(TAU*j/5),7,bg);
     line(181,99,229,99,warm,3);
    }
   });
   tile('shelf'+i,()=>{
    rect(0,0,256,128,'#202121');
    const hues=['#bb5a32','#b68e55','#3a6668','#d3ccb0','#783831','#5d6a53','#39404c','#979992'];
    for(let j=0;j<3;j++){
     let p=8;const y=43+j*39;
     while(p<240){
      const width=i===0?6+rng()*10:i===3?42:15+rng()*7;
      const h=25+10*rng(),col=hues[Math.floor(rng()*hues.length)];
      if(i===0||i===3){
       rect(p,y-h,width-1,h,col);rect(p+2,y-h+5,width-4,3,warm);rect(p+2,y-6,width*.4,2,warm);
       if(i===3)disc(p+width*.5,y-h*.44,6,ink);
      }else{
       rect(p+3,y-h+5,width-5,h-4,col);rect(p+6,y-h,width-11,5,ink);
       rect(p+4,y-h*.53,width-7,h*.27,ink);rect(p+5,y-h*.44,width-10,2,bg);
      }
      p+=width;
     }
     rect(0,y,256,5,'#b6956f');rect(0,y,256,1,warm);
    }
    rect(2,0,5,128,'#5d5042');rect(248,0,5,128,'#5d5042');
   });
  });
  board('busLine','27  中央广场','MIDTOWN      /      EXPRESS','#092a2c','#f7cf71');
  board('busNext','中环站   →','LINE  07    /    TRANSFER',green,'#a2eac4');
  board('metroEast','东口   E2   →','CENTRAL  AVE.     /    EAST',blue,'#fadc7c');
  board('metroWest','←   W1  西口','WEST     /     BOOKS',blue,'#fadc7c');
  board('dispatch','装卸区','LOADING  ONLY',red,warm);
  tile('busLane',()=>{words('公 交 专 用',128,68,66,'white',226,'center');});
  board('hours','营业时间','08:00  –  22:00',dark,warm);
 }else{
  ['河谷站','气象台','样本室','巡林点','泵房','电台站','观察所','补给仓','监测台','护林站'].forEach((name,i)=>{
   board('hut'+i,(i<9?'0':'')+(i+1)+'   '+name,'SECTOR   64    /    FIELD '+(i+1),i%3===1?'#8e3f27':green,i%3===2?warm:'#ffcc76');
  });
  board('flood','汛期涨水','CHECK   WATER   LEVEL',red);
  board('sample','样本冷藏','COLD   STORAGE',blue);
  board('trail','木桥限行','SINGLE   FILE',green);
  board('radio','无线电台','VHF   /   156.70',green);
  board('east','东岸   C  →','EAST    /    PIER  03',green);
  board('west','←  A   西岸','WEST    /    PIER  01',green);
  tile('meterRule',()=>{
   rect(0,0,256,128,warm);
   for(let j=0;j<20;j++)rect(j*12.8,5,8,j%5?50:113,j%10<5?red:dark);
   for(let i=0;i<4;i++)words(String(i+1),i*64+15,91,36,dark,32);
  });
  tile('walk',()=>{
   for(let i=0;i<3;i++){line(44+i*62,18,87+i*62,64,'#efce74',18);line(44+i*62,110,87+i*62,64,'#efce74',18);}
  });
  tile('vitals',()=>{
   rect(0,0,256,128,'#d2c59b');words('野外监测',10,25,23,dark,146);
   for(let j=0;j<3;j++){
    const y=57+j*27;
    line(10,y,235,y,'#6e7b68');
    for(let x=15;x<229;x+=6)line(x,y+5*Math.sin(x*.14+j*5),x+6,y-12*rng(),j===2?red:green,2);
   }
  });
 }
 const texture=canvas?new CanvasTexture(canvas):new Texture();
 texture.name=city?'Meridian / commerce and transit':'Canopy / field survey';
 texture.colorSpace=SRGBColorSpace;texture.anisotropy=4;
 s.zoneTextures.add(texture);
 s.materials[sign]=new MeshStandardMaterial({vertexColors:true,map:texture,alphaTest:.37,
   metalness:.057,roughness:.674,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 s.materials.districtWet=new MeshStandardMaterial({vertexColors:true,map:texture,metalness:.39,roughness:.155,
   envMapIntensity:1.06,transparent:true,opacity:.564,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
}

// Use the shared atlas for the faded edge of each small film of water.
function damp(g,x,y,z,w,h,seed,color=0x4b6164,angle=0){
 const rng=randomSequence(seed);
 g.card('wetFilm',x,y,z,w*(.78+rng()*.224),h*(.79+rng()*.193),'u',angle+(rng()-.5)*.22,color,'districtWet');
}
function wallTool(g,w){
 const {p,dims,side,grid}=w;
 const bx=(u,y,f,width,h,d,col,key=paint)=>g.box(...p(u,y,f),...dims(width,h,d),col,key);
 const tube=(a,b,r,col)=>g.pipe(p(...a),p(...b),r,col,paint,7,false);
 const print=(id,u,y,f,width,h,rot=0)=>dist(g,id,p(u,y,f),width,h,f<0?opposite[side]:side,rot);
 const weather=(u,y,f,width,h)=>mark(g,'stain',p(u,y,f),width,h,f<0?opposite[side]:side);
 const owner=(j,i,fn)=>{const b=grid[j]?.[i];if(b)g.own(b,()=>fn(b));};
 return {bx,tube,print,weather,owner,p};
}

// Clip a large print to the same wall courses that hold it. A broken bay
// changes only its own stencilled area, including on a later detail upgrade.
function splitSign(ctx,w,key,row,cy,f,height){
 const {g,surfaces}=ctx,{grid,side,p}=w;
 const count=grid[row].length,half=count/2;
 const [l,b,r,t]=surfaces.atlas.rects[key];
 for(let j=0;j<2;j++){
  const pane=grid[row][half-1+j];if(!pane)continue;
  const left=(f>0?j:1-j)*.5;
  g.own(pane,()=>dist(g,[l+left*(r-l),b,l+(left+.5)*(r-l),t],p(j-.5,cy,f),1,height,f>0?side:opposite[side]));
 }
}

function shopFront(ctx,shop,w){
 const {g}=ctx,{id,accent}=shop,{side,back,len,grid}=w;
 const {bx,tube,owner,print}=wallTool(g,w);
 if(back)return;
 const count=len/2;
 const address='display'+(id-1);
 for(const sideSign of sides){
  const a=sideSign<0?count-2:count+1;
  for(let j=0;j<3;j++)owner(j,a,()=>{
   const y=(j+.5)*1.06,u=sideSign*1.034;
   bx(u,y,0,.082,1.055,.412,black);
   bx(u+sideSign*.043,y,.203,.031,1.054,.024,aluminium);
   if(j===0)bx(sideSign*1.419,.084,-.181,.82,.132,.045,black);
   if(j!==1)return;
   if(sideSign<0){
    bx(-1.53,1.687,.189,.765,.471,.057,black);
    print('brand'+(id-1),-1.53,1.69,.223,.714,.387);
    bx(-1.388,1.31,.197,.28,.189,.054,accent);
    print('wiring',-1.388,1.31,.229,.248,.157);
   }else{
    bx(1.493,1.709,.205,.851,.56,.071,black);
    print(id===3?'brand2':'hours',1.493,1.708,.247,.807,.506);
    bx(1.321,1.284,.218,.193,.234,.091,metal);
    print('meter',1.321,1.291,.266,.159,.157);
   }
  });
  owner(3,sideSign<0?count-1:count,()=>{
   const u=sideSign*.5;
   bx(u,3.19,-.036,1,.151,.418,black);
   bx(u,3.095,.162,.981,.069,.058,aluminium);
   bx(u,3.187,.182,.811,.039,.039,ivory);
   bx(u,3.63,-.193,1,.562,.064,black);
  });
  // Chamfered door guides and recessed threshold on the existing opening.
  owner(0,a,()=>{
   bx(sideSign*.5,.014,.049,.997,.027,.346,metal);
   bx(sideSign*.5,.026,.146,.996,.012,.029,black);
   bx(sideSign*.5,.027,-.034,.996,.011,.018,aluminium);
  });
 }
 splitSign(ctx,w,'wayOut',3,3.63,-.234,.482);
 // Removable decals on only a narrow part of each window. The centre
 // remains transparent and usable as a sight line from either side.
 for(const [i,b] of grid[1].entries()){
  if(!b||b.kind!=='glass')continue;
  const u=i+.5-count;
  g.own(b,()=>{
   bx(u,1.205,.018,.965,.038,.017,accent);
   bx(u,1.263,.02,.963,.012,.017,aluminium);
   if(i===count-3){
    print(address,u,1.612,.024,.743,.42);
    print('brand'+(id-1),u,1.612,-.024,.743,.42);
   }
  });
  owner(2,i,()=>{
   bx(u,3.086,-.049,.982,.128,.142,accent);
   bx(u,3.015,-.062,.977,.019,.161,metal);
   if((id+i)%3===0){
    for(let k=0;k<4;k++)bx(u,2.986-k*.045,-.083,.956,.022,.051,ivory);
   }
  });
 }
 // Short edge conduit on the canopy. Stop at the lintel sign.
 for(let i=0;i<len;i++){
  const u=i+.5-count;
  if(Math.abs(u)<2)continue;
  owner(3,i,()=>{
   bx(u,3.148,1.515,1,.102,.078,metal);
   bx(u,3.206,1.528,1,.019,.091,aluminium);
   if(i%3===1){
    tube([u-.311,3.196,1.296],[u-.311,4.049,.298],.021,aluminium);
    bx(u-.311,3.966,.326,.098,.133,.128,metal);
   }
  });
 }
}

function backWall(ctx,shop,w){
 const {g}=ctx,{id,accent}=shop,{len,grid,p}=w;
 const {bx,tube,owner,weather,print}=wallTool(g,w);
 // Downpipes and clipped cable channels terminate exactly at the base
 // of each destructive bay. Nothing bridges a door or a destroyed course.
 for(const i of [1,9,14]){
  const pos=i+.5-len/2;
  for(let j=0;j<4;j++)owner(j,i,()=>{
   const bot=j*1.06,top=bot+1.06;
   tube([pos,bot,.277],[pos,top,.277],.064,metal);
   tube([pos+.155,bot,.244],[pos+.155,top,.244],.026,aluminium);
   bx(pos+.048,bot+.659,.219,.325,.062,.091,black);
   bx(pos+.047,bot+.656,.359,.327,.038,.036,aluminium);
   if(j===0){
    tube([pos,.22,.29],[pos,.097,.494],.088,metal);
    dist(g,'drainLid',p(pos,.024,.622),.584,.308,'u',Math.PI/2);
   }
   if(j<3&&i!==1)weather(pos+.057,bot+.528,.181,.612,.924);
  });
 }
 for(const i of [2,8,11,12]){
  const u=i+.5-len/2;
  owner(1,i,()=>{
   bx(u,1.583,.24,.842,.925,.136,i===8?accent:0x818b86);
   bx(u,1.579,.312,.781,.839,.04,aluminium);
   if(i===8){
    print('panelPower',u,1.696,.338,.648,.337);
    bx(u,1.293,.336,.618,.041,.016,ivory);
   }else{
    print(i===2?'svcOnly':'slat',u,1.675,.34,.649,.353);
    print('wiring',u-.089,1.318,.34,.379,.167);
   }
   bx(u+.292,1.39,.35,.032,.164,.041,black);
  });
  owner(2,i,()=>{
   tube([u,2.125,.236],[u,2.78,.236],.034,metal);
   bx(u,2.851,.24,.271,.231,.14,accent);
   print('wiring',u,2.857,.318,.21,.14);
  });
 }
 for(let i=0;i<len;i++){
  const u=i+.5-len/2;
  owner(2,i,()=>{
   bx(u,2.91,.207,1,.076,.088,metal);
   bx(u,2.984,.196,1,.026,.043,black);
   if(i%2===0)bx(u-.413,2.935,.256,.049,.199,.042,aluminium);
  });
  if(i%3===0)owner(0,i,()=>weather(u,.627,.185,.964,.651));
 }
 for(const i of [7,10,13]){
  const u=i+.5-len*.5;
  owner(2,i,()=>{
   bx(u,2.476,.294,.821,.549,.233,0xc8c5b9);
   bx(u,2.75,.299,.884,.044,.263,aluminium);
   g.card('fan',...p(u-.145,2.47,.416),.443,.443,w.side);
   print('slat',u+.213,2.46,.417,.268,.228);
   print('freshAir',u+.208,2.645,.417,.261,.089);
   bx(u,2.19,.268,.849,.062,.303,black);
  });
 }
 // Inside a shop the reverse wall has its own shelving and service door.
 for(let i=0;i<len;i++){
  const u=i+.5-len/2;
  owner(0,i,()=>bx(u,.094,-.18,1,.187,.077,black));
  if(i<2||i>len-3)continue;
  const door=i===6;
  for(let j=0;j<3;j++)owner(j,i,()=>{
   const y=(j+.5)*1.06;
   if(door){
    bx(u,y,-.206,.885,1.057,.071,metal);
    for(const q of sides)bx(u+q*.451,y,-.219,.046,1.052,.092,black);
    if(j===1){
     print('svcOnly',u,1.644,-.255,.594,.29);
     bx(u+.314,1.123,-.267,.188,.034,.061,aluminium);
    }
    return;
   }
   if(j===0){
    bx(u,.694,-.203,.983,.665,.103,accent);
    bx(u,.938,-.223,.968,.096,.117,metal);
    bx(u,.891,-.305,.273,.026,.051,aluminium);
   }else if(j===1){
    bx(u,y,-.2,.984,1.034,.079,black);
    for(const q of sides)print('shelf'+(id-1),u,y+q*.235,-.25,.94,.459);
    bx(u,y,-.26,.977,.054,.147,accent);
   }else{
    bx(u,2.157,-.222,.984,.094,.133,accent);
    if(i===3||i===11)print(i===3?'display'+(id-1):'brand'+(id-1),u,2.611,-.192,.88,.536);
    if(i===8)print('trailMap',u,2.633,-.192,.829,.544);
   }
  });
 }
}

function shopFloor({g},{x,z,id,accent}){
 const rng=randomSequence(8297+id*5317),book=id===1;
 const key=book?'wood':'slab';
 const color=[0,0xb49473,0xada693,0xcacbc3,0x516477][id];
 const nx=book?38:16,nz=book?9:18;
 const width=13.68/nx,depth=15.65/nz;
 const y=.008;
 for(let i=0;i<nx;i++){
  const x0=x-6.84+i*width,x1=x0+width-.008;
  const jog=book&&(i%2)?depth*.5:0;
  for(let j=0;j<nz+(jog?1:0);j++){
   const z0=Math.max(z-7.825,z-7.825+j*depth-jog);
   const z1=Math.min(z+7.825,z-7.825+j*depth+depth-jog-.009);
   const col=tint(color,(book?.81:.91)+rng()*(book?.27:.17));
   const shade=(i===0||i===nx-1||j===0||j===nz-1)?.79:1;
   g.face(key,tint(col,shade),[x0,y,z0],[x0,y,z1],[x1,y,z1],[x1,y,z0]);
  }
 }
 for(const k of sides){
  g.box(x+k*2.614,.012,z,.034,.008,7.238,accent,paint);
  mark(g,'contact',[x+3.72*k,.013,z],1.97,7.99,'u');
  for(let n=0;n<4;n++)dist(g,'note',[x+k*(1.54+rng()),.018,z-3+rng()*6],.207+rng()*.1,.196,'u',rng()*TAU,0xc3baa3);
 }
}

function shopFigures(ctx,shop){
 const {g}=ctx,{id,accent}=shop;
 for(const {s,x,z,b} of shop.counters)g.own(b,()=>{
  for(const side of sides){
   const plane=x+side*.603;
   for(let j=0;j<4;j++){
    const at=z+(j-1.5)*1.59;
    dist(g,'shelf'+(id-1),[plane, .641,at],1.575,1.043,sideX(side));
    g.box(x+side*.586,.099,at,.062,.102,1.584,black,paint);
    g.box(x+side*.587,1.178,at,.066,.042,1.584,accent,paint);
    g.box(x+side*.592,.635,at+.79,.049,1.042,.037,metal,paint);
   }
   g.box(x,.62,z+side*3.204,1.086,1.03,.03,accent,paint);
   dist(g,'brand'+(id-1),[x,.768,z+side*3.224],.886,.43,flip(side));
  }
  // Countertop scale objects preserve the shop's existing cover height.
  const point=z+s*2.643,y=1.257;
  g.box(x,y+.056,point,.431,.104,.419,black,paint);
  g.box(x+.059,y+.125,point,.151,.156,.076,metal,paint);
  g.box(x+.044,y+.275,point,.478,.273,.064,black,paint);
  for(const t of sides)dist(g,t===s?'brand'+(id-1):'meter',[x+.044,y+.274,point+t*.035],.429,.212,flip(t));
  g.box(x-.26,y+.026,point,.141,.052,.362,metal,paint);
  dist(g,'note',[x-.082,y+.003,z+s*1.859],.38,.277,'u',.23);
  if(id===1||id===4){
   for(let j=0;j<3;j++){
    const a=z-.87+j*.484;
    for(let k=0;k<4-j%2;k++)g.box(x-.17*(j%2), y+.019+.038*k,a,.37,.036,.252,
     [0x39576a,ivory,vermilion,0x668787][(j+k)%4],paint,.027*k-.079*j);
    dist(g,'display'+(id-1),[x-.17*(j%2),y+.04*(4-j%2),a],.333,.226,'u',.045);
   }
  }else{
   if(id===2){
    const v=z-s*1.69;
    g.box(x,y+.034,v,.537,.064,.791,black,paint);
    g.box(x+s*.197,y+.223,v,.142,.436,.711,metal,paint);
    g.box(x,y+.428,v,.517,.159,.773,aluminium,paint);
    g.box(x-s*.249,y+.429,v,.042,.124,.716,black,paint);
    for(const t of sides){
     g.disc(x-.086*s,y+.31,v+t*.179,.076,.084,black,paint,8);
     g.box(x-s*.176,y+.295,v+t*.18,.203,.035,.054,black,paint);
     g.disc(x-.068*s,y+.124,v+t*.179,.065,.103,ivory,paint,8,.073);
     g.disc(x-.068*s,y+.177,v+t*.179,.059,.007,0x482e1f,paint,8);
     g.disc(x,y+.546,v+t*.188,.084,.076,ivory,paint,8);
    }
    dist(g,'meter',[x-.275*s,y+.43,v],.19,.081,sideX(-s));
    for(let n=0;n<8;n++)g.box(x-s*.131,y+.073,v+(n-3.5)*.085,.242,.012,.024,metal,paint);
   }
   for(let j=0;j<5;j++){
    const iz=z-.8+j*.316,ix=x+s*.112;
    g.disc(ix,y+.087,iz,.067,.171,id===2?ivory:0x338675,paint,8,.081);
    g.disc(ix,y+.18,iz,.083,.022,black,paint,8);
    g.disc(ix,y+.101,iz,.079,.048,accent,paint,8);
   }
  }
 });
}

// No colliders or global scene RNG calls belong here. When a wall has been
// punctured its replacement geometry is already owned by the fracture system.
export function districtDetails(ctx,level){
 if(!ctx.district)return;
 const city=ctx.zone===7,base=ctx.g;
 atlas(ctx.surfaces,city);
 const g={...base,own:(owner,fn)=>{if(owner&&!owner.cuts)base.own(owner,fn);}};
 const local={...ctx,g};
 if(city){
  if(level===2){
   for(const shop of ctx.district.shops){
    for(const wall of shop.walls)if(!wall.back)shopFront(local,shop,wall);
    shopFigures(local,shop);
   }
   stops(local);
  }
  if(level===3){
   for(const shop of ctx.district.shops){
    shopFloor(local,shop);
    for(const wall of shop.walls)if(wall.back)backWall(local,shop,wall);
   }
   crossing(local);
  }
  if(level===4){
   for(const shop of ctx.district.shops){
    for(const wall of shop.walls)shopWear(local,shop,wall);
    roofPlant(local,shop);
   }
  }
  if(level===5){
   towerServices(local);
   cityRoads(local);
  }
 }else{
  if(level===2){
   for(const [id,hut] of ctx.woodCamps.entries())hutEdges(local,hut,id);
  }
  if(level===3){
   crossings(local);
   bridgeWear(local);
  }
  if(level===4){
   for(const [id,hut] of ctx.woodCamps.entries())hutSurvey(local,hut,id);
  }
  if(level===5){
   for(const [id,hut] of ctx.woodCamps.entries())hutMoisture(local,hut,id);
  }
 }
}

export function releaseDistrictDetails(ctx){
 const s=ctx.surfaces,t=s.materials[sign];
 if(!t)return;
 s.zoneTextures.delete(t.map);
 t.map.dispose();
 t.dispose();s.materials.districtWet.dispose();
 delete s.materials[sign];delete s.materials.districtWet;
}

function crossings(ctx){
 const {g}=ctx;
 for(const {x,z,width,h,length,main,panels,anchors} of ctx.district.bridges){
  for(const {b,f,a} of anchors)g.own(b,()=>{
   const u=mid(b,'x'),v=z+f,s=Math.sign(f);
   const high=b.y1;
   // Wooden bollard lashings are deliberately just outside the rail.
   for(const y of [h+.49,h+.879]){
    g.pipe([u,y-.051,v],[u,y+.051,v],.161,teak,paint,8,false);
    g.pipe([u,y+.019,v],[u,y+.048,v],.165,brass,paint,8,false);
   }
   if(high-h>2){
    for(const k of sides){
     const point=[u-a*.104,h+1.713,v+k*.193];
     g.box(u-a*.104,h+1.707,v+k*.132,.46,.333,.103,coal,paint);
     dist(g,'trail',point,.448,.306,flip(k));
    }
    const hanger=u-a*.657,top=high-.607;
    g.box(hanger,top+.182,v,.045,.376,.045,metal,paint);
    g.disc(hanger,top,v,.142,.144,0x424d47,paint,9,.072);
    g.disc(hanger,top-.126,v,.083,.172,0xffd899,'light',8);
   }
   if(h>1&&a===1){
    g.box(u+.132,h*.42,v,.069,h*.76,.254,ivory,paint);
    dist(g,'meterRule',[u+.172,h*.42,v],h*.714,.214,'e',Math.PI/2);
   }
  });
  for(const [j,{v,dz,b}] of panels.entries())g.own(b,()=>{
   const stripe=id=>dist(g,'walk',[x,h+.017,v],.641,.439,'u',id*Math.PI/2,0xe8d4a4);
   if(j===1||j===panels.length-2)stripe(j===1?-1:1);
   for(const a of sides){
    const u=x+a*(width*.5-.09),w=width*.5-.355;
    g.box(x+a*w,h+.013,v,.039,.012,dz*.876,0xcf9b48,paint);
    for(const y of [h+.509,h+.918]){
      g.pipe([u,y-.049,v],[u,y+.049,v],.071,0x95693b,paint,6,false);
      g.pipe([u,y+.031,v],[u,y+.052,v],.074,0xc99b54,paint,6,false);
      const top=y+.011;
      for(const k of [-1,1])g.pipe([u,top,v+k*dz*.5],[u,top-.089,v],.0264,0x866843,paint,5,false);
    }
    if(j%4===0){
      const col=j%8===0?vermilion:amber;
      g.pipe([u,h+.973,v],[u,h+1.055,v],.079,coal,paint,7,false);
      g.pipe([u,h+1.043,v],[u,h+1.119,v],.062,col,'light',7,false);
      g.disc(u,h+1.131,v,.074,.029,coal,paint,7);
    }
   }
   if(main&&[2,panels.length-3].includes(j)){
    // Four white tape sectors on each rescue ring.
    const side=j===2?-1:1,xc=x+side*(width*.5+.021),y=h+.655;
    const hoop=t=>[xc,y+Math.sin(t)*.252,v+Math.cos(t)*.252];
    for(let i=0;i<16;i++)g.pipe(hoop(TAU*i/16),hoop(TAU*(i+1)/16),.054,i%4===0?ivory:0xd75423,paint,7,false);
    g.box(xc-side*.066,y+.29,v,.162,.091,.118,metal,paint);
   }
  });
 }
 for(const {x,z,board,posts,dir} of ctx.district.gates){
  for(const [i,b] of posts.entries())g.own(b,()=>{
   const u=mid(b,'x'),sgn=i===0?-1:1;
   g.box(u+sgn*.038,1.873,z+dir*.228,.532,.641,.11,black,paint);
   dist(g,i===0?'west':'east',[u+sgn*.038,1.883,z+dir*.292],.493,.502,flip(dir));
   for(const k of sides){
    g.box(u+k*.161,3.837,z+dir*.241,.028,1.313,.032,brass,paint);
    g.box(u+k*.14,.495,z+dir*.324,.04,.51,.039,coal,paint);
   }
  });
  g.own(board,()=>{
   for(let i=-6;i<=6;i++){
    const u=x+i*.822;
    g.box(u,4.909,z+dir*.197,.041,.042,.023,aluminium,paint);
    if(i%2)g.box(u,5.348,z+dir*.197,.041,.042,.023,aluminium,paint);
   }
   for(const k of sides){
    g.bar([x+k*2.49,4.491,z],[x+k*2.49,4.065,z],.029,metal,paint);
    g.box(x+k*2.49,4.071,z,.667,.113,.203,black,paint);
    g.box(x+k*2.49,4.014,z,.571,.047,.143,0xffdb8b,'light');
   }
  });
 }
}
function bridgeWear(ctx){
 const {g,plates}=ctx;
 for(const {x,z,h,width,panels,anchors} of ctx.district.bridges){
  for(const [j,{v,dz,b}] of panels.entries())g.own(b,()=>{
    const s=(j%2?1:-1),u=x+s*(width*.5-.613);
    if(j%3!==1){
     damp(g,u,h+.014,v,1.174,dz*.91,341959+j*1357,0x514335,.051);
     mark(g,'oil',[u-.1*s,h+.011,v],1.13,dz*.79,'u',-.221);
    }
    g.card(plates.litter,u+.227*s,h+.022,v,.554,.779,'u',j*.83,0xaa8e5b,'frond');
    if(j%4===1)mark(g,'tread',[x-s*.248,h+.013,v],.161,dz*.76,'u',.047,0xddb68c);
    if(j%4===2){
     const edge=x+s*width*.5;
     g.card(plates.vines,edge+s*.087,h-.257,v,1.157,.657,sideX(s),-.093,0x97af73,'frond');
    }
  });
  for(const {b,a,f} of anchors)g.own(b,()=>{
    const u=mid(b,'x'),v=z+f;
    g.card(plates.vines,u+.156*a,h+.191,v,.663,.884,sideX(a),0,0x77944c,'frond');
    if(h>=1.47){
      g.card(plates.reeds,u+a*.122,.385,v,.845,.772,[.951,.04,.301],.114,0xbeca91,'frond');
    }
    mark(g,'stain',[u+a*.151,h*.428,v],.265,h*.787,sideX(a));
  });
 }
 for(const {x,z,dir,posts} of ctx.district.gates){
  for(const b of posts)g.own(b,()=>{
   const u=mid(b,'x');
   mark(g,'contact',[u,.011,z],2.311,1.771,'u');
   g.card(plates.vines,u,3.439,z+dir*.24,.71,1.448,flip(dir),.197,0x83a559,'frond');
  });
  for(let j=0;j<5;j++){
   const xx=x-3.9+j*1.798,zz=z+(j%2?1:-1)*1.84;
   damp(g,xx,.016,zz,1.273,2.231,j*90917+168081,0x4e5b41,.94);
   mark(g,'oil',[xx,.013,zz],1.392,1.958,'u',1.83);
   mark(g,'tread',[xx,.022,zz],.246,2.48,'u',.142,0x816447);
  }
 }
}

function hutEdges(ctx,hut,id){
 const {g}=ctx,{x,z,w,d,h,top,faces,front,deck,roof}=hut;
 for(const [index,f] of faces.entries()){
  const side=['s','n','w','e'][index],len=index<2?w:d,span=len/f.grid[0].length;
  const {grid,p}=f;
  const {bx,owner,print}=wallTool(g,{...f,side});
  // Doors can span two or three units. Locate the jamb from the real
  // opening and segment the frame by supporting course, even on side doors.
  const opens=[];
  for(let i=0;i<grid[0].length;i++)if(!grid[0][i])opens.push(i);
  if(opens.length){
   const l=opens[0],r=opens.at(-1),a=l*span-len*.5,b=(r+1)*span-len*.5;
   for(const k of sides){
    const col=k<0?l-1:r+1,u=k<0?a:b;
    for(let j=0;j<3;j++)owner(j,col,()=>{
     const y=h+(j+.5)*.894;
     bx(u+k*.056,y,.071,.106,.894,.162,teak);
     bx(u+k*.127,y,.123,.037,.889,.093,metal);
     if(j===1){
      bx(u+k*.133,y,.153,.162,.199,.044,coal);
      bx(u+k*.135,y,.182,.137,.031,.034,brass);
     }
     if(j===0)bx(u+k*.083,h+.17,.107,.186,.318,.111,metal);
    });
    const ix=k<0?l-1:r+1,t=(ix+.5)*span-len*.5;
    owner(1,ix,()=>{
     if(k<0&&index<2){
      bx(t,h+1.45,.136,span*.747,.392,.069,coal);
      print('hut'+id,t,h+1.452,.176,span*.7,.338);
     }
     if(k>0&&(side===front||index===1)){
      bx(t,h+1.377,.151,.396,.492,.143,0x56604f);
      print('firstKit',t,h+1.403,.229,.357,.223);
      bx(t,h+1.214,.235,.159,.023,.043,aluminium);
     }
    });
   }
   const signColumn=l===r?l:Math.floor((l+r)/2);
   if(grid[2][signColumn])owner(2,signColumn,()=>bx(0,top-.324,.013,.917,.09,.239,metal));
  }
  for(let j=0;j<grid[1].length;j++){
   const piece=grid[1][j];if(piece?.kind!=='glass')continue;
   const t=(j+.5)*span-len*.5;
   g.own(piece,()=>{
    bx(t,h+1.758,-.092,span-.021,.077,.127,roof);
    bx(t,h+.936,-.11,span-.014,.071,.129,timber);
    for(const k of sides)bx(t+k*span*.435,h+.957,-.175,.083,.037,.037,brass);
    if((j+id+index)%3===0){
     for(let q=0;q<3;q++)bx(t,h+1.695-q*.061,-.056,span*.946,.043,.053,teak);
    }
   });
  }
  // Clip shutters to an adjacent solid bay. They never cover the usable
  // firing aperture and disappear with their corresponding wall element.
  for(const [j,piece] of grid[1].entries()){
   if(piece?.kind!=='wood')continue;
   const win=grid[1][j+1]?.kind==='glass'?1:grid[1][j-1]?.kind==='glass'?-1:0;
   if(!win||opens.length&&Math.abs(j-grid[1].length*.5)<2.64)continue;
   const t=(j+.5)*span-len/2+span*.194*win;
   g.own(piece,()=>{
    bx(t,h+1.333,.136,span*.46,.756,.069,tint(roof,.621));
    bx(t,h+1.335,.172,span*.371,.649,.026,tint(roof,.958));
    for(const dir of sides)bx(t,h+1.333+dir*.279,.198,.373,.046,.034,teak);
   });
  }
 }
 for(let i=0;i<deck.length;i++){
  const slab=deck[i],u=mid(slab,'x'),span=slab.x1-slab.x0;
  g.own(slab,()=>{
   for(const side of sides){
    const v=z+(d*.5+1.044)*side;
    g.box(u,h+.009,v,span-.04,.017,.066,tint(amber,.73),paint);
    if(i===0||i===deck.length-1){
     g.box(u,h+.747,v+side*.202,.219,.253,.033,roof,paint);
     g.box(u,h+.773,v+side*.221,.143,.041,.016,ivory,paint);
    }
   }
  });
 }
}

function hutSurvey(ctx,hut,id){
 const {g}=ctx,{x,z,w,d,h,top,bench,storage,deck,faces,frame,over}=hut;
 const sx=mid(bench,'x'),sz=mid(bench,'z'),sign=Math.sign(sx-x);
 const dir=sideX(-sign),y=h+.817;
 g.own(bench,()=>{
   // The field log replaces the blank stock form on the existing desk.
   dist(g,'note',[sx-.082,y+.052,sz+.446],.413,.557,'u',.123);
   g.box(sx-.164,y+.067,sz+.372,.009,.011,.254,brass,paint,.667);
   g.box(sx+sign*.281,y+.045,sz+.037,.276,.09,.218,metal,paint,.094);
   g.box(sx+sign*.281,y+.096,sz+.037,.292,.022,.228,teak,paint,.094);
   dist(g,'wiring',[sx+sign*.281,y+.111,sz+.037],.238,.17,'u',.094);
   const px=sx+sign*.218;
   dist(g,'meter',[px-sign*.212,y+.149,sz-.554],.141,.086,dir);
   for(let j=0;j<4;j++){
    const u=px-sign*.189,v=sz-.41+j*.032;
    g.box(u,y+.124,v,.042,.118,.009,aluminium,paint);
   }
   // Shelved field cases below the bench remain within its collision box.
   g.box(sx,h+.341,sz-.28,.728,.403,.752,forest,paint);
   g.box(sx,h+.528,sz-.28,.761,.051,.791,coal,paint);
   for(const k of sides)g.box(sx,h+.341,sz-.28+k*.24,.756,.417,.053,timber,paint);
   dist(g,'sample',[sx-sign*.376,h+.354,sz-.28],.392,.184,dir);
 });
 g.own(storage,()=>{
  const a=mid(storage,'x'),v=mid(storage,'z');
  dist(g,'hut'+id,[a,h+.637,v],.715,.381,'u',.016);
  for(const k of sides){
   g.box(a+k*.512,h+.358,v-.379,.091,.134,.054,brass,paint);
   g.box(a+k*.512,h+.413,v-.413,.086,.042,.027,coal,paint);
   g.box(a+k*.516,h+.632,v,.044,.027,.726,timber,paint);
  }
 });
 for(const [j,f] of faces.entries()){
  const side=['s','n','w','e'][j],len=j<2?w:d,span=len/f.grid[0].length;
  const {bx,owner,print}=wallTool(g,{...f,side});
  const order=f.grid[1].map((b,k)=>({b,k})).filter(q=>q.b?.kind==='wood');
  const pick=order[(id+2*j)%Math.max(order.length,1)];
  if(!pick)continue;
  const u=(pick.k+.5)*span-len*.5;
  g.own(pick.b,()=>{
   bx(u,h+1.378,-.129,.794,.671,.077,coal);
   print(j<2?'trailMap':'vitals',u,h+1.397,-.175,.732,.544);
   bx(u,h+1.078,-.172,.778,.037,.029,brass);
  });
  const col=0,at=(col+.5)*span-len*.5;
  for(let row=0;row<3;row++)owner(row,col,()=>{
   const t=h+row*.894;
   bx(at,t+.447,-.126,.029,.894,.035,metal);
   bx(at,t+.317,-.139,.077,.047,.037,aluminium);
   if(row===1){
    bx(at,t+.496,-.164,.227,.288,.081,forest);
    print('wiring',at,t+.519,-.211,.195,.137);
   }
  });
 }
 // Gutter lengths follow the undamaged roof trusses exactly.
 const roof=frame.slabs.filter(b=>b.kind==='metal'&&Math.abs(b.y1-top-.133)<.002);
 for(const truss of roof)g.own(truss,()=>{
  const cx=mid(truss,'x'),edge=Math.abs(cx-x)>w*.5-1.53;
  for(const k of sides){
   const v=z+over*k;
   g.box(cx,top+.123,v+k*.023,truss.x1-truss.x0,.162,.113,metal,paint);
   g.box(cx,top+.199,v+k*.083,truss.x1-truss.x0,.037,.046,aluminium,paint);
   if(edge&&k===1){
    g.box(cx,top+.066,v+.044,.162,.191,.153,coal,paint);
    g.cable([cx,top+.034,v+.039],[cx,top-.19,v-.977],.119,.016,metal,7);
   }
  }
 });
}

function hutMoisture(ctx,hut,id){
 const {g,plates}=ctx,{x,z,w,d,h,deck,faces,top,frame,peak,over}=hut;
 for(const [j,f] of faces.entries()){
  const side=['s','n','w','e'][j],len=j<2?w:d,span=len/f.grid[0].length;
  const {p,weather,owner}=wallTool(g,{...f,side});
  for(let k=0;k<f.grid[0].length;k++){
   const u=(k+.5)*span-len/2;
   if((k+id)%2===0)owner(0,k,()=>weather(u,h+.471,.083,span*.942,.724));
   if((k+j+id)%3===0)owner(2,k,()=>weather(u,top-.547,.083,span*.946,.684));
   if((k+id)%3===1)owner(1,k,b=>{
    if(b.kind==='glass')weather(u,h+1.545,.011,span*.83,.41);
   });
   if(k===0||k===f.grid[0].length-1)owner(2,k,()=>{
     g.card(plates.vines,...p(u,top-.319,.209),span*1.334,1.244,side,.038,0xa4b876,'frond');
   });
  }
 }
 for(const b of deck)g.own(b,()=>{
  const u=mid(b,'x'),span=b.x1-b.x0;
  for(const k of sides){
   const v=z+(d*.5+.623)*k;
   mark(g,'stain',[u,h-.132,z+(d*.5+1.265)*k],span*.937,.258,flip(k));
   if((b.id+id+k)%3!==0)damp(g,u+.209*k,h+.011,v,span*.811,.629,id*4397+b.id*419+k*39,0x4c5342,.11*k);
   g.card(plates.litter,u+.284,h+.017,v,.842,.457,'u',id*3.72+b.id*.286,0x9b774a,'frond');
   mark(g,'contact',[u,h+.013,z+k*(d*.5-.228)],span*1.08,.87,'u');
  }
  if(Math.abs(u-x)<1.67){
   mark(g,'tread',[u+.283,h+.013,z],.178,2.27,'u',.137,0xb9aa82);
   mark(g,'oil',[u-.341,h+.011,z-.567],.882,1.261,'u');
  }
 });
 for(const b of frame.slabs){
  if(b.kind!=='metal'||Math.abs(b.y1-top-.133)>.002)continue;
  g.own(b,()=>{
   const u=mid(b,'x'),span=b.x1-b.x0;
   const slope=peak/over,norm=1/Math.hypot(1,slope);
   for(const k of sides){
    const y=top+.206+peak*.24;
    mark(g,'stain',[u,y,z+k*.76*over],span*.867,over*.42,[0,norm,k*slope*norm]);
    if((b.id+k)%3===0&&Math.abs(u-x)>2.01)g.card(plates.vines,u,top-.279,z+k*(over+.02),span*.742,.983,flip(k),.073,0x8ba364,'frond');
   }
  });
 }
}

function roofPlant(ctx,shop){
 const {g}=ctx;
 for(const {x,z,i,j,slab} of shop.roof)g.own(slab,()=>{
  const y=slab.y1;
  g.box(x+.98,y+.004,z,.018,.009,1.986,metal,paint);
  g.box(x,y+.005,z+.98,1.986,.011,.018,metal,paint);
  if((i===1||i===5)&&j===1){
   dist(g,'drainLid',[x,y+.013,z],.814,.42,'u');
   mark(g,'oil',[x,y+.011,z],1.667,1.48,'u',.706);
  }
  if(i===3&&j>0&&j<7){
   g.box(x-.427,y+.019,z,.041,.044,2,amber,paint);
   g.box(x+.427,y+.019,z,.041,.044,2,amber,paint);
   if(j===2||j===5)g.card('arrow',x,y+.021,z,.413,.872,'u',j===2?0:Math.PI,0xe8ba42);
  }
  if((i===1||i===5)&&j>=2&&j<=4){
   for(const k of sides)g.box(x+.339+k*.077,y+.05,z,.091,.081,2,metal,paint);
   for(const k of sides)g.box(x+.339,y+.094,z+k*.713,.341,.024,.054,aluminium,paint);
  }
  if(j===2&&(i===2||i===4))g.box(x,y+.054,z+.174,2,.068,.219,metal,paint);
  if((i===1||i===5)&&j===2){
   g.box(x+(i===1?.68:-.34),y+.056,z+.174,i===1?.64:1.32,.069,.217,metal,paint);
   g.box(x+.348,y+.103,z+.174,.472,.201,.486,aluminium,paint);
   dist(g,'wiring',[x+.35,y+.208,z+.183],.348,.243,'u');
  }
  if((i===1||i===5)&&j===5){
   g.box(x+.352,y+.078,z-.512,.244,.121,1.056,metal,paint);
  }
 });
 for(const {x,z,hvac,s} of shop.units)g.own(hvac,()=>{
  const y=mid(hvac,'y'),light=0xa4afab;
  for(const f of sides){
   g.box(x,y-.531,z+f*.807,2.402,.08,.067,black,paint);
   g.box(x,y+.577,z+f*.813,2.463,.087,.088,light,paint);
   g.box(x+f*1.183,y,z,.092,1.299,1.647,metal,paint);
   g.box(x+f*1.237,y-.023,z,.037,1.014,1.404,light,paint);
   dist(g,'slat',[x+f*1.262,y-.063,z-.18],.803,.717,sideX(f));
   dist(g,'wiring',[x+f*1.264,y-.23,z+.439],.341,.259,sideX(f));
   dist(g,'freshAir',[x+f*1.264,y+.263,z+.444],.391,.222,sideX(f));
   g.box(x+f*.863,y+.638,z,.105,.104,1.667,light,paint);
   for(const edge of sides)g.box(x+f*.946,y-.014,z+edge*.836,.069,1.198,.058,metal,paint);
   mark(g,'stain',[x+f*.525,y-.097,z+f*.831],.842,.926,flip(f));
  }
  dist(g,'slat',[x,y-.01,z-.807],1.713,.796,'n');
  for(let j=0;j<7;j++)g.box(x+(j-3)*.151,y+.644,z,.014,.027,1.28,black,paint);
  g.box(x+s*.632,y-.34,z-.916,.356,.269,.234,black,paint);
  g.pipe([x+s*.636,y-.329,z-.978],[x+s*.636,4.526,z-1.041],.043,metal,paint,7,false);
 });
}

function stops(ctx){
 const {g,district}=ctx;
 for(const {x,z,s,glass,roof,seat,sign:map} of district.shelters){
  const dir=flip(s);
  g.own(glass,()=>{
   const board=x-s*1.474,front=z+s*.053;
   g.box(board,1.568,front,1.098,1.578,.057,black,paint);
   for(const k of sides){
    const at=front+k*.037;
    dist(g,'busLine',[board,2.137,at],1.014,.343,flip(k));
    dist(g,'trailMap',[board,1.579,at],1.011,.703,flip(k));
    dist(g,'busNext',[board,1.024,at],1.011,.331,flip(k));
   }
   for(const k of sides){
    g.box(x,1.217,z+k*.061,4.816,.038,.013,blue,paint);
    g.box(x,1.151,z+k*.06,4.815,.012,.016,ivory,paint);
   }
   for(let j=-4;j<=4;j++)g.box(x+j*.47,1.305,z+s*.046,.119,.044,.017,0xd1e8dc,paint);
   g.box(x,.086,z,4.87,.159,.134,black,paint);
   mark(g,'stain',[x,2.223,z+.072*s],4.78,1.036,dir);
  });
  g.own(roof,()=>{
   for(let i=-2;i<=2;i++)g.box(x+i*1.225,2.724,z+s*.657,.047,.096,1.849,metal,paint);
   g.box(x,2.722,z+s*.439,4.651,.083,.212,0xe5e3c7,paint);
   g.box(x,2.664,z+s*.439,4.578,.024,.145,0xffefce,'light');
   g.box(x-1.851,2.723,z+s*1.586,1.417,.376,.11,black,paint);
   dist(g,'busLine',[x-1.851,2.723,z+s*1.646],1.373,.347,dir);
   g.box(x+1.87,2.727,z+s*1.578,1.392,.331,.112,blue,paint);
   dist(g,'busNext',[x+1.87,2.727,z+s*1.642],1.33,.275,dir);
  });
  g.own(map,()=>{
   g.box(x+2.51,2.694,z+s*.852,.178,.087,1.712,metal,paint);
   g.box(x+2.51,.111,z+s*.852,.174,.22,1.726,metal,paint);
   for(const k of sides)g.box(x+2.51,1.362,z+s*.86+.821*k,.179,2.601,.078,aluminium,paint);
  });
  g.own(seat,()=>{
   dist(g,'note',[x+.913,.497,z+s*.52],.473,.288,'u',-.222);
   for(const k of sides){
    const at=x+k*1.799;
    g.box(at,.591,z+s*.463,.052,.061,.388,metal,paint);
    for(const j of sides)g.box(at,.529,z+s*.461+j*.175,.054,.167,.054,metal,paint);
   }
  });
  for(let j=-4;j<=4;j++){
    const sideShift=x+j*.594;
    g.box(sideShift,.022,z+s*1.331,.555,.031,.346,tint(amber,j%2?.956:1.084),paint);
    for(let t=-2;t<=2;t++)g.box(sideShift+t*.103,.043,z+s*1.33,.044,.021,.276,0xd68c28,paint);
  }
 }
 for(const {s,z,grid,p} of district.checkpoints){
  for(let j=0;j<8;j++)for(let k=0;k<3;k++){
   const owner=grid[k][j],u=j-3.5;
   g.own(owner,()=>{
    if(k===0||k===2){
     const y=k===0?.37:2.441;
     dist(g,'workChevrons',p(u,y,.235),.996,.186,flip(s));
     dist(g,'workChevrons',p(u,y,-.217),.996,.182,flip(-s));
    }
    if(k===1)dist(g,j===1||j===6?'dispatch':'svcOnly',p(u,1.471,-.215),.797,.447,flip(-s));
    if(j%2===1)g.box(...p(u-.442,(k+.5)*.92,0),.044,.912,.446,metal,paint);
    if(k===2&&j%2===1)mark(g,'stain',p(u,2.102,.211),.92,.998,flip(s));
   });
  }
  for(const k of sides)mark(g,'cracks',[k*1.618,.018,z+s*.461],1.083,.912,'u',k*.6);
 }
}

function crossing(ctx){
 const {skywalk}=ctx.district,{g}=ctx;
 for(const [i,b] of skywalk.panels.entries())g.own(b,()=>{
  const x=mid(b,'x'),w=b.x1-b.x0,y=b.y1;
  // Guidance strip follows each deck section, including the centre span.
  for(const k of sides){
   g.box(x,y+.011,k*1.517,w-.012,.019,.166,0xefac32,paint);
   g.box(x,y+.024,k*1.517,w-.011,.016,.043,0xffcd53,paint);
   g.box(x,7.479,k*1.119,w,.091,.051,metal,paint);
   g.box(x,7.417,k*1.119,w,.027,.021,0x87e7e2,'light');
   g.box(x,7.291,k*2.258,w,.065,.122,black,paint);
   g.box(x,4.314,k*1.668,w,.205,.157,black,paint);
   if(i%2===0){
    g.box(x,7.438,k*.647,.041,.056,1.422,metal,paint);
    g.box(x,7.406,k*1.14,.083,.145,.132,black,paint);
   }
  }
  const stripe=i===1||i===8||i===15;
  if(stripe){
   for(const k of sides)g.box(x,7.12,k*.997,.049,.833,.051,metal,paint);
   g.box(x,6.996,0,.125,.548,2.462,black,paint);
   for(const k of sides)dist(g,k===1?'metroWest':'metroEast',[x+k*.073,6.996,0],2.337,.483,sideX(k));
  }
  if(i%3===0)for(const k of sides){
   g.card('arrow',x,y+.017,k*.664,.483,.786,'u',k*Math.PI/2,0xd0dbcf);
   mark(g,'contact',[x,7.503,k*.64],.88,.723,'d',.27);
  }
  g.box(x-.471*w,y+.009,0,.024,.011,2.739,metal,paint);
 });
 for(const {b,u} of skywalk.posts)g.own(b,()=>{
  const x=mid(b,'x'),z=mid(b,'z'),s=Math.sign(z);
  g.box(x,1.734,z+s*.237,.363,.565,.067,black,paint);
  dist(g,Math.sign(x)===-1?'metroWest':'metroEast',[x,1.761,z+s*.277],.32,.225,flip(s));
  dist(g,'wiring',[x,1.533,z+s*.278],.282,.112,flip(s));
  g.box(x,2.961,z+s*.232,.046,1.979,.047,metal,paint);
  g.box(x,.672,z,.459,.112,.458,amber,paint);
 });
}

function cityRoads(ctx){
 const {g}=ctx,rng=randomSequence(53729);
 for(const k of sides)for(const b of sides){
  for(const axis of [false,true]){
   const road=(u,v)=>axis?[u*k,.024,v*b]:[v*b,.023,u*k];
   for(const x of b===k?[17,43]:[27]){
    const [a,y,c]=road(x+.4,.862+rng()*.48);
    g.card('manhole',a,y,c,.793,.793,'u',rng()*TAU,0xa5a8a2);
    mark(g,'contact',[a,y-.005,c],1.41,1.36,'u',.77);
    if(x===27)mark(g,'cracks',[a+.123,.018,c-.14],1.984,1.819,'u',.38);
   }
   const [x,y,z]=road(15.2,4.918);
   damp(g,x,y+.002,z,axis?3.44:1.064,axis?1.016:3.441,Math.floor(rng()*2e8));
   const turn=(axis?Math.PI/2:0)+(b<0?Math.PI:0);
   for(let trace=0;trace<3;trace++){
    const [x,y,z]=road(10.87+trace*4.46,1.74+rng()*.791);
    mark(g,'tread',[x,y,z],.218,3.981,'u',turn+(rng()-.5)*.025,0x777d80);
    mark(g,'tread',[x+(axis?0:b*1.27),y,z+(axis?b*1.27:0)],.219,3.969,'u',turn,0x777d80);
   }
  }
  const stopZ=k*31.49,x=b*15;
  dist(g,'busLane',[x,.024,stopZ],2.81,.827,'u',k===1?Math.PI:0,0xf1c267);
  for(let j=-4;j<=4;j++)g.box(x+j*1.059,.014,stopZ+k*.866,.839,.011,.092,amber,paint);
  for(const s of sides)g.box(x+s*4.633,.017,stopZ-.37*k,.087,.017,2.394,amber,paint);
  for(const a of [0,1,2,3,4]){
   const z=(11+a*4.3)*k;
   const x=b*5.81;
   g.box(x,.045,z,.39,.069,4.264,0xd49e4c,paint);
   for(let j=0;j<3;j++)g.box(x+(j-1)*.103,.083,z,.054,.018,4.254,0xf1b54b,paint);
  }
  for(let j=0;j<45;j++){
   const z=k*(8+rng()*30),x=b*(6.12+rng()*1.12);
   if(j%7===0)dist(g,'note',[x,.029,z],.224,.116,'u',rng()*TAU,0xf2e5bf);
   else if(j%7===2)mark(g,'oil',[x,.028,z],.24+rng()*.61,.296+rng()*.59,'u',rng()*TAU,0xa78a67);
  }
 }
}

function shopWear(ctx,shop,w){
 const {g}=ctx,{grid,side,len,p}=w;
 const {bx,owner,weather}=wallTool(g,w);
 const rng=randomSequence(314953+shop.id*579+side.charCodeAt(0));
 for(let i=0;i<len;i++){
  const u=i+.5-len*.5;
  for(let j=0;j<3;j++){
   const offset=(rng()-.5)*.33,wet=rng()*.481,patch=rng();
   owner(j,i,b=>{
    if(b.kind==='glass'){
     if(j===2)weather(u+offset,2.684,.016,.614,.712);
     return;
    }
    const y=(j+.5)*1.06;
    if(j===0)weather(u,y+.032,.181,.973,.774);
    else if(patch>.45)weather(u+offset,y+.111,.178,.574,.592+wet);
    if(j===0&&i%3===1)mark(g,'cracks',p(u,.437,.18),.741,.602,side,offset);
   });
  }
  owner(3,i,()=>bx(u,3.308,-.181,.997,.123,.086,0x627175));
 }
 if(!w.back){
  for(let i=0;i<2;i++){
   const u=(i-.5)*1.03;
   mark(g,'tread',p(u,.027,1.18),.246,1.047,'u',side==='s'||side==='n'?0:Math.PI/2);
   mark(g,'contact',p(u,.027,-.176),1.56,1.442,'u',.542);
  }
  const angle={s:0,n:Math.PI,e:Math.PI/2,w:-Math.PI/2}[side];
  g.box(...p(0,.017,-.89),...w.dims(1.664,.019,.865),black,paint);
  dist(g,'brand'+(shop.id-1),p(0,.032,-.89),1.466,.691,'u',angle,0xcebca4);
  const [x,,z]=p(.45,0,1.639);
  damp(g,x,.019,z,1.575,.641,shop.id*1457+side.charCodeAt(0),0x536d74,angle);
 }
}

function towerServices(ctx){
 const {g}=ctx;
 for(const {x,z,w,d,body,style} of ctx.district.towers)g.own(body,()=>{
  for(const side of [x<0?'e':'w',z<0?'s':'n']){
   const hint=facade(0,0,side);
   const {p,dims}=facade(x+hint.nx*w*.5,z+hint.nz*d*.5,side);
   const bx=(u,y,f,a,b,c,col,key=paint)=>g.box(...p(u,y,f),...dims(a,b,c),col,key);
   const span=hint.nx?d:w;
   bx(0,.571,.241,span,.227,.094,metal);
   for(const k of sides){
    bx(k*(span*.5-1.02),1.929,.279,.098,3.799,.133,aluminium);
    for(let j=0;j<2;j++){
     const u=k*(span*.5-1.936-j*2.119);
     bx(u,2.382,.245,1.419,.886,.073,metal);
     dist(g,'slat',p(u,2.382,.29),1.326,.792,side);
     bx(u,1.872,.283,1.438,.058,.124,aluminium);
     mark(g,'stain',p(u,1.28,.247),1.347,.815,side);
    }
   }
   bx(0,1.587,.257,3.117,3.169,.098,black);
   for(const k of sides){
    bx(k*.726,1.534,.31,1.384,2.896,.057,0x416373);
    bx(k*.12,1.309,.363,.068,.662,.094,aluminium);
    bx(k*.751,.269,.353,1.447,.22,.05,metal);
   }
   bx(0,3.484,.299,3.412,.615,.163,black);
   dist(g,style%2?'metroEast':'metroWest',p(0,3.484,.391),3.237,.521,side);
   dist(g,'svcOnly',p(-.793,1.979,.346),.733,.349,side);
   for(let j=-3;j<=3;j++)bx(j*1.575,4.079,1.229,.116,.178,1.325,metal);
  }
 });
}
