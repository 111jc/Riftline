// CH02 · 白鹭 · 港区急救. Cap, lenses and trauma gear share the CH02 head
// and V4 contact skeleton with the mountain kit.
import {frame,armFrame,choose,steps,mix,profile,ease,pi,tau,sin,cos,abs,max,sp,
  tape,carrier,band,cushion,buckle,harness,chestWrap,fastener,shirtCollar,watch} from './OP09-12-parts.js';

const navy=0x292f40,cloth=0x353947,edge=0x555761,strap=0x302f37;
const silver=0xc9c7c4,rust=0xe36a2b,shadow=0x94401f,orange=0xe37a37,teal=0x678780;

function cap(k){
  k.part('baseball-cap');
  const f=frame(k,'Head');
  const panel=(a,v,r=0)=>{
    const t=(.997-v)*pi/2,c=cos(a);
    const y=1729+22*c+3*cos(a*2);
    return [sin(a)*(88+r)*sin(t),y+(1837-y)*cos(t)+r*cos(t),3+c*(108+r)*sin(t)];
  };
  // Rear opening for the braid, with a low split band and a brass slide.
  const crown=(u,v)=>{
    const a=u*tau;
    const gap=1-ease(abs(a-pi)/.51);
    return [...panel(a,v+.225*(1-v)*gap,1.1*cos(a*6)),.83+.09*cos(a*6)+.1*v];
  };
  f.patch(navy,choose(f,36,22,14),choose(f,9,6,4),crown,{mat:'fabric',wrap:true,double:true});
  if(f.d){
    for(let i=0;i<6;i++){
      const a=i*tau/6;
      const start=i===3?.226:.02;
      f.tube(0x4c5262,steps(11,t=>panel(a,mix(start,.947,t),2.1)),1.2,{mat:'fabric'});
      if(f.d===2&&i!==3)f.tube(0x353c4d,steps(11,t=>panel(a+.038,mix(start,.931,t),1.9)),.85,{n:4,mat:'fabric'});
      if(f.d===2&&i!==0&&i!==5){
        const u=a+pi/6;
        f.rod(0x1c202b,panel(u,.534,-1.2),panel(u,.534,2.4),3.4,{n:7});
        f.rod(0x62626a,panel(u,.534,-1.2),panel(u,.534,1.9),4.6,{n:7,mat:'metal'});
      }
    }
    const brim=steps(35,(_,i)=>crown(i/36,0).slice(0,3));
    f.tube(0x4f5362,brim,1.7,{closed:true,n:4});
    f.ell(navy,[0,1838,3],[15,7,15],{n:9,mat:'fabric'});
    f.box(0x353843,[0,1713,-100],[82,15,6],{r:2,mat:'fabric'});
    buckle(f.sub([-21,1713,-102],[0,pi,pi/2]),0x9e9480,18,21,1.65);
  }
  const bill=(u,v)=>{
    const x=u*2-1;
    const base=(1-x*x);
    return [x*(79+8*v),1756-20*x*x-11*v+5*v*v,49+base*55+v*(39+43*base)];
  };
  f.patch(0x313748,choose(f,22,14,9),choose(f,6,4,2),(u,v)=>[...bill(u,v),.82+.21*v],{mat:'fabric',double:true});
  f.tube(0x736c63,steps(choose(f,24,14,8),u=>bill(u,1)),2.25,{n:5,mat:'fabric'});
  if(f.d===2){
    for(const v of [.25,.45,.63,.79,.91])f.tube(0x585862,steps(18,u=>{
      const [x,y,z]=bill(u,v);
      return [x,y+.46,z];
    }),.51,{n:4,mat:'fabric'});
    for(const i of [3,6,10,23,24,27,34,37])f.rod(0x978675,bill(i/40,1),bill((i+.63)/40,1),2.44,{n:5,mat:'fabric'});
  }
}

function goggles(k){
  const f=frame(k,'Head');
  k.part('clear-eye-shield');
  const lens=(s,u,v)=>{
    const x=4+u*72;
    const inner=18*(1-ease(u/.245)),outer=9*ease((u-.8)*5);
    return [s*x,mix(1683+inner+outer,1726+5*sin(u*pi)-3*outer/9,v),116-.0072*x*x+2*sin(v*pi)];
  };
  for(const s of [-1,1]){
    f.patch(0x92a1ad,choose(f,14,8,5),choose(f,5,3,2),(u,v)=>lens(s,u,v),{mat:'lens',flip:s<0,double:true});
    f.tube(0x54535a,steps(9,u=>lens(s,u,1)),3.1,{n:7,mat:'metal'});
    f.tube(0x44444b,[[s*73,1724,78],[s*80,1727,55],[s*81,1722,18],[s*69,1712,-14]],3.1,{n:6});
    f.tube(0x77787a,[[0,1702,117],lens(s,.02,.41),lens(s,.1,.08),lens(s,.241,0)],2.5,{n:5});
    if(f.d){
      f.tube(0xa5aaad,steps(12,u=>lens(s,u,0)),1,{n:4});
      f.rod(0x939395,[s*73,1723,65],[s*84,1723,65],2.5,{n:7,mat:'metal'});
      if(f.d===2)f.tube(0xd3dcdb,[[s*54,1719,96],[s*60,1709,91],[s*66,1697,86]],.62,{n:4,mat:'lens'});
    }
  }
  f.box(0x65656a,[0,1726,116],[16,6,6],{r:2,mat:'metal'});
  f.box(0x7a7878,[0,1704,116],[14,5,5],{r:2});
  k.part('earpiece-L');
  f.ell(0x23242c,[79,1692,2],[21,31,23],{n:11});
  f.rod(0x20232b,[87,1692,4],[89,1659,20],7.5,{n:11});
  if(f.d){
    f.rod(0x494951,[91,1690,4],[93,1661,19],3.6,{n:9,mat:'metal'});
    f.rod(0x7799af,[92,1694,2],[96,1694,2],2.5,{n:7,mat:'light'});
  }
}

function shirt(k){
  shirtCollar(k,teal,0x879894);
  k.part('reflective-arm-bands');
  for(const s of [-1,1]){
    const arm=armFrame(k,s).sub([-4*s,0,-1]);
    band(arm,0x4a625f,[-147,58,62,31]);
    band(arm,silver,[-147,59,63,24],{edge:0x9b9d9d});
    if(arm.d===2)band(arm,0xe4e2dd,[-142,61,65,2]);
  }
  const f=frame(k,'Chest');
  const belly=frame(k,(x,y)=>{const v=ease((y-1090)/125);return {Spine:1-v,Chest:v}});
  k.part('shirt-placket');
  tape(belly,0x53716e,[[0,1088,121],[0,1120,129],[0,1140,125],[0,1170,101],[0,1210,97]],19,[1,0,0],{edge:0x81928d});
  tape(f,0x53716e,[[0,1380,123],[0,1428,113],[0,1452,107],[0,1474,104]],16,[1,0,0],{edge:0x81928d});
  if(f.d)for(const [h,z] of [[1415,117],[1450,107]])f.rod(0x89938d,[0,h,z],[0,h,z+4],5.2,{n:8});
  if(f.d)belly.rod(0x89938d,[0,1125,126],[0,1125,132],5.2,{n:8});
}

function medicalRig(k){
  const f=frame(k,'Chest');
  harness(k,cloth,edge,{width:39,metal:0x918f90});
  chestWrap(k,strap,edge,[1195,1249],120);
  k.part('emergency-harness');
  carrier(k,0x2b2c36,[[1160,112,132],[1189,135,133],[1260,136,134],[1323,128,141],[1378,100,140],[1406,94,131]],
    {curve:.00151,trim:edge,thickness:57});
  f.box(0x454553,[0,1392,135],[174,28,19],{r:5,mat:'fabric'});
  for(const s of [-1,1]){
    tape(f,cloth,[[s*93,1338,130],[s*89,1388,134],[s*82,1424,125],[s*86,1463,111]],33,[1,0,0],{edge:0x5c5c68});
    if(f.d)buckle(f.sub([s*92,1373,134],[0,0,.06*s]),0x857e7e,36,31,2.85);
  }
  k.part('chest-first-aid');
  const pack=f.sub([-45,1256,149],[0,-.086,.012]);
  cushion(pack,0x303440,[127,169,67],{edge:edge,r:1.9});
  cushion(pack.sub([0,12,33]),0x393c4a,[96,95,18],{edge:0x555763,fold:.43});
  for(let i=0;i<3;i++)pack.box(0xe1dddd,[0,12,43+i*.61],[17,61,3],{r:1,rot:[0,0,i*pi/3],mat:'fabric'});
  if(f.d){
    pack.tube(0x545867,[[-58,-56,22],[-57,54,22],[-44,78,23],[33,76,23],[55,62,23],[55,-41,22]],2.15,{n:5,segments:21});
    pack.box(0x918985,[-59,16,29],[7,15,6],{mat:'metal',r:1});
    pack.tube(0x777375,[[-59,14,32],[-57,-15,34],[-62,-17,34],[-61,14,32]],1.65,{mat:'metal',n:4});
  }
  // Independent capped cylinders under the two retention loops.
  k.part('twin-rescue-tubes');
  for(let i=0;i<2;i++){
    const r=f.sub([44+i*46,1259,152-i*7],[0,.084,.012]);
    r.rod(shadow,[0,-82,0],[0,78,0],21,{n:16,mat:'fabric'});
    r.rod(rust,[0,-71,0],[0,74,0],21.8,{n:16,mat:'fabric'});
    r.rod(silver,[0,17,0],[0,39,0],22.6,{n:16,mat:'fabric'});
    r.rod(0xef8650,[0,76,0],[0,86,0],21,{n:16,r2:18});
    r.rod(strap,[0,-78,0],[0,-67,0],23,{n:14});
    r.rod(strap,[0,-29,0],[0,-7,0],23,{n:15,mat:'fabric'});
    fastener(r.sub([0,-18,23]),0x282830,27,25,0x635e5b);
  }
}

const packProfile=[
  [0,74,50,.66],[.046,115,69,.85],[.127,130,71,1],[.19,131,73,.9],
  [.304,130,74,1],[.69,127,73,1],[.76,121,66,.87],[.815,111,56,.66],
  [.861,125,71,1.05],[.89,136,65,.78],[.947,138,72,1.14],[.98,126,52,.91],[1,116,6,.8]
];
function bagSurface(a,t,offset=0){
  const [rx,rz,l]=profile(packProfile,t);
  const x=sp(sin(a),.52),z=sp(cos(a),.52);
  const fold=ease((t-.65)*4.5);
  const pinch=max(0,abs(x)-.56)*2.25;
  const wrinkle=2.1*sin(17*t+a*3)+1.4*cos(a*4-33*t)+1.2*sin(5*a+49*t)+fold*(3+4*pinch)*sin(8*a+54*t);
  const dx=fold*pinch*(9*sin(a*5+t*47)-4);
  const dy=fold*(6*x*x-7+4*sin(a*4+15*t));
  return [x*(rx+wrinkle+dx+offset),429*t-217+dy,z*(rz+wrinkle+offset)-5*t,l*(.95+.023*wrinkle)];
}

function dryBag(k){
  const f=frame(k,'Mount_Back',[0,1306,-194],[0,pi,0]);
  k.part('roll-top-pack');
  const n=choose(f,36,20,12),count=choose(f,29,15,8);
  const patch=(c,lo,hi,offset,m,mat='fabric')=>{
    f.patch(c,n,m,(u,v)=>bagSurface(u*tau,mix(lo,hi,v),offset),{wrap:true,mat});
  };
  patch(orange,0,1,0,count);
  patch(0x303136,.001,.163,3,choose(f,6,3,2),'hard');
  f.ell(0x302e34,[1,-204,0],[191,41,116],{n:14});
  if(f.d){
    const roll=steps(n-1,(_,i)=>bagSurface(i/n*tau,.887,2).slice(0,3));
    f.tube(0x9e4825,roll,3.4,{closed:true,n:5,mat:'fabric'});
    f.tube(0x4a4749,steps(n-1,(_,i)=>bagSurface(i/n*tau,.161,4).slice(0,3)),2,{closed:true,n:5});
    for(const s of [-1,1]){
      const tuck=steps(7,t=>[s*(117-28*t+4*sin(5*t)),133+61*t+5*sin(t*6),46+12*cos(t*6)]);
      f.tube(shadow,tuck,2.5,{n:5});
      f.tube(0xf69459,tuck.map(([x,y,z])=>[x-s*4,y+1,z+3]),2.4,{n:5});
    }
  }
  k.part('pack-reflectors');
  for(const y of [.283,.414]){
    patch(silver,y,y+.061,2.7,2);
    if(f.d===2)for(const t of [y,y+.059])patch(0xa39f9b,t,t+.005,3.5,1);
  }
  k.part('pack-centre-strap');
  const centre=[[-155,76],[-120,79],[-82,81],[-50,82],[-22,81],[37,79],[78,75],[111,70],[135,61],[150,75],[171,70],[187,70],
    [196,55],[202,37],[205,0],[201,-47],[190,-67],[154,-74]].map(([y,z])=>[0,y,z]);
  tape(f,strap,centre,33,[1,0,0],{edge:0x47434b});
  fastener(f.sub([0,112,66]),0x24252c,48,61,0x625e61);
  buckle(f.sub([0,190,67],[-.46,0,0]),0x47464f,36,27,2.8);
  if(f.d===2){
    // Interpolate the *rendered* triangles under each scuff mark. Sampling
    // the analytic curve instead could leave flecks above a crumpled seam.
    const onBag=(a,t,r)=>{
      const x=(a/tau+1)%1*n,y=t*count,i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
      const vertex=(dx,dy)=>bagSurface((i+dx)*tau/n,(j+dy)/count);
      const A=vertex(0,0),B=vertex(1,0),C=vertex(1,1),E=vertex(0,1);
      return [r*sin(a),0,r*cos(a)].map((off,d)=>off+(1-Math.max(u,v))*A[d]+Math.abs(u-v)*(u>v?B:E)[d]+Math.min(u,v)*C[d]);
    };
    for(let i=0;i<68;i++){
      const t=.23+((i*17)%67)/100,a=.3+((i*31)%71)/63;
      const side=i%2?-1:1;
      const p=onBag(side*a,t,.17),b=onBag(side*(a+.024),t+.012,.3);
      if(t>.27&&t<.35||t>.405&&t<.49)continue;
      f.rod(i%3?0xf49e68:0x9b4726,p,b,i%2?.54:.87,{n:4,open:true,mat:'fabric'});
    }
  }
  k.part('pack-side-straps');
  for(const s of [-1,1])for(const y of [-82,70]){
    const points=[[s*117,y,-112],[s*124,y,-57],[s*135,y,-16],[s*135,y,28],[s*125,y,57],[s*104,y,72],[s*92,y,76]];
    tape(f,strap,points,27,[0,1,0],{edge:0x49474e});
    buckle(f.sub([s*125,y,57],[0,s*1.1,pi/2]),0x625e5d,34,24,3.2);
  }
}

function thighKit(k){
  k.part('leg-loop-L');
  const f=frame(k,'Thigh.L');
  for(const y of [731,817]){
    const leg=f.sub([y<800?126:117,y,3],[0,0,.1]);
    band(leg,strap,[0,y<800?89:92,y<800?104:107,32],{edge:0x4a4950,power:.94});
    buckle(leg.sub([0,0,109],[0,0,pi/2]),0x5e5b5c,35,27,3.2);
  }
  const loop=frame(k,(x,y)=>{
    const a=ease((y-887)/157);
    return {Hips:a,'Thigh.L':1-a};
  });
  tape(loop,strap,[[101,1088,121],[117,1043,112],[145,983,106],[151,928,104],[161,864,109],[168,827,106]],28,[.84,.34,-.38],{edge});
  buckle(loop.sub([134,1004,111],[0,.45,.39]),0x686564,32,22,2.7);
  k.part('trauma-pouch-L');
  const bag=frame(k,'Mount_Thigh.L',[154,792,96],[0,.402,.057]);
  cushion(bag,shadow,[102,202,41],{edge:0x351e19,fold:.9});
  cushion(bag.sub([0,0,17]),rust,[99,191,34],{edge:0xf69a5c,fold:.61});
  cushion(bag.sub([0,-14,34]),orange,[92,134,13],{edge:shadow,fold:.48});
  bag.box(silver,[0,-26,42],[89,24,4],{r:1,mat:'fabric'});
  bag.box(0x272529,[0,45,40],[79,9,4],{r:2});
  if(bag.d){
    bag.box(0x857976,[-35,41,43],[8,13,6],{mat:'metal',r:1});
    bag.tube(0x343134,[[-35,39,47],[-38,16,46],[-33,10,46],[-30,40,47]],1.6,{mat:'metal'});
    bag.box(0x312c2d,[0,-75,37],[57,8,4],{r:1});
    bag.tube(0x292429,[[-50,-75,17],[-51,-15,17],[-50,74,17],[-34,90,17],[29,90,17],[48,72,17],[50,-65,17]],3.7,{segments:24});
  }
  k.part('trauma-shears-L');
  const tool=bag.sub([-47,47,17],[0,-.46,.14]);
  tool.box(strap,[0,-27,0],[42,76,24],{r:6,mat:'fabric'});
  for(const s of [-1,1]){
    tool.rod(0xb0a7a2,[-8*s,-24,10],[s*14,29,12],3.5,{n:6,mat:'metal'});
    tool.tube(orange,steps(13,(_,i)=>[s*17+12*cos(tau*i/14),46+18*sin(tau*i/14),11]),4.4,{n:7,closed:true});
  }
  tool.box(0x28262a,[0,-10,13],[49,22,12],{r:2,mat:'fabric'});
  if(tool.d)tool.rod(0x8f898a,[0,7,11],[0,7,16],3.2,{n:6,mat:'metal'});
}

export default function build(k){
  cap(k);goggles(k);shirt(k);medicalRig(k);dryBag(k);thighKit(k);watch(k);
}
