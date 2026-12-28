import {HALF,PI,TAU,rad,trim,iron,lit,tone} from './op-geometry.js';
import {p,sides,face,top,shell,ported,seal,sling,boxMagazine,charging,port,controls,idPlate,rear,frontPost,mouth,brake,lamp,bipod} from './op-longarms-parts.js';

// A slim sliding butt for the entry gun and an adjustable cheek riser for
// the larger rifle. The two shapes share only the buffer collar.
function slidingButt(g,battle,m,h){
  const joint=battle?111:77,end=battle?341:251;
  g.cyl('z',0,-5,joint+52,16.8,126,p.carbon,15);
  g.cyl('z',0,-4,joint,21.64,24,p.blued,16);
  g.cyl('z',0,-6,joint+6,22.07,6,p.bolt,15);
  for(let j=0;j<6;j++)g.cyl('z',0,-5,joint+15+j*5.14,17.19,2.77,p.machined,14);
  if(battle){
    const z=joint+45;
    g.plate([[z,11],[end-24,10],[end-13,2],[end-13,-105],[end-51,-106],[end-112,-57],[z,-39]],43,m,3.5);
    g.plate([[z+12,-12],[end-45,-9],[end-48,-86],[end-67,-81],[end-99,-47],[z+12,-37]],46,p.gray,2.5);
    g.box(0,-46,end-84,26,16,91,p.blued,3,[.43,0,0]);
    for(const span of [199,282]){
      g.cyl('y',0,16,span,7,31,p.bolt,12);
      g.cyl('y',0,11,span,9.61,7,p.carbon,12);
    }
    g.box(0,27,245,52,15,145,m,5);
    g.box(0,34,244,49,8,138,p.rubber,3);
    for(const s of sides){
      g.plate([[181,-21],[279,-19],[279,-66],[265,-68],[201,-37]],2,p.carbon,.64,s*23.1);
      g.box(s*24,-25,214,2,8,57,p.slot,.91);
      h.screw(g,s,23.6,-21,end-38,5.21);
      h.screw(g,s,23.2,-95,end-47,4.2);
      g.label(s*25,-37,end-86,32,5.23,43,p.ink,face(s));
      for(let j=0;j<6;j++)g.box(s*25.7,27,183+j*6,1,4.11,1.82,p.carbon);
    }
    g.cyl('y',0,-102,292,9.4,26,p.blued,12);
    sling(g,23,-32,302,-1,8);
    seal(g,end-4,-49,46,136,-.017);
  }else{
    g.cyl('z',0,-7,183,21,98,m,14);
    g.plate([[135,7],[167,16],[224,18],[235,6],[235,-34],[203,-42],[153,-31],[132,-23]],44,m,3.51);
    g.box(0,15,181,42,9,87,p.rubber,3.1);
    g.plate([[204,-16],[226,7],[240,4],[241,-98],[217,-95],[196,-72]],34,m,3.41);
    for(const s of sides){
      g.tube([s*13,-24,132],[s*13,-86,223],5.21,p.blued,9);
      g.tube([s*13,-83,223],[s*13,-22,199],5.21,p.blued,9);
      g.box(s*22,-8,175,2.44,8.32,56,p.carbon,1.1);
      g.box(s*23.28,-8,187,1.22,3.9,19,p.slot,.5);
      h.screw(g,s,21,-18,215,4);
      h.screw(g,s,21,-18,143,3.27);
    }
    g.box(0,-38,164,28,12,51,p.carbon,2,[.21,0,0]);
    g.cyl('x',0,-35,176,5,37,p.machined,12);
    sling(g,18,-46,226,-1,6.31);
    seal(g,end-4,-43,46,117,.051);
  }
}

// A split upper, trapezoid magazine well and ambidextrous release levers.
function machined(g,bolt,id,s,h,m){
  const battle=id===19,tri=id===18,w=battle?24:tri?22:20;
  const end=battle?111:tri?101:76,front=s.front,cap=battle?31:tri?26:28,span=end-front,mid=(front+end)*.5;
  const lower=tri?p.blued:battle?tone(m,.8):p.gray;
  g.plate([[front,cap-8],[front+7,cap],[end-12,cap],[end,cap-9],[end,-16],[end-14,-23],
    [front+11,-23],[front,-12]],2*w,m,3.1);
  g.plate([[front,-14],[end-8,-14],[end-14,-32],[51,-32],[35,-48],[-37,-48],[-46,-63],
    [front+27,-71],[front+6,-52]],2*w-1,lower,2.67);
  g.plate([[s.mag-41,-37],[s.mag+41,-37],[s.mag+42,-67],[s.mag-36,-75],[s.mag-43,-66]],w*2+4,lower,2.6);
  g.box(0,-19,mid,w*2+2.11,3.47,span-12,p.carbon,.83);
  g.box(0,cap-2,mid,w*2-6,9,span-9,p.blued,2);
  const u=battle?92:71;
  port(g,bolt,w,1,s.mag+17,u,1);
  charging(g,bolt,w,4,17,77,-1,battle);
  controls(g,w,-31,11,m,h,tri);
  idPlate(g,s,id,w+1,5,s.mag-1,h,battle?79:tri?71:62);
  for(const side of sides){
    const x=w*side;
    g.box(x+side*.5,cap-8,mid,2.03,3.61,span-22,p.gray,.84);
    for(const z of [front+15,end-22])h.screw(g,side,w+.8,-10,z,4.05,z*.23);
    g.box(x+side*3.1,-38,s.mag+29,3.26,12,21,p.carbon,1.4);
    for(let j=0;j<4;j++)g.box(x+side*4.82,-38,s.mag+23+j*4,1.45,8.3,1.6,p.machined);
    g.label(x+side*2.27,-50,s.mag-1,39,6.47,battle?8:6,p.bone,face(side));
    g.label(x+side*2.27,-60,s.mag-1,39,5.54,63,p.ink,face(side));
    g.label(x+side*1.62,cap-8,35,37,4.94,14,p.ink,face(side));
    if(g.tier){
      g.box(x+side*1.32,-24,s.mag-3,2.25,4,58,p.gray,.62);
      g.box(x+side*1.1,cap-4,mid,.69,.84,span-27,p.bolt);
      for(let j=0;j<6;j++)g.box(x+side*1.47,3,end-12-j*5,2.41,9.44,2.2,p.blued,.32,[.173,0,0]);
    }
  }
  if(!tri)h.upperRail(g,front+2,end-10,s.railY,23);
  rear(g,2*w,cap-4,end,id,h);
  g.box(-22,cap-4,end-7,13,12,24,p.blued,2);
  g.cyl('y',-25,cap+2,end-8,3,2.65,p.bolt,8);
  for(let j=0;j<5;j++)g.box(-27.4,cap-4,end-12+j*3,4.92,9,1.22,p.machined);
}

function openGuard(g,s,h,m,id){
  const front=s.front,end=s.end,len=front-end,mid=(front+end)*.5;
  const battle=id===19,short=id===16,wide=id===27,w=battle?27:wide?29:24;
  const n=battle?6:wide?5:4;
  const rw=battle?15.51:wide?16.46:11.8;
  g.cyl('z',0,0,mid,rw,len+16,p.blued,14);
  g.cyl('z',0,17,mid,4.37,len-9,p.machined,10);
  g.box(0,23,mid,w*1.46,10,len-7,m,2.82);
  g.box(0,-23,mid,w*1.52,11,len-6,m,2.9);
  g.box(0,-30,mid,w*1.31,7.06,len-32,p.carbon,2);
  for(const side of sides){
    const x=side*w;
    const ports=[];
    for(let i=0;i<n;i++)ports.push([end+13+(len-26)*(i+.5)/n,2,(len-27)/n-6.75,battle?12.39:10.26]);
    ported(g,side,w-2,end+5,front-6,0,30,ports,m,4);
    g.box(side*(w-4.18),18,mid,8.41,16.19,len-9,m,2.11,[0,0,side*.577]);
    g.box(side*(w-4.4),-18,mid,8.4,16.17,len-8,m,2.11,[0,0,-side*.576]);
    for(const [z] of ports){
      g.box(x-side*1.39,19.36,z,2.3,7,short?20:25,p.slot,.91,[.21,0,side*.542]);
      g.box(x-side*1.28,-18.5,z,2,6.37,short?20:25,p.carbon,.63,[-.21,0,-side*.52]);
    }
    g.box(x+side*.61,-10,mid,1.3,1.54,len-30,p.machined,.54);
    g.box(side*(w-7),27.79,mid,4.6,3,len-13,p.blued,.6);
    h.screw(g,side,w+.56,1,front-9,4.76);h.screw(g,side,w+.31,-10,front-10,3.58);
    h.screw(g,side,w-.76,3,end+9,3.47);
    if(battle||wide){
      const offset=front-66;
      g.box(x+side*2,-2,offset,5,22,79,p.blued,2.16);
      for(let j=0;j<8;j++)g.box(x+side*7,-2,offset-34+j*9.73,6,21,5.5,p.carbon,.5);
      for(const d of [-29,29])h.screw(g,side,w+9,-2,offset+d,3.5);
    }
  }
  g.box(0,0,front-4,2*w+2,60,11,p.blued,3);
  g.box(0,0,end+3,2*w-1,54,11,p.carbon,3);
  h.upperRail(g,end+7,front-8,s.railY,22);
  h.foldingSight(g,end+16,s.railY+1);
}

function pointer(g,x,y,z,wide=false){
  const w=wide?44:34;
  g.box(x,y,z,w,22,83,p.carbon,4);
  g.box(x,y+10,z,w-2,7,77,p.gray,2);
  for(const k of [-1,1]){
    const x1=x+k*w*.24;
    g.cyl('z',x1,y+2,z-43,w*.212,18,p.blued,13);
    g.cyl('z',x1,y+2,z-52,w*.156,1.87,k<0?p.ember:p.ice,12);
    g.cyl('z',x1,y,z+43,6.15,9,p.machined,10);
    g.cyl('z',x1,y,z+48,4.07,1.33,p.carbon,10);
    g.cyl('z',x1,y,z+49.07,1.56,.91,k>0?p.led:p.red,8);
  }
  g.box(x-8,y+14,z,13,3,35,p.rubber,1);
  g.label(x+7,y+13.73,z-7,22,9,20,p.amber,[-HALF,0,HALF]);
  g.cyl('y',x+6,y+14.1,z+21,7.21,4.4,p.carbon,14);
  g.box(x+6,y+16.61,z+21,2,1.76,9.65,p.ink);
  if(g.tier)g.hose([[x-6,y,z+42],[x-7,y+1,z+53],[x-7,y-3,z+66],[0,y-10,z+79]],1.72,p.rubber,7);
}

function carbine(g,s,h,m){
  slidingButt(g,false,m,h);openGuard(g,s,h,m,16);
  const {muzzle:z,end}=s;
  // The short carbine uses an integral ribbed blast shield and a low hand stop.
  g.cyl('z',0,0,(z+end)*.5,12,end-z,p.blued,14);
  g.cyl('z',0,0,z+59,20.65,117,p.blued,22);
  g.cyl('z',0,0,z+95,21.82,30,p.carbon,20);
  g.cyl('z',0,0,z+15,21.7,23,p.carbon,22);
  for(let i=0;i<15;i++){
    const a=TAU*i/15;
    g.box(Math.cos(a)*20.33,Math.sin(a)*20.33,z+48,1.42,4.88,49,p.slot,.18,[0,0,a]);
  }
  for(let i=0;i<5;i++)g.ring(0,0,z+86+4*i,21.6,.73,p.machined,22,4);
  mouth(g,z,21.54,8.53);
  g.box(0,-31,-233,35,11,121,p.carbon,2);
  if(!s.skipGrip){
    g.plate([[-281,-29],[-228,-34],[-207,-48],[-203,-68],[-213,-71],[-220,-61],[-269,-44]],26,p.rubber,3.38);
    g.box(0,-37,-274,34,19,13,p.gray,3);
  }
  lamp(g,-31,6,-277);
  g.box(11,39,-244,36,8,91,p.carbon,2);
  pointer(g,13,49,-244);
  g.box(14,40,-171,14,5,36,p.rubber,1);
  sling(g,22,-14,-187,1,6.35);
}

function battleRifle(g,s,h,m){
  slidingButt(g,true,m,h);openGuard(g,s,h,m,19);
  const {muzzle:z,end}=s;
  g.cyl('z',0,0,(z+end)*.5,14.52,end-z,p.machined,18);
  g.cyl('z',0,0,end-24,19.5,34,p.carbon,18);
  g.cyl('z',0,0,end-47,16.82,8,p.bolt,17);
  for(let i=0;i<8;i++)g.cyl('z',0,0,end-61-i*5.4,15.83,3.29,p.blued,16);
  brake(g,z,17.1,72,1);
  bipod(g,end+29,-32,168);
  g.box(0,-35,-347,33,11,101,p.rubber,2);
  for(let i=0;i<8;i++)g.box(0,-41,-382+i*10,31,2.4,5.22,p.rib,.82);
  g.box(0,41,-247,31,9,58,p.blued,2);
  g.label(0,45.91,-247,28,9,15,p.ink,top);
  sling(g,29,5,end+34,-1,7);
}

// An integral pistol grip aperture, the magazine behind the trigger group
// and an elevated sight bridge give this one the short bullpup silhouette.
function bullpup(g,bolt,id,s,h,m){
  const upper=trim(0x414c49);
  const {front,end,muzzle:z}=s;
  g.plate([[front-12,18],[-110,29],[189,31],[250,23],[267,7],[278,-88],[248,-104],
    [207,-84],[183,-68],[99,-62],[70,-42],[24,-44],[4,-56],[-64,-57],[-111,-40],[front,-32]],50,m,4.25);
  g.plate([[-131,25],[-82,32],[177,33],[244,27],[250,8],[185,-8],[-64,-7],[-121,2]],48,upper,2.86);
  g.plate([[83,-29],[173,-28],[179,-64],[174,-76],[86,-74]],55,p.carbon,3.15);
  g.plate([[46,-35],[98,-34],[70,-58],[55,-92],[35,-137],[22,-140],[26,-121]],33,m,3.65);
  g.plate([[-113,-32],[-83,-43],[-84,-89],[-67,-128],[-7,-142],[51,-130],
    [54,-146],[-8,-156],[-74,-143],[-97,-104]],14,p.gray,2);
  g.box(0,29,176,55,18,151,p.rubber,6,[.038,0,0]);
  if(g.tier){
    g.under([0,29,176],[.038,0,0],b=>{
      b.box(0,9.28,-47,36,1.57,27,p.carbon,.61);
      b.label(0,10.11,-51,26,6.33,h.label(id),p.ink,top);
      b.label(0,10.14,-42,23,5.72,63,p.ink,top);
      for(const side of sides){
        b.box(19.87*side,8.79,-10,1.67,1.44,112,p.rib,.59);
        b.cyl('y',16*side,9.78,-62,1.63,1.22,p.machined,9);
        for(let j=0;j<6;j++)b.box(side*13,9.02,-23+j*9,11,1.21,2.21,p.rib,.56,[0,.245*side,0]);
      }
    });
  }
  seal(g,280,-37,54,131,-.037);
  for(const side of sides){
    g.plate([[174,-8],[243,-2],[263,-20],[266,-87],[216,-69],[194,-38]],3,upper,.96,side*25);
    g.plate([[194,-14],[235,-10],[245,-21],[248,-62],[220,-58],[200,-29]],1.57,p.edge,.44,side*27);
    for(let i=0;i<4;i++)g.box(side*28.54,-29-i*3,210+i*9,1.74,19,4.51,p.gray,.49,[.39,0,0]);
    h.screw(g,side,26,-29,61,5.1);
    h.screw(g,side,26,-30,-75,4.3);
    h.screw(g,side,27,-63,207,4.41);
    g.box(side*26,-32,128,4.83,19,58,p.blued,2.37);
    g.label(side*28.6,-32,128,47,8.6,14,p.ink,face(side));
    g.box(side*28.12,-57,128,4.37,11,68,p.gray,1.29);
    for(let j=0;j<6;j++)g.box(side*30.47,-57,147-j*7,1,7,2,p.carbon);
  }
  idPlate(g,s,id,25,-13,-35,h,70);
  charging(g,bolt,25,12,-66,91,-1,false);
  port(g,bolt,25,3,122,80);controls(g,25,-34,7,m,h);
  g.cyl('x',0,1,-123,9,59,p.blued,13);
  g.cyl('x',-31,1,-123,5.43,5,p.bolt,10);
  const mid=(front+end)*.5,len=front-end;
  shell(g,[[end,-1,22,22,.6],[end+11,-4,25,29],[end+28,-6,28,35],
    [-225,-4,29,33],[-173,-5,28,31],[front+12,-1,25,28]],m,.54);
  g.cyl('z',0,0,(front+z)*.5,12,front-z,p.blued,16);
  g.box(0,23,mid,38,15,len+12,p.blued,3.33);
  for(const side of sides){
    for(let i=0;i<6;i++){
      const at=end+29+i*26;
      g.box(side*26.86,6,at,2.8,15,13,p.slot,1.21,[.411,0,0]);
      g.box(side*27.15,-13,at+3,2.86,11,12,p.rubber,1.06,[.412,0,0]);
    }
    g.box(side*21.44,22,-231,7.95,12,111,p.gray,2.17);
    g.plate([[-224,23],[-207,42],[-160,49],[76,49],[90,29],[67,18],[37,23],[31,35],
      [-171,35],[-191,24]],6,p.blued,1.33,side*14);
    h.screw(g,side,18,37,68,4.29);
    h.screw(g,side,18,35,-202,3.83);
  }
  h.upperRail(g,-209,82,s.railY,24);
  rear(g,39,39,79,id,h,upper);
  g.box(0,27,-102,15,11,38,p.rubber,1.87);
  g.box(0,-36,-260,36,12,91,upper,2.71);
  if(!s.skipGrip)g.plate([[-286,-34],[-248,-41],[-226,-52],[-220,-67],[-232,-71],[-258,-52],[-285,-46]],27,p.rubber,2.9);
  g.cyl('z',0,0,end-15,18,32,p.blued,16);
  brake(g,z,15.25,56,2);
  h.foldingSight(g,end+18,28);
  sling(g,26,-62,240,-1,7.76);
}

function triad(g,s,h,m){
  const {front,end,muzzle:z}=s;
  // Hinged folding stock with an open lower triangle and exposed catches.
  g.box(0,-8,107,48,64,29,p.blued,4);
  g.cyl('y',-21,-9,108,9.78,68,p.carbon,12);
  for(let i=0;i<4;i++)g.cyl('y',-21,14-i*16,108,10.34,7,p.machined,12);
  g.tube([0,1,111],[0,3,276],14,p.blued,13);
  g.plate([[128,14],[152,22],[259,26],[277,12],[273,-12],[145,-16]],40,m,4);
  g.plate([[125,-15],[150,-15],[273,-85],[271,-101],[246,-96],[124,-35]],25,m,2.97);
  g.plate([[255,15],[277,23],[293,16],[292,-102],[262,-95],[247,-62],[238,-11]],39,m,3.75);
  g.box(0,23,206,41,8,109,p.rubber,3,[.026,0,0]);
  seal(g,300,-42,46,130,.008);
  sling(g,20,-34,284,-1,6.57);
  const mid=(front+end)*.5;
  g.cyl('z',0,0,(front+z)*.5,11,front-z,p.blued,15);
  shell(g,[[end,-4,19,23,.61],[end+11,-4,21,25],[mid,-3,25,29],
    [front-15,-2,29,34],[front,0,25,30,.73]],m,.59);
  for(let j=0;j<16;j++){
    const at=end+21+14.88*j,t=j/15;
    const w=21.2+7.13*t,y=-3.68+t*2;
    g.box(0,y-9,at,w*2+2,39+9*t,5.13,j%4?p.gray:p.carbon,2.32);
    if(g.tier)g.box(0,y-25-t*4,at,32,8,6,p.rib,1.56);
  }
  for(const side of sides){
    for(let j=0;j<8;j++){
      const at=end+30+j*28,x=side*(20.76+j*.91);
      g.cyl('x',x,8,at,7.71,3.18,p.blued,11);
      g.cyl('x',x+side*1.74,8,at,5.76,.78,p.slot,10);
    }
    g.plate([[-169,24],[-146,41],[65,42],[87,25],[73,20],[52,31],[-133,31],[-146,20]],9,p.blued,1.64,side*13);
    g.box(side*18.49,29,69,2.96,11,30,p.gray,.93);
    for(let j=0;j<3;j++)g.box(side*19.97,28,59+j*8,1.71,6.42,3,p.red,.42);
  }
  h.upperRail(g,-151,83,s.railY,21);
  g.box(0,37,-136,36,14,22,p.carbon,2);
  g.box(0,39,66,39,19,18,p.blued,2);
  g.label(0,39,75.39,29,6,44,p.ink);
  g.box(0,24,mid,21,8,front-end-31,p.gray,2);
  g.cyl('z',0,0,end-9,19,31,p.blued,17);
  frontPost(g,end-24,16,false);
  g.cyl('z',0,0,z+93,13.5,59,p.carbon,16);
  brake(g,z,15.76,58,2);
}

export function modern(id,{body:g,mag,bolt},s,h,m){
  if(id===17)bullpup(g,bolt,id,s,h,m);
  else{
    machined(g,bolt,id,s,h,m);
    if(id===16)carbine(g,s,h,m);
    if(id===18)triad(g,s,h,m);
    if(id===19)battleRifle(g,s,h,m);
  }
  boxMagazine(mag,s.mag,id,m);
}
export {openGuard,pointer};
