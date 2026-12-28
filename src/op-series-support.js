import {HALF,TAU,trim,iron,cloth,tone} from './op-geometry.js';
import {p,sides,top,face,shell,seal,sling,controls,port,charging,idPlate,rear,frontPost,bipod,mouth,ported} from './op-longarms-parts.js';
import {railReceiver,shoulder,forebody,barrel,stampedMag,steel,nickel,dark,phosphate,coyote,moss,web,tan} from './op-series-parts.js';
import {stud,flute,front,lightUnit,backStud} from './op-sidearms-kit.js';
import {feedBox} from './op-longarms-vanguard.js';

function reserveShell(g,x,y,z,colour){
  g.cyl('y',x,y,z,10.61,55,colour,13);
  g.cyl('y',x,y+23,z,10.88,14,p.gold,13);
  g.cyl('y',x,y+30,z,11.46,2.03,nickel,13);
  g.cyl('y',x,y+31,z,3.81,.83,p.bolt,9);
  g.cyl('y',x,y-4,z,11.87,16,p.rubber,14);
}
function chamber(g,b,s,h,m,id){
  const a=s.front,cap=s.railY-8,end=id===84?217:86;
  g.plate([[a,cap-9],[a+24,cap],[end-15,cap],[end,cap-16],[end,-29],
    [40,-45],[-32,-48],[a+27,-53],[a,-34]],49,m,4.32);
  g.box(0,cap-2,(a+end)/2,43,11,end-a-15,dark,3);
  g.box(0,-44,s.mag,38,14,85,p.carbon,3.11);
  g.box(0,-51,s.mag,22,3,64,p.slot,1.39);
  g.box(0,-53,s.mag,17.44,3.55,54,steel,.73);
  h.upperRail(g,a+7,58,s.railY,23);
  port(g,b,24.7,1,id===84?89:-69,87);
  controls(g,24,-27,7,m,h);
  rear(g,42,cap-3,66,id,h,phosphate);
  if(s.action==='pump'){
    for(const k of sides)b.box(k*18.35,-23,a-18,5,8,168,steel,2.11);
    b.box(0,-44,s.mag,23,7.44,67,nickel,2.17);
  }else charging(g,b,24,2,-34,81,1,true);
  if(id===85||id===81){
    const count=id===85?3:5;
    g.box(-26,0,-70,9,37,27*count,p.carbon,3.17);
    for(let j=0;j<count;j++)reserveShell(g,-38,-5,-70+24*(j-(count-1)*.5),id===85?p.oxide:j%3?p.red:moss);
    idPlate(g,s,id,25,2,28,h,43);
  }else{
    idPlate(g,s,id,25,1,-39,h,65);
    g.label(-24.7,-21,-94,42,7.8,9,p.bone,face(-1));
  }
  for(const k of sides){
    stud(g,k,25,-24,a+17,3.87);stud(g,k,25,-14,58,4.25);
    if(g.tier)for(let j=0;j<6;j++)g.box(k*25,cap-7,a+24+j*5.36,1.78,8.6,2.43,p.edge,.43,[.26,0,0]);
  }
}

function tubeLoader({body:g,mag,bolt,pump},s,h,m,id){
  const a=s.front,z=s.muzzle,wood=id===80,short=id===85,dual=id===84;
  chamber(g,bolt,s,h,m,id);
  if(dual){
    // Dual parallel feed tubes continue into the butt behind the firing grip.
    g.plate([[56,14],[207,22],[253,9],[259,-85],[186,-84],[107,-53],[61,-49]],58,m,4.82);
    g.box(0,21,167,59,21,142,p.rubber,7.33);
    for(const k of sides){
      g.box(k*28,-44,167,6,39,108,p.blued,2.41);
      for(let i=0;i<5;i++)g.box(k*31,-43,131+i*17,3.61,15,9.44,p.slot,.81,[.23,0,0]);
      stud(g,k,29,-16,221,4.82);
      g.cyl('z',k*15,-24,(z+215)/2,14.57,215-z-27,p.carbon,16);
      g.cyl('z',k*15,-24,z+23,15.68,29,steel,16);
      g.cyl('z',k*15,-24,z+8,11.17,2.33,p.slot,13);
    }
    seal(g,265,-33,57,116);
    g.box(0,16,-218,43,37,314,m,3.52);
    h.upperRail(g,-366,a-5,s.railY,24);
    for(let k=0;k<9;k++)for(const side of sides)g.box(side*22,21,-343+k*26,1.43,10,17,p.slot,.61,[.23,0,0]);
  }else{
    if(wood)shoulder(g,h,m,86,319,'wood',1.11);
    else if(short){
      g.cyl('z',0,-7,92,22,39,p.carbon,14);
      g.box(0,-15,118,43,53,32,p.rubber,5.13);
      g.hose([[0,-1,128],[0,8,162],[-12,-15,177],[0,-48,137],[0,-37,110]],4.61,web,7);
    }else shoulder(g,h,m,97,306,'rails',1.037);
    g.cyl('z',0,-31,(a+z+51)*.5,14.9,a-z-51,p.blued,18);
    g.cyl('z',0,-31,z+62,16.61,35,phosphate,16);
    for(let j=0;j<6;j++)g.cyl('z',0,-31,z+48+j*5.31,17.24,2.43,steel,16);
    g.cyl('z',0,-31,z+42,9.66,4.8,p.slot,11);
    const mid=(z+a+24)/2;
    g.box(0,19,mid,9,3.11,a-z-24,dark,1.03);
    const n=Math.floor((a-z-34)/32);
    for(let j=0;j<n;j++)g.box(0,15.17,z+34+j*32,8.62,7.01,10,nickel);
  }
  g.cyl('z',0,0,(z+a)/2,14.89,a-z,p.blued,20);
  g.cyl('z',0,0,z+21,16.81,42,dark,19);
  front(g,z,0,16.88,11.86,nickel);
  g.box(0,24,z+41,9.6,15,21,p.blued,2);
  g.cyl('z',0,31,z+48,2.13,8.7,wood?p.gold:p.led,9);
  const at=z+(short?68:87);
  g.box(0,-14,at,dual?61:36,62,19,dark,5.44);
  for(const k of sides)stud(g,k,dual?30:18,-12,at,3.65);
  const moving=s.action==='pump'?pump:g,mid=s.hand,hr=dual?49:short?55:wood?61:91;
  const width=dual?33:28;
  // The pump length is constrained by its stroke, including on compact guns.
  shell(moving,[[mid-hr,-16,width-4,21,.69],[mid-hr+7,-15,width,24],
    [mid,-15,width+1,26],[mid+hr-7,-16,width,24],[mid+hr,-16,width-6,21,.61]],
    wood?p.lacquer:dual?m:p.rubber,.6,wood);
  const n=dual?8:wood?13:11;
  for(let j=0;j<n;j++){
    const pos=mid+(j/(n-1)-.5)*(2*hr-21);
    if(wood)moving.cyl('z',0,-16,pos,27.32,3.22,p.walnut,16);
    else moving.box(0,-17,pos,width*2+3.72,47,5.36,dual?p.edge:p.rib,2.34);
  }
  for(const k of sides){
    moving.box(0,-16,mid+k*hr,2*width+4,52,11,dark,4.27);
    if(!wood)moving.box(k*(width+1.5),-15,mid,4.74,14,hr*1.4,phosphate,1.5);
  }
  if((short||dual)&&!s.skipGrip){
    moving.plate([[mid-23,-34],[mid+11,-37],[mid+35,-79],[mid+16,-86],[mid-6,-70]],31,p.rubber,2.17);
  }
  mag.cyl('z',0,s.magY,s.mag,10.47,61,wood?p.red:p.oxide,14);
  mag.cyl('z',0,s.magY,s.mag+23,10.7,16,p.gold,12);
  mag.cyl('z',0,s.magY,s.mag+31,11.82,3,p.gold,14);
  mag.cyl('z',0,s.magY,s.mag+33,4.22,1.21,nickel,8);
}

function repeater({body:g,mag,bolt},s,h,m,id){
  const compact=id===82,steelBox=id===83;
  railReceiver(g,bolt,id,s,h,m,91,compact?29:26,steelBox?'blue':'cold');
  if(compact){
    g.plate([[68,14],[121,26],[262,26],[276,11],[276,-108],[244,-111],[159,-67],[70,-39]],59,m,7.64);
    g.box(0,22,177,62,21,157,p.rubber,7.37);
    for(const k of sides){
      g.box(k*30,-12,163,4.11,30,127,phosphate,1.66);
      for(let j=0;j<5;j++)g.box(k*32,-11,123+j*19,1.55,19,9,p.slot,.69,[.18,0,0]);
    }
    seal(g,284,-44,59,132);
    stampedMag(mag,s,h,phosphate,'drum');
  }else{
    shoulder(g,h,steelBox?phosphate:m,96,steelBox?303:315,steelBox?'triangle':'fixed');
    feedBox(mag,s.mag,89,steelBox?196:139,42,steelBox?-19:0,steelBox?p.blued:phosphate,false);
    for(const k of sides){
      if(steelBox){
        mag.box(k*22,-134,s.mag-10,3.87,79,18,p.carbon,1.28,[.16,0,0]);
        for(let j=0;j<4;j++)mag.box(k*24,-107-j*18,s.mag-6-j*3,2.17,13,11,j%2?p.gold:p.red,.81);
      }
    }
  }
  const e=s.end,z=s.muzzle;
  g.cyl('z',0,0,(z+s.front)*.5,16.42,s.front-z,dark,18);
  g.cyl('z',0,0,z+24,20.8,49,p.carbon,19);
  flute(g,0,0,z+23,21.17,31,13,steel);
  front(g,z,0,21.14,12.5,nickel);
  forebody(g,s,h,compact?m:steelBox?p.rib:coyote,compact?'circles':steelBox?'rib':'slots',compact?6:steelBox?11:6,28);
  g.box(0,-29,s.hand,47,18,132,p.rubber,3.27);
  for(let j=0;j<10;j++)g.box(0,-38,s.hand-51+j*11,47,5.36,6,p.rib,1.4);
  frontPost(g,e-27,17,false);
  g.box(0,-56,s.mag,59,12,102,phosphate,2.33);
  for(const k of sides)g.label(30*k,-56,s.mag,37,7,9,p.ink,face(k));
  if(!compact){
    g.cyl('z',0,21,e-36,10.33,76,steel,12);
    sling(g,28,-7,e+21,-1,7.67);
  }
}

function beltPack({body:g,mag:b,pump:lid},s,h,m,id){
  const z=s.mag,ring=id===90,rigid=id===88;
  const x=ring?-51:rigid?-24:-38,mid=rigid?-129:-117;
  g.cyl('x',0,s.hingeY,s.hingeZ,9.74,73,dark,14);
  g.cyl('x',0,s.hingeY,s.hingeZ,6.22,79,nickel,13);
  g.box(-36,12,z,41,14,81,p.blued,3);
  g.box(-17,-36,z,78,20,87,p.carbon,2.42);
  g.box(-37,-43,z,113,11,86,steel,3.27);
  lid.plate([[s.hingeZ,20],[s.hingeZ+14,41],[-92,39],[-63,29],[-64,17]],64,m,3.81);
  lid.box(0,40,z,53,9.51,67,p.gray,3.13);
  lid.label(0,45.14,z,37,11,20,p.amber,top);
  lid.box(0,18,z,35,7.47,62,dark,2.51);
  lid.cyl('x',0,15,z-20,6.34,42,steel,11);
  for(const k of sides)for(let j=0;j<3;j++)stud(lid,k,31.89,27,s.hingeZ+28+j*38.76,3.44);
  b.box(x,-59,z,ring?86:123,36,98,p.blued,4.62);
  if(ring){
    b.cyl('x',x,-118,z,72,96,moss,23);
    for(const k of sides){
      b.cyl('x',x+k*48,-118,z,73,8.11,dark,24);
      b.cyl('x',x+k*53,-118,z,69,5.58,m,23);
      b.ring(x+k*56,-118,z,54,2.95,phosphate,24,5,[0,HALF,0]);
      b.cyl('x',x+k*56,-118,z,12.31,7.11,nickel,13);
      for(let j=0;j<6;j++){
        const a=TAU*j/6;
        b.box(x+k*55,-118+36*Math.cos(a),z+36*Math.sin(a),4.18,26,7.4,phosphate,1.77,[a,0,0]);
      }
    }
  }else{
    const height=rigid?144:id===89?116:129,material=rigid?m:id===87?tan:web;
    b.box(x,mid,z,114,height,105,material,rigid?3.4:10.34);
    b.box(x,mid+height*.5-6,z,124,17,111,dark,3.71);
    b.box(x,mid-height*.5+5,z,118,15,109,rigid?steel:p.rubber,3.38);
    for(const k of sides){
      b.box(x+k*41,mid,z,13,height-7,109,rigid?phosphate:p.wrap,2);
      b.box(x+k*40,mid+12,z+56,18.34,26.25,6.41,p.blued,1.33);
      b.box(x+k*41,mid+14,z+59,11.13,14.11,3,nickel,.84);
      b.box(x+k*57,mid,z,6,53,81,rigid?phosphate:p.wrap,1.51);
      b.label(x+k*60.27,mid+7,z,47,11,h.label(id),p.bone,face(k));
      b.label(x+k*60.28,mid-11,z,39,7,63,p.ink,face(k));
      if(b.tier&&!rigid)b.seam([[x+k*46,mid-51,z+53],[x+k*46,mid+41,z+53]],p.ink,.68,5.3);
    }
    b.label(x,mid+6,z+53,39,11,8,p.bone);
  }
  // Each brass link belongs to the removable carrier, not the lid. The
  // stationary channel is revealed while the player's hand changes packs.
  for(let j=0;j<9;j++){
    const a=j*.199,xx=-24-72*Math.sin(a),yy=21-72*(1-Math.cos(a));
    b.cyl('z',xx,yy,z+4,6.67,46,p.gold,11);
    b.cyl('z',xx,yy,z-23,4.23,9,p.gold,10,6.67);
    b.cyl('z',xx,yy,z-37,1.32,19,p.copper,10,4.23);
    b.cyl('z',xx,yy,z+27,7.1,3,nickel,10);
    b.cyl('z',xx,yy,z+29,2.28,.83,p.gold,8);
    b.cyl('z',xx,yy,z-8,7.41,8,p.carbon,10);
    b.box(xx,yy,z-8,17.77,5.92,8,dark,0,[0,0,a]);
  }
}

function continuous(parts,s,h,m,id){
  const {body:g,bolt}=parts;
  const a=s.front,z=s.end,mid=(a+z)*.5,len=a-z;
  g.plate([[a,13],[-76,18],[-59,30],[68,29],[107,12],[102,-36],[32,-53],[-39,-50],[a,-21]],59,m,3.48);
  g.box(0,-17,-51,62,21,286,p.blued,4.24);
  g.box(0,s.railY-10,11,57,15,131,phosphate,3.31);
  g.box(0,23,13,53,17,133,p.carbon,2.61);
  h.upperRail(g,-51,77,s.railY,23);
  rear(g,51,s.railY-9,86,id,h,phosphate);
  charging(g,bolt,31,s.charge[1],s.charge[2]+12,s.throw+21,1,false);
  controls(g,29,-32,4,m,h);idPlate(g,s,id,29,3,11,h,73);
  for(const k of sides){
    g.box(k*31,-11,-43,4,8,224,phosphate,1.17);
    for(const at of [a+23,-46,80])stud(g,k,32,-17,at,4.15);
    stud(g,k,28,31,49,5.56);
  }
  beltPack(parts,s,h,m,id);
  const furniture={87:'slide',88:'wood',89:'fixed',90:'wood'}[id];
  shoulder(g,h,id===88?p.walnut:id===89?dark:m,109,id===87?294:338,furniture,1.14);
  if(id===88){
    g.plate([[117,-25],[167,-56],[294,-105],[284,-121],[189,-99],[131,-62]],21,p.walnut,3.54);
    g.box(0,-11,221,46,27,104,p.rubber,5);
  }
  if(id===89){
    g.box(0,16,216,63,24,176,p.rubber,7.27);
    g.box(0,29,299,75,11,71,phosphate,2.83);
  }
  g.cyl('z',0,0,mid,15.42,len+8,dark,18);
  if(id===90)forebody(g,s,h,m,'darkwood',5,25);
  else{
    const n=id===87?6:id===88?7:8;
    g.box(0,24,mid,43,14,len,m,3.71);
    g.box(0,-22,mid,43,15,len,phosphate,3.47);
    for(const k of sides){
      const apertures=[];
      for(let j=0;j<n;j++){
        const at=z+16+(j+.5)*(len-32)/n;
        if(id===88)apertures.push([at,2,15,14.93]);
        else if(id===87)apertures.push([at,9,28,11.72],[at,-5,23,9.6]);
        else apertures.push([at,3,27,17]);
      }
      ported(g,k,24,z+7,a-5,1,42,apertures,m,4.2);
      g.box(k*20,23,mid,11,13,len-12,p.blued,2.61,[0,0,k*.53]);
      g.box(k*21,-19,mid,10,14,len-11,phosphate,2.46,[0,0,-k*.62]);
      if(id===89)for(let j=0;j<9;j++)g.box(27*k,0,z+16+j*32,4,36,5.21,p.rubber,1.54);
    }
    if(id===87)h.upperRail(g,z+11,a-13,35);
    g.box(0,-25,s.hand,57,23,168,id===88?p.walnut:p.rubber,5.72);
    for(let j=0;j<12;j++)g.box(0,-30,s.hand-70+j*12.43,61,22,6.11,p.rib,2.3);
  }
  g.box(0,0,a-11,62,56,31,p.blued,5.4);
  g.box(0,0,z+6,49,49,22,phosphate,5);
  const handle=id===87?-1:1;
  g.cyl('x',handle*34,16,a-25,11.76,29,p.blued,13);
  g.tube([handle*43,12,a-25],[handle*54,68,a-55],7.4,nickel,10);
  g.tube([handle*54,68,a-55],[handle*54,68,a-162],11.5,id===88||id===90?p.walnut:p.rubber,12);
  for(let j=0;j<10;j++)g.cyl('z',handle*54,68,a-60-j*10.2,12.33,3.67,phosphate,12);
  g.tube([handle*54,68,a-162],[handle*55,57,a-174],7.3,p.blued,9);
  barrel(g,s,id===88?'cone':id===87?'ports':id===90?'fork':'brake',15.77);
  const tower=id===88?s.muzzle+87:z-38;
  frontPost(g,tower,19,id!==87);
  bipod(g,id===88?tower+21:z+6,-41,id===87?162:214,true);
  if(id!==87){
    g.cyl('z',0,-21,(z+tower)*.5,7.81,z-tower+12,steel,10);
    g.tube([0,-14,tower+11],[0,2,tower-4],8.46,dark,11);
  }
}

export function supportWeapon(id,parts,s,h,m){
  if(s.proto===3){
    if(s.action==='pump'||s.action==='tubeLoad')tubeLoader(parts,s,h,m,id);
    else repeater(parts,s,h,m,id);
  }else if(s.action==='belt')continuous(parts,s,h,m,id);
  else{
    const {body:g,mag,bolt}=parts,drum=id===91;
    railReceiver(g,bolt,id,s,h,m,92,24,'blue');
    forebody(g,s,h,m,drum?'vents':'quad',7,27);
    shoulder(g,h,drum?p.gray:phosphate,98,316,drum?'scar':'slide');
    barrel(g,s,drum?'ports':'brake',14.74);
    stampedMag(mag,s,h,drum?moss:nickel,drum?'drum':'box');
    frontPost(g,s.end-28,19,drum);bipod(g,s.end+27,-38,183);
    g.box(0,-31,s.hand,37,11,91,p.rubber,3.31);
    for(let i=0;i<7;i++)g.box(0,-36,s.hand-32+10.34*i,36,4,6.1,p.rib,1.53);
    if(!drum)lightUnit(g,-387,-47,.89,true);
  }
}
