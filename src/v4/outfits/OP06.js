// 霜线 · 雪地观察. An open hood, two independently weighted cape panels,
// padded snow gaiters and a single long tube to the wearer's right.
import {specialist,sides,side,arm,frame,offset,PI,tau,sin,cos,sn,clamp,mix} from './OP05-08-geometry.js';

const blue=0x344965,ink=0x28313f,hem=0xc6c8cd,gray=0x868d96,tab=0x36c1df;
const head='Head',chest='Chest',pack='Mount_Back',hips='Hips';

function interp(points,t){
  const q=(points.length-1)*clamp(t),i=Math.min(Math.floor(q),points.length-2),u=q-i;
  const a=points[Math.max(i-1,0)],b=points[i],c=points[i+1],d=points[Math.min(i+2,points.length-1)];
  return b.map((v,j)=>v+.5*u*((c[j]-a[j])+u*(2*a[j]-5*v+4*c[j]-d[j]+u*(3*(v-c[j])+d[j]-a[j]))));
}
function coldGear(k,t){
  const {near,d,n,grid,wire,rings}=t;
  k.part('OP06 / balaclava');
  rings(head,ink,[[1561,73,86],[1598,81,101,0,2],[1621,82,117,0,4],[1664,86,123,0,5]],
    {power:.87,mat:'fabric',warp:(x,y,z,a,t)=>[x,y+t*(22*Math.max(0,cos(a))**6+21*Math.max(0,-cos(a))),z]});
  // Visible ribbed edge of the wool cap and snood.
  const band=(u,v)=>{
    const a=tau*u,crease=near?1.7*cos(95*a):0;
    return [(91+crease+4*sin(v*PI))*sin(a),1713+30*cos(a)+51*v,(109+crease)*cos(a)+5];
  };
  rings(head,blue,[[1736,87,110],[1777,88,107],[1799,82,97],[1817,69,82],[1830,35,53],[1836,3,4]],{mat:'fabric'});
  grid(head,blue,n(94,36,12),n(5,3,2),band,{wrap:true,mat:'fabric',shade:(p,u,v,i)=>.88+.1*((i%2)*2-1)+.07*sin(v*PI)});
  if(d){
    wire(head,0x283649,Array.from({length:24},(_,i)=>band(i/24,0)),3,{closed:true,mat:'fabric'});
    wire(head,0x3d414b,Array.from({length:15},(_,i)=>{
      const a=(i-7)*.167;
      return [86*sn(sin(a),.87),1664+22*cos(a)**6,5+123*sn(cos(a),.87)];
    }),2.5,{mat:'fabric'});
    if(near)for(let i=-11;i<=11;i++){
      const a=.086*i;
      wire(head,0x313947,[[1603,79,109],[1620,85,123],[1647,86,126],[1664+19*cos(a)**6,86,128]]
        .map(([y,w,z])=>[w*sn(sin(a),.87),y,z*sn(cos(a),.87)+1.7]),1.05,{mat:'fabric',n:4,segments:4});
    }
  }
  k.part('OP06 / earphone');
  for(const s of sides){
    k.ell(head,0x4d5560,[s*88,1696,10],[37,83,71],{mat:'metal',n:14});
    if(d){
      k.ell(head,ink,[s*98,1694,10],[22,66,57],{n:12});
      k.rod(head,gray,[s*96,1692,16],[s*107,1692,23],21,{mat:'metal'});
    }
  }
  if(d){
    wire(head,0x41464a,[[92,1694,27],[98,1672,57],[81,1640,102],[45,1628,127]],2.7);
    k.ell(head,ink,[41,1628,127],[21,10,9],{n:9});
  }
  k.part('OP06 / lined hood');
  // Aperture opens toward +Z. The forward lip flares over the wool cap.
  const levels=[
    [109,143,1698,102,28,48],[115,150,1698,109,30,48],
    [124,160,1697,101,27,43],[137,166,1693,73,17,26],
    [135,174,1690,30,0,4],[126,168,1689,-26,0,-2],
    [116,159,1681,-82,0,0],[93,127,1674,-116,0,0],
    [55,78,1679,-139,0,0],[.08,.08,1680,-147,0,0]
  ];
  const hood=(u,v,p=0)=>{
    const a=u*tau,S=sin(a),C=cos(a);
    const [rx,ry,y,z,lip,arc]=interp(levels,v);
    const lump=(sin(8*a-4*v)+.8*sin(13*a+7*v)+sin(23*v+S*4))*(1.9-1.2*C)*(1-v*v);
    const x=S*(rx+p+lump),h=y+C*(ry+p+lump)+Math.max(0,-C)**3*(3*cos(5*a)-7);
    // Draw the lower edge in under the ear pad. The stock can now settle
    // at the right cheek without cutting through a balloon of hood fabric.
    const tuck=clamp((Math.abs(x)-74)/47)*Math.exp(-(((h-1642)/54)**2));
    return [x-Math.sign(x)*tuck*(x<0?18:12),h,z+lip*C-arc*S*S+19*Math.max(0,-C)**2*(1-v)+lump-6*tuck];
  };
  const hWeight=(x,y,z)=>{
    const q=clamp((y-1529)/154);
    return {Head:q,Neck:.68*(1-q),Chest:.32*(1-q)};
  };
  grid(hWeight,k.colors.Trousers,n(46,28,14),n(21,11,7),(u,v)=>hood(u,v),{wrap:true,mat:'snow',double:true});
  if(d){
    grid(hWeight,0x414959,n(36,22,12),4,(u,v)=>{
      const [x,y,z]=hood(u,0,-4-v*8);
      return [x,y,z-59*v];
    },{mat:'fabric',double:true,wrap:true});
    const lip=Array.from({length:n(42,24,14)},(_,i)=>hood(i/n(42,24,14),.004));
    wire(hWeight,hem,lip,3.9,{closed:true,mat:'fabric',n:6});
    if(near){
      for(const u of [.01,.99,.36,.64]){
        wire(hWeight,0xb1b9c3,Array.from({length:15},(_,i)=>hood(u,i/14,1)),1.35,{mat:'fabric',segments:20});
      }
    }
  }
  rings(chest,0x9b9fa7,[[1465,72,99],[1513,94,122],[1564,97,129],[1579,91,120]],{mat:'fabric',power:.89});
  for(const s of sides){
    const p=[s*55,1554,126];
    if(d){
      k.rod(chest,0x5c6772,[p[0],p[1],119],[p[0],p[1],136],9,{mat:'metal'});
      k.rod(chest,ink,[p[0],p[1],135],[p[0],p[1],137],6,{mat:'metal'});
    }
    wire(chest,tab,[[s*55,1554,135],[s*55,1545,148],[s*58,1508,149],[s*59,1460,152]],3.7,{n:7});
    if(d)k.rod(chest,ink,[s*59,1461,152],[s*60,1449,152],4.5,{n:8});
  }
}

function mantle(k,t,s){
  k.part('OP06 / short cape'+side(s));
  const {grid,wire,near,d,n}=t;
  const collar=[[28,1528,134],[69,1544,119],[114,1561,93],[135,1571,62],[143,1574,22],
    [142,1575,-18],[134,1568,-65],[119,1555,-100],[92,1537,-129],[54,1510,-141]];
  const shoulder=[[70,1432,154],[139,1446,132],[198,1464,110],[253,1488,82],[289,1506,27],
    [283,1501,-48],[250,1473,-105],[193,1448,-132],[123,1429,-154],[66,1403,-183]];
  const hemline=[[115,1276,151],[194,1278,110],[276,1273,115],[380,1289,98],[427,1327,29],
    [419,1312,-53],[366,1279,-103],[269,1247,-115],[171,1216,-144],[66,1205,-164]];
  const cape=(u,v,p=0)=>{
    const [x,y,z]=interp([interp(collar,u),interp(shoulder,u),interp(hemline,u)],v);
    const a=u*PI,f=cos(8*a+1.2*v)+.52*sin(17*a+v)+.33*sin(6*a-8*v);
    const crease=(3+6*v)*f+p;
    // The reinforced right shoulder is tailored closer beneath the butt.
    const pad=clamp((z-42)/43)*Math.exp(-(((x-133)/76)**4+((y-1522)/85)**4));
    const outer=clamp((x-194)/143)*Math.exp(-((z/71)**2));
    const front=clamp((z-53)/46)*clamp((x-139)/99)*clamp((1507-y)/121);
    const tuck=9*Math.exp(-(((x-282)/52)**2+((y-1306)/45)**2));
    return [s*(x+sin(a)*crease-19*outer),y+3.5*v*sin(12*a+4*v)+2.9*cos(6*a-v)-14*outer,
      z+cos(a)*crease-(s<0?39:11)*pad-(s<0?20+tuck:4)*front];
  };
  const skin=(x,y,z)=>{
    const a=clamp((Math.abs(x)-131)/142);
    const upper=clamp((Math.abs(x)-133+(1510-y)*.58)/165);
    return {Chest:1-a,['Clavicle'+side(s)]:a*(1-upper),['UpperArm'+side(s)]:a*upper};
  };
  grid(skin,k.colors.Trousers,n(38,23,10),n(16,9,4),(u,v)=>cape(u,v),{double:true,mat:'snow',invert:s>0});
  if(d){
    // Only the outer shoulder and rear webbing crosses the poncho. Avoid
    // routing an exposed ladder lock through the front face of the cloth.
    const strap=Array.from({length:11},(_,i)=>cape(.463+.5*(i/10),.1+.32*(i/10),4));
    strap[0][1]-=8;
    strap[10]=[s*65+14,1429,-175];
    strap.push([s*54+14,1414,-179]);
    t.strapping(skin,blue,strap,[1,0,0],28,13);
    grid(skin,hem,n(31,18,8),2,(u,v)=>cape(u,.967+.033*v,2),{double:true,mat:'fabric',invert:s>0});
    grid(skin,hem,2,n(17,8,4),(u,v)=>cape(.019*u,v,2),{double:true,mat:'fabric',invert:s>0});
    if(near)for(const u of [.004,.239,.673]){
      wire(skin,u<.01?0xa3adbb:0xc2c9d1,Array.from({length:17},(_,i)=>cape(u,i/16,1.4)),1.35,{mat:'fabric'});
    }
    wire(skin,0xa4adba,Array.from({length:24},(_,i)=>cape(i/23,1,0)),2.4,{mat:'fabric'});
  }
}
function vest(k,t){
  const {panel,near,d,pocket,latch,wire}=t;
  k.part('OP06 / plate carrier');
  const f=frame(0,1323,94);
  panel(chest,ink,f,194,257,45,26,{mat:'fabric'});
  panel(chest,blue,offset(f,0,0,38),186,253,12,23,{mat:'fabric'});
  if(d){
    for(let i=-3;i<=3;i++){
      panel(chest,0x40546d,offset(f,0,i*33,50),172,20,5,3,{simple:true,mat:'fabric'});
      if(near)for(const x of [-47,0,47])k.box(chest,ink,f(x,i*33,55),[2,20,1],{r:0});
    }
    wire(chest,0x4c555d,[[0,1456,124],[0,1502,128],[0,1552,131]],4);
    wire(chest,tab,[[-1,1520,135],[-4,1494,138],[4,1494,138],[1,1520,135]],2.4);
    const waist=(x,y)=>{
      const q=clamp((y-1100)/122);
      return {Spine:1-q,Chest:q};
    };
    t.strapping(waist,0x4d5863,[[0,1102,124],[0,1120,131],[0,1142,130],[0,1160,122],[0,1195,103],[0,1218,94]],[1,0,0],10,5);
  }
  pocket(chest,offset(f,0,36,d?52:49),86,109,30,0x757e8a,{clasp:true,edge:0x393f48});
  for(const s of sides){
    // Side release straps are separate from the fabric under the cape.
    if(d){
      t.strapping(chest,ink,[[s*75,1204,116],[s*103,1204,94],[s*135,1204,65],[s*151,1204,25],[s*152,1205,-20],[s*137,1207,-68],[s*73,1210,-119]],[0,-s,0],31,11);
      latch(chest,frame(s*115,1205,83,s*.71),28,33);
    }
  }
  k.part('OP06 / belt');
  pocket(hips,frame(133,1051,76,1),110,136,64,blue,{clasp:true,edge:ink});
  pocket(hips,frame(-141,1058,67,-1.09),58,104,41,blue,{edge:ink});
  if(d)panel(hips,tab,frame(72,1065,121,.19),26,27,11,3,{mat:'fabric'});
}
function packTube(k,t){
  const {grid,wire,near,d,n,rings,panel,latch}=t;
  k.part('OP06 / narrow pack');
  const base=frame(16,1316,-106,PI);
  const packRows=[[-211,4,3],[-204,49,25],[-190,81,43],[-158,94,60],[-80,91,61],[47,94,62],[146,91,53],[196,79,41],[210,43,31],[213,4,3]];
  const at=(u,v,p=0)=>{
    const [y,rx,rz]=interp(packRows,v),a=tau*u,crease=p+sin(PI*v)*(5*sin(v*26+2*cos(a))+3*sin(v*12-3*cos(a)));
    return base((rx+crease)*sn(sin(a),.72),y,59+(rz+crease)*sn(cos(a),.66));
  };
  grid(pack,k.colors.Trousers,n(31,19,10),n(25,13,7),(u,v)=>at(u,v),{wrap:true,mat:'snow'});
  if(d)t.panel(pack,0x374052,offset(base,0,0,-32),157,350,59,38,{mat:'fabric'});
  if(d){
    wire(pack,ink,[[-35,193],[-30,228],[0,247],[29,227],[36,193]].map(([x,y])=>base(x,y,68)),7,{mat:'fabric',n:6,segments:14});
    if(near){
      const zip=[[-64,-152],[-70,-104],[-70,115],[-52,152],[0,159],[52,152],[70,115],[70,-104],[64,-152]];
      wire(pack,0x808996,zip.map(([x,y])=>base(x,y,112)),2.9,{mat:'fabric'});
    }
  }
  // X is negative on the operator's right. Do not mirror the cylinder.
  k.part('OP06 / observation tube R');
  const x=-120,z=-194;
  rings(pack,blue,[[1126,30,30,x,z],[1135,36,36,x,z],[1474,36,36,x,z],[1489,35,35,x,z],[1494,27,27,x,z]],{n:n(22,14,8)});
  for(const y of [1146,1471]){
    k.rod(pack,0x405675,[x,y-20,z],[x,y+20,z],38,{n:22});
    if(near){
      k.rod(pack,ink,[x,y-10,z],[x,y-7,z],39,{n:20});
      for(let i=0;i<9;i++){
        const a=i*tau/9,px=x+38*sin(a),pz=z+38*cos(a);
        k.rod(pack,0x49607e,[px,y+2,pz],[px,y+16,pz],1.8,{n:5});
      }
    }
  }
  for(const y of [1225,1395]){
    k.rod(pack,ink,[x,y-10,z],[x,y+10,z],39.5,{n:18});
    k.box(pack,ink,[x+41,y,z],[21,29,42],{mat:'fabric'});
    if(!d)continue;
    t.strapping(pack,0x39404a,[[-105,y,-224],[-59,y,-231],[13,y,-237],[78,y,-227],[106,y,-205],[109,y,-170],[104,y,-143],[88,y,-124]],[0,1,0],22,13);
    latch(pack,frame(x,y,z-39,PI),36,23);
    latch(pack,frame(-18,y,-234,PI),34,24);
  }
}
function gaiter(k,t,s){
  const {grid,d,n,near,cuff,bootBand,latch,wire}=t;
  const shin='Shin'+side(s),thigh='Thigh'+side(s);
  k.part('OP06 / gaiter'+side(s));
  const levels=[[128,59,82,8],[159,59,78,3],[182,63,77,2],[228,69,82,-6],[278,93,105,-9],[318,82,84,-13],[345,84,86,-14]];
  const snow=(u,v,p=0)=>{
    const [y,rx,rz,cz]=interp(levels,v),a=u*tau;
    const w=sin(8*a+14*v)*3+sin(29*v-3*sin(a))*5+cos(5*a+19*v)*3+p;
    return [s*165+(rx+w)*sin(a),y+3*sin(a*5+v*3),cz+(rz+w)*cos(a)];
  };
  grid(shin,blue,n(29,18,10),n(17,9,5),(a,t)=>snow(a,t),{mat:'fabric',wrap:true,shade:(p,u,v)=>.89+.1*sin(v*31+6*u)});
  bootBand(s,149,36,64,87,9,blue);
  bootBand(s,337,30,90,98,-10,blue);
  if(d){
    latch(shin,frame(s*249,338,5,s*1.35),34,27,0x656b71);
    wire(shin,ink,Array.from({length:10},(_,i)=>snow(s*.21,i/9,2)),2.7,{mat:'fabric'});
    k.part('OP06 / snow cuff'+side(s));
    cuff(s,'SleeveTwist'+side(s),505,49,32,hem,{xshift:8,ry:57});
    if(near)t.panel('SleeveTwist'+side(s),ink,arm(s,505,54,1.22),45,25,6,5,{mat:'fabric'});
    k.part('OP06 / leg pull'+side(s));
    const zipper=(x,y)=>{
      const hip=.31*clamp((y-840)/43);
      return {Hips:hip,[thigh]:1-hip};
    };
    wire(zipper,ink,[[s*121,881,110],[s*157,875,109],[s*180,867,93],[s*199,858,59]],3.8,{mat:'fabric'});
    wire(zipper,tab,[[s*148,878,109],[s*154,845,110],[s*159,823,108],[s*161,847,110],[s*151,877,109]],2.9);
  }
}
export default function build(k){
  const t=specialist(k);
  k.hide('Jacket');
  coldGear(k,t);
  vest(k,t);
  packTube(k,t);
  for(const s of sides){
    mantle(k,t,s);
    gaiter(k,t,s);
  }
}
