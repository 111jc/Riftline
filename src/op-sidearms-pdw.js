// Compact automatic weapons. Geometry is split into independent receiver,
// feed device, travelling handle and optic batches by the parent view rig.
import {TAU,HALF,PI,rad,paint,iron,rubber,trim,surface,tone,lit,glass} from './op-geometry.js';
import {M,sides,sideLabel,top,face,barrelLoft,stud,backStud,scuff,rail,front,flute,lightUnit,suppressor,sight} from './op-sidearms-kit.js';

function switchgear(g,id,x,y,z,wide=false){
  const r=wide?8.68:7.31;
  for(const s of sides) {
    const xx=x*s;
    g.cyl('x',xx,y,z,r,3.42,M.blackened,16);
    g.cyl('x',xx+2.03*s,y,z,r-.77,2.57,M.hard,16);
    g.box(xx+3.21*s,y-1.67,z+8,4.13,r,23.73,M.iron,1.74,[-.218,0,0]);
    g.box(xx+5.49*s,y-2.14,z+13.36,1.88,6.12,11,M.carbon,.77,[-.218,0,0]);
    g.cyl('x',xx+4.73*s,y,z,3.48,2.1,M.void,10);
    g.box(xx+s*5.4,y,z-1.2,.61,1.2,8.74,M.chalk,0,[.16,0,0]);
    for(let j=0;j<3;j++){
      const a=.2+j*.61;
      g.box(xx+s*.98,y+Math.sin(a)*(r+4.41),z-Math.cos(a)*(r+4.41),.82,1.66,3.34,j===0?M.chalk:M.stop,0,[a,0,0]);
    }
    if(s<0){
      sideLabel(g,s,x+.6,y+14.31,z-1.2,22.4,5.58,id===11?16:44,M.etch);
      if(g.tier)for(let j=0;j<4;j++)g.box(xx+6.52*s,y-2,z+9.22+2.52*j,.71,5.3,.78,M.hard,0,[-.26,0,0]);
    }
  }
}
function sling(g,x,y,z,side=1,size=8.1){
  g.cyl('x',x+side*2.1,y,z,size*.747,7.54,M.blackened,12);
  g.cyl('x',x+side*6.21,y,z,size*.49,2.07,M.hard,10);
  g.ring(x+side*6.11,y-5.33,z,size,1.36,M.hard,16,5,[0,HALF,.21]);
}
function pad(g,z,high,low,w){
  const h=high-low,mid=(high+low)*.5;
  g.box(0,mid,z,w,h,17.61,M.blackened,4.61,[.063,0,0]);
  g.box(0,mid,z+6.74,w-.93,h-4.02,12.2,M.pad,4.55,[.063,0,0]);
  for(let j=0;j<13;j++){
    const y=low+8+(h-16)*j/12;
    g.box(0,y,z+12.18+.063*(y-mid),w-6.81,2.14,2.69,M.knurl);
  }
}
function rearPlate(g,z,y,w,h){
  g.box(0,y,z,w,h,7.9,M.blackened,2.43);
  g.box(0,y,z+4.13,w-5,h-6,2.17,M.iron,.92);
  for(const s of sides) {
    backStud(g,s*(w*.5-8.67),y+h*.27,z+5.13,2.57);
    backStud(g,s*(w*.5-8.67),y-h*.27,z+5.13,2.47);
  }
  g.label(0,y,z+5.51,w*.57,7.36,12,M.etch);
}
function frontSight(g,z,y,rad,kind=0) {
  g.box(0,y-rad-6.13,z,20.44,19.04,15.07,M.iron,1.89);
  g.cyl('x',0,y-rad-4.18,z,4.27,23.41,M.hard,10);
  if(kind===0){
    g.ring(0,y,z,rad,2.45,M.blackened,22,6);
    g.cyl('z',0,y,z,rad+1.71,9.67,M.iron,22,rad+1.71,true);
    g.ring(0,y,z+4.61,rad,1.57,M.hard,22,6);
    g.ring(0,y,z-4.61,rad,1.57,M.iron,22,6);
  }else for(const s of sides) {
    g.box(s*(rad-.51),y-1.13,z,4.46,rad*2+.9,15.75,M.blackened,1.44,[0,0,-s*.14]);
    g.box(s*(rad-.9),y-3.42,z+7.62,2.42,rad*1.51,1.95,M.hard,.64,[0,0,-s*.14]);
  }
  g.box(0,y-rad*.52,z,3.4,rad+3.56,6.3,M.blackened,.92);
  g.cyl('z',0,y-.77,z+2.97,1.31,2,idLight(kind),9);
}
function idLight(n){return n?M.lime:M.warning;}
function dwell(g,s,x,y,z,len,h,angle=0) {
  g.box(x*s,y,z,2.73,h,len,M.blackened,1.21,[angle,0,0]);
  g.box((x+1.38)*s,y+.65,z,1.39,h-3.21,len-4,M.void,.58,[angle,0,0]);
  g.box((x+1.94)*s,y-h*.5+1.32,z,.78,.977,len-4,M.hard,0,[angle,0,0]);
}
function magCurved(b,z,m){
  // Compression ribs follow the curve of each sidewall. Independent rings
  // define the silhouette in profile and the overlap at the feed lips.
  const stations=[[-201,-27,16,21],[-196,-26,16.8,21.5],[-166,-15.4,16.34,21.07],
    [-131,-7.2,16.3,20.91],[-97,-2.14,16.1,20.76],[-60,0,15.82,20.31],[-18,0,15.66,19.68]];
  b.loft(stations.map(([y,dz,w,l])=>[y,0,z+dz,w,l]),M.iron,16,.32);
  b.box(0,-198,z-27,36.79,12.31,48.11,M.carbon,2.74,[.29,0,0]);
  b.box(0,-202,z-28,35.32,4.62,47.74,M.hard,1.73,[.29,0,0]);
  for(const s of sides){
    for(const dx of [-10.96,0,10.96]){
      const path=stations.slice(1,-1).map(([y,d,hw])=>[s*(hw-.04),y,z+d+dx]);
      b.hose(path,1.63,M.blackened,6);
      if(b.tier)b.hose(path.map(([x,y,z])=>[x+s*.77,y,z+.81]),.483,M.hard,4);
    }
    for(let k=0;k<4;k++)b.cyl('x',s*16.59,-90-19.4*k,z-3.8-k*3.01,1.28,1.19,M.void,8);
    sideLabel(b,s,17.43,-179,z-19.5,25,6,56,M.etch);
  }
}
function magStrip(b,z,long){
  const h=long?246:202,depth=long?40:45,w=long?31:35,angle=long?.059:-.026;
  const tube=long?M.blackened:M.polymer;
  const offset=(h-16)*Math.sin(angle)*.5;
  b.under([0,-(h+16)*.5,z-offset],[angle,0,0],g=>{
    const n=h-16;
    g.box(0,0,0,w,n,depth,tube,4.26);
    g.box(0,-n*.5+5,0,w+5.11,15.73,depth+6.02,M.carbon,3.35);
    g.box(0,-n*.5+.4,0,w+6.27,4.28,depth+6.45,M.trim,1.74);
    for(const s of sides) {
      const x=w*.5;
      if(long){
        for(let i=0;i<4;i++)g.box(s*(x+.56),-n*.5+18+i*7.23,0,1.71,3.43,depth-8,M.polymer,.83);
        g.box(s*x,-8,4,2.41,92,10.66,M.hard,.94);
        g.box(s*(x+1.28),-8,4,1.47,87,7.31,M.void,.63);
        for(let j=0;j<10;j++)g.box(s*(x+2.07),-45+j*8.31,4,.98,5.06,5.38,M.brass,.428);
        g.box(s*(x+.26),-19,-8,1.92,104,3.71,M.iron,.85);
      }else{
        g.box(s*(x-.57),-18,0,2.23,119,35.74,M.carbon,1.07);
        for(const t of [-1,1])g.box(s*(x+.37),-23,t*12.91,1.51,105,3.73,M.knurl,.74);
        for(let k=0;k<6;k++)g.box(s*(x+.93),-66+k*14.63,0,2.48,5.36,32.9,M.polymer,1.11);
        g.box(s*(x+2.12),-21,5,.767,66.32,7.1,M.void,.35);
        for(let k=0;k<5;k++)g.box(s*(x+2.57),-46+k*11.98,5,.55,7.26,5.26,M.brass,.221);
      }
      sideLabel(g,s,x+2.16,-n*.5+12,0,26.52,5.42,48,M.etch);
    }
    g.box(0,-n*.5+12,0,w+3.67,2.11,depth+4.67,long?M.warning:M.iron,.93);
  });
}

function silenced(g,mag,bolt,spec,m,helpers){
  helpers.grip(g,1,m);
  // Rolled upper tube with a separate stamped lower and a collapsible,
  // twin-rod stock. The short circular sight drum is visible from the rear.
  g.cyl('z',0,1.4,-29,23.43,237,m,24);
  g.cyl('z',0,1.4,78,25.29,22,M.blackened,22);
  // Phosphate rear plug. The angled ring catches a thin glint while the
  // recessed centre remains matte under a bright sky probe in ADS.
  g.cyl('z',0,1.4,89.65,23.72,2.79,M.pad,28);
  g.cyl('z',0,1.4,91.01,19.48,1.74,M.carbon,26);
  g.ring(0,1.4,91.17,21.54,1.33,M.iron,26,5);
  g.box(0,-1.33,92.03,21.68,21.74,3.06,M.knurl,1.46);
  g.label(0,3.81,93.71,16.33,4.07,75,M.etch);
  for(const s of sides){
    backStud(g,s*14.81,3.21,91.73,2.03);
    g.box(9.74*s,9.68,92.29,3.91,1.03,1.71,M.hard);
  }
  for(let j=0;j<4;j++)g.box(0,-1.61-j*2.62,93.92,14.92,1.11,1.07,M.pad);
  g.plate([[-130,2],[75,2],[87,-19],[65,-44],[41,-51],[-47,-47],[-56,-58],[-115,-58],[-122,-22]],39.4,M.polymer,3.17);
  g.box(0,-21.21,-82,42.72,58.61,57.93,M.iron,3.34);
  g.box(0,-61.28,-84,42.22,14.71,54.36,M.blackened,2.59);
  g.cyl('x',0,-51.88,-112.32,5.31,47.27,M.hard,12);
  g.plate([[-58,-65],[-43,-67],[-38,-75],[-48,-82],[-53,-76]],8.42,M.hard,1.23);
  for(const s of sides){
    const x=s*20;
    g.box(x,-3.86,-27.17,5.88,7.39,205.98,M.hard,1.34);
    g.box(x+s*2.97,-2.41,-29.17,1.41,3.63,195.32,M.iron,.61);
    g.box(x+1.77*s,-10.84,18.19,5.54,13.95,122.24,M.iron,1.24);
    g.box(x+4.79*s,-10.81,16.13,1.27,5.49,117.36,M.void,.6);
    g.box(x+s*2.41,-10.39,112.5,7.03,12.96,202.64,M.hard,1.51);
    g.box(x+s*3.95,-10.21,112.5,3.41,7.11,202.64,M.blackened,1.21);
    stud(g,s,23.4,-15.22,76.07,4.41);stud(g,s,21.28,-35.1,-101.41,3.78);
    sideLabel(g,s,21.82,-25.1,-80,34.5,9.11,75,M.chalk);
    sideLabel(g,s,21.84,-34.4,-80,23.22,5.47,7,M.etch);
    scuff(g,s*23.8,-3.11,-16,178);
  }
  switchgear(g,11,20,-29,-11);
  g.box(0,13,-35,22.67,20,104,M.blackened,3.13);
  rail(g,-107,4,31.6,21.6);
  g.box(0,16,52,25,19,41,M.blackened,2.19);
  g.cyl('y',0,29.3,53,12.31,9.1,M.iron,18);
  g.cyl('y',0,35.3,53,11.6,5.37,M.blackened,18);
  for(let j=0;j<8;j++){
    const a=TAU*j/8;
    g.box(Math.sin(a)*11.97,32.14,53+Math.cos(a)*11.97,3.1,8.31,1.92,M.hard,0,[0,a,0]);
  }
  g.ring(0,42.42,53,5.07,1.61,M.blackened,18,6);
  g.box(0,20.42,83.93,31.5,7.69,17.09,M.iron,2.41);
  backStud(g,0,20.4,92.61,3.1);
  sling(g,-22,-22,69,-1);
  g.box(0,-25,213.33,43.19,40.38,18.64,M.iron,4.02);
  g.plate([[202,-3],[224,3],[225,-104],[206,-106],[203,-80],[211,-44]],37.6,M.polymer,3.87);
  pad(g,228,5,-109,44.6);
  // An enclosed handguard with ribbed elastomer and a fully integrated can.
  g.cyl('z',0,0,-219,25.41,158,M.blackened,20);
  g.cyl('z',0,-2.41,-214,27.28,141,M.pad,22);
  for(let j=0;j<17;j++){
    const t=-151-j*7.96;
    g.cyl('z',0,-2.38,t,29.14,3.93,M.knurl,20);
    if(g.tier>1)g.cyl('z',0,-2.41,t-.99,29.28,.88,M.polymer,22);
  }
  g.cyl('z',0,0,-143,30.45,10.6,M.iron,20);
  g.cyl('z',0,0,-285,30.4,14.1,m,20);
  g.cyl('z',-7.58,19,-197.4,8.03,173,M.iron,16);
  g.cyl('z',-7.58,19,-274.7,8.91,14.41,M.hard,16);
  g.box(-14.61,17.58,-180.38,4.4,5.32,89.2,M.void,1.41);
  bolt.cyl('x',-19.62,17.71,-171,4.8,22.48,M.hard,12);
  bolt.cyl('x',-30.42,17.71,-171,7.29,19,M.blackened,12);
  for(let j=0;j<4;j++)bolt.cyl('x',-24.44-j*4.38,17.71,-171,7.74,1.69,M.polymer,12);
  bolt.box(22.21,6.13,-51.23,4.98,15.22,58.2,M.blackened,1.88);
  bolt.box(24.81,5.68,-51.31,1.17,9.75,44.32,M.hard,.51);
  suppressor(g,-286,spec.muzzle,0,23.74,M.iron,true);
  frontSight(g,-286.11,38.7,9.91);
  magCurved(mag,spec.mag,m);
}

function vector(g,mag,bolt,spec,m,helpers){
  helpers.grip(g,1,m);
  // Angular lower carrier, a deep magazine channel, a high straight bore
  // line and a forked shoulder brace set this gun apart even in silhouette.
  g.plate([[-238,-8],[-222,25],[-202,30],[64,30],[81,20],[81,-24],[67,-32],
    [23,-32],[2,-46],[-51,-49],[-58,-91],[-104,-106],[-133,-102],[-151,-74],[-154,-36],[-206,-34]],45.7,m,3.19);
  g.plate([[-150,-28],[-129,-30],[-112,-98],[-89,-119],[-61,-113],[-51,-50],[-45,-35],[-1,-32],
    [38,-42],[30,-51],[-47,-54],[-52,-136],[-111,-145],[-154,-115]],45.48,M.polymer,3.44);
  g.box(0,-128.2,-83.92,51.28,23.21,62.6,M.blackened,3.76);
  g.box(0,-138.34,-86,51.89,8.9,59.73,M.iron,2.42);
  g.box(0,26.5,-68,34.43,13.78,270.88,M.blackened,3.09);
  rail(g,-222,69,37.88,22.15);
  for(const s of sides){
    const x=23.4*s;
    g.plate([[-150,-28],[-131,-31],[-107,-97],[-82,-115],[-103,-125],[-136,-102]],3.91,M.hard,.96,x);
    g.plate([[-57,-40],[-23,-39],[-38,-59],[-40,-100],[-54,-115],[-71,-109]],4.03,M.trim,1.34,x);
    g.box(x+s*1.19,-78,-90,4.26,56.96,42.71,M.iron,1.92,[-.21,0,0]);
    g.box(x+s*3.36,-77,-90,1.11,43.62,34.5,M.void,.51,[-.21,0,0]);
    for(let j=0;j<5;j++){
      g.box(x+s*3.94,-59-j*8.62,-88-j*1.74,1.49,3.26,33,M.polymer,.66,[-.21,0,0]);
    }
    g.box(x+s*.63,9.24,-49,3.51,10.31,196.55,M.iron,1.23);
    g.box(x+2.41*s,10.19,-47.31,1.29,2.59,174.3,M.blackened,.51);
    g.box(x,-13.74,44.3,4.09,20.72,52.52,M.carbon,1.82);
    sideLabel(g,s,25.93,-13.34,44.4,29,11.07,76,M.chalk);
    sideLabel(g,s,23.76,-24.66,-99.21,47.42,7.52,12,M.blackened);
    sideLabel(g,s,23.62,-9.03,-122.3,38.22,8.62,20,M.carbon);
    sideLabel(g,s,25.38,-111.16,-64.44,18,5,23,M.etch);
    g.box(x+.118*s,-3.12,12.81,1.16,4.62,35,M.blackened,.46);
    for(let n=0;n<4;n++)g.box(x+s*.92,-3.24,3.46+6.19*n,.68,1.86,3.69,n<3?M.etch:M.warning);
    g.box(x+.49*s,-19.28,-128,2.87,4,22,M.hard,1.29);
    for(const [y,z] of [[19,53],[-33,-129],[-109,-121],[-125,-64],[19,-139],[-18,18]])stud(g,s,24.88,y,z,3.24);
    scuff(g,23.76*s,19,-28,181,M.honed);
    for(let j=0;j<3;j++)dwell(g,s,22.8,-12.15,-178-j*21.74,15.88,10.57,.19);
  }
  switchgear(g,12,22.94,-27.51,1.76);
  bolt.box(-26.39,10.66,-55.5,5.89,8.61,44.49,M.blackened,1.61);
  bolt.cyl('x',-31,10.63,-38,5.32,16.1,M.hard,11);
  bolt.box(-44.2,10.5,-46.16,21.07,10.52,28.2,M.polymer,3.51,[0,.21,0]);
  for(let j=0;j<4;j++)bolt.box(-52.3-j*.62,10.45,-54.02+j*5.1,2.04,8.43,2.17,M.knurl);
  bolt.box(24.13,9.48,-65,5.14,13.46,58.74,M.blackened,1.65);
  bolt.box(26.95,9.83,-65,.95,10.61,36.78,M.hard,.44);
  g.box(0,-29.11,-195,47.79,20.64,99.34,M.blackened,3.34);
  if(!spec.skipGrip){
    g.plate([[-254,-26],[-247,-56],[-225,-80],[-199,-80],[-178,-44],[-161,-40],[-163,-29]],42.51,M.pad,4.1);
    for(const s of sides)for(let j=0;j<4;j++)g.box(21.47*s,-50.64-j*5.43,-219-j*.44,1.22,2.67,32.41,M.knurl);
  }
  g.cyl('z',0,0,-248,16.74,77.24,M.iron,18);
  g.box(0,0,-240,45.11,48,28.2,M.blackened,5.58);
  g.cyl('z',0,0,-263.45,17.66,17.52,M.hard,16);
  g.box(0,0,-293.81,39.72,38.12,46.11,M.iron,6.22);
  for(let k=0;k<3;k++){
    const z=-307+k*12.07;
    g.box(0,19.21,z,24.3,.93,6.94,M.void,.42);
    for(const s of sides)g.box(s*19.89,.23,z,1.16,21.7,7.1,M.void,.46,[.186,0,0]);
  }
  front(g,spec.muzzle,0,15.98,6.01,M.blackened);
  // Skeletal struts, telescoping hardware and a low polymer cheek piece.
  rearPlate(g,81,1,50.7,59.4);
  g.cyl('y',-16.17,-1.43,91.17,8.39,52.8,M.iron,14);
  for(let s of sides){
    g.tube([s*14.63,9.67,85.71],[s*15.21,10.86,210],5.28,M.hard,10);
    g.tube([s*10,-17,86],[s*12,-72,211],4.81,M.blackened,10);
    g.plate([[177,13],[218,18],[231,4],[231,-91],[208,-82],[203,-24],[193,-7]],6.41,M.polymer,1.34,s*15);
    stud(g,s,18.51,-66,218,3.51);
  }
  g.box(0,14.1,150,39.63,19.39,104,m,4.23);
  g.box(0,23.14,155,36.19,9.57,94.66,M.pad,3.27);
  for(let n=0;n<12;n++)g.box(0,27.84,116.25+n*6.92,30.16,.83,2.37,M.knurl);
  for(const s of sides){
    g.cyl('y',s*12.69,24.61,97.26,3.38,3.21,M.hard,12);
    g.cyl('y',s*12.69,26.26,97.26,1.94,1.07,M.void,6);
    g.box(s*18.66,12.58,122.34,2.69,3.08,33.8,M.blackened,.88);
  }
  sling(g,-22,-15,88,-1,7.8);
  pad(g,232,17,-103,43.82);
  magStrip(mag,spec.mag,true);
}

function utility(g,mag,bolt,spec,m,helpers){
  helpers.grip(g,1,m);
  // Polymer clamshell with inset vent pockets, a box magazine well and a
  // removable folding stock. A longitudinal crease carries the maker marks.
  g.plate([[-271,-16],[-271,18],[-254,28],[53,28],[77,15],[81,-18],[66,-36],
    [32,-51],[-52,-54],[-63,-62],[-108,-62],[-129,-43],[-154,-35],[-262,-32]],48.5,m,4.1);
  g.plate([[-128,-27],[-103,-32],[-56,-31],[-42,-42],[-58,-76],[-113,-76]],46,M.blackened,3.26);
  g.box(0,-70,-86,46.64,15.29,61.88,M.polymer,3.42);
  g.box(0,24.38,-94,43.2,14.56,315.74,M.iron,4.73);
  rail(g,-252,56,37.57,22.1);
  for(const s of sides) {
    const x=24.58*s;
    g.plate([[-271,-4],[-239,9],[-137,10],[-128,-11],[-136,-29],[-255,-29]],3.74,M.trim,1.32,x);
    g.plate([[-119,-22],[-102,-13],[64,-13],[69,-29],[41,-42],[-53,-49],[-109,-46]],2.74,M.polymer,.84,x);
    for(let i=0;i<5;i++)dwell(g,s,26.56,-8.6,-245+i*21.36,14.92,17.24,.19);
    g.box(x+s*.48,17.73,-186.8,2.17,7.61,127.07,M.carbon,.72);
    g.box(x+s*1.33,19.07,-182,1.67,1.37,101.71,M.hard);
    g.box(x+s*.33,5.77,-37.18,2.12,10.91,129.46,M.iron,.82);
    g.box(x+s*.78,-28.1,-88,1.64,18.47,48.7,M.blackened,.73);
    sideLabel(g,s,26.56,-26.5,-87.92,39.3,9.37,77,M.chalk);
    sideLabel(g,s,26.51,-33.67,-88,37.8,4.52,48,M.etch);
    sideLabel(g,s,25.08,-4.11,4.07,41,6,12,M.etch);
    g.box(x+s*.64,-19.64,54.72,1.89,13.43,29.42,M.iron,.87);
    sideLabel(g,s,26.46,-19.51,54.27,23.4,5.36,14,M.etch);
    for(const [y,z] of [[18,-259],[-20,-126],[6,-118],[-28,34],[10,64]])stud(g,s,25.68,y,z,3.29);
    scuff(g,25.92*s,13.9,-96,216,M.honed,.07);
    for(let j=0;j<4;j++)g.box(x+s*1.53,-27.13,-231.39+j*25,3.15,6.53,14.43,M.blackened,1.1);
  }
  switchgear(g,13,25.42,-31,4.2,true);
  bolt.box(-28.3,17.95,-181.92,7.81,9.46,38.62,M.hard,2.17);
  bolt.cyl('x',-36.79,19.3,-180,5.66,20.74,M.blackened,12);
  bolt.box(-47.21,19.72,-175.12,15.42,13.42,30.23,M.polymer,3.31,[0,-.19,0]);
  for(let j=0;j<5;j++)bolt.box(-53+j*.9,19.38,-184+j*4.24,3,10.85,2.23,M.knurl);
  bolt.box(24.46,6.37,-62.49,6.19,17.46,69.73,M.blackened,2);
  bolt.box(28.1,6.67,-64.08,1.43,11.72,53.68,M.hard,.63);
  g.box(0,-31,-208,35.87,15.49,138.22,M.carbon,3.6);
  for(let j=0;j<12;j++)g.box(0,-39,-146-j*10.92,33.19,5.28,7.88,M.polymer,.8);
  g.cyl('z',0,0,-288,13.74,78.69,M.hard,18);
  g.box(0,0,-274,52,58,17.61,M.blackened,4.52);
  frontSight(g,-263,43.54,9.71,1);
  for(let j=0;j<3;j++)g.cyl('z',0,0,-289-j*6.5,16.67,3.59,M.iron,16);
  g.cyl('z',0,0,-332,15.16,21.8,M.blackened,14);
  g.cyl('z',0,0,-360,17.33,40,M.iron,16);
  for(let i=0;i<8;i++){
    const a=i*TAU/8;
    g.box(Math.cos(a)*17.15,Math.sin(a)*17.15,-362.44,.87,6.72,31.65,M.void,0,[0,0,a]);
  }
  front(g,spec.muzzle,0,17.6,7.18,M.hard);
  // A right-side lamp with a guarded remote pad leaves the support grip free.
  g.box(27.23,-8.3,-247.13,13.73,19.46,42.79,M.iron,1.79);
  g.under([40.26,0,0],[0,0,.1],b=>lightUnit(b,-265,0,.87));
  g.hose([[43,3,-239],[46,8,-221],[41,14,-199],[30,18,-179],[25,17,-171]],1.72,M.carbon,7);
  g.box(28.91,16,-171.81,5.56,11.14,35.27,M.pad,1.89);
  rearPlate(g,81,-3,49.7,58);
  g.cyl('y',22,-9,84.42,9.87,63.62,M.blackened,14);
  for(const y of [-28,-6,12])g.cyl('y',22,y,84.42,10.51,8,M.hard,14);
  g.box(0,2.28,168.72,36.81,27.93,168.77,m,5.69);
  g.box(0,13.36,168.21,41.31,11.53,156.31,M.pad,4.57);
  g.box(0,18.97,137.18,25.72,1.04,51.71,M.knurl,.51);
  g.label(0,19.63,135,19.37,9.17,62,M.etch,top);
  for(let i=0;i<7;i++)g.box(0,19.26,174+i*7.41,36,.81,2.41,M.knurl);
  g.plate([[86,-13],[110,-14],[230,-79],[242,-91],[237,-108],[108,-45],[87,-38]],32.11,M.polymer,3.97);
  g.plate([[218,12],[252,18],[253,-112],[233,-113],[222,-89]],39.58,m,4.67);
  for(const s of sides){
    stud(g,s,19.71,-91,238,3.92);
    g.box(s*18.17,-2.42,163,1.86,8.42,95,M.blackened,.87);
  }
  sling(g,-23,-24,67,-1,8.5);
  pad(g,255,18,-117,47.73);
  magStrip(mag,spec.mag,false);
}

function transverse(g,mag,bolt,spec,m){
  const side=trim(0x465255);
  // Two open rings are formed by separate bridge solids. The curved heel,
  // thumbhole, forehand loop and magazine deck make one continuous silhouette.
  g.plate([[-284,-10],[-272,9],[-214,15],[173,15],[194,5],[199,-16],[194,-100],
    [179,-124],[130,-129],[107,-114],[99,-61],[85,-38],[53,-31],[-39,-32],[-79,-25],[-250,-31]],50.8,m,4.11);
  g.plate([[94,-26],[141,-24],[167,-51],[174,-102],[160,-122],[134,-127],[113,-118],[107,-65]],54.1,side,4.72);
  g.plate([[-4,-29],[35,-24],[52,-41],[42,-64],[43,-83],[55,-123],[65,-138],
    [35,-146],[15,-136],[8,-104],[-7,-66]],39.54,M.pad,4.36);
  g.plate([[-54,-87],[-47,-99],[-18,-103],[15,-108],[35,-126],[55,-133],[89,-124],[113,-105],
    [141,-121],[118,-139],[70,-153],[28,-154],[-9,-143],[-31,-116],[-52,-104]],45.73,m,4.66);
  g.plate([[-95,-19],[-76,-23],[-65,-46],[-69,-79],[-52,-99],[-26,-111],[-12,-129],
    [-58,-122],[-86,-99],[-95,-69]],37.66,m,4.17);
  g.plate([[-194,-22],[-140,-22],[-131,-52],[-132,-80],[-118,-93],[-91,-98],[-69,-89],
    [-72,-108],[-91,-115],[-130,-109],[-150,-104],[-180,-77]],45.43,m,4.22);
  g.plate([[-238,-25],[-176,-20],[-142,-63],[-153,-94],[-183,-104],[-203,-91],[-211,-52]],47.22,side,5.6);
  g.plate([[-4,-30],[-21,-33],[-23,-50],[-37,-63],[-26,-65],[-13,-60],[-7,-52]],9,M.iron,1.51);
  for(const s of sides) {
    const x=s*25.11;
    g.plate([[-265,-22],[-247,9],[-188,13],[-166,-8],[-183,-24],[-225,-30]],3.62,M.iron,1.46,x);
    g.plate([[114,-48],[139,-30],[179,-32],[189,-55],[187,-108],[175,-118],[147,-117],[123,-97]],3.36,M.knurl,1.17,x+s*1.13);
    g.plate([[-176,-28],[-145,-29],[-142,-67],[-153,-86],[-174,-89],[-197,-77],[-203,-43]],2.28,M.pad,.89,x-s*1.26);
    for(let i=0;i<6;i++)g.box(x,-46.4-i*6.59,-173.63+i*.73,1.61,2.29,34.71,M.knurl,0,[-.21,0,0]);
    g.box(x,-4.39,-47.51,4.39,16.46,211.18,side,1.88);
    g.box(x+s*1.97,-6.15,-54.16,1.32,3.13,180.92,M.carbon,.62);
    g.box(x+s*2.4,-15.28,23.69,1.46,13.47,49.28,M.blackened,.69);
    sideLabel(g,s,28.47,-15,23.87,32.1,10.2,78,M.chalk);
    sideLabel(g,s,27.31,-.62,-81,57.7,6.27,12,M.etch);
    sideLabel(g,s,28.17,-67.13,151.48,35.19,11.5,62,M.etch);
    for(const [y,z] of [[1,-261],[-1,-191],[-18,-117],[-16,-19],[-21,84],[-94,122],[-50,174]])stud(g,s,26.41,y,z,3.89);
    for(let j=0;j<4;j++)dwell(g,s,26.93,-88.3-j*5.37,163.27,33.4,5.3,.16);
  }
  g.box(0,-66.7,200.4,52.17,121.21,22.6,M.carbon,7.16);
  g.box(0,-66.1,210.12,51.13,113.63,12.75,M.pad,4.08);
  for(let i=0;i<12;i++)g.box(0,-116+i*8.4,216.42,43.92,3.46,3.5,M.knurl);
  g.box(0,8.4,143.21,52.66,19.07,106.72,M.knurl,6.48);
  for(let j=0;j<9;j++){
    const z=110.27+9.29*j;
    g.box(0,17.98,z,37.31,.82,2.78,M.pad);
  }
  for(const s of sides){
    const x=s*24.16;
    g.box(x,-23.42,48.8,2.28,8.66,86.41,M.trim,.91);
    g.hose([[x,-29.84,77.8],[x,-38.46,92.27],[x,-51.33,102.06],[x,-74.61,106.41]],1.74,M.iron,7);
    g.hose([[x,-122.61,4.54],[x,-137.63,25.73],[x,-146.17,69.84],[x,-139,102.63],[x,-120.06,128]],1.27,M.trim,6);
    g.box(x,-95.74,157.81,5.8,5.19,28.6,M.blackened,.73);
  }
  sling(g,-25.7,-75,162,-1);
  g.cyl('z',0,0,-299.6,14.09,51.66,M.hard,18);
  g.cyl('z',0,0,-291.82,19.27,13.73,M.blackened,16);
  g.cyl('z',0,0,-319.69,15.7,35.62,M.iron,18);
  flute(g,0,0,-322.5,15.58,20.26,10,M.void);
  front(g,spec.muzzle,0,15.97,5.23,M.hard);
  // Carry handle bridges above the removable translucent 50-round pack.
  for(const s of sides) {
    const x=26.53*s;
    g.plate([[-222,6],[-214,47],[-199,55],[-43,55],[-23,32],[-16,6],[-41,6],[-54,42],
      [-187,42],[-197,7]],6.71,M.blackened,1.61,x);
    g.box(x,49.23,-130,7.84,11.91,157.5,side,1.74);
    sideLabel(g,s,30.58,49.37,-159.9,39.88,6.13,24,M.chalk);
    g.box(x,10.19,-233.91,8.43,9.78,65.1,M.void,1.45);
    bolt.box(s*33.34,9.7,-232.92,15.7,13.71,26.72,M.iron,2.43);
    for(let i=0;i<4;i++)bolt.box(s*41.33,10.7,-241+i*5.11,2.24,10.86,2.41,M.hard);
    stud(g,s,29.74,26,-208.67,3.27);
    stud(g,s,29.34,24.58,-39.4,3.41);
    g.box(s*22.72,13.26,104.53,7.13,10.39,18.37,M.hard,1.21);
    g.box(s*24.13,17.38,112.82,5.13,4.83,12.23,M.warning,1.17);
  }
  g.box(0,48.52,-127.53,51.89,8.68,145.87,M.blackened,2.89);
  rail(g,-199.11,-131.53,54.08,22.81);
  switchgear(g,14,20.13,-58.09,11.22);
  // Staggered brass silhouettes and inspection slots are real geometry.
  // The two dark amber shells are not drawn over the cartridge windows.
  const amber=surface(0x735b36,.31,.41),smoke=surface(0x3d3424,.39,.34);
  mag.box(0,18.46,-74.72,39.84,5.54,315.67,smoke,1.83);
  mag.box(0,26.58,-74.72,7.17,12.94,315.67,M.carbon,2.13);
  mag.box(0,31.12,-74.27,34.1,1.72,307.46,M.void,.76);
  mag.box(0,39.8,-74.29,5.43,4.11,309.34,amber,1.28);
  for(const s of sides){
    mag.box(s*19.4,37.46,-75.3,4.04,9.49,311.49,amber,1.64);
    mag.box(s*20.5,21.58,-74.21,2.74,5.34,309,M.iron,1.29);
    mag.box(s*21.78,31.96,-75.16,1.74,2.87,305.9,M.hard,.62);
  }
  for(let k=0;k<25;k++){
    const z=-212+k*11.26;
    mag.cyl('x',1.23,35.04,z,4.36,24.18,M.brass,9);
    mag.cyl('x',-13.02,35.06,z,1.99,5.64,M.copper,8,4.16);
    mag.cyl('x',13.86,35.04,z,4.57,2.39,M.gold,8);
    if(k%5===0){
      mag.box(0,40.23,z-5.37,39.22,3.17,3.17,smoke,1.22);
      for(const s of sides)mag.box(s*20.24,29.34,z-5.3,3.79,21.95,3.4,smoke,.89);
    }
    mag.cyl('x',1,26.41,z+5.55,4.12,26.41,M.brass,7);
    mag.cyl('x',-14.62,26.41,z+5.55,1.99,4.79,M.copper,7,4.1);
    if(mag.tier)mag.cyl('x',14.96,26.41,z+5.55,4.35,1.59,M.gold,8);
  }
  for(const [z,hue] of [[-228.69,M.carbon],[76.21,M.iron]])mag.box(0,29.77,z,43.32,26.78,24.67,hue,4.42);
  mag.box(0,39.13,83.15,40.19,8.07,21,M.blackened,1.59);
  mag.label(0,43.39,79.38,26.48,7,23,M.chalk,top);
  for(let i=0;i<5;i++)mag.box(0,42.94,-237+i*4,35,1.88,2.51,M.hard);
}
export function makePDW(id,{body,mag,bolt,optic},spec,helpers){
  const m=paint(spec.base);
  if(id===11)silenced(body,mag,bolt,spec,m,helpers);
  if(id===12)vector(body,mag,bolt,spec,m,helpers);
  if(id===13)utility(body,mag,bolt,spec,m,helpers);
  if(id===14)transverse(body,mag,bolt,spec,m);
  sight(optic,id,spec,m);
}

