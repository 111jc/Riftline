import {HALF,TAU,tone,trim,iron} from './op-geometry.js';
import {p,sides,face,top,shell,ported,seal,sling,charging,port,controls,idPlate,rear,frontPost,mouth,brake,bipod} from './op-longarms-parts.js';
import {suppressor,flute,stud} from './op-sidearms-kit.js';

// Stamped magazine with a variable rake, spine channels, a witness window and
// a detachable floor plate. Its object origin never moves relative to the
// trigger, so the shared hand animation can follow a magazine behind the grip.
export function feedBox(b,z,depth,height,width,bend,metal,window=true){
  const R=depth*.5,x=width/2,ya=-84,h=height,tilt=Math.atan2(-bend,h-84);
  b.plate([[z-R,-35],[z+R,-35],[z+R,ya],[z+R+bend,-h],[z-R+bend,-h+4],[z-R,ya]],width,metal,2.27);
  b.box(0,-h+5,z+bend,width+6,12,depth+4,p.edge,2.4,[tilt*.39,0,0]);
  b.box(0,-h+.3,z+bend,width+8,6,depth+7,p.rubber,1.65,[tilt*.39,0,0]);
  b.box(0,-67,z,width+2,6,depth+3,p.carbon,1.52);
  for(const s of sides){
    b.box(s*(x+.4),-76,z,2.13,12,depth-13,p.carbon,.8);
    for(let k=-2;k<=2;k++){
      const at=z+depth*k*.164;
      b.box(s*x,-(h+75)*.5,at+bend*.5,2.76,h-96,5.41,p.edge,1.02,[tilt,0,0]);
      if(b.tier)b.box(s*(x+1.34),-(h+81)*.5,at+bend*.5-1.54,.46,h-112,1.1,p.machined,0,[tilt,0,0]);
    }
    if(window){
      const on=(h-105),center=-h*.5-39;
      b.box(s*(x+1.3),center,z+bend*.48,3.82,on,12,p.carbon,1.52,[tilt,0,0]);
      b.box(s*(x+3.24),center,z+bend*.48,1.09,on-4,9.21,p.slot,.5,[tilt,0,0]);
      for(let j=0;j<5;j++){
        const v=(j-2)*on*.158;
        b.box(s*(x+3.89),center+v,z+bend*.48+v*Math.sin(tilt),.62,4.68,6.52,j<3?p.gold:p.rib,.18,[tilt,0,0]);
      }
    }
    b.label(s*(x+1.87),-h+15,z+bend,depth*.52,5.6,14,p.ink,[-tilt*.32,HALF*s,0]);
  }
}

export function guardPanels(g,start,end,w,slots,m,profile){
  const distance=start-end,mid=(start+end)/2;
  const dark=profile===2?p.blued:p.carbon;
  g.cyl('z',0,0,mid,profile===2?14.4:11.32,distance+5,p.machined,16);
  g.box(0,23,mid,w*1.68,11.71,distance,m,2.92);
  g.box(0,-23,mid,w*1.67,12.13,distance,profile===1?p.gray:m,2.53);
  for(const s of sides){
    const ports=[];
    for(let i=0;i<slots;i++){
      const step=(distance-24)/slots,pos=end+12+step*(i+.5);
      ports.push([pos,2,step-8.33,profile===2?14.07:11.14]);
    }
    ported(g,s,w-1.97,end+2,start-4,0,31,ports,m,4.3);
    g.box(s*(w-4.75),17.6,mid,8,14.6,distance-8,dark,2.36,[0,0,s*.705]);
    g.box(s*(w-4.63),-18.57,mid,8,14.61,distance-8,dark,2.42,[0,0,-s*.705]);
    for(const [z,,len] of ports){
      g.box(s*(w-2.41),20.47,z,1.34,6.24,len*.89,p.slot,.57,[0,0,s*.64]);
      if(g.tier)g.box(s*(w+.41),-9.68,z,1.09,1.21,len*.75,p.bolt,.37);
    }
    for(const at of [end+11,start-12])stud(g,s,w,3.63,at,3.48);
  }
  g.box(0,1,end+4,2*w+1,54,10,p.blued,4.4);
  g.box(0,1,start-3,2*w+3,60,13,p.gray,4.4);
}

function forest({body:g,mag,bolt},s,h,m){
  const charcoal=trim(0x383e40),dark=tone(m,.59);
  // Continuous upper receiver, raised riser, and a stock formed around the
  // magazine rather than a conventional butt and separate buffer tube.
  g.plate([[-150,9],[-125,30],[120,32],[217,26],[273,3],[283,-87],[262,-103],
    [210,-80],[185,-56],[76,-46],[51,-54],[-13,-54],[-112,-41],[-147,-27]],52,m,4);
  g.plate([[-155,14],[-119,27],[144,29],[218,21],[233,9],[196,0],[-68,-9],[-133,-14]],55,charcoal,3.21);
  g.plate([[84,-36],[190,-37],[187,-81],[99,-76]],58,p.edge,3.1);
  g.plate([[17,-43],[59,-41],[74,-65],[63,-126],[40,-158],[26,-141],[47,-86]],42,dark,3.14);
  g.plate([[-114,-29],[-97,-33],[-66,-100],[-23,-118],[34,-113],[45,-132],[-38,-143],[-86,-126]],22,m,3.27);
  shell(g,[[84,24,23,10,.67],[96,24,27,16],[196,24,28,15],[235,19,25,13],[257,13,20,8,.65]],p.rubber,.48);
  seal(g,282,-48,55,122,-.09);
  g.box(0,34,-54,28,16,255,p.blued,2.34);
  for(const k of sides){
    g.plate([[-204,16],[-150,44],[63,45],[99,31],[88,27],[20,35],[-134,34],[-168,15]],
      7.5,charcoal,1.41,k*16);
    g.plate([[178,-7],[231,-8],[264,-28],[265,-78],[223,-66],[183,-39]],3.67,dark,.83,26*k);
    g.plate([[200,-21],[230,-19],[248,-29],[248,-55],[222,-53]],2,p.rubber,.67,28*k);
    for(let j=0;j<4;j++)g.box(k*29,-25-j*2,212+j*8,1.45,14,2.61,p.rib,.51,[.314,0,0]);
    for(const at of [-121,56,194])h.screw(g,k,27,-22,at,4.8);
    g.box(29*k,-50,139,3.46,13,72,p.gray,1.73);
    g.label(30.86*k,-50,139,32,7,14,p.ink,face(k));
    g.box(25*k,31,7,4.6,6.4,89,p.blued,1.21);
    g.label(27.49*k,31,9,46,5.7,15,p.ink,face(k));
  }
  h.upperRail(g,-176,85,s.railY,24);
  rear(g,38,46.5,85,30,h,p.gray);
  if(g.tier){
    g.under([0,39.69,132],[.01,0,0],b=>{
      b.box(0,0,0,33,2.31,55,p.carbon,1.13);
      b.box(0,1.14,-5,24,1.4,28,p.blued,.69);
      b.label(0,1.96,-9,19,5.9,23,p.ink,top);
      for(const k of sides){
        b.cyl('y',k*11,1.79,10,1.45,1.73,p.bolt,8);
        for(let j=0;j<5;j++)b.box(k*8.2,1.55,14+j*2.37,9.1,1.03,1.13,p.rib);
      }
    });
  }
  idPlate(g,s,30,26,-19,-49,h,75);
  port(g,bolt,27,9,112,91);
  charging(g,bolt,28,14,-73,86,-1,false);
  controls(g,26,-39,11,m,h);
  feedBox(mag,s.mag,71,164,38,-11,p.blued);
  sling(g,29,-61,246,-1,8.3);
  guardPanels(g,s.front,s.end,25,5,m,1);
  // The forearm swells at the support hand with layered anti-slip scales.
  g.box(0,-22,-252,55,24,132,p.rubber,6.5);
  for(let i=0;i<10;i++)g.box(0,-23,-307+12*i,57,25,5.93,p.rib,2.53);
  if(!s.skipGrip)g.box(0,-29,-329,49,43,16,p.carbon,4.36,[-.18,0,0]);
  g.box(0,31,-267,28,10,156,p.gray,2.53);
  g.box(0,37,-241,19,3.77,93,p.carbon,1.39);
  g.label(0,39.16,-241,41,7.82,20,p.amber,top);
  h.foldingSight(g,-333,34);
  suppressor(g,s.end+3,s.muzzle,0,23,iron(0x424d4c),true);
  for(const side of sides){
    g.box(23.4*side,-1,-419,4.28,8.42,61,p.blued,1);
    g.label(25.69*side,-1,-419,47.21,5.7,h.label(30),p.ink,face(side));
  }
}

function burstRifle({body:g,mag,bolt},s,h,m){
  const front=s.front,end=s.end,z=s.muzzle;
  const frame=trim(0x4d4b43);
  g.plate([[front,21],[-117,27],[62,27],[96,7],[93,-25],[38,-51],
    [-46,-47],[-64,-60],[-137,-54],[front,-23]],42,m,3.25);
  g.plate([[-138,-25],[-51,-21],[-51,-68],[-131,-75]],46,frame,2.6);
  g.box(0,23,-31,39,15,232,p.blued,3);
  g.box(0,-15,-36,45,5,240,p.carbon,1.14);
  h.upperRail(g,front+9,77,s.railY,22);
  port(g,bolt,22,2,-76,78);
  charging(g,bolt,22,3,15,63,-1,false);
  idPlate(g,s,31,22,3,-93,h,64);
  controls(g,21,-32,9,m,h,true);
  rear(g,44,22.75,82,31,h,m);
  for(const side of sides){
    g.box(side*22,18,-46,3.61,3.31,186,p.gray,.84);
    for(const at of [-142,-54,65])h.screw(g,side,22,-12,at,3.7);
    g.box(side*23.6,-49,-92,2.9,24,56,p.carbon,.92);
    g.label(side*25.16,-44,-92,44,6.21,6,p.ink,face(side));
    g.label(side*25.16,-53,-92,26,6.42,44,p.amber,face(side));
    for(let j=0;j<3;j++)g.box(side*22.51,2,55+j*7,2.23,10.08,3.32,p.oxide,.51,[.183,0,0]);
  }
  feedBox(mag,s.mag,65,164,34,-17,frame);
  // A telescoping two-rail stock leaves real negative space under the comb.
  g.box(0,-11,101,47,61,31,p.blued,4.13);
  if(g.tier){
    g.box(0,20,103,30,2.14,18.71,p.carbon,.89);
    for(let i=0;i<3;i++)g.box(-7+i*7,21.3,103,3.76,1.4,11.2,p.oxide,.45,[0,-.23,0]);
  }
  for(const side of sides){
    g.tube([16*side,-4,101],[16*side,-4,258],6.38,p.machined,10);
    g.tube([14*side,-31,103],[14*side,-37,254],5.35,p.blued,10);
    for(let j=0;j<6;j++)g.cyl('x',side*20,-4,126+j*13,2.45,2.52,p.slot,8);
    g.box(side*21,-29,114,6,15,28,p.carbon,2.1);
    h.screw(g,side,23.6,-27,116,3.33);
  }
  g.plate([[206,7],[256,7],[272,17],[280,-91],[252,-96],[229,-44],[211,-38]],39,m,3.6);
  g.box(0,10,225,43,17,94,p.rubber,5.36);
  seal(g,286,-43,46,128,-.034);sling(g,21,-29,252,-1,7);
  guardPanels(g,front,end,25,5,frame,1);
  h.upperRail(g,end+6,front-9,s.railY,23);
  g.box(0,-32,-293,36,15,118,p.carbon,2.72);
  if(!s.skipGrip)g.plate([[-337,-36],[-320,-41],[-278,-59],[-247,-55],[-249,-44],[-263,-36]],32,m,2.43);
  for(const k of sides){
    g.box(26*k,-9,-313,4.43,18,81,m,2.07);
    for(let i=0;i<9;i++)g.box(28*k,-10,-347+i*8.5,3.49,15,4.17,p.rib,.98,[.28,0,0]);
    for(const at of [-346,-278])h.screw(g,k,29,-10,at,2.73);
  }
  g.cyl('z',0,0,(z+end)/2,11.61,end-z,p.machined,16);
  g.cyl('z',0,0,end-21,17.42,43,p.carbon,16);
  g.cyl('z',0,0,end-48,13.91,11,p.blued,13);
  g.box(0,32,end+44,47,13,57,p.blued,3.22);
  g.box(0,43,end+42,38,14,46,m,2.86);
  for(const k of sides){
    g.cyl('z',9*k,43,end+18,7.24,22,p.carbon,12);
    g.cyl('z',9*k,43,end+7,5.26,1.94,k>0?p.ice:p.ember,12);
    g.cyl('z',9*k,43,end+67,3.21,5.14,k>0?p.led:p.red,9);
  }
  g.label(0,50.3,end+42,27.4,10.17,20,p.amber,top);
  if(g.tier)g.hose([[-8,43,end+65],[-17,46,end+86],[-21,35,end+95],[-15,31,end+111]],1.97,p.rubber);
  brake(g,z,14.9,66,2);
}

function sentry({body:g,mag,bolt},s,h,m){
  const {front,end,muzzle:z}=s,upper=trim(0x525b54);
  g.plate([[front,27],[77,29],[99,17],[112,-9],[102,-41],[63,-51],[-35,-48],
    [-61,-60],[-168,-54],[front,-29]],49,upper,3.51);
  g.plate([[-163,-20],[-58,-22],[-51,-64],[-151,-68]],53,m,3.22);
  shell(g,[[front,13,20,17,.81],[-157,15,25,17],[-11,16,25,17],[79,16,24,16],[96,12,21,14]],m,.57);
  h.upperRail(g,front+9,83,s.railY,22);
  idPlate(g,s,32,25,9,-67,h,88);controls(g,25,-33,11,m,h);
  charging(g,bolt,26,15,-123,94,1,true);
  port(g,bolt,25,-1,-51,88);rear(g,43,23,99,32,h,p.gray);
  for(const k of sides){
    g.box(k*25.12,-13,-45,2.96,5.61,248,p.blued,1.02);
    g.box(k*26.82,-46,-106,3.8,18,63,p.blued,1.26);
    g.label(k*28.91,-46,-106,47,8.63,8,p.ink,face(k));
    h.screw(g,k,26,-22,59,4.34);h.screw(g,k,26,-13,84,4);
    g.box(k*27,-25,-144,2.5,9,22,p.carbon,1.1);
    for(let j=0;j<5;j++)g.box(k*28.46,-24,-151+j*3.5,1,8.51,1.46,p.bolt);
  }
  feedBox(mag,s.mag,84,156,41,-8,p.blued,false);
  // A deep adjustable comb and slotted butt distinguish the heavy rifle.
  g.cyl('y',0,-15,113,21.8,61,p.carbon,15);
  g.cyl('y',0,16.72,113,13.89,3.45,p.machined,16);
  g.cyl('y',0,18.87,113,9.73,1.69,p.edge,14);
  g.cyl('y',0,19.84,113,5.32,1.31,p.slot,6);
  g.box(0,20.06,113,7.91,1.14,1.35,p.bolt,0,[0,.45,0]);
  g.plate([[103,7],[147,11],[239,4],[284,19],[297,9],[315,-115],[265,-112],
    [249,-63],[154,-52],[101,-32]],48,m,5.22);
  g.box(0,11,211,56,24,146,p.rubber,7.4,[.042,0,0]);
  g.box(0,24,214,52,8,126,p.wrap,3.11,[.043,0,0]);
  for(const k of sides){
    g.plate([[141,-19],[258,-19],[264,-53],[197,-44],[149,-39]],2.88,p.carbon,1.33,k*24);
    g.box(k*25.82,-29,203,2.6,12,72,p.gray,1.17);
    for(let j=0;j<7;j++)g.box(k*27.54,-29,175+j*9,1.21,7,4.41,p.slot,.49);
    g.cyl('x',k*25,-34,280,11,4,p.carbon,13);
    g.cyl('x',k*28,-34,280,6.42,4,p.bolt,10);
    h.screw(g,k,24,-88,292,4.7);
  }
  seal(g,322,-51,51,137,-.093);sling(g,25,-10,149,-1,7);
  guardPanels(g,front,end,27.4,6,m,2);
  h.upperRail(g,end+6,front-12,s.railY,24);
  for(const side of sides){
    const x=side*27;
    g.box(x,-9,-285,4.9,24,113,p.blued,2);
    g.box(x,-11,-287,5.72,12,94,p.rubber,2);
    for(let j=0;j<11;j++)g.box(side*30.5,-8,-334+j*9.59,2,19,6.15,p.rib,.84);
    h.screw(g,side,31,-7,-335,3.2);h.screw(g,side,31,-7,-239,3.2);
  }
  g.cyl('z',0,0,(z+end)*.5,15.37,end-z,p.blued,18);
  g.cyl('z',0,0,end-11,18.74,28,p.machined,18);
  g.cyl('z',0,0,end-52,16.91,60,p.blued,16);
  flute(g,0,0,end-51,16.98,52,14,p.carbon);
  for(const i of [0,1,2])g.cyl('z',0,0,end-94-i*7,16.8,4,p.bolt,14);
  frontPost(g,end+31,26,false);
  // Keep the raised post below the sight bore.
  bipod(g,end+14,-32,144);
  brake(g,z,17.8,73,1);
}
export function makeVanguard(id,parts,s,h,m){
  if(id===30)forest(parts,s,h,m);
  if(id===31)burstRifle(parts,s,h,m);
  if(id===32)sentry(parts,s,h,m);
}
