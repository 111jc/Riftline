import {paint,iron,surface,trim,rubber,cloth,glass,lit,HALF,PI,TAU,rad} from './op-geometry.js';

export const precision={
  20:{front:-173,hand:-321,end:-407,muzzle:-826,mag:-86,magY:-98,sight:91,lens:111,radius:28,adsZ:182,base:0x817963,scope:'marksman',action:'bolt',throw:103,hiltZ:58},
  21:{front:-139,hand:-282,end:-340,muzzle:-685,mag:-77,magY:-104,handY:-9,sight:78,lens:81,radius:21,adsZ:153,base:0x566757,scope:'marksman',action:'bolt',throw:84,hiltZ:47},
  22:{front:-204,hand:-353,end:-572,muzzle:-908,mag:-112,magY:-111,handY:-8,sight:105,lens:146,radius:32,adsZ:227,base:0xa9b2ac,scope:'marksman',action:'bolt',throw:121,hiltZ:72},
  23:{front:-229,hand:-366,end:-561,muzzle:-972,mag:-126,magY:-129,handY:-13,sight:109,lens:125,radius:28,adsZ:202,base:0x695e46,scope:'marksman',action:'normal',throw:97},
  24:{front:-158,hand:-304,end:-421,muzzle:-605,mag:-94,magY:-122,sight:84,lens:75,radius:23,adsZ:159,base:0x484f52,scope:'marksman',action:'normal',throw:48},
  25:{front:-152,hand:-256,end:-331,muzzle:-628,mag:-81,magY:-128,sight:88,lens:108,radius:24,adsZ:182,base:0x71654e,scope:'marksman',action:'normal',throw:57}
};
const sides=[-1,1],face=s=>[0,HALF*s,0],top=[-HALF,0,0];
const voidMat=surface(0x101315,.71,.09),dark=surface(0x1d2124,.45,.49);
const steel=iron(0x686e73),alloy=iron(0x3c4246),bright=iron(0xa5a99e);
const grip=rubber(0x292e2d),soft=rubber(0x3b4240),web=cloth(0x645e47);
const graphite=trim(0x3e4141),ivory=surface(0xd8d6bd,.54,.16);
const ochre=surface(0xe99838,.52,.19),red=surface(0xbf422c,.54,.14);
const oxidized=iron(0x97815d),blue=glass(0x104554),amber=glass(0x835426),mint=lit(0x69c5b1);
const opticGlass=[blue,amber,glass(0x314253),glass(0x382c4a),blue,amber];
const dim=[0x4a4d4b,0x38423d,0x6f7a7b,0x504736,0x303a3c,0x584e3d].map(trim);
const knots=(g,x,y,z,r,len,n,mat,depth=1.17)=>{
  for(let j=0;j<n;j++){
    const a=j/n*TAU;
    g.box(x+Math.cos(a)*r,y+Math.sin(a)*r,z,depth,Math.min(3.7,r*3.45/n),len,mat,0,[0,0,a]);
  }
};
function collar(g,z,r,width,m=dark){
  g.cyl('z',0,0,z,r,width,m,18);
  if(g.tier)g.ring(0,0,z+width*.39,r-.2,.74,steel,20,5);
}
function recoilPad(g,z,centre,height,width,h){
  g.box(0,centre,z,width,height,16,alloy,4,[.049,0,0]);
  g.box(0,centre,z+7,width+.8,height+2,16,grip,5,[.049,0,0]);
  const count=Math.floor((height-12)/8);
  for(let j=0;j<count;j++){
    const y=(j-.5*(count-1))*8;
    g.box(0,centre+y,z+15+y*.049,width-8,3.7,3.7,soft);
  }
  for(const s of sides){
    h.screw(g,s,width/2,centre-height*.31,z,3.7,.4);
    h.screw(g,s,width/2,centre+height*.32,z,3.7,.6);
  }
}
function stock(g,id,s,h,m,trimMat){
  if(id===21){
    // Lightweight, deep-combed field stock with a rounded wrist.
    g.plate([[24,11],[69,15],[91,3],[141,-11],[175,-6],[209,6],[299,1],[309,-9],
      [311,-119],[289,-128],[256,-117],[157,-78],[104,-66],[70,-81],[49,-142],[29,-139],[13,-85]],48,m,5);
    g.plate([[126,-21],[190,10],[275,12],[302,-1],[292,-23],[197,-29]],51,soft,4);
    for(const k of sides){
      g.plate([[77,-14],[125,-30],[89,-53],[68,-66],[62,-37]],3,trimMat,1,25*k);
      for(let j=0;j<8;j++)g.box(k*27,-28-2*j,85+j*3.9,1.4,22,1.8,grip,0,[.5,0,0]);
      g.cyl('x',25*k,-45,273,9,5,alloy);
      g.cyl('x',28*k,-45,273,5,2,voidMat);
      g.label(k*25,-53,210,41,9,12,ivory,face(k));
    }
    g.tube([0,-93,229],[0,-109,229],5,steel,9);
    g.ring(0,-116,229,11,2,dark,14,5,face(1));
    recoilPad(g,311,-63,131,50,h);
    return;
  }
  if(id===25){
    // A skeletonised thumbhole with a slung leather cheek rest.
    g.plate([[20,14],[93,11],[164,2],[306,-12],[303,-48],[241,-45],[153,-33],[72,-35],[58,-45],[40,-71]],43,m,4);
    g.plate([[273,-21],[308,-26],[315,-130],[274,-123],[262,-87]],45,m,4);
    g.plate([[51,-117],[76,-109],[171,-102],[267,-95],[295,-114],[224,-124],[65,-149],[26,-151]],34,m,3);
    g.plate([[73,-19],[108,-29],[84,-105],[64,-117],[48,-89]],37,trimMat,2);
    g.plate([[219,-33],[242,-35],[257,-98],[239,-103]],25,trimMat,2);
    g.box(0,8,223,54,29,136,grip,9,[.091,0,0]);
    g.box(0,19,222,47,13,115,web,5,[.091,0,0]);
    for(const z of [177,256]){
      g.box(0,3,z,57,45,13,soft,4);
      for(const k of sides)g.cyl('x',k*29,-5,z,4,2,steel,8);
    }
    for(const k of sides)h.screw(g,k,23,-75,286,5.2);
    recoilPad(g,315,-72,127,48,h);
    return;
  }
  if(id===23){
    // Broad buffer housing and the rear suspension link of the heavy rifle.
    g.box(0,-11,194,71,90,223,m,8);
    g.plate([[123,-47],[328,-35],[338,-130],[277,-130],[198,-76],[157,-75]],66,trimMat,4);
    g.box(0,34,217,75,23,196,grip,7);
    g.box(0,44,219,67,11,164,soft,4);
    for(const k of sides){
      g.box(35*k,-11,215,6,66,149,dark,3);
      g.box(38*k,-13,213,5,47,132,trimMat,2);
      g.box(41*k,-14,214,3,17,108,alloy,1);
      g.label(43*k,-14,212,81,11,12,ivory,face(k));
      for(const z of [146,284])h.screw(g,k,39,8,z,4);
      for(let j=0;j<5;j++)g.box(35*k,-82,267+12*j,5,31+j*2,6,voidMat,0,[.29,0,0]);
    }
    g.cyl('y',0,-144,256,9,62,alloy,12);
    g.cyl('y',0,-174,256,16,12,grip,12);
    recoilPad(g,346,-45,175,77,h);
    return;
  }
  if(id===24){
    g.cyl('z',0,-6,153,17,171,dark,16);
    collar(g,92,22,25);
    for(let j=0;j<6;j++)collar(g,105+j*8,18.5,3,alloy);
    g.plate([[135,9],[164,15],[286,17],[294,-104],[260,-113],[171,-51],[141,-31]],41,m,4);
    g.box(0,11,218,54,25,151,grip,7);
    g.box(0,-49,196,29,17,58,alloy,3,[.26,0,0]);
    for(const k of sides){
      g.plate([[181,-18],[273,-15],[273,-83],[222,-51]],3,voidMat,1,21*k);
      g.plate([[208,-27],[258,-24],[259,-63]],3,graphite,1,23*k);
      h.screw(g,k,23,-12,153,6);
      h.screw(g,k,22,-89,275,6);
    }
    recoilPad(g,300,-48,138,48,h);
    return;
  }
  const polar=id===22,tail=polar?369:343,join=polar?140:116;
  g.box(0,-8,join,53,67,39,trimMat,5);
  g.cyl('y',-22,-11,join,11,77,dark,14);
  for(const k of sides){
    h.screw(g,k,27,6,join+6,5.6);
    h.screw(g,k,27,-24,join+5,5.6);
  }
  // Separated upper and lower rails leave a real open triangle in profile.
  g.plate([[join+5,11],[tail-49,20],[tail-34,6],[tail-41,-20],[join+11,-24]],43,m,3);
  g.plate([[join+20,-18],[join+57,-22],[tail-58,-96],[tail-62,-119],[join+36,-57]],32,trimMat,3);
  g.plate([[tail-88,-11],[tail-36,-11],[tail-39,-120],[tail-65,-120],[tail-81,-74]],41,m,3);
  for(const offset of [-2,-93])g.cyl('z',0,offset,tail-17,10,44,steel,12);
  for(const offset of [-2,-93])for(let i=0;i<4;i++)g.cyl('z',0,offset,tail-26+i*5,11,2,alloy,10);
  for(let j=0;j<2;j++)g.cyl('y',0,21,join+65+j*86,7,42,steel,12);
  g.box(0,36,join+105,58,17,149,m,5);
  g.box(0,45,join+105,54,13,145,grip,6);
  for(const k of sides){
    h.screw(g,k,22,-3,join+59,5);
    h.screw(g,k,22,-14,tail-62,5);
    h.screw(g,k,22,-96,tail-63,5);
    g.cyl('x',k*22,-41,tail-67,12,6,dark,12);
    g.cyl('x',k*26,-41,tail-67,5,3,alloy,10);
    g.label(k*22,1,join+104,51,7,52,ivory,face(k));
    if(polar){
      g.tube([k*17,-17,join+125],[k*17,-86,tail-62],6,alloy,9);
      g.box(k*22,-67,tail-61,5,12,23,ochre);
    }
  }
  recoilPad(g,tail,-47,169,55,h);
}

function receiver(g,bolt,id,s,h,m,trimMat){
  const manual=s.action==='bolt',heavy=id===23,polar=id===22,short=id===21;
  const w=heavy?38:polar?32:short?24:27;
  const roof=heavy?39:polar?34:short?24:29;
  const tail=heavy?118:polar?139:short?68:100;
  const a=s.front,mid=(a+tail)*.5;
  const start=s.mag-(heavy?62:polar?56:48);
  const stop=s.mag+(heavy?58:49);
  g.plate([[a,6],[tail,6],[tail,-28],[54,-34],[41,-48],[-35,-49],[stop,-63],
    [start,-71],[a,-46]],w*2-4,m,3);
  g.plate([[start,-25],[stop,-25],[stop,-62],[start,-69]],w*2+3,trimMat,2);
  if(manual){
    // Exposed bolt moves in a channel with separate front and rear bridges.
    g.cyl('z',0,0,a+48,23,104,alloy,18);
    g.cyl('z',0,0,tail-31,24,79,dark,18);
    g.box(0,roof-5,mid,38,14,tail-a-10,graphite,3);
    g.box(-17,5,mid,16,36,tail-a-14,alloy,4);
    g.box(4,4,-39,25,31,149,voidMat,4);
    bolt.cyl('z',0,0,-18,18,2*(s.hiltZ+19),steel,20);
    bolt.cyl('z',0,0,s.hiltZ+13,19,31,alloy,18);
    bolt.cyl('z',0,0,s.hiltZ+31,12,12,dark,12);
    bolt.cyl('z',0,0,s.hiltZ+38,5,4,red,10);
    bolt.cyl('x',22,0,s.hiltZ,10,27,alloy,10);
    bolt.tube([26,0,s.hiltZ],[61,-31,s.hiltZ+4],8,steel,12,6);
    bolt.ball(62,-31,s.hiltZ+4,14,15,15,grip,14,10);
    for(let j=0;j<4;j++)bolt.ring(62,-31,s.hiltZ-2+j*4,13.1,.95,alloy,14,5);
    if(polar)bolt.cyl('x',76,-31,s.hiltZ+4,6,4,ochre,10);
  }else{
    g.plate([[a,roof-8],[a+16,roof],[tail-18,roof],[tail,roof-9],[tail,-17],[a,-16]],2*w,m,4);
    g.box(0,roof-2,mid,2*w-4,10,tail-a-5,trimMat,2);
    g.box(w,7,s.mag,3,26,113,voidMat,1);
    bolt.box(w+1,7,s.mag,4,21,96,steel,1);
    bolt.box(w+3,6,s.mag+11,3,16,53,alloy,1);
    bolt.cyl('x',w+13,2,-21,6,34,alloy,10);
    bolt.box(w+29,2,-23,13,13,31,grip,3);
    g.box(-w,8,23,4,13,104,dark,1.6);
    g.box(-w-2,8,24,2,6,86,alloy);
  }
  h.upperRail(g,a+6,tail-12,roof+6,22);
  for(const k of sides){
    g.box(k*(w-.85),-15,mid,4,12,tail-a-23,dark,1.85);
    g.box(k*w,-10,mid,2,2,tail-a-47,steel);
    for(const at of [a+22,tail-23])h.screw(g,k,w+2,-15,at,4.5);
    g.box(k*(w+1),-41,s.mag,4,25,stop-start-15,graphite,1.88);
    g.label(k*(w+3.3),-38,s.mag,55,13,64+id,ivory,face(k));
    g.label(k*(w+3.3),-48,s.mag,43,6,100+id-20,ivory,face(k));
    g.box(k*w,-32,-32,7,15,22,alloy,2);
    for(let j=0;j<4;j++)g.box(k*(w+4),-32,-39+j*4,1,11,1.48,steel);
    g.cyl('x',k*w,-28,20,8,6,dark,10);
    g.box(k*(w+3),-29,27,3,6,22,steel,1.2,[-.12,0,0]);
    g.cyl('x',k*(w+1),-23,32,2,2,red,8);
    g.label(k*(w+1),-32,59,27,5,16,ivory,face(k));
    if(g.tier){
      g.label(k*(w+2),-14,a+66,53,6,117,ivory,face(k));
      for(let j=0;j<5;j++)g.box(k*(w-1),-24,a+14+j*7,3,8,3,alloy,0,[.33,0,0]);
      g.box(k*(w+1),-58,s.mag,4,5,stop-start-8,dark);
    }
  }
}

function magazine(g,id,s,m){
  const heavy=id===23,polar=id===22,d=heavy?103:polar?97:id===25?59:79;
  const width=heavy?54:polar?43:38,h=[111,145,126,198,168,164][id-20],curve=id===25?-29:id===24?-13:0;
  const z=s.mag;
  g.plate([[z-d/2,-38],[z+d/2,-38],[z+d/2,-85],[z+d/2+curve,-h],[z-d/2+curve,-h+4],[z-d/2,-85]],width,alloy,2.6);
  g.box(0,-h+3,z+curve,width+6,13,d+6,dark,2,[.048,0,0]);
  for(const k of sides){
    const x=k*width*.5,theta=-Math.atan2(curve,h-75);
    for(let i=-1;i<=1;i++){
      g.box(x,-(h+64)*.5,z+curve*.49+i*d*.255,3,h-81,d*.106,voidMat,1,[theta,0,0]);
      g.box(x+1.18*k,-(h+64)*.5,z+curve*.49+i*d*.255-2,1,h-87,1.2,steel,0,[theta,0,0]);
    }
    if(id===24||id===25){
      g.box(x,-h+23,z+curve,3,17,d-5,dark,1,[.07,0,0]);
      g.label(x+k*1.7,-h+24,z+curve,41,8,54,ivory,face(k));
    }
    if(heavy)g.box(x,-h+27,z,6,16,d,m,2);
  }
}
function bipod(g,id,s,h,m){
  const p=s.end+43,heavy=id===23,r=heavy?12:8.1,spread=heavy?47:32;
  const y=id===22?-49:heavy?-54:-41,extent=heavy?276:228;
  g.box(0,y+4,p,60,21,45,alloy,3);
  g.box(0,y+13,p+16,41,15,47,dark,2);
  g.cyl('x',0,y,p,14,spread*2+9,dark,14);
  for(const k of sides){
    const x=spread*k;
    h.screw(g,k,spread+5,y,p,8.4,1.37);
    g.tube([x,y,p],[x*1.18,y-27,p-extent*.67],r+2,alloy,12,r);
    g.tube([x*1.14,y-22,p-extent*.55],[x*1.28,y-34,p-extent],r*.74,steel,12);
    g.tube([x*.67,y+7,p+36],[x*1.12,y-20,p-extent*.48],4.3,dark,8);
    g.box(x,y-5,p-24,2*r+4,21,35,m,3,[.16,0,0]);
    for(let j=0;j<(g.tier?8:4);j++)g.cyl('z',x*1.19,y-26.8,p-extent*.66-j*3.86,r+.64,2.3,dark,12);
    g.cyl('z',x*1.26,y-33,p-extent+6,r+4,27,grip,12);
    g.box(x*1.27,y-33,p-extent-11,27,31,10,soft,2.85,[.01,k*.13,0]);
  }
}
function barrel(g,id,s,h,m,t){
  const {muzzle:tip,front,end}=s;
  const heavy=id===23,polar=id===22,field=id===21,compact=id===24,silent=id===25;
  const mid=(front+end)/2,L=front-end;
  const radius=heavy?23:polar?19:compact?12.5:field?14:16;
  g.cyl('z',0,0,(front+tip)*.5,radius,front-tip,alloy,20,radius+2.2);
  if(field){
    // Tapered sporting forend, with its own sling post and stippled inset.
    g.plate([[front,4],[end+21,5],[end+4,0],[end-1,-21],[end+14,-39],[front+5,-55]],50,m,5);
    g.plate([[front,-28],[end+27,-24],[end+33,-42],[front,-52]],42,grip,3);
    for(const k of sides){
      g.plate([[front-9,-17],[end+21,-13],[end+32,-28],[front-36,-37]],2,t,.7,k*25);
      for(let j=0;j<14;j++)g.box(k*26.1,-23,end+37+j*10,.92,12,1.58,dark,0,[.48,0,0]);
      h.screw(g,k,26,-11,front-10,4.1);
    }
    g.cyl('y',0,-44,end+34,6,18,steel,10);
    g.ring(0,-57,end+34,10.7,1.98,alloy,15,5,face(1));
    collar(g,end-5,18.5,10);
  }else if(silent){
    g.plate([[front,12],[end+15,13],[end,-4],[end+7,-35],[front-3,-43]],52,m,5);
    for(const k of sides){
      for(let j=0;j<6;j++)g.box(k*26,-1,end+22+j*24,3,16,11,dark,1.25,[.28,0,0]);
      g.box(k*26,-23,mid,5,14,150,grip,1.6);
      for(let j=0;j<17;j++)g.box(k*29,-23,end+23+j*8,2.5,17,3.3,soft);
    }
    g.cyl('z',0,0,(tip+end)/2,24,end-tip,alloy,26);
    collar(g,end-4,27.2,31);
    collar(g,tip+18,25,34);
    g.cyl('z',0,0,tip+147,25.64,186,web,20);
    for(let j=0;j<3;j++){
      const pos=tip+77+74*j;
      g.cyl('z',0,0,pos,27.1,16,grip,20);
      g.box(-26,1,pos,6,16,16,dark,1);
      h.screw(g,-1,29,1,pos,3.2);
      g.ring(0,0,pos-7,27,.59,alloy,18,5);
    }
    g.hose([[-19,18,tip+62],[-20,18,tip+130],[-21,17,tip+230]],2.4,soft,6);
    g.seam([[-19,20,tip+63],[-20,20,tip+136],[-21,18,tip+227]],ivory,.55,5.3);
    g.label(-26.2,0,tip+116,45,10,20,ivory,face(-1));
  }else{
    const w=heavy?37:polar?33:27,roof=heavy?33:polar?32:compact?27:15;
    const bottom=heavy?-44:polar?-43:compact?-31:-39;
    if(id===20){
      g.plate([[front,8],[end+18,7],[end-4,-12],[end+17,bottom],[front,bottom]],2*w,m,4);
      for(let k=0;k<6;k++)g.box(0,-2,end+24+k*35,57,14,20,t,2,[.23,0,0]);
      g.box(0,-35,mid,47,12,L-31,dark,2);
      g.tube([0,20,end-4],[0,22,tip+87],2.9,steel,7);
      g.box(0,21,(tip+end+85)/2,17,2.3,end-tip-86,grip);
    }else{
      g.plate([[front,roof],[end+18,roof],[end,roof-13],[end,0],[end+27,bottom],[front,bottom]],
        w*2-3,m,4);
      g.box(0,roof-3,mid,42,9,L-13,t,2);
      h.upperRail(g,end+13,front-3,roof+6);
      g.box(0,bottom+2,mid,41,8,L-22,t,2);
    }
    for(const k of sides){
      if(heavy){
        g.box(k*36,0,mid,5,65,L-37,graphite,2);
        for(let j=0;j<7;j++){
          const z=end+35+j*43;
          for(const y of [-16,15]){
            g.cyl('x',k*39,y,z,12.5,3.8,alloy,12);
            g.cyl('x',k*41,y,z,9.5,1.25,voidMat,12);
          }
        }
        g.box(k*39,-34,mid,6,11,L-36,dark,1.6);
      }else if(polar){
        // Tapered struts surround the individual recessed triangular openings.
        g.box(k*31,-1,mid,5,42,L-21,t,1.4);
        for(let j=0;j<8;j++){
          const z=end+14+j*43;
          const side=j%2===0?1:-1;
          g.plate([[z,17*side],[z+35,17*side],[z+18,-16*side]],2,voidMat,.7,k*34);
          g.box(k*33.4,22,z+17,2.2,3.8,32,alloy);
        }
        g.box(k*32,-26,mid,7,12,L-32,dark,1);
        for(let j=0;j<10;j++)g.box(k*36,-26,end+28+j*34,3,8,19,steel);
      }else{
        const count=compact?7:6;
        for(let j=0;j<count;j++){
          const z=end+13+(j+.5)*(L-25)/count;
          const y=compact?5:-12;
          g.box(k*w,y,z,3,14,23,dark,1.36);
          g.box(k*(w+1.5),y,z,1.76,10,19,voidMat,.84);
          if(compact)g.box(k*w,19,z,3,7,22,t,.85);
          h.screw(g,k,w-1,-25,z,2.25);
        }
      }
      for(const z of [front-12,end+17])h.screw(g,k,w+1,0,z,4.6);
    }
    if(compact){
      if(!s.skipGrip)g.plate([[end+67,-33],[end+140,-33],[end+157,-71],[end+133,-79],[end+112,-50],[end+67,-46]],29,grip,2.6);
      g.box(-31,9,end+59,13,26,52,dark,3);
      g.cyl('z',-37,9,end+36,13,77,alloy,14);
      g.cyl('z',-37,9,end+1,14,17,dark,16);
      g.cyl('z',-37,9,end-8,10.3,2,blue,16);
      g.box(0,40,end+97,37,12,79,t,3);
      g.label(0,46.7,end+92,38,15,20,ochre,top);
    }
    if(heavy){
      g.cyl('x',0,22,front-11,16,104,alloy,14);
      g.tube([45,24,front-11],[59,99,front-30],10,steel,10);
      g.tube([59,99,front-30],[59,99,front-171],14,grip,14);
      for(let i=0;i<11;i++)g.cyl('z',59,99,front-41-i*11,15,4,dark,12);
    }
    collar(g,end-6,radius+8,24,dark);
    collar(g,end-22,radius+4,9,steel);
    if(!compact)bipod(g,id,s,h,m);
  }
  if(!silent){
    // Long, longitudinal flutes catch highlights as the barrel turns.
    const d=end-tip-(heavy?154:118);
    if(d>22){
      for(let i=0;i<9;i++){
        const a=i/9*TAU,r=radius+.6;
        g.box(Math.cos(a)*r,Math.sin(a)*r,end-d/2-33,2,3.6,d,dark,0,[0,0,a]);
      }
    }
    if(heavy){
      collar(g,tip+112,32,37);collar(g,tip+86,29,19,steel);
      // Multi-chamber brake with genuine open gaps between the transverse vanes.
      for(let j=0;j<4;j++)g.box(0,0,tip+8+j*24,88-j*5,59,11,dark,3,[0,0,0]);
      for(const k of sides)g.box(0,k*25,tip+44,64,9,84,alloy,2.3);
      g.cyl('z',0,0,tip+42,18,82,voidMat,16);
    }else if(polar){
      collar(g,tip+61,24,118,dark);
      collar(g,tip+12,27,20,alloy);
      collar(g,tip+107,26,12,steel);
      knots(g,0,0,tip+81,24,26,24,graphite);
      for(let j=0;j<3;j++)for(let k=0;k<8;k++){
        const a=k*TAU/8;
        g.box(Math.cos(a)*24,Math.sin(a)*24,tip+28+j*12,2,6,7,voidMat,0,[0,0,a]);
      }
      g.ring(0,0,tip+17,27,.74,ochre,24,5);
    }else if(id===20){
      collar(g,tip+84,21,19,dark);
      collar(g,tip+72,20,8,steel);
      g.box(0,0,tip+37,49,41,68,alloy,6);
      for(const k of sides)for(let j=0;j<4;j++){
        g.box(k*24.6,0,tip+15+j*14,2,26,8,voidMat,.7,[-.27,0,0]);
        g.box(k*9,20.8,tip+15+j*14,11,1.3,8,dark);
      }
    }else{
      collar(g,tip+33,field?16:19,64,dark);
      collar(g,tip+63,field?17:20,9,alloy);
      for(let i=0;i<7;i++){
        const a=i*TAU/7,r=field?16:19;
        g.box(r*Math.cos(a),r*Math.sin(a),tip+25,1.8,6,34,voidMat,0,[0,0,a]);
      }
    }
  }
  const bore=heavy?14:polar?10:8;
  g.cyl('z',0,0,tip+1,heavy?24:14,4,dark,20);
  g.cyl('z',0,0,tip-.88,bore,1.7,voidMat,20);
  g.ring(0,0,tip-.48,bore+.45,1,steel,20,5);
}

function glassAssembly(g,id,s,h,m,t){
  const k=id-20,zoomRadius=[36,24,43,36,22,27][k];
  const {lens:z,sight:y,radius:r}=s;
  const total=[357,235,409,348,209,256][k],tip=z-total;
  const bodyR=[18,15,21,21,16,17][k],tower=[-49,-32,-61,-42,-23,-17][k];
  const railY=[35,30,40,45,35,35][k];
  const glassTint=opticGlass[k];
  const zoomRing=z-(id===24?31:id===25?54:68);
  const knurled=id===22||id===20;
  // Clamped rings, machine screws and corresponding cross-bolts, mechanically
  // separated from both the receiver and the reciprocating bolt.
  const spread=[61,42,68,66,36,45][k];
  for(const sign of sides){
    const at=tower+sign*spread;
    g.box(0,railY+6,at,45,14,34,dark,2);
    g.box(0,(y+railY)*.5-3,at,31,y-railY-17,25,t,3);
    g.cyl('x',0,railY+7,at,5.3,56,steel,12);
    g.cyl('x',-29,railY+7,at,6,9,alloy,8);
    g.cyl('z',0,y,at,bodyR+5.6,25,dark,20);
    g.ring(0,y,at+11,bodyR+4.6,1.1,steel,20,5);
    for(const side of sides){
      const x=side*(bodyR+2.2);
      g.box(x,y,at,12,12,28,alloy,1.9);
      for(const offset of [-7,7]){
        g.cyl('y',x,y+7,at+offset,3.6,5,steel,8);
        if(g.tier)g.cyl('y',x,y+9.88,at+offset,2.3,1.5,voidMat,6);
      }
    }
  }
  const nose=id===22?91:id===24?21:46;
  const flare=id===24?29:58;
  g.cyl('z',0,y,(z+tip)*.5,bodyR,total-6,dark,24);
  g.cyl('z',0,y,tip+nose+flare*.5,zoomRadius,flare,alloy,24,bodyR);
  g.cyl('z',0,y,tip+nose*.5,zoomRadius,nose,dark,28);
  g.cyl('z',0,y,tip+1,zoomRadius-3,4,glassTint,26);
  g.lens(0,y,tip-1.14,zoomRadius-3.4,glassTint,[0,PI,0]);
  g.ring(0,y,tip,zoomRadius-1,2.1,grip,26,6);
  g.ring(0,y,tip+8,zoomRadius,1.22,alloy,26,5);
  g.ring(0,y,tip+13,zoomRadius,.69,steel,26,5);
  if(id===23){
    // Perforated anti-glare screen in front of the objective glass.
    for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
      const x=i*8,z1=j*9+(i&1)*4.5;
      if(Math.hypot(x,z1)>29)continue;
      g.ring(x,y+z1,tip-2.3,4.9,.68,grip,6,4);
    }
  }
  const flareR=r+5.5;
  g.cyl('z',0,y,zoomRing-16,bodyR,34,alloy,24,flareR);
  g.cyl('z',0,y,(zoomRing+z)/2,flareR,z-zoomRing,dark,28);
  g.cyl('z',0,y,zoomRing+5,flareR+2,14,t,26);
  knots(g,0,y,zoomRing+5,flareR+2.1,11,28,alloy);
  g.ring(0,y,zoomRing+13,flareR+.4,1.02,steel,28,5);
  g.ring(0,y,z-13,flareR+.1,1.2,alloy,28,5);
  g.cyl('z',0,y,z-8,flareR+1.7,13,grip,28);
  g.cyl('z',0,y,z-1.2,r+1.1,1.8,voidMat,32);
  g.lens(0,y,z+.14,r-.292,glassTint);
  g.ring(0,y,z+.2,r+1.1,1.6,voidMat,32,6);
  g.ring(0,y,z+.3,r+4.4,2.79,soft,32,6);
  if(id===25){
    for(let i=0;i<4;i++)g.ring(0,y,z-6-i*8,flareR+1.2,2.8,grip,24,6);
  }else knots(g,0,y,z-7,flareR+1.7,10,32,soft);
  if(id!==24){
    g.label(0,y+flareR+.26,zoomRing+27,29,8,94+k,ivory,top);
    g.label(-flareR-.35,y,zoomRing+28,24,7,106,ivory,face(-1));
    g.box(-.6*flareR,y+.88*flareR,zoomRing+6,12,24,10,alloy,2,[0,0,.64]);
  }
  if(g.tier){
    for(let i=0;i<36;i++){
      const a=i*TAU/36;
      const r0=flareR+.17;
      g.box(Math.cos(a)*r0,y+Math.sin(a)*r0,zoomRing+17,1.14,i%4===0?1.82:.91,i%4===0?6:3.43,
        i===12?ochre:ivory,0,[0,0,a]);
    }
    for(let j=0;j<3;j++)g.ring(0,y,zoomRing-8-j*5,flareR-2-j*1.75,.88,dark,24,5);
  }
  // Large exposed turrets on the bolt actions, low capped adjustments on DMRs.
  const dialR=knurled?18.4:id===23?18:13;
  const height=knurled?28:19;
  g.cyl('z',0,y,tower,bodyR+4,47,graphite,22);
  h.dial(g,0,y+bodyR+height*.52,tower,dialR,height,alloy);
  h.dial(g,-bodyR-7,y,tower,dialR-1.2,17,dark,[0,0,HALF]);
  h.dial(g,bodyR+6,y,tower,dialR-2,16,alloy,[0,0,-HALF]);
  if(knurled||id===23){
    g.cyl('y',0,y+bodyR+9,tower,dialR+1.4,7,dark,20);
    g.cyl('y',0,y+bodyR+5,tower,dialR+1.1,2.1,id===22?ochre:steel,22);
    g.label(-bodyR-17.3,y-4,tower,18,6,107,ivory,[0,-HALF,0]);
    for(let j=0;j<24;j++){
      const a=TAU*j/24;
      g.box(Math.cos(a)*(dialR+1.5),y+bodyR+9,tower+Math.sin(a)*(dialR+1.5),.93,j%4===0?6:3,1.1,ivory,0,[0,-a,0]);
    }
    // Bubble level offset to the left of the rear ring.
    const at=tower+spread;
    g.box(-32,y-5,at,31,15,16,alloy,2);
    g.box(-34,y-5,at+8,23,9,3,voidMat,1.3);
    g.cyl('x',-34,y-5,at+9,3.1,21,glass(0x6a8639),10);
    g.ball(-34,y-5,at+11,3.6,2.43,1.66,lit(0x9bac58),8,5);
    for(const side of sides)g.box(-34+side*4.5,y-5,at+12,1,7,1,dark);
  }
  if(id===22){
    // Cantilevered measurement module, display, selector buttons and cable.
    const at=-132;
    g.box(-41,y-9,at,47,42,91,graphite,4);
    g.box(-48,y+2,at,37,27,97,dark,3);
    g.box(-49,y+4,at+49,34,21,4,alloy,1.7);
    g.box(-49,y+4,at+51,29,16,2,voidMat,.96);
    g.label(-49,y+5,at+52.5,23,9,112,mint);
    g.cyl('z',-46,y+4,at-50,15,12,alloy,16);
    g.cyl('z',-46,y+4,at-57,11,3,blue,14);
    for(let j=0;j<3;j++)g.cyl('x',-68,y+4,at+5+14*j,4.5,4,j===0?ochre:alloy,8);
    g.hose([[-36,y-21,at+32],[-48,y-28,at+54],[-46,y-23,at+81],[-27,y-6,at+88]],2.7,grip,6);
    g.label(-65.31,y-16,at,49,8,109,ivory,face(-1));
  }
  if(id===24){
    // Backup miniature open sight on top of the compact prism.
    g.box(0,y+30,-64,36,9,43,t,2);
    for(const k of sides){
      g.box(14*k,y+44,-69,4,25,12,dark,1.18);
      g.cyl('x',18*k,y+34,-67,4,6,steel,8);
    }
    g.box(0,y+56,-69,31,4,12,dark,1.23);
    g.box(0,y+35,-55,23,6,16,grip,1.8);
    g.cyl('z',0,y+38,-50,1.44,6,lit(0xd14122),8);
  }
  if(id===25){
    g.box(-18,53,-59,23,35,99,graphite,4);
    g.cyl('z',-30,60,-58,9,66,alloy,12);
    g.label(-39.5,59,-61,29,6,54,ivory,face(-1));
  }
}

export function makePrecision(id,{body,mag,bolt,optic},s,h){
  const m=paint(s.base),trimMat=dim[id-20];
  h.grip(body,2,m);stock(body,id,s,h,m,trimMat);
  receiver(body,bolt,id,s,h,m,trimMat);
  magazine(mag,id,s,m);
  barrel(body,id,s,h,m,trimMat);
  glassAssembly(optic,id,s,h,m,trimMat);
}
