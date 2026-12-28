import {HALF,PI,TAU,trim,surface,iron,tone} from './op-geometry.js';
import {M,face,sides,top,stud,backStud,rail,flute,front,suppressor,lightUnit,sideLabel,scuff,sight} from './op-sidearms-kit.js';
import {p,shell,sling,charging,port,controls,idPlate,rear,frontPost,brake,ported} from './op-longarms-parts.js';

// PD-57: under-barrel spiral carrier. The feed collar, helices and end-cap all
// move with the left hand on reload. A narrow witness strip breaks up the drum.
function spiral({body:g,mag,bolt},s,h,m){
  g.plate([[-126,9],[-115,22],[48,22],[75,9],[74,-16],[48,-42],[15,-48],[-80,-49],[-125,-25]],42,m,3.23);
  g.box(0,18,-16,38,14,165,p.blued,3.34);
  rail(g,-111,61,s.railY,23,M.blackened);
  for(const side of sides){
    g.box(side*21,-15,-19,2.38,5.57,157,p.carbon,.97);
    g.box(side*20.23,13,-12,3.16,3.3,143,p.machined,.74);
    stud(g,side,22,-13,-84,3.72);
    stud(g,side,22,-13,38,3.51);
    g.box(side*20,-33,-71,5.56,18,33,p.carbon,2);
    sideLabel(g,side,22.94,-32,-71,23,5.6,7,p.ink);
  }
  controls(g,21,-29,6,m,h);
  charging(g,bolt,23,6,-10,70,1,false);
  idPlate(g,s,33,21,0,-37,h,82);
  rear(g,39,18.6,89,33,h,M.iron);
  const length=s.front-s.end;
  g.cyl('z',0,0,(s.end+s.front)*.5,14,length+8,p.blued,15);
  for(const side of sides){
    const cuts=Array.from({length:5},(_,i)=>[-292+i*34,2,24,10]);
    ported(g,side,18.44,-313,-119,1,27,cuts,m,3.3);
    g.box(side*16.52,15,-215,6.21,8,191,M.blackened,1.69,[0,0,side*.535]);
  }
  g.box(0,18,-215,30,7,198,p.blued,2);
  g.box(0,-11,-219,36,9,196,p.carbon,2.31);
  g.box(0,1,-314,43,41,18,M.iron,3.72);
  g.cyl('z',0,0,s.muzzle+26,15.8,55,p.blued,14);
  for(let i=0;i<6;i++)g.cyl('z',0,0,s.muzzle+10+6*i,17.28,3.21,i%2?p.carbon:p.gray,14);
  front(g,s.muzzle,0,16.91,7.7);
  frontPost(g,-308,15,false);
  g.box(0,-17,-106,47,25,29,M.iron,3.44);
  g.cyl('x',0,-27,-110,6.36,56,M.blackened,13);
  g.plate([[-324,-5],[-312,-5],[-312,-31],[-319,-54],[-327,-46]],37,M.iron,3.17);
  g.cyl('x',0,-36,-317,7.72,39,M.trim,12);
  const center=-218,y=s.magY,mat=trim(0x495545);
  mag.cyl('z',0,y,center,23.4,191,mat,24);
  mag.cyl('z',0,y,-120,25.1,29,p.carbon,19);
  mag.cyl('z',0,y,-110,25.8,9,p.machined,17);
  mag.cyl('z',0,y,-300,26.1,23,p.carbon,20);
  mag.cyl('z',0,y,-316,18.67,9,M.hard,16);
  mag.cyl('z',0,y,-321,13.64,3,M.blackened,15);
  for(const z of [-286,-257,-172,-140]){
    mag.cyl('z',0,y,z,25.32,5.74,p.edge,19);
    if(mag.tier)mag.ring(0,y,z+1.4,25.55,.64,p.machined,21,5);
  }
  const turns=5,n=[68,107,147][mag.tier];
  const helix=[];
  for(let i=0;i<=n;i++){
    const a=TAU*turns*i/n;
    helix.push([23.27*Math.cos(a),y+23.27*Math.sin(a),-292+i*157/n]);
  }
  mag.hose(helix,1.56,p.carbon,5);
  mag.box(-24.54,y+2,center,4.76,12.82,123,M.iron,1.77);
  mag.box(-27,y+2,center,1.47,7.33,115,M.void,.61);
  for(let i=0;i<11;i++)mag.box(-27.86,y+2,center-51+i*10,1.05,5,7.4,i<8?M.burnt:M.oxide,.37,[-.37,0,0]);
  mag.box(23.44,y+2,center,4.91,14,96,M.blackened,2.1);
  sideLabel(mag,1,26.1,y+2,center,62,9,h.label(33),M.etch);
  // Folding wire butt with a wrap-around pad and two offset pivot plates.
  g.cyl('y',0,-5,76,16.22,57,M.iron,14);
  if(g.tier){
    g.cyl('y',0,24.28,76,13.47,2.15,M.carbon,14);
    g.cyl('y',0,25.11,76,6.51,3.57,M.hard,10);
    g.cyl('y',0,27,76,3.55,1.17,M.void,6);
    g.box(0,27.44,76,6.29,.61,.84,M.honed,0,[0,-.4,0]);
  }
  for(const side of sides){
    g.tube([side*11,-1,77],[side*15,5,233],5.77,p.machined,10);
    g.tube([side*11,-24,77],[side*15,-78,233],5.77,p.blued,10);
    g.plate([[196,5],[220,6],[237,-6],[238,-88],[221,-80],[207,-47]],6,m,1.61,15*side);
    stud(g,side,18,-34,221,4);
    g.box(side*14,-15,89,9,44,24,p.carbon,1.43);
    stud(g,side,20,-18,87,4.3);
  }
  g.box(0,7,181,39,18,92,M.pad,5.16,[-.032,0,0]);
  g.box(0,-39,241,42,111,15,p.rubber,4.37);
  for(let i=0;i<12;i++)g.box(0,-85+i*8.54,249,37,2.88,2.48,M.knurl);
  sling(g,20,-62,229,-1,6.87);
}

function folding({body:g,mag,bolt},s,h,m){
  // KX-9: telescoping stock, under-folding foregrip, feed through the grip.
  const graphite=trim(0x484b49);
  shell(g,[[-219,-3,19,19,.65],[-202,-4,22,23],[-140,-2,22,25],
    [-114,0,23,28],[-83,1,23,27],[46,1,23,27],[71,-2,19,23,.69]],m,.45);
  g.plate([[-125,1],[68,1],[75,-23],[48,-42],[30,-47],[-58,-48],[-107,-38]],42,graphite,2.73);
  g.box(0,23,-63,36,11,242,p.carbon,3.35);
  rail(g,-195,60,s.railY,21,M.hard);
  g.box(0,-25,-167,41,18,92,p.carbon,3);
  g.cyl('x',0,-35,-186,8.4,48,p.machined,11);
  if(!s.skipGrip){
    g.plate([[-199,-35],[-181,-32],[-148,-86],[-156,-97],[-165,-94],[-197,-53]],31,p.rubber,3.52);
    for(let i=0;i<5;i++)g.box(0,-47-i*8,-191+i*4,33,3.24,21,p.rib,.98,[-.35,0,0]);
  }
  for(const side of sides){
    for(let i=0;i<4;i++)g.box(side*21.76,1,-194+18*i,2.38,18,7.87,p.slot,1.02,[.32,0,0]);
    g.box(side*22,-15,-45,3,3.42,144,M.hard,.71);
    g.box(side*22,-23,-42,3,5,111,M.iron,.84);
    sideLabel(g,side,23.61,-23,-56,49,4.6,12,p.ink);
    stud(g,side,22.54,-24,22,3);
    stud(g,side,22.74,7,47,3.82);
    g.cyl('z',side*24,-15,117,5.01,234,M.hard,10);
    for(const at of [7,51])g.box(side*24,-14,at,12,19,14,p.carbon,2.35);
    g.cyl('z',side*24,-16,205,6.11,46,p.blued,10);
    g.plate([[182,-7],[229,-6],[239,-74],[219,-71],[193,-26]],8,m,2.29,side*19);
    stud(g,side,23,-19,213,3.48);
  }
  g.box(0,-36,238,49,94,15,p.rubber,4.26,[.071,0,0]);
  g.box(0,-22,81,44,34,33,p.carbon,3.23);
  g.box(0,-1,165,52,23,91,p.rubber,5.51);
  g.box(0,-11,86,32,12,24,p.blued,2);
  g.cyl('z',0,0,-246,15.7,59,p.carbon,17);
  flute(g,0,0,-253,15.72,34,14,M.hard);
  front(g,s.muzzle,0,16.08,6.3);
  g.cyl('z',0,0,-278,16.75,11,p.blued,16);
  idPlate(g,s,34,23,3,-83,h,55);
  charging(g,bolt,19,3,-3,59,-1,false);
  port(g,bolt,23,5,-55,69);
  controls(g,22,-32,3,m,h);rear(g,37,14,69,34,h,m);
  mag.plate([[7,-38],[35,-38],[90,-219],[55,-223]],28,p.blued,2.03);
  mag.box(0,-224,73,33,13,42,p.rubber,2.52,[.132,0,0]);
  for(const side of sides){
    mag.box(14*side,-188,62,2.61,53,25,p.edge,.72,[-.271,0,0]);
    for(let i=0;i<5;i++){
      mag.cyl('x',side*15.53,-170-i*8.79,56+i*2.82,2.11,1.14,M.brass,7);
    }
  }
  g.box(0,-154,44,41,13,57,m,3.42);
}

function handgun(id,{body:g,mag,bolt:b},s,h,m){
  const burst=id===41,w=burst?18.63:17.32,toe=burst?-183:-157;
  const frame=burst?trim(0x383b40):trim(0x324342);
  // A different backstrap and undercut from the older duty pistols.
  g.loft([[-154,0,43,18,24,.74],[-146,0,41,19.83,26],[-116,0,37,18,24.32],
    [-94,0,27,18.53,23],[-73,0,22,17.21,22],[-57,0,22,16.05,23],
    [-43,0,23,18.5,29,.79],[-29,0,17,17.04,28,.58]],frame,16,.52);
  const z0=s.front;
  g.plate([[z0,-10],[53,-8],[62,-17],[61,-33],[33,-43],[12,-52],
    [-26,-46],[-50,-42],[z0+8,-34]],w*2-1.9,frame,2.86);
  g.plate([[-52,-38],[-58,-46],[-57,-69],[-47,-82],[-5,-82],[8,-71],[-42,-75],[-49,-69],[-47,-44]],16,p.carbon,1.96);
  g.hose([[0,-42,-17],[0,-50,-13],[0,-59,-14],[0,-68,-23]],3.82,M.hard,8);
  g.box(0,-38,z0+34,31,9,51,p.carbon,1.88);
  for(let i=0;i<5;i++)g.box(0,-42,z0+13+i*10,28,4.6,6,p.machined,.8);
  for(const side of sides){
    g.plate([[9,-71],[32,-72],[56,-130],[53,-143],[27,-145],[19,-124]],4.23,p.rubber,1.3,side*18.13);
    for(let j=0;j<11;j++)g.box(20.43*side,-81-j*4.92,24+j*1.71,1.23,1.64,22,p.rib,.56,[-.31,0,0]);
    if(g.tier){
      for(let j=0;j<7;j++)g.box(21.08*side,-107,21+j*3.83,.97,51,1.36,M.pad,.34,[-.331,0,0]);
    }
    g.box(21*side,-103,33,1.37,19,23,frame,.64,[-.334,0,0]);
    sideLabel(g,side,21.94,-103,33,17,10,62,burst?M.gold:M.chalk);
    stud(g,side,20.43,-136,46,2.72);
    stud(g,side,19,-76,18,2.41);
    stud(g,side,w,-30,-33,2.61);
    g.box(side*(w+1),-20,-5,3.63,7,25,M.iron,1.16);
    g.box(side*(w+2.82),-22,-13,3.33,6.72,15.35,M.hard,1.21);
    g.cyl('x',side*w,-29,17,5.32,5.16,M.blackened,10);
    sideLabel(g,side,w-.34,-28,-76,48,5.56,12,M.etch);
  }
  // The barrel and forward module stay fixed when the slide reciprocates.
  g.cyl('z',0,2,z0*.5,9.71,-z0+16,burst?M.gold:M.hard,17);
  if(burst){
    g.box(0,1,-183,37,32,45,M.iron,5.6);
    for(const side of sides)for(let j=0;j<3;j++){
      g.box(18.38*side,2,-196+j*11.6,1.71,15.4,6.11,M.void,.67,[.284,0,0]);
      g.box(8*side,16.8,-196+j*11.6,7.33,1.02,6.21,M.void,.36);
    }
    front(g,s.muzzle,2,14.57,6.29,M.honed);
    g.box(0,-157,43,44,11.91,56.08,M.iron,2.91);
    g.box(0,-166,44,43,7.44,55,m,2.2);
  }else{
    suppressor(g,z0-7,s.muzzle,2,16.4,iron(0x3f494b),false);
    lightUnit(g,-97,-52,.82,false);
  }
  b.plate([[z0,-12],[z0,10],[z0+11,18],[42,19],[59,12],[61,-8],[54,-15],[z0+12,-14]],w*2,m,2.28);
  b.box(0,16,(z0+53)/2,w*1.64,8.1,53-z0,M.iron,1.74);
  b.box(0,20.1,-42,26,3.01,52,M.blackened,1.24);
  b.box(2,21.63,-39,18,1.32,43,burst?M.gold:M.hard,.64);
  b.label(2,22.41,-39,26,6.44,burst?54:7,M.blackened,top);
  for(const side of sides){
    const x=w*side;
    const groups=burst?[[-139,6,5.7],[11,7,5.1]]:[[-113,4,4.3],[12,8,4.83]];
    for(const [start,n,step] of groups)for(let j=0;j<n;j++){
      b.box(x,1.21,start+j*step,1.86,21.69,2.64,M.blackened,.59,[burst?-.315:.302,0,0]);
      if(b.tier)b.box(x+side*.9,2,start+j*step+.83,.34,19,.63,M.hard,0,[burst?-.315:.302,0,0]);
    }
    b.box(x,3,-54,2.4,17.1,67,M.iron,1.03);
    sideLabel(b,side,w+1.35,4,-61,39,8.41,h.label(id),M.chalk);
    sideLabel(b,side,w+1.35,-2,-62,36,4.29,14,M.etch);
    if(burst){
      for(let i=0;i<3;i++)b.box(side*8,20.2,-123+i*14,9,1.13,8.41,M.gold,.41);
      for(let i=0;i<3;i++)b.box(side*(w+1.6),5,-33+i*4,1.23,6.3,2.76,M.stop,.39);
    }
    scuff(b,x+side*.74,-9,-54,138);
  }
  b.box(0,1,61,24,21,4.8,p.carbon,1.64);
  b.cyl('z',0,2,64,5.64,3.71,M.hard,12);
  b.cyl('z',0,2,66,3.4,1.16,M.blackened,10);
  b.cyl('z',0,2,66.83,1.42,.93,M.ruby,9);
  b.label(0,-7.63,63.64,17,4,h.label(id),M.chalk);
  for(const side of sides){
    backStud(b,side*11,8.36,60.83,1.6);
    if(b.tier){
      for(let j=0;j<3;j++)b.box(side*9.91,-4.81+j*2.34,63.59,3.44,1.21,1.61,M.hard,.5);
      b.box(side*11.52,16.1,53.61,6.89,7.68,7.7,M.blackened,.92);
      b.cyl('z',side*11.51,17.24,57.8,1.49,1.34,burst?M.warning:M.lime,8);
    }
  }
  b.box(0,23,z0+14,5.11,8.24,14,M.carbon,1.05);
  b.cyl('z',0,26,z0+21,1.64,2.46,M.lime,9);
  b.box(0,s.railY-1,19,31,6.52,52,p.carbon,1.4);
  sight(b,id,s,m);
  mag.plate([[6,-41],[33,-38],[burst?72:63,toe],[burst?36:23,toe]],28.51,M.iron,1.6);
  mag.box(0,toe-2,burst?53:43,39,13,49,M.blackened,2.81);
  mag.box(0,toe-8,burst?53:43,38,6,51,M.pad,1.93);
  for(let i=0;i<(burst?5:3);i++)mag.cyl('x',-14.3,-98-i*13,36+i*3,2.1,1.04,M.gold,8);
}
export function makeCompact(id,parts,s,h,m){
  if(id===33)spiral(parts,s,h,m);
  else if(id===34)folding(parts,s,h,m);
  else handgun(id,parts,s,h,m);
}
