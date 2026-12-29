import {Batch,HALF,PI,TAU,cloth,uniform,rubber,iron,surface,lit,glass,clamp,smooth} from './op-geometry.js';
import {Tailor,lowerBody} from './op-rig.js';

const sides=[-1,1],front=[0,PI,0],face=s=>[0,s*HALF,0];
const fabric=uniform(0x79745e),web={...cloth(0x5d584d),f:13},plate={...rubber(0x3c4144),f:14};
const patch={...cloth(0xcdad77),f:15},grip=rubber(0x272b2c),fold=cloth(0x272c31),label=cloth(0xd1cdb9);
const gunmetal=iron(0x30383c),steel=iron(0x676e73),nickel=iron(0xa1a6a0),black=rubber(0x171b1d);
const lining=cloth(0x56564d),olive=rubber(0x454b3e),tan=cloth(0x997b57),ice=cloth(0xb8beb9);
const marker=[0x6faec2,0xead9a8,0xc1713d,0x75b395,0x88865c,0x378f90].map(cloth);
const led=lit(0x5ed7d1),warning=cloth(0xce612b),softRed=cloth(0x933d37);
const lace=cloth(0x92836a);

function strapFastener(g,x,y,z,w,m=grip){
  g.box(x,y,z,w,w*.93,15,m,4);
  g.box(x,y,z-8,w*.67,w*.58,6,black,1.5);
  g.box(x,y+1,z-12,w*.48,w*.39,7,web,1);
  g.box(x,y-4,z-16,w*.28,4,3,steel);
}
function shoulderCap(g,s,actor,bodyJoint){
  const heavy=actor===2;
  const special=actor===5;
  const base=heavy?91:81;
  const joint=g.joint,r=heavy?69:61;
  // Render a single sleeve shell, not two closed tubes. The elbow weights
  // span the actual bend, while the inner shoulder blends back into the shirt.
  const sleeveWeight=(x,y,z)=>{
    if(y>1.419){
      const anchor=smooth(clamp((y-1.419)/.105))*smooth(clamp((.272-Math.abs(x))/.095))*.78;
      return [joint,bodyJoint,anchor];
    }
    const mid=joint+3;
    if(y<=1.147)return [joint+1,mid,smooth(clamp((y-1.073)/.074))];
    return [mid,joint,smooth(clamp((y-1.147)/.077))];
  };
  g.skinRegion(s<0?'sleeveL':'sleeveR',sleeveWeight,sleeve=>sleeve.loft([
    [-615,0,0,38,37,.68],[-601,0,0,41,39],[-586,0,0,45,39],
    [-553,0,1,48,43],[-533,0,2,51,45,.85],[-511,0,2,51,48],
    [-493,0,1,56,48],[-466,0,1,57,51,.77],[-445,0,0,r,56],
    [-411,0,2,r+2,58],[-372,0,2,r,60],[-348,0,1,57,57],
    [-319,0,0,58,60],[-284,0,0,60,62,.8],
    [-266,0,-2,67,67],[-251,0,-2,64,65,.76],[-223,0,-2,62,68],[-199,0,-1,69,72],
    [-158,0,0,73,76],[-131,0,0,73,78,.82],[-93,0,-3,base,base+4],
    [-44,0,-4,base+5,base+6],[-11,0,0,base+4,base+7],[28,0,0,base-3,base-2],
    [55,0,0,base-14,base-11],[69,0,0,base-36,base-29],[74,0,0,21,27,.9]
  ],fabric,16,.91,3.7));
  g.hose([[s*66,36,-32],[s*71,-39,-49],[s*63,-105,-44],[s*54,-185,-41]],2.93,web,6);
  g.loft([[-205,0,0,70,74,.72],[-201,0,0,74,77],[-181,0,0,75,80],[-175,0,0,72,77,.75]],web,14,.89);
  const shoulderRadius=heavy?87:77;
  g.under([s*shoulderRadius,-85,-5],[.01,.16*s,.075*s],p=>{
    p.box(-s*5,0,0,36,132,126,web,11);
    p.box(s*14,0,0,14,117,114,plate,6);
    p.box(s*21,3,0,5,92,86,black,2);
    p.box(s*24,0,0,4,82,73,marker[actor]);
    p.label(s*26.4,9,0,134,46,62,fold,face(s));
    p.label(s*26.4,-28,0,57,12,actor===1?37:actor===3?38:33,fold,face(s));
    p.box(s*23,57,-2,6,14,65,grip,2);
    if(p.tier){
      for(const k of sides)p.seam([[s*26.5,-38,k*32],[s*26.5,34,k*32]],lace,.9,6);
      p.seam([[s*26.5,33,-30],[s*26.5,33,30]],lace,.86,6.4);
    }
  });
  if(heavy||special){
    g.ball(0,-13,0,base+8,86,base+15,plate,13,7);
    g.ball(s*13,14,-5,base+8,73,base+7,special?web:gunmetal,13,7);
    g.box(s*(base-26),18,-44,46,59,76,plate,8,[.35,-s*.3,s*.19]);
    g.box(s*(base-28),16,-83,34,10,12,marker[actor],2);
  }
  // The contoured elbow protector is a thin textile backing with a rubber
  // face, following the same three-bone envelope as the sleeve. It is not a
  // rigid ball at the upper arm pivot, so its silhouette follows the bend.
  g.skinRegion(s<0?'elbowPatchL':'elbowPatchR',sleeveWeight,p=>{
    p.ball(0,-315,43,52,59,21,web,12,7);
    p.ball(0,-317,57,40,46,17,plate,11,7);
    if(p.tier&&!p.distant){
      p.hose([[-36,-338,56],[-33,-350,55],[-18,-362,54],[0,-366,54],[18,-362,54],[33,-350,55],[36,-338,56]],1.1,grip,5);
      p.hose([[-36,-292,56],[-32,-280,55],[-17,-268,54],[0,-264,54],[17,-268,54],[32,-280,55],[36,-292,56]],1.1,grip,5);
    }
  });
}
function forearm(g,s,actor){
  const heavy=actor===2,wet=actor===5;
  // The fabric is the contiguous sleeve authored with upper arm geometry.
  g.loft([[-287,0,0,43,40],[-272,0,0,45,42],[-241,0,0,47,45],[-232,0,0,45,42]],grip,13,.94);
  g.loft([[-222,0,0,52,48,.67],[-217,0,0,54,50],[-193,0,0,56,52],[-189,0,0,52,50,.7]],web,13,.92);
  g.box(s*47,-137,0,32,136,82,web,8,[.08,0,-s*.075]);
  g.box(s*58,-138,0,18,121,71,plate,6,[.08,0,-s*.075]);
  if(heavy||wet){
    for(let i=0;i<3;i++)g.box(s*(63+i*3),-184+i*48,-1,20,50,94,i===1?gunmetal:plate,8,[.11,0,-s*.11]);
  }else{
    g.box(66*s,-121,0,6,66,49,grip,2);
    g.label(70*s,-112,0,74,27,62,marker[actor],face(s));
    g.label(70*s,-133,0,39,9,33,lace,face(s));
  }
  if(s<0){
    g.box(-38,-258,-17,16,49,50,black,5,[0,-.27,0]);
    g.box(-46,-258,-19,6,39,41,steel,3,[0,-.27,0]);
    g.box(-50,-258,-20,5,30,36,glass(0x132225),1,[0,-.27,0]);
    g.label(-54,-257,-21,28,13,28,led,face(-1));
  }
  if(g.tier)g.seam([[s*54,-197,-28],[s*58,-141,-39],[s*62,-81,-35]],lace,.93,7.8);
}
function hand(g,s){
  // Both palms are authored in gun space, then positioned by the wrist IK.
  if(s>0){
    g.hose([[2,-4,8],[-6,10,-18],[-10,21,-46],[-17,21,-75],[-22,17,-88]],[37,41,41,36,25],web,11);
    for(let j=0;j<3;j++){
      const y=33-j*20,z=-100+5*j;
      g.hose([[-5,y,z+14],[-15,y,z-8],[-34,y,z-18],[-56,y,z-10],[-65,y,z+9],[-64,y,z+23]],
        [14,13,12,12,11,7],grip,8);
      g.ball(-12,y,z-3,14,11,14,plate,8,5);
    }
    g.hose([[-8,43,-63],[-10,54,-94],[-21,58,-121],[-40,59,-127],[-51,58,-122]],[16,14,12,11,6],grip,9);
    g.hose([[-7,22,-26],[-29,44,-39],[-55,55,-54],[-68,58,-82],[-70,55,-93]],[20,19,15,14,7],web,9);
    g.ball(11,16,-49,16,32,31,plate,10,6);
  }else{
    g.hose([[0,0,7],[10,-1,-17],[27,-6,-38],[50,-3,-62]],[35,38,36,33],web,11);
    for(let j=0;j<4;j++){
      const z=-95+j*23;
      g.hose([[42,-8,z],[64,-15,z],[91,-8,z],[103,11,z],[103,32,z],[96,43,z]],
        [13,12,12,11,11,7],grip,8);
      g.ball(56,-18,z,15,11,12,plate,8,5);
    }
    g.hose([[9,7,-12],[14,27,-30],[21,44,-56],[25,47,-81],[29,44,-100]],[24,21,18,14,7],web,10);
    g.hose([[4,20,-21],[11,37,-43],[17,51,-68]],[9,11,6],grip,8);
  }
}
function shirt(g,actor,hipJoint,abdomenJoint){
  const slim=actor===1||actor===4;
  const chest=slim?177:actor===2?211:197;
  const waist=slim?146:167;
  const bodyJoint=g.joint;
  // The fabric is closed once, from pelvis through the chest. There are no
  // separate caps at the belt, and the weights fade across an abdominal bone.
  g.skinRegion('torso',(x,y,z)=>{
    if(y<=1.08)return [hipJoint,abdomenJoint,smooth(clamp((y-.96)/.12))];
    return [abdomenJoint,bodyJoint,smooth(clamp((y-1.08)/.14))];
  },torso=>torso.loft([
    [-196,0,9,98,102,.66],[-171,0,9,156,119,.8],[-109,0,6,186,129],
    [-58,0,0,183,124],[-24,0,1,177,118],[6,0,3,171,116],
    [49,0,5,waist+4,124],[77,0,4,waist,114,.79],
    [112,0,3,waist-3,117],[141,0,3,waist+7,122,.75],[187,0,3,waist+11,124],
    [245,0,0,chest-12,128],[286,0,-4,chest-3,138],[341,0,-2,chest,136],
    [383,0,-3,chest+3,132],[421,0,0,chest+8,120],[446,0,1,chest+14,106],
    [467,0,-1,chest-28,91],[487,0,-3,103,76],[491,0,-2,87,68]
  ],fabric,19,.82,3.55));
  g.loft([[442,0,-6,75,67],[477,0,-8,70,71],[509,0,-19,69,79],[523,0,-27,67,75],[541,0,-28,58,69]],fold,16,.91,1.1);
  g.loft([[491,0,-16,88,82],[502,0,-21,81,88],[512,0,-23,77,84],[521,0,-26,72,80]],web,17,.89,1.6);
  g.hose([[0,14,-116],[0,92,-121],[0,168,-119],[0,254,-132],[0,326,-139],[0,388,-137],[0,468,-97]],6.2,web,7);
  g.box(0,412,-126,16,27,9,gunmetal,3,[.46,0,0]);
  for(const s of sides){
    const x=79*s;
    g.box(x,297,-122,112,133,29,web,8,[.02,-s*.25,-s*.05]);
    g.box(x,309,-132,103,96,17,fabric,6,[.02,-s*.25,-s*.05]);
    g.box(x,353,-135,112,44,16,web,5,[.09,-s*.25,-s*.05]);
    g.box(x,348,-146,78,19,6,fold,1.8,[0,-s*.25,-s*.05]);
    g.label(x,349,-150,67,14,s<0?33:38,label,[0,PI-s*.25,-s*.05]);
    g.box(x,329,-149,19,15,8,plate,2);
    g.hose([[s*145,41,-55],[s*149,143,-61],[s*166,275,-62],[s*177,373,-62],[s*189,451,-50]],4.2,web,6);
    g.hose([[s*136,440,-87],[s*133,476,-55],[s*141,481,39],[s*136,410,101]],18,plate,8);
    if(g.tier){
      g.seam([[s*135,54,-80],[s*143,156,-80],[s*154,247,-92],[s*161,393,-96]],lining,.93,7.2);
      g.seam([[s*88,81,111],[s*97,214,119],[s*89,369,122]],lining,.87,7.2);
    }
  }
  // Original operator equipment is independent of vest and helmet choice.
  const c=marker[actor];
  if(actor===1||actor===4){
    const scarf=actor===1?ice:fabric;
    g.loft([[398,0,-9,128,112,.7],[413,0,-7,138,129],[437,0,-8,130,131],[453,0,-12,144,136,.79],
      [466,0,-14,136,122],[487,0,-14,124,124],[506,0,-18,112,115],[522,0,-17,105,102]],scarf,18,.83,5.1);
    g.hose([[-97,484,-109],[-126,430,-122],[-133,374,-151],[-115,317,-167]],[30,39,25,10],scarf,10);
    if(actor===4){
      for(let j=0;j<18;j++){
        const a=j/18*TAU,x=172*Math.cos(a),z=111*Math.sin(a);
        const drop=103+Math.sin(j*5.23)*48;
        g.under([x,453,z],[.11,j*.613,Math.cos(j)*.09],p=>{
          p.plate([[-29,10],[-35,-17],[-29,-drop*.53],[-5,-drop],[7,-drop*.57],[33,-32],[29,0]],22,j%3===1?web:fabric,2.8);
        });
      }
    }
  }else if(actor===5){
    g.loft([[433,0,-13,125,113],[451,0,-14,132,121],[481,0,-15,130,118],[506,0,-16,105,106],
      [523,0,-23,92,87]],grip,17,.86);
    g.loft([[482,0,-13,130,117],[488,0,-13,132,118],[502,0,-12,124,113]],steel,18,.83);
    for(const s of sides){
      g.cyl('y',s*67,270,174,52,322,gunmetal,14);
      g.ball(s*67,425,174,52,47,52,marker[actor],10,6);
      g.cyl('y',s*67,478,174,14,34,steel,8);
      g.hose([[s*67,495,174],[s*132,503,108],[s*165,464,-24],[s*151,420,-125],[s*106,395,-155]],12,grip,8);
      for(let j=0;j<3;j++)g.cyl('y',s*67,146+j*121,174,56,19,j===1?c:black,14);
    }
  }else{
    const heavy=actor===2;
    g.loft([[408,0,-3,128,105],[438,0,-6,133,119],[462,0,-11,118,113,.82],[486,0,-19,108,108],
      [507,0,-21,101,89]],heavy?plate:web,16,.85,heavy?1:3.8);
    if(heavy){
      g.box(0,476,-126,99,45,21,gunmetal,6,[.19,0,0]);
      g.label(0,477,-138,63,21,57,c,front);
      g.box(0,283,158,260,308,103,plate,15);
      g.box(0,284,213,229,232,41,black,9);
      for(let i=0;i<6;i++)g.box(0,210+i*29,234,173,14,7,gunmetal,2);
    }
    if(actor===3){
      g.hose([[-138,313,-128],[-153,427,-82],[-184,469,37],[-160,388,122],[-91,269,157]],9,grip,8);
      g.box(-84,282,163,69,211,76,plate,8);
      g.tube([-86,375,176],[-138,642,189],5.3,black,7,3.7);
      g.box(-121,419,-104,48,61,42,black,4);
      g.box(-121,420,-128,36,39,9,glass(0x173037),2);
      g.label(-121,421,-133,27,16,34,led,front);
    }
  }
  if(actor!==5&&actor!==2){
    g.box(0,281,139,237,292,87,web,13);
    g.box(0,270,190,209,227,47,plate,11);
    g.box(0,298,220,117,64,13,grip,4);
    g.label(0,302,228,96,31,38,c);
    for(const s of sides){
      g.box(s*77,281,209,32,271,19,web,5);
      g.box(s*77,194,219,41,54,11,black,4);
      g.box(s*77,192,226,22,32,6,gunmetal);
    }
  }
}

function carrier(g,kind){
  const light=kind===1,heavy=kind>=3,blast=kind===4;
  const h=heavy?431:390,w=heavy?197:light?173:183;
  const z=heavy?-159:-148;
  g.loft([
    [54,0,-2,w-19,124,.67],[68,0,-4,w+3,136],[146,0,-5,w+3,142],
    [256,0,-8,w,146],[333,0,-6,w+3,148],[h-25,0,-3,w-25,135],[h,0,0,125,112,.75]
  ],plate,16,.66,1.7);
  g.loft([[71,0,z,117,22,.72],[86,0,z,156,31],[263,0,z,159,34],[334,0,z,148,35],
    [h-26,0,z+4,122,32],[h-6,0,z+8,91,25]],light?web:plate,15,.51);
  for(const s of sides){
    const x=s*132;
    g.hose([[x,340,-140],[s*130,410,-151],[s*122,464,-89],[s*125,485,-12],[s*123,462,86],[s*118,377,149]],
      [25,30,30,33,34,28],web,9);
    strapFastener(g,x,403,-171,48);
    g.box(s*w,173,2,47,123,179,web,7);
    for(let j=0;j<3;j++)g.box(s*(w+22),128+j*37,3,12,24,166,grip,3);
    g.box(s*117,281,149,64,206,58,web,7);
    if(g.tier)g.seam([[s*118,345,-163],[s*122,397,-177],[s*119,460,-111]],lace,1.3,9);
  }
  if(light){
    g.box(0,275,z-31,239,100,14,web,6);
    g.box(0,295,z-39,172,48,7,grip,2);
    g.label(0,294,z-44,141,33,38,label,front);
    g.box(0,172,z-31,263,48,15,fold,3);
    strapFastener(g,0,172,z-43,54,gunmetal);
    for(const s of sides){
      g.box(s*89,115,z-31,103,51,16,web,3);
      g.box(s*89,117,z-41,72,23,8,grip);
    }
    return;
  }
  if(heavy){
    g.loft([[394,0,-30,146,131,.66],[414,0,-29,164,151],[444,0,-20,166,147],[468,0,-18,149,136],
      [496,0,-20,132,126],[510,0,-18,126,114,.7]],blast?gunmetal:plate,15,.76);
    for(const s of sides){
      g.box(s*192,305,-74,64,164,113,plate,11,[.035,-s*.42,s*.09]);
      g.box(s*214,314,-123,26,86,41,gunmetal,5,[0,-s*.46,0]);
      g.box(s*213,346,-126,28,9,44,patch);
      if(blast){
        g.ball(s*199,430,-24,112,101,130,plate,15,9);
        g.ball(s*214,451,-7,107,87,120,gunmetal,14,9);
        g.box(s*214,426,-117,115,45,25,grip,6,[.09,s*.11,s*.18]);
        g.box(s*214,428,-132,77,18,6,warning,2,[0,s*.11,s*.18]);
      }
    }
    g.box(0,28,-151,196,119,51,plate,12,[-.14,0,0]);
    for(let i=0;i<3;i++)g.box(0,-4+i*31,-180+i*3,148-i*7,16,12,gunmetal,3);
  }
  g.box(0,329,z-35,244,77,21,heavy?gunmetal:web,7);
  g.box(0,339,z-48,153,41,10,grip,3);
  g.label(0,340,z-55,117,30,blast?57:38,label,front);
  for(let j=0;j<5;j++){
    g.box(0,124+32*j,z-35,286,18,13,web,3);
    for(let i=0;i<6;i++)g.box(-112+44*i,124+j*32,z-42,8,18,5,grip);
  }
  if(blast){
    for(let i=0;i<4;i++){
      const y=118+i*47;
      g.box(0,y,z-62,267-i*10,50,37,gunmetal,7,[-.13,0,0]);
      g.box(0,y+12,z-84,241-i*10,9,8,plate,2);
      for(const s of sides)g.cyl('z',s*(115-i*5),y-6,z-81,5,7,steel,8);
    }
    g.box(0,184,z-83,74,94,21,black,6);
    g.label(0,198,z-95,139,54,62,patch,front);
    g.label(0,158,z-95,57,13,33,label,front);
  }else{
    for(let j=0;j<3;j++){
      const x=(j-1)*93;
      g.box(x,165,z-58,85,159,59,web,8);
      g.box(x,225,z-62,76,78,54,grip,4);
      g.box(x,261,z-60,79,12,60,black,2);
      g.box(x,157,z-85,83,75,21,plate,6);
      g.box(x,163,z-96,24,148,11,fold,3);
      strapFastener(g,x,127,z-102,33);
      g.hose([[x-24,226,z-86],[x-17,270,z-80],[x+17,270,z-80],[x+24,226,z-86]],4,web,6);
      if(g.tier)g.seam([[x-33,192,z-98],[x+33,192,z-98]],lace,.83,6.9);
    }
  }
  g.box(-147,315,z-29,49,77,46,grip,6,[.1,.18,.15]);
  for(let j=0;j<4;j++)g.box(-148-j*2,299+j*10,z-53,36,4,6,steel,0,[0,0,.15]);
  g.hose([[-143,346,z-39],[-174,436,-117],[-165,495,28],[-175,452,112],[-154,338,166]],6,black,7);
  g.box(-156,277,145,61,159,65,plate,8);
  g.tube([-154,350,153],[-197,628,187],4.2,black,7,3.1);
}

const shirtCache=[],vestCache=[];
export function operatorRig(actor,tier){
  const key=actor*3+tier;
  if(shirtCache[key])return shirtCache[key];
  const t=lowerBody(new Tailor(false,tier),4);
  const hipJoint=t.nodes.findIndex(n=>n.name==='hip'),abdomenJoint=t.nodes.length;
  t.part('abdomen','hip',[0,1080,0],()=>{});
  const bodyJoint=t.nodes.length;
  t.part('body','hip',[0,1032,0],g=>shirt(g,actor,hipJoint,abdomenJoint));
  t.part('head','body',[0,1553,-37],()=>{});
  t.part('weapon','body',[120,1455,-307],()=>{});
  for(const s of sides){
    const k=s<0?'L':'R';
    t.part('upper'+k,'body',[s*201,1465,0],g=>shoulderCap(g,s,actor,bodyJoint));
    t.part('lower'+k,'body',[s*201,1147,0],g=>forearm(g,s,actor));
    t.part('palm'+k,'body',[s*201,865,0],g=>hand(g,s));
    t.part('elbowBlend'+k,'body',[s*201,1147,0],()=>{});
  }
  return shirtCache[key]=t.complete();
}
export function vestModel(vest,tier){
  if(vest===0)return null;
  const id=vest*3+tier;
  if(vestCache[id])return vestCache[id];
  const g=new Batch(false,tier);
  carrier(g,vest);
  return vestCache[id]=g.bake();
}
