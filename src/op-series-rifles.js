import {HALF,PI,TAU,trim,iron,tone} from './op-geometry.js';
import {p,sides,top,face,ported,shell,seal,sling,controls,port,charging,idPlate,rear,bipod,frontPost,lamp,curvedMagazine} from './op-longarms-parts.js';
import {stud,flute,backStud} from './op-sidearms-kit.js';
import {railReceiver,shoulder,forebody,barrel,stampedMag,steel,nickel,dark,moss,phosphate,web,coyote} from './op-series-parts.js';

function triangleTower(g,z){
  g.cyl('z',0,0,z,16.5,32,dark,15);
  g.cyl('z',0,-16,z,5.7,26,p.blued,10);
  for(const k of sides){
    g.plate([[z-17,8],[z-3,42],[z+7,43],[z+18,10],[z+8,13],
      [z+2,31],[z-2,30],[z-11,8]],5.21,p.blued,.83,k*6.41);
    g.plate([[z-7,37],[z-3,51],[z+3,53],[z+8,38]],3.74,p.carbon,.86,k*8);
  }
  g.cyl('x',0,39,z,4.69,19.21,steel,10);
  g.cyl('y',0,45,z,1.81,14.24,p.edge,8);
  g.cyl('y',0,52,z,1.51,2.21,p.ink,8);
  g.tube([0,12,z],[0,19,z+68],3.21,steel,7);
  g.tube([0,-18,z-7],[0,-18,z+38],3.04,p.blued,8);
}

// A stepped service carbine. Its round ribbed forearm, triangular front tower,
// telescoping comb, receiver controls and brass deflector have separate profiles.
function carbine({body:g,bolt,mag},s,h,m){
  railReceiver(g,bolt,43,s,h,m,85,21,'flat');
  shoulder(g,h,p.gray,94,296,'slide');
  forebody(g,s,h,m,'round',15,23.52);
  barrel(g,s,'cage',11.94);
  triangleTower(g,s.end-22);
  g.cyl('z',0,0,s.end-69,12.56,59,steel,14);
  g.cyl('z',0,0,s.end-112,10.44,33,p.blued,13);
  g.cyl('z',0,0,s.end-129,12.8,11,steel,14);
  // Curved aluminium magazine and small polymer base shoe.
  stampedMag(mag,s,h,steel,'curve');
  g.box(0,33,-277,22,8,206,p.carbon,2);
  h.upperRail(g,-382,-175,37,23);
  for(const k of sides){
    g.box(k*25,-4,-280,5.6,16.63,155,p.blued,1.46);
    for(let j=0;j<13;j++)g.box(k*28.41,-4,-347+11.16*j,3.91,18,6.61,p.carbon,.66);
    for(const at of [-337,-217])stud(g,k,29.22,-4,at,3.11);
    g.cyl('z',k*14,25,76,5.29,29,p.gray,10);
  }
  g.plate([[-27,11],[-7,6],[2,-7],[-24,-13]],12,p.gray,1.57,25);
  g.tube([20,-3,7],[35,-1,41],6.32,p.blued,10,8.23);
  g.tube([34,-1,38],[38,-1,47],8.51,steel,12);
  g.tube([38,-1,46],[39,-1,49],7.14,p.carbon,12);
  g.box(-27,4,-27,10,29,11,p.blued,2.5);
  for(let j=0;j<4;j++)g.box(-32,9-j*2.32,-27,1.25,1.24,8,steel);
  lamp(g,-34,-6,-339);sling(g,22,-4,-180,1,6.37);
  if(g.tier){
    g.box(0,37.5,53,26,8,34,p.gray,1.72);
    g.cyl('x',0,43,47,4.23,29,dark,12);
    for(const k of sides)g.box(k*11,46,38,4.8,9,23,p.carbon,.9);
    g.box(0,48,32,23,4,7,p.machined,.62);
  }
}

function stamped({body:g,bolt,mag},id,s,h,m){
  const wood=id===45,quiet=id===54,front=s.front,w=quiet?20:22;
  g.plate([[front,14],[65,12],[79,4],[75,-36],[26,-50],[-35,-47],
    [front+18,-39],[front,-33]],2*w,m,2.81);
  shell(g,[[front,8,w-2,17,.6],[front+15,9,w,18],[9,9,w,19],
    [54,7,w-1,18],[72,-1,w-3,13,.65]],dark,.73);
  g.box(0,-7,-41,2*w+1,5,224,p.carbon,1.73);
  for(const k of sides){
    g.box(k*w,-28,s.mag,4,9,56,p.blued,1.71);
    for(const [z,y] of [[front+9,-17],[-126,-18],[-54,-23],[-29,-33],[29,-21],[52,-31]]){
      g.cyl('x',k*w,y,z,3.42,3.81,p.carbon,9);
      g.cyl('x',k*(w+2.1),y,z,2.51,1.73,p.bolt,9);
    }
    for(const z of [front+28,front+67,12,47])g.hose([[w*k,2,z],[k*(w-2),18,z],[k*10,25,z],[0,28,z]],1.06,steel,5);
  }
  port(g,bolt,w,4,s.mag,77);charging(g,bolt,w,s.charge[1],s.charge[2]+12,91,1,true);
  idPlate(g,s,id,w,3,s.mag,h,70);
  g.plate([[36,-16],[32,-24],[-54,-37],[-81,-34],[-74,-25],[24,-12]],4,p.blued,1.34,w+4);
  g.cyl('x',w+4,-18,28,8.7,9.25,p.carbon,12);
  g.cyl('x',w+9,-18,28,4.56,2.3,nickel,10);
  g.box(w+9,-28,-68,9,6.73,18,p.gray,1.17);
  g.label(-w-2.19,-28,s.mag,32,5.12,14,p.ink,face(-1));
  g.label(-w-.5,-30,14,29,6.37,16,p.ink,face(-1));
  g.box(-w-4,-8,-34,7,26,39,p.blued,2);
  g.plate([[-43,-14],[-24,-11],[-11,26],[-32,27]],6,p.gray,1.72,-w-6);
  g.box(-9,26,-23,44,8,37,p.blued,1.83);
  h.upperRail(g,-93,53,s.railY,23);
  rear(g,38,16,71,id,h);
  if(wood){
    shoulder(g,h,m,83,311,'wood');curvedMagazine(mag,s.mag,false);
    forebody(g,s,h,m,'wood',4,24);
  }else if(quiet){
    shoulder(g,h,p.gray,85,288,'wire',.93);stampedMag(mag,s,h,p.carbon,'box');
    forebody(g,s,h,phosphate,'rib',10,22);
    g.box(0,-22,-237,47,28,103,p.rubber,5.37);
  }else{
    shoulder(g,h,phosphate,83,307,'scar');curvedMagazine(mag,s.mag,false);
    forebody(g,s,h,m,'vents',5,26.39);lamp(g,-34,0,-329);
    g.box(0,-30,-290,38,21,114,p.rubber,3.35);
    for(let i=0;i<9;i++)g.box(0,-39.6,-340+i*12.44,41,5.4,6.3,p.rib,1.41);
  }
  barrel(g,s,quiet?'silent':wood?'cone':'brake',quiet?13.81:12.31);
  const block=s.end-39;
  g.cyl('z',0,16,s.end-14,10.35,58,p.carbon,13);
  g.tube([0,18,block+6],[0,1,block-20],8.4,steel,10);
  g.cyl('z',0,0,block,17.3,24,p.blued,15);
  const tower=s.muzzle+(quiet?38:wood?58:86);
  frontPost(g,tower,quiet?20:12,wood);
  if(!quiet)g.cyl('z',0,-15,(tower+s.end)*.5,2.42,s.end-tower+21,p.blued,8);
  g.box(0,32,front-29,17,9,54,steel,2);
  for(const k of sides)g.box(7*k,38,front-9,5.79,9,13,p.carbon,1.18);
  sling(g,24,-8,s.end+9,-1,6.94);
}

function rearFeed({body:g,mag,bolt},id,s,h,m){
  const aug=id===47,carrying=id===49;
  const end=aug?287:carrying?302:310,front=s.front;
  const trim0=aug?moss:carrying?p.gray:phosphate;
  const toe=carrying?-101:-108;
  g.plate([[front,15],[-72,31],[end-72,28],[end-21,17],[end-10,1],[end-8,toe],[end-44,toe],
    [s.mag+46,-65],[s.mag-50,-59],[56,-43],[-28,-49],[-116,-37]],52,m,4.64);
  g.plate([[front+12,23],[-89,31],[192,26],[end-27,19],[end-33,4],[66,0],[-76,1]],53,trim0,2.78);
  g.box(0,-54,s.mag,55,34,89,p.carbon,3.32);
  g.box(0,-67,s.mag,57,12,92,trim0,2.61);
  shell(g,[[95,24,23,11,.65],[112,25,28,14],[end-75,25,27,13],[end-26,14,24,10]],p.rubber,.54);
  seal(g,end-1,-46,54,133,.041);
  if(aug){
    g.plate([[-124,-18],[-111,-23],[-87,-103],[-58,-133],[2,-141],[32,-127],[46,-144],
      [26,-160],[-31,-155],[-77,-144],[-106,-113],[-133,-51]],24,trim0,3.27);
    g.plate([[48,-42],[82,-39],[64,-111],[44,-145],[30,-119]],41,m,3.26);
    g.box(0,-20,-180,38,28,89,trim0,4.39);
    g.cyl('x',0,-26,-215,8,53,p.blued,11);
    if(!s.skipGrip){
      g.plate([[-234,-31],[-207,-30],[-182,-108],[-188,-117],[-216,-113]],33,trim0,4.82);
      for(let i=0;i<8;i++)g.box(0,-45-i*8.1,-218+i*1.96,35,3.88,31,p.rib,1.44,[.04,0,0]);
    }
    g.cyl('z',0,0,-218,15.38,191,steel,15);
    g.box(0,9,-234,44,40,135,trim0,4.18);
    for(let i=0;i<6;i++)g.cyl('z',0,0,s.end-12-i*7.3,16.73,3.65,p.carbon,16);
    g.cyl('z',17,-5,s.end-17,8.71,81,p.blued,11);
  }else{
    forebody(g,s,h,m,carrying?'triangle':'slots',carrying?5:6,25.44);
    g.plate([[-121,-22],[-78,-51],[-65,-81],[-48,-91],[-20,-89],[-41,-103],[-86,-97],[-114,-61]],22,trim0,2.1);
    g.box(0,-27,-236,46,18,121,p.rubber,4.8);
    for(let i=0;i<10;i++)g.box(0,-35,-289+i*11.51,47,6.82,5.15,p.rib,1.64);
  }
  // A high handle on the burst rifle, twin angled pedestals on the AUG,
  // and an enclosed stepped bridge on the later service model.
  const roof=s.railY-6;
  for(const k of sides){
    const x=17*k,angle=aug?27:14;
    const a=carrying?-240:aug?-144:-196;
    g.plate([[a-16,22],[a+angle,roof],[66,roof],[104,19],[79,19],[51,roof-11],[a+angle+13,roof-11],
      [a+6,17]],9,trim0,1.78,x);
    stud(g,k,21,roof-6,51,3.28);
    stud(g,k,21,roof-6,a+angle+7,3.28);
    g.plate([[end-97,0],[end-23,0],[end-18,-77],[end-50,-66],[end-81,-38]],3,trim0,.95,26*k);
    for(let j=0;j<4;j++)g.box(k*28,-23-j*5,end-71+j*10,1.73,25,4.8,p.edge,.83,[.34,0,0]);
    g.label(k*27.89,-51,s.mag,45.2,9.1,14,p.ink,face(k));
    for(const at of [-98,54,end-57])stud(g,k,26,-18,at,4.46);
    if(carrying){
      g.cyl('x',k*25,18,-196,9.68,15,p.blued,10);
      g.tube([k*28,20,-198],[k*28,-2,-335],6.43,p.carbon,9);
      g.box(k*28,-1,-335,16,14,22,p.rubber,2.72);
    }
  }
  idPlate(g,s,id,26,-12,-29,h,71);controls(g,26,-34,14,m,h,id===49);
  port(g,bolt,26,3,s.mag-29,78);
  charging(g,bolt,aug?23:22,s.charge[1],s.charge[2]+12,79,-1,false);
  h.upperRail(g,carrying?-208:-130,66,s.railY,23);
  rear(g,41,roof-2,69,id,h,trim0);
  stampedMag(mag,s,h,aug?trim(0x6f6552):p.blued,carrying?'steel':'box');
  sling(g,27,-67,end-43,1,7.48);
  barrel(g,s,aug?'ports':carrying?'ribbed':'fork',12.42);
  frontPost(g,s.muzzle+77,13,false);
}

const modular={
  // stock style, stock end, receiver half-width, guard cut, vent count, muzzle
  46:['rails',249,22,'quad',4,'ports'],
  48:['scar',330,24,'slots',6,'brake'],
  50:['triangle',304,23,'circles',6,'cage'],
  51:['wood',342,23,'darkwood',6,'ports'],
  52:['paddle',292,21,'triangle',6,'fork'],
  55:['triangle',271,21,'slots',6,'wrapped']
};
function serviceKit({body:g,bolt,mag},id,s,h,m){
  const [style,toe,w,cut,n,tip]=modular[id];
  const trim0=id===48?coyote:id===52?moss:id===55?dark:phosphate;
  const rearZ=id===51||id===48?101:84;
  railReceiver(g,bolt,id,s,h,m,rearZ,w,id===48?'desert':id===51?'blue':'flat');
  shoulder(g,h,id===52?m:trim0,rearZ+8,toe,style);
  forebody(g,s,h,m,cut,n,id===48?27:25);
  barrel(g,s,tip,id===48||id===51?14.11:12.55);
  stampedMag(mag,s,h,id===52?moss:id===50?trim(0x5b5847):steel,id===51||id===48?'heavy':id===55?'curve':'box');
  if(id===50){
    for(const k of sides){
      g.plate([[-188,29],[-155,46],[67,46],[87,29],[56,29],[42,36],[-146,36],[-153,29]],8,m,1.78,k*17);
      g.box(k*20,27,-299,6,13,154,p.carbon,1.17);
    }
    g.box(0,47,-57,24,5,221,p.blued,1.3);
  }
  if(id===48||id===51){
    bipod(g,s.end+38,-36,id===48?166:206);
    for(const side of sides)for(let i=0;i<3;i++)g.box(24.65*side,-8,37+i*9,2.38,11,4.22,p.edge,.52,[.23,0,0]);
    if(id===51)g.tube([0,19,s.end-18],[0,16,s.muzzle+63],3,p.carbon,8);
  }
  if(id===46||id===55){
    lamp(g,-34,-3,s.end+69);
    g.box(0,-32,s.hand+7,39,13,91,p.carbon,2.19);
    if(!s.skipGrip)g.plate([[s.hand-41,-27],[s.hand-31,-46],[s.hand+11,-67],[s.hand+35,-53],[s.hand+36,-29]],31,p.rubber,3.13);
    for(let i=0;i<5;i++)g.box(0,-37-i*4.7,s.hand-26+i*8.66,34,6,5.8,p.rib,1.32);
    g.box(11,41,s.end+74,42,11,79,p.blued,2.73);
    g.box(11,49,s.end+74,42,13,71,trim0,3.41);
    for(const k of sides)g.cyl('z',11+k*11,49,s.end+38,8.81,19,dark,13);
    g.label(13,55.81,s.end+63,27,8,20,p.amber,top);
    if(g.tier)g.hose([[0,48,s.end+111],[-7,47,s.end+132],[-9,39,s.end+146],[-7,35,s.end+161]],2.21,p.rubber,7);
    h.foldingSight(g,s.end+6,35);
  }else frontPost(g,s.end-(id===51?47:16),18,id===52);
  sling(g,w+3,-9,s.front-30,1,6.93);
}

export function serviceRifle(id,parts,s,h,m){
  if(id===43)carbine(parts,s,h,m);
  else if([45,53,54].includes(id))stamped(parts,id,s,h,m);
  else if([47,49,56].includes(id))rearFeed(parts,id,s,h,m);
  else serviceKit(parts,id,s,h,m);
}
