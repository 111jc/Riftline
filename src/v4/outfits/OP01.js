// 砾岩 · 城市突击. The open eye slot, cheek guard and compact
// ventilated headset distinguish this variant from the closed V4 helmet.
import {arm,both,harness,headset,helmet,join,pattern,R,ring,X} from './OP01-04-parts.js';
const {sin,cos,PI,abs}=Math;
const carbon=0x2b2b30,grip=0x202124,metal=0x656469,orange=0xf18734,stitch=0x858181;
const fabric={mat:'fabric'};

function optics(p){
  p.k.part('FlipUpNVG');
  const bridge=p.child([0,1790,122],[-24*R,0,0]);
  bridge.pad(0x2e2e34,[0,0,-8],[68,62,21],12);
  bridge.pad(0x47474c,[0,1,6],[39,56,14],8);
  bridge.rod(carbon,[-26,16,17],[26,16,17],9);
  bridge.pad(grip,[0,29,22],[23,45,19],4);
  if(p.hi)for(const s of both)bridge.screw([s*25,-13,3],4.4);
  // The lens axes face out and slightly down when the mount is folded.
  const unit=bridge.child([0,46,32],[57*R,0,0]);
  unit.pad(carbon,[0,0,-4],[74,17,30],5);
  for(const s of both){
    const cell=unit.child([s*28,0,0], [PI*.5,0,0]);
    const n=p.lod(7,11,18);
    cell.loft(0x323237,[[-48,16],[-43,20],[22,21],[40,19]],n);
    cell.loft(0x16181a,[[36,20],[44,19],[45,14],[41,13]],n,{top:false,cap:false});
    cell.rod(0x102632,[0,40,0],[0,42,0],13,'glass',n);
    if(p.mid){
      for(const y of [-38,-15,20,32]){
        cell.loft(y===32?metal:grip,[[y-4,20],[y-3,22],[y+2,22],[y+4,20]],n,{cap:false});
      }
      cell.rod(grip,[0,-47,0],[0,-49,0],14,'hard',n);
      cell.rod(0x223342,[0,-48,0],[0,-50,0],10,'glass',n);
    }
    if(p.hi){
      for(const pt of ring(13,a=>[21.1*sin(a),0,21.1*cos(a)])){
        const [x,,z]=pt;cell.rod(0x48484d,[x,6,z],[x,18,z],1.6,'hard',4);
      }
      cell.rod(0x87959e,[-3,42,8],[4,42,7],.8,'glass',4);
    }
  }
}
function guard(p){
  p.k.part('VentilatedMask');
  const n=p.lod(9,17,25),h=p.lod(4,7,12);
  const face=(u,v,f=0)=>{
    const a=1.29*u,edge=abs(u);
    const nose=Math.exp(-u*u*18);
    const step=sin(v*PI);
    return [(74+v*6+3*step+f)*sin(a),1595+edge*edge*29+(82-22*edge*edge)*v+10*nose*v,
      15+(91+v*11+14*step+6*nose+f)*cos(a)];
  };
  const rows=Array.from({length:h},(_,j)=>Array.from({length:n},(_,i)=>{
    const u=i*2/(n-1)-1,v=j/(h-1);
    return [...face(u,v),.91+.09*cos(u*PI)-.09*cos(v*PI*2)];
  }));
  p.grid(0x99583e,rows,{mat:'leather',double:true});
  const rim=[...rows[0],...rows.slice(1,-1).map(r=>r[n-1]),...rows[h-1].slice().reverse(),...rows.slice(1,-1).reverse().map(r=>r[0])];
  p.sweep(0x532f26,rim,3.3,{mat:'leather',loop:true,n:p.lod(4,5,6)});
  if(!p.mid)return;
  for(const v of [.047,.953]){
    p.sweep(0xce8460,rows[0].map((_,i)=>face(i*2/(n-1)-1,v,2)),1,{loop:false,n:4});
  }
  for(const s of both){
    const side=p.child(face(s*.87,.81,0),[0,s*1.09,0]);
    side.rod(0x573a30,[0,0,-1],[0,0,4],6.4,'leather');
    side.screw([0,0,5]);
    for(let i=0;i<4;i++)for(let j=0;j<3;j++){
      const u=(.145+i*.166)*s,v=.22+j*.195+(i%2)*.086;
      const a=face(u,v,-1),b=face(u,v,1.95);
      p.rod(0x241e1c,a,b,i===0?3.3:3.6,'hard',p.lod(5,6,9));
    }
  }
  if(p.hi){
    p.sweep(0xc27c56,rows.map((_,j)=>face(0,j/(h-1),1)),1.12,{n:4});
    for(const s of both)for(let i=0;i<9;i++)p.sweep(0xd28e64,[face(s*.046,(i+.21)/9,1.2),face(s*.046,(i+.67)/9,1.2)],.48,{n:4});
  }
}
function webbing(k){
  const p=harness(k,{base:0x313137,web:0x454548,edge:0x616065});
  k.part('MagazinePouches');
  for(const i of [-1,0,1]){
    const pocket=p.child([i*81,1238,156-i*i*9],[0,i*.146,-i*.02]);
    pocket.pad(0x28282c,[0,8,-7],[79,157,56],11,{...fabric,bevel:6});
    pocket.pad(0x505054,[0,-8,3],[76,137,52],12,{...fabric,bevel:7,bulge:3});
    pocket.pad(carbon,[0,61,-4],[64,42,32],6);
    pocket.pad(0x69656a,[0,20,32],[69,82,11],9,{...fabric,bulge:1});
    pocket.sweep(orange,[[-5,54,28],[-9,72,22],[-7,80,22],[0,82,22],[7,80,22],[9,72,22],[5,54,28]],2.9,{n:5});
    if(p.mid){
      pocket.hem(0x37373a,[0,-9,29],67,119,10,2);
      pocket.pad(0x464649,[0,-29,32],[22,22,6],3,fabric);
      pocket.pad(0x575458,[0,-17,37],[18,19,5],2,fabric);
      pocket.hem(stitch,[0,20,38],60,72,6,1.25);
      pocket.band(0x646064,[[0,58,34],[0,65,28],[0,66,20],[0,61,15]],61,5,X);
    }
    if(p.hi){
      for(const s of both)for(let j=0;j<8;j++)pocket.rod(0xa29ca0,[s*27,8*j-9,39],[s*27,8*j-5,39],.55,'fabric',4);
      pocket.rod(0x363438,[-27,-52,31],[27,-52,31],1.1,'fabric',4);
    }
  }
  p.pad(0x222326,[0,1408,132],[122,83,27],3,fabric);
  if(p.mid)for(let j=-1;j<=1;j++)p.pad(0x313034,[0,1408+j*27,148],[119,24,6],2,fabric);
  k.part('LeftPTT');
  const a=p.child([97,1460,128],[-.43,.15,-.11]);
  a.pad(0x302e34,[0,0,-12],[47,64,33],7,fabric);
  a.pad(grip,[0,0,0],[56,71,28],13);
  a.pad(0x55545a,[0,0,14],[48,63,13],10,{bulge:2});
  a.rod(grip,[0,-32,0],[0,-47,0],6);
  if(p.mid){
    a.hem(0x857f7b,[0,0,20],42,60,9,1.3,{mat:'metal'});
    for(let i=0;i<5;i++)a.pad(grip,[0,i*7-15,22],[34,3,3],1,{bevel:0,n:0});
    a.pad(0x343337,[0,19,22],[32,6,3],1,{bevel:0});
    const n=p.hi?74:8;
    p.sweep(0x202125,Array.from({length:n},(_,j)=>{
      const f=j/(n-1),phi=f*20*PI;
      return [92+25*f*f+(p.hi?4*cos(phi):0),1426-113*f,147-9*f+(p.hi?4*sin(phi):0)];
    }),p.hi?2.25:4,{n:4});
  }
  const sleeve=arm(k).child([64,-142,39],[0,.94,0]);
  k.part('LeftSleeve');
  const bend=(x,y,z)=>[x,y,z-.006*x*x-.0003*y*y-.06*y];
  sleeve.pad(0x424f5c,[0,2,11],[sleeve.mid?83:85,96,12],9,{...fabric,warp:bend});
  for(const x of [-9,9]){
    sleeve.plate(orange,[x,5,16.5],[[-14,-24],[-3,-24],[14,24],[3,24]],6,{...fabric,warp:bend,bevel:.56});
  }
}
function pack(k){
  k.part('HydrationPack');
  const p=pattern(k,'Mount_Back',[0,1326,-178],[0,PI,0]);
  p.pad(0x323237,[0,0,-14],[186,338,109],30,{...fabric,bevel:12});
  p.pad(0x565358,[0,0,33],[178,327,41],28,{...fabric,bevel:8,bulge:5});
  p.sweep(0xcd682b,[[-52,155,10],[-37,194,10],[-19,204,10],[0,207,10],[19,204,10],[37,194,10],[52,155,10]],7,{mat:'fabric'});
  if(p.mid){
    p.hem(0x242327,[0,0,51],166,314,24,3.1);
    p.hem(0x777477,[0,0,54],156,304,22,1.18);
  }
  for(const s of both){
    p.pad(0x2a292d,[s*25,0,56],[10,239,10],3,fabric);
    if(p.mid){
      const b=p.child([s*93,68,14],[0,s*.82,0]);
      b.pad(carbon,[0,0,0],[32,38,17],6);
      b.hem(metal,[0,0,10],27,34,5,2.5,{mat:'metal'});
      b.pad(0x525055,[0,0,12],[11,23,8],2);
    }
    if(p.hi)p.sweep(0x69686b,[[s*30,-117,59],[s*30,0,61],[s*30,117,59]],1,{n:4});
  }
  k.part('UtilityBelt');
  const b=pattern(k,'Mount_BackBelt',[0,1061,-145],[0,PI,0]);
  b.pad(0x2b2a30,[0,0,-22],[195,88,46],14,{...fabric,bevel:7});
  b.pad(0x49484c,[0,0,0],[202,102,72],23,{...fabric,bevel:14,bulge:3});
  b.pad(0x525054,[0,-4,29],[182,83,28],14,{...fabric,bulge:3});
  if(b.mid){
    b.hem(0x27272a,[0,-4,41],177,79,13,2.5);
    b.pad(grip,[0,14,46],[144,8,5],3);
    for(const s of both)b.zip([s*63,13,42],0x39383c);
  }
  for(const s of both){
    const pouch=pattern(k,'Hips',[168*s,1065,32],[.06,s*1.28,0]);
    pouch.pad(0x464347,[0,0,0],[73,98,47],12,{...fabric,bevel:8});
    if(p.mid)pouch.pad(0x545258,[0,14,23],[67,52,9],7,fabric);
    if(p.hi)pouch.hem(0x747075,[0,14,29],60,46,6,1.2);
  }
}
function holster(k){
  k.part('RightLegStraps');
  const leg=pattern(k,'Thigh.R');
  for(const [y,x,rx,rz] of [[815,-109,111,123],[718,-127,107,116]]){
    const n=leg.lod(10,20,32);
    const tilt=(xx,yy,zz,g,a)=>[xx-Math.max(0,xx-x)*.07,yy-(xx-x)*.08,zz,g];
    leg.loft(0x303035,[[y-16,rx-4,rz-4,x,1,.68],[y-14,rx,rz,x,1],[y+14,rx,rz,x,1],[y+16,rx-4,rz-4,x,1,.67]],n,{...fabric,power:.9,deform:tilt,cap:false});
    const adjuster=leg.child([x-23,y+1,rz],[0,-.14,-.08]);
    adjuster.pad(grip,[0,0,0],[61,39,10],4);
    if(leg.mid){
      for(const s of both)adjuster.hem(metal,[s*20,0,4],19,35,5,2.5,{corners:1,mat:'metal'});
      adjuster.pad(0x49484c,[0,0,7],[26,31,9],4);
    }
  }
  // The tail of the belt stays on the pelvis while the bottom bends with
  // the thigh. Extra control rows avoid stretched corners on a deep step.
  const link=pattern(k,join('Thigh.R','Hips',1/178,872));
  link.band(carbon,[[-114,1077,115],[-127,1038,114],[-146,1002,108],[-170,962,90],[-193,915,69],[-197,866,63],[-205,807,47]],37,11,[.65,0,.76]);
  if(link.mid)link.child([-159,986,104],[0,-.73,-.43]).hem(metal,[0,0,0],38,29,4,3.3,{mat:'metal'});
  k.part('RightHolster');
  const h=pattern(k,'Mount_Thigh.R',[-214,767,-29],[0,-1.66,-.08]);
  h.pad(0x27272a,[0,0,-20],[84,146,31],13,fabric);
  h.pad(0x222227,[0,0,0],[94,174,42],17,{...fabric,bevel:6});
  h.plate(0x3b393d,[0,-8,24],[[-25,-76],[26,-76],[40,-28],[42,66],[22,75],[-38,71],[-38,-29]],32,{bevel:6,mat:'leather'});
  h.pad(grip,[-6,72,14],[50,66,33],9);
  h.child([-4,91,17],[0,0,-.5]).pad(0x2a292b,[0,0,0],[32,63,25],6);
  if(h.mid){
    h.hem(0x545256,[0,-8,40],55,136,12,2.2,{mat:'leather'});
    h.pad(0x2b2b32,[0,-9,41],[38,127,7],8,{mat:'leather'});
    for(const v of [-57,41])h.screw([0,v,45],4);
    h.band(carbon,[[5,50,42],[5,79,39],[4,108,29],[1,102,-5]],24,5,X);
  }
}

export default function build(k){
  const p=helmet(k);
  optics(p);guard(p);headset(k);
  webbing(k);pack(k);holster(k);
}
