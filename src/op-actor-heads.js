import * as T from 'three';
import {Batch,PI,HALF,TAU,cloth,uniform,rubber,iron,surface,lit,glass} from './op-geometry.js';

const sides=[-1,1],front=[0,PI,0],side=k=>[0,k*HALF,0];
const dark=rubber(0x1c2023),seal=rubber(0x131619),black=cloth(0x262b2e),visorRim=rubber(0x373d40);
const steel=iron(0x667177),edge=iron(0x969e9f),blackSteel=iron(0x343d40);
const panel={...rubber(0x3d443b),f:14},strap={...cloth(0x675e4b),f:13};
const jacket=uniform(0x79745e),gold=cloth(0xbca168),white=cloth(0xd2d3c8),light=lit(0x609d97);
const skin=[0x9f7355,0xc29374,0x72422c,0x91634d,0x986a4b,0x93624a].map(a=>surface(a,.72,.02));
const optics=[0x326988,0xb56326,0xb64718,0x27454a,0x356957,0x246771].map(glass);
const identifiers=[0x56bce6,0xf0c379,0xf08b37,0x66cc91,0xbbc67e,0x4fd4c8].map(lit);
const ceramic=[0x615d4c,0x6b7175,0x4d4c44,0x273038,0x494f41,0x37464c].map(c=>surface(c,.57,.37));
const natural=[2,1,4,3,6,5];

export function headStyle(actor,head){return head||natural[actor]||2}
export function visibleFace(actor,head){return [1,2,7].includes(headStyle(actor,head))}

// A curved visor is sampled all the way across the bridge, with a sculpted
// lower edge and an independent seal. This also gives the lens true changing
// normals for the environment reflections in the inspection viewer.
function lensPanel(g,centre,halfWidth,height,depth,radius,m,notch=0,bow=4){
  const count=g.tier?26:16,rows=5,p=[],idx=[];
  for(let j=0;j<=rows;j++){
    const v=j/rows;
    for(let i=0;i<=count;i++){
      const u=i/count*2-1;
      const bevel=1-.052*Math.abs(v*2-1)**4;
      const x=u*halfWidth*bevel;
      const arc=radius-Math.sqrt(Math.max(0,radius*radius-x*x));
      const bridge=Math.max(0,1-Math.abs(u)*3.52)**1.64*notch;
      const y=centre+(v-.5)*(1-.28*Math.abs(u)**5)*height+bridge*(1-v)+3*Math.abs(u);
      const z=depth+arc+bow*((v-.5)*2)**2;
      const k=p.length/3;
      p.push(x,y,z);
      if(i&&j)idx.push(k-count-2,k-1,k-count-1,k-1,k,k-count-1);
    }
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geom.setIndex(idx);geom.computeVertexNormals();
  g.merge(geom,m);
}
function goggles(g,actor,wide=false){
  const depth=wide?-135:-127,width=wide?106:95,height=wide?76:57;
  const radius=wide?144:129;
  lensPanel(g,132,width+4,height+15,depth+4,radius,seal,17);
  lensPanel(g,132,width+2,height+9,depth+1,radius,visorRim,16);
  lensPanel(g,132,width-2,height-2,depth-1,radius,optics[actor],14,6);
  for(const s of sides){
    g.box(s*(width-1),134,-62,15,36,63,dark,4,[0,-s*.32,0]);
    g.box(s*width,134,-76,12,32,12,blackSteel,3,[0,-s*.32,0]);
    g.cyl('x',s*(width+5),137,-73,4,6,edge,8);
    g.hose([[s*12,162,depth+4],[s*53,162,depth+15],[s*76,158,depth+31],[s*(width-1),147,-82]],2.5,seal,6);
    if(g.tier){
      g.hose([[s*9,163,depth+2],[s*50,164,depth+11],[s*73,161,depth+23],[s*(width-3),148,-82]],1.45,steel,6);
      g.box(s*86,149,-92,11,9,10,blackSteel,1.6,[.03,-s*.6,s*.19]);
    }
  }
  g.box(0,113,depth+1,16,16,12,seal,3,[.15,0,0]);
}
function respirator(g,actor,large=false){
  const shell=ceramic[actor],r=large?29:22;
  g.loft([
    [12,0,-72,33,29,.65],[21,0,-82,52,39],[45,0,-87,71,46],
    [74,0,-89,73,50],[89,0,-85,57,48],[111,0,-89,28,42],[120,0,-87,16,36]
  ],shell,16,.76);
  for(const s of sides){
    g.hose([[s*84,132,-44],[s*77,108,-63],[s*74,68,-76],[s*53,31,-91]],7,strap,7);
    g.under([s*55,54,-116],[.1,-s*.59,0],p=>{
      p.cyl('z',0,0,0,r+4,30,seal,14);
      p.cyl('z',0,0,-18,r+2,20,blackSteel,16);
      p.cyl('z',0,0,-30,r,14,large?panel:dark,16);
      p.cyl('z',0,0,-38,r-3,5,seal,14);
      p.ring(0,0,-38,r-3,1.6,steel,16,5);
      for(let i=-3;i<=3;i++){
        const x=i*(r-7)/3;
        p.box(x,0,-41,3,2*Math.sqrt(Math.max(2,(r-5)**2-x*x)),3,visorRim);
      }
      if(g.tier)for(let i=0;i<14;i++){
        const a=i*TAU/14;
        p.box((r+2)*Math.cos(a),(r+2)*Math.sin(a),-23,3,4,14,dark,0,[0,0,a]);
      }
    });
  }
  g.cyl('z',0,62,-135,20,16,dark,14);
  g.cyl('z',0,62,-145,14,7,steel,12);
  g.cyl('z',0,62,-149,11,5,seal,12);
  g.box(0,68,-152,13,2,3,identifiers[actor]);
}
function fabricMask(g,actor,style){
  const mask=actor===1?strap:actor===4?jacket:black;
  g.loft([
    [8,0,-19,52,68,.56],[14,0,-22,59,72],[23,0,-26,67,80],
    [32,0,-23,72,85,.72],[44,0,-27,76,88],[57,0,-29,75,90,.88],
    [78,0,-25,76,94],[90,0,-21,67,96],[111,0,-30,36,86],[116,0,-37,17,77,.65]
  ],mask,17,.79,1.9);
  for(const s of sides){
    const line=[[s*14,104,-116],[s*41,89,-108],[s*64,73,-86],[s*70,39,-59],[s*53,14,-69]];
    g.hose(line,2.68,dark,5);
    if(g.tier)g.seam(line,gold,.6,4.3);
    if(actor===3||actor===0){
      g.under([s*39,64,-110],[.04,-s*.36,s*.13],p=>{
        p.box(0,0,0,35,38,9,seal,4);
        for(let i=0;i<5;i++)p.box(0,-13+6*i,-5.5,24,3,4,visorRim,0,[0,0,s*.12]);
      });
    }
  }
  if(actor===4||style===6){
    g.hose([[-56,31,-80],[-17,41,-112],[23,36,-110],[63,23,-75]],7,strap,8);
  }
}
function earset(g,actor,profile){
  const shell=ceramic[actor];
  for(const s of sides){
    const x=s*(profile===5?117:104);
    g.cyl('x',x*.93,108,2,48,30,dark,14);
    g.box(x,106,1,38,96,76,shell,12);
    g.box(x+s*17,106,1,14,65,54,blackSteel,6);
    g.cyl('x',x+s*23,111,1,16,8,dark,12);
    g.cyl('x',x+s*28,111,1,11,5,steel,10);
    g.cyl('x',x+s*31,111,1,5,3,seal,7);
    g.hose([[x*.88,188,-22],[x+s*11,153,-32],[x+s*24,111,-26],[x+s*29,108,-4]],4.8,blackSteel,6);
    g.box(x+s*21,86,4,6,6,23,identifiers[actor]);
  }
  g.hose([[-123,108,-17],[-134,88,-44],[-114,67,-104],[-79,58,-133],[-39,54,-147]],4,seal,6);
  g.box(-31,54,-148,34,15,18,dark,5);
  if(g.tier)for(let j=0;j<5;j++)g.box(-43+j*5,54,-157,2,10,2,visorRim);
}

function helmet(g,actor,heavy){
  const shell=ceramic[actor],armor=heavy?blackSteel:panel;
  g.loft([
    [112,0,41,92,90,.6],[132,0,28,109,115],[154,0,19,116,138],
    [174,0,11,118,144],[202,0,10,111,134],[233,0,9,98,115],
    [252,0,11,79,97],[269,0,11,51,68],[274,0,12,25,35]
  ],shell,22,.87,1.02);
  g.loft([[153,0,11,115,142,.62],[159,0,8,119,145],[171,0,8,117,143],[174,0,12,114,139,.76]],seal,20,.88);
  g.box(0,201,-128,67,63,16,armor,6,[.29,0,0]);
  g.box(0,203,-141,44,42,22,dark,4,[.29,0,0]);
  g.box(0,201,-152,31,24,6,steel,2);
  g.box(0,201,-156,19,12,4,seal);
  g.box(0,258,53,58,32,63,dark,7);
  g.box(0,271,53,39,12,39,armor,3);
  g.box(0,279,56,26,6,14,identifiers[actor],2);
  for(const s of sides){
    g.box(s*111,184,3,21,38,132,armor,5,[.057,0,0]);
    g.box(s*122,188,7,8,23,105,seal,2);
    for(let j=0;j<6;j++)g.box(s*126,186,-36+j*17,6,17,8,steel);
    g.box(s*61,181,-115,32,10,11,identifiers[actor],0,[0,-s*.53,0]);
    g.hose([[s*25,187,-137],[s*53,223,-104],[s*67,244,-61],[s*71,251,17],[s*58,233,102]],4.2,strap,7);
    g.cyl('z',s*25,218,-138,4.4,6,steel,8);
    if(heavy){
      g.box(s*102,141,-49,27,123,74,shell,9,[.13,-s*.33,s*.08]);
      g.box(s*107,76,-59,29,76,76,armor,7,[.27,-s*.44,s*.17]);
      g.cyl('x',s*125,171,-59,13,12,blackSteel,10);
    }
  }
  g.box(0,205,133,109,56,20,dark,4);
  g.box(0,204,144,84,35,9,strap,3);
  g.label(0,205,150,65,20,33,white);
  if(heavy){
    lensPanel(g,124,112,119,-158,159,seal,9,10);
    lensPanel(g,125,107,103,-162,159,optics[actor],8,11);
    g.hose([[-109,89,-114],[-68,68,-141],[0,67,-153],[68,68,-141],[109,89,-114]],6,blackSteel,8);
    g.box(0,188,-146,99,23,22,armor,4);
    g.box(0,187,-159,62,8,8,light,2);
    g.loft([[18,0,-27,79,97],[27,0,-39,90,111],[45,0,-40,95,115],[53,0,-43,87,109]],armor,14,.76);
    for(let i=-2;i<=2;i++)g.box(i*12,37,-156,6,17,7,seal);
  }
}
function nightVision(g){
  g.box(0,207,-166,48,41,37,blackSteel,4);
  g.cyl('x',0,196,-181,13,76,dark,14);
  g.box(0,184,-182,111,19,27,steel,4);
  for(const s of sides){
    g.tube([s*31,188,-178],[s*38,156,-162],8,blackSteel,10);
    g.cyl('z',s*39,151,-174,30,84,panel,20);
    g.cyl('z',s*39,151,-203,33,29,dark,20);
    g.cyl('z',s*39,151,-219,27,10,blackSteel,20);
    g.lens(s*39,151,-226,22,glass(0x157c66),front);
    g.ring(s*39,151,-226,22,2.3,light,22,5);
    g.ring(s*39,151,-222,28,1.7,steel,22,5);
    for(let j=0;j<14;j++){
      const a=j*TAU/14;
      g.box(s*39+33*Math.cos(a),151+33*Math.sin(a),-204,2.7,4,20,visorRim,0,[0,0,a]);
    }
    g.tube([s*43,197,-165],[s*78,172,-153],6,blackSteel,8);
    g.cyl('z',s*85,167,-139,16,38,seal,10);
    g.cyl('z',s*85,167,-159,11,5,light,10);
  }
}
function cap(g,actor){
  g.loft([
    [153,0,13,98,122,.65],[164,0,8,103,123],[185,0,7,101,119],
    [218,0,9,92,108],[239,0,11,77,96],[253,0,11,50,60],[258,0,11,26,38]
  ],jacket,18,.91,1.25);
  g.ball(0,163,-103,101,8,84,strap,20,5,[-.082,0,0]);
  g.ball(0,168,-103,98,7,81,jacket,20,5,[-.082,0,0]);
  g.box(0,201,-115,74,33,16,dark,4,[.25,0,0]);
  g.label(0,202,-124.5,78,25,62,gold,[.25,PI,0]);
  g.cyl('y',0,258,7,10,8,strap,9);
  for(const s of sides){
    g.hose([[0,257,7],[s*33,247,-59],[s*67,210,-80],[s*78,175,-77]],2.9,strap,5);
    g.box(s*91,197,-14,15,23,39,black,4);
    g.label(s*99,196,-14,33,17,34,white,side(s));
  }
}
function cowl(g,actor){
  g.loft([[127,0,42,111,102],[160,0,16,139,157],[199,0,11,134,163],
    [234,0,10,119,149],[268,0,11,94,113],[288,0,13,52,84],[292,0,11,29,43]],
    jacket,20,.85,4.3);
  g.loft([[-17,0,89,126,79],[42,0,91,141,93],[122,0,73,137,102],[174,0,55,137,114]],jacket,19,.85,5);
  for(const s of sides){
    const curve=[[s*3,174,-143],[s*66,172,-133],[s*99,147,-100],[s*106,104,-78],[s*97,46,-83],[s*72,-6,-96]];
    g.hose(curve,[16,21,23,33,38,42],jacket,11);
    g.hose(curve.map(([x,y,z])=>[x-s*8,y-7,z-11]),5,strap,6);
    g.hose([[s*81,219,-69],[s*108,192,7],[s*119,89,22],[s*108,0,10]], [42,44,49,53],jacket,10);
    for(let i=0;i<9;i++){
      const z=-92+24*i,drop=62+(i*73)%76;
      g.under([s*(134+Math.sin(2*i)*13),149,z],[.028*i,s*.21,s*(i%3-1)*.07],p=>{
        p.plate([[-12,0],[-22,-19],[-10,-drop],[6,-drop-30],[17,-drop*.41],[14,0]],12,i%2?strap:jacket,1.4);
      });
    }
    g.hose([[s*40,236,-111],[s*74,237,-93],[s*113,205,-87],[s*126,147,-102],[s*124,77,-77]],5.32,strap,6);
    for(let i=0;i<5;i++){
      const x=26+i*23,y=262-i*15;
      g.hose([[s*x,y,-88],[s*(x+12),y-27,-122],[s*(x+15),y-53,-142],[s*(x+2),y-62,-132]],[7,13,7,2],i%2?strap:jacket,6);
    }
  }
}
function helmetGeometry(actor,head,tier){
  const g=new Batch(false,tier),style=headStyle(actor,head);
  const slim=actor===1||actor===4,gas=style===4,heavy=style===5;
  const open=visibleFace(actor,head);
  const skull=slim?skin[actor]:black;
  if(!open)g.loft([
    [3,0,5,53,66,.7],[15,0,-12,57,76],[34,0,-14,64,87],[55,0,-12,72,94],
    [78,0,-8,78,101],[108,0,-2,82,107],[134,0,1,84,108],[158,0,3,86,109],
    [190,0,5,85,100],[218,0,6,73,85],[241,0,7,49,63],[249,0,8,23,39]
  ],skull,20,.92,1.46);
  if(slim){
    const hair=actor===1?cloth(0x322621):cloth(0x4d3930);
    for(const s of sides){
      g.hose([[s*47,203,43],[s*66,161,45],[s*63,122,54],[s*42,81,84]], [22,20,17,12],hair,12);
      for(let j=0;j<4;j++){
        const a=j*3;
        g.hose([[s*(34+a),211,-38],[s*(62+a*.47),178,-44],[s*(71+a*.39),147,-45],
          [s*(72+a*.32),116,-39],[s*(69+a*.45),86,-44],[s*(70+a*.18),70-j*3,-53]],
          [7,5.2,4.1,3.3,1.9,.33],hair,8);
      }
    }
    if(style!==6){
      g.ball(0,128,98,68,83,46,hair,14,10);
      g.hose([[0,138,121],[0,112,148],[0,87,171],[14,29,179],[27,-39,173],[43,-86,137]],
        [31,27,42,39,31,13],hair,14);
      g.cyl('z',0,115,146,33,17,dark,13);
      for(let i=-3;i<=3;i++)g.hose([[i*6,105,169],[i*8,69,204],[i*9+14,12,211],[i*7+31,-47,194],[i*4+42,-80,152]],
        [3,4.7,4.2,3.6,1.8],i%2?hair:cloth(0x453831),6);
    }
  }
  if(gas)respirator(g,actor,actor===2);
  else if(!open)fabricMask(g,actor,style);
  if(!heavy&&!open)goggles(g,actor,gas);
  if(style===1)cap(g,actor);
  else if(style===6)cowl(g,actor);
  else if(style!==7)helmet(g,actor,heavy);
  if(style!==6&&style!==7)earset(g,actor,style);
  if(style===7){
    g.ball(-82,97,-2,13,20,11,blackSteel,9,6);
    g.hose([[-81,101,-4],[-88,73,-1],[-78,29,22],[-60,-6,37]],3.7,seal,7);
    g.box(-92,96,-5,5,9,8,identifiers[actor],1);
  }
  if(style===3)nightVision(g);
  return g.bake();
}

// Helmets are independent of the clothing and vest. Eviction is limited to
// entries no live operator is wearing.
const cache=new Map();
export function headModel(actor,head,tier){
  const key=actor*32+headStyle(actor,head)*4+tier;
  let entry=cache.get(key);
  if(!entry){
    entry={geometry:helmetGeometry(actor,head,tier),refs:0};
    cache.set(key,entry);
  }
  entry.refs++;
  return {geometry:entry.geometry,release(){
    entry.refs--;
    if(cache.size>13)for(const [id,item] of cache){
      if(item.refs>0)continue;
      item.geometry.dispose();cache.delete(id);
      if(cache.size<=10)break;
    }
  }};
}
