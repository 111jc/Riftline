// 潮汐 · 水域渗透. Each corrugated hose is a single skinned sweep with
// a head-mounted mouthpiece and a chest-mounted socket. Both valves and
// tanks remain rigidly attached to the dorsal carrier.
import {CatmullRomCurve3,Vector3} from 'three';
import {specialist,sides,side,frame,offset,arm,PI,tau,sin,cos,sn,clamp,mix} from './OP05-08-geometry.js';
const black=0x1d2026,gray=0x393c43,teal=0x365863,strap=0x2e3038,silver=0x9b9c9c,signal=0xf78432;
const head='Head',pack='Mount_Back',chest='Chest',hips='Hips';

function mask(k,t){
  const {near,d,n,grid,wire,rings,helmet,stud,panel}=t;
  k.part('OP07 / neoprene hood');
  const throat=(x,y)=>{
    const a=clamp((y-1515)/116);
    return {Head:a,Neck:.76*(1-a),Chest:.24*(1-a)};
  };
  // The cutout around the nose leaves real skin visible, as in the A sheet.
  rings(throat,black,[[1465,98,98],[1524,98,112],[1566,86,98],[1608,82,101],[1632,84,106]],{
    mat:'fabric',warp:(x,y,z,a,t)=>[x,y+t*(1-cos(a))*44,z+4]
  });
  const balaclava=(u,v)=>{
    const arc=1.09+.2*sin(PI*v);
    const a=arc+u*(tau-2*arc);
    return [(87+3*sin(PI*v))*sin(a),1606+159*v,5+101*cos(a)];
  };
  grid(head,black,n(25,16,9),7,balaclava,{double:true,mat:'fabric'});
  if(d){
    for(const y of [1518,1545,1579]){
      rings(throat,strap,[[y,94,113],[y+8,97,115],[y+18,91,109]],{mat:'fabric',n:20,
        warp:(x,h,z,a)=>[x,h+7*sin(2*a+.011*y),z]});
    }
  }
  k.part('OP07 / drainage helmet');
  const cap=helmet(head,teal,{rx:102,rz:117,base:1698,nose:66,back:-12,top:1851,peak:12,edge:0x282d34,wear:0x66767b});
  if(d){
    const holes=[[.054,.34,9],[.168,.24,9],[.275,.37,8],[.38,.24,8],[.452,.43,8],[.217,.64,7],[.085,.65,7]];
    for(const s of sides)for(const [u,v,r] of holes){
      const center=new Vector3(...cap(s*u,v));
      const x=new Vector3(...cap(s*u+.003,v)).sub(center);
      const y=new Vector3(...cap(s*u,v+.003)).sub(center);
      const normal=x.cross(y).normalize();
      const p=l=>center.clone().addScaledVector(normal,l).toArray();
      if(near)k.rod(head,0x536b71,p(-1),p(1.3),r+2.3,{n:12});
      k.rod(head,0x11191c,p(near?.3:-3.5),p(1.9),r,{n:12});
    }
    const hem=(u,v)=>{
      const a=tau*(.163+.674*u);
      return [105*sin(a),1710+18*v,120*cos(a)+3];
    };
    grid(head,black,n(30,18,9),2,hem,{mat:'fabric'});
  }
  for(const s of sides){
    const mount=frame(s*91,1707,-5,s*PI/2);
    k.ell(head,0x28292c,[s*88,1691,-10],[31,77,63],{n:12,mat:'hard'});
    if(d){
      panel(head,0x363941,mount,62,25,13,5);
      stud(head,mount,-s*19,0,14,6);
      wire(head,black,[[s*95,1695,18],[s*91,1653,24],[s*72,1614,40],[s*52,1601,65]],8,{mat:'fabric',n:6});
    }
  }
  k.part('OP07 / dive lens');
  const shield=(u,v,p=0)=>{
    const x=2*u-1,a=x*1.16;
    const min=1669+32*Math.exp(-x*x*22)+19*Math.abs(x)**6;
    const max=1745-10*Math.abs(x)**7;
    return [(94+p)*sin(a),mix(min,max,v),34+(102+p+5*sin(v*PI))*cos(a)];
  };
  grid(head,d?0x1d6f9a:0x255476,n(34,19,10),n(8,4,2),(u,v)=>shield(u,v),{
    mat:d?'lens':'glass',shade:(p,u,v)=>.65+.5*v+.16*cos(10*u)
  });
  const path=[];
  const count=n(26,15,9);
  for(let i=0;i<=count;i++)path.push(shield(i/count,0));
  for(let i=0;i<=count;i++)path.push(shield(1-i/count,1));
  wire(head,black,path,9,{closed:true,n:8,segments:path.length+8});
  if(near){
    wire(head,0x61656b,path.map(([x,y,z])=>[x*.98,y,z+8]),2,{closed:true,n:5,segments:68});
    for(const s of sides)k.box(head,gray,[s*88,1713,57],[20,29,48],{rot:[0,s*.22,0],r:4});
  }
  k.part('OP07 / regulator');
  const regulator=frame(0,1622,122,0,.14);
  k.ell(head,black,[0,1623,107],[117,88,69],{n:17});
  k.rod(head,gray,regulator(0,0,-19),regulator(0,0,25),38,{n:20});
  k.rod(head,black,regulator(0,0,23),regulator(0,0,34),31,{n:20});
  if(d){
    k.rod(head,0x686970,regulator(0,0,33),regulator(0,0,36),26,{n:20,mat:'metal'});
    k.rod(head,0x25262c,regulator(0,0,35),regulator(0,0,38),22,{n:20});
    if(near)for(let i=-2;i<=2;i++){
      const h=17-Math.abs(i)*2;
      k.rod(head,0x424449,regulator(i*6,-h,38),regulator(i*6,h,38),1.15,{n:4});
    }
    for(const y of [-31,31])panel(head,0x4c4f54,offset(regulator,0,y,12),35,11,14,4);
  }
  for(const s of sides){
    k.rod(head,black,[s*24,1622,122],[s*62,1622,124],22,{n:16});
    if(d)k.rod(head,0x56565b,[s*47,1622,124],[s*57,1622,124],23.5,{n:16,mat:'metal'});
  }
}
function carbonColor(s){return s>0?0x28292c:0x27282c}

function hose(k,t,s){
  k.part('OP07 / hose'+side(s));
  const {grid,n,d,near}=t;
  const pts=[[53,1622,124],[68,1626,120],[76,1633,100],[84,1634,76],[99,1620,17],
    [109,1605,-38],[101,1583,-99],[86,1552,-151],[69,1517,-187],[65,1476,-190]];
  const curve=new CatmullRomCurve3(pts.map(([x,y,z])=>new Vector3(x*s,y,z)));
  const spine=n(108,31,12),radial=n(11,8,6);
  const {normals,binormals}=curve.computeFrenetFrames(spine,false);
  const centers=curve.getSpacedPoints(spine);
  // One shared weight per rib. A depth-only interpolation pinched one
  // side of a rib on head turns and doubled rib spacing in the crawl.
  // Keep both rigid sockets, spread twist over the flexible length.
  const ribs=centers.map((_,i)=>{
    const q=clamp((i/spine-.035)/.875);
    const t=q+.2*q*(1-q)*(2*q-1);
    return {Head:(1-t)*(1-.75*t),Neck:1.5*t*(1-t),Chest:t*(.25+.75*t)};
  });
  const weight=(x,y,z,i)=>ribs[Math.floor(i/radial)];
  grid(weight,gray,radial,spine,(u,v,i,j)=>{
    const r=(near?16.7+1.8*cos(j*tau/4):16.6)*(1-.115*Math.exp(-(((v-.16)/.109)**2)));
    return centers[j].clone().addScaledVector(normals[j],r*cos(u*tau)).addScaledVector(binormals[j],r*sin(u*tau)).toArray();
  },{wrap:true,vertexIndex:true,shade:(p,u,v,i,j)=>near?.77+.36*cos(j*tau/4):.94});
  k.rod(pack,black,[s*65,1458,-190],[s*65,1493,-190],20.5,{n:16});
  k.rod(pack,0x5e6065,[s*65,1482,-190],[s*65,1496,-190],21,{n:14,mat:'metal'});
  if(d){
    k.rod(pack,0x35363b,[s*57,1459,-190],[s*88,1459,-190],19,{n:14});
    k.rod(pack,0x66676d,[s*81,1459,-190],[s*89,1459,-190],20,{n:14,mat:'metal'});
  }
}

function tanks(k,t){
  const {d,near,rings,n,panel,plate,latch,stud}=t;
  k.part('OP07 / buoyancy frame');
  const mount=frame(0,1313,-119,PI);
  const f=(x,y,z)=>mount(x,y,.77*z);
  panel(pack,strap,f,277,363,72,43,{mat:'fabric',crown:7});
  panel(pack,black,offset(f,0,0,62),241,334,27,26);
  const manifold=[[-27,-131],[27,-131],[33,-114],[31,66],[45,127],[38,142],[-38,142],[-45,127],[-31,66],[-33,-114]];
  plate(pack,gray,offset(f,0,0,78),manifold,58,{crown:4});
  if(d){
    panel(pack,black,offset(f,0,-19,137),47,148,10,6);
    panel(pack,0x44464c,offset(f,0,-2,147),36,99,7,4);
    for(const y of [-76,-62,-48])panel(pack,gray,offset(f,0,y,148),33,8,4,2,{simple:true});
    for(const s of sides)for(const y of [-103,124])stud(pack,f,s*22,y,138,4.6);
    latch(pack,offset(f,0,158,65),58,26);
  }
  for(const s of sides){
    k.part('OP07 / air cylinder'+side(s));
    const x=86*s,z=-190;
    const levels=[[1175,4],[1178,18],[1187,30],[1200,37],[1214,40],[1397,40],[1411,38],[1424,31],[1433,19],[1436,12]];
    rings(pack,0x49494f,levels.map(([y,r])=>[y,r,r,x,z]),{mat:'hard',n:n(27,16,9),wear:0x737170,
      shade:(p,u,v)=>.95+.11*sin(u*23+3*v)});
    k.rod(pack,signal,[x,1349,z],[x,1368,z],41,{n:27});
    k.rod(pack,0x797a7e,[x,1430,z],[x,1460,z],16,{n:14,mat:'metal'});
    k.rod(pack,strap,[x,1235,z],[x,1276,z],42.5,{n:23,mat:'fabric'});
    if(!d)continue;
    // Two-level regulator block, with the feed port reaching its hose socket.
    k.rod(pack,0x76767a,[x,1456,z],[x,1456,-189],15,{mat:'metal'});
    k.rod(pack,0x222329,[x,1428,z],[x,1437,z],21,{n:16});
    k.rod(pack,0x545559,[x,1397,z],[x,1401,z],40.7,{n:23,mat:'metal'});
    latch(pack,frame(x+22*s,1256,z-35,PI-s*.51),29,40,0x878889);
    if(near){
      for(const y of [1238,1273])k.rod(pack,0x535358,[x,y,z],[x,y+2,z],43,{n:25});
      for(const y of [1350,1366])k.rod(pack,0xe6782e,[x,y,z],[x,y+1,z],41.3,{n:25});
    }
  }
}

function vest(k,t){
  const {d,near,harness,pocket,plate,panel,latch,wire}=t;
  k.part('OP07 / dry suit');
  const central=frame(0,1305,92);
  panel(chest,black,central,24,375,40,5,{mat:'fabric'});
  if(near)for(let i=0;i<27;i++){
    k.box(chest,0x636366,[i%2?3:-3,1140+i*12.5,134],[8,5,4],{r:0});
  }
  for(const s of sides){
    harness(s,strap,115,135,47,0x1e2025);
    const f=frame(s*91,1292,92,s*.15);
    const vest=[[-63,-145],[58,-145],[77,-124],[72,70],[29,165],[-32,165],[-62,74]];
    plate(chest,black,f,vest,41,{mat:'fabric'});
    plate(chest,strap,offset(f,0,0,34),vest.map(([x,y])=>[.94*x,.97*y]),15,{mat:'fabric',crown:3});
    if(d){
      for(const y of [49,77,105])for(const x of [-25,23])k.box(chest,0x16161a,f(x,y,52),[35,5,2],{rot:[0,s*.15,0],r:0});
      for(const y of [1174,1222,1270]){
        const dx=(y-1174)*.12;
        const p=[[122,106],[141,82],[155,56],[163,14],[162,-26],[146,-71],[127,-108],[102,-146]];
        t.strapping(chest,strap,p.map(([x,z])=>[s*(x+dx),y,z]),[0,-s,0],29,13);
        if(near||y===1222)latch(chest,frame(s*(151+dx),y,66,s*1.03),25,30);
      }
    }
    if(s<0)pocket(chest,offset(f,0,-49,47),109,129,39,0x414147,{zip:signal,edge:0x222228});
    else pocket(chest,offset(f,-5,-38,47),89,164,40,0x373940,{zip:signal,flap:0,sign:-1,edge:black});
    if(d)panel(chest,silver,frame(s*117,1170,131,s*.14),9,18,14,3,{mat:'metal',simple:true});
    wire(chest,signal,[[s*117,1170,140],[s*121,1146,144],[s*112,1141,148],[s*117,1168,145]],2.6,{n:5,segments:9});
  }
  if(d)for(const y of [1241,1413]){
    k.box(chest,0x28272a,[0,y,146],[111,27,12],{mat:'fabric'});
    latch(chest,frame(0,y,150),60,30);
  }
}
function harnessBelt(k,t){
  const {wire,d,near,pocket,panel,latch}=t;
  k.part('OP07 / D rings');
  if(d)for(const s of sides){
    for(const z of [-1,1]){
      const a=frame(s*121,1041,z*100,(z>0?0:PI)+z*s*.75);
      wire(hips,0x999899,[[-19,4],[19,4],[18,-18],[0,-27],[-18,-18]].map(([x,y])=>a(x,y,6)),3.6,{mat:'metal',closed:true,n:6,segments:12});
      panel(hips,strap,offset(a,0,26,4),34,58,9,3,{mat:'fabric'});
    }
    wire(hips,0x717177,[[s*163,1092,21],[s*182,1081,25],[s*190,1039,35],[s*175,1027,35],[s*167,1046,28]],3.2,{mat:'metal',closed:true,n:7,segments:12});
  }
  k.part('OP07 / right leg pack');
  const b='Thigh.R',thigh=frame(-147,790,81,-.64,0,-.09);
  for(const y of [735,839]){
    t.thighBand(-1,y,30,strap);
    if(d)latch(b,frame(-76,y,110,-.18),38,29);
  }
  const weight=(x,y)=>{
    const h=clamp((y-880)/162);
    return {Hips:h,'Thigh.R':1-h};
  };
  const beltPath=[[155,870,118],[152,914,111],[142,970,115],[129,1034,114]];
  t.grid(weight,strap,2,3,(u,v,i,j)=>[-beltPath[j][0]+24*(u-.5),beltPath[j][1],beltPath[j][2]+sin(PI*u)*4],{double:true,mat:'fabric'});
  pocket(b,thigh,103,184,34,0x32343b,{flap:0,zip:signal,edge:0x202123});
  if(near)latch(weight,frame(-141,967,117,-.42),33,19);
}
function depthGauge(k,t){
  const {d,near,cuff,stud}=t;
  for(const s of sides){
    const b='SleeveTwist'+side(s);
    k.part('OP07 / dry seal'+side(s));
    cuff(s,b,501,49,77,black,{xshift:11,ry:56});
    if(d)cuff(s,b,483,52,23,strap,{xshift:12,ry:61});
  }
  k.part('OP07 / depth gauge L');
  const bone='SleeveTwist.L',f=arm(1,491,58,1.23);
  const ring=(z,r,h,c,mat='hard')=>k.rod(bone,c,f(0,0,z),f(0,0,z+h),r,{n:24,mat});
  ring(-14,33,26,black);
  ring(11,29,5,0x747780,'metal');
  ring(15,25,2,0xd8d6cf);
  if(!d)return;
  for(let i=0;i<12;i++){
    const a=i*PI/6,r=i%3===0?15:18;
    k.rod(bone,0x222629,f(r*sin(a),r*cos(a),17.3),f(22*sin(a),22*cos(a),17.3),i%3===0?1.5:.9,{n:4});
  }
  k.rod(bone,black,f(-10,6,18),f(0,0,18),1.6,{n:5});
  k.rod(bone,black,f(0,0,18.1),f(14.8,10.2,18.1),1.1,{n:5});
  if(near){
    k.rod(bone,signal,f(-3,4,18.9),f(10,-16,18.9),.75,{n:4});
    stud(bone,f,0,0,19,2);
  }
}
export default function build(k){
  const t=specialist(k);
  k.hide('Pockets','Jacket');
  mask(k,t);
  vest(k,t);
  tanks(k,t);
  harnessBelt(k,t);
  depthGauge(k,t);
  for(const s of sides)hose(k,t,s);
}
