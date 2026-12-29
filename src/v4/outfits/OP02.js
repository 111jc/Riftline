// 白鹭 · 高山救援. The carabiner and canteen both mount on the right.
// The hood and gaiters have separate compression folds; their hems are
// blended across the spine/hips and ankle joints instead of rigid props.
import {both,harness,headset,helmet,join,pattern,ramp,ring,X,Y,Z} from './OP01-04-parts.js';
const {cos,sin,abs,PI}=Math;
const chalk=0xe1daca,red=0xa3453e,rim=0x6b2726,tab=0xe05c2e;
const nylon=0x545357,trim=0x353438,steel=0xa8a8a6,fabric={mat:'fabric'};

function goggles(p){
  p.k.part('AlpineGoggles');
  const n=p.lod(10,18,32),m=p.lod(3,4,8);
  const shell=(u,v,d=0)=>{
    const n=Math.exp(-u*u*32);
    const y=1757+23*n+8*u*u+v*(63-21*n-30*u*u);
    const end=1-.088*(2*v-1)**2;
    const x=88*u*end;
    return [x,y,147-.006*x*x-(y-1753)*.34+7*sin(v*PI)+d];
  };
  const lens=[];
  // Insert the reflected ridge into the lens topology. A second glass
  // surface would shimmer or pop through at grazing angles.
  const skyline=[.09,.14,.18,.14,.2,.28,.36,.27,.33,.41,.48,.41,.37,.43,.36,.39,.48,.35,.32,.41,.36,.41,.46,.40,.32,.33,.37,.33,.26,.15,.13,.14,.09];
  for(let j=0;j<m;j++){
    lens.push(Array.from({length:n+1},(_,i)=>{
      const u=2*i/n-1,t=j/(m-1),v=p.hi?(j<2?j*skyline[i]*.92:j===2?skyline[i]:skyline[i]+(j-2)/5*(1-skyline[i])):t;
      const shine=(1-u*u)*Math.exp(-((v-.50)**2)*12);
      const cold=.18+v*.5;
      let dye=[.033+.30*shine,.08+.28*cold+.33*shine,.19+.48*cold+.61*shine];
      if(p.hi&&j<2)dye=[.025,.067+.011*(i%4),.16+.027*(i%5)];
      return [...shell(u,v),dye];
    }));
  }
  p.grid(0xffffff,lens,{mat:'glass',double:true});
  const outline=[...lens[0],...lens.slice(1,-1).map(r=>r[n]),...lens[m-1].slice().reverse(),...lens.slice(1,-1).reverse().map(r=>r[0])];
  p.sweep(0x22232a,outline.map(([x,y,z])=>[x,y,z-8]),10,{loop:true,n:p.lod(4,5,7)});
  if(p.mid){
    p.sweep(0x4b4952,outline,4,{loop:true,n:5});
    if(p.hi)p.sweep(0x9eb2d8,lens[2].map(([x,y,z])=>[x,y,z+.28]),.59,{n:4});
  }
  for(const s of both){
    p.band(0xa44a40,[[s*85,1784,94],[s*96,1768,61],[s*101,1731,6],[s*94,1718,-37],[s*69,1700,-86],[s*42,1696,-102],[0,1696,-105]],22,7,Y);
    if(p.mid){
      const buckle=p.child([s*97,1769,67],[.58,1.29*s,0]);
      buckle.hem(0x726662,[0,0,0],24,28,4,2.8,{corners:1,mat:'metal'});
      buckle.pad(0x423d40,[0,0,0],[5,25,6],2);
    }
  }
}
function parka(k){
  k.part('StormHood');
  k.hide('Jacket');
  const p=pattern(k,join('Chest','Neck',1/180,1505));
  const n=p.lod(10,16,32);
  p.loft(0x416183,[[1502,81,87],[1529,87,94],[1548,92,97],[1568,99,101],[1578,86,95],[1591,82,90],[1604,79,87],[1609,75,85],[1608,59,64],[1590,51,54]],n,
    {...fabric,cap:false,deform:(x,y,z,m,a)=>[x,y-11*cos(a)+5*sin(a+y*.12),z,m]});
  const fold=(u,v,r=0)=>{
    const c=cos(u),s=sin(u),front=Math.max(c,0);
    const triangular=Math.pow(front,8),hood=Math.pow(Math.max(-c,0),2);
    const size=119+24*(1-v)+6*sin(v*PI*3+2*c)+3*cos(v*14+u*4);
    const y=1462+v*119-47*triangular+6*sin(u*2+v*4)-35*hood*(1-v);
    const t=(128+30*hood+sin(u*4+v*3)*4+11*sin(v*PI*3))*(1-.12*v);
    return [s*(size+r),y,c*(t+r)-14-26*hood,1-.1*cos(v*PI*3+2*c)];
  };
  const rows=Array.from({length:p.lod(4,7,13)},(_,i)=>i);
  p.grid(chalk,rows.map(j=>ring(n,u=>fold(u,j/(rows.length-1)))),{...fabric,wrap:true,double:true});
  p.sweep(0xc5bba7,ring(n,u=>fold(u,1)),5,{...fabric,loop:true});
  if(p.mid)p.grid(0xbeb39f,[ring(n,u=>fold(u,1)),ring(n,u=>{
    const [x,y,z]=fold(u,1,-29);
    return [x,y-23,z,.75];
  })],{...fabric,wrap:true,double:true});
  if(p.mid){
    p.sweep(0xb8ab98,ring(n,u=>fold(u,.18,2)),2.8,{...fabric,n:4,loop:true});
    for(const s of both)p.sweep(0x9c7868,[[s*4,1429,132],[s*9,1483,129],[s*33,1521,110],[s*67,1556,86]],2.4,{...fabric,n:4});
    p.band(0x9c7868,[[0,1443,118],[0,1466,114],[0,1490,112],[0,1514,100]],16,23,X);
    p.pad(tab,[0,1478,126],[10,34,10],2,{...fabric});
  }
  k.part('ParkaHem');
  const binding=(x,y)=>{
    const w=ramp((1014-y)/137)*ramp(abs(x)/132);
    return {Hips:1-w,[x<0?'Thigh.R':'Thigh.L']:w};
  };
  const coat=pattern(k,binding);
  coat.loft(chalk,[[938,206,163],[946,207,163],[956,206,163],[980,205,161],[1013,197,154],[1030,186,147],[1047,162,128],[1064,146,112]],n,
    {...fabric,power:.77,cap:false,double:true,deform:(x,y,z,s,a)=>[x+2*sin(9*a+.05*y),y+5*cos(a)-6*sin(3*a),z-10+2*cos(6*a-y*.08),s]});
  if(p.mid){
    coat.sweep(0xbba68c,ring(n,a=>[208*Math.sign(sin(a))*abs(sin(a))**.77,948+5*cos(a)-6*sin(a*3),164*Math.sign(cos(a))*abs(cos(a))**.77-10]),1.5,{loop:true,n:4});
  }
  coat.band(red,[[0,942,153],[0,985,152],[0,1023,144],[0,1036,140],[0,1058,122]],10,10);
  pattern(k,join('Hips','Spine',.01,1070)).band(red,[[0,1086,109],[0,1110,120],[0,1138,121],[0,1163,105],[0,1186,85]],10,17);
}
function medicalRig(k){
  const p=harness(k,{base:0x858384,web:0x9c9a97,edge:0xb9b5af,mount:0x635f5e});
  k.part('MedicPatch');
  const medical=p.child([0,1413,144],[-.1,0,0]);
  medical.pad(0x373439,[0,0,-10],[76,60,28],6,fabric);
  medical.pad(red,[0,0,4],[69,52,5],4,fabric);
  for(let i=-1;i<=1;i++)medical.child([0,0,7+i*.39],[0,0,i*PI/3]).pad(0xfff9eb,[0,0,0],[12,42,2],2,{...fabric,n:0,bevel:0});
  k.part('ChestZipPouches');
  for(const s of both){
    const pocket=p.child([s*58,1245,145],[0,.103*s,0]);
    pocket.pad(0x696468,[0,0,-4],[110,188,48],24,{...fabric,bevel:12});
    pocket.pad(0x9a9798,[0,0,9],[103,180,54],20,{...fabric,bevel:10,bulge:5});
    if(p.mid){
      pocket.hem(0x504f51,[0,0,31],95,173,18,3.5);
      pocket.hem(0xb2ada7,[0,0,34],88,165,15,1.85);
      pocket.rod(0x4a4544,[-s*32,65,38],[-s*32,-57,38],2.8,'fabric',5);
      pocket.zip([-s*32,58,40]);
      pocket.pad(tab,[0,93,15],[34,6,12],2,fabric);
      if(p.hi)for(const j of [-1,1])pocket.rod(0xc3bfb9,[-40,j*56,39],[40,j*56,39],.93,'fabric',5);
    }
  }
  k.part('LeftTraumaShears');
  const pocket=p.child([133,1289,99],[0,.51,-.16]);
  pocket.pad(0x534d50,[0,-29,0],[50,126,43],8,fabric);
  for(const s of both){
    const blade=pocket.child([s*6,26,21+s*2],[0,0,-s*.23]);
    blade.pad(0x333338,[0,0,0],[10,87,6],2,{mat:'metal'});
    blade.sweep(0xba4630,ring(p.lod(8,12,18),a=>[13*sin(a),54+20*cos(a)+7*s,0]),4.8,{loop:true,n:p.lod(4,5,6)});
  }
  for(const y of [-46,4])pocket.pad(0x999593,[0,y,25],[54,22,9],4,fabric);
  if(p.mid)pocket.screw([0,20,25],4);
  k.part('Quickdraw');
  for(const s of both){
    const pouch=pattern(k,'Hips',[157*s,1044,81],[-.08,s*1.04,.1*s]);
    pouch.pad(0x565254,[0,0,0],[75,102,59],12,{...fabric,bevel:9});
    if(p.mid){
      pouch.hem(0x2e2f33,[0,0,29],65,94,10,2.7);
      pouch.zip([s*23,31,32]);
    }
  }
  const b=pattern(k,'Hips',[-115,1000,133],[0,-.36,-.17]);
  b.band(0x3a393d,[[0,75,-39],[0,54,-22],[0,29,-2],[0,21,9],[1,32,13],[4,56,6]],17,7,X);
  b.hem(0x2270af,[0,0,13],42,96,18,5.6,{mat:'metal',corners:p.lod(1,3,6)});
  b.rod(0xc9ced2,[20,-23,13],[20,19,13],7,'metal');
  if(p.hi)for(let i=-3;i<=3;i++)b.rod(0x6c7583,[20,i*4,13],[20,i*4+1,13],7.4);
}
function pack(k){
  k.part('TraumaPack');
  const p=pattern(k,'Mount_Back',[0,1309,-196],[0,PI,0]);
  const w=(x,y,z)=>[x+1.4*sin(y*.05+x*.04),y,z-.0008*x*x-.00021*y*y+1.6*sin(x*.07+y*.05)];
  p.pad(0x772e2d,[0,0,-13],[254,421,125],41,{...fabric,warp:w,bevel:23});
  p.pad(red,[0,1,30],[224,423,91],38,{...fabric,warp:w,bevel:17,bulge:8});
  p.pad(0xad463e,[0,0,68],[191,402,40],33,{...fabric,warp:w,bevel:13,bulge:6});
  // Fit a continuous stripe to the filled panel, including its crown.
  const stripe=(x,y)=>[x,y,97.4-.0008*x*x-.00021*y*y-.8*ramp((abs(y)-134)/50)];
  const bars=p.mid?[-188,-164,-120,-72,-24,24,72,120,164,188]:[-188,0,188];
  p.grid(0xeee1d1,bars.map(y=>[-27,0,27].map(x=>stripe(x,y))),{...fabric,double:true});
  p.band(rim,[[-49,197,12],[-40,229,19],[0,236,23],[40,229,19],[49,197,12]],24,8,Z);
  if(p.mid){
    p.hem(0x48272a,[0,0,71],209,409,33,4,{warp:w});
    p.hem(0x743030,[0,0,85],186,389,30,2.7,{warp:w});
    p.hem(0xcb6253,[0,0,86],180,383,26,1.1,{warp:w});
    for(const s of both){
      p.zip([s*101,143,62],steel);
      p.band(tab,[[s*41,-197,53],[s*41,-218,38],[s*41,-219,10],[s*41,-199,2]],17,6,X);
      p.sweep(0xbcae9c,bars.map(y=>stripe(s*24,y)),1.15,{n:4,mat:'fabric'});
    }
  }
  for(const y of [-109,79]){
    const line=[[-109,y,-49],[-123,y,25],[-115,y,58],[-91,y,81],[-37,y,96],[0,y,99],[37,y,96],[91,y,81],[115,y,58],[123,y,25],[109,y,-49]];
    if(p.mid)for(const s of both){
      const keeper=p.child([s*123,y,31],[0,s*1.38,0]);
      keeper.hem(steel,[0,0,0],31,27,4,2.2,{mat:'metal',corners:1});
      keeper.pad(trim,[0,0,1],[12,22,6],2);
    }
    p.band(0x6d6969,line,25,8,Y);
    p.pad(trim,[0,y,101],[53,31,11],5);
    if(p.mid){
      for(const s of both)p.hem(steel,[s*20,y,105],17,27,4,2.5,{mat:'metal',corners:1});
      p.pad(0x514f4f,[0,y,107],[26,23,7],3);
    }
  }
  k.part('RightCanteen');
  // Local +X points to character right after turning the rear panel.
  const bottle=p.child([138,-78,-2],[0,0,-.033]);
  bottle.loft(0xc4c7c9,[[-63,31],[-31,33],[46,32],[54,26],[61,19],[73,19]],p.lod(7,12,18),{mat:'metal'});
  bottle.loft(trim,[[62,22],[65,26],[84,25],[88,21]],p.lod(7,10,16));
  bottle.hem(trim,[0,92,0],30,21,7,4,{mat:'hard',corners:p.lod(1,2,4)});
  bottle.loft(red,[[-100,29],[-89,39],[12,40],[20,39]],p.lod(7,12,18),{...fabric,cap:false});
  if(p.mid){
    bottle.sweep(0xd06b56,ring(16,a=>[40*sin(a),14,40*cos(a)]),2.3,{loop:true,n:4});
    bottle.loft(nylon,[[-71,41],[-53,41]],16,{...fabric,cap:false});
    bottle.pad(0x414046,[0,-62,41],[23,23,7],3);
  }
}
function gaiters(k){
  k.part('SnowGaiters');
  for(const s of both){
    const side=s>0?'.L':'.R';
    const p=pattern(k,(x,y,z)=>{
      const f=ramp((226-y+.32*z)/101);
      return {['Foot'+side]:f,['Shin'+side]:1-f};
    });
    const n=p.lod(8,15,32);
    const rows=p.hi?[[142,60,91],[157,64,90],[174,63,86],[189,72,86],[208,65,81],[221,74,85],[239,69,81],[254,79,87],[271,82,89],[284,84,93],[295,82,93],[309,82,92],[329,82,94],[342,87,98],[351,87,99],[365,81,95]]:
      p.mid?[[142,61,93],[179,67,90],[219,76,88],[241,74,84],[260,82,92],[288,84,93],[318,82,95],[349,88,98],[365,81,96]]:
      [[142,62,90],[242,77,88],[352,88,99],[365,80,94]];
    const warp=(x,y,z,g,a)=>{
      const f=ramp((y-157)/46)*ramp((351-y)/32);
      const pinch=sin(a*9-y*.032)*2+sin(a*2+y*.081)*3;
      return [x+167*s+f*pinch*sin(a),y+f*(5*sin(a*2+y*.057)+3*cos(4*a))-6*cos(a),z-4-10*ramp((y-200)/66)+f*pinch*cos(a),g*(1+f*.09*sin(y*.2))];
    };
    p.loft(chalk,rows,n,{...fabric,cap:false,double:true,deform:warp});
    for(const [y,x,z,cz] of [[166,65,91,-5],[350,86,101,-14]]){
      const seam=p.mid?[[y-13,x+1,z+1],[y-10,x+3,z+3],[y+12,x+2,z+2],[y+15,x-2,z-2]]:[[y-13,x+3,z+3],[y+14,x+3,z+3]];
      if(y>300)seam.push([y+14,x-25,z-25],[y+6,x-31,z-30]);
      p.loft(0xc8bba6,seam,n,{...fabric,cap:false,
        deform:(a,h,b,m,theta)=>[a+167*s,h-6*cos(theta),b+cz,m]});
      const q=p.child([(167+x+2)*s,y,12],[0,1.29*s,0]);
      q.pad(trim,[0,0,0],[39,23,11],3);
      if(p.mid)q.hem(0x635e56,[0,0,6],26,23,3,2,{corners:1});
    }
    if(p.hi){
      p.sweep(0x8e806c,rows.map(([y,rx,rz])=>warp(rx*.89*s,y,rz*.54,1,1.04*s)),1.35,{n:4});
    }
  }
}
export default function build(k){
  const p=helmet(k,true);
  goggles(p);headset(k,'rescue');
  parka(k);medicalRig(k);pack(k);gaiters(k);
}
