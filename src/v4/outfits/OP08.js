// 焊花 · 机动工程. The visor pivots at two separate temple brackets.
// The coiled lead is threaded under the pack's webbing. The wrench and
// pliers have independent mounting frames on the left thigh holster.
import {specialist,sides,side,arm,frame,offset,PI,tau,sin,cos,clamp,mix} from './OP05-08-geometry.js';
const head='Head',chest='Chest',pack='Mount_Back',thigh='Thigh.L';
const yellow=0xd8a03b,ochre=0xac7426,orange=0xe87d4d,dark=0x302e2b,gray=0x504c4a,
  brass=0x968967,silver=0xbebbb2,nylon=0x353336,leather=0x765a42;

function shield(k,t){
  const {d,near,panel,helmet,wire,stud}=t;
  k.part('OP08 / short work helmet');
  const at=helmet(head,0x535152,{rx:99,rz:119,cz:-6,base:1746,top:1859,nose:65,back:-43,edge:dark,wear:0x968673});
  if(d){
    const rear=frame(0,1721,-117,PI);
    panel(head,dark,rear,145,31,13,7,{mat:'fabric'});
    k.rod(head,gray,rear(0,0,9),rear(0,0,26),23,{n:18,mat:'metal'});
    k.rod(head,dark,rear(0,0,22),rear(0,0,29),18,{n:18});
    for(const s of sides){
      for(const u of [.164,.333]){
        const v=u<.2?.17:.24;
        const p=at(s*u,v);
        const n=frame(...p,s*u*tau,-.4);
        k.rod(head,brass,p,n(0,0,2.6),7.5,{mat:'metal'});
        k.rod(head,0x1c1c1e,n(0,0,1.6),n(0,0,3),5.8);
      }
    }
  }
  k.part('OP08 / hinged welding glass');
  const f=frame(0,1872,113,0,.39);
  panel(head,0x28282a,offset(f,0,0,-17),165,63,29,5,{wear:0x716660});
  panel(head,gray,offset(f,0,0,9),155,53,6,4,{mat:'metal'});
  panel(head,0x444843,offset(f,0,0,14),141,43,3,3,{mat:'glass',simple:true});
  if(near){
    for(const a of [-1,1]){
      k.rod(head,dark,f(-74,a*24,18),f(74,a*24,18),2.9,{n:6});
      for(const b of [-1,1])stud(head,f,a*76,b*25,14,2.4);
    }
  }
  for(const s of sides){
    const pivot=frame(s*87,1769,34,s*PI/2);
    const p=pivot(0,0,11),tip=f(s*79,-21,-4);
    k.rod(head,gray,p,tip,9,{n:8,mat:'metal'});
    k.rod(head,dark,pivot(0,0,-4),pivot(0,0,22),18,{n:18});
    if(d){
      k.rod(head,brass,pivot(0,0,21),pivot(0,0,25),14,{n:16,mat:'metal'});
      stud(head,pivot,0,0,26,9,silver);
      wire(head,0x28272a,[[s*84,1770,-30],[s*102,1747,-32],[s*103,1692,-9]],8,{n:7,segments:7});
    }
    if(!d)k.rod(head,dark,pivot(0,0,7),[s*95,1711,-5],11,{n:9});
    k.part('OP08 / hearing protector'+side(s));
    const ear=frame(s*(s<0?93:96),s<0?1694:1688,-8,s*PI/2,0,.06*s);
    k.ell(head,dark,[s*94,1689,-6],[48,99,79],{mat:'leather',n:18});
    panel(head,0x474548,ear,61,76,24,21);
    panel(head,yellow,offset(ear,0,1,21),43,57,9,9,{crown:3,wear:0x9a693a});
    if(near)for(const y of [-17,17])stud(head,ear,12*s,y,30,3.5,brass);
  }
}

function jacket(k,t){
  const {d,n,near,rings,grid,panel,wire,plate,harness,latch,pocket,stud}=t;
  k.part('OP08 / waxed canvas collar');
  const neck=(u,v,p=0)=>{
    const opening=mix(.21,.65,v),a=opening+(tau-2*opening)*u;
    const z=cos(a);
    const fold=clamp(-sin(a)/.58)*clamp(z/.69);
    return [(100+26*v+p)*sin(a),1468+v*(103-42*z)+12*sin(a*3)*v,(105+24*v+p)*z-11-17*fold];
  };
  grid(chest,yellow,n(30,20,10),n(6,4,2),(u,v)=>neck(u,v),{double:true,mat:'fabric',
    shade:(p,u,v)=>.86+.13*sin(PI*v)});
  if(d){
    wire(chest,ochre,Array.from({length:23},(_,i)=>neck(i/22,1)),3.4,{mat:'fabric'});
    if(near)wire(chest,0xebb951,Array.from({length:23},(_,i)=>neck(i/22,.91,1.5)),1.4,{mat:'fabric'});
  }
  k.part('OP08 / vest');
  const soft=(x,y)=>{
    const q=clamp((y-1141)/161);
    return {Chest:q,Spine:1-q};
  };
  const panelFrame=(x,y,z)=>[x,1312+y,126+z-.0019*x*x];
  const vest=[[-131,-155],[131,-155],[133,-40],[88,147],[-88,147],[-133,-40]];
  plate(soft,nylon,offset(panelFrame,0,0,-22),vest,40,{mat:'fabric'});
  plate(soft,gray,panelFrame,vest.map(([x,y])=>[x*.95,y*.97]),23,{mat:'fabric',crown:4});
  // Split front opening of the canvas jacket; the hem ends at the belt.
  rings(soft,0xba812c,[[1076,172,128],[1090,175,130],[1116,169,129],[1140,163,124]],
    {power:.83,mat:'fabric',warp:(x,y,z,a)=>[x,y+5*cos(5*a),z+7]});
  if(d){
    for(const y of [-112,25,121]){
      const h=y===121?124:111,bandX=[-h,-82,-41,0,41,82,h];
      t.strapping(soft,nylon,bandX.map(x=>panelFrame(x,y,33)),[0,-1,0],24,9);
      if(near)for(const a of [-82,-41,0,41,82]){
        wire(soft,0xa78f70,[panelFrame(a,y-10,34),panelFrame(a,y+10,34)],1.15,{mat:'fabric',n:4});
      }
    }
    latch(chest,offset(panelFrame,0,121,32),61,27,0x5b5652);
    k.box(soft,ochre,[4,1121,137],[34,84,7],{mat:'fabric'});
    stud(soft,frame(0,1111,142),0,0,0,6,0x57534b);
  }
  for(const s of sides){
    harness(s,0x3e393b,127,134,42,dark);
    const pad=frame(s*83,1220,131,s*.14);
    panel(soft,nylon,offset(pad,0,0,-23),98,151,26,10,{mat:'fabric'});
    pocket(soft,pad,92,147,27,0x575251,{edge:0x312f31,flap:0,zip:0x92816e,sign:-s});
    const zipper=[[s*37,1489,107],[s*71,1425,139],[s*98,1348,135],[s*129,1233,114],[s*149,1103,98]];
    wire(soft,ochre,zipper,9.5,{mat:'fabric',n:6});
    if(d)wire(soft,0x463e38,zipper.map(([x,y,z])=>[x-6*s,y,z+6]),3,{mat:'metal'});
    const patch=frame(s*149,1166,61,s*1.11,0,s*.19);
    panel(soft,ochre,patch,93,115,11,9,{mat:'fabric'});
    panel(soft,yellow,offset(patch,0,28,10),97,49,8,9,{mat:'fabric'});
    stud(soft,patch,0,21,19,4,brass);
  }
  k.part('OP08 / ruler and pencil');
  const pocketFrame=frame(79,1362,157,.23,0,.07);
  panel(chest,nylon,offset(pocketFrame,0,-15,-29),60,96,29,4,{mat:'fabric'});
  panel(chest,silver,offset(pocketFrame,-11,43,-8),21,125,4,2,{mat:'metal',simple:true});
  k.rod(chest,yellow,pocketFrame(12,-17,-2),pocketFrame(12,73,-2),5,{n:6});
  k.rod(chest,0xe6c78a,pocketFrame(12,73,-2),pocketFrame(12,86,-2),5,{r2:.7,n:6});
  if(near){
    for(let i=0;i<11;i++){
      wire(chest,dark,[pocketFrame(-20,40+i*5,-3),pocketFrame(i%5===0?-9:-15,40+i*5,-3)],.8,{n:4});
    }
  }
  panel(chest,gray,offset(pocketFrame,0,-15,-2),57,94,9,5,{mat:'fabric'});
  if(near)t.seam(chest,0x927a5d,offset(pocketFrame,0,-15,-2),50,86,10,5,1,{mat:'fabric'});
}

function sleeve(k,t,s){
  const {d,panel,cuff}=t;
  const b='UpperArm'+side(s),w='SleeveTwist'+side(s);
  k.part('OP08 / arm patch'+side(s));
  const f=arm(s,133,60,1.17);
  const curve=(x,y,z)=>f(x-s*11,y,z-y*.206-x*x*.005-.046*s*x);
  panel(b,0x82603e,offset(curve,0,0,-14),92,53,18,5,{mat:'fabric'});
  t.grid(b,0x272627,t.n(10,6,4),3,(u,v)=>curve(86*(u-.5),45*(v-.5),5),{mat:'fabric',double:true});
  for(const dx of [-16,16]){
    t.grid(b,0xf8c849,2,t.n(5,3,2),(u,v)=>curve(dx+23*(v-.5)+15*(u-.5),40*(v-.5),5.9),{mat:'fabric',double:true});
  }
  k.part('OP08 / cuff'+side(s));
  cuff(s,w,503,45,42,0xd19736,{xshift:10,ry:54});
  if(d)cuff(s,w,520,46,11,0x855728,{xshift:9,ry:55});
}

function packAssembly(k,t){
  const {d,n,near,panel,wire,stud,latch,seam,strapping}=t;
  k.part('OP08 / canvas pack');
  const back=frame(0,1320,-100,PI);
  const f=(x,y,z)=>back(x,y,z*.77);
  // Rounded canvas perimeter. Both ends turn inward under the binding.
  const levels=[[-214,32,27],[-208,92,50],[-188,123,62],[-160,136,67],[-127,135,71],
    [-93,138,73],[-47,133,75],[36,138,74],[99,133,71],[145,134,68],
    [187,121,62],[205,97,53],[215,61,32],[217,18,16]];
  const profile=near?levels:levels.filter((_,i)=>i%2===0||i===levels.length-1);
  t.rings(pack,0x423e3e,profile.map(([y,x,z])=>[y,x,z,0,66]),{mat:'fabric',power:.46,
    n:n(24,16,9),at:f,warp:(x,y,z,a)=>[x+2*sin(y*.073+a),y+3*sin(y*.02+6*a),z+2*cos(y*.12+5*a)]});
  panel(pack,gray,offset(f,0,0,81),251,404,63,46,{mat:'fabric',edge:.88,crown:4});
  if(d){
    seam(pack,nylon,f,227,375,143,37,3.5,{mat:'fabric'});
    if(near)seam(pack,0x756656,f,218,366,145,37,1.2,{mat:'fabric'});
    wire(pack,nylon,[[-43,202],[-37,226],[0,232],[39,226],[43,202]].map(([x,y])=>f(x,y,66)),8,{n:6,mat:'fabric'});
    for(const y of [-128,-77,-26,25,76])panel(pack,nylon,offset(f,0,y,143),221,23,4,4,{simple:true,mat:'fabric'});
  }
  k.part('OP08 / coiled cable');
  // A continuous four-turn winding. Flattened slightly to sit against the
  // back of the pack, with contact shadows built into the underside color.
  const turns=4,segments=n(112,66,28);
  const lead=Array.from({length:segments+1},(_,i)=>{
    const v=i/segments,a=v*tau*turns;
    const r=mix(76,128,v);
    return f(r*sin(a),37+r*1.06*cos(a),154+1.5*sin(3*a));
  });
  wire(pack,orange,lead,7.4,{n:8,segments,mat:'leather'});
  if(d)for(const r of [77,128]){
    k.rod(pack,0x594133,f(-12,37+r*1.06,154),f(9,37+r*1.06,154),8.5,{n:8});
  }
  k.part('OP08 / compression straps');
  for(const s of sides){
    const flank=[[58,77,146],[64,79,167],[87,84,173],[111,90,171],[125,94,149],[136,96,119],[141,98,79],[133,99,24],[109,99,-5]];
    strapping(pack,0x383436,flank.map(([x,y,z])=>f(s*x,y,z)),[0,-s,0],26,7);
    if(d)latch(pack,frame(s*126,94,153,s*.71,0,0,f),28,29);
  }
  for(const [y,h,z] of [[-37,29,174],[-147,20,150]]){
    const wrap=[[-127,5],[-137,41],[-140,82],[-137,112],[-118,z-19],[-92,z],[0,z],[92,z],[118,z-19],[137,112],[140,82],[137,41],[127,5]];
    strapping(pack,0x3e3838,wrap.map(([x,a])=>f(x,y,a)),[0,-1,0],h,7);
    if(d)for(const s of sides)latch(pack,frame(s*112,y,z-11,s*.48,0,0,f),29,h+3);
  }
  k.part('OP08 / tool box');
  panel(pack,ochre,offset(f,0,-144,139),201,82,50,12);
  panel(pack,yellow,offset(f,0,-143,176),198,73,20,9,{wear:0x976d32});
  if(d){
    panel(pack,0x9b6818,offset(f,0,-132,195),201,6,3,2,{simple:true});
    for(const s of sides){
      panel(pack,yellow,offset(f,s*67,-145,195),23,83,7,5);
      panel(pack,0xf3bf4b,offset(f,s*67,-122,202),28,24,7,4);
      stud(pack,f,s*67,-124,210,3,brass);
    }
  }
  // Central keeper traps the lead and ends on the case.
  const keeper=[[-156,204],[-113,204],[-94,184],[-72,179],[-35,184],[7,164],[59,157],[113,173],[164,174],[190,155],[210,125],[213,84],[203,56]];
  strapping(pack,nylon,keeper.map(([y,z])=>f(0,y,z)),[-1,0,0],25,8);
  if(d)latch(pack,offset(f,0,9,164),34,33);
}

function thighRack(k,t){
  const {near,d,panel,latch,wire,pocket,plate,stud}=t;
  const mount=frame(127,822,87,.35,0,.043);
  const holder=(x,y,z)=>mount(x,y,z*.69);
  k.part('OP08 / tool holster L');
  t.thighBand(1,765,30,dark);
  if(d)latch(thigh,frame(73,764,98,-.32),39,31);
  panel(thigh,leather,offset(holder,0,-24,-14),153,187,40,22,{mat:'leather',crown:6});
  if(near)t.seam(thigh,0x433628,offset(holder,0,-24,-14),143,177,41,17,1.6,{mat:'leather'});
  k.part('OP08 / adjustable wrench');
  const wrench=frame(-43,0,33,0,0,.08,holder);
  panel(thigh,0x513f30,offset(wrench,0,-13,-12),43,46,14,6,{mat:'leather'});
  panel(thigh,silver,wrench,25,155,12,8,{mat:'metal'});
  // Separate open jaws, knurled thumbwheel, recessed shank and hanging eye.
  plate(thigh,silver,offset(wrench,0,86,0),[[-13,-20],[13,-20],[25,5],[-25,8]],13,{mat:'metal'});
  for(const s of sides){
    plate(thigh,0xcecbc3,offset(wrench,0,86,1),[[s*24,4],[s*14,31],[s*8,34],[s*10,3]],12,{mat:'metal'});
  }
  wire(thigh,silver,Array.from({length:14},(_,i)=>wrench(11*sin(i*tau/14),-84+11*cos(i*tau/14),6)),4,{closed:true,n:6,segments:14,mat:'metal'});
  if(d){
    panel(thigh,0x76736e,offset(wrench,0,0,12),11,102,2,4,{mat:'metal'});
    k.rod(thigh,0x615e59,wrench(-10,82,13),wrench(10,82,13),5,{n:8,mat:'metal'});
    if(near)for(const x of [-7,-3,1,5])k.rod(thigh,0xaca9a0,wrench(x,82,13),wrench(x+1.6,82,13),6,{n:7,mat:'metal'});
    panel(thigh,0x44372d,offset(wrench,0,-13,15),49,33,7,5,{mat:'fabric'});
  }
  k.part('OP08 / side cutters');
  const pliers=frame(29,12,39,0,0,-.13,holder);
  for(const s of sides){
    wire(thigh,0xb84032,[[17*s,-19],[16*s,18],[10*s,56],[5*s,61]].map(([x,y])=>pliers(x,y,2)),7.3,{n:8,segments:10});
    plate(thigh,silver,offset(pliers,0,61,0),[[s*12,-5],[s*11,13],[s*3,32],[s*2,0]],8,{mat:'metal'});
  }
  k.rod(thigh,0x96938c,pliers(0,62,-4),pliers(0,62,11),11,{n:12,mat:'metal'});
  stud(thigh,pliers,0,62,11,5);
  pocket(thigh,offset(holder,27,-32,44),65,114,18,0x886d53,{edge:0x493a2d});
}
export default function build(k){
  const t=specialist(k);
  k.tint({Jacket:0x41382f});
  shield(k,t);
  jacket(k,t);
  packAssembly(k,t);
  thighRack(k,t);
  for(const s of sides)sleeve(k,t,s);
}
