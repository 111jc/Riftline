import {HALF,PI,TAU,trim,iron,cloth,glass,lit} from './op-geometry.js';
import {p,sides,face,top,shell,seal,sling,charging,port,controls,idPlate,rear,brake,bipod} from './op-longarms-parts.js';
import {feedBox,guardPanels} from './op-longarms-vanguard.js';
import {flute,stud,backStud,suppressor} from './op-sidearms-kit.js';

const frost=trim(0x52626a),cast=iron(0x3f4545),ceramic=trim(0x4a4f43);

function scope(g,s,h,long,m){
  const {sight:y,lens:z,radius:r,railY}=s;
  const start=long?-234:-164,objective=long?35.84:27.5,tube=long?17.8:15.4;
  const bell=long?76:47,pupil=long?glass(0x295367):glass(0x624224);
  const body=long?frost:ceramic,tower=long?-67:-39,half=long?55:42;
  g.cyl('z',0,y,(start+z)/2,tube,z-start-6,p.carbon,24);
  g.cyl('z',0,y,start+bell*.5,objective,bell,body,30);
  g.cyl('z',0,y,start+bell+24,objective,48,p.blued,23,tube);
  g.ring(0,y,start,objective-1,2.63,p.rubber,26,7);
  g.cyl('z',0,y,start,objective-3.24,3.8,p.slot,25);
  g.lens(0,y,start-2.06,objective-4.24,pupil,[0,PI,0]);
  g.cyl('z',0,y,start+17,objective+1.5,24,p.carbon,23);
  flute(g,0,y,start+15,objective+1.72,14,28,cast,0,3);
  g.label(0,y+objective+.44,start+35,32,7.52,long?94:98,p.bone,top);
  g.cyl('z',0,y,tower,tube+3.3,41,p.blued,20);
  for(const sign of sides){
    const at=tower+sign*half;
    g.box(0,railY+5,at,46,14,25,p.carbon,3.11);
    g.box(0,(railY+y)*.5,at,29,y-railY-14,19.43,body,3.1);
    g.cyl('x',0,railY+5,at,5.21,56,p.bolt,12);
    g.cyl('x',-28,railY+5,at,6.03,6,cast,8);
    g.cyl('z',0,y,at,tube+5.72,23.73,p.carbon,18);
    g.ring(0,y,at+11,tube+4.61,1.39,p.machined,23,6);
    g.ring(0,y,at-11,tube+4.61,1.39,p.machined,23,6);
    for(const k of sides){
      g.box(k*(tube+4.23),y,at,13,11.71,28,m,1.85);
      for(const d of sides){
        g.cyl('y',k*(tube+4.63),y+6.7,at+7.35*d,3.1,4.66,p.bolt,9);
        if(g.tier)g.cyl('y',k*(tube+4.63),y+9.07,at+7.35*d,1.7,.67,p.slot,6);
      }
    }
  }
  const cap=long?17.42:13.71;
  h.dial(g,0,y+tube+14,tower,cap,long?28:20,p.blued);
  h.dial(g,-tube-8,y,tower,cap-1.51,19,p.gray,[0,0,HALF]);
  h.dial(g,tube+8,y,tower,cap-1.37,19,cast,[0,0,-HALF]);
  const skirt=r+5,neck=z-(long?72:51);
  g.cyl('z',0,y,neck-15,tube,32,p.carbon,21,skirt);
  g.cyl('z',0,y,(neck+z)/2,skirt,z-neck,p.blued,29);
  g.cyl('z',0,y,neck+8,skirt+2.11,17,body,24);
  flute(g,0,y,neck+8,skirt+2.41,13,28,p.blued);
  g.box(-skirt*.61,y+skirt*.83,neck+8,11,25,10,body,2.2,[0,0,.742]);
  g.cyl('z',0,y,z-8,skirt+1.41,15,p.rubber,24);
  g.cyl('z',0,y,z-1.6,r+1.8,2.71,p.slot,26);
  g.lens(0,y,z+.12,r-.33,pupil);
  g.ring(0,y,z+.52,r+1.34,1.52,p.carbon,31,6);
  g.ring(0,y,z+.81,r+4.42,2.81,p.rib,32,7);
  g.ring(0,y,z+.94,r+6.61,.84,p.machined,36,5);
  g.label(0,y+skirt+.29,neck+31,28.65,8.16,long?94:98,p.ink,top);
  g.label(-skirt-.32,y+1,neck+32,24.7,7.58,106,p.ink,face(-1));
  if(g.tier){
    const n=g.tier===2?48:32;
    for(let j=0;j<n;j++){
      const a=TAU*j/n,X=Math.cos(a),Y=Math.sin(a);
      g.box(X*(skirt+1.26),y+Y*(skirt+1.26),z-8,1.58,1.64,9,p.rib,0,[0,0,a]);
      g.box(X*(skirt+.01),y+Y*(skirt+.01),neck+21,1.5,1.03,j%4===0?6:3,j===n/4?p.amber:p.ink,0,[0,0,a]);
    }
    for(let j=0;j<24;j++){
      const a=j*TAU/24;
      g.box(Math.cos(a)*(cap+.45),y+tube+11,tower+Math.sin(a)*(cap+.45),1.59,j%4===0?7.3:4,1.21,p.ink,0,[0,-a,0]);
    }
  }
  if(long){
    // A mechanical zero-stop and offset spirit level beside the scope.
    g.cyl('y',0,y+tube+7,tower,cap+1.24,5.2,p.machined,18);
    g.cyl('y',0,y+tube+4,tower,cap+.91,1.57,p.amber,18);
    g.box(-29,y-8,tower+half,39,18,17,body,2.91);
    g.box(-34,y-7,tower+half+8,24,11,3,p.slot,1.27);
    g.cyl('x',-34,y-7,tower+half+10,3.87,21,glass(0x6c7826),11);
    g.ball(-33,y-7,tower+half+13,4.1,3.11,1.86,lit(0xa0b843),8,6);
    for(const k of sides)g.box(-33+k*5,y-7,tower+half+13,1,8,1.2,p.carbon);
  }else{
    // Low power prism with a shielded side battery and rubber eye bell.
    g.box(-32,y-5,-109,37,31,69,body,4.56);
    g.box(-39,y-5,-108,23,23,74,p.carbon,3.13);
    g.cyl('z',-39,y-5,-75,11,18,p.blued,13);
    g.cyl('z',-39,y-5,-65,8,2.3,p.machined,13);
    g.box(-39,y-5,-63.72,12.6,2.1,.72,p.slot,0,[0,0,.62]);
    g.label(-50.91,y-5,-110,41,9,113,p.ink,face(-1));
  }
}

function polarStock(g,s,h,m){
  // A two-layer laminated cheek stock with an open slot and an adjustable shoe.
  shell(g,[[85,-11,16,24,.71],[114,-5,22,27],[146,-3,24,29],[238,-5,25,28],
    [270,-8,22,28],[290,-13,22,23,.69]],p.walnut,.57,true);
  g.plate([[103,-28],[138,-25],[249,-91],[273,-83],[277,-117],[199,-112],[156,-85],[112,-51]],35,m,3.8);
  g.plate([[249,9],[281,14],[297,7],[301,-109],[278,-119],[254,-73]],47,frost,3.91);
  g.box(0,24,204,55,24,122,p.rubber,8);
  g.box(0,35,203,53,8,114,cloth(0x77786a),3.7);
  for(const k of sides){
    for(const z of [153,252]){
      g.box(26*k,17,z,5.6,34,12,p.wrap,1.42);
      stud(g,k,28,9,z,3.4);
    }
    g.box(k*24,-31,278,4.99,78,18,p.carbon,1.72);
    for(let i=0;i<5;i++)g.box(k*26.76,-55+i*12,278,1.04,3.11,12,p.bolt);
    h.screw(g,k,26,-51,278,5.61);
    h.screw(g,k,19,-94,219,3.87);
    if(g.tier){
      g.seam([[k*23,36,151],[k*23.17,36,195],[k*23,36,252]],p.ink,.49,5.25);
      g.seam([[k*24,9,154],[k*24.61,-4,196],[k*24.4,-4,241]],p.walnut,.61,7.3);
    }
  }
  g.box(0,-61,301,48,113,15,p.blued,2.5);
  seal(g,316,-46,49,146,.015);
  sling(g,22,-98,246,-1,7.86);
}
function winter({body:g,mag,bolt:b},s,h,m){
  polarStock(g,s,h,m);
  const {front,end,muzzle:z}=s;
  g.plate([[front,8],[-128,18],[58,18],[104,6],[109,-31],[42,-54],[-42,-49],
    [-136,-62],[front,-31]],47,m,3.5);
  g.cyl('z',0,6,-36,21.33,237,frost,18);
  g.box(0,26,-35,38,12,229,p.blued,3.2);
  g.plate([[-139,-17],[-48,-21],[-42,-64],[-129,-71]],49,cast,3.31);
  h.upperRail(g,-144,66,s.railY,22);
  idPlate(g,s,35,24,-10,-55,h,67);controls(g,23,-32,7,m,h);
  for(const k of sides){
    g.box(25*k,-48,-89,2.91,18,66,frost,1.37);
    g.label(26.58*k,-48,-89,37,8,100,p.ink,face(k));
    stud(g,k,24,-26,-144,4.7);
    stud(g,k,24,-18,74,4.31);
  }
  // The handle point is identical to the bolt-hand constraint in op-arms.
  g.box(21,6,-41,6,25,126,p.slot,2.53);
  b.cyl('z',15,6,-40,11,117,p.bolt,17);
  b.box(26,8,-51,3.41,6,85,p.machined,1.3);
  b.cyl('z',0,3,69,17.2,63,p.blued,18);
  b.cyl('z',0,3,97,15,14,p.machined,16);
  b.cyl('z',0,3,104,11,4,p.carbon,14);
  b.cyl('z',0,3,107,5,3,p.red,12);
  b.tube([14,-.4,54],[33,-4,54],7,p.bolt,12);
  b.tube([33,-4,54],[53,-28,54],6.38,p.machined,12);
  b.ball(60,-31,54,12.18,12.64,13.53,p.rubber,15,10);
  b.cyl('x',68,-31,54,8.4,5,p.blued,11);
  b.cyl('x',71,-31,54,4.67,2,p.slot,7);
  feedBox(mag,s.mag,81,127,38,-3,p.machined,false);
  shell(g,[[end,-14,18,17,.74],[end+14,-12,25,21],[-389,-11,27,28],
    [-251,-9,28,29],[-202,-6,26,33],[front,-6,24,32,.71]],frost,.45);
  for(const k of sides){
    g.plate([[end+18,-3],[front-17,1],[front-16,-23],[end+29,-22]],3,m,1.28,k*25.4);
    for(let j=0;j<7;j++){
      const at=end+43+j*36;
      g.box(k*27,-11,at,3.45,10.16,21,p.slot,1.54,[.32,0,0]);
      if(g.tier)g.box(k*28.84,-15,at,1.07,1.56,18,p.bolt);
    }
    stud(g,k,27,-11,end+21,3.77);stud(g,k,27,-13,front-15,3.48);
  }
  g.cyl('z',0,0,(z+front)*.5,15.3,front-z,p.blued,19,17.51);
  // Canvas thermal wrap with overlapping bands and zig-zag lacing.
  const textile=cloth(0x909183),web=cloth(0x454f4d);
  g.cyl('z',0,0,-539,17.77,129,textile,18);
  for(let j=0;j<7;j++)g.cyl('z',0,0,-594+j*18,18.51,6.26,j%2===0?web:p.rib,18);
  const laces=[];
  for(let j=0;j<11;j++)laces.push([-14.42,7.9+(j%2)*6,-594+j*10.82]);
  g.hose(laces,1.42,web,5);
  for(const at of [-623,-641,-659])g.cyl('z',0,0,at,17.4,6,cast,16);
  bipod(g,end+35,-40,217);
  brake(g,z,18.4,85,1);
}
function tide({body:g,mag,bolt},s,h,m){
  const {front,end,muzzle:z}=s;
  g.plate([[front,18],[-152,29],[78,29],[103,12],[95,-23],[50,-47],[-41,-47],
    [-67,-64],[-139,-64],[front,-33]],47,m,3.61);
  g.box(0,26,-32,39,10,231,p.blued,2.64);
  g.plate([[-141,-24],[-46,-24],[-47,-68],[-129,-73]],53,ceramic,3);
  g.box(0,-17,-32,49,6,241,p.carbon,1.19);
  h.upperRail(g,front+11,82,s.railY,23);
  idPlate(g,s,36,23.5,2,-82,h,74);controls(g,24,-31,13,m,h);
  port(g,bolt,24,2,-92,74);charging(g,bolt,25,1,-9,80,1,false);
  rear(g,44,20,94,36,h,m);
  for(const k of sides){
    g.label(k*26.9,-48,-91,38,7.23,8,p.bone,face(k));
    h.screw(g,k,24,-2,66,4.31);
    h.screw(g,k,24,-11,front+14,4.31);
    g.box(k*23,17,-39,3.56,4.72,186,p.gray,1.2);
  }
  feedBox(mag,s.mag,77,165,38,-14,p.blued);
  g.box(0,-12,113,51,63,48,p.carbon,5.46);
  g.cyl('y',-22,-11,113,9.52,63,p.blued,13);
  for(let j=0;j<4;j++)g.cyl('y',-22,9-j*12,113,10.52,4.71,p.machined,13);
  g.tube([0,-2,116],[0,0,277],16,p.blued,13);
  g.tube([0,-30,120],[0,-90,274],10.51,p.carbon,13);
  g.plate([[255,14],[294,17],[303,-113],[264,-105],[249,-63]],41,m,3.61);
  g.box(0,11,210,47,27,121,ceramic,5.14);
  g.box(0,22,211,51,13,127,p.rubber,4.71);
  for(const k of sides){
    g.box(24*k,9,206,4,12,86,p.blued,1.67);
    for(let j=0;j<7;j++)g.box(26.5*k,10,171+j*11,2.62,7,6,p.slot,.73);
    stud(g,k,21,-49,279,5.63);
  }
  seal(g,307,-48,46,137,-.039);
  guardPanels(g,front,end,26,5,m,2);
  h.upperRail(g,end+5,front-14,s.railY,22);
  g.box(0,-31,-262,39,10,137,p.rubber,3.76);
  g.cyl('z',0,0,-425,14.96,118,p.blued,18);
  g.cyl('z',0,0,end-14,17.73,34,p.machined,16);
  suppressor(g,-444,z,0,22.1,ceramic,false);
  g.box(0,28,-328,44,23,68,m,4.38);
  g.cyl('z',-23,26,-337,13,84,p.carbon,14);
  g.cyl('z',-23,26,-380,10,3,p.ice,14);
  g.label(0,39.64,-334,28,10,20,p.amber,top);
  g.hose([[-24,26,-292],[-17,29,-277],[-13,34,-247],[-11,39,-205]],1.82,p.rubber,7);
  sling(g,26,-16,end+14,-1,6.8);
}
export function makeScout(id,parts,s,h,m){
  if(id===35)winter(parts,s,h,m);else tide(parts,s,h,m);
  scope(parts.optic,s,h,id===35,m);
}
