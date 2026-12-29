// 夜莺 · 电子侦察. The terminal, folded airframe and aerials have
// independent hard mounts. All accent pieces are part of the skinned batch.
import {arm,both,harness,headset,join,pattern,ring,X,Y} from './OP01-04-parts.js';
const {sin,cos,PI,abs}=Math;
const shell=0x474447,black=0x222227,seal=0x19191d,graphite=0x333237,rim=0x666468;
const yellow=0xd6e949,steel=0x908e91,plum=0x3a2d37;
const fabric={mat:'fabric'},metal={mat:'metal'},light={mat:'light'};

function visor(k){
  k.part('AmberVisor');
  const p=pattern(k,'Head'),n=p.lod(10,16,26),m=p.lod(2,3,5);
  const shape=(u,v)=>{
    const bottom=1688+23*Math.exp(-u*u*64)+6*u*u;
    const x=77*u*(1-.06*(1-v)**4);
    return [x,bottom+(1729-bottom)*v,116-.0066*x*x-3*v*v];
  };
  const rows=Array.from({length:m},(_,j)=>Array.from({length:n+1},(_,i)=>shape(i*2/n-1,j/(m-1))));
  p.grid(0xf0c20b,rows,{mat:'lens',double:true});
  p.sweep(0x454444,rows.at(-1),3.4,{n:p.lod(4,5,7)});
  p.sweep(0xd49d1a,rows[0],1.8,{n:p.lod(4,4,5)});
  for(const s of both){
    const pad=p.child([s*75,1723,78],[0,s*.92,0]);
    pad.pad(steel,[0,0,0],[14,10,7],3,metal);
    pad.screw([0,0,4],2);
    p.band(0x353438,[[s*74,1726,78],[s*83,1727,57],[s*85,1724,29],[s*77,1713,-8]],9,7,Y);
  }
  if(p.hi){
    p.sweep(0xf4ce46,rows[0].map(([x,y,z])=>[x,y+1,z+1.5]),.74,{n:4});
    p.sweep(0x6e6150,rows.at(-1).map(([x,y,z])=>[x,y,z+2.6]),1.1,{n:4});
  }
}

function bomber(k){
  k.part('FlightJacket');
  k.hide('Jacket');
  const b=pattern(k,join('Hips','Spine',1/142,1010));
  const n=b.lod(13,24,44);
  const radius=[[1080,144,112],[1094,149,119],[1101,155,123],[1136,161,128],[1142,165,130],[1149,160,121],[1159,152,105]];
  const cut=(x,y,z,m,a)=>[x+1.2*sin(a*8),y-1.75*cos(a*3),z+1,m];
  b.loft(plum,radius,n,{...fabric,cap:false,power:.81,deform:cut});
  if(b.hi){
    for(let i=0;i<62;i++){
      const a=2*PI*i/62,x=Math.sign(sin(a))*abs(sin(a))**.81,z=Math.sign(cos(a))*abs(cos(a))**.81;
      b.sweep(0x513f4b,radius.slice(0,5).map(([y,u,v])=>cut((u+.5)*x,y,(v+.5)*z,1,a)),1.13,{...fabric,n:4});
    }
  }
  const zip=pattern(k,join('Spine','Chest',1/147,1140));
  const path=[[0,1094,122],[0,1131,128],[0,1161,96],[0,1185,82],[0,1222,83],[0,1303,94],[0,1411,112],[0,1476,86],[0,1510,74],[0,1527,75]];
  zip.band(0x302631,path,15,17,X);
  if(b.mid){
    for(const s of both)zip.sweep(0x837481,path.map(([,y,z])=>[s*3,y,z+4]),1.3,{n:4});

  }
  // The tailored sleeve already includes a knitted pocket.
  const collar=pattern(k,join('Chest','Neck',1/155,1511));
  const collarRows=[[1480,102,100],[1504,108,99],[1521,103,98],[1547,96,96],[1581,84,91],[1597,80,88],[1600,76,83],[1590,59,63],[1541,51,55]];
  const knit=(x,y,z,g,a)=>{
    const pitch=32*Math.max(0,cos(a))**22;
    const rim=4*sin(3*a)*(y-1480)*.008;
    return [x,y-pitch+rim,z-9,g];
  };
  collar.loft(plum,collarRows,n,{...fabric,cap:false,deform:knit});
  if(b.mid)collar.sweep(0x5b4252,ring(n,a=>knit(81*sin(a),1597,88*cos(a),1,a)),1.7,{...fabric,loop:true,n:4});
  if(b.hi)for(const [a] of ring(56,a=>[a])){
    collar.sweep(0x543a4b,collarRows.slice(1,6).map(([y,x,z])=>knit((x+.6)*sin(a),y,(z+.6)*cos(a),1,a)),1.25,{...fabric,n:4});
  }
  collar.band(0x32232e,[[0,1473,92],[0,1515,89],[0,1538,87],[0,1563,81]],22,7,X);
  if(b.mid){
    collar.rod(0x706972,[0,1471,96],[0,1555,87],1.8,'metal',5);
    collar.pad(0x90818b,[0,1547,90],[10,23,6],3,metal);
  }
}
function cuirass(k){
  const p=harness(k,{base:black,web:graphite,edge:0x58545c,short:true,top:1455});
  k.part('RFPlate');
  const shape=[[-33,-57],[33,-57],[51,-23],[90,-4],[75,42],[65,50],[-65,50],[-75,42],[-90,-4],[-51,-23]];
  const plate=p.child([0,1376,137]);
  plate.plate(seal,[0,-4,-5],shape.map(([x,y])=>[x*1.07,y*1.06]),28,{bevel:4});
  plate.plate(shell,[0,0,8],shape,16,{bevel:4});
  if(p.mid){
    plate.sweep(0x68656a,shape.map(([x,y])=>[x*.93,y*.94,16]),1.5,{loop:true,n:4});
    for(const s of both){
      const slit=plate.child([s*51,9,17],[0,0,s*.48]);
      slit.pad(seal,[0,0,0],[41,7,3],2);
      slit.pad(0x6c676b,[0,-5,0],[36,2,1],.8);
      plate.screw([s*61,38,17]);plate.screw([s*27,-45,17]);plate.screw([s*78,-1,17]);
    }
  }
  k.part('ToolPouches');
  for(const s of both){
    const box=p.child([s*84,1277,134],[0,s*.14,s*.013]);
    box.pad(seal,[0,0,-6],[76,152,54],12,{...fabric,bevel:7});
    box.pad(0x363539,[0,-8,7],[72,132,47],12,{...fabric,bevel:7,bulge:3});
    box.pad(0x414046,[0,40,29],[71,65,11],12,{...fabric,bulge:2});
    box.pad(0x555359,[0,8,38],[17,39,6],3);
    box.sweep(yellow,[[-3,-11,42],[-5,-31,41],[-4,-38,41],[0,-40,42],[4,-38,41],[5,-31,42],[3,-11,42]],2.5,{n:5});
    if(p.mid){
      box.hem(0x1c1b1f,[0,-7,30],67,119,11,2.5);
      box.hem(rim,[0,40,36],61,56,10,1);
      box.hem(steel,[0,-4,42],14,14,3,1.7,{corners:1});
    }
  }
  if(p.mid){
    p.hem(yellow,[-99,1484,134],17,29,8,2,{mat:'metal'});
    p.sweep(black,[[-101,1497,125],[-128,1416,108],[-140,1342,85],[-141,1296,65]],3.3);
  }
}
function controller(k){
  k.part('LeftForearmDisplay');
  // The lower portion of the sleeve twists as the weapon grip turns.
  // Keep the case rigid, and let each end of the strap follow the cuff.
  const armL=arm(k,1,{'Forearm.L':.77,'SleeveTwist.L':.23});
  for(const [t,rad,deep,d] of [[364,51,58,18],[435,47,57,17]]){
    const strap=armL.child([d,-t,-3]);
    strap.loft(black,[[-16,rad-2,deep-2],[-13,rad,deep],[13,rad,deep],[16,rad-2,deep-2]],armL.lod(8,16,22),
      {...fabric,power:.91,cap:false});
    if(armL.mid){
      const clasp=strap.child([-8,0,-deep],[0,PI,0]);
      clasp.pad(seal,[0,0,0],[39,26,8],4);
      clasp.hem(rim,[0,0,4],34,24,4,2.7,{corners:1});
      clasp.pad(graphite,[0,0,7],[18,21,6],3,fabric);
    }
  }
  const t=armL.child([65,-399,23],[0,1.17,-.096]);
  t.pad(0x303137,[0,0,-10],[63,105,25],13,fabric);
  t.pad(black,[0,0,0],[84,133,28],12,{bevel:6});
  t.pad(0x474447,[0,0,15],[80,128,14],10);
  t.pad(seal,[0,0,22],[68,102,4],5,{bevel:1});
  t.pad(0x132132,[0,0,25],[61,94,3],3,{mat:'hard',bevel:1});
  for(const s of both){
    t.rod(yellow,[-18,s*57,24],[18,s*57,24],3.7,'hard');
    if(armL.mid){
      for(const side of both){
        t.pad(0x29282c,[side*21,s*57,23],[8,12,6],2);
        t.screw([side*33,s*56,22],2.5);
      }
      t.pad(graphite,[s*41,-17,12],[6,17,7],2);
    }
  }
  if(armL.mid){
    t.hem(rim,[0,0,23],72,108,7,1.8,{mat:'metal'});
    t.pad(0x839c76,[-10,36,27],[28,3,.5],1,light);
    t.pad(0xd2dc68,[18,36,27],[9,3,.5],.6,light);
    t.sweep(0x90a266,ring(16,a=>[20*sin(a),3+20*cos(a),27]),.58,{loop:true,n:4,mat:'light'});
    t.rod(yellow,[0,3,27.3],[11,16,27.3],1,'light',4);
    t.rod(0xc5d577,[0,3,27.3],[0,3,27.7],1.6,'light',6);
    if(armL.hi)for(const [x,w] of [[-14,17],[6,12],[18,6]])t.pad(0x65888a,[x,-33,27],[w,2,.6],.5,{...light,bevel:0,n:0});
  }
}
function belt(k){
  k.part('LeftReceiver');
  const p=pattern(k,'Hips',[148,1034,105],[.05,.95,.14]);
  p.pad(black,[0,0,-5],[92,116,57],14,{bevel:8});
  p.pad(0xe2c539,[0,0,18],[84,104,29],11);
  p.pad(0x333239,[0,0,32],[70,92,17],9);
  if(p.mid){
    for(const s of both){
      p.pad(0x56565e,[s*15,23,41],[21,25,7],5);
      p.rod(0x6b676e,[s*16,-17,39],[s*16,-17,45],7);
    }
    p.pad(seal,[0,1,41],[57,6,4],1);
    p.rod(yellow,[0,-33,40],[0,-33,45],3.2,'light');
    p.hem(0xc0b147,[-51,17,3],14,37,5,2,{corners:2});
  }
  const strap=pattern(k,join('Thigh.R','Hips',1/132,919));
  strap.band(black,[[-85,1076,126],[-109,1035,115],[-143,984,103],[-172,952,72]],27,7,X);
  if(p.mid){
    strap.child([-123,1016,117],[0,-.59,-.68]).hem(steel,[0,0,0],28,24,3,2.5,{corners:1});
    strap.sweep(0x827671,[[-89,1052,132],[-109,989,129],[-142,969,110],[-177,994,61]],1.7,{n:4,mat:'metal'});
  }
}
function drone(k){
  k.part('DroneFrame');
  const p=pattern(k,'Mount_Back',[0,1332,-170],[0,PI,0],null,.84);
  p.pad(black,[0,0,-18],[226,300,72],29,{...fabric,bevel:16});
  p.pad(graphite,[0,-3,9],[202,266,41],18,{bevel:7});
  if(p.mid){
    for(const h of [-98,-51,-4,47,95])p.pad(0x242328,[0,h,28],[188,28,8],4,fabric);
    p.hem(0x5c585d,[0,0,15],203,273,21,2.5,{mat:'fabric'});
  }
  k.part('AerialPair');
  const radio=p.child([0,70,46]);
  radio.pad(0x1c1c20,[0,0,0],[140,102,53],13);
  radio.pad(0x48474d,[0,0,26],[125,91,15],8);
  if(p.mid){
    radio.hem(rim,[0,0,34],114,80,6,1.6,{mat:'metal'});
    for(const s of both){
      for(const r of both)radio.screw([s*49,r*33,35],4.4);
      radio.sweep(black,[[s*63,10,9],[s*94,0,6],[s*106,-20,-1],[s*102,-70,1],[s*88,-93,12]],4);
    }
  }
  for(const s of both){
    const ant=radio.child([s*34+33,46,-2],[.06,0,-.05-.075*s]);
    const len=s>0?139:98;
    ant.rod(black,[0,0,0],[0,len,0],s>0?6:4);
    ant.rod(0xb9a46f,[0,5,0],[0,22,0],7);
    if(p.mid){
      ant.rod(0x353438,[0,len-11,0],[0,len,0],s>0?7.4:5.4);
      ant.rod(seal,[0,-5,0],[0,9,0],10);
      ant.rod(shell,[0,19,0],[0,32,0],7.2);
    }
  }
  k.part('FoldedAirframe');
  const drone=p.child([0,-57,48]);
  for(const s of both){
    // Two folded rotor booms and one support strut share a recessed hub.
    for(const [i,x,y,a] of [[0,53,54,.78],[1,95,-12,-.57],[2,86,-56,-.56]]){
      const length=[72,96,89][i];
      const b=drone.child([x*s,y,4+i*3],[0,0,s*a]);
      b.pad(0x29282f,[-s*length*.5,0,-2],[length+13,22,17],5);
      b.pad(0x56555b,[-s*length*.5,0,6],[length,16,10],4,{...metal,bevel:2});
      const rotor=b.child([0,0,0],[0,0,-s*a]);
      rotor.rod(seal,[0,0,-8],[0,0,17],13,'hard');
      rotor.rod(steel,[0,0,16],[0,0,20],9);
      if(p.mid)rotor.screw([0,0,21],5);
      if(i!==1){
        const prop=rotor.child([0,0,13],[0,0,s*(i===0?.70:.16)]);
        prop.plate(yellow,[0,-29,0],[[-2,-26],[3,-26],[6,20],[-5,24]],5,{bevel:1});
        if(p.mid)prop.pad(shell,[0,-14,3],[8,17,3],2,metal);
      }
    }
  }
  p.pad(0x242329,[0,-56,40],[94,112,37],14);
  drone.plate(0x222229,[0,0,21],[[-16,-67],[16,-67],[28,33],[21,64],[-21,64],[-28,33]],32,{bevel:6});
  drone.plate(0x56545c,[0,2,39],[[-12,-52],[12,-52],[21,23],[15,57],[-15,57],[-21,23]],13,{bevel:4});
  drone.rod(0x797675,[0,-53,36],[0,-53,44],8);
  drone.rod(0x151b20,[0,-53,43],[0,-53,47],6,'glass');
  if(p.mid){
    drone.pad(0x3e3b42,[0,29,46],[29,17,4],4);
    drone.rod(yellow,[0,28,48],[0,28,50],2,'light',6);
  }
}
function shoeTabs(k){
  k.part('HeelPulls');
  for(const s of both){
    const p=pattern(k,'Shin.'+(s>0?'L':'R'),[s*167,227,0]);
    p.band(yellow,[[0,-21,-69],[0,16,-84],[0,34,-85],[0,41,-78],[0,39,-69],[0,14,-56]],14,4,X);
    p.band(yellow,[[0,-13,53],[0,15,61],[0,30,51],[0,16,35]],14,4,X);
  }
}
export default function build(k){
  visor(k);headset(k,'recon');bomber(k);cuirass(k);controller(k);belt(k);drone(k);shoeTabs(k);
}
