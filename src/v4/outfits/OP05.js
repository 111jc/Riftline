// 砧堡 · 任务装. Three overlapping front plates and two articulated spaulders
// replace the four flat torso pieces on the original V4 heavy preset.
import {specialist,sides,side,arm,frame,offset,PI,tau,sin,cos,sn,clamp,mix} from './OP05-08-geometry.js';

const shell=0x717052,olive=0x646346,shade=0x4a4939,edge=0x908767,carbon=0x29292a;
const web=0x444137,brass=0xeaba32,steel=0x8b8b83;
const head='Head',chest='Chest',hips='Hips',pack='Mount_Back';

function helmetAssembly(k,t){
  const {helmet,rings,n,d,near,grid,wire,panel,plate,stud}=t;
  k.part('OP05 / full shell');
  // Low black liner (eye aperture above its front edge). The translucent
  // ochre goggles show the actual CH05 face underneath.
  rings(head,carbon,[[1565,61,71,0,-7],[1604,80,92],[1646,90,118],[1672,93,119]],
    {mat:'fabric',warp:(x,y,z,a,t)=>[x,y+(1-cos(a))*t*26,z<0?z*.82:z]});
  const cap=helmet(head,shell,{base:1688,top:1854,rx:108,rz:125,cz:3,nose:63,back:-8,peak:1,edge:shade,wear:0x9a9078});
  if(d){
    // Raised crown reinforcement follows the shell around the head.
    const strip=(u,v)=>{
      const x=(u-.5)*77,a=.36+v*2.4,r=Math.sqrt(1-(x/108)**2),z=r*cos(a);
      const w=z/Math.max(.001,Math.hypot(z,x/108));
      const rim=1688+(w>0?63:-8)*w*w;
      return [x,mix(rim,1854,r*sin(a))+3.4,3+127*z];
    };
    grid(head,olive,10,24,strip,{double:true});
    if(near)for(const v of [0,1])wire(head,shade,[0,.25,.5,.75,1].map(u=>strip(u,v)),1.7);
    for(const u of [0,1]){
      wire(head,shade,Array.from({length:14},(_,i)=>strip(u,i/13)),2.1);
      for(const v of [.06,.94])k.ell(head,steel,strip(u?.86:.14,v),[8,8,8],{mat:'metal',n:8});
    }
    for(const s of sides){
      wire(head,edge,[.09,.14,.19,.24,.29,.34,.39,.44].map(u=>cap(s*u,.09,2)),1.5);
    }
  }
  k.part('OP05 / amber face shield');
  const visor=(u,v,p=0)=>{
    const w=2*u-1,a=w*1.26;
    const low=1661+15*Math.exp(-w*w*22)-6*w*w;
    return [(107+p)*sin(a),mix(low,1752-4*w*w,v),12+(126+p)*cos(a)];
  };
  grid(head,d?0xf0971c:0xc67818,n(28,14,8),n(5,3,2),(u,v)=>visor(u,v),{
    mat:d?'lens':'glass',shade:(p,u,v)=>(.61+.48*v)*(.92+.18*cos(u*8))
  });
  for(const v of [0,1]){
    const line=Array.from({length:n(17,12,7)},(_,i)=>visor(i/n(16,11,6),v,1));
    wire(head,carbon,line,v?8:6.3,{n:8});
    if(near)wire(head,0x916231,line.map(([x,y,z])=>[x,y+(v?-6:5),z+3]),1.7);
  }
  for(const s of sides){
    const a=visor(s>0?1:0,.5);
    const hinge=frame(s*94,1722,6,s*PI/2);
    k.rod(head,carbon,[s*76,1701,1],[s*104,1701,1],50,{n:16});
    k.rod(head,olive,hinge(0,0,3),hinge(0,0,19),34,{n:16});
    if(d){
      k.rod(head,carbon,hinge(0,0,18),hinge(0,0,26),24,{n:18});
      k.rod(head,steel,hinge(0,0,25),hinge(0,0,29),15,{n:18,mat:'metal'});
      stud(head,hinge,0,0,30,7,shade);
      k.box(head,0x373737,[s*102,1708,a[2]],[15,103,18],{r:5});
      panel(head,0x4a4a45,offset(hinge,-s*36,-3,8),68,44,10,10);
      for(const y of [-29,31])stud(head,hinge,-s*47,y-10,15,5);
    }
  }
  k.part('OP05 / respirator');
  // Sealed nose section, rigid center valve and separate radial filter caps.
  rings(head,carbon,[[1579,40,26,0,110],[1591,57,47,0,108],[1629,69,56,0,110],
    [1653,61,42,0,110],[1678,18,20,0,116]],{power:.73});
  const valve=frame(0,1623,154);
  plate(head,0x383939,valve,[[-20,-37],[20,-37],[26,12],[13,35],[-13,35],[-26,12]],18);
  if(d){
    panel(head,0x222326,offset(valve,0,-9,18),33,36,3,6);
    if(near)for(const y of [-18,-12,-6,0])k.box(head,0x3b3d3b,valve(0,y,22),[22,2,2],{r:0});
  }
  for(const s of sides){
    const filter=frame(s*46,1633,104,s*.55,.17);
    const f=(x,y,z)=>filter(.91*x,.91*y,.83*z);
    const cap=(z,r,h,c,n=18,mat='hard')=>k.rod(head,c,f(0,0,z),f(0,0,z+h),r*.91,{n,mat});
    cap(-11,36,52,0x282828);cap(36,36,15,steel,20,'metal');cap(50,30,5,carbon);
    if(!d)continue;
    cap(54,26,4,0x494b4b);cap(57,24,2,0x181a1c);
    cap(58,7,3,steel,12,'metal');
    if(near)for(let i=0;i<14;i++){
      const a=i*tau/14;
      k.rod(head,0x747576,f(6*sin(a),6*cos(a),59.4),f(24*sin(a+.13),24*cos(a+.13),59.4),1.25,{n:5,mat:'metal'});
    }
    if(near)wire(head,0x686865,Array.from({length:16},(_,i)=>f(15*sin(i*PI/8),15*cos(i*PI/8),60)),1.4,{closed:true,n:4,segments:16});
  }
}

function torso(k,t){
  const {d,near,rings,plate,panel,wire,harness,stud,grid}=t;
  k.part('OP05 / quilted carrier');
  const binder=(x,y)=>{
    const q=clamp((y-1115)/113);
    return {Chest:q,Spine:1-q};
  };
  const sections3d=[[1102,151,117,0,0],[1120,175,137,0,0],[1180,182,134,0,0],
    [1300,185,145,0,-8],[1360,181,157,0,-16],[1440,154,149,0,-19],[1508,124,117,0,-10]];
  rings(binder,shade,sections3d,{power:.76,mat:'fabric'});
  const cut=(y,p)=>{
    const j=sections3d.findIndex(row=>row[0]>=y),a=sections3d[j-1],b=sections3d[j],v=(y-a[0])/(b[0]-a[0]);
    return [y,mix(a[1],b[1],v)+p,mix(a[2],b[2],v)+p,0,mix(a[4],b[4],v)];
  };
  if(d)for(const y of [1152,1206,1260,1314,1368,1422]){
    const rows=near?[cut(y-14,1),cut(y-12,4),cut(y+12,4),cut(y+14,1)]:[cut(y-13,0),cut(y-11,3),cut(y+13,3)];
    rings(binder,web,rows,{power:.76,mat:'fabric'});
  }
  if(near)for(const s of sides)for(const a of [.93,1.39,1.92]){
    const path=[1143,1180,1232,1290,1342,1390,1414].map(y=>{
      const [,w,h,,z]=cut(y,6);
      return [s*w*sn(sin(a),.76),y,z+h*sn(cos(a),.76)];
    });
    t.strapping(binder,0x55503e,path,[cos(a),0,-s*sin(a)],19,10);
  }
  for(const s of sides){
    harness(s,0x5d5747,122,135,51,0x343132);
    if(!d)continue;
    t.strapping(chest,0x494332,[[s*102,1530,-86],[s*107,1515,-120],[s*110,1483,-153],[s*106,1430,-183]],[1,0,0],52,26);
    t.latch(chest,frame(s*113,1457,s<0?124:139,s*.066,-.35,-s*.18),56,19,0x6c665d);
  }
  // A rising rear collar leaves space for the filter cartridges in front.
  k.part('OP05 / ballistic collar');
  const collar=(u,t,p=0)=>{
    const a=u*tau,level=(1-cos(a))*.5;
    const y=mix(1460+level*49,1542+level*101,t);
    return [(125+19*t+p)*sn(sin(a),.84),y,(123+14*t+p)*sn(cos(a),.85)-1];
  };
  grid(chest,olive,t.n(32,20,12),5,(u,v)=>collar(u,v),{double:true,
    shade:(p,u,v)=>.85+.13*cos(v*4*PI)});
  grid(chest,0x34342e,t.n(32,20,12),3,(u,v)=>collar(u,v,-13),{invert:true,double:true,mat:'fabric'});
  for(const v of (d?[.09,.54,.96]:[.96])){
    const count=t.n(35,24,14);
    wire(chest,v>.9?edge:shade,Array.from({length:count},(_,i)=>collar(i/count,v,v>.9?-4:1)),v>.9?8.5:3,{closed:true,n:7,segments:count});
  }
  if(d){
    const tag=frame(0,1509,130,0,-.12);
    panel(chest,shade,tag,109,44,9,5);
    panel(chest,edge,offset(tag,0,0,8),95,22,5,3);
    for(const s of sides)stud(chest,tag,s*38,0,13,4);
  }
  k.part('OP05 / triple plate');
  const sections=[
    [1430,157,[[-113,-52],[113,-52],[128,-20],[89,50],[-89,50],[-128,-20]]],
    [1338,145,[[-121,-54],[121,-54],[136,-30],[87,57],[-87,57],[-136,-30]]],
    [1235,133,[[-62,-60],[62,-60],[120,-15],[100,58],[-100,58],[-120,-15]]]
  ];
  for(const [y,z,shape] of sections){
    const f=(a,b,c)=>[a,y+b,z+c-.0017*a*a-.07*b];
    plate(chest,0x3d3b32,offset(f,0,-3,-17),shape,19);
    plate(chest,shell,f,shape,22,{edge:.965,crown:5,wear:0xaa9d7d});
    if(!near)continue;
    for(let i=0;i<shape.length;i++){
      const [x,y]=shape[i],[u,v]=shape[(i+1)%shape.length];
      // End before the corner. Do not Catmull-Rom across the bevel.
      k.rod(chest,edge,f(x*.95,y*.95,22),f(u*.95,v*.95,22),1.25,{n:4});
    }
    for(const i of [0,1,3,4]){
      const [x,v]=shape[i];stud(chest,f,x*.88,v*.81,23,4.4);
    }
  }
}

function armPlates(k,t,s){
  const {grid,d,near,n,wire,panel,stud,cuff}=t;
  const u='UpperArm'+side(s),f='Forearm'+side(s),w='SleeveTwist'+side(s);
  k.part('OP05 / shoulder'+side(s));
  // Continuous curved cap. Proximal vertices partly follow the clavicle.
  const shoulder=(x,y,z)=>{
    const along=(s*x-193)*.61566+(1461-y)*.78801;
    const q=clamp((50-along)/111)*.55;
    return {[u]:1-q,['Clavicle'+side(s)]:q};
  };
  const sh=(a,v,p=0)=>{
    const cut=s<0?clamp((a-.7)/.3):0;
    const angle=(a-.5)*3.23-.426*cut*cut;
    const station=mix(-73+58*(2*a-1)**2,159-13*(2*a-1)**2,v);
    const r=25+75*Math.pow(sin(v*PI*.5),.61)+p;
    return arm(s,station)(s*(r*cos(angle)+13),0,(r+12-16*cut)*sin(angle));
  };
  const skipWear=p=>(s*p.x-193)*.61566+(1461-p.y)*.78801<57;
  grid(shoulder,shell,n(19,11,7),n(10,6,4),(a,v)=>sh(a,v),{double:true,invert:s>0,wear:0x998d70,skipWear,shade:(p,u,v)=>.84+.18*sin(PI*v)});
  if(d){
    grid(shoulder,shade,n(19,11,7),n(7,4,3),(a,v)=>sh(a,v,-12),{double:true,invert:s<0,mat:'fabric'});
    grid(shoulder,shade,n(19,11,7),1,(a,v)=>sh(a,1,-12*v),{double:true});
    for(const a of [0,1]){
      grid(shoulder,shade,n(9,5,4),1,(u,v)=>sh(a,u,-12*v),{double:true});
    }
    t.strapping(shoulder,0x4c4536,[[s*142,1529,45],[s*174,1541,29],[s*198,1542,9],[s*216,1531,-9]],[0,0,s],58,24);
    for(const v of [.02,.94,1])wire(shoulder,v===1?shade:edge,Array.from({length:12},(_,i)=>sh(i/11,v)),v===1?5:1.9,{n:5,segments:16});
    if(near)for(const a of [.01,.99])wire(shoulder,shade,[0,.12,.33,.6,.8,1].map(v=>sh(a,v)),3.2);
  }
  for(const i of [0,1]){
    // Pair of high-visibility chevrons on the oblique front of the pauldron.
    grid(shoulder,brass,n(4,3,2),n(6,4,2),(a,v)=>sh(.639+i*.082+a*.052+v*.109,.43+.33*v,n(.72,1.05,1.36)),
      {double:true,invert:s>0});
  }
  if(near)for(const a of [.08,.91])for(const v of [.25,.83])k.ell(shoulder,steel,sh(a,v,1),[8,8,8],{mat:'metal',n:7});
  k.part('OP05 / vambrace'+side(s));
  for(const [station,r,width,h,twist] of [[340,84,121,93,0],[411,82,112,85,.3],[478,67,94,72,1]]){
    const bone={[f]:1-twist,[w]:twist};
    const face=arm(s,station,r,1.28);
    const curve=(x,y,z)=>face(x,y,z-.0041*x*x+.09*y);
    panel(bone,shade,offset(curve,0,0,-14),width+4,h+2,14,12);
    panel(bone,shell,curve,width,h,13,12,{crown:3,wear:0x998e72});
    if(d){
      if(station!==411)cuff(s,bone,station,station===340?68:53,30,0x393637,{xshift:station===340?22:14,ry:station===340?76:60});
      for(const sign of sides)stud(bone,curve,sign*(width/2-11),-h*.32,14,3.5);
    }
  }
  if(d)cuff(s,w,520,48,28,0x5d4736,{xshift:6,ry:51,mat:'leather'});
}

function carrier(k,t){
  const {near,d,plate,panel,stud,wire,seam,pocket}=t;
  k.part('OP05 / hard case');
  const f=frame(0,1328,-99,PI);
  if(d){
    panel(pack,0x332f2b,offset(f,0,0,-42),242,326,65,38,{mat:'fabric',edge:.87});
    for(const s of sides){
      panel(pack,0x564d37,offset(f,s*123,0,-20),23,264,43,9,{mat:'fabric'});
      panel(pack,0x3b392f,frame(s*149,0,41,s*PI/2,0,0,f),54,236,7,7);
      for(const y of [-88,84])panel(pack,0x6a6449,frame(s*153,y,39,s*PI/2,0,0,f),61,23,6,4);
    }
  }
  panel(pack,shade,f,302,320,104,27,{edge:.96});
  panel(pack,olive,offset(f,0,0,91),282,299,25,26,{edge:.97,wear:0x958768});
  if(d){
    panel(pack,0x555442,offset(f,0,0,115),229,222,7,12);
    plate(pack,shell,offset(f,0,-4,121),[[-68,-92],[68,-92],[93,-65],[93,46],[71,66],[-71,66],[-93,46],[-93,-65]],9,{wear:0xa99a79});
    if(near){
      seam(pack,edge,f,263,279,116,21,1.8);
      for(const s of sides){
        wire(pack,shade,[[61,-86],[82,-65],[82,47],[66,62]].map(([x,y])=>f(s*x,y,130)),2.5,{n:5,segments:9});
        for(const y of [-95,88])stud(pack,f,s*99,y,122,5.5,steel);
      }
      panel(pack,shade,offset(f,0,-104,117),119,15,5,4);
    }
    panel(pack,0x2f302c,offset(f,0,109,112),113,67,10,12);
    wire(pack,steel,[[-48,133],[-48,94],[-34,88],[34,88],[48,94],[48,133]].map(([x,y])=>f(x,y,128)),7,{mat:'metal',n:8,segments:14});
    k.rod(pack,carbon,f(-53,122,139),f(53,122,139),11,{n:12});
  }
  for(const s of sides)for(const h of sides){
    const c=frame(s*119,h*126,102,0,0,-s*h*.75,f);
    panel(pack,brass,c,58,31,18,6);
    panel(pack,0x39383a,offset(f,s*133,h*79,78),48,58,47,8);
    if(near)for(const dy of [-18,18])stud(pack,f,s*136,h*79+dy,125,3.6);
  }
  k.part('OP05 / belt');
  const flap=(x,y,z)=>{
    const m=.32*clamp((1033-y)/154);
    return {Hips:1-m,'Thigh.L':m*clamp(.5+x/142),'Thigh.R':m*clamp(.5-x/142)};
  };
  for(const s of sides){
    const base=frame(0,s>0?963:977,(s>0?135:139)*s,s>0?0:PI,s>0?.134:.054);
    const shape=s>0?[[-48,-101],[48,-101],[100,-18],[100,89],[-100,89],[-100,-18]]:
      [[-59,-58],[59,-58],[76,-45],[78,71],[-78,71],[-76,-45]];
    plate(flap,shade,base,shape,19,{mat:'fabric'});
    if(near)for(const [i,[x,y]] of shape.entries()){
      const [u,v]=shape[(i+1)%shape.length];
      k.rod(flap,edge,base(x*.955,y*.955,19),base(u*.955,v*.955,19),1.45,{mat:'fabric',n:5});
    }
    if(d&&s>0)for(const dy of [-10,41])panel(flap,0x575543,offset(base,0,dy,18),171,23,4,4,{mat:'fabric',simple:true});
  }
  for(const s of sides)for(const fwd of sides){
    const two=s*fwd<0;
    const waist=frame(143*s,1052,85*fwd,(fwd===1?0:PI)+s*fwd*.81);
    if(two){
      for(const q of sides)pocket(hips,offset(waist,q*30,1,0),56,124,49,0x73694b,{edge:shade});
    }else pocket(hips,waist,111,134,52,0x72694f,{clasp:true,edge:0x3b372d});
  }
}

function legs(k,t,s){
  const {d,near,panel,plate,wire,stud,bootBand}=t;
  const thigh='Thigh'+side(s),shin='Shin'+side(s);
  k.part('OP05 / thigh'+side(s));
  if(d)for(const y of [717,850])t.thighBand(s,y,32,web);
  const out=frame(s*191,781,69,s*.9,0,s*.1);
  const facing=(x,y,z)=>out(x,y,z-.0026*x*x);
  const shape=[[-72,-85],[-30,-118],[46,-110],[78,-78],[71,99],[34,120],[-55,95],[-76,60]];
  plate(thigh,shade,offset(facing,0,0,-17),shape,23);
  plate(thigh,olive,facing,shape,18,{wear:0xa29378});
  if(d){
    for(const y of [-55,0,55]){
      const inset=frame(0,y,18.5,0,0,s*.21,facing);
      panel(thigh,0x403f30,inset,84,13,2,6,{simple:true});
    }
    if(near)for(const i of [0,3,4,6])stud(thigh,facing,shape[i][0]*.83,shape[i][1]*.87,19,4);
  }
  k.part('OP05 / greave'+side(s));
  const f=frame(164*s,341,77,.045*s,-.04);
  const curved=(x,y,z)=>f(x,y,z-.0062*x*x);
  const body=[[-59,-122],[-22,-112],[26,-112],[57,-122],[76,98],[60,117],[30,96],[-30,96],[-60,117],[-76,98]];
  plate(shin,shade,offset(curved,0,0,-12),body,16);
  plate(shin,olive,curved,body,17,{crown:5,edge:.94,wear:0xa39271});
  if(d){
    plate(shin,shell,offset(curved,0,9,15),[[-22,-83],[22,-83],[40,64],[26,74],[-26,74],[-40,64]],10,{crown:2,wear:0xa29378});
    for(const [y,w,h] of [[232,58,74],[411,86,96]]){
      bootBand(s,y,29,w,h,-14,web,shin,y===232?166:168);
      panel(shin,carbon,frame(s*(y===232?211:227),y,46,s*.9),33,34,9,4);
    }
    if(near){
      wire(shin,edge,body.map(([x,y])=>curved(x*.94,y*.95,17.7)),1.3,{closed:true,segments:24});
      for(const u of sides)for(const y of [63,-94])stud(shin,curved,42*u,y,18,3.8);
    }
  }
}

export default function build(k){
  k.hide('Pockets','Jacket');
  const t=specialist(k);
  helmetAssembly(k,t);
  torso(k,t);
  carrier(k,t);
  for(const s of sides){
    armPlates(k,t,s);
    legs(k,t,s);
  }
}
