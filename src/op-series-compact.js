import {HALF,TAU,PI,trim,tone,iron,rubber} from './op-geometry.js';
import {p,sides,face,top,shell,seal,sling,controls,port,charging,idPlate,rear,frontPost,ported} from './op-longarms-parts.js';
import {stud,flute,suppressor,front,scuff,lightUnit,backStud} from './op-sidearms-kit.js';
import {shoulder,forebody,barrel,stampedMag,steel,nickel,dark,phosphate,amber} from './op-series-parts.js';

function sideGrip(g,mag,id,s,h,m){
  const eagle=id===42,steelFrame=id===94||id===95,auto=id===97;
  const w=eagle?20.3:id===94?15.6:17.94,heel=eagle?-165:auto?-151:-155;
  const rest=steelFrame?dark:eagle?m:phosphate;
  const sidePanel=id===94?p.walnut:id===95?p.rib:id===99?trim(0x534739):p.rubber;
  const z0=eagle?-154:s.front;
  g.plate([[z0,-9],[52,-8],[64,-14],[65,-28],[37,-43],[11,-52],[-30,-43],
    [z0+14,-34],[z0,-26]],2*w,rest,2.34);
  g.loft([[heel,0,44,w,23,.68],[heel+8,0,44,w+1,25],[-120,0,36,w,24.4],
    [-92,0,29,w-.5,24],[-72,0,23,w,23],[-51,0,23,w-1,27],[-30,0,19,w,30,.72]],rest,16,.59);
  g.hose([[0,-37,-51],[0,-56,-56],[0,-71,-52],[0,-78,-27],[0,-78,-5],[0,-69,12],[0,-51,14]],
    [6,5.1,5.8,5.47,6.2,5.9,6],steelFrame?steel:p.carbon,8);
  g.plate([[-7,-37],[-10,-54],[-17,-66],[-27,-68],[-21,-58],[-19,-40]],7,eagle?p.gold:nickel,1.28);
  for(const k of sides){
    const x=k*(w+.61);
    g.plate([[5,-71],[13,-65],[33,-65],[48,-94],[63,heel+16],[53,heel+6],[27,heel+7],[10,-99]],4.21,sidePanel,1.45,x);
    const panel=(w+3.12)*k;
    for(let j=0;j<11;j++){
      const y=-76-j*6.1,z=24+j*1.83;
      if(j===4||j===5)continue;
      g.box(panel,y,z,1.39,1.46,j>8?16:22,id===94?dark:p.rib,.42,[-.215,0,0]);
      if(g.tier===2)for(let t=-1;t<=1;t++)g.box(panel+k*.81,y+1,z+t*4.63,.58,4.1,1.91,p.carbon,0,[.31,0,0]);
    }
    stud(g,k,w+2,-73,29,2.64);stud(g,k,w+2,heel+18,42,2.54);
    stud(g,k,w,-33,-19,3.23);
    g.box(k*(w+.54),-23,2,4.24,8,31,p.carbon,1.21);
    g.box(k*(w+3.28),-23,-5,3,7.82,15,steel,1.58);
    g.label(k*(w+4),-105,34,24.61,11.42,62,eagle?p.gold:p.ink,face(k));
    g.label(k*(w+.21),-24,-85,42.61,5.72,12,p.ink,face(k));
    g.cyl('x',k*(w+.65),-39,16,4,4.32,p.bolt,8);
  }
  const end=auto?-226:heel-5,seat=auto?63:eagle?46:43;
  mag.plate([[5,-39],[34,-39],[seat+19,end],[seat-19,end]],2*w-9,p.blued,1.43);
  mag.box(0,end-2,seat,2*w+6,12.42,49,p.edge,2.58);
  mag.box(0,end-7,seat,2*w+5,6.36,51,p.rubber,2.34);
  g.box(0,heel+2,43,w*2+6,8.34,51,eagle?m:p.carbon,2.32);
  if(auto){
    for(const k of sides){
      mag.box(k*14.24,-191,57,3.61,51,25,dark,1.12,[-.215,0,0]);
      for(let j=0;j<6;j++)mag.cyl('x',k*16,-169-j*8,49+j*1.92,2.13,1.21,p.gold,9);
    }
  }
}

function eagle({body:g,mag,bolt:b},s,h,m){
  sideGrip(g,mag,42,s,h,m);
  // The sculpted barrel hood stays fixed when the rear slide recoils.
  g.plate([[-230,-14],[-232,9],[-220,22],[-114,24],[-84,14],[-68,-4],[-74,-15]],41,m,3.35);
  g.box(0,22,-149,33,9,136,p.blued,2.61);
  g.box(0,26,-112,27,9,129,m,2.61);
  h.upperRail(g,-166,-32,s.railY,22);
  g.cyl('z',0,3,-213,14,42,p.blued,18);
  front(g,s.muzzle,3,16.43,8.1,nickel);
  g.box(0,26,-211,5,11,19,p.carbon,1.23);
  g.cyl('z',0,29,-202,1.89,3,p.ink,8);
  g.box(0,-18,-197,33,13,58,dark,2.35);
  b.plate([[-93,-12],[-97,4],[-79,13],[-48,16],[-25,24],[39,24],[61,16],[65,-12]],41.84,m,2.85);
  b.box(0,19,9,32,12,86,nickel,3.18);
  b.box(0,25,12,27,4.4,77,p.blued,1.73);
  b.box(0,29,43,38,7,16,p.carbon,1.8);
  b.box(0,4,64,29,22,5,p.blued,2.06);
  b.cyl('z',0,2,67,7.24,4.42,nickel,12);
  b.cyl('z',0,2,70,5,2.37,p.carbon,11);
  b.box(0,-4,72,13,19,9,p.gray,2.22,[.29,0,0]);
  for(const k of sides){
    g.box(20*k,0,-157,2.34,13,113,tone(m,.61),.84);
    g.label(21.28*k,0,-149,51,9.14,h.label(42),p.bone,face(k));
    g.label(21.33*k,0,-109,23,6.43,14,p.ink,face(k));
    for(let i=0;i<3;i++)g.box(20.43*k,7,-218+i*7.54,2.6,10,3.11,p.slot,.68,[.24,0,0]);
    b.box(k*20,4,-5,3.34,17,88,nickel,.92);
    for(let i=0;i<9;i++)b.box(k*22,4,4+i*4.76,2.33,23,2.27,p.carbon,.63,[-.22,0,0]);
    b.box(22*k,12,38,4.72,10,29,p.blued,1.46,[.34,0,0]);
    b.cyl('x',23*k,5,25,2.51,4,p.red,10);
    b.box(11*k,33.51,43,7.62,7.1,13,p.blued,1);
    b.cyl('z',11*k,35,50,1.84,1,p.ink,8);
    backStud(b,12*k,9,67,1.87);
    scuff(b,21.26*k,-7,-5,87);
  }
  g.box(0,-30,-105,36,13,71,p.blued,2.77);
  for(let j=0;j<7;j++)g.box(0,-37,-132+j*9.1,34,4.31,5.52,steel);
}

function revolver({body:g,mag:c,bolt:b},s,h,m){
  const z=s.muzzle;
  g.plate([[-85,5],[-71,20],[4,21],[35,9],[58,-14],[48,-53],[14,-64],[-12,-41],
    [-7,-28],[-2,11],[-69,11],[-73,-41],[-91,-25]],37,m,2.61);
  g.box(0,17,-38,35,15,102,m,2.38);
  h.upperRail(g,-89,10,s.railY,23);
  g.cyl('z',0,3,(z-73)*.5,15.72,-73-z,p.blued,19);
  g.plate([[-264,13],[-257,23],[-89,23],[-73,15],[-81,-12],[-260,-11]],33,m,2.86);
  g.box(0,-18,-169,27,17,179,steel,3.33);
  front(g,z,3,16.47,7.74,nickel);
  g.cyl('z',0,-19,-190,7,147,p.blued,12);
  g.box(0,27,-246,7,15,19,dark,1.86);
  g.cyl('z',0,31,-237,2,3,p.amber,9);
  for(const k of sides){
    for(let i=0;i<7;i++)g.box(k*16.32,17,-222+i*18,2.33,6.16,11.71,p.slot,.7);
    g.label(k*16.71,3,-170,48,8.28,h.label(98),p.ink,face(k));
    g.label(k*16.71,3,-118,39,6.71,117,p.ink,face(k));
    g.cyl('x',k*18,-16,25,5.32,5.85,steel,10);
    g.cyl('x',k*19,-26,16,3.35,4.31,p.bolt,9);
  }
  g.hose([[0,-46,-54],[0,-70,-46],[0,-76,-26],[0,-73,-5],[0,-55,7]],6,steel,10);
  g.hose([[0,-45,-8],[0,-61,-13],[0,-65,-23]],4.31,p.gold,8);
  g.plate([[11,-43],[41,-29],[52,-52],[65,-126],[75,-143],[62,-156],[22,-149],[12,-105],[20,-71]],32,m,4);
  for(const k of sides){
    g.plate([[19,-57],[44,-52],[53,-74],[62,-114],[71,-139],[61,-149],[25,-145],[17,-102]],7,p.walnut,2,k*16);
    g.cyl('x',k*20,-96,37,9.5,3,p.gold,14);
    g.cyl('x',k*22,-96,37,7.7,1.41,p.walnut,14);
    g.label(k*22.91,-96,37,12.7,7.3,62,p.bone,face(k));
    stud(g,k,19,-130,48,3.17);
  }
  c.cyl('z',0,-11,-43,25.61,56,p.blued,24);
  c.cyl('z',0,-11,-17,26.1,6.21,steel,24);
  c.cyl('z',0,-11,-67,26.1,5.31,steel,24);
  for(let j=0;j<6;j++){
    const a=j*TAU/6+HALF,x=Math.cos(a),y=Math.sin(a);
    c.cyl('z',22.88*x,-11+22.88*y,-45,4.71,34,p.carbon,9);
    c.cyl('z',14*x,-11+14*y,-14,6.16,1.44,p.gold,10);
    c.cyl('z',14*x,-11+14*y,-13,2.56,.84,steel,9);
  }
  c.cyl('z',0,-11,-14,6.44,4.67,dark,14);
  b.plate([[25,-3],[39,-12],[53,8],[64,13],[66,21],[50,18],[37,8]],13,p.blued,1.87);
  for(let i=0;i<5;i++)b.box(0,19,51+3.23*i,15,4.61,1.42,p.machined);
}

export function sidearm(id,parts,s,h,m){
  if(id===42)return eagle(parts,s,h,m);
  if(id===98)return revolver(parts,s,h,m);
  const {body:g,mag,bolt:b}=parts;
  const classic=id===94,auto=id===97,compact=id===93,muted=id===96;
  sideGrip(g,mag,id,s,h,m);
  const left=s.front,right=classic?51:59,width=classic?16.2:id===95?18.61:17.31;
  const L=right-left;
  g.cyl('z',0,2,(s.muzzle+8)*.5,9.81,-s.muzzle+8,classic?nickel:dark,15);
  if(muted)suppressor(g,left-1,s.muzzle,2,17.14,p.blued,true);
  else {
    g.cyl('z',0,2,left-11,13.52,24,metalFor(id),16);
    front(g,s.muzzle,2,14.33,6.13,steel);
  }
  if(muted||id===99)lightUnit(g,left+49,-51,id===99?.65:.78,muted);
  b.plate([[left,-12],[left,10],[left+8,17],[right-11,18],[right,13],[right,-12]],width*2,m,2.67);
  b.box(0,16,(left+right)*.5,width*1.61,7,L-12,classic?steel:tone(m,.74),2.71);
  b.box(0,19,-44,27,3.86,54,dark,.86);
  b.box(0,21,-44,21,1.41,44,id===95?p.blued:nickel,.64);
  b.label(0,21.8,-44,31,5.57,classic?117:7,p.slot,top);
  b.box(0,19.72,right-31,32,5.64,49,dark,1.45);
  b.box(0,23,left+11,5,9,14,p.carbon,.86);
  b.cyl('z',0,25,left+19,1.74,2,p.led,8);
  for(const k of sides){
    const x=k*width,n=classic?12:auto?8:6;
    b.box(x,.33,-58,1.61,14.66,87,dark,.78);
    b.label(x+k*.96,1,-72,39.31,8.14,h.label(id),p.bone,face(k));
    b.label(x+k*.97,.5,-35,23.6,5.42,14,p.ink,face(k));
    for(let j=0;j<n;j++)b.box(x,2,right-10-j*(38/n),1.9,22.32,16.1/n,
      classic?p.carbon:dark,.41,[classic?.16:id===95?-.12:.31,0,0]);
    if(!classic)for(let j=0;j<5;j++)b.box(x,1,left+11+j*5.38,1.84,20,2.59,p.carbon,.43,[-.33,0,0]);
    if(g.tier)scuff(b,x+k*.42,-9,-45,L*.69);
    if(id===95||muted){
      b.box(k*(width+1.18),3,right-19,4,9,24,p.blued,1.37,[.246,0,0]);
      stud(b,k,width+2.31,3,right-24,2.3);
    }
    backStud(b,k*11.89,6.88,right+1,2.05);
  }
  b.box(0,1,right+1.43,22,18,4,p.carbon,1.68);
  b.cyl('z',0,2,right+3.72,5.61,3,steel,11);
  b.cyl('z',0,2,right+5.36,2.17,1.14,auto?p.red:p.slot,8);
  b.label(0,-6.31,right+3.54,17,4.41,h.label(id),p.bone);
  if(classic){
    b.ring(0,9,right+9,8.61,3.14,p.blued,13,5,[0,HALF,0]);
    b.box(0,3,right+6.41,12,11.53,8.96,dark,2.31);
  }
  if(auto){
    b.cyl('x',-width-1,3,22,7.6,5,p.blued,12);
    b.box(-width-4,5,19,3.5,6.35,18,p.bolt,1.05,[.35,0,0]);
    for(let j=0;j<4;j++)b.box(0,19.62,left+19+j*10.34,14,1.27,5.73,p.slot,.52);
  }
  if(id===99){
    g.box(0,-161,42,44,14,51,m,3.36);
    for(let j=0;j<8;j++)b.box(0,18.87,-120+j*6.19,19,3.03,3.3,p.gray,.62);
  }
  if(compact)g.box(0,-155,43,43,8,53,p.rib,2.48);
}
function metalFor(id){return id===94?nickel:id===97?p.blued:dark;}

// Side-loading and top-loading magazines are authored as separate articulated
// components. The helical core and its window therefore leave the receiver too.
function carrier(mag,s){
  const y=s.magY;
  if(s.action==='helix'){
    mag.cyl('z',0,y,-222,23,199,p.blued,22);
    mag.cyl('z',0,y,-222,24,142,p.gray,22);
    const path=[],n=mag.tier?112:67;
    for(let i=0;i<=n;i++){
      const a=i*TAU*6/n;
      path.push([24*Math.cos(a),y+24*Math.sin(a),-304+i*159/n]);
    }
    mag.hose(path,2.12,p.rubber,5);
    for(const z of [-311,-297,-154,-137])mag.cyl('z',0,y,z,26,11,dark,20);
    mag.cyl('z',0,y,-122,20,19,steel,15);
    mag.box(-25,y,-218,5.1,11,124,p.carbon,1.45);
    for(let j=0;j<11;j++)mag.box(-27.81,y,-274+j*10.83,.86,6.41,7.23,p.gold,.38,[.37,0,0]);
  }else if(s.action==='top'){
    mag.box(0,29,-75,43,18,311,phosphate,3.13);
    mag.box(0,38,-74,36,4,307,p.carbon,1.8);
    for(let i=0;i<26;i++){
      const z=-213+i*10.67;
      mag.cyl('x',-1,38,z,4.34,26,p.gold,9);
      mag.cyl('x',14,38,z,1.04,8,p.copper,8,4.27);
    }
    for(const k of sides)mag.box(18*k,39,-75,5.53,7,306,p.walnut,1.47);
    mag.box(0,36,73,44,16,24,p.blued,2.66);
    mag.label(0,44.34,73,31,8,23,p.bone,top);
  }else{
    const heel=s.id===61?-218:s.id===63?-210:-201;
    mag.plate([[6,-39],[35,-39],[88,heel],[48,heel]],28,steel,1.44);
    mag.box(0,heel,67,35,14,48,p.carbon,2.66);
    for(const k of sides){
      mag.box(15*k,-177,58,3.12,37,24,p.blued,1.1,[-.23,0,0]);
      for(let j=0;j<5;j++)mag.cyl('x',16.58*k,-161-j*8,53+j*2.3,2.48,1.13,p.gold,9);
    }
  }
}
function elevated({body:g,mag,bolt},id,s,h,m){
  // The top-fed compact has a large thumb hole and a low bore. The CX-style
  // chassis uses a forward pistol well and a swept sports stock instead.
  const topFed=id===59,z=s.muzzle;
  g.plate([[s.end,4],[s.end+31,20],[189,22],[234,12],[245,-95],[205,-101],[142,-75],
    [103,-43],[45,-40],[-46,-46],[s.end+11,-29]],53,m,5.42);
  g.plate([[44,-39],[111,-37],[182,-91],[227,-89],[216,-64],[193,-55],[89,-60],
    [69,-133],[46,-154],[36,-135]],32,p.gray,3.48);
  g.plate([[-129,-23],[-92,-27],[-75,-92],[-42,-131],[34,-135],[46,-155],[-44,-151],
    [-103,-119],[-138,-61]],27,m,3.61);
  seal(g,248,-40,54,118,-.064);
  g.cyl('z',0,0,(s.end+z)/2,14.1,s.end-z+4,p.blued,16);
  barrel(g,s,topFed?'ribbed':'ports');
  for(const k of sides){
    g.plate([[121,-18],[207,-11],[221,-65],[188,-65],[154,-37]],2.83,p.rib,1.21,k*26.2);
    for(let i=0;i<5;i++)g.box(k*27.7,-27-i*2,165+i*11,1.46,20,3.6,p.edge,.64,[.313,0,0]);
    for(const at of [195,69,-84])stud(g,k,27,-14,at,4.27);
  }
  if(topFed){
    g.plate([[-231,-11],[-186,-18],[-148,-51],[-155,-87],[-188,-96],[-217,-71]],44,p.gray,5);
    for(const k of sides){
      g.plate([[-222,15],[-218,48],[-202,53],[-39,54],[-29,19],[-52,18],[-67,41],[-193,41],[-205,16]],
        7.93,p.carbon,1.93,26*k);
      stud(g,k,29,28,-213,3.92);
    }
    g.box(0,50,-116,55,8,166,p.blued,2.48);
    g.box(0,36,179,55,26,91,p.rubber,8.72);
    g.box(0,25,-214,49,14,49,dark,3.61);
  }else{
    g.box(0,22,117,54,19,149,p.rubber,6);
    h.upperRail(g,-191,42,s.railY);
    for(const k of sides)for(let i=0;i<5;i++)g.box(k*26.94,-2,-274+i*21,2.37,18.43,12.66,p.slot,1.06,[.28,0,0]);
    g.box(0,-28,-220,46,15,128,p.rubber,3.6);
    g.box(0,-154,43,43,12,57,m,3.4);
  }
  carrier(mag,s);
  charging(g,bolt,27,s.charge[1],s.charge[2]+12,73,-1,false);
  port(g,bolt,27,-1,48,68);
  idPlate(g,s,id,27,-11,-61,h,69);controls(g,26,-22,8,m,h);
}

// Original closed-frame sport carbine. The fore-end, wrist, comb and toe
// are joined longitudinal sections with a separate recoil pad and guard.
function sporter({body:g,bolt,mag},s,h,m){
  const skin=trim(0x4c5452),housing=tone(m,.74);
  shell(g,[[-308,1,15,16,.63],[-303,-3,22,22],[-287,-5,25,25],
    [-253,-6,26,27],[-196,-6,27,28],[-151,-5,27,29],
    [-81,-7,28,31],[-11,-6,28,32],[44,-7,28,34],[86,-5,26,29],
    [155,-1,25,25],[205,-6,24,28],[237,-8,22,29,.67]],housing,.67);
  shell(g,[[50,22,17,5,.68],[81,24,23,9],[142,26,23,11],[191,24,23,10],
    [222,18,21,8],[238,12,17,6,.65]],p.rubber,.72);
  g.plate([[175,11],[214,11],[241,1],[251,-22],[255,-103],[247,-111],
    [200,-100],[159,-73],[117,-46],[88,-30],[59,-27],[64,-1]],44,housing,5.12);
  g.plate([[51,-42],[61,-40],[78,-60],[88,-86],[121,-94],[174,-83],
    [191,-100],[119,-118],[73,-141],[40,-151],[29,-127]],29,skin,4.84);
  g.plate([[-163,-12],[-112,-17],[-118,-41],[-107,-78],[-84,-106],[-51,-121],
    [27,-126],[42,-143],[-59,-140],[-94,-128],[-118,-102],[-137,-68]],27,housing,4.12);
  seal(g,255,-53,47,123,-.044);
  g.cyl('z',0,0,-357,11.69,115,p.blued,21);
  g.cyl('z',0,0,-311,17.3,17,dark,19);
  for(let i=0;i<3;i++)g.cyl('z',0,0,-316+i*4.21,18.14,2.16,steel,18);
  g.cyl('z',0,0,-409,13.35,23,steel,21);
  g.ring(0,0,-420,10.75,2.33,p.blued,23,6);
  g.cyl('z',0,0,-421.1,6.97,1.13,p.slot,16);
  g.box(0,25,-87,33.46,16.4,219,p.edge,3.21);
  h.upperRail(g,-188,18,s.railY,24);
  for(const k of sides){
    g.plate([[-281,-2],[-261,9],[-130,10],[-144,-8],[-178,-17],[-257,-17]],
      3.82,p.rib,1.11,k*25.72);
    for(let j=0;j<7;j++){
      const z=-262+j*15.87;
      g.box(k*27.84,-3,z,2.11,16.43,6.08,p.carbon,1.02,[.437,0,0]);
      if(g.tier)g.box(k*28.71,-2.11,z+2.96,.67,12.48,.88,steel,0,[.437,0,0]);
    }
    g.plate([[126,2],[213,4],[226,-13],[222,-66],[202,-71],[179,-52]],
      3.17,skin,1.33,k*22.07);
    for(let j=0;j<12;j++){
      const y=-29-j*2.75;
      g.box(k*23.97,y,199+j*.76,1.27,1.42,23.14-j*.47,p.rubber,.6);
    }
    for(const [z,y,x] of [[-248,-11,27],[-129,-11,27],[83,-3,26],[206,-59,23]])
      stud(g,k,x,y,z,3.35);
    g.cyl('x',k*26.8,-11,-27,6.21,4.46,p.carbon,13);
    g.cyl('x',k*29.2,-11,-27,3.34,1.17,steel,11);
    g.label(k*28.45,-7,-115,37,6.21,h.label(66),p.ink,face(k));
    g.label(k*28.48,-12,-115,29.12,2.93,7,p.ink,face(k));
  }
  g.box(0,-30,-218,37,11,115,p.rubber,3);
  g.tube([0,-31,-58],[0,-61,-54],5.62,p.edge,10);
  for(let j=0;j<11;j++)g.box(0,-35,-264+j*9.12,34,3.42,3.45,p.rib,1.56);
  charging(g,bolt,27,s.charge[1],s.charge[2]+12,76,-1,false);
  port(g,bolt,26,1,39,69);
  sling(g,24,-78,212,-1,7.12);
  carrier(mag,s);
}

export function compactWeapon(id,parts,s,h,m){
  if(id===66)return sporter(parts,s,h,m);
  if(id===59)return elevated(parts,id,s,h,m);
  const {body:g,bolt,mag}=parts;
  const short=[60,61,63].includes(id),classic=id===65,vector=id===58,drum=id===62;
  const profile={
    57:['fixed',253,'rib','cage'],58:['triangle',247,'slots','ribbed'],
    60:['rails',223,'slab','ports'],61:['triangle',227,'rib','plain'],
    62:['wire',261,'slots','cage'],63:['wire',204,'slab','silent'],
    64:['rails',248,'slots','ports'],65:['wood',314,'wood','ribbed']
  }[id];
  const [style,toe,fore,tip]=profile;
  const front=s.front,rearZ=short?64:82,center=(rearZ+front)*.5,w=short?20:22;
  g.plate([[front,13],[front+9,24],[rearZ-7,25],[rearZ,12],[rearZ,-19],
    [31,-44],[-50,-47],[front+19,-33],[front,-14]],2*w,m,3.51);
  g.box(0,19,center,2*w-3,12,rearZ-front-12,dark,3.14);
  g.box(0,-12,center,2*w+1,4.8,rearZ-front-9,p.carbon,1.11);
  if(!short&&!drum){
    const y=vector?-124:-68,W=vector?81:62;
    g.plate([[s.mag-W*.5,-27],[s.mag+W*.5,-26],[s.mag+W*.43,y],[s.mag-W*.48,y-5]],43,phosphate,3);
    g.box(0,y,s.mag,47,10,W+6,p.carbon,2.21);
  }else if(short)g.box(0,-151,42,41,14,54,m,3.21);
  shoulder(g,h,classic?p.walnut:vector?m:phosphate,rearZ+5,toe,style,.883);
  if(short||drum)carrier(mag,s);
  else stampedMag(mag,s,h,p.blued,classic?'drum':id===57?'curve':'slim');
  if(fore==='slab'){
    g.box(0,0,(front+s.end)/2,39,41,front-s.end+13,phosphate,4.39);
    for(const k of sides)for(let j=0;j<4;j++)g.box(k*19.9,1,s.end+14+j*16,2.06,13,9.6,p.carbon,.68);
  }else forebody(g,s,h,classic?p.ash:id===57?p.rib:m,fore,classic?3:id===57?9:drum?6:4,23);
  barrel(g,s,tip,11.7);
  h.upperRail(g,front+6,rearZ-9,s.railY,23);
  if(id===57||drum){
    g.cyl('z',0,19,(front+s.end)*.5,8.61,front-s.end+22,p.blued,13);
    frontPost(g,s.end-12,15,true);
    g.cyl('x',0,10,s.end-16,7.2,38,p.blued,11);
    if(drum)g.cyl('x',0,-32,-318,9,49,dark,14);
  }
  if(vector){
    // Dropped, canted magazine tunnel and long recoil channel in the front frame.
    g.plate([[-155,-11],[-82,-12],[-46,-129],[-61,-139],[-114,-141],[-154,-86]],50,m,4.95);
    g.box(0,-58,-106,44,101,23,p.carbon,4,[-.106,0,0]);
    for(const k of sides){
      g.plate([[-142,-27],[-99,-26],[-71,-120],[-96,-118],[-131,-80]],3.17,p.gray,.81,k*25);
      for(let j=0;j<6;j++)g.box(k*27.1,-45-j*9,-116+j*3.7,1.6,4.82,22,p.carbon,.4,[-.12,0,0]);
      g.label(k*27,-105,-92,22,6,62,p.ink,face(k));
    }
    g.box(0,29,-99,39,10,153,p.carbon,2.36);
  }
  if((id===60||classic)&&!s.skipGrip){
    const hand=s.hand;
    g.cyl('x',0,-23,hand,8.7,48,p.blued,11);
    g.plate([[hand-22,-21],[hand+18,-21],[hand+31,-89],[hand+24,-115],[hand+2,-119],
      [hand-9,-109],[hand-12,-57]],34,classic?p.walnut:p.rubber,4.5);
    for(let j=0;j<7;j++)g.box(0,-43-8*j,hand+2+j*1.21,36,3.46,34,classic?p.oxide:p.rib,1.32,[.12,0,0]);
    stud(g,-1,24,-24,hand,4.3);
  }
  if(id===61||id===63){
    g.box(0,19,-47,25,8,144,p.blued,1.74);
    for(const k of sides){
      g.box(21*k,6,-26,2.66,7,116,p.gray,.77);
      for(let j=0;j<5;j++)g.box(22.38*k,-1,23+j*6,1.3,13,2.21,p.carbon);
    }
    g.box(0,-26,s.hand,44,19,73,p.rubber,3.5);
    sling(g,23,-19,63,-1,6.58);
  }
  if(id===64){
    if(!s.skipGrip)g.box(0,-37,-258,27,31,41,p.carbon,4.37,[.29,0,0]);
    g.box(-29,3,-252,18,17,47,p.gray,3.1);
    g.cyl('z',-34,4,-267,11.43,73,p.blued,13);
    g.cyl('z',-34,4,-305,8.82,4,p.ice,14);
  }
  idPlate(g,s,id,w,id===58?-7:1,id===58?6:id===60?-51:front+49,h,short?51:63);
  charging(g,bolt,Math.max(20,Math.abs(s.charge[0])-20),s.charge[1],s.charge[2]+12,s.throw+33,s.charge[0]>0?1:-1,drum||id===57);
  port(g,bolt,w,-1,-36,58);controls(g,w,-29,3,m,h);
  rear(g,w*2-3,17,rearZ,id,h,m);
  for(const k of sides)for(const at of [front+12,52])stud(g,k,w+1,-14,at,3.61);
}
