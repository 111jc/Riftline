import {HALF,TAU,trim,cloth,iron,tone,glass} from './op-geometry.js';
import {p,sides,top,face,shell,seal,sling,charging,port,controls,idPlate,rear,frontPost,bipod,ported,brake,mouth} from './op-longarms-parts.js';
import {railReceiver,shoulder,forebody,barrel,stampedMag,steel,nickel,dark,phosphate,coyote,moss,web,tan,ash} from './op-series-parts.js';
import {feedBox} from './op-longarms-vanguard.js';
import {stud,flute,suppressor,scuff} from './op-sidearms-kit.js';

// The thumb aperture, cheek rest and adjustable butt shoe are independent
// shapes. The open region is not a black decal.
function thumbStock(g,h,m,id){
  const winter=id===44||id===76,walnut=id===67||id===70,compact=id===70;
  const toe=compact?292:winter?337:319;
  const shellMat=walnut?p.walnut:m;
  const cheekMat=id===76?web:id===67?p.lacquer:p.rubber;
  const y0=compact?-8:3;
  g.plate([[70,y0+11],[92,20],[toe-32,y0+15],[toe-14,0],[toe-18,-35],
    [180,-30],[143,-32],[119,-39],[105,-64],[84,-86],[63,-77],[44,-34]],
    winter?51:43,shellMat,4.13);
  g.plate([[43,-104],[76,-123],[119,-104],[225,-88],[toe-24,-109],[toe-20,-132],
    [220,-118],[121,-126],[76,-151],[37,-154]],winter?35:29,shellMat,3.53);
  g.plate([[toe-69,0],[toe-19,12],[toe-12,-127],[toe-51,-131],[toe-78,-91]],45,shellMat,3.26);
  if(winter||id===77){
    g.plate([[121,-27],[152,-21],[179,-95],[149,-115],[126,-89]],34,m,3.14);
    g.box(0,-49,203,22,10,89,dark,2.66,[.078,0,0]);
    g.cyl('y',0,-66,214,8.68,58,p.machined,13);
    for(let j=0;j<4;j++)g.cyl('y',0,-63+j*6.2,214,9.64,2.41,p.carbon,10);
  }else{
    g.plate([[141,-18],[161,-16],[185,-103],[157,-113],[144,-92]],24,p.walnut,3.12);
    g.tube([0,-107,155],[0,-99,toe-54],7.63,p.blued,11);
  }
  for(const at of [toe-152,toe-92]){
    g.cyl('y',0,13,at,6.2,28,steel,10);
    g.cyl('y',0,17,at,8.09,6,p.carbon,10);
  }
  const cheekZ=toe-120;
  g.box(0,23+y0,cheekZ,55,20,130,cheekMat,6.43);
  g.box(0,34+y0,cheekZ,51,8,120,walnut?p.rubber:cheekMat,3.57);
  for(const side of sides){
    g.box(side*24.7,-7,cheekZ,3.27,21,115,winter?phosphate:dark,1.32);
    g.box(side*26,-8,cheekZ,2.43,7,78,p.slot,1.13);
    for(const z of [toe-162,toe-84])stud(g,side,26.5,-8,z,3.63);
    stud(g,side,winter?26:23,-41,93,4.68);
    g.box(side*23,-45,toe-41,5.91,91,14,p.carbon,1.77);
    for(let i=0;i<6;i++)g.box(side*26.4,-72+i*11,toe-41,1,3.64,11,p.machined);
    h.screw(g,side,26,-34,toe-41,5.23);
    h.screw(g,side,24,-109,toe-34,4.07);
    g.label(side*26.13,-36,93,20.11,8,62,p.ink,face(side));
    if(g.tier)g.seam([[side*21,36+y0,cheekZ-51],[side*21,36+y0,cheekZ+51]],p.ink,.54,5.36);
  }
  g.box(0,-54,toe-13,48,151,14,p.blued,3.27);
  seal(g,toe+3,-56,51,157,.013);
  sling(g,25,-87,toe-43,-1,7.58);
}

function straightPull({body:g,mag,bolt:b},id,s,h,m){
  const rearFeed=id===78,heavy=id===79,service=id===73;
  const width=heavy?32:rearFeed?28:25;
  const {hiltZ:z,front:a,mag:feed}=s,tail=rearFeed?206:99;
  const skin=heavy?coyote:service?phosphate:m;
  g.plate([[a,17],[a+24,25],[tail-32,24],[tail,16],[tail,-24],[tail-24,-37],
    [53,-43],[26,-54],[-31,-54],[a,-26]],width*2,skin,4.1);
  g.cyl('z',0,5,(tail+a)*.5,heavy?25.3:21.76,tail-a-4,dark,20);
  g.box(0,s.railY-8,(a+79)*.5,42,14,71-a,phosphate,3.29);
  h.upperRail(g,a+9,64,s.railY,23);
  g.plate([[feed-51,-24],[feed+51,-24],[feed+46,-72],[feed-51,-69]],width*2+2,skin,3.36);
  for(const side of sides){
    const x=width*side;
    g.box(x,-17,(a+tail)/2,3.24,5.55,tail-a-36,p.gray,1.62);
    g.box(x+side,-43,feed,4.2,23.5,76,phosphate,1.6);
    g.label(x+side*3.23,-41,feed,52.33,9.55,h.label(id),p.bone,face(side));
    g.label(x+side*3.27,-50,feed,36.15,5.3,heavy?103:100,p.ink,face(side));
    g.box(x+side*2.14,-61,feed+18,4.37,8.71,39,steel,1.48);
    for(const k of [a+11,tail-16])stud(g,side,width+1,-12,k,4.2);
    if(g.tier)scuff(g,x+side*.9,-5,a+72,103);
  }
  idPlate(g,s,id,width,1,Math.min(-33,a*.37),h,73);
  controls(g,width,-28,19,m,h);
  // Optical housing remains still as this separate handle lifts and travels
  // along the bolt. Hilt position is the rig's exact hand constraint.
  g.box(width,4,z-66,3.7,27,114,p.slot,2);
  b.box(width+1.42,4,z-67,5.17,21,107,nickel,2);
  b.box(width+4,4,z-75,2.08,7.61,78,dark,1);
  b.cyl('z',0,4,z+13,20.8,75,p.blued,17);
  b.cyl('z',0,4,z+44,19.61,13,steel,17);
  b.cyl('z',0,4,z+52,13.22,7.61,p.carbon,13);
  b.cyl('z',0,4,z+56,5.38,5.2,p.red,11);
  b.tube([18,0,z],[34,-5,z],7.25,steel,12);
  b.tube([34,-5,z],[57,-29,z],6.72,nickel,11);
  b.ball(60,-31,z,13.64,13.41,14.13,p.rubber,15,11);
  b.cyl('x',68,-31,z,9.79,8.72,steel,12);
  b.cyl('x',73,-31,z,5.9,2,p.slot,8);
  for(const k of sides)g.cyl('x',k*width,-31,-27,5.22,6.26,steel,11);
  feedBox(mag,feed,heavy?104:service?78:84,s.capacity>=9?155:heavy?147:127,heavy?48:38,service?0:-3,steel,false);
}

function ice({body:g},s,h,m,id){
  const camo=id===76,front=s.front,end=s.end;
  thumbStock(g,h,m,id);
  // A deep-sided composite stock ends well before the free-floating flutes.
  g.plate([[front+3,14],[end+23,13],[end,-1],[end+4,-38],
    [end+22,-51],[front+9,-53]],54,m,5.4);
  g.box(0,-40,(front+end)/2,42,20,front-end-27,phosphate,3.3);
  for(const k of sides){
    g.plate([[end+21,-6],[front-10,-10],[front-18,-36],[end+26,-37]],3.22,tone(m,.67),.76,k*27);
    for(let i=0;i<6;i++){
      const z=end+35+(front-end-61)*i/5;
      g.box(k*29.09,-18,z,2.3,11.29,23,p.slot,.94,[-.25,0,0]);
      g.box(k*30.36,-23,z,1.36,1.61,18,steel);
    }
    for(const z of [front-16,end+16])stud(g,k,28,-32,z,4.64);
    if(g.tier)g.label(k*29.2,-31,front-81,56,5.61,117,p.ink,face(k));
  }
  const tip=s.muzzle;
  g.cyl('z',0,0,(tip+front)*.5,16.15,front-tip,dark,22,18.2);
  g.cyl('z',0,0,end-112,17.44,216,steel,21);
  flute(g,0,0,end-112,17.47,203,12,p.carbon);
  for(const z of [end-32,end-213,tip+92])g.cyl('z',0,0,z,18.32,12,phosphate,19);
  brake(g,tip,19.24,74.52,1);
  g.tube([0,22,end+4],[0,21,tip+98],2.3,nickel,8);
  g.box(0,22,(end+tip+100)*.5,19.65,1.6,end-tip-100,p.rubber);
  g.box(0,12,tip+95,17,25,11,p.blued,2);
  if(camo){
    g.cyl('z',0,0,end-104,21.2,197,tan,22);
    for(let j=0;j<5;j++)g.cyl('z',0,0,end-28-j*40,22.14,12,web,19);
    const cord=[];
    for(let i=0;i<=67;i++){
      const a=TAU*i/12;
      cord.push([22.14*Math.sin(a),22.14*Math.cos(a),end-15-i*2.51]);
    }
    g.hose(cord,1.41,p.wrap,5);
  }
  bipod(g,end+31,-57,234);sling(g,27,-23,front-39,1,7);
}

function fortress({body:g},s,h,m,id){
  const straight=id===79,front=s.front,end=s.end,width=straight?34:39;
  const upper=straight?coyote:phosphate;
  // Massive bridge over the shoulder, toe rail, support monopod and bipod.
  g.box(0,-5,205,69,79,205,m,9.72);
  g.plate([[117,-24],[307,-42],[338,-66],[334,-131],[289,-125],[179,-57],[123,-55]],64,upper,5.64);
  g.box(0,36,213,71,26,166,p.rubber,6.98);
  g.box(0,48,212,69,11,139,straight?tan:web,4.67);
  for(const k of sides){
    g.box(k*34.72,-1,211,7.36,42,167,p.gray,3.31);
    g.box(k*39,-8,216,4.73,20,126,p.edge,1.85);
    for(let j=0;j<5;j++)g.box(k*40,-11,178+19*j,2.1,11.7,9.66,steel,1.3);
    for(const at of [145,276])h.screw(g,k,38,1,at,5.2);
    for(let j=0;j<5;j++)g.box(k*33,-72-j*6,259+j*14,4,24,7,p.carbon,1.27,[.23,0,0]);
  }
  g.cyl('y',0,-116,276,10,71,steel,13);
  g.cyl('y',0,-154,276,16,14,p.rubber,13);
  seal(g,344,-53,69,181,-.029);
  const length=front-end,mid=(front+end)*.5;
  g.box(0,-4,mid,43,66,length,steel,6.65);
  for(const k of sides){
    const cuts=[];
    for(let j=0;j<8;j++){
      const at=end+29+(length-58)*j/7;
      if(straight)cuts.push([at,1,31,22]);
      else cuts.push([at,14,26,21],[at,-14,26,21]);
    }
    ported(g,k,width-2,end+4,front-5,1,62,cuts,m,5);
    g.box(k*(width-9),30,mid,17,14,length-10,upper,2.91,[0,0,k*.51]);
    g.box(k*(width-8),-31,mid,17,14,length-10,m,2.83,[0,0,-k*.55]);
    for(const at of [front-16,end+14])stud(g,k,width+1,0,at,6.27);
  }
  g.box(0,35,mid,54,11,length-11,upper,3.31);
  h.upperRail(g,end+4,front-8,43,27);
  g.cyl('z',0,0,(s.muzzle+end)*.5,22.6,end-s.muzzle,p.blued,22);
  g.cyl('z',0,0,end-54,26.4,104,upper,19);
  for(let j=0;j<9;j++)g.cyl('z',0,0,end-8-j*11.24,27.52,4.27,dark,18);
  g.cyl('z',0,0,s.muzzle+99,25.87,25,nickel,18);
  g.box(0,0,s.muzzle+46,straight?71:86,55,87,upper,5.67);
  for(const k of sides)for(let j=0;j<3;j++){
    g.box(k*(straight?35.38:42.48),0,s.muzzle+19+21*j,2.21,32,13,p.slot,1,[-.37,0,0]);
    g.box(k*14,27.61,s.muzzle+19+21*j,17,1.46,10.7,p.carbon);
  }
  mouth(g,s.muzzle,24.5,11.3);
  bipod(g,end+53,-58,262);
  if(!straight){
    g.cyl('x',37,21,-275,12,31,steel,15);
    g.tube([43,18,-274],[61,79,-311],8,steel,12);
    g.tube([61,79,-311],[61,79,-443],11.6,p.rubber,12);
    for(let j=0;j<10;j++)g.cyl('z',61,79,-325-j*11,12.31,4.3,p.rib,11);
  }
}

function scout({body:g},id,s,h,m){
  const end=s.end;
  if(id===78){
    g.box(0,3,173,57,49,165,m,6.3);
    g.box(0,24,208,59,21,131,p.rubber,5.9);
    g.plate([[195,13],[263,9],[270,-94],[251,-108],[195,-61]],47,phosphate,4.3);
    g.plate([[57,-18],[103,-25],[88,-94],[53,-136],[37,-115]],31,m,2.33);
    seal(g,278,-39,57,131,-.033);
    // A spare magazine in a visible front caddy and a high-mounted folded bipod.
    g.box(0,-55,-92,43,82,67,steel,4);
    for(const k of sides)for(let i=0;i<4;i++)g.box(22*k,-64,-112+i*14,3,51,7.53,p.carbon,.91);
    forebody(g,s,h,m,'vents',6,30);
    g.box(0,33,-237,31,16,216,phosphate,3.27);
    h.upperRail(g,-337,-109,48,24);
    for(const k of sides){
      g.cyl('x',k*31,29,-329,11,18,p.blued,12);
      g.tube([k*35,28,-337],[k*44,20,-547],6.3,steel,11);
      g.box(k*44,20,-550,16,21,33,p.rubber,2.13);
      stud(g,k,37,27,-329,5.12);
    }
    barrel(g,s,'brake',16.59);
  }else{
    if(id===77)thumbStock(g,h,p.lacquer,id);
    else shoulder(g,h,m,108,id===73?307:341,id===73?'sporter':'scar',1.19);
    forebody(g,s,h,m,id===75?'triangle':id===77?'darkwood':'wrapped',id===73?7:6,27);
    barrel(g,s,id===73?'ribbed':id===77?'cone':'brake',16.91);
    if(id===77){
      // Carry handle folds toward the offset side of the barrel.
      g.tube([31,8,-218],[50,59,-234],6,steel,9);
      g.tube([50,59,-234],[50,59,-322],10.44,p.walnut,13);
      g.tube([50,59,-322],[29,9,-339],6,steel,9);
    }
    if(id!==73)bipod(g,end+35,-41,209);
    else sling(g,24,-19,end+16,-1,8.41);
  }
}

function marksman(parts,id,s,h,m){
  const {body:g,bolt,mag}=parts;
  const style={
    67:['thumb','wood','ports',5],68:['rails','quad','ribbed',6],
    69:['wood','darkwood','plain',5],70:['thumb','rib','silent',7],
    71:['scar','slots','brake',7],72:['fixed','vents','wrapped',7]
  }[id];
  const east=id===67||id===69||id===70;
  railReceiver(g,bolt,id,s,h,m,94,east?22:25,east?'blue':id===72?'desert':'cold');
  if(style[0]==='thumb')thumbStock(g,h,m,id);
  else shoulder(g,h,id===68?phosphate:m,106,id===69?318:331,style[0],1.06);
  forebody(g,s,h,m,style[1],style[3],east?24:26.7);
  barrel(g,s,style[2],id===70?14.81:13.35);
  const cap=id===67||id===70||id===69?123:168;
  feedBox(mag,s.mag,east?68:82,cap,37.14,east?-14:-6,p.blued,!east);
  if(east){
    frontPost(g,s.muzzle+(id===70?36:71),id===70?22:14,true);
    g.cyl('z',0,15,s.end-24,9.4,61,p.blued,12);
    g.tube([0,14,s.end-42],[0,3,s.end-66],7.04,steel,10);
    if(id===69){
      g.tube([0,-21,s.end-7],[0,-23,s.muzzle+72],4.58,steel,8);
      g.cyl('x',0,-18,s.muzzle+76,7,23,dark,9);
      g.box(0,-22,s.muzzle+153,5,14,131,phosphate,2);
    }
  }else{
    bipod(g,s.end+31,-41,id===68?165:211);
    g.box(0,-34,s.hand,42,18,116,p.rubber,3.17);
    if(id===71){
      g.box(-36,14,s.end+74,24,37,126,phosphate,4.3);
      g.cyl('z',-38,14,s.end+15,15.53,37,p.blued,13);
      g.lens(-38,14,s.end-3.7,12.1,glass(0x1b4658),[0,Math.PI,0]);
      g.hose([[-46,15,s.end+129],[-47,23,s.end+145],[-22,37,s.end+169],[-6,38,s.end+184]],2.31,p.rubber,7);
    }
  }
}

export function longRange(id,parts,s,h,m){
  if(id>=67&&id<=72)return marksman(parts,id,s,h,m);
  if(id===74){
    railReceiver(parts.body,parts.bolt,id,s,h,m,117,34,'cold');
    feedBox(parts.mag,s.mag,103,196,48,0,phosphate,false);
  }else straightPull(parts,id,s,h,m);
  if(id===44||id===76)ice(parts,s,h,m,id);
  else if(id===74||id===79)fortress(parts,s,h,m,id);
  else scout(parts,id,s,h,m);
}
