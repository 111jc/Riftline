import {HALF,TAU,trim,cloth,iron} from './op-geometry.js';
import {p,sides,face,top,shell,ported,seal,sling,charging,port,controls,idPlate,rear,frontPost,mouth,bipod} from './op-longarms-parts.js';
import {feedBox} from './op-longarms-vanguard.js';
import {stud,flute,front,lightUnit} from './op-sidearms-kit.js';

function hive({body:g,mag,bolt},s,h,m){
  const {front:a,end,muzzle:z}=s;
  const shield=trim(0x3f4945);
  g.plate([[a,13],[a+26,28],[71,28],[94,13],[94,-26],[46,-48],[-45,-49],
    [-74,-69],[-152,-62],[a,-28]],52,m,3.73);
  g.box(0,24,-36,43,14,242,p.blued,3.19);
  g.plate([[-174,-24],[-49,-25],[-50,-81],[-155,-80]],58,shield,3.27);
  g.box(0,-76,-108,60,14,111,p.carbon,3.84);
  g.box(0,-18,-41,54,5,246,p.blued,1.66);
  h.upperRail(g,a+18,71,s.railY,22);
  rear(g,45,20,85,37,h,m);
  idPlate(g,s,37,26,2,-110,h,81);controls(g,26,-34,6,m,h);
  port(g,bolt,26,3,-103,99);charging(g,bolt,26,8,-4,86,-1,false);
  for(const t of sides){
    g.box(28*t,14,-121,2.34,4.61,76,p.gray,.71);
    g.box(t*30,-47,-102,4,22,92,p.carbon,1.6);
    g.label(t*32.19,-43,-104,43,9,9,p.ink,face(t));
    g.label(t*32.19,-52,-104,51,5.42,63,p.ink,face(t));
    g.box(t*30,-67,-92,2.72,5.7,66,p.gray,.93);
    stud(g,t,27,12,-159,3.51);
    stud(g,t,27,-17,67,4.77);
    stud(g,t,27,-13,-39,4.61);
  }
  // Single-stack shell carrier with red witness bands and coarse pull tabs.
  feedBox(mag,s.mag,88,203,40,-19,shield,false);
  for(const k of sides){
    mag.box(k*21.2,-141,-121,3.4,92,17,p.carbon,.87,[.16,0,0]);
    for(let j=0;j<4;j++){
      const y=-107-j*21.1,at=-115-j*3.61;
      mag.box(k*23.19,y,at,1.25,14,9,p.oxide,.44,[.16,0,0]);
      mag.box(k*23.74,y,at+3.12,1.14,13.91,4,p.gold,.45,[.16,0,0]);
    }
    for(const u of [-1,1])mag.box(k*21.33,-138,-121+u*31,4,95,6.41,p.rubber,1.16,[.16,0,0]);
  }
  g.cyl('z',0,-8,138,20,105,p.carbon,17);
  g.cyl('z',0,-8,113,25,25,shield,15);
  for(let j=0;j<5;j++)g.cyl('z',0,-8,122+j*5.3,21.37,3.12,p.machined,13);
  g.plate([[146,-19],[154,8],[224,15],[264,9],[288,-17],[291,-106],
    [242,-102],[170,-49]],46,m,4.33);
  g.box(0,13,214,51,13,125,p.rubber,4.7);
  for(const k of sides){
    g.plate([[183,-11],[247,-10],[266,-29],[264,-84],[226,-58],[188,-37]],4.26,p.carbon,1.12,k*23);
    g.plate([[206,-27],[242,-23],[250,-60],[221,-47]],2.86,p.gray,.94,k*25);
    stud(g,k,26,-31,201,3.51);
  }
  seal(g,295,-53,49,131,-.123);sling(g,26,-61,253,-1,8.11);
  // A raised full-length rib bridges a scalloped steel heat shield.
  const mid=(a+end)*.5;
  g.cyl('z',0,0,(z+a)*.5,15,a-z,p.blued,18);
  g.box(0,26,mid,27,13,a-end,shield,2.67);
  h.upperRail(g,end+8,a-4,s.railY,21);
  shell(g,[[end,-21,19,17,.61],[end+12,-16,26,22],[-328,-13,28,23],[-257,-14,28,23],
    [a-21,-11,24,21],[a,-10,23,18,.71]],shield,.53);
  for(const k of sides){
    const slots=Array.from({length:5},(_,j)=>[end+30+j*42,11,29,12]);
    ported(g,k,21.11,end+5,a-12,10,24,slots,m,3.1);
    g.box(24*k,-13,-295,8.19,21,139,p.rubber,2.45);
    for(let j=0;j<11;j++)g.box(k*28,-17,-357+j*12.1,4.27,31,5.4,p.rib,1.38,[-.21,0,0]);
    stud(g,k,27,-13,-381,3.64);
  }
  g.box(0,-6,end,49,48,19,p.carbon,5.62);
  g.cyl('z',0,0,z+57,20.4,109,p.carbon,21);
  g.cyl('z',0,0,z+94,22.6,17,p.blued,21);
  flute(g,0,0,z+61,20.33,48,14,p.machined);
  for(let j=0;j<8;j++){
    const a=TAU*j/8;
    g.box(Math.cos(a)*20,Math.sin(a)*20,z+17,2.91,7.62,24,p.slot,0,[0,0,a]);
  }
  mouth(g,z,20.93,10.94);
  frontPost(g,end+27,25,false);
  g.box(0,-26,-404,29,25,31,p.carbon,3.1);
  lightUnit(g,-402,-42,.82,true);
}

function hammer({body:g,mag,bolt,pump},s,h,m){
  const {front:a,end,muzzle:z}=s;
  const steel=iron(0x5b5b52),blue=trim(0x373d41);
  g.plate([[a,14],[-139,23],[32,23],[76,9],[90,-15],[65,-41],
    [-40,-52],[-126,-49],[a,-34]],48,m,4);
  g.box(0,21,-53,42,9,189,p.blued,2.76);
  g.box(0,-43,-91,39,15,101,p.gray,3.19);
  g.box(0,-50,-95,26,5,77,p.slot,2);
  g.box(0,-53,-95,20,3,72,p.machined,.92);
  h.upperRail(g,-118,49,s.railY,21);
  rear(g,37,19.25,67,38,h,p.blued);
  idPlate(g,s,38,24,3,26,h,48);
  port(g,bolt,24,1,-87,92);
  controls(g,24,-31,3,m,h);
  bolt.box(0,-42,-89,25,9,61,p.machined,3);
  for(const side of sides)bolt.box(19.3*side,-31,-147,5,6,132,steel,1.33);
  // Oil-finished shoulder stock with a recessed checkered grip and sling.
  shell(g,[[69,-13,19,19,.71],[117,-12,19,19],[162,-16,17,21],[206,-24,20,33],
    [258,-36,22,51],[295,-52,23,62],[313,-55,24,64,.66]],p.lacquer,.57,true);
  g.box(0,-11,83,44,52,24,p.blued,5.38);
  g.plate([[169,-1],[211,17],[274,17],[288,-8],[226,-17],[172,-11]],46,p.wrap,3.13);
  for(const side of sides){
    g.box(side*24.6,1,229,4,21,86,blue,1.8);
    g.label(side*26.72,1,229,56,7,12,p.ink,face(side));
    for(const at of [191,267])stud(g,side,26,3,at,3);
  }
  seal(g,320,-54,49,134,.045);sling(g,20,-66,269,-1,7.11);
  // Two separate parallel cylinders remain visible on either side of the
  // moving forearm. Both cylinder caps and the raised sight stay stationary.
  g.cyl('z',0,5,(a+z)*.5,14.92,a-z,p.blued,19);
  g.cyl('z',0,5,z+31,16.27,58,steel,18);
  front(g,z,5,16.67,11.16,p.carbon);
  g.box(0,23,-390,8.34,5.42,463,p.machined,1.22);
  for(let j=0;j<15;j++)g.box(0,20,-166-j*31,8.41,5.1,9,p.carbon,.73);
  for(const side of sides){
    g.cyl('z',14.34*side,-23,-390,13.48,481,p.carbon,15);
    g.cyl('z',14.34*side,-23,-603,14.24,58,blue,15);
    g.cyl('z',14.34*side,-23,-632,15.07,16,p.bolt,15);
    g.cyl('z',14.34*side,-23,-643,12.32,9,p.carbon,14);
    g.cyl('z',14.34*side,-23,-648,6.2,1.4,p.slot,8);
    g.box(side*24,-14,-163,5.91,31,26,blue,2.4);
    stud(g,side,27,-13,-163,3.56);
  }
  for(const at of [-559,-189])g.box(0,-9,at,55,58,18,p.blued,8.47);
  g.box(0,26,-604,9.11,16.22,22,p.carbon,2.78);
  g.cyl('z',0,30,-594,2.46,9,p.led,8);
  // Pump grafted to a narrow guide saddle, relieved for the parallel magazines.
  shell(pump,[[end+26,-17,27,22,.69],[end+44,-17,32,26],[-361,-17,32,26],
    [-290,-17,32,26],[-269,-15,31,24],[-259,-14,28,21,.71]],m,.5);
  pump.box(0,-18,-413,69,57,17,p.rubber,5.64);
  pump.box(0,-18,-270,68,58,14,p.blued,4.76);
  for(let i=0;i<11;i++)pump.box(0,-20,-399+i*11.54,67,50,5.9,p.rib,2.91);
  for(const side of sides){
    pump.box(34*side,-13,-340,3.19,8.51,115,blue,1);
    for(const at of [-401,-286])stud(pump,side,35,-13,at,2.87);
  }
  // A small rubber slip-on carrier with individually crimped reserve shells.
  g.box(-27,-2,-90,11,44,106,p.carbon,3.64);
  for(let j=0;j<4;j++){
    const at=-127+j*24.5;
    g.cyl('y',-38,-6,at,10.12,53,j%2?p.oxide:p.olive,12);
    g.cyl('y',-38,20,at,10.48,12,p.gold,12);
    g.cyl('y',-38,27,at,11.63,2,p.bolt,12);
    g.cyl('y',-38,-6,at,11.29,21,p.rubber,12);
    g.box(-50,-6,at,3,13,7,p.gray,.95);
  }
  mag.cyl('z',0,s.magY,s.mag,10.44,61,p.oxide,14);
  mag.cyl('z',0,s.magY,s.mag+23,10.84,15,p.gold,14);
  mag.cyl('z',0,s.magY,s.mag+31,11.77,3,p.bolt,13);
}

function carrier(mag,g,s,h,m){
  const cx=-57,cy=-109,cz=s.mag,out=cloth(0x515544),edge=cloth(0x363c34);
  g.box(-16,-36,cz,83,19,82,p.blued,3.5);
  g.box(-31,-47,cz,112,13,83,p.carbon,2.97);
  mag.box(cx,-54,cz,88,33,93,p.gray,5.4);
  mag.cyl('x',cx,cy,cz,68,88,out,24);
  mag.cyl('x',cx-44,cy,cz,67,8,edge,24);
  mag.cyl('x',cx-48,cy,cz,58,5,out,24);
  mag.cyl('x',cx+44,cy,cz,65,8,edge,24);
  mag.cyl('x',cx+48,cy,cz,59,4,m,24);
  for(const k of sides){
    mag.ring(cx+49*k,cy,cz,57.6,2.4,p.rubber,27,6,[0,HALF,0]);
    mag.cyl('x',cx+24*k,cy,cz,69.5,14,edge,24);
    mag.box(cx+24*k,cy+3,cz+68,18,23,8,p.blued,1.66);
    mag.box(cx+24*k,cy+3,cz+73,13,13,3,p.machined,.73);
  }
  mag.box(cx-51,cy,cz,5,62,82,edge,2.02);
  mag.label(cx-53.71,cy+11,cz,64,13,8,p.bone,face(-1));
  mag.label(cx-53.72,cy-13,cz,64,15,63,p.ink,face(-1));
  mag.label(cx+51,cy,cz,56,13,14,p.ink,face(1));
  if(mag.tier){
    for(const side of sides)mag.seam([[cx-54,cy+25*side,cz-39],[cx-54,cy+25*side,cz+38]],p.ink,.63,4.81);
  }
  for(let j=0;j<9;j++){
    const a=j*.216,x=-24-73*Math.sin(a),y=18-73*(1-Math.cos(a));
    mag.cyl('z',x,y,cz+3.35,6.51,45,p.gold,10);
    mag.cyl('z',x,y,cz-22,4.18,10,p.gold,9,6.42);
    mag.cyl('z',x,y,cz-35,1.5,19,p.copper,10,4.1);
    mag.cyl('z',x,y,cz+27,6.75,3,p.gold,10);
    mag.cyl('z',x,y,cz+29,2.29,.73,p.bolt,9);
    mag.cyl('z',x,y,cz+6,7.62,7,p.carbon,10);
    mag.box(x,y,cz+6,20,4.17,7,p.blued,0,[0,0,a]);
    if(mag.tier)mag.cyl('z',x,y,cz-12,7.34,4,p.blued,9);
  }
}

function beacon({body:g,mag,bolt,pump},s,h,m){
  const {front:a,end,muzzle:z}=s,len=a-end,mid=(end+a)*.5,green=trim(0x454e3a);
  g.plate([[a,18],[-57,18],[-33,32],[90,31],[112,9],[105,-29],[47,-49],[-39,-49],
    [-61,-37],[a,-28]],59,m,3.56);
  g.box(0,-16,-52,62,18,289,green,2.81);
  for(const k of sides){
    g.box(k*30,-9,-43,4,8,288,p.carbon,1.47);
    for(let j=0;j<5;j++)g.box(k*32,-10,-181+j*21,1.5,7,13,p.machined,.57);
    for(const at of [-184,-70,61,91])h.screw(g,k,31,-21,at,3.81);
    g.box(k*29,29,22,6,19,111,p.blued,2);
    g.box(k*30.4,18,15,3.2,6.4,124,green,1.02);
  }
  g.box(0,39,17,59,12,125,green,3.83);
  h.upperRail(g,-57,72,s.railY,24);
  rear(g,51,38.3,88,39,h,green);
  controls(g,29,-33,6,m,h);
  idPlate(g,s,39,30,4,18,h,81);
  charging(g,bolt,32,7,15,95,1,false);
  g.cyl('x',0,s.hingeY,s.hingeZ,8,72,p.blued,13);
  g.cyl('x',0,s.hingeY,s.hingeZ,5,77,p.bolt,12);
  g.box(-33,12,-108,45,15,87,p.carbon,2.57);
  pump.plate([[-192,24],[-178,35],[-156,44],[-87,44],[-61,32],[-59,19],[-185,17]],63,green,3.4);
  pump.box(0,43,-121,56,8,77,m,2.73);
  pump.box(0,48,-120,43,3,46,p.blued,1.14);
  pump.label(0,49.73,-119,30,12,20,p.amber,top);
  for(let i=0;i<6;i++)pump.box(0,27,-175+i*19,67,11,6.31,p.carbon,2.21);
  pump.box(0,19,-119,31,9,77,p.machined,2.6);
  pump.cyl('x',0,12,-93,5.84,34,p.carbon,12);
  carrier(mag,g,s,h,m);
  // Folding shoulder skeleton and leather cheek pad.
  g.box(0,-9,117,59,57,28,p.carbon,5.21);
  g.cyl('z',0,-4,168,17.54,99,p.blued,14);
  g.plate([[137,8],[241,12],[282,24],[304,2],[304,-109],[258,-111],[245,-47],[141,-33]],49,green,4.37);
  g.tube([0,-28,118],[0,-97,275],10,p.blued,11);
  g.box(0,15,224,57,18,149,p.rubber,5.4);
  g.box(0,24,223,59,13,125,p.walnut,5.12);
  for(const k of sides){
    g.box(29*k,16,222,5,23,98,p.wrap,1.34);
    for(const at of [183,260])stud(g,k,30.34,16,at,3.7);
    g.box(k*24,-55,271,6,61,22,p.blued,2.33);
    h.screw(g,k,27,-54,271,5.76);
  }
  seal(g,316,-48,54,144,-.037);sling(g,26,-87,278,-1,7.84);
  // Exposed barrel underneath paired elongated apertures and heat-dissipation fins.
  g.cyl('z',0,0,(a+z)*.5,16,a-z,p.machined,17);
  g.box(0,25,mid,43,13,len,p.carbon,3.7);
  g.box(0,-22,mid,49,13,len,m,3.92);
  for(const k of sides){
    const rows=[];
    for(let j=0;j<7;j++){
      const at=end+28+j*42;
      rows.push([at,10,29,9],[at,-6,20,8]);
      g.box(23*k,23,at,8,8,19,p.gray,1.33,[0,0,k*.411]);
    }
    ported(g,k,25.2,end+3,a-4,1,39,rows,green,4.14);
    g.box(k*22,-23,-339,14,29,173,p.rubber,3.21);
    for(let j=0;j<12;j++)g.box(k*29.21,-21,-418+j*14,4.17,24,6,p.rib,1.32);
  }
  g.box(0,0,end+6,56,52,21,green,5.42);
  g.box(0,0,a-11,57,58,28,p.blued,4.41);
  h.upperRail(g,end+9,a-26,35,24);
  g.cyl('x',36,14,-232,11,24,castMetal,12);
  g.tube([43,12,-231],[47,61,-259],6,p.carbon,11);
  g.tube([47,61,-259],[47,61,-353],10.6,p.rubber,12);
  g.tube([47,61,-353],[47,49,-369],7.52,p.blued,8);
  for(let j=0;j<9;j++)g.cyl('z',47,61,-267-j*9,11.41,4.1,p.rib,11);
  frontPost(g,end-17,14,true);
  bipod(g,end+13,-36,173,true);
  for(let j=0;j<7;j++)g.cyl('z',0,0,end-41-j*7,19.47,3.31,p.blued,14);
  g.cyl('z',0,0,z+37,19.73,68,p.carbon,18);
  g.cyl('z',0,0,z+71,21.44,12,castMetal,16);
  flute(g,0,0,z+38,19.74,43,10,p.machined);
  mouth(g,z,20,8.5);
}
const castMetal=iron(0x696761);
export function makeSupport(id,parts,s,h,m){
  if(id===37)hive(parts,s,h,m);
  if(id===38)hammer(parts,s,h,m);
  if(id===39)beacon(parts,s,h,m);
}
