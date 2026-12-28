import {HALF,PI,TAU,rad,trim,iron,surface,tone} from './op-geometry.js';
import {p,sides,face,top,shell,ported,seal,sling,charging,port,controls,idPlate,rear,frontPost,mouth,brake,lamp,bipod} from './op-longarms-parts.js';
import {openGuard} from './op-longarms-modern.js';

function hull(g,z,y,x,color){
  g.cyl('y',x,y,z,10.18,54,color,12);
  g.cyl('y',x,y+22,z,10.58,13,p.gold,12);
  g.cyl('y',x,y+28.5,z,11.49,2.2,p.gold,12);
  g.cyl('y',x,y+29.88,z,4.05,.82,p.bolt,10);
  for(let j=0;j<3;j++)g.cyl('y',x,y-24+2*j,z,10.49,1,p.blued,10);
}

// Field shotgun, with a tube magazine and a separate round carried by the
// support hand. The forearm stays in place while the action cycles.
export function semiAutomatic(id,{body:g,mag,bolt},s,h,m){
  const {front,end,muzzle:z}=s;
  const nickel=iron(0x767977),blue=trim(0x394348);
  g.plate([[front,15],[front+11,23],[48,24],[73,15],[89,-12],
    [78,-38],[42,-49],[-51,-52],[-135,-47],[front,-31]],44,m,4);
  g.box(0,20,-36,39,9,202,nickel,2.81);
  g.box(0,-42,-65,39,15,141,p.blued,4);
  g.box(0,-51,-95,21,4,79,p.slot,1.81);
  g.box(0,-53,-95,16,3.81,62,p.machined,.95);
  g.plate([[71,9],[94,4],[103,-10],[99,-46],[65,-44],[54,-17]],40,p.carbon,3);
  g.cyl('z',0,-16,167,16,163,p.blued,15);
  g.cyl('z',0,-16,130,18.23,43,nickel,15);
  for(let j=0;j<5;j++)g.cyl('z',0,-16,116+7*j,19,3.16,p.carbon,15);
  g.plate([[154,-4],[185,4],[261,3],[295,-15],[303,-114],[272,-102],[223,-61],[155,-36]],43,blue,4);
  g.plate([[156,3],[192,15],[264,7],[271,-7],[169,-16]],46,p.rubber,3.67);
  for(const side of sides){
    g.plate([[185,-24],[253,-23],[266,-70],[239,-52]],2,p.slot,.65,side*22);
    h.screw(g,side,22.5,-27,176,3.5);
    h.screw(g,side,22,-20,-123,3.56);
    h.screw(g,side,22,-28,55,3.7);
  }
  seal(g,303,-56,46,126,-.064);sling(g,24,-55,276,-1,6.31);
  // A side-saddle on the left displays six shells, crimp and headstamp detail.
  g.box(-25,-3,-61,10,37,154,p.carbon,3);
  for(let i=0;i<6;i++){
    const at=-122+i*24.37;
    hull(g,at,-5,-37,i<4?p.red:p.oxide);
    g.cyl('y',-37,-9,at,11.79,18,p.blued,14);
    g.box(-48.6,-9,at,2.91,18,7,p.rubber,.85);
  }
  idPlate(g,s,id,22,3,43,h,43);
  port(g,bolt,22,1,-60,95);
  charging(g,bolt,24,4,-42,96,1,true);
  controls(g,22,-30,3,m,h);
  h.upperRail(g,-95,57,s.railY,22,4,p.machined);
  rear(g,36,15,66,id,h,nickel);
  // The twin exposed tubes, vented rib and steel front clamp are distinct
  // silhouettes even when the left hand covers most of the contoured grip.
  g.cyl('z',0,0,(front+z)*.5,14.22,front-z+4,p.blued,19);
  g.cyl('z',0,-32,(front+z+49)*.5,14.56,front-z-49,p.carbon,17);
  g.cyl('z',0,-32,z+63,16.13,35,nickel,15);
  g.cyl('z',0,-32,z+46,16.85,12,p.blued,16);
  g.cyl('z',0,-32,z+39,10.68,4,p.slot,13);
  for(let j=0;j<5;j++)g.cyl('z',0,-32,z+51+5.3*j,16.81,2,p.blued,14);
  g.box(0,19.3,(front+z)*.5,9.33,3,front-z-19,nickel,.7);
  for(let j=0;j<14;j++)g.box(0,15.87,front-16-j*35,8.3,6.54,9,p.blued);
  for(const at of [front-8,z+102]){
    g.box(0,-16,at,37,63,19,p.carbon,6);
    for(const side of sides)h.screw(g,side,18.5,-15,at,3.51);
  }
  g.cyl('z',0,0,z+27,16.14,53,p.carbon,18);
  for(const side of sides)for(let j=0;j<4;j++)g.box(side*16.1,1,z+8+j*10.14,1.22,7.97,5.78,p.slot,0,[.179,0,0]);
  mouth(g,z,16.47,10.68);
  g.box(0,24,z+64,8,11,18,p.blued,1.41);
  g.cyl('z',0,30,z+64,2.34,16,p.led,8);
  shell(g,[[end,-17,21,27,.67],[end+15,-17,25,30],[end+46,-16,29,32],
    [-272,-16,26,31],[-208,-16,28,32],[front-9,-15,20,27,.62]],blue,.56);
  for(const side of sides){
    for(let j=0;j<12;j++){
      const at=end+34+j*15.34;
      g.box(side*25.47,-22,at,4.64,32,5.83,p.rubber,1.87,[.26,0,0]);
    }
    g.hose([[side*23.5,4,end+24],[side*24,6,-260],[side*23.8,5,front-34]],2.39,p.machined,7);
  }
  lamp(g,-28,-12,end-69);sling(g,17,-22,z+107,1,5.62);
  mag.cyl('z',0,s.magY,s.mag,10.04,61,p.red,15);
  mag.cyl('z',0,s.magY,s.mag+23,10.45,16,p.gold,14);
  mag.cyl('z',0,s.magY,s.mag+31,11.32,3,p.gold,13);
  mag.cyl('z',0,s.magY,s.mag+33,4,.83,p.bolt,10);
}

function drum(mag,z,m,h){
  const y=-144,dz=z-7;
  mag.plate([[z-38,-38],[z+38,-38],[z+38,-103],[z-42,-112]],46,p.carbon,3);
  mag.cyl('x',0,y,dz,75,94,p.carbon,30);
  mag.cyl('x',0,y,dz,76,66,p.blued,30);
  for(let i=0;i<20;i++){
    const a=TAU*i/20;
    mag.box(0,y+76*Math.cos(a),dz+76*Math.sin(a),69,4.72,7.6,p.rubber,1.12,[a,0,0]);
  }
  for(const side of sides){
    mag.cyl('x',side*43,y,dz,78,8,trim(0x494c44),30);
    mag.cyl('x',side*47,y,dz,70,4,m,28);
    mag.cyl('x',side*49,y,dz,54,3,p.carbon,28);
    mag.cyl('x',side*51,y,dz,47,3,p.blued,24);
    mag.cyl('x',side*53,y,dz,24,4,p.gray,16);
    mag.cyl('x',side*55,y,dz,12,6,p.carbon,12);
    mag.cyl('x',side*59,y,dz,5,2,p.bolt,8);
    mag.ring(side*49,y,dz,64,2,p.carbon,31,6,[0,HALF,0]);
    for(let i=0;i<12;i++){
      const a=i*TAU/12;
      const c=Math.cos(a),u=Math.sin(a);
      mag.box(side*53,y+35*c,dz+35*u,3.67,22,6.34,p.gray,1.16,[a,0,0]);
      if(i%2===1)h.screw(mag,side,47,y+c*71,dz+u*71,3.05);
      else{
        mag.cyl('x',side*49.4,y+59*c,dz+59*u,4.79,1.28,p.slot,8);
        mag.cyl('x',side*50.23,y+59*c,dz+59*u,2.68,.83,i<8?p.gold:p.bolt,7);
      }
    }
    mag.label(side*55.12,y+14,dz,21,6,9,p.bone,face(side));
  }
  mag.box(0,y-5,dz+74,46,31,8,p.carbon,2);
  mag.label(0,y-5,dz+78.23,31,9,9,p.bone);
}

export function automatic(id,{body:g,mag,bolt},s,h,m){
  const front=s.front;
  g.plate([[front,18],[front+15,30],[72,30],[93,14],[93,-23],[58,-42],
    [29,-49],[-37,-49],[-51,-61],[front+28,-63],[front,-33]],54,m,3.53);
  g.plate([[front,12],[front+15,29],[60,29],[82,12],[82,2],[front,3]],56,p.blued,2);
  g.plate([[-162,-32],[-55,-32],[-58,-74],[-153,-74]],55,p.gray,3.41);
  g.box(0,28,-36,47,9,239,p.blued,2.44);
  h.upperRail(g,front+6,74,s.railY,25);
  for(const side of sides){
    for(let j=0;j<5;j++)g.box(side*28.26,16,-166+j*19,1.61,8,11,p.slot,.8,[.35,0,0]);
    for(const z of [-169,-59,63])h.screw(g,side,27,-16,z,4.77);
    g.box(side*28.8,-48,-104,4,17,71,p.carbon,1.44);
    g.label(side*31,-48,-104,43,9,9,p.ink,face(side));
    g.box(side*28.64,-18,3,3,5,107,p.gray,1.24);
  }
  rear(g,46,19,89,id,h,m);controls(g,27,-32,8,m,h);
  idPlate(g,s,id,27,-4,-104,h,81);
  charging(g,bolt,28,8,9,75,-1,false);port(g,bolt,27,-2,-101,102);
  g.box(0,-3,115,53,62,63,p.blued,6);
  g.cyl('y',23,-5,99,10,67,p.carbon,12);
  g.plate([[122,18],[245,15],[266,4],[277,-106],[244,-111],[148,-76],[124,-58]],46,m,5);
  g.plate([[144,17],[158,28],[246,19],[252,-3],[144,-6]],51,p.rubber,4);
  if(g.tier){
    g.box(0,28.7,112,34,4.6,29,p.carbon,1.73);
    g.box(0,30.91,109,26,2,16,p.blued,.84);
    g.label(0,32.03,109,19,6.32,23,p.ink,top);
    for(let j=0;j<5;j++)g.box(0,31.05,119+j*2.15,30,.66,1.15,p.machined);
    for(const x of [-19,19])g.cyl('y',x,28.9,103,2.53,2.15,p.bolt,8);
  }
  for(const side of sides){
    g.plate([[152,-21],[238,-19],[242,-85],[168,-66]],3,p.carbon,1,24*side);
    for(let j=0;j<6;j++)g.box(side*25.72,-41-j*2,170+j*12,1.5,31+j*2,4,p.gray,.52,[.268,0,0]);
    h.screw(g,side,26,-16,141,4.15);
  }
  seal(g,282,-51,52,136,-.06);
  sling(g,23,-76,252,-1,7.7);
  openGuard(g,s,h,m,id);
  g.cyl('z',0,0,(s.end+s.muzzle)/2,17.39,s.end-s.muzzle,p.blued,18);
  g.cyl('z',0,0,s.muzzle+53,21.94,101,p.carbon,18);
  for(let j=0;j<5;j++)for(const side of sides){
    const at=s.muzzle+14+j*16.7;
    g.box(side*21.5,1,at,1.91,13,9,p.slot,.7,[.27,0,0]);
    g.box(side*7.74,20.63,at,8,1,8.74,p.slot);
  }
  g.cyl('z',0,0,s.end-19,22.83,17,p.machined,19);
  mouth(g,s.muzzle,22.19,10.82);
  g.box(0,-36,-308,37,14,112,p.carbon,3);
  if(!s.skipGrip)g.plate([[-358,-33],[-322,-44],[-284,-62],[-246,-64],[-261,-47],[-269,-46],[-262,-31]],29,p.rubber,2.45);
  lamp(g,-33,2,-372);
  drum(mag,s.mag,m,h);
}

function feed(mag,s,h,m){
  // Cartridge noses face forward. Links descend naturally into a fabric carrier
  // rather than remaining fixed on the receiver during the reload.
  const center=s.mag;
  const nylon=surface(0x535844,.84,.046,7);
  mag.box(-38,-107,center,122,128,105,nylon,10);
  mag.box(-38,-58,center,126,29,112,p.carbon,4);
  mag.box(-38,-68,center,132,13,114,p.gray,2.8);
  mag.box(-38,-166,center,123,18,107,p.rubber,4);
  for(const side of sides){
    mag.box(-38+side*44,-111,center,14,111,111,p.wrap,2);
    mag.box(-38+side*44,-91,center+57,19,25,5,p.blued,1);
    mag.box(-38+side*44,-91,center+60,13,14,2,p.carbon);
  }
  mag.box(-38,-108,center+54,59,49,6,p.wrap,1.46);
  mag.label(-38,-104,center+57.38,42,12,45,p.bone);
  mag.label(-38,-120,center+57.37,35,7,14,p.ink);
  mag.box(-99,-113,center,4,58,77,m,1.35);
  mag.label(-101.36,-104,center,47,14,45,p.bone,face(-1));
  mag.label(-101.33,-123,center,51,11,8,p.ink,face(-1));
  for(let j=0;j<9;j++){
    const a=j*.201,x=-17-75*Math.sin(a),y=20-75*(1-Math.cos(a));
    mag.cyl('z',x,y,center+7,6.4,46,p.gold,10);
    mag.cyl('z',x,y,center-20,4.2,10,p.gold,10,6.32);
    mag.cyl('z',x,y,center-34,.73,19,p.copper,10,4.54);
    mag.cyl('z',x,y,center+30,6.91,2.58,p.gold,10);
    mag.cyl('z',x,y,center+31.52,2.34,.8,p.bolt,8);
    for(const k of [-9,13])mag.cyl('z',x,y,center+k,7.51,6,p.blued,10);
    mag.box(x,y,center+2,16.63,4.9,7.83,p.blued,0,[0,0,a]);
    if(mag.tier)mag.cyl('z',x,y,center+25,6.47,1.29,p.copper,10);
  }
}

export function beltFed(id,{body:g,mag,bolt,pump:cover},s,h,m){
  const {end,front,muzzle:z}=s;
  const cap=trim(0x494e4a);
  // Roller receiver with fixed rear optic bridge and a hinged feed cover.
  g.plate([[front,17],[-77,18],[-65,29],[84,28],[114,12],[110,-31],
    [39,-49],[-43,-49],[-90,-33],[front,-28]],57,m,3.41);
  g.box(0,-12,-44,54,29,314,p.blued,4.1);
  for(const a of sides){
    g.box(29*a,-8,-47,3.9,14,294,cap,1.42);
    g.box(31*a,-5,-52,2.31,2.5,281,p.machined,.77);
    for(const at of [-188,-83,73,92])h.screw(g,a,30,-18,at,4.39);
    g.box(29*a,18,16,4,6,154,p.carbon,1.33);
    g.box(27*a,33,17,8,16,128,p.blued,2.16);
    h.screw(g,a,31,29,59,4.44);
    h.screw(g,a,31,29,-35,4.44);
  }
  g.box(0,41,10,58,10,143,p.blued,2.31);
  h.upperRail(g,-60,83,s.railY,23);
  rear(g,52,33,87,id,h,m);
  controls(g,28,-34,8,m,h);
  charging(g,bolt,29,6,11,109,1,true);
  idPlate(g,s,id,30,6,9,h,79);
  g.box(-34,14,-129,26,12,84,p.carbon,2.65);
  g.box(-39,18,-126,33,8,76,p.gray,1.13);
  // Keep the carrier latch fixed while the pouch travels with the belt.
  g.box(-7,-34,-126,62,19,98,p.blued,3.11);
  g.box(-17,-41,-126,84,8,93,p.carbon,1.65);
  for(const side of sides){
    const at=-126+side*38;
    g.box(-22,-38,at,79,11,9,p.gray,2.17);
    g.cyl('x',-54,-41,at,5.65,13,p.machined,10);
    mag.box(-51,-48,at,23,17,11,p.blued,1.97);
    mag.box(-51,-49,at,8,6,13,p.slot,1.38);
  }
  g.plate([[-104,-19],[-77,-22],[-74,-42],[-93,-48],[-104,-42]],5.64,p.blued,.91,28.67);
  h.screw(g,1,31.64,-32,-86,3.72);
  if(g.tier){
    cover.box(0,20,-133,34,7,73,p.carbon,1.3);
    cover.box(0,15,-137,17,6,57,p.machined,1.11);
    cover.cyl('x',0,15,-108,4.17,41,p.bolt,12);
    for(const side of sides){
      cover.box(16*side,18.08,-144,7,4,64,p.machined,1.67);
      cover.cyl('y',side*15.74,14.74,-153,3.14,5,p.bolt,8);
    }
    g.box(0,20,-121,22,5,73,p.slot,1.87);
    g.box(0,40,87,23,3,9,p.carbon,.72);
    for(let i=0;i<4;i++)g.box(0,41.67,84+i*1.81,21,.46,.74,p.machined);
  }
  g.cyl('x',0,s.hingeY,s.hingeZ,8,74,p.carbon,13);
  g.cyl('x',0,s.hingeY,s.hingeZ,4.16,79,p.bolt,10);
  cover.plate([[-200,23],[-188,34],[-152,39],[-84,37],[-74,28],[-77,19],[-190,18]],63,cap,2.93);
  cover.box(0,36,-132,45,7,93,m,2.31);
  cover.label(0,39.66,-112,34,9,20,p.amber,top);
  for(let i=0;i<4;i++)cover.box(0,37,-177+i*11,54,6,5,p.blued,1.48);
  for(const a of sides){
    cover.box(a*32,26,-131,4,11,98,p.carbon,1.34);
    h.screw(cover,a,34,27,-91,3.21);
  }
  feed(mag,s,h,m);
  // Shoulder buffer, sculpted wood butt and steel heel.
  g.cyl('z',0,-7,122,23,54,p.carbon,17);
  for(let j=0;j<6;j++)g.cyl('z',0,-7,112+j*6.2,24,2.79,p.machined,14);
  shell(g,[[135,-7,19,20,.68],[158,-9,22,25],[189,-14,22,30],[221,-19,20,29],
    [245,-27,20,36],[266,-38,22,49],[292,-46,24,62],[314,-47,24,64,.65]],p.walnut,.56,true);
  g.box(0,-45,310,49,122,19,cap,5);
  seal(g,324,-47,49,135);sling(g,24,-49,284,-1,8);
  for(const side of sides)h.screw(g,side,22,-9,172,3.2);
  const mid=(end+front)*.5,len=front-end;
  g.cyl('z',0,0,mid,14,len+18,p.machined,16);
  g.box(0,22,mid,40,9,len,p.blued,3);
  g.box(0,-22,mid,40,9,len,m,3);
  for(const a of sides){
    const cuts=[];
    for(let i=0;i<8;i++)cuts.push([end+34+i*50,1,37,17]);
    ported(g,a,22,end,front,0,39,cuts,cap,4.34);
    g.box(a*20,20,mid,6,8,len,m,1.25,[0,0,a*.641]);
    g.box(a*20,-20,mid,6,8,len,p.blued,1.25,[0,0,-a*.641]);
    for(const [at] of cuts){
      g.box(a*9,26.41,at,7,1.1,28,p.slot,.29);
      if(g.tier)g.box(a*23.9,-16,at,1.18,1.88,36,p.machined);
    }
    h.screw(g,a,24,12,end+7,4.05);
    h.screw(g,a,24,11,front-8,4.27);
  }
  g.box(0,0,end,50,51,21,cap,6);
  g.box(0,0,front-11,53,59,26,p.blued,5);
  g.box(0,-24,s.hand,49,17,151,p.rubber,4.2);
  for(let i=0;i<10;i++)g.box(0,-29,s.hand-66+i*14.4,52,12,6,p.rib,2);
  // Folding carry handle to the right leaves the line of sight unobstructed.
  g.cyl('x',34,9,-223,12,28,p.carbon,13);
  g.tube([41,10,-224],[63,68,-249],7.39,p.machined,10);
  g.tube([63,68,-249],[64,68,-357],11.77,p.rubber,12);
  g.tube([64,68,-357],[66,56,-374],8,p.blued,9);
  for(let i=0;i<11;i++)g.cyl('z',64,68,-254-i*9.67,12.48,3.42,p.rib,12);
  frontPost(g,end+26,27,false);
  bipod(g,end+21,-29,196,true);
  // Flared brake, heat fins and muzzle collar.
  g.cyl('z',0,0,(end+z)*.5,18,end-z,p.carbon,18);
  g.cyl('z',0,0,z+29,26,55,p.blued,21,16);
  g.cyl('z',0,0,z+69,21,29,p.machined,18);
  for(let i=0;i<6;i++)g.cyl('z',0,0,z+68+i*7,23.51,3.45,p.carbon,17);
  for(let j=0;j<9;j++){
    const a=TAU*(j/9);
    g.box(Math.cos(a)*21,Math.sin(a)*21,z+25,2.32,7.91,23,p.slot,.49,[0,0,a]);
  }
  mouth(g,z,26.37,16.9);
}
