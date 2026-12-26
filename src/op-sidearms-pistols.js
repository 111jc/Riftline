import {HALF,TAU,rad,paint,trim,surface,tone,iron,rubber,lit} from './op-geometry.js';
import {M,sides,sideLabel,face,top,barrelLoft,stud,backStud,rail,front,flute,suppressor,lightUnit,scuff,sight} from './op-sidearms-kit.js';

function lower(g,mag,id,spec,m){
  const revolver=id===7,compact=id===6,auto=id===9,heavy=id===10;
  const w=heavy?20.3:revolver?18.8:compact?16.6:18;
  const heel=compact?-140:heavy?-159:revolver?-150:-156;
  const swivel=auto?13:heavy?2:revolver?7:0;
  const palm=revolver?M.walnut:id===8?M.pad:compact?M.trim:M.carbon;
  const panels=revolver?M.wood:compact?M.polymer:heavy?M.knurl:rubber(0x2d3132);
  // Molded backstrap with palm swells. The heel and trigger web keep the
  // same reference points as the glove rig across the five short arms.
  g.loft([
    [heel,0,41+swivel,w-1,23,.62],[heel+3,0,42+swivel,w+1.63,25],
    [heel+12,0,40+swivel,w+.5,24],[heel+31,0,35+swivel*.65,w+.6,24.4],
    [-99,0,31+swivel*.47,w+.83,revolver?25.7:23.4],[-82,0,24,w-.4,22.6],
    [-71,0,21,w-.64,22],[-61,0,21,w-1.7,22],[-50,0,21,w-1.4,25],
    [-41,0,25,w,31,.91],[-31,0,28,w-1.7,30,.64]
  ],palm,16,revolver?.72:.49);
  g.plate([[0,-40],[25,-34],[63,-21],[63,-31],[53,-35],[42,-43],[37,-58],[33,-68],[4,-68]],2*w-4.2,revolver?m:M.polymer,1.87);
  for(const s of sides){
    const x=s*(w-.06);
    g.plate([[4,-73],[11,-65],[32,-65],[42,-80],[61+swivel,heel+17],[58+swivel,heel+7],
      [25+swivel,heel+7],[18+swivel,heel+18]],4.06,panels,1.31,x);
    if(revolver){
      // Walnut scales, through-screw rosette and a broken double border.
      g.plate([[9,-78],[17,-70],[29,-72],[38,-86],[61,heel+18],[59,heel+13],[35,heel+12],[28,heel+18]],1.49,M.walnut,.52,x+s*1.82);
      for(let j=0;j<9;j++){
        const u=j/8;
        g.hose([[x+s*2.43,-80-u*2,14+u*18],[x+s*2.67,-98,20+u*20],[x+s*2.73,-120,35+u*18],[x+s*2.68,-135,38+u*18]],.43,j%3?M.wood:M.burnt,4);
      }
      g.cyl('x',s*(w+2.9),-94,28,7.81,1.16,M.gold,20);
      g.cyl('x',s*(w+3.5),-94,28,6.31,.65,M.walnut,18);
      sideLabel(g,s,w+3.93,-94,28,10.11,7.31,62,M.gold);
      stud(g,s,w+2.22,-124,44,3.37,M.honed);
    }else{
      // Grip chequering follows the rake, including on the extended heel.
      const count=compact?9:13;
      const dy=(Math.abs(heel)-91)/count;
      for(let row=0;row<count;row++){
        const z=21.8+(row/count)*(20.7+swivel);
        const y=-76.4-row*dy;
        const len=(row===0||row===count-1)?17:26;
        if(row===3||row===4)continue;
        g.box(x+s*2.28,y,z,1.47,1.36,len,M.pad,0,[auto?.16:-.16,0,0]);
        if(g.tier===2)for(let n=0;n<5;n++)g.box(x+s*3,y+.23,z+4.4*(n-2),.52,2.7,1.79,M.carbon,0,[.6,0,0]);
      }
      sideLabel(g,s,w+2.42,-76.5-3.48*dy,28.5,22.1,7.8,62,heavy?M.gold:M.etch);
      stud(g,s,w+1.97,heel+14,42+swivel,2.51);
      stud(g,s,w-1.1,-48,12,3.47);
    }
  }
  if(!revolver){
    const h=auto?heel-67:heel-5,z=43+swivel+(auto?12:0);
    const depth=heavy?48:compact?38:41;
    // Separate releaseable bodies, mouth, shoulders and thick rubber shoe.
    mag.plate([[7,-36],[34,-36],[z+depth*.5-3,h],[z-depth*.5,h]],w*1.47,M.blackened,1.61);
    mag.box(0,h-3,z,w*2+3.72,11.2,depth+8,heavy?M.iron:M.carbon,2.47);
    mag.box(0,h-8.6,z,w*2+2.47,3.36,depth+6,M.knurl,1.02);
    mag.box(0,h+1,z,w*2+.7,3.01,depth+7,compact?M.hard:M.trim,.56);
    if(auto){
      mag.plate([[24,-153],[72,-153],[88,-219],[47,-219]],29,M.iron,1.53);
      for(const s of sides){
        mag.box(s*14.5,-187,59,1.53,54,6,M.void,.55,[-.22,0,0]);
        for(let k=0;k<7;k++){
          const y=-164-k*7.63;
          mag.box(s*15.43,y,54.3+k*1.7,.81,3.82,4.07,M.brass,.32);
        }
        mag.box(s*14.5,-186,72,1.6,48,3.87,M.hard,.71,[-.22,0,0]);
        sideLabel(mag,s,15.56,-208,67,22,5,48,M.chalk);
      }
      g.box(0,-155,55,43,8,54,M.trim,2.1);
    }else if(heavy){
      g.box(0,heel+1,43,43,7.9,53,m,1.93);
    }
  }
  // The trigger and guard are distinct solids: there is genuine clearance
  // for the firing finger, including the curved revolver bow.
  if(revolver){
    g.hose([[5,-64,0],[5,-52,-24]],1.1,M.hard,6);
    g.hose([[0,-42,-46],[0,-55,-50],[0,-68,-45],[0,-75,-32],[0,-78,-14],[0,-73,1],[0,-62,11]],
      [5.2,4.8,4.3,3.85,3.86,4.5,5.81],m,10);
  }else{
    const k=heavy?7:compact?-6:0;
    g.plate([[-56-k,-41],[-56-k,-69],[-48-k,-79],[-40,-82],[5,-81],[11,-75],[-39,-75],[-48-k,-69],[-49-k,-46]],
      heavy?17.16:14.11,heavy?M.iron:palm,1.68);
    if(!compact)for(let i=0;i<6;i++)g.box(0,-49-3*i,-56.74-k,13,1.07,1.24,M.void);
  }
  g.plate([[-8,-41],[-19,-43],[-14,-52],[-15,-61],[-22,-68],[-18,-69],[-10,-63],[-7,-54]],8,heavy?M.gold:revolver?M.honed:M.iron,.87);
  if(!revolver)g.box(0,-57,-15,3.1,17.9,4,M.void,.92,[.091,0,0]);
  if(heavy){
    g.plate([[-15,-49],[-8,-55],[-12,-68],[-24,-75],[-29,-74],[-20,-65]],9.1,M.gold,1.23);
    for(const s of sides)g.cyl('x',s*4.42,-69.71,-19.86,1.39,.85,M.blackened,8);
  }
}
function slideDetails(g,bolt,id,spec,m,dims) {
  const {z0,z1,w,topY,low=-11}=dims;
  const compact=id===6,auto=id===9;
  const h=topY-low;
  const bright=id===8?M.hard:id===9?M.honed:M.etch;
  for(const s of sides){
    const x=s*w;
    bolt.box(x,low+1.04,(z0+z1)*.5,1.14,2.59,z1-z0-12,M.blackened,.49);
    bolt.box(x,low+3.43,(z0+z1)*.5,1.16,.67,z1-z0-15,bright);
    for(const bank of [0,1]){
      const n=bank?(compact?6:auto?8:7):(compact?3:5);
      const z=bank?z1-n*4.2-2.2:z0+8;
      const angle=bank?auto?-.32:.283:compact?-.29:.251;
      for(let k=0;k<n;k++){
        const p=z+k*(bank?4.06:5.43);
        bolt.box(x+s*.207,3.14,p,1.47,h*.63,2.271,M.void,.317,[angle,0,0]);
        if(g.tier)bolt.box(x+s*.804,2.88,p+.71,.48,h*.62,.487,M.hard,0,[angle,0,0]);
      }
    }
    const nameZ=(z0+34-12)*.5;
    sideLabel(bolt,s,w+.42,5.21,nameZ,compact?28:38,10.35,64+id,M.chalk);
    sideLabel(bolt,s,w+.451,-3.04,nameZ,compact?26:36,4.53,14,M.etch);
    sideLabel(bolt,s,w+.453,.12,5.3,21,5.06,auto?44:compact?7:48,M.etch);
    // Exposed catch, cross-pin and lever with a grippy folded thumb tab.
    g.plate([[12,-27],[-6,-22],[-26,-23],[-26,-28],[-11,-28],[4,-33],[12,-31]],2.59,M.blackened,.48,s*(w+.31));
    g.box(s*(w+2.63),-27,3.86,5.31,7.18,15.78,M.iron,1.11);
    for(let k=0;k<4;k++)g.box(s*(w+5.22),-26.5,9.1-k*3.23,.84,6.49,.879,M.hard);
    stud(g,s,w,-29,-35,2.81);
    g.cyl('x',s*(w+.416),-44.08,-4.27,4.87,3.44,M.carbon,12);
    scuff(bolt,x+s*.67,low+3.87,(z0+z1)*.5,z1-z0-32);
  }
  const back=z1+2.12;
  const over=compact?9:12,finish=auto?M.trim:M.hard;
  bolt.box(0,1.37,back,over*2.49,20.11,2.73,finish,1.34);
  bolt.box(0,.73,back+1.39,over*2.05,17.31,1.71,M.blackened,.76);
  bolt.cyl('z',0,2.57,back+2.31,4.31,2.21,M.iron,14);
  bolt.cyl('z',0,2.57,back+3.58,2.19,.84,auto?M.ruby:M.burnt,11);
  if(g.tier)bolt.ring(0,2.57,back+3.21,3.87,.58,M.honed,16,4);
  bolt.label(0,-4.21,back+2.37,12,3.81,64+id,M.etch);
  for(const s of sides){
    backStud(bolt,s*(w-3.55),1.61,z1+.68,1.41);
    for(let k=0;k<3;k++)bolt.box(s*(over-.74),-1.62+k*3.41,back+2.24,3.54,1.078,.81,M.hard);
  }
  // Upper chamber, extractor recess and the serial number on the hood.
  const chamber=id===6?-32:id===8?-52:-42;
  bolt.box(3.9,topY-.14,chamber,22.28,3.51,42.23,M.void,1.48);
  bolt.box(4.32,topY+1.38,chamber,19.44,2.17,37.74,compact?M.gold:M.hard,.84);
  bolt.label(4.26,topY+2.61,chamber,27,6.15,14,compact?M.blackened:M.etch,[-HALF,0,HALF]);
  bolt.box(w+.14,8.89,chamber,1.16,8,33.15,M.blackened,.38);
  bolt.box(w+.81,9.09,chamber+2,.42,5.8,27.15,M.hard);
  // Fixed backup blades sit below the sight aperture.
  bolt.box(0,topY+3.34,z0+11.7,5.21,8.22,13.85,M.blackened,1.33);
  bolt.cyl('z',0,topY+5.33,z0+18.31,1.38,1.24,compact?M.lime:M.warning,9);
  for(const s of sides){
    bolt.box(s*10.11,topY+2.47,z1-5.63,8.21,7.14,8.03,M.carbon,1.11);
    bolt.cyl('z',s*10.11,topY+3.57,z1-1.29,1.41,.88,compact?M.lime:M.chalk,9);
  }
}

function micro(g,bolt,id,spec,m){
  const frontZ=-110;
  g.plate([[-109,-11],[48,-11],[53,-20],[43,-38],[31,-52],[-46,-50],[-62,-31],[-94,-28],[-108,-23]],32,trim(0x465149),2.21);
  g.box(0,-29,-82,25,5,48,M.iron,1.66);
  for(let k=0;k<3;k++)g.box(0,-32,-97+k*13.7,29,3.8,7.85,M.carbon,.64);
  for(const s of sides){
    g.plate([[-106,-23],[-91,-27],[-57,-29],[-53,-21],[-57,-17],[-108,-17]],1.4,M.polymer,.48,s*16.2);
    g.box(s*17.32,-23.3,-73.8,1.4,6,24.28,M.void,.53);
    for(let k=0;k<3;k++)g.box(s*18.07,-23,-80+k*6,.7,5.9,1.45,M.hard,0,[.49,0,0]);
  }
  g.cyl('z',0,2,-63,9.8,103,M.blackened,18);
  g.cyl('z',0,2,-104,9.96,21,M.gold,18);
  front(g,spec.muzzle,2,9.83,5.07,M.iron);
  // Shrinking nose, flush slide and chamfered rear bevels.
  barrelLoft(bolt,[[-110,2,12.54,11.3],[-106,2,15,13.89],[-96,2,16.21,15.67],
    [-91,2,16.59,15.91],[32,2,16.59,15.91],[43,2,16.58,15.91],[50,1,15.61,14.14],[52,1,14.83,13.27]],m,20,.318);
  bolt.box(0,-10.6,-29,33.27,5.21,152,M.iron,1.1);
  for(const s of sides){
    bolt.box(s*9.33,17.11,-76,5.41,1.91,32.41,M.blackened,.73);
    bolt.box(s*9.37,18.15,-76,2.29,.76,22.27,M.gold,.29);
  }
  slideDetails(g,bolt,id,spec,m,{z0:-108,z1:51.74,w:16.69,topY:17.86,low:-10});
  // Short sprung extractor and a polished serration above the backstrap.
  for(const s of sides)g.box(s*11.51,-16.19,51.36,5.28,3.6,4.13,M.iron,.81);
  for(let j=0;j<5;j++)g.box(0,-16.5-2.9*j,54.6+j*1.85,22.46,1.14,1.7,M.pad);
}
function quiet(g,bolt,id,spec,m){
  const frame=trim(0x465044);
  g.plate([[-149,-11],[55,-11],[61,-24],[46,-36],[33,-54],[-52,-53],[-71,-37],[-141,-36]],35.5,frame,2.33);
  g.box(0,-35,-109,36.1,8.6,75,M.blackened,2.19);
  for(let j=0;j<5;j++)g.box(0,-39,-78-j*13.51,37,4,7.1,M.iron);
  lightUnit(g,-112,-51,1.06);
  g.cyl('z',0,2,-102,11.25,133,M.honed,20);
  g.cyl('z',0,2,-157,12.63,17.82,M.blackened,20);
  suppressor(g,-163,spec.muzzle,2,19.76,trim(0x5b625e));
  g.cyl('z',0,2,-181,20.15,12.62,M.burnt,24);
  for(let k=0;k<4;k++)g.cyl('z',0,2,-176-k*3,20.29,1.2,M.hard,18);
  bolt.plate([[-148,-11],[-148,10],[-140,18],[49,18],[59,11],[59,-9],[53,-12]],36.64,m,1.94);
  bolt.box(0,17.61,-41,24.56,5.28,192,M.iron,1.8);
  for(const s of sides){
    bolt.box(s*13.6,15.41,-41,7.7,5.31,188,M.trim,1.59,[0,0,-s*.45]);
    bolt.box(s*8.15,20.41,-102,4.33,1.03,61.63,M.blackened,.42);
    sideLabel(g,s,18.03,-23,-103,36.78,6.85,12,M.chalk);
    stud(g,s,17.82,-26,-133,2.43);
  }
  slideDetails(g,bolt,id,spec,m,{z0:-148,z1:59,w:18.36,topY:20.23,low:-12});
  // Sealed rear cap with two sloped channels and a recessed striker.
  bolt.plate([[57,-11],[62,-11],[65,-7],[65,11],[58,13]],26.64,M.carbon,1.22);
  bolt.box(0,.01,66.5,13.74,16.86,2.14,M.knurl,.91);
  bolt.cyl('z',0,3,67.66,3.43,1.34,M.void,12);
  bolt.cyl('z',0,3,68.3,1.81,1.24,M.stop,10);
  for(const s of sides){
    for(let n=0;n<5;n++)bolt.box(s*9.97,-5.78+n*3.14,66.41,4.38,1.42,1.09,M.hard,0,[0,0,s*.23]);
    backStud(bolt,s*12.3,9.67,65.71,1.46);
  }
  bolt.label(0,-4.59,67.76,11.43,3.51,72,M.etch);
}
function burst(g,bolt,id,spec,m){
  g.plate([[-139,-11],[54,-11],[62,-18],[42,-41],[31,-54],[-54,-54],[-61,-35],[-132,-31]],35.2,M.polymer,2.48);
  g.box(0,-34.2,-95,35.5,9,78.3,M.blackened,1.51);
  for(let j=0;j<7;j++)g.box(0,-39,-70-j*9,36.1,3.71,5.84,M.iron);
  g.cyl('z',0,2,-110,10.7,147,M.gold,18);
  g.plate([[-181,-12],[-181,11],[-175,18],[-149,18],[-147,13],[-147,-12]],35.78,M.blackened,1.68);
  for(let i=0;i<3;i++){
    const z=-174+i*9.8;
    for(const s of sides)g.box(s*17.94,3.4,z,.967,15.34,5.19,M.void,.21,[-.24,0,0]);
    g.box(0,19.37,z,22.5,1.2,4.29,M.void,.37);
  }
  front(g,spec.muzzle,2,10.63,5.2,M.hard);
  bolt.plate([[-144,-12],[-144,6],[-130,17],[45,17],[54,12],[54,-11]],35.48,m,1.92);
  bolt.box(0,18,-41,22.51,4.21,178,M.blackened,1.08);
  for(let j=0;j<4;j++){
    const z=-107+j*10.72;
    bolt.box(0,20.12,z,14.61,1.34,7.83,M.void,.51);
    bolt.box(0,20.76,z,9.72,.61,4.13,M.gold,.25);
  }
  slideDetails(g,bolt,id,spec,m,{z0:-138,z1:54,w:17.85,topY:20.16,low:-11});
  // Left-hand selector lever and raised red position index.
  bolt.cyl('x',-20.41,5.31,34,7.69,6.53,M.blackened,16);
  bolt.cyl('x',-24.23,5.31,34,5.91,2.11,M.hard,14);
  bolt.box(-25.48,2.33,27.75,4.48,7.36,22.41,M.iron,1.64,[-.39,0,0]);
  bolt.box(-27.79,-.22,22.68,.71,1.48,6.06,M.stop,0,[-.39,0,0]);
  bolt.cyl('x',-18.75,9.26,18.16,1.68,1.18,M.stop,9);
  bolt.box(0,1.03,60.34,14.8,15.47,5.31,M.iron,1.7);
  bolt.box(0,5.11,63.44,43.1,9.87,7.62,M.carbon,1.76);
  for(const s of sides)for(let i=0;i<3;i++)bolt.box(s*(12.3+i*3.71),5.03,67.52,1.31,7.77,1.17,M.hard);
}

function revolver(g,cylinder,hammer,spec,m) {
  const steel=iron(0x8d9297), satin=trim(0x5b6268);
  const {cylinderY:cy,cylinderZ:cz,muzzle:z}=spec;
  // The cylinder sits in a genuinely open frame, with swing-out clearance.
  g.plate([[-15,15],[-7,20],[29,20],[39,13],[47,2],[43,-15],[59,-33],[47,-55],
    [19,-62],[-8,-47],[-32,-45],[-32,-34],[-15,-30]],32.5,m,2.46);
  g.plate([[-81,-39],[-81,18],[10,20],[18,14],[-72,13],[-72,-34],[-16,-36],[-11,-44],[-38,-47],[-65,-44]],31.8,satin,1.77);
  g.cyl('z',0,cy,-12.06,22.36,4.81,steel,22);
  g.cyl('z',0,cy,-9.27,20.38,2.08,M.iron,24);
  g.cyl('z',0,cy,-75.71,19.23,5.43,M.blackened,22);
  g.cyl('z',0,cy,cz,5.17,75.27,M.hard,16);
  cylinder.cyl('z',0,cy,cz,23.24,51.34,m,32);
  cylinder.cyl('z',0,cy,cz+24.42,23.58,4.35,steel,28);
  cylinder.ring(0,cy,cz+26.29,21.77,1.2,M.iron,30,5);
  for(const n of [-1,1])cylinder.cyl('z',0,cy,cz+n*23.82,23.52,1.48,M.hard,30);
  cylinder.cyl('z',0,cy,cz+26.85,6.86,1.91,M.hard,16);
  cylinder.cyl('z',0,cy,cz+27.96,3.33,1.12,M.void,8);
  for(let j=0;j<6;j++) {
    const a=TAU*j/6,t=a+HALF,x=Math.cos(t),y=Math.sin(t),b=t+TAU/12;
    cylinder.cyl('z',x*14,cy+y*14,cz+26.33,6.93,1.63,M.blackened,16);
    cylinder.cyl('z',x*14,cy+y*14,cz+27.26,6.13,1.64,M.brass,16);
    cylinder.cyl('z',x*14,cy+y*14,cz+28.17,2.53,.56,M.honed,12);
    cylinder.cyl('z',x*14,cy+y*14,cz-25.82,5.77,.93,M.void,14);
    const u=Math.cos(b),v=Math.sin(b);
    cylinder.box(u*23.07,cy+v*23.07,cz-4.55,1.04,8.49,34.42,M.hard,.489,[0,0,b]);
    cylinder.box(u*23.49,cy+v*23.49,cz-6.22,.68,5.94,30.03,M.iron,.32,[0,0,b]);
    cylinder.box(x*23.12,cy+y*23.12,cz+15.37,.92,4.64,5.37,M.blackened,.31,[0,0,t]);
    if(g.tier)cylinder.box(u*23.78,cy+v*23.78,cz-7.27,.46,1.44,28.72,M.honed,0,[0,0,b]);
  }
  // Heavy vented rib and full-length, faceted lower shroud.
  g.cyl('z',0,3,-149.82,15.72,144.78,m,22);
  g.plate([[-215,-10],[-196,-25],[-86,-28],[-78,-24],[-78,-8]],26.4,m,2.89);
  g.box(0,18.71,-144.84,16.31,6.36,149.52,steel,1.03);
  for(let j=0;j<7;j++)g.box(0,15.21,-209.53+j*19.74,15.4,5.59,7.46,M.hard,1);
  for(const s of sides){
    g.box(s*15.61,1.17,-147,1.08,13,124,m,.51);
    sideLabel(g,s,16.26,2.17,-151,43.12,10.41,71,M.blackened);
    sideLabel(g,s,16.24,1.4,-104,27.87,6.41,111,M.iron);
    g.box(s*13.59,-16.34,-149,1.42,6.37,93.6,satin,.67);
    scuff(g,s*16.08,6.64,-147,121.41);
    stud(g,s,16.21,-17.8,15.28,3.37,steel);
    stud(g,s,16.22,-40.05,21.66,3.62);
    stud(g,s,16.29,-5.34,35.11,3.8,M.honed);
  }
  g.cyl('z',0,3,-220.36,15.79,9.92,M.iron,24);
  g.cyl('z',0,3,-224,14.96,5.22,steel,24);front(g,z,3,13.14,6.15,M.blackened);
  g.box(0,23.68,-211,4.93,10.48,13.72,M.blackened,.91);
  g.box(0,27.6,-203.93,3.13,3.77,1.46,M.stop,.56);
  g.cyl('z',-12,-20,-115,3.57,75.38,steel,14);
  g.cyl('z',-12,-20,-146.68,4.28,15.59,M.iron,14);
  g.box(-17.04,-14.12,3.92,7.08,14.62,25.9,M.blackened,2.69);
  for(let k=0;k<6;k++)g.box(-20.68,-14.06,-4.21+k*3.13,1.46,12,1.34,steel);
  g.box(0,21.88,-25.33,18.21,6.04,93.16,M.iron,1.03);
  rail(g,-64,4,28,22,satin);
  g.plate([[3,17],[31,18],[38,11],[36,23],[22,26],[4,25]],20.4,M.iron,1.09);
  g.box(0,24.01,22.17,26.74,4.76,17.51,M.blackened,1.44);
  for(const s of sides){
    g.box(s*9.79,27.34,28.09,7.39,8.63,7.21,M.iron,1.09);
    g.cyl('z',s*9.79,28.39,31.82,1.26,1.08,M.chalk,10);
    g.box(s*8.1,-22.53,48.56,4.46,7.82,3.25,M.hard,1.12);
    g.cyl('x',s*15.22,-23.31,28.04,5.36,4.4,M.iron,12);
  }
  g.box(0,-31.97,57.09,29.2,3.65,12.34,M.walnut,1.32);
  hammer.plate([[33,-13],[48,-11],[51,7],[62,15],[58,21],[45,17],[39,10]],11.43,steel,1.21);
  hammer.ring(0,12,52,6.27,2.26,M.blackened,16,6,[0,HALF,0]);
  hammer.box(0,19.68,57.52,14.3,4.44,14.01,M.iron,.91,[-.25,0,0]);
  for(let j=0;j<4;j++)hammer.box(0,20.61+j*.74,53+j*3.07,13.86,1.16,1.22,M.honed);
  for(let j=0;j<4;j++)hammer.box(0,14.5+j*1.63,62.61-j*.41,12.19,.84,.93,M.blackened);
}
function magnum(g,bolt,spec,m){
  const silver=iron(0xa1a09a);
  g.plate([[-161,-13],[55,-14],[63,-29],[43,-46],[34,-60],[-54,-57],[-65,-47],[-146,-41],[-164,-31]],40,M.iron,2.74);
  g.box(0,-31,-106,39,20,98,M.trim,3.29);
  // Fixed, octagonal forward barrel group and three-window counterweight.
  barrelLoft(g,[[-192,3,16,17],[-185,3,20.21,21],[-167,3,20.38,22],
    [-79,3,21.25,22.28],[-64,3,20.97,21],[-59,3,18,18]],m,8,.63);
  g.box(0,21.56,-124,22.93,8.53,121.54,silver,1.7);
  g.box(0,-13.42,-131,25.09,18.47,122.51,M.hard,3.13);
  g.box(0,4.21,-205,42,40.81,34,M.blackened,4.94);
  g.cyl('z',0,3,-215,17.03,15.66,M.hard,22);
  front(g,spec.muzzle,3,16.04,7.38,M.hard);
  for(let j=0;j<3;j++){
    for(const s of sides)g.box(s*21.12,3,-215+j*9.76,1.03,21.7,4.72,M.void,.37,[-.19,0,0]);
    g.box(0,24.54,-215+j*9.48,22.3,1.23,4.71,M.void,.34);
  }
  g.box(0,25.33,-93,25.2,4.23,126.9,M.blackened,1.3);
  rail(g,-156,-26,29.8,23.7,M.hard);
  g.plate([[-181,23],[-176,35],[-166,35],[-162,23]],5,M.iron,1.02);
  g.box(0,32.16,-165,3.27,4.13,2.82,M.warning,.52);
  bolt.plate([[-65,-13],[-65,4],[-49,16],[-31,17],[-25,21],[45,21],[58,9],[61,-10],[55,-14]],41.27,silver,2.41);
  bolt.box(0,18,8,20,9,72,M.iron,2);
  bolt.box(0,20.72,14,14,4.12,50,m,1.21);
  bolt.box(0,22.97,10,5.98,1.41,49.47,M.blackened,.67);
  for(const s of sides){
    g.box(s*20.39,3.4,-127,1.82,16.16,107.51,m,.68);
    sideLabel(g,s,21.44,4.31,-133,41,11,74,M.blackened);
    sideLabel(g,s,21.41,4.82,-96,22.7,5.12,49,M.blackened);
    sideLabel(g,s,20.59,-28,-96,52.2,5.82,12,M.etch);
    for(let j=0;j<9;j++)bolt.box(20.58*s,2.28,11+j*4.57,1.64,22.46,2.03,M.blackened,.36,[-.24,0,0]);
    bolt.box(s*21.25,8.46,29.71,3.74,11.7,29.43,M.iron,1.56,[.238,0,0]);
    bolt.box(s*23.63,10.17,37.64,4.26,7.24,15.95,M.blackened,1.27);
    bolt.cyl('x',s*23.82,5.82,11.8,2.12,2.1,M.stop,10);
    sideLabel(bolt,s,21.26,1.1,-30.57,34,7.13,14,M.iron);
    scuff(bolt,s*21.23,-7.18,-11,88,silver);
    g.box(s*20.1,-21,-25,3.83,7.9,49,M.blackened,1.41);
    g.box(s*22.47,-22,-11,4.37,9.84,17.83,m,1.77);
    for(const z of [-52,-15,19])stud(g,s,20.17,-33.22,z,3.74);
    bolt.box(s*12.63,23.19,45.19,11.27,11.11,17.34,M.carbon,1.42);
    bolt.cyl('z',s*12.63,24.23,54.01,1.73,1.09,M.chalk,10);
  }
  bolt.box(0,7,58.12,22.01,20.17,6.28,M.hard,2.31);
  bolt.ring(0,8.77,64.67,8.81,3.13,M.blackened,18,6,[0,HALF,0]);
  bolt.box(0,18.77,67.8,13.68,5.51,13.71,M.hard,1.62);
  for(let j=0;j<4;j++)bolt.box(0,21.27,62+j*3.67,12.36,1.18,1.62,M.blackened);
  for(const s of sides)backStud(bolt,s*12.78,.41,59.92,2.41);
}
export function makePistol(id,{body,mag,bolt,optic},spec) {
  const m=paint(spec.base);
  lower(body,mag,id,spec,m);
  if(id===6)micro(body,bolt,id,spec,m);
  if(id===7)revolver(body,mag,bolt,spec,m);
  if(id===8)quiet(body,bolt,id,spec,m);
  if(id===9)burst(body,bolt,id,spec,m);
  if(id===10)magnum(body,bolt,spec,m);
  sight(id===7||id===10?optic:bolt,id,spec,m);
}

