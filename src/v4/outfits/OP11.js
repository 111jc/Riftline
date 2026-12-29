// CH03 · 沙隼 · 城区便装. The satchel runs from the right shoulder to the
// left hip in all views. Its rear strap continues over the same shoulder.
import {frame,choose,steps,mix,profile,ease,pi,tau,sin,cos,max,min,sp,
  tape,plate,cushion,buckle,carrier,harness,chestWrap,shirtCollar,watch,beltRadio} from './OP09-12-parts.js';

const black=0x27252a,edge=0x494448,web=0x403b39,brass=0xac8766;
const red=0x8b413e,coffee=0x593728,rubbed=0x855839,saddle=0xb0855b;
function loopEar(k){
  k.part('coiled-earpiece-L');
  const h=frame(k,'Head');
  h.rod(0x978f88,[73,1694,0],[83,1694,0],7.5,{n:10});
  h.ell(0x847971,[82,1695,0],[9,14,15],{n:10,mat:'metal'});
  if(!h.d)return;
  h.tube(0xb9b3ab,[[84,1694,0],[87,1709,13],[83,1726,0],[79,1721,-17],[76,1701,-28],[72,1666,-28]],
    1.75,{n:5,mat:'metal',segments:18});
  const lead=frame(k,(x,y)=>{
    const head=ease((y-1589)/58),neck=(1-head)*ease((y-1510)/63);
    return {Head:head,Neck:neck,Chest:1-head-neck};
  });
  const n=h.d===2?50:19;
  const line=steps(n,t=>[72-9*t+5*sin(t*tau*8),1666-54*t,-33+5*cos(t*tau*8)-17*t]);
  lead.tube(0xd0c9bc,[...line,[59,1598,-63],[65,1572,-81],[88,1553,-78],[97,1528,-71]],1.66,{n:5,segments:n+8});
}

function shirt(k){
  shirtCollar(k,red,0x6c3433);
  k.part('checked-open-placket');
  const f=frame(k,'Chest');
  for(const s of [-1,1]){
    const p=f.sub([s*141,1420,85],[-.14,s*.26,-s*.13]);
    plate(p,0x763739,[[-35,-6],[0,-20],[35,-6],[35,14],[-35,14]],6,{mat:'fabric',edge:0x9b5350});
    if(p.d){
      p.box(0x522f31,[10*s,1,.5],[24,24,1],{mat:'fabric',r:0});
      p.rod(0x9f8c79,[12*s,-5,1],[12*s,-5,4],5.8,{n:9,mat:'metal'});
      p.rod(black,[12*s,-5,4],[12*s,-5,5],3.2,{n:9});
    }
  }
  // The loose shirt falls over the belt either side of a charcoal tee.
  const weights=(x,y)=>{
    const spine=ease((y-1040)/111);
    return {Spine:spine,Hips:1-spine};
  };
  const top=frame(k,weights);
  const hemShape=[[0,195,145,-5],[.22,192,142,-8],[.5,182,143,0],[.72,179,132,-1],[1,146,98,-9]];
  for(const s of [-1,1]){
    const path=(u,v,r=0)=>{
      const a=mix(.36-.15*v,pi+.015,u);
      const [rx,rz,dz]=profile(hemShape,v);
      const fold=3*sin(14*a+v*4)+3*cos(9*a+v*9);
      return [s*(rx+fold+r)*sp(sin(a),.83),1008+v*156+18*cos(a)*(1-v)+fold,dz+(rz+fold+r)*sp(cos(a),.88)];
    };
    const cols=choose(f,14,10,5),rows=choose(f,5,4,3);
    top.patch(red,cols*(f.d?2:1),rows*(f.d?2:1),(u,v,i,j)=>{
      const a=Math.floor(i*.5)%2,b=Math.floor(j*.5)%2;
      return [...path(u,v),a&&b?.21:a||b?.54:1];
    },{double:true,flip:s<0,mat:'fabric'});
    if(top.d){
      top.tube(0x673537,steps(16,u=>path(u,.012,1)),1.63,{mat:'fabric',n:4});
      top.tube(0x673537,steps(7,v=>path(.015,v,1)),2.1,{mat:'fabric',n:5});
      if(s<0)for(const t of [.15,.62])top.rod(0x393235,path(.014,t,0),path(.014,t,4),5.5,{n:9,mat:'metal'});
    }
  }
  const tee=(u,v)=>[(u-.5)*(128-32*v),1090+82*v,138-9*v+2*sin(v*12)-4*(2*u-1)**2];
  top.patch(0x343133,8,7,tee,{mat:'fabric',double:true});
}

function ballisticPanel(k){
  harness(k,black,edge,{width:41,metal:0x655d5a});
  chestWrap(k,0x29282b,0x433f40,[1205,1265],122);
  k.part('molle-plate');
  const f=frame(k,'Chest');
  for(const rear of [0,1]){
    const rows=rear?
      [[1142,123,149],[1176,144,157],[1230,144,162],[1308,144,182],[1400,128,176],[1465,114,161],[1493,102,140]]:
      [[1142,123,139],[1176,142,138],[1242,143,133],[1324,143,142],[1372,132,146],[1431,117,128],[1463,103,116]];
    const {f:face,surface}=carrier(k,black,rows,{reverse:!!rear,trim:edge,curve:.00125,thickness:55});
    if(!f.d)continue;
    for(let j=0;j<8;j++){
      const y=1179+34*j;
      for(let i=-1;i<=1;i++){
        const mark=(u,v)=>surface(i*69+(u-.5)*54,y+v*5,.57);
        face.patch(0x151416,4,1,mark,{double:true,mat:'fabric'});
        if(f.d===2)face.patch(0x413e3e,4,1,(u,v)=>mark(u,-v*.27),{double:true,mat:'fabric'});
      }
    }
  }
  k.part('triple-magazine-loop-L');
  for(let i=0;i<3;i++){
    const p=f.sub([46+34*i,1228,136-i*7],[0,.07*i,-.022*i]);
    p.box(0x262326,[0,0,7],[32,101,30],{r:4,mat:'fabric'});
    p.box(0x514c4b,[0,64,11],[28,43,22],{r:3,mat:'metal',rot:[0,0,.026*i]});
    if(f.d){
      p.box(0x211f21,[0,83,11],[30,5,24],{r:2,rot:[0,.08,.17]});
      for(let j=-1;j<=1;j++)p.box(0x383335,[0,j*31,17],[34,22,13],{r:2,mat:'fabric'});
      p.box(0x736962,[-10,66,23],[2,31,2],{r:0,mat:'metal'});
      p.box(0x1a181a,[7,66,23],[4,32,2],{r:0});
    }
  }
}

function agedPanel(f,c,w,h,d){
  // Rolled edges, old scuff lines and a slightly sagging leather centre.
  const point=(u,v,h0=0)=>{
    const a=2*u-1,b=2*v-1;
    const x=w*.5*a*(1-.125*b**8),y=h*.5*b*(1-.15*a**8);
    const wear=.07*cos(x*.1+y*.05)+.13*sin(x*.03-y*.084)+.059*cos(x*.431+y*.319);
    const edge=.5*(a**6+b**6);
    const z=d*(1-.73*edge)+2.9*sin(y*.078+x*.041)+1.7*sin(x*.066-y*.017)+h0;
    return [x,y,z,.84+wear+edge*.71];
  };
  f.patch(c,choose(f,25,11,5),choose(f,16,7,4),(u,v)=>point(u,v),{mat:'leather',double:true});
  if(!f.d)return;
  for(let i=0;i<4;i++){
    const at=t=>point(i===0?0:i===1?1:t,i===2?0:i===3?1:t,0).slice(0,3);
    f.tube(rubbed,steps(15,at),2.45,{n:5,mat:'leather'});
    if(f.d===2){
      for(let j=0;j<16;j++){
        const inset=t=>point(i===0?.027:i===1?.973:t,i===2?.045:i===3?.955:t,1.1).slice(0,3);
        f.rod(saddle,inset((j+.2)/16),inset((j+.84)/16),.74,{n:4,open:true});
      }
    }
  }
  if(f.d===2)for(let i=1;i<65;i++){
    const u=.045+((i*71)%101)*.0087,v=.04+((i*379)%107)*.00845;
    const p=point(u,v,.75).slice(0,3),q=point(u+.017,v+sin(i*9)*.027,1.1).slice(0,3);
    f.rod(i%6?0x946048:0xaa8461,p,q,.57,{n:4,open:true,mat:'leather'});
  }
}

function satchel(k){
  const f=frame(k,'Chest');
  k.part('leather-bag-L');
  const bag=f.sub([36,1206,-206],[0,pi-.022,.304]);
  cushion(bag,coffee,[280,218,109],{power:.36,mat:'leather',edge:rubbed,fold:1.72});
  const outer=bag.sub([0,-10,37]);
  agedPanel(outer,0x5d3c2f,254,185,19);
  const lid=bag.sub([0,53,51],[-.093,0,0]);
  cushion(lid,0x502d20,[267,121,26],{power:.42,mat:'leather',fold:.5});
  agedPanel(lid.sub([0,0,10]),0x684334,264,124,9);
  for(const s of [-1,1]){
    const b=bag.sub([s*74,0,0]);
    tape(b,coffee,[[0,-98,42],[0,-63,59],[0,-18,63],[0,-6,74],[0,35,77],[0,60,74]],23,[1,0,0],
      {mat:'leather',edge:0xac7f58,r:1.1});
    buckle(b.sub([0,-18,68]),brass,33,29,2.8);
    if(!f.d)continue;
    b.rod(brass,[0,-23,69],[0,-2,72],1.6,{mat:'metal',n:5});
    b.box(rubbed,[0,57,74],[25,23,4],{mat:'leather',r:1});
    for(const sign of [-1,1])b.rod(saddle,[-9,57-9*sign,78],[9,57+9*sign,78],.78,{n:4});
    const strap=bag.sub([s*121,72,14],[0,s*1.21,0]);
    strap.box(coffee,[0,0,0],[41,72,14],{mat:'leather',r:5});
    buckle(strap.sub([0,35,3]),brass,43,24,3);
    strap.rod(brass,[0,-17,4],[0,-17,11],5,{n:9,mat:'metal'});
  }
  k.part('R-shoulder-L-waist-strap');
  // Both ends are computed from the satchel lugs, keeping the belt continuous.
  const frontEnd=bag.at([-121,106,14]),backEnd=bag.at([121,106,14]);
  const anchors=[backEnd,[-60,1399,-184],[-91,1471,-158],[-109,1522,-112],[-124,1548,-89],[-124,1568,-43],
    [-122,1570,0],[-119,1558,48],[-106,1532,71],[-90,1490,99],[-47,1453,126],[6,1404,149],[52,1364,155],
    [93,1326,143],[135,1295,121],[166,1268,82],[174,1247,34],[171,1220,-26],[154,1190,-91],[149,1172,-157],frontEnd];
  tape(f,web,anchors,39,i=>{
    if(i<4)return [.9,.4,0];
    if(i<8)return [1,.22,0];
    if(i<10)return [1,.07,0];
    if(i<15)return [.69,.72,0];
    if(i<19)return [0,.93,-.39];
    return [0,.72,-.69];
  },{edge:0x5e5149});
  if(f.d)for(const s of [-1,1]){
    f.patch(0x271f1d,1,5,(u,v,i,j)=>{
      const [x,y,z]=anchors[3+j],a=pi*v;
      return [x+s*19,y+4*s-16*u*sin(a),z+14*u*cos(a)];
    },{mat:'fabric',double:true});
  }
  buckle(f.sub([-46,1451,129],[-.235,-.218,.80]),brass,46,36,3.5);
  buckle(f.sub([-64,1416,-184],[.24,pi,.42]),brass,47,31,3.3);
}

function jeans(k){
  k.hide('Pockets','Kneepads');
  const h=frame(k,'Hips');
  k.part('belt-radio-L');
  beltRadio(h.sub([175,1028,73],[0,.96,.08]),0x373333);
  k.part('holster-R');
  // No duplicate sidearm in the right holster, even after a weapon switch.
  const caseR=h.sub([-186,1024,41],[0,-1.16,-.17]);
  cushion(caseR,0x2c2625,[89,158,62],{edge:0x433b34,mat:'leather'});
  caseR.box(0x151414,[0,70,0],[75,18,47],{r:7});
  caseR.box(0x3c322d,[0,44,17],[89,39,33],{r:6,mat:'leather'});
  if(h.d){
    caseR.tube(0x4a423c,[[37,-64,23],[37,36,26],[18,54,34],[-26,49,33],[-37,22,26],[-37,-62,22]],1.9,
      {mat:'leather',segments:16});
    caseR.box(0x2a2626,[0,34,37],[25,58,7],{r:3,mat:'leather'});
    caseR.rod(0x8a795d,[0,20,40],[0,20,43],4.2,{n:8,mat:'metal'});
  }
  k.part('denim-back-pockets');
  for(const s of [-1,1]){
    const leg=s>0?'.L':'.R';
    const rear=frame(k,(x,y)=>{
      const hip=ease((y-825)/163);
      return {Hips:hip,['Thigh'+leg]:1-hip};
    },[s*81,928,-150],[.096,pi-s*.216,-s*.076]);
    const outline=[[-53,-33],[0,-57],[53,-33],[53,48],[-53,48]];
    plate(rear,0x414a55,outline,24,{front:7,bevel:.05,edge:0x94775c,mat:'fabric'});
    rear.box(0x414a55,[0,15,1],[106,71,17],{mat:'fabric',r:4});
    if(rear.d){
      for(const x of [-49,49])rear.rod(0xb18c64,[x,-33,-.4],[0,-55,1.5],1.24,{n:5,mat:'fabric'});
      rear.box(0x353b46,[0,45,9],[106,13,4],{r:1,mat:'fabric'});
      for(const x of [-48,48])rear.rod(0x956842,[x,43,8],[x,43,13],4,{n:7,mat:'metal'});
    }
  }
  k.part('leather-belt');
  buckle(h.sub([0,1068,148]),0xac8b70,55,39,3.3);
  h.box(0x44312a,[0,1067,144],[117,38,9],{r:3,mat:'leather'});
  if(h.d)for(let i=-2;i<=2;i++)h.rod(0x292323,[i*16,1068,149],[i*16,1068,151],1.9,{n:6});
}

export default function build(k){
  loopEar(k);shirt(k);ballisticPanel(k);satchel(k);jeans(k);watch(k,true);
}
