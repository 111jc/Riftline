import * as T from 'three';
import {Batch, HALF, PI, TAU, rad, surface, tone, paint, iron, trim, rubber, lit, glass} from './op-geometry.js';
import {finish} from './op-finish.js';
import {gearTier,linkTier} from './op-quality.js';
import {extras} from './arsenal.js';
import {sidearms,makeSidearm} from './op-sidearms.js';
import {longarms,makeLongarm} from './op-longarms.js';
import {precision,makePrecision} from './op-precision.js';
import {expansion,makeExpansion} from './op-longarms-expansion.js';
import {seriesSpecs,makeSeries} from './op-series.js';
import {normalizeAttachments} from './attachments.js';
import {fitAccessories} from './op-accessories.js';
import {fourFinish} from './op-m4.js';
import {bindCoat,releaseCoatMaps} from './op-model-coat.js';
import {archiveSpecs,hasArchiveModel,drawArchiveGun} from './op-gunwork.js';

// Offsets locate the moving muzzle, support hand, magazine catch and sight.
// The trigger axis is z=0, with the muzzle pointing down the negative Z axis.
export const weapons=[
  {name:'AR-31',front:-172,hand:-302,end:-443,muzzle:-579,mag:-92,sight:79,lens:-29,radius:19,adsZ:251,base:0x6c6959},
  {name:'V9',front:-137,hand:-218,end:-282,muzzle:-437,mag:-75,sight:71,lens:-27,radius:17,adsZ:222,base:0x454e55},
  {name:'MR-72',front:-207,hand:-323,end:-486,muzzle:-754,mag:-105,sight:85,lens:136,radius:25,adsZ:202,base:0x777a5a},
  {name:'S12',front:-157,hand:-300,end:-437,muzzle:-672,mag:-110,sight:62,lens:11,radius:16,adsZ:235,base:0x725343},
  {name:'LMG-6',front:-188,hand:-337,end:-463,muzzle:-654,mag:-105,sight:92,lens:23,radius:22,adsZ:264,base:0x77715a},
  {name:'P17',front:-137,hand:-10,end:-137,muzzle:-143,mag:31,sight:47,lens:49,radius:13,adsZ:282,base:0x4b5051}
];
const newModels={...sidearms,...longarms,...precision,...expansion,...seriesSpecs};
weapons.forEach((s,i)=>Object.assign(s,archiveSpecs[i]||{},{
  id:i,proto:i,scope:['reflex','tube','marksman','reflex','tube','reflex'][i],
  action:i===3?'pump':'normal',capacity:[30,40,12,8,80,17][i],rpm:[720,980,220,80,640,430][i]
}));
for(const d of extras){
  const model={...newModels[d.id],...archiveSpecs[d.id]};
  weapons[d.id]={...model,name:d.name,proto:d.base,id:d.id,rpm:d.rpm,zoom:d.zoom,capacity:d.mag,
    action:model.fixedBolt?'fixed':d.bolt?'bolt':d.revolver?'revolver':model.action||'normal',
    quiet:d.quiet,integral:d.integral,heavy:d.heavy,burst:d.burst,kick:d.kick,bolt:d.bolt,launcher:d.launcher,history:d.history};
}
// The rotary gun's dorsal handle is for carrying. Its offset support grip
// is bolted to the stationary receiver, clear of the revolving shroud.
Object.assign(weapons[111],{handX:-158,handY:-8,hand:-283,rotorY:1,bores:6});

const black=surface(0x202528,.46,.34);
const gun=surface(0x393e42,.37,.59);
const slide=surface(0x4c5052,.4,.64);
const steel=iron(0x7c858b);
const bore=surface(0x101417,.81,.1);
const pad=rubber(0x2a3031);
const rubber2=rubber(0x3b4041);
const white=surface(0xd4d3bf,.58,.13);
const markings=surface(0xadad9d,.52,.11);
const warning=surface(0xf0b755,.48,.19);
const red=surface(0xd84132,.52,.1);
const accent=trim(0x454949);
const brass=iron(0xb18b4b);
const copper=iron(0x9a5532);
const blacktip=iron(0x2a2a26);
const optic=glass(0x225663);
const sides=[-1,1];
const onTop=[-HALF,0,0];
const inX=[0,HALF,0];
const inY=[HALF,0,0];
const face=side=>[0,HALF*side,0];

function screw(g,side,x,y,z,r=3,dir=0){
  const a=x*side;
  g.cyl('x',a,y,z,r+.45,1.4,bore,10);
  g.cyl('x',a+side*.64,y,z,r,1.6,slide,10);
  g.cyl('x',a+side*1.51,y,z,r*.55,.34,bore,6);
  if(r>3.4)g.box(a+side*1.71,y,z,.45,.85,r*1.4,steel,0,[dir,0,0]);
}
function upperRail(g,start,end,y,width=21,thick=4,material=gun){
  const len=end-start;
  g.box(0,y-2.5,(start+end)/2,width-3,5,len,black,.9);
  const count=Math.floor(len/10);
  for(let i=0;i<count;i++){
    const p=start+len*(i+.5)/count;
    g.box(0,y+.2,p,width,thick,5.8,material);
    if(i%4===1&&width>=20)g.box(0,y+.29+thick/2,p,4,.18,1.5,markings);
  }
}
function muzzle(g,index){
  const {muzzle:z,end}=weapons[index];
  const wide=index===4,r=wide?14:12;
  g.cyl('z',0,0,(end+z)/2,r,end-z,gun,16);
  g.cyl('z',0,0,end-9,r+7,17,black,16);
  g.cyl('z',0,0,end-18,r+3,6,slide,16);
  g.cyl('z',0,0,end-23,r+4,4,black,16);
  if(index===1){
    g.cyl('z',0,0,z+74,21,145,gun,24);
    g.cyl('z',0,0,z+115,22,51,accent,24);
    g.cyl('z',0,0,z+15,22,21,black,24);
    for(let i=0;i<4;i++)g.ring(0,0,z+94+i*5,22,.8,slide,24,4);
    for(let i=0;i<16;i++){
      const a=TAU*i/16;
      g.box(Math.cos(a)*20.7,Math.sin(a)*20.7,z+55,1.5,4,51,black,0,[0,0,a]);
    }
  } else {
    g.cyl('z',0,0,z+62,14,11,steel,12);
    g.cyl('z',0,0,z+56,16,8,black,12);
    if(index===2){
      g.box(0,0,z+30,42,35,58,gun,4);
      for(let i=0;i<3;i++)for(const s of sides){
        g.box(21*s,0,z+12+i*16,.9,21,9,bore,0,[rad(-14),0,0]);
        g.box(7*s,17.5,z+12+i*16,7,.7,5,black);
      }
    }else{
      g.cyl('z',0,0,z+29,15,54,black,16);
      for(let i=0;i<6;i++){
        const a=TAU*i/6;
        for(let j=0;j<3;j++){
          const v=a+.02*j;
          g.box(15*Math.cos(v),15*Math.sin(v),z+10+13*j,1.05,7,8,bore,0,[0,0,v]);
        }
      }
      g.cyl('z',0,0,z+9,15.8,4,slide,16);
    }
  }
  g.cyl('z',0,0,z+2,index===1?17:14,4,black,20);
  g.cyl('z',0,0,z,8.5,1,bore,16);
  g.ring(0,0,z+.1,8.8,.8,steel,16,5);
}
function foldingSight(g,z,y=32){
  g.box(0,y+3,z,26,10,21,black,1.6);
  g.box(0,y+7,z-11,17,7,12,gun,.9);
  g.cyl('x',0,y+9,z,5,27,slide,10);
  for(const s of sides){
    g.cyl('x',s*14,y+9,z,3,2,bore,8);
    g.box(s*7,y+12,z+14,5,9,35,black,1.5);
  }
  g.box(0,y+11,z+28,17,7,7,gun,1);
  g.box(0,y+15,z+26,2,3,11,markings);
}
function stock(g,index,m){
  // Long arms use a split cheek comb and toe with a separate pad and cast latch.
  const v=index===1,dmr=index===2,lmg=index===4,pump=index===3;
  const end=v?259:dmr?343:pump?304:310;
  const at=v?81:dmr?118:93;
  if(v){
    g.box(0,-7,87,48,58,23,accent,3);
    g.cyl('y',-19,-6,89,9,56,black,12);
    g.tube([0,2,95],[0,4,220],15,gun,12);
    g.tube([0,-26,95],[0,-83,231],9,gun,10);
    g.box(0,5,163,34,28,112,m,5);
    g.box(0,17,166,32,6,104,rubber2,3);
    g.plate([[207,13],[231,21],[246,18],[247,-107],[232,-112],[218,-98],[218,-37],[205,-10]],38,black,3);
  }else if(pump){
    g.plate([[66,21],[99,13],[132,-7],[164,-12],[212,1],[282,-8],[291,-118],[239,-117],[113,-62],[94,-32],[72,-23]],44,m,6);
    g.plate([[140,-12],[216,6],[281,-5],[282,-24],[195,-35],[137,-32]],47,pad,3);
    for(const s of sides){
      g.plate([[174,-38],[252,-30],[259,-87],[218,-88],[165,-63]],1,accent,.3,25*s);
      for(let i=0;i<8;i++)g.box(25.6*s,-48-i*3,186+i*8,1,22+i*3,2,black,0,[rad(-22),0,0]);
    }
  }else{
    g.cyl('z',0,-5,at+40,17,122,black,14);
    g.cyl('z',0,-5,at+6,22,26,gun,16);
    for(let i=0;i<6;i++)g.cyl('z',0,-5,at+8+i*5,18.5,2.6,slide,14);
    const joint=end-166;
    g.plate([[joint,9],[joint+17,18],[end-29,18],[end-16,8],[end-15,-109],[end-37,-114],
             [end-89,-57],[joint+6,-33]],41,m,3);
    g.plate([[joint+9,17],[joint+33,25],[end-38,25],[end-20,14],[end-28,-2],[joint+12,-10]],50,pad,4);
    g.box(0,-42,joint+35,27,14,64,gun,1.6,[.28,0,0]);
    g.cyl('x',0,-43,joint+38,6,38,steel);
    for(const s of sides){
      g.plate([[joint+25,-19],[end-38,-19],[end-38,-84],[end-61,-65],[joint+23,-35]],2,accent,.55,21*s);
      g.plate([[joint+54,-30],[end-53,-30],[end-53,-62]],2,bore,.45,22*s);
      screw(g,s,23,-18,joint+16,5);
      screw(g,s,22,-95,end-26,4);
      g.cyl('x',23*s,-22,end-34,8,3,black,12);
      g.cyl('x',25*s,-22,end-34,4,1,steel,12);
    }
    if(dmr){
      for(let i=0;i<2;i++)g.cyl('y',0,23,218+68*i,6,28,steel,12);
      g.box(0,38,254,49,14,119,m,5);
      g.box(0,45,254,45,7,115,pad,3);
    }
    if(lmg)g.box(0,-12,111,49,60,39,accent,4);
  }
  const a=pump?-64:-48;
  g.box(0,a,end-13,47,139,18,black,4,[rad(2),0,0]);
  g.box(0,a,end-4,47,133,12,pad,5,[rad(2),0,0]);
  for(let i=0;i<15;i++)g.box(0,a-56+8*i,end+1+(i-7)*.26,39,3,2,rubber2);
}
function grip(g,index,m){
  const pistol=index===5,pump=index===3;
  const x=pistol?18:17;
  g.plate([[-6,-40],[30,-31],[59,-43],[48,-69],[68,-152],[57,-160],[19,-157],[13,-138],[2,-80],[-8,-70]],x*2,pistol?m:pad,3);
  g.plate([[0,-68],[31,-61],[51,-135],[48,-148],[24,-144],[17,-135]],x*2+2,rubber2,2);
  for(const s of sides){
    for(let i=0;i<13;i++){
      const y=-78-i*5,z=23+i*1.3;
      g.box(s*(x+1.6),y,z,1.3,1.8,25,pad,0,[-.21,0,0]);
    }
    g.label(s*(x+2.4),-101,29,34,17,62,markings,[.26,s*HALF,0]);
    screw(g,s,x+1,-72,20,3);
    screw(g,s,x+1,-143,38,3);
  }
  g.box(0,-155,43,x*2+5,10,52,black,3,[.02,0,0]);
  g.plate([[-4,-44],[-8,-59],[-17,-69],[-24,-70],[-19,-65],[-14,-57],[-16,-44]],7,steel,1);
  g.plate([[-57,-46],[-54,-74],[-39,-81],[3,-81],[9,-73],[-36,-74],[-46,-70],[-49,-47]],13,pistol?m:gun,1.4);
  if(pump)g.cyl('x',0,-62,3,5,46,black,10);
}
function lower(g,index,m){
  const {front}=weapons[index],smg=index===1,dmr=index===2,lmg=index===4;
  const thickness=lmg?53:dmr?46:41;
  const z0=front+12;
  const za=smg?-51:dmr?-47:-49;
  g.plate([[front,-13],[78,-16],[83,-32],[45,-32],[35,-49],[-41,-48],[za,-65],[front+27,-72],[front+12,-58]],thickness,m,3);
  g.plate([[za,-41],[za+1,-66],[z0+10,-74],[z0+1,-54],[z0,-39]],thickness+5,accent,1.5);
  g.box(0,-19,(front+81)/2,thickness+1,2.2,81-front,bore);
  for(const s of sides){
    const w=thickness/2;
    screw(g,s,w,-30,56,4);
    screw(g,s,w,-34,-30,3);
    screw(g,s,w,-31,front+13,4);
    // Fire selector, release paddle, machining marks, engraved lettering.
    g.cyl('x',(w+1)*s,-35,19,8,4,black,12);
    g.cyl('x',(w+3)*s,-35,19,5,4,slide,10);
    g.box((w+4)*s,-36,27,4,6,19,gun,1,[.12,0,0]);
    g.box((w+6.2)*s,-36,30,.6,1,9,white,0,[.12,0,0]);
    g.cyl('x',(w+.8)*s,-28,28,1.8,1.4,red,8);
    g.cyl('x',(w+.8)*s,-32,6,1.7,1.4,white,8);
    g.box((w+1.4)*s,-30,-58,5,12,19,black,1);
    for(let j=0;j<4;j++)g.box((w+4)*s,-30,-64+4*j,.7,9,1,slide);
    g.label((w+3)*s,-50,(z0+za)/2,37,7,14,markings,face(s));
    g.label((w+3)*s,-59,(z0+za)/2,36,6,63,markings,face(s));
    g.label((w+.8)*s,-26,3,22,5,44,white,face(s));
  }
}

function receiver(g,index,m){
  const {front}=weapons[index],v=index===1,dmr=index===2,lmg=index===4,pump=index===3;
  const h=lmg?39:pump?22:v?24:28;
  const w=lmg?30:dmr?24:pump?23:21;
  const end=v?76:pump?81:lmg?95:dmr?113:93;
  const mid=(front+end)/2;
  g.plate([[front,h-5],[front+10,h],[end-11,h],[end,h-8],[end,-14],[end-15,-21],[front+7,-21],[front,-14]],2*w,m,3);
  g.box(0,h+1,mid,w*2-6,6,end-front,gun,2);
  if(!pump)lower(g,index,m);
  else{
    g.plate([[front,-15],[80,-17],[74,-42],[33,-50],[-25,-49],[-64,-51],[-131,-56],[front,-39]],42,accent,3);
    g.box(0,-52,-94,20,5,64,bore,2);
    g.box(0,-54,-96,15,3,54,slide,1);
  }
  for(const s of sides){
    const x=s*w;
    g.box(x,15,mid,3,5,end-front-18,accent,1);
    g.box(x,-14,mid,2,4,end-front-17,black,1);
    if(s===1){
      // Ejection port and raised brass deflector.
      g.box(x+.8,0,-61,3,24,96,bore,1.5);
      g.box(x+2,0,-57,3,20,85,steel,1.4);
      g.box(x+3,0,-50,2.7,17,62,gun,1);
      g.box(x+4,0,-75,2,14,5,black);
      g.box(x+4,0,-40,2,10,16,slide);
      g.plate([[-11,10],[7,6],[15,-11],[-8,-11]],10,m,1.7,x+5);
      g.cyl('z',x+5,-11,-57,3,96,gun,10);
    }else{
      g.box(x-.5,-2,-60,3,16,95,accent,1.4);
      g.label(x-2.2,-.7,-73,49,12,index,white,face(s));
      g.label(x-2.2,-1,-28,28,8,index+6,markings,face(s));
      g.box(x-1,0,33,2,15,62,black,1.5);
      g.box(x-2,1,34,2,9,50,slide,1.3);
      g.cyl('x',x-6,1,50,6,14,gun,12);
      g.cyl('x',x-13,1,50,5,5,steel,10);
    }
    for(const k of [front+12,end-14])screw(g,s,w+1,-1,k,4.4,k);
    g.label(x+2*s,h-6,front+45,39,5,12,markings,face(s));
    for(let j=0;j<4;j++)g.box(x+1*s,6,end-32-j*6,2,11,2,gun,0,[.24,0,0]);
    g.box(s*(w-3),h-1,mid,5,4,end-front-17,trim(0x353938),1);
  }
  if(lmg){
    g.box(0,38,-47,62,17,228,m,4);
    g.box(0,41,-100,63,7,44,black,2);
    g.cyl('x',0,37,-169,7,67,gun);
    for(let i=0;i<3;i++)g.box(0,45,-144+i*12,56,4,6,accent,.9);
    g.label(0,47,8,35,9,20,warning,onTop);
  }
  upperRail(g,front+6,end-9,lmg?50:h+6);
  const rear=end-3;
  g.box(0,h-1,rear,43,11,14,black,1.6);
  g.box(0,h,rear+5,50,9,5,gun,1);
  g.box(-25,h,rear,16,10,20,gun,1.9);
  for(let j=0;j<4;j++)g.box(-31,h,rear-6+j*4,5,9,1.6,slide);
  // The charging handle is the closest visible part when shouldered.
  g.box(0,h,rear+7.9,35,7,1.7,black,.6);
  g.label(0,h,rear+8.9,27,5.7,32,markings);
  for(const s of sides){
    g.cyl('z',s*20,h,rear+7.5,2.3,1.2,steel,10);
    g.cyl('z',s*20,h,rear+8.2,1.37,.6,bore,6);
    for(let i=0;i<3;i++)g.box(s*14,h-2+i*2,rear+8.8,2,.72,.6,slide);
  }
  g.cyl('z',-25,h,rear+10,2.8,1.3,black,12);
  g.cyl('z',-25,h,rear+11,1.7,.9,slide,8);
  g.box(-25,h,rear+11.45,2.8,.62,.37,bore,0,[0,0,-.5]);
  g.label(0,h-10,end+2.1,31,6,12,markings);
  if(!pump&&!dmr&&!lmg)foldingSight(g,end-38,h+8);
}

function handguard(g,index,m){
  const {front,end}=weapons[index],v=index===1,dmr=index===2,lmg=index===4;
  const y=v?25:28,w=lmg?33:dmr?28:25;
  const len=front-end,mid=(end+front)/2;
  g.cyl('z',0,0,mid,15,len,gun,14);
  g.plate([[front,y],[front,-29],[end+19,-30],[end,-18],[end,y-11],[end+11,y]],w*2-6,m,3);
  g.box(0,y-1,mid,37,8,len-8,accent,2);
  g.box(0,-29,mid,w*1.45,7,len-26,black,1.7);
  upperRail(g,end+8,front-4,y+6);
  if(!dmr)foldingSight(g,end+34,y+8);
  for(const s of sides){
    const x=w*s;
    g.box(x-3*s,1,mid,7,32,len-20,m,2);
    g.box(x-5*s,19,mid,7,11,len-26,accent,1);
    g.box(x-5*s,-19,mid,7,10,len-32,accent,1);
    const count=Math.floor((len-26)/37);
    for(let j=0;j<count;j++){
      const z=end+16+(len-32)*(j+.5)/count;
      const width=(len-35)/count-8;
      g.box(x+.75*s,3,z,2,12,width,black,1);
      g.box(x+1.7*s,3.5,z,1,8,width-4,bore);
      g.box(x+1.95*s,-2,z,1.5,1.25,width-4,slide);
      g.box(x-1*s,19,z,1.5,7,width-5,bore,0,[.22,0,0]);
      g.box(x-1*s,-19,z,1.5,7,width-5,black,0,[.22,0,0]);
    }
    screw(g,s,w+1,1,front-9,4.5);
    screw(g,s,w+1,-11,front-10,3.7);
    screw(g,s,w,0,end+8,4.3);
    if(!v){
      g.box(x+2*s,-5,front-69,5,24,72,black,2);
      for(let i=0;i<7;i++)g.box(x+5*s,-5,front-39-i*10,5,20,6,gun);
      for(const shift of [42,91])screw(g,s,w+8,-5,front-shift,3.5);
    }
  }
  // Visible gas-block collar and a low-profile aiming module.
  g.box(0,1,front-4,w*2+5,59,12,gun,2);
  if(index===0||index===4){
    g.box(19,38,end+103,49,16,95,black,3);
    g.box(21,48,end+99,46,19,86,accent,4);
    g.cyl('z',9,46,end+60,11,21,gun,14);
    g.cyl('z',9,46,end+49,8,2,optic,14);
    g.cyl('z',33,46,end+60,9,21,gun,12);
    g.cyl('z',33,46,end+49,6,2,bore,14);
    g.box(10,58,end+98,16,2,32,pad,.8);
    g.label(31,58,end+100,26,12,20,warning,[-HALF,0,HALF]);
    g.cyl('y',31,59,end+124,9,5,black,12);
    g.box(31,62,end+124,4,1,10,white);
    g.hose([[10,48,end+138],[5,51,end+160],[0,43,end+180],[0,39,end+200]],2.2,black,7);
    g.cyl('z',-30,-1,end+70,12,82,gun,14);
    g.cyl('z',-30,-1,end+31,15,26,black,16);
    g.cyl('z',-30,-1,end+18,12,2,optic,16);
    g.box(-29,1,end+94,8,23,17,gun,1.6);
    for(let j=0;j<4;j++)g.ring(-30,-1,end+26+4*j,15,.8,gun,16,4);
  }
}

function sniperSupport(g,index,m){
  const {end}=weapons[index];
  const at=end+32;
  g.box(0,-35,at,44,15,40,gun,2);
  for(const s of sides){
    g.cyl('x',s*24,-39,at,11,12,black,12);
    g.cyl('x',s*31,-39,at,6,4,slide,10);
    g.tube([s*23,-39,at-7],[s*24,-50,at-142],8,gun,12);
    g.tube([s*24,-50,at-109],[s*23,-51,at-198],6,black,10);
    g.cyl('z',s*23,-51,at-198,11,27,pad,10);
    g.box(s*23,-52,at-211,24,26,8,rubber2,2);
    for(let j=0;j<5;j++)g.cyl('z',s*23,-51,at-125-j*4,9,2,slide,10);
    g.tube([s*20,-28,at+12],[s*23,-44,at-86],3.4,black,8);
  }
}

function longTube(g,pump,m){
  const end=weapons[3].muzzle;
  g.cyl('z',0,0,-410,14,525,gun,20);
  g.cyl('z',0,0,end+22,16,44,black,18);
  g.cyl('z',0,0,end,12,1,bore,16);
  g.ring(0,0,end,13.5,1,steel,16,5);
  g.cyl('z',0,-33,-378,15,453,black,16);
  g.cyl('z',0,-33,-606,17,24,slide,16);
  g.cyl('z',0,-33,-620,13,6,black,12);
  for(const z of [-180,-553]){
    g.box(0,-16,z,34,68,19,black,5);
    g.box(0,17,z,17,9,24,gun,2);
    for(const s of sides)screw(g,s,17,-14,z,3);
  }
  g.box(0,27,-552,6,17,16,gun,1);
  g.cyl('z',0,36,-552,2.8,12,lit(0xcf392a),8);
  g.box(0,12,-356,35,15,352,gun,4);
  for(let j=0;j<16;j++)for(const s of sides){
    g.box(9*s,19.6,-195-j*21,8,1,14,bore);
    g.box(17.4*s,12,-195-j*21,1,6,14,bore);
  }
  pump.box(0,-32,-301,59,49,194,m,8);
  pump.box(0,-13,-302,49,21,191,m,5);
  for(let i=0;i<14;i++){
    const z=-222-i*12;
    pump.box(0,-38,z,62,41,6,accent,2.5);
  }
  pump.box(0,-28,-391,66,70,14,black,5);
  pump.box(0,-31,-215,66,61,15,black,5);
  g.box(-28,-6,-46,14,51,133,black,2);
  for(let i=0;i<5;i++){
    const z=-93+i*24;
    g.cyl('y',-40,-5,z,10.5,58,red,12);
    g.cyl('y',-40,20,z,11,13,brass,12);
    g.cyl('y',-40,27,z,12,2,brass,12);
    g.cyl('y',-40,28,z,4,2,steel,10);
    g.cyl('y',-40,-7,z,12,19,gun,12);
    g.box(-51,-8,z,3,17,9,black,1);
  }
}

function belt(g,m){
  g.box(-43,3,-91,43,36,79,black,4);
  for(let j=0;j<7;j++){
    const a=j*.24;
    const x=-36-64*Math.sin(a),y=24-64*(1-Math.cos(a));
    g.cyl('z',x,y,-76,6.9,47,brass,10);
    g.cyl('z',x,y,-102,4.5,8,brass,10,6.9);
    g.cyl('z',x,y,-115,1,20,copper,10,4.7);
    g.cyl('z',x,y,-55,7.5,3,brass,10);
    g.cyl('z',x,y,-88,8,9,gun,10);
    g.box(x,y,-88,18,6,9,gun,0,[0,0,a]);
  }
  g.box(37,15,-201,19,40,42,black,3);
  g.cyl('x',41,21,-202,12,24,gun,10);
  g.tube([45,23,-207],[60,74,-221],7,black,10);
  g.tube([60,74,-221],[60,74,-319],11,pad,12);
  for(let i=0;i<9;i++)g.cyl('z',60,74,-231-i*10,12,3,accent,12);
}

function magazine(g,index,m){
  const {mag:z}=weapons[index];
  if(index===5){
    g.plate([[9,-40],[38,-40],[65,-164],[23,-164]],28,gun,2);
    g.box(0,-166,44,40,17,56,accent,3);
    g.box(0,-174,44,39,3,52,black,1);
    return;
  }
  if(index===4){
    g.box(-18,-115,z,131,125,108,m,8);
    g.box(-18,-65,z,137,27,112,black,5);
    g.box(-18,-74,z,141,13,116,accent,2);
    g.box(-18,-167,z,135,26,112,pad,4);
    g.box(-18,-116,z+55,120,49,5,accent,2);
    g.label(-18,-116,z+58,60,18,10,white);
    for(const s of sides){
      g.box(-18+66*s,-115,z,7,49,84,accent,2);
      g.label(-18+70*s,-115,z,48,14,10,white,face(s));
    }
    for(let i=0;i<3;i++)g.box(-18+(-1+i)*37,-115,z,12,133,116,black,3);
    return;
  }
  if(index===3){
    g.cyl('z',0,-59,z,10,62,red,14);
    g.cyl('z',0,-59,z+22,11,16,brass,14);
    g.cyl('z',0,-59,z+31,12,3,brass,14);
    return;
  }
  const v=index===1,dmr=index===2;
  const w=v?33:dmr?39:37,h=v?192:dmr?137:178,d=v?39:dmr?89:68;
  const rake=v?8:dmr?-8:-22;
  const hw=d/2;
  g.plate([[z-hw,-30],[z+hw,-30],[z+hw,-93],[z+hw+rake,-h],[z-hw+rake,-h+6],[z-hw,-85]],w,black,2.5);
  g.plate([[z-hw+3,-67],[z+hw-3,-67],[z+hw-3,-94],[z+hw+rake-4,-h+5],[z-hw+rake+4,-h+11],[z-hw+3,-89]],w+2,gun,2);
  for(const s of sides){
    const x=(w/2+1)*s;
    for(let j=0;j<(v?2:4);j++){
      const k=(j-(v?.5:1.5))*d/(v?3:5);
      g.box(x,-82,z+k,2,28,v?6:8,black,.75);
      g.box(x,-(h+88)/2,z+k+rake/2,2,h-103,v?6:8,black,.75,[-Math.atan2(rake,h-90),0,0]);
    }
    if(!v){
      g.box(x+s,-101,z+10,2,46,9,bore,1,[.18,0,0]);
      for(let j=0;j<4;j++)g.box(x+2*s,-85-j*10,z+13-j*2,1.5,6,6,brass);
      g.label(x+2*s,-(h-18),z+rake,31,6,56,markings,[.12,s*HALF,0]);
    }
  }
  g.box(0,-h+5,z+rake,w+9,15,d+6,black,2.8,[.11,0,0]);
  g.box(0,-h+1,z+rake,w+8,4,d+8,accent,1.2,[.11,0,0]);
}
function pistol(g,bolt,m){
  grip(g,5,m);
  g.plate([[-136,-9],[57,-9],[59,-24],[44,-33],[34,-52],[-54,-52],[-60,-39],[-130,-32]],34,accent,2);
  g.box(0,-33,-100,35,11,65,black,2);
  for(let j=0;j<5;j++)g.box(0,-39,-77-j*12,36,4,7,accent);
  g.box(0,-47,-105,37,23,54,black,3);
  g.cyl('z',0,-51,-131,13,21,gun,14);
  g.cyl('z',0,-51,-142,9,2,optic,14);
  g.cyl('z',0,2,-92,10,102,steel,18);
  g.cyl('z',0,2,-143,7,1,bore,16);
  g.ring(0,2,-143,8,.8,black,16,5);
  bolt.plate([[-136,-14],[-136,11],[-130,19],[49,19],[59,13],[59,-11],[54,-14]],35,m,2);
  bolt.box(0,-10,-39,37,8,193,gun,1.5);
  for(const s of sides){
    for(const start of [-124,18]){
      for(let j=0;j<6;j++)bolt.box(17.6*s,3,start+6*j,1.8,23,2.9,black,0,[.23,0,0]);
    }
    bolt.label(s*17.9,4,-51,26,10,5,white,face(s));
    bolt.label(s*17.9,3,-13,32,7,11,markings,face(s));
    g.box(s*18,-29,-8,5,7,28,black,1);
    for(let j=0;j<5;j++)g.box(21*s,-29,-16+4*j,1,7,1,slide);
    screw(g,s,17,-40,10,3.5);
    bolt.box(11*s,21,50,10,11,13,black,1);
    bolt.cyl('z',11*s,22,57,2,1,white,8);
  }
  bolt.box(3,17,-36,23,7,46,bore,1.5);
  bolt.box(4,19,-35,19,4,40,steel,1);
  bolt.label(4,21.5,-35,27,8,11,black,[-HALF,0,HALF]);
  bolt.box(0,21,-120,5,10,16,black,1);
  bolt.cyl('z',0,24,-111,2.4,3,lit(0xcda836),10);
  bolt.box(0,0,59,22,21,3,black,2);
  bolt.box(0,0,60.4,24,22,2.4,gun,1);
  bolt.cyl('z',0,0,60,5,2,slide,10);
  bolt.cyl('z',0,0,62,4,2,black,12);
  bolt.cyl('z',0,0,63,1.7,2,red,8);
  for(const s of sides){
    for(let i=0;i<5;i++)bolt.box(s*8.3,-5+i*2.5,61.8,4.5,1.25,.75,black);
    bolt.cyl('z',s*8,8,62,1.4,1,steel,8);
  }
  bolt.label(0,-8.3,62,13,4,5,markings);
}

// A real hollow sight, including the inner bore and both annular faces.
function tunnel(g,x,y,z,r,thick,len,m,n=32){
  const a=z-len/2,b=z+len/2;
  g.cyl('z',x,y,z,r+thick,len,m,n,r+thick,true);
  // Reverse the profile to turn the normals inwards along the bore.
  g.under([0,0,0],[HALF,0,0],h=>h.loft([[b,x,-y,r,r],[a,x,-y,r,r]],bore,n,1,0,0,false));
  g.ring(x,y,a,r+thick*.5,thick*.54,m,n,6);
  g.ring(x,y,b,r+thick*.5,thick*.54,m,n,6);
}
function dial(g,x,y,z,r,h,m,rot=null){
  g.under([x,y,z],rot,d=>{
    d.cyl('y',0,0,0,r,h,black,20);
    d.cyl('y',0,h/2,0,r-.8,2,m,20);
    for(let i=0;i<16;i++){
      const a=TAU*i/16;
      d.box(Math.cos(a)*r,1,Math.sin(a)*r,1.3,h*.7,2.5,gun,0,[0,-a,0]);
    }
    d.box(0,h/2+1,0,r*1.36,1,2,bore);
    d.box(-r*.74,h/2+.93,0,3,1,2,white);
    d.label(0,h/2+1.4,r*.43,r,5,27,white,onTop);
  });
}
function magnified(g,m){
  const y=weapons[2].sight;
  g.box(0,40,-49,37,13,172,black,2);
  for(const z of [-110,17]){
    g.box(0,54,z,33,25,20,accent,3);
    g.cyl('x',0,39,z,7,51,gun,10);
    g.cyl('x',-26,39,z,4,4,steel,8);
    g.cyl('z',0,y,z,24,24,black,20);
    for(const s of sides){
      g.box(s*22,y,z,11,13,25,m,2);
      for(const t of sides)g.cyl('y',s*23,y+7,z+t*6,3,4,steel,8);
    }
  }
  // One-piece tube with flared objective, range turret and graduated zoom ring.
  g.cyl('z',0,y,-61,18,278,gun,24);
  g.cyl('z',0,y,-189,28,69,gun,24,18);
  g.cyl('z',0,y,-234,29,35,black,24);
  g.cyl('z',0,y,-252,24,1,optic,24);
  g.ring(0,y,-253,26,2,gun,24);
  g.cyl('z',0,y,-43,23,43,black,24);
  dial(g,0,y+28,-43,15,19,accent);
  dial(g,-27,y,-43,15,16,accent,[0,0,HALF]);
  dial(g,27,y,-43,15,16,gun,[0,0,-HALF]);
  g.cyl('z',0,y,57,19,40,gun,24,30);
  g.cyl('z',0,y,99,30,60,black,28);
  g.cyl('z',0,y,75,32,16,accent,28);
  g.cyl('z',0,y,122,32,16,pad,28);
  for(let i=0;i<32;i++){
    const a=TAU*i/32;
    g.box(Math.cos(a)*32,y+Math.sin(a)*32,75,2,3,14,gun,0,[0,0,a]);
    g.box(Math.cos(a)*32,y+Math.sin(a)*32,123,2,2,14,rubber2,0,[0,0,a]);
    g.box(Math.cos(a)*30.2,y+Math.sin(a)*30.2,86,.65,i%4===0?1.7:.9,i%4===0?8:4,markings,0,[0,0,a]);
  }
  g.label(0,y+30.6,101,28,8,25,white,onTop);
  g.box(-22,y+24,74,12,19,13,gun,2,[0,0,.63]);
  g.cyl('z',0,y,131,31,6,gun,28);
  g.cyl('z',0,y,134,25,2,glass(0x123342),32);
  g.lens(0,y,135.22,24.5,glass(0x123342));
  g.ring(0,y,135,26,1.6,bore,32);
  g.ring(0,y,136,29,2.2,pad,32);
}
function reflex(g,index,m){
  const {lens:z,sight:y,radius:r,railY,scope,proto}=weapons[index];
  const handgun=proto===5,lmg=proto===4,v=proto===1,pump=proto===3;
  const base=railY??(handgun?21:lmg?54:pump?29:v?30:36);
  const x=handgun?17:v?21:26;
  const len=handgun?41:lmg?84:65;
  const mid=z-(handgun?23:lmg?23:14);
  const bottom=y-r-4;
  g.box(0,base+6,mid,x*2,12,len,black,2);
  g.box(0,(bottom+base)/2+4,mid,x*2-4,bottom-base+7,len-8,accent,2);
  for(const s of sides){
    g.box(s*(x-2),base+6,mid,9,10,len-6,gun,1.7);
    for(const sign of sides)screw(g,s,x+2,base+6,mid+sign*len*.28,handgun?2.3:3.6);
  }
  if(scope==='tube'){
    const d=lmg?74:42;
    tunnel(g,0,y,z-d/2,r,5,d,gun,28);
    for(const t of [z-5,z-d+6]){
      tunnel(g,0,y,t,r+.4,6.3,8,black,28);
      g.ring(0,y,t+4,r+4,1.2,slide,28,5);
    }
    dial(g,0,y+r+9,z-d/2,10,11,black);
    dial(g,-r-9,y,z-d/2,10,11,black,[0,0,HALF]);
    g.label(r+5.5,y,z-d/2,24,8,24,white,face(1));
    g.label(-r-6,y-11,z-d/2,24,8,20,warning,face(-1));
    g.ring(0,y,z,r+1.4,.8,steel,28,5);
  }else{
    // Square open reflex housing, stepped protective hood and collimator base.
    const wide=handgun?3.5:5.4;
    const d=handgun?13:23;
    const corner=handgun?5:8;
    for(const s of sides){
      g.box(s*(r+wide/2),y-4,z-d/2,wide,r*2-1,d,black,1.6);
      g.box(s*(r+wide-.7),y-5,z-d/2,2,r*1.8,d-4,accent,.8);
      g.box(s*(r+wide/2-corner*.35),y+r-corner*.34,z-d/2,wide,corner*1.82,d,black,1.5,[0,0,s*.78]);
      g.box(s*(r+wide-.9),y-6,z-d-5,2.8,r*1.45,14,gun,1);
      if(!handgun){
        g.cyl('x',s*(r+5),y-15,z-11,7,8,gun,12);
        screw(g,s,r+9,y-15,z-11,5,.4);
        g.label(s*(r+6),y+2,z-11,13,5,24,markings,face(s));
      }
    }
    g.box(0,y+r+wide/2,z-d/2,r*2-5,wide,d,black,1.6);
    g.box(0,y+r+wide-.2,z-d/2,r*2-6,1.3,d-4,accent,.6);
    g.box(0,y-r-3,z-d/2,r*2+wide*2,9,d+4,gun,1.4);
    g.box(0,y-r-6,z+3,r*2+wide,10,14,black,2);
    if(!handgun){
      const by=base+6;
      const rear=mid+len/2;
      g.box(0,(bottom+base)/2+5,rear-3,x*2-7,bottom-base+5,4.5,accent,1.2);
      g.box(0,base+16,rear+.4,31,9.2,2.8,black,1.3);
      g.label(0,base+16,rear+2.1,26,7,24,markings);
      for(const s of sides){
        g.cyl('z',s*18.5,base+16,rear-.2,2.7,2.4,gun,10);
        g.cyl('z',s*18.5,base+16,rear+1.2,1.5,.8,bore,6);
        g.box(s*10,by,mid+len/2,15,9,5,pad,1.3);
        g.box(s*10,by,mid+len/2+2.7,6,1.1,1,white);
      }
      g.box(10,by,mid+len/2+2.8,1.1,6,1,white);
      g.box(0,y-r-1,z-29,35,8,25,m,1.5);
      g.label(0,y-r+3.6,z-30,24,7,20,warning,onTop);
    }
  }
}

function fittings(g,mag,bolt,index,m,skipOptic=false){
  const {front,sight:y,radius:r,lens:z,end}=weapons[index];
  const smg=index===1,dmr=index===2,pump=index===3,heavy=index===4,pistol=index===5;
  const centre=heavy?39:pump?22:smg?24:28;
  const w=heavy?30:dmr?24:pump?23:21;
  const rear=smg?76:pump?81:heavy?95:dmr?113:93;
  const target=skipOptic?new Batch(false,g.tier):pistol?bolt:g;
  // Knurled collars, index marks and the inside edge of the optic gasket.
  if(smg||heavy||dmr){
    const radius=dmr?30:r+5;
    const n=dmr?44:32;
    for(let j=0;j<n;j++){
      const a=TAU*j/n;
      const x=Math.cos(a),v=Math.sin(a);
      target.box(x*radius,y+v*radius,z-6,2.1,1.85,9,j%4===0?slide:black,0,[0,0,a]);
      if(j%4===0)target.box(x*(radius-1),y+v*(radius-1),z+1.48,2.7,.82,1.15,markings,0,[0,0,a]);
    }
    target.ring(0,y,z+.34,r+1.05,1.28,gun,40,6);
    target.ring(0,y,z+1.41,r+.86,.42,steel,40,5);
    if(!dmr)target.ring(0,y,z-9,r-.1,.8,black,32,6);
  }else{
    const d=pistol?2.3:3.4;
    for(const s of sides){
      target.box(s*(r+1.15),y-3,z+.48,1.45,2*r-4,1.42,bore);
      target.box(s*(r+3),y-6,z+.74,.55,r,1.22,slide);
      target.cyl('z',s*(r+d*.82),y-r+1,z+.58,pistol?1.3:2.05,1.2,slide,9);
      target.cyl('z',s*(r+d*.82),y-r+1,z+1.3,pistol?.69:1.16,.67,bore,6);
      target.hose([[s*(r+.87),y+r-6,z+.75],[s*(r-1),y+r-2,z+.75],[s*(r-5),y+r+.6,z+.75]],.84,bore,5);
    }
    target.box(0,y+r+.62,z+.75,2*r-9,1.32,1.7,bore);
    target.box(0,y+r+2.95,z+.81,r,1.22,1.41,slide);
    if(!pistol){
      target.box(0,y-r+1,z+1.1,34,2.6,9,black,.61);
      target.box(0,y-r+2.47,z+1,11,1,4.5,bore);
      target.box(0,y-r+2.66,z+1,5.1,.85,1.8,glass(0x632a21));
    }
  }
  if(pistol){
    bolt.box(0,15.5,56,31,4,6,slide,.65);
    bolt.box(0,14.5,59,22,3,3,black,.5);
    for(const s of sides){
      bolt.cyl('z',s*13,-7,59.8,2.2,2,steel,9);
      bolt.cyl('z',s*13,-7,61,1.35,.78,bore,6);
      g.box(s*18,-23,-88,1,7,41,pad);
      g.label(s*19,-23,-88,31,5,54,markings,face(s));
    }
    return;
  }
  for(const s of sides){
    const x=s*w;
    // Raised ribs along the split receiver and chamfered hinge pin ends.
    g.box(x+1*s,-10,front+48,3,4,64,gun,.7);
    g.box(x+s,centre-2,(rear+front)/2,2.1,3.6,rear-front-42,slide,.72);
    g.box(x+s*.89,centre-5,22,1.86,3.16,73,black,.44);
    for(let j=0;j<4;j++){
      const at=front+22+j*14;
      g.box(x+s*2,-12,at,1.5,2.4,5.65,slide);
    }
    g.label(x+s*1.85,centre-8,19,46,5.1,48,markings,face(s));
    g.cyl('z',s*14,centre-13,rear-1,3.5,6,gun,10);
    g.cyl('z',s*14,centre-13,rear+2,1.8,1,bore,6);
    if(!pump&&!heavy){
      const hw=smg?17.8:dmr?20.8:19.8,h=dmr?137:smg?192:178;
      for(let j=0;j<3;j++){
        const yy=-92-15*j,zz=weapons[index].mag-(smg?-.11:.2)*15*j;
        mag.box(s*hw,yy,zz,1.8,3.6,smg?33:58,pad,.6);
      }
      mag.box(s*(hw+1.4),-h+14,weapons[index].mag+(smg?5:dmr?-6:-18),2,3.5,smg?27:52,accent);
    }
  }
  // Fine grooves across the rear latch, a pressed seam and locking screws.
  for(let i=0;i<4;i++)g.box(0,centre+4.55,rear-7+i*2.85,36,.75,.7,slide);
  for(const s of sides)g.box(15.3*s,centre+4.86,rear-3,1.5,1.2,15,black);
  g.box(0,centre-5,rear+2,26,2.4,3.7,bore,.51);
  g.box(0,centre-9,rear+2,21,1.1,1.9,gun);
  if(!pump){
    const guard=heavy?33:dmr?28:25;
    for(const s of sides){
      for(let j=0;j<6;j++){
        g.box(s*(guard-5),26,end+19+(front-end-34)*j/6,4,2.7,9.2,slide,.46);
      }
      g.cyl('x',s*(guard+3),0,front-11,4.6,3,gun,10);
      g.cyl('x',s*(guard+5),0,front-11,2.2,1,steel,6);
    }
  }
  if(g.tier>1&&!pump){
    // Wire loom to the pressure switch and steel saddles on the side rail.
    if(index===0||index===4){
      g.hose([[-29,5,end+110],[-34,11,end+128],[-34,25,end+144],[-25,30,end+167],[-11,35,end+180]],
        2.42,pad,8);
      g.box(-13,34,end+182,11,6,9,gun,1.15);
      g.box(0,37,end+180,17,7,41,black,1.86);
      for(let i=0;i<6;i++)g.box(0,41,end+164+i*6,14,1.47,3.41,rubber2,.43);
    }
    for(const s of sides){
      const xc=s*19;
      g.box(xc,centre+1.4,rear-31,7,4,21,black,1.18);
      g.cyl('y',xc,centre+3.7,rear-31,2.76,2.3,slide,10);
      g.cyl('y',xc,centre+5.1,rear-31,1.44,1.11,bore,6);
    }
    g.box(0,-19.1,rear+1.82,25,3.7,6,black,1.2);
  }
}

// A CPU copy is substantially cheaper than rebaking surface occlusion while
// scrolling the whole catalogue. Keep the two budgets independent: Three
// releases GPU objects on dispose(), and can re-upload the same attributes
// if the corresponding weapon becomes visible again.
const bundles=new Map(),cpuBudget=108*1024*1024,gpuBudget=22*1024*1024;
let bytes=0,resident=0,active=0,ownedBytes=0,builds=0,hits=0,queued=false;
function byteSize(g){
  let size=g.index?.array.byteLength||0;
  for(const a of Object.values(g.attributes))size+=a.array.byteLength;
  return size;
}
function compact(g){
  // Positions and indices stay exact. The source normals use signed 8-bit
  // components already, and the other surface channels fit binary16. UVs
  // are read via getX/getY outside the renderer, preserving label indexing.
  const normals=g.attributes.normal.array,packed=new Int8Array(normals.length);
  for(let j=0;j<normals.length;j++)packed[j]=Math.round(Math.max(-1,Math.min(1,normals[j]))*127);
  g.setAttribute('normal',new T.BufferAttribute(packed,3,true));
  const half=T.DataUtils.toHalfFloat;
  for(const key of ['color','gear','uv']){
    const a=g.attributes[key],source=a.array;
    const values=new Uint16Array(source.length);
    for(let j=0;j<source.length;j++)values[j]=half(source[j]);
    g.setAttribute(key,new T.Float16BufferAttribute(values,a.itemSize));
  }
  return g;
}
function trimBundles(limit=gpuBudget){
  if(bytes<=cpuBudget&&resident<=limit)return;
  for(const [key,bundle] of bundles){
    if(bundle.users)continue;
    if(bundle.live&&(resident>limit||bytes>cpuBudget)){
      bundle.live=false;resident-=bundle.size;
      for(const g of Object.values(bundle.shape))g.dispose();
    }
    if(bytes>cpuBudget){bundles.delete(key);bytes-=bundle.size;}
    if(bytes<=cpuBudget&&resident<=limit)break;
  }
}
function parkWhenIdle(){
  if(queued||active)return;
  queued=true;
  queueMicrotask(()=>{
    queued=false;
    // A replacement rig is normally acquired in the same synchronous turn.
    if(!active){trimBundles(0);releaseCoatMaps(fourFinish);}
  });
}
export function gunCacheStats(){
  let users=0;
  for(const b of bundles.values())users+=b.users;
  return {entries:bundles.size,users,active,bytes,resident,ownedBytes,cpuBudget,gpuBudget,builds,hits};
}
class GunBatch extends Batch{
  label(x,y,z,w,h,id,m,rotation=null){
    const start=this.uv.length;
    super.label(x,y,z,w,h,id,m,rotation);
    // The shared name atlas has three pages of 64 alternate stamps.
    if(id>=128)for(let j=start+1;j<this.uv.length;j+=2)this.uv[j]+=Math.floor(id/64)-1;
    return this;
  }
}
export const weaponHelpers={screw,upperRail,foldingSight,grip,dial,tunnel,reflex,stock,
  materials:{black,gun,slide,steel,bore,pad,rubber2,white,markings,warning,red,accent,brass,copper,optic},
  label:id=>id>=42?id+86:id===31?64:id>=30?id+86:id+64};
function cylinderMechanism(parts,tier,s){
  const chambers=s.chambers||6,rear=s.cylinderRear??-14.5;
  const {pump:crane,body}=parts;
  // A physical yoke swings about the lower frame pin. The cylinder spins about
  // its own bore separately, and the empty chambers travel with the cylinder.
  if(!crane.p.length){
    const z=-86-rear;
    crane.cyl('z',0,-11,z,5.31,14,slide,11);
    crane.tube([-12,-24,z],[0,-11,z],4.34,gun,9);
  }
  const holes=parts.holes=new Batch(false,tier);
  const loader=parts.loader=new Batch(false,tier);
  for(let j=0;j<chambers;j++){
    const t=j*TAU/chambers+HALF,x=Math.cos(t)*14,y=-11+Math.sin(t)*14;
    holes.cyl('z',x,y,rear+.24,6.38,.78,bore,12);
    holes.ring(x,y,rear+.48,6.1,.4,gun,12,4);
    loader.cyl('z',x,y,-2,5.75,29,brass,10);
    loader.cyl('z',x,y,-18,4.81,7,copper,10,5.45);
  }
  loader.cyl('z',0,-11,17,23,13,black,18);
  loader.cyl('z',0,-11,26,18,9,gun,18);
  loader.cyl('z',0,-11,32,6,8,steel,12);
}
const replaceableForegrips=new Set([12,13,47]);
function rotaryGrip(g,s){
  const x=s.handX,y=s.handY,z=s.hand;
  g.box(-58,27,-260,34,44,35,black,4);
  g.box(-67,29,-259,25,43,32,gun,3);
  g.tube([-62,36,-264],[x+4,55,z],13,gun,14);
  g.tube([-59,13,-256],[x+5,52,z+2],7.7,black,12);
  g.box(x+6,55,z,52,18,34,slide,4);
  g.cyl('y',x,51,z,20,16,black,14);
  g.cyl('y',x,y,z,16.4,111,rubber2,16);
  g.cyl('y',x,y-58,z,20,11,pad,16);
  g.cyl('y',x,y-64,z,16,5,gun,12);
  for(let j=-5;j<=5;j++)g.cyl('y',x,y+j*8.31,z,17.24,3.5,black,14);
  for(const yy of [16,39])screw(g,-1,80,yy,-259,4.2);
  screw(g,-1,-x+20,55,z,4.12);
  if(g.tier){
    g.box(-111,55,-273,23,3,11,warning,.58,[0,-.18,0]);
    for(let j=0;j<3;j++)g.box(-118+j*6,57,-274+j,2.8,.7,10,black,0,[0,-.33,0]);
  }
}
function stockGeometry(index,tier,skipOptic,skipGrip){
  const g=new GunBatch(false,tier,true),mag=new GunBatch(false,tier,true),bolt=new GunBatch(false,tier,true),pump=new GunBatch(false,tier,true);
  if(index>=6||hasArchiveModel(index)){
    const parts={body:g,mag,bolt,pump,optic:new GunBatch(false,tier,true)};
    const builder=hasArchiveModel(index)?drawArchiveGun:seriesSpecs[index]?makeSeries:expansion[index]?makeExpansion:sidearms[index]?makeSidearm:precision[index]?makePrecision:makeLongarm;
    builder(index,parts,skipOptic||skipGrip?{...weapons[index],skipOptic,skipGrip}:weapons[index],weaponHelpers);
    if(weapons[index].rotary)rotaryGrip(g,weapons[index]);
    if(weapons[index].action==='revolver')cylinderMechanism(parts,tier,weapons[index]);
    const baked={};
    for(const [key,buffer] of Object.entries(parts)){
      if(!buffer.p.length)continue;
      baked[key]=compact(buffer.bake());
      baked[key].name=weapons[index].name+' | '+key;
    }
    return baked;
  }
  const m=paint(weapons[index].base);
  if(index===5){
    pistol(g,bolt,m);
    if(!skipOptic)reflex(bolt,index,m);
  }else{
    stock(g,index,m);grip(g,index,m);receiver(g,index,m);
    if(index===3)longTube(g,pump,m);
    else{
      handguard(g,index,m);
      muzzle(g,index);
    }
    if(index===2||index===4)sniperSupport(g,index,m);
    if(index===4)belt(g,m);
    if(!skipOptic){
      if(index===2)magnified(g,m);
      else reflex(g,index,m);
    }
    const h=index===4?28:index===3?24:25;
    bolt.box(-23,h-26,33,7,8,25,black,1.4);
    bolt.cyl('x',-33,h-26,42,5,21,gun,10);
    bolt.cyl('x',-43,h-26,42,7,7,slide,10);
  }
  magazine(mag,index,m);
  if(tier)fittings(g,mag,bolt,index,m,skipOptic);
  const parts={body:g.bake(),mag:mag.bake(),bolt:bolt.bake()};
  if(index===3)parts.pump=pump.bake();
  for(const [part,geom] of Object.entries(parts))geom.name=weapons[index].name+' | '+part;
  return parts;
}
function lease(index,tier,parts,live=true){
  // Replacement optics are now a separate batch on every imported body.
  // Only a detachable factory foregrip changes the underlying mesh.
  const skipOptic=false;
  const skipGrip=!!parts[1]&&replaceableForegrips.has(index);
  const key=index+':'+tier+':'+Number(skipGrip);
  let cached=bundles.get(key);
  if(cached){bundles.delete(key);hits++;}
  else{
    const shape=stockGeometry(index,tier,skipOptic,skipGrip);
    let size=0;
    for(const geometry of Object.values(shape))size+=byteSize(geometry);
    cached={shape,size,users:0,live:false};bytes+=size;builds++;
  }
  if(live&&!cached.live){cached.live=true;resident+=cached.size;}
  bundles.set(key,cached);cached.users++;trimBundles();
  return cached;
}
function assembly(index,tier,parts){
  const base=lease(index,tier,parts);
  let props;
  try{
    props=parts.some(Boolean)?fitAccessories(base.shape,weapons[index],weaponHelpers,parts,tier):
      {shape:base.shape,owned:[],spec:weapons[index]};
  }catch(error){
    base.users--;trimBundles();throw error;
  }
  let privateBytes=0,dropped=false;
  for(const g of props.owned)privateBytes+=byteSize(g);
  ownedBytes+=privateBytes;
  props.drop=()=>{
    if(dropped)return;
    dropped=true;base.users--;ownedBytes-=privateBytes;
    for(const geometry of props.owned)geometry.dispose();
    trimBundles();
  };
  return props;
}
export function gunGeometry(index,tier=gearTier(),attachments=null){
  // CPU-only geometry inspection for icons and tests. No render lease.
  const parts=normalizeAttachments(weapons[index],attachments),base=lease(index,tier,parts,false);
  try{
    if(!parts.some(Boolean))return base.shape;
    const {shape,owned}=fitAccessories(base.shape,weapons[index],weaponHelpers,parts,tier);
    Object.defineProperty(shape,'dispose',{value:()=>{while(owned.length)owned.pop().dispose();}});
    return shape;
  }finally{base.users--;trimBundles();}
}
export function buildGun(index,material,attachments=null){
  bindCoat(material,index===43?fourFinish:undefined);
  const root=new T.Group();
  root.name=weapons[index].name;
  const parts=normalizeAttachments(weapons[index],attachments);
  let model=assembly(index,gearTier(),parts);
  const rig={root,spec:model.spec};
  root.userData.attachments=parts;
  root.userData.muzzle=model.spec.muzzle;
  for(const [part,g] of Object.entries(model.shape)){
    const mesh=new T.Mesh(g,material);
    mesh.name=part;
    rig[part]=mesh;
    root.add(mesh);
  }
  if(rig.holes){
    rig.mag.add(rig.holes,rig.loader);
    rig.holes.visible=rig.loader.visible=false;
  }
  if(rig.magFittings)rig.mag.add(rig.magFittings);
  if(rig.pumpFittings&&rig.pump)rig.pump.add(rig.pumpFittings);
  if(rig.optic&&rig.spec.proto===5&&rig.spec.action!=='revolver'&&index!==10&&rig.spec.slideSight!==false)rig.bolt.add(rig.optic);
  const stop=linkTier(material,t=>{
    const next=assembly(index,t,parts);
    for(const key of Object.keys(next.shape))rig[key].geometry=next.shape[key];
    model.drop();model=next;
  });
  let released=false;active++;
  rig.release=()=>{
    if(released)return;
    released=true;stop();model.drop();active--;material.removeEventListener('dispose',rig.release);
    parkWhenIdle();
  };
  material.addEventListener('dispose',rig.release);
  return rig;
}
export function createGun(index=0,skin=0,attachments=null){
  const mat=finish(skin);
  const {root}=buildGun(weapons[index]?index:0,mat,attachments);
  if(!weapons[index]?.loadedRound&&['pump','tubeLoad','launcher','fixed','breach'].includes(weapons[index]?.action))root.getObjectByName('mag').visible=false;
  root.userData.dispose=()=>{
    root.removeFromParent();mat.dispose();
  };
  return root;
}
