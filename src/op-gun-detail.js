import {HALF,PI,TAU,paint,trim,iron,cloth,glass,tone} from './op-geometry.js';
import {sides,face,top,p,seal,sling} from './op-longarms-parts.js';
import {stud,backStud,flute} from './op-sidearms-kit.js';
import {makeOpticalUnit} from './op-accessories.js';
import {feedBox} from './op-longarms-vanguard.js';
import {stampedMag} from './op-series-parts.js';

const steel=iron(0x515a61),grey=trim(0x454e50),dark=iron(0x2d3338),satin=iron(0x818c91);
const olive=cloth(0x62634f),dust=cloth(0x847456);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const asY=(s)=>s.muzzleY??(s.proto===5?2:0);
const rail=(s)=>s.railY??[36,30,35,29,54,21][s.proto];
const loose=new Set(['pump','tubeLoad','breach','fixed','launcher']);
const precision=new Set([2,20,21,22,35,44,67,68,70,72,73,74,79,148,153,154,158]);
function heel(b,[x,y,z,width,length,angle]){
  // Measured in the local tangent plane before compression. The short
  // lip seats into the metal on both ends, including deeply curved feeds.
  const w=Math.max(23,width+2.41),d=Math.max(34,length+1.61);
  b.under([x,y,z],[angle,0,0],shoe=>{
    shoe.box(0,.84,0,w,8.71,d,p.rubber,1.81);
    for(const k of sides)shoe.box(k*(w*.5-.38),.22,0,1.63,3.76,d*.81,steel,.71);
  });
}

// Probe a cross section against actual triangles, avoiding floating trim on
// curved, tapered or asymmetric surfaces. Inputs and outputs here are mm.
function surface(b,axis,side,u,v,min=-1e3,max=1e3){
  const t=b.indices,p=b.p,first=(axis+1)%3,second=(axis+2)%3;
  u*=.001;v*=.001;
  let hit=-Infinity;
  for(let i=0;i<t.length;i+=3){
    const a=3*t[i],c=3*t[i+1],d=3*t[i+2];
    const x=p[a+first],y=p[a+second];
    const x1=p[c+first],x2=p[d+first],y1=p[c+second],y2=p[d+second];
    if((x<u&&x1<u&&x2<u)||(x>u&&x1>u&&x2>u)||
      (y<v&&y1<v&&y2<v)||(y>v&&y1>v&&y2>v))continue;
    const det=(x1-x)*(y2-y)-(x2-x)*(y1-y);
    if(Math.abs(det)<1e-12)continue;
    const w=((u-x)*(y2-y)-(x2-x)*(v-y))/det;
    const q=((x1-x)*(v-y)-(u-x)*(y1-y))/det;
    if(w<-.0001||q<-.0001||w+q>1.0001)continue;
    const depth=side*1000*((1-w-q)*p[a+axis]+w*p[c+axis]+q*p[d+axis]);
    if(depth>hit&&depth>=min&&depth<=max)hit=depth;
  }
  return hit;
}

function feed(r,s){
  const {body:g,mag:b,bolt}=r;
  const z=s.mag,y=s.magY??-49,x=s.magX??0;
  if(loose.has(s.action)&&!s.loadedRound){
    const launcher=s.action==='launcher',short=s.proto===3,small=s.proto===5;
    const tube=s.id===112||s.id===114;
    const rad=launcher?(tube?35.2:17):short?10.51:small?4.43:5.86;
    const length=tube?332:launcher?rad*5:short?63:small?26:62;
    const jacket=launcher?paint(0x535742):short?p.oxide:p.gold;
    const front=launcher?p.olive:short?p.red:p.copper;
    const twins=s.action==='breach';
    for(const k of twins?sides:[0]){
      const xx=x+(s.id===135?11.38*k:0),yy=y+(s.id===133?11.38*k:0);
      b.cyl('z',xx,yy,z,rad,length,jacket,13);
      b.cyl('z',xx,yy,z+length*.42,rad*1.03,length*.19,p.gold,13);
      b.cyl('z',xx,yy,z+length*.52,rad*1.108,2.82,p.gold,13);
      b.cyl('z',xx,yy,z+length*.52+1.88,rad*.32,1.65,steel,10);
      b.cyl('z',xx,yy,z-length*.554,short?rad*.85:rad*.36,length*.198,front,13,rad*.91);
      if(launcher){
        b.cyl('z',xx,yy,z-length*.266,rad*1.03,5.7,p.amber,16);
        
      }
    }
  }else if(!b.p.length){
    if(s.proto===5){
      const end=s.id===10?-157:-154;
      b.plate([[7,-41],[29,-41],[66,end],[24,end]],23.4,steel,1.91);
      b.box(0,end-3.28,45,34.13,9.24,53.1,p.rubber,2.26);
      b.box(0,end-6.24,45,29,4.61,42.17,p.rib,1.54);
    }else if(s.id===65){
      stampedMag(b,s,null,p.blued,'drum');
      g.box(0,-27,z+10,44.1,47.8,101.2,p.blued,3.46);
      g.box(0,-48,z,46.7,11.8,85.4,grey,2.16);
    }else if(s.action==='belt'){
      b.box(-45,-111,z,126,116,105,olive,12.1);
      b.box(-45,-56,z,131,20,111,grey,4.5);
      for(let k=0;k<2;k++)b.box(-45+(k?37:-37),-111,z,12,126,112,p.wrap,3.31);
      b.label(-108.23,-107,z,61,14,12,p.ink,face(-1));
    }else feedBox(b,z,75,118,34,0,steel,false);
  }
  if(s.magHeel)heel(b,s.magHeel);
  if(s.action==='pump'&&!r.pump.p.length){
    const y=-24.78;
    for(const k of sides){
      g.cyl('z',k*13.36,y,-343,12.17,529,dark,16);
      g.cyl('z',k*13.36,y,-605,13.31,17,steel,16);
      g.cyl('z',k*13.36,y,-614,9.49,3.11,p.carbon,15);
    }
    r.pump.box(0,y,s.hand,61.7,52.64,163,p.rubber,9.11);
    for(let i=0;i<13;i++)r.pump.box(0,y,s.hand-72+i*12,64,54.91,6.33,p.rib,3.14);
  }
  if(s.action==='belt'&&!r.pump.p.length){
    const hinge=s.hingeZ??-173,y=s.hingeY??19;
    r.pump.box(0,y+2,hinge+69,43.7,12.32,143.7,grey,2.87);
    r.pump.cyl('x',0,y,hinge,5.81,54,p.machined,11);
    r.pump.box(0,y+9,hinge+80,37.6,4.26,87.3,p.rubber,1.44);
    r.pump.label(0,y+11.43,hinge+80,28.1,8.21,20,p.amber,top);
  }
  if(!bolt.p.length){
    const bx=s.proto===5?14:21;
    bolt.box(bx,2,-52,5.18,9.73,41,p.blued,1.43);
    bolt.cyl('x',bx+4,2,-41,4.34,11.45,steel,10);
    bolt.cyl('x',bx+10.4,2,-41,3.41,2.43,satin,9);
  }
  if(s.handleXYZ){
    const [x,y,z]=s.handleXYZ;
    bolt.ball(x,y,z,7.96,8.46,8.23,p.rubber,13,8);
    bolt.cyl('x',x+6.3,y,z,5.83,4.22,grey,11);
    bolt.cyl('x',x+8.7,y,z,3.31,.85,steel,10);
  }else if(s.action==='bolt'||s.fixedBolt){
    const at=s.hiltZ??51;
    // A rounded knob at the same pose anchor as the animated right palm.
    bolt.tube([14,0,at-3],[35,-5,at],5.27,dark,12);
    bolt.tube([35,-5,at],[58,-30,at],5.84,steel,12);
    bolt.ball(60,-31,at,12.31,12.75,12.42,p.rubber,14,10);
    bolt.cyl('x',70,-31,at,7.13,5.48,grey,12);
    bolt.cyl('x',73,-31,at,4.76,1.66,p.edge,10);
  }
}
function optics(id,r,s,h,marked){
  const {body:g,bolt,optic:o}=r;
  const pistol=s.proto===5,revolver=s.action==='revolver';
  const useSlide=pistol&&!revolver&&s.slideSight!==false&&id!==10;
  const target=useSlide?bolt:g;
  const base=rail(s),zoom=s.scope==='marksman',short=pistol&&!zoom;
  const choice=zoom?(s.bolt||s.heavy?4:3):s.scope==='tube'?2:1;
  const span=short?32:zoom?81:51;
  const z=short?Math.min(22,s.lens-13):zoom?-44:Math.min(-16,s.lens-13);
  const y=surface(target,1,1,z,1.2,-92,base+2);
  const actual=Number.isFinite(y)?clamp(y,-77,base-2.12):base-(short?9.51:19);
  const height=base-actual+4;
  const wide=short?22.11:26.13;
  if(height<21)target.box(0,base-height*.5,z,wide,height,span+13,p.edge,1.54);
  else{
    target.box(0,actual+2,z,wide+4.27,8.17,span+15,grey,1.48);
    for(const k of sides){
      target.box(0,base-height*.5,z+k*(span*.47),wide,height,9.85,dark,1.63);
      for(const side of sides)stud(target,side,wide*.51,base-9,z+k*span*.47,2.14);
    }
  }
  target.box(0,base-1.19,z,wide+4.48,4.2,span+15,steel,1.09);
  for(const k of sides){
    const px=(wide*.5+1.38)*k;
    target.box(px,base-4.07,z,3.31,7.46,span+9,p.blued,1.12);
    if(!marked)target.label(px+k*1.72,base-4.18,z,short?15.68:29.14,short?3.71:4.86,h.label(id),p.ink,face(k));
    for(const e of sides)target.cyl('x',px+k*1.61,base-4,z+e*(span*.406),2.07,1.68,satin,10);
  }
  if(!s.skipOptic){
    makeOpticalUnit(o,s,h,choice,grey);
    const {sight:y,lens:z,radius}=s;
    if(zoom&&precision.has(id)){
      const front=z-(choice===4?247:137),len=choice===4?74:39,R=choice===4?31.7:26.4;
      h.tunnel(o,0,y,front-len*.5,R-3.67,3.49,len,dark,26);
      o.lens(0,y,front-len+3,R-4.16,glass(0x205766),[0,PI,0]);
      o.ring(0,y,front-len+2,R-1.88,1.93,p.carbon,24,6);
      for(let j=0;j<4;j++)o.cyl('z',0,y,front-len+8+j*4.78,R+.42,2.21,steel,24,R+.42,true);
      for(let j=0;j<25;j++){
        const a=j*TAU/25;
        o.box((radius+5.41)*Math.cos(a),y+(radius+5.41)*Math.sin(a),z-22,.88,1.17,j%5===0?7:4,j%5===0?p.ink:p.gray,0,[0,0,a]);
      }
      o.label(0,y+radius+5.62,z-35,25.21,6.53,choice===4?97:95,p.bone,top);
      if(id===35||id===44||id===74){
        o.box(-28,y-10,z-106,24,18,54,grey,2.14);
        o.cyl('z',-31,y-9,z-82,8.04,10,dark,10);
        o.lens(-31,y-9,z-76.73,6.63,glass(0x5c8651));
        o.cyl('z',-31,y-9,z-76.27,1.72,1.58,p.led,8);
      }
    }
    if(!zoom&&!pistol&&s.scope==='reflex'){
      for(const k of sides){
        o.box(k*(radius+4.53),y-9,z-15,4.04,18.61,19.32,p.blued,1.36);
        stud(o,k,radius+6.6,y-10,z-15,4.2);
        o.box(k*7.6,y-radius-9,z+2.1,11.81,6.38,6.91,p.rubber,1.52);
        o.box(k*7.6,y-radius-9,z+5.63,5.76,.89,.43,p.ink);
      }
      o.box(7.6,y-radius-9,z+5.64,.89,4.46,.44,p.ink);
    }
  }
}
function stamp(id,b,s,h){
  let count=0;
  const handgun=s.proto===5,old=s.history;
  const pairs=handgun?[[3,-62],[3,-47],[-23,-32],[2,-19]]:[
    [-19,-87],[-24,-113],[-11,-54],[0,-63],[-14,31],[3,-121],[-33,s.mag],[-13,-151],[-14,-218]];
  for(const k of sides){
    const width=handgun?29:44;
    for(const [y,z] of pairs){
      let high=-Infinity,low=Infinity;
      for(const [dy,dz] of [[-4,-.43],[4,-.43],[-4,.43],[4,.43],[0,0]]){
        const x=surface(b,0,k,y+dy,z+width*dz,5,55);
        low=Math.min(x,low);high=Math.max(x,high);
        if(!Number.isFinite(low))break;
      }
      if(!Number.isFinite(low)||high-low>4.24)continue;
      if(high-low>.52){
        b.box(k*(high+low-.32)*.5,y,z,high-low+1.41,12.54,width+.91,old?p.blued:grey,.77);
        high+=.63;
      }
      b.label(k*(high+.19),y+1.73,z,width*.688,5.61,h.label(id),p.ink,face(k));
      b.label(k*(high+.21),y-3.14,z,width*.611,2.64,old?14:12,p.ink,face(k));
      count++;
      if(b.tier)for(const t of sides)b.cyl('x',k*(high+.13),y,z+t*width*.432,1.07,.87,p.bolt,8);
      break;
    }
  }
  return count;
}
function mechanisms(id,r,s){
  const {body:g,mag:b,bolt}=r;
  const pistol=s.proto===5;
  // Pinned selectors and wear rings are positioned on the visible skin
  // of the particular casting, not at a fixed nominal receiver width.
  const spots=pistol?[[-31,-13],[-26,19],[-42,8]]:[[-32,12],[-27,-38],[-19,49],[-28,-124],[-21,-71]];
  for(const k of sides)for(const [y,z] of spots){
    const width=surface(g,0,k,y,z,7,42);
    if(!Number.isFinite(width))continue;
    const rad=pistol?2.26:3.11;
    g.cyl('x',k*(width+.08),y,z,rad,1.56,dark,9);
    g.cyl('x',k*(width+.98),y,z,rad*.67,.71,steel,9);
    if(g.tier)g.box(k*(width+1.48),y,z,.56,.48,rad,p.slot,0,[.37,0,0]);
  }
  if(pistol&&!s.revolver){
    for(const k of sides){
      const x=surface(foil(bolt,g),0,k,3,29,6,31);
      if(!Number.isFinite(x))continue;
      bolt.cyl('x',k*(x+.31),3,29,2.17,.93,dark,10);
      bolt.cyl('x',k*(x+.89),3,29,1.26,.49,p.red,9);
    }
  }
  if(g.tier&&s.action!=='revolver'&&!loose.has(s.action)){
    const y=s.magY??-112,z=s.mag;
    for(const k of sides){
      const x=surface(b,0,k,y,z,5,80);
      if(!Number.isFinite(x))continue;
      b.label(k*(x+.11),y,z,18.82,4.47,14,p.ink,face(k));
    }
  }
}
function foil(b,g){return b.p.length?b:g;}
function muzzle(id,r,s){
  if(s.launcher||s.rotary||s.action==='breach')return;
  const {body:g}=r,tip=s.muzzle,y=asY(s);
  const quiet=[8,30,36,40,55,96].includes(id),long=quiet||id===72;
  const radius=s.proto===5?7.89:s.proto===3?13.69:s.heavy?12.6:9.36;
  if(quiet){
    const length=id===8?136:id===30?108:id===55?103:id===40?136:126;
    g.cyl('z',0,y,tip+length*.5,id===55?19.36:16.21,length,p.carbon,19);
    g.cyl('z',0,y,tip+length-7,17.19,14,p.blued,18);
    for(let i=0;i<6;i++)g.cyl('z',0,y,tip+8+i*5.65,16.69,2.35,steel,19);
    g.label(0,y+16.27,tip+length*.53,18.04,5.13,20,p.ink,top);
  }
  const col=long?dark:steel;
  const bore=s.proto===3?9.28:s.heavy?6.58:5.24;
  g.cyl('z',0,y,tip+.67,radius,1.91,col,16);
  g.cyl('z',0,y,tip-.38,bore,1.11,p.slot,16);
  if(g.tier)g.ring(0,y,tip-.48,bore+.21,.55,p.machined,16,4);
}

// Variations in bluing, polish and contact wear are kept in vertex space so
// they still work with the armoury's cosmetic coatings and all quality modes.
function weather(b,id){
  for(let j=0,k=0;j<b.p.length;j+=3,k+=4){
    const y=b.p[j+1],z=b.p[j+2];
    const r=b.c[j],green=b.c[j+1],blue=b.c[j+2];
    if(id===42){
      if(r>.145&&green>.135){
        b.c[j]*=.554;b.c[j+1]*=.572;b.c[j+2]*=.56;
        b.a[k]=.293;b.a[k+1]=.746;
      }else if(y<-.05){
        b.c[j]=r*.61+.009;b.c[j+1]=green*.71+.012;b.c[j+2]=blue*.69+.012;
      }
    }else if(id===44||id===73){
      if(r>.2&&green>.2&&z<-.173){
        b.c[j]=.036+r*.023;b.c[j+1]=.043+green*.027;b.c[j+2]=.051+blue*.026;
        b.a[k]=.389;b.a[k+1]=.69;
      }else if(green>blue*1.12&&green>r){
        b.c[j]*=.628;b.c[j+1]*=.681;b.c[j+2]*=.557;
        b.a[k]=.604;b.a[k+1]=.226;
      }
    }else if(blue>r*1.16&&r<.19){
      b.c[j]=r*.86+green*.137;
      b.c[j+1]=green*.852+r*.129;
      b.c[j+2]=blue*.56+green*.354;
    }
  }
}

function magnum({body:g,bolt:b,mag},h){
  // The pistol hood remains fixed. The back plate, sight wings and comb
  // serrations live on the slide, so there is no duplicate moving barrel.
  const nickel=iron(0x777e83);
  b.box(0,1.67,63.67,24.13,27.02,5.83,nickel,2.92);
  b.plate([[59,-14],[65,-13],[68,1],[65,13],[58,14]],19.26,p.edge,1.43);
  b.cyl('z',0,1.34,67.37,6.14,2.83,steel,13);
  b.cyl('z',0,1.34,68.93,3.42,1.74,p.carbon,11);
  b.cyl('z',0,1.34,69.88,1.42,1.27,p.bolt,9);
  b.box(0,-8.26,68.67,12.04,5.47,2.11,nickel,1.04);
  for(const k of sides){
    for(let j=0;j<7;j++){
      const z=18+j*4.51;
      const x=surface(b,0,k,.2,z,13,23);
      if(!Number.isFinite(x))continue;
      b.box((x+.18)*k,-.87,z,1.19,14.72,1.36,dark,.387,[-.25,0,0]);
      b.box((x+.21)*k,-.87,z+1.12,.88,14.38,.8,nickel,0,[-.25,0,0]);
    }
    const x=surface(g,0,k,-91,39,15,27);
    if(Number.isFinite(x)){
      g.cyl('x',x*k,-91,39,8.91,1.91,p.rubber,18);
      g.cyl('x',(x+1.14)*k,-91,39,7.94,.72,p.machined,18);
      g.cyl('x',(x+1.59)*k,-91,39,7.12,.63,p.edge,18);
      g.label((x+2.05)*k,-91,39,9.63,7.81,62,p.bone,face(k));
    }
    const side=surface(g,0,k,.14,-158,11,24);
    if(Number.isFinite(side)){
      g.box(side*k,.11,-157,1.67,5.74,66.26,nickel,.78);
      g.label((side+1.02)*k,.21,-158,46.9,5.1,12,p.edge,face(k));
    }
    if(g.tier)for(let line=0;line<14;line++){
      const y=-66.14-line*5.35,z=31+line*1.59;
      for(const offset of [-10,10]){
       const panel=surface(g,0,k,y,z+offset,15,24);
       if(Number.isFinite(panel))g.box(k*(panel+.071),y,z+offset,.53,1.06,5.2,p.rib,0,[-.28,0,0]);
      }
    }
    for(let j=0;j<6;j++){
      const y=-77-j*10.78,z=35+j*2.05;
      const side=surface(mag,0,k,y,z,6,18);
      if(Number.isFinite(side))mag.cyl('x',side*k,y,z,1.56,.7,p.slot,7);
    }
  }
}
function arctic({body:g,mag},s){
  // Split barrel collars and a hood over the elevation scale are visible
  // both while inspecting the rifle and while cycling the bolt.
  for(const [z,r,width] of [[-794,16.73,8],[-759,15.96,6],[-311,16.86,9],[-231,18.73,18]]){
    g.cyl('z',0,0,z,r,width,steel,18);
    g.ring(0,0,z+width*.37,r-.61,.96,p.edge,19,5);
  }
  for(const k of sides){
    for(const z of [-368,-293,-199,-93]){
      const width=surface(g,0,k,-32,z,13,35);
      if(Number.isFinite(width))stud(g,k,width,-32,z,4.15);
    }
    for(let i=0;i<3;i++){
      const z=-157+i*27;
      const x=surface(mag,0,k,-121,z,7,25);
      if(Number.isFinite(x))mag.box(k*(x+.19),-123,z,1.76,50,3.86,p.rib,.88);
    }
    const right=surface(g,0,k,-29,-271,13,33);
    if(Number.isFinite(right)){
      g.box(k*right,-29,-271,2.2,10.62,32.64,dark,1.13);
      g.label(k*(right+1.18),-29,-271,21.13,5.81,100,p.ink,face(k));
    }
    const y=-5,z=-182;
    const x=surface(g,0,k,y,z,9,30);
    if(Number.isFinite(x))g.label((x+.12)*k,y,z,37,6.1,117,p.ink,face(k));
  }
  const padY=surface(g,1,1,161,1,-18,57);
  if(Number.isFinite(padY)){
    g.box(0,padY-1,173,47.83,9.24,108.41,p.rubber,4.41);
    for(const k of sides)g.box(k*22.95,padY-3,174,4.64,12.26,92.1,olive,2.1);
  }
}
function carbine({body:g,mag}){
  for(const k of sides){
    g.box(k*24.68,-.9,-286.14,5.43,21,112.2,p.rubber,2.35);
    for(let j=0;j<11;j++){
      const z=-333.5+j*9.66;
      g.box(27.46*k,-.91,z,2.65,21.27,6.33,p.rib,1.14);
    }
    for(const z of [-117,-103,-89]){
      const side=surface(mag,0,k,-113,z,9,21);
      if(Number.isFinite(side))mag.box((side+.16)*k,-117,z,1.47,62.8,5.63,p.edge,.51,[.18,0,0]);
    }
    g.box(17.49*k,-33,-110,1.9,18.4,48.16,grey,1);
    g.label(k*18.56,-31.7,-110,32.86,6.47,13,p.ink,face(k));
    g.label(k*18.56,-37.68,-110,26.21,3.56,14,p.ink,face(k));
  }
}
export function dressGun(id,r,s,h){
 for(const part of [r.body,r.bolt,r.mag,r.pump])weather(part,id);
 feed(r,s);
 const g=r.body;
 if(id===0)carbine(r);
 if(id===42)magnum(r,h);
 if(id===44)arctic(r,s);
 if(id===17)g.tube([0,-10,-27],[0,-42,-31],3.91,steel,9);
 if(id===22)for(const z of [-383,-224]){
   g.box(0,-55,z,26,58,14,p.blued,3.18);
   for(const k of sides)stud(g,k,13.4,-75,z,2.81);
 }
 if(id===30)g.box(0,37,117,25,21,36,p.carbon,2.47);
 if(id===51){
   g.box(0,32,-125,23,11,99,p.blued,1.02);
   for(const z of [-161,-89])g.box(0,17,z,19,29,14,steel,1.34);
 }
 if(id===114)g.box(0,57,-160,26,37,23,p.blued,2.66);
 if(id===37){
   g.cyl('y',0,-16,52,14.63,69,grey,14);
   for(const k of sides){
     g.tube([k*11.7,6,53],[k*13.5,6,266],8.44,p.blued,11);
     g.tube([k*12,-34,52],[k*13.5,-81,266],6.24,steel,11);
   }
   g.box(0,7,179,42,21,119,p.rubber,4.67);
   g.box(0,-44,266,41,126,23,grey,4.67);
   g.box(0,-44,279,44,133,13,p.rubber,4.06);
 }
 const mount=s.proto===5&&s.action!=='revolver'&&r.bolt.p.length>165?r.bolt:r.body;
 const marked=stamp(id,mount,s,h);
 mechanisms(id,r,s);
 muzzle(id,r,s);
 optics(id,r,s,h,marked);
}
