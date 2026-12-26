import * as T from 'three';
import {gearTier,linkTier} from './op-quality.js';
import {dress} from './op-finish.js';
import {Batch, PI, HALF, TAU, rad, vec, surface, tone, rubber, iron, cloth, uniform, lit, glass} from './op-geometry.js';

const glove={...cloth(0x534f46),f:13};
const palm=cloth(0x3a3934);
const leather=rubber(0x302f2a);
const seam=cloth(0x847a60);
const cover={...cloth(0x696451),f:13};
const dark=surface(0x191d20,.51,.28);
const rubber0=rubber(0x222728);
const black=rubber(0x152023);
const strap={...cloth(0x423f32),f:13};
const jacket=uniform(0x77735d);
const steel=iron(0x7c858b);
const brace=iron(0x454a49);
const cyan=lit(0x7bcac9);
const light=lit(0xb0c8ae);
const orange=cloth(0xcc5c31);
const gold={...cloth(0xc9a366),f:15};
const stitch=cloth(0xb1a68a);
const edging=cloth(0x413e31);
const kevlar={...cloth(0x605c48),f:13};
const grip=rubber(0x323432);
const piping=rubber(0x212321);
const sides=[-1,1];

function basis(dir,normal){
  const y=vec(dir).normalize();
  const x=y.clone().cross(vec(normal)).normalize();
  const z=x.clone().cross(y).normalize();
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
}
function chronograph(g){
  // Woven strap across the cuff, raised bezel, stepped buttons and cyan LCD.
  g.loft([
    [28,0,0,40,36,.6],[29,0,0,42,38],[32,0,0,43,38],
    [58,0,0,44,39],[61,0,0,43,38],[62,0,0,41,37,.65]
  ],black,20,.88);
  for(let i=0;i<4;i++)g.ring(0,34+i*6,0,42,1,rubber0,22,5,[HALF,0,0]);
  g.under([0,44,38],[0,0,PI],w=>{
    w.box(0,0,-2,57,54,9,dark,4);
    w.box(0,0,1.5,53,50,8,brace,3);
    w.box(0,0,4.8,49,47,6,rubber0,3);
    w.box(0,0,7,42,35,3,black,1.45);
    w.box(0,0,8.55,39,31,1,glass(0x132325),.47);
    w.label(0,19,8.25,20,5,42,seam);
    if(w.tier){
      w.screen(0,0,9.35,38,30,surface(0x081111,.23,.11,9));
      // Gasket, side guards, two stepped strap hinges and a knurled crown.
      for(const s of sides){
        w.box(0,15.9*s,9.25,39,.85,.8,brace);
        w.box(s*19.67,0,9.24,.82,32,.82,brace);
        w.cyl('x',s*23,0,-1.5,3.9,11,steel,10);
        w.cyl('x',0,s*25,-2.6,3,41,brace,12);
        for(let i=0;i<4;i++)w.box(-12+i*8,s*25,-1,5.3,9,5,rubber0,1.6);
        w.box(15*s,18.9,8.05,5.5,1.3,.76,orange);
        w.box(s*21,0,8.04,1.4,18,.56,dark);
        for(let i=0;i<6;i++)w.box(s*21,-8+i*3.1,8.38,1.5,1,.79,brace);
      }
      w.cyl('x',-28,-1,1.6,4.45,4,brace,14);
      for(let i=0;i<10;i++){
        const k=i*TAU/10;
        w.box(-28,-1+Math.sin(k)*4.3,1.6+Math.cos(k)*4.3,5,1,1.2,steel,0,[-k,0,0]);
      }
    }else{
      w.label(0,2.5,9.3,32,11,28,light);
      w.label(-3,-8,9.3,23,6,29,cyan);
      w.box(-5,11,9.3,24,.78,.35,cyan);
      for(let i=0;i<4;i++)w.box(9+i*2.4,10.5,9.3,1.5,1.8+i,.3,light);
      w.box(13,-8,9.3,3,3,.3,orange);
    }
    for(const s of sides){
      w.box(s*25,7,3,6,15,8,dark,1.4);
      w.box(s*25,-10,3,6,12,8,dark,1.4);
      w.box(s*28,7,3,2,10,4,s<0?orange:steel,.8);
      w.box(s*28,-10,3,2,8,4,steel,.8);
      for(const t of sides){
        w.cyl('z',s*21,t*19,8,2.3,1.1,steel,10);
        w.cyl('z',s*21,t*19,8.8,1.1,.55,dark,6);
      }
    }
    for(let i=0;i<9;i++)w.box(-12+3*i,-20,8.4,1.5,2,.9,dark);
  });
}
function pocket(j,left){
  // The backing disappears beneath the cloth. Everything from the pull cord
  // to the insignia is wrapped about the same forearm radius.
  j.under([0,161,51],[.101,-.09,0],panel=>panel.wrap(54,p=>{
    p.patch(0,0,-3.1,72,121,15.4,edging);
    p.patch(0,0,3.6,68,117,5.4,strap);
    p.patch(0,0,6.8,64,111,4.5,kevlar);
    for(const s of sides){
      p.hose([[s*31,-54,8],[s*31,0,8.4],[s*31,54,8]],1.82,edging,6);
      p.hose([[-30,s*54,8],[0,s*54,8.65],[30,s*54,8]],1.53,edging,6);
      p.seam([[s*28,-51,9.17],[s*28,51,9.17]],seam,.43,4.1);
      p.seam([[-27,s*51,9.19],[27,s*51,9.19]],seam,.4,4);
      p.seam([[-27,s*49,9.18],[27,s*49,9.18]],edging,.39,4);
    }
    p.patch(17,-1,9.7,12,97,1.8,edging);
    p.patch(17,-1,10.56,7.1,95,1.8,piping);
    for(let i=0;i<27;i++){
      const t=i*3.19-43;
      p.box(15.8,t,11.72,2.48,1.34,.96,brace);
      p.box(18.1,t+1.5,11.72,2.48,1.34,.96,brace);
    }
    p.box(17,-32,13,9.3,13,5.2,dark,1.75);
    p.box(17,-33,15.74,4.5,7.6,2.2,brace,.7);
    p.hose([[16,-33,16],[14,-28,18],[11,-13,17],[10,-8,16],[13,-6,15],[15,-11,16],[18,-28,18],[18,-33,16]],1.25,piping,6);
    p.box(12.2,-10,17,6,7.8,3.3,grip,1.4,[0,0,-.18]);
    p.box(12.2,-10,18.8,4.8,1.4,1.1,orange);
    p.patch(-8,-17,9.9,33,51,2.35,edging);
    p.patch(-8,-17,11.43,30.5,47,2.31,left?leather:palm);
    for(const s of sides){
      p.seam([[-8+s*13,-37,12.75],[-8+s*13,3,12.75]],seam,.36,3.7);
      p.seam([[-20,-17+s*21,12.75],[4,-17+s*21,12.75]],seam,.36,3.7);
    }
    p.label(-8,-14,12.97,56,19,62,left?gold:stitch,[0,0,PI]);
    p.label(-8,-28,12.98,21,5,33,seam,[0,0,PI]);
    p.patch(-8,22,10.15,31,22,2.6,strap);
    p.label(-8,24,11.85,27,8,38,stitch,[0,0,PI]);
    p.patch(-8,17,11.76,24,1.21,.63,orange);
    if(p.tier>1){
      p.seam([[-22,12,11.8],[-22,32,11.8]],edging,.45,3.6);
      p.seam([[6,12,11.8],[6,32,11.8]],edging,.45,3.6);
      p.patch(-7,39,9.68,36,4,1.4,edging);
      for(let i=0;i<3;i++)p.box(-17+i*5,39,10.46,2.75,3,.57,seam);
    }
  }));
  // Tailoring seams extend into the elbow folds. The tapes are deliberately
  // staggered rather than placed across a single rigid cylinder.
  for(const s of sides){
    const pts=[[s*36,91,25],[s*38,112,34],[s*43,136,36],[s*39,156,35],
      [s*45,182,39],[s*42,209,41],[s*48,234,43],[s*48,254,42],[s*47,287,42]];
    j.hose(pts,2.62,strap,6);
    j.seam(pts.map(([x,y,z])=>[x+s*1.2,y,z+1.8]),seam,.65,5.25);
  }
  j.under([0,78,44],[0,.17,0],c=>c.wrap(46,p=>{
    p.patch(2,0,.1,53,19,3,strap);
    p.patch(-3,0,2.1,41,15,2.6,cover);
    p.patch(-17,0,4.25,10,12,3,piping);
    p.patch(-17,0,5.89,6,9,1.5,orange);
    for(const s of sides)p.seam([[-7,s*5.3,3.8],[14,s*5.3,3.8]],stitch,.42,3.9);
  }));
}
function sleeve(g,side,origin,dir){
  const left=side<0;
  const up=[side*.32,.89,.32];
  g.under(origin,basis(dir,up),j=>{
    // Glove cuff, closure, exposed undershirt and wrinkled oversleeve.
    j.loft([
      [-34,0,0,29,26,.76],[-8,0,0,37,32],[6,0,0,40,35],[20,0,0,38,34,.83],[23,0,0,34,30,.64]
    ],glove,16,.88,1.1);
    j.loft([
      [-4,0,0,39,35,.65],[-2,0,0,41,36],[14,0,0,41,36],[17,0,0,38,34,.55]
    ],leather,16,.9,.55);
    j.box(21,6,30,27,15,7,cover,2,[0,.52,0]);
    j.box(24,6,33,14,12,4,orange,1,[0,.52,0]);
    j.loft([
      [8,0,0,34,30,.55],[19,0,0,38,33],[28,0,0,41,36],[51,0,0,40,36,.74],
      [68,0,0,42,38],[79,0,0,39,35,.58],[96,0,0,38,35,.46]
    ],rubber0,16,.94,1);
    if(left)chronograph(j);
    j.loft([
      [62,0,0,40,36,.5],[65,0,0,45,41,.79],[69,0,0,48,42],[82,0,0,49,43],
      [88,0,0,46,41,.72],[93,0,0,45,39,.6],[102,0,0,52,46],[116,0,0,56,48],
      [136,2,0,59,51],[149,1,0,56,48,.79],[157,-1,0,53,47,.68],
      [166,-1,0,58,52],[181,0,0,63,57],[199,0,1,61,58,.83],[208,0,0,57,55,.55],
      [225,1,0,65,58],[238,2,0,68,64],[263,0,0,70,62,.9],[288,0,0,67,60,.74],
      [309,0,0,70,63],[360,0,-6,73,68],[425,0,-11,61,62,.7]
    ],jacket,18,.92,3.4);
    j.loft([
      [66,0,0,48,43,.65],[68,0,0,49,45],[88,0,0,50,45],[90,0,0,47,42,.56]
    ],strap,17,.9,.6);
    j.box(8,78,44,41,18,5,cover,1.8,[0,.16,0]);
    j.box(20,78,44,11,14,5,leather,1.4,[0,.28,0]);
    j.box(20,78,46,7,10,3,orange,.95,[0,.28,0]);
    if(j.tier){
      pocket(j,left);
      for(const h of [1,14]){
        const line=[];
        for(let i=0;i<=12;i++){
          const a=-1.18+i*.194;
          line.push([42.2*Math.sin(a),h,36.5*Math.cos(a)]);
        }
        j.seam(line,seam,.58,4.6);
      }
      return;
    }
    // Secured forearm pocket, piping and zipper pull.
    j.under([0,161,51],[.08,-.13,0],p=>{
      p.box(0,0,-8,65,113,27,strap,6);
      p.box(0,0,6,57,107,9,cover,4);
      for(const side of sides){
        p.hose([[side*26,-48,9],[side*26,-12,10],[side*26,43,9]],1.5,strap,5);
        for(let i=0;i<15;i++)p.box(side*24,-45+i*6,10.7,1.25,3.3,1, seam);
      }
      p.box(17,0,11,8,94,3,palm,1.3);
      p.box(17,0,13,2,88,2,leather);
      for(let i=0;i<21;i++)p.box(17,-40+4*i,14,4,1.4,.9,brace);
      p.box(17,-31,14,8,13,5,dark,1.4);
      p.hose([[17,-30,16],[14,-23,20],[10,-9,18],[15,-7,18],[20,-22,19],[18,-30,16]],1.35,leather,5);
      p.box(-7,-16,12,30,44,5,leather,2);
      p.label(-7,-14,15,56,20,62,gold,[0,0,PI]);
      p.label(-7,-28,15,24,5,33,seam,[0,0,PI]);
      p.box(-6,21,10.7,29,18,3,strap,1.4);
      p.label(-6,21,12.4,25,10,39,seam,[0,0,PI]);
    });
  });
}
function support(g){
  // The palm cups the handguard from underneath. The thumb points downrange,
  // with the remaining fingers curled up along its opposite side.
  g.hose([[-68,-44,56],[-53,-42,42],[-40,-43,27],[-28,-46,12],[-20,-45,-9],[-17,-42,-28]],
    [32,37,33,35,30,23],glove,16);
  g.loft([
    [-76,-24,6,16,25,.57],[-70,-23,5,32,41],[-61,-19,0,44,53],[-46,-12,0,46,52],
    [-36,-12,0,42,48,.88],[-28,-21,2,29,44,.74],[-20,-31,9,13,23,.67]
  ],palm,16,.84,1);
  for(let j=0;j<4;j++){
    const z=-37+j*23,short=j===3?9:0;
    const r=j===3?10:11.8;
    g.hose([
      [-18,-53,z],[2,-52,z],[17,-48,z],[29,-42,z],[36,-34,z],[39,-24,z],
      [39,-12,z],[36,-2-short,z],[32,4-short,z],[30,6-short,z]
    ],[r,r+1,r+1,r,r+.7,r,r,r*.91,r*.64,r*.34],glove,10);
    g.hose([[-12,-63,z],[3,-62,z],[20,-58,z],[33,-49,z],[41,-43,z]],
      [5,7.5,8,7,4],leather,7);
    g.hose([[40,-35,z],[46,-28,z],[47,-17,z],[44,-8-short,z]], [4,7.5,6.7,4],leather,7);
    g.hose([[3,-64,z-6],[18,-60,z-6],[31,-53,z-6],[41,-43,z-6]],.8,seam,4);
    g.hose([[22,-56,z-9],[28,-55,z],[23,-55,z+9]],1.15,palm,5);
    g.ball(34,-29,z,11,10,10,cover,8,5);
    if(g.tier){
      g.gusset([[1,-52,z,11],[17,-48,z,11.6],[28,-42,z,11.4],[36,-33,z,11.5],[39,-20,z,11.3]],
        [.58,-.83,.07],1.62,grip,2.85,g.tier>1?seam:null);
    }
  }
  g.hose([
    [-61,-40,49],[-57,-24,39],[-53,-10,28],[-48,4,15],[-43,12,1],
    [-40,14,-13],[-38,14,-26],[-36,12,-39],[-36,11,-46],[-36,10,-51]
  ],[25,26,22,18,15.5,14,13,12,9,4],glove,14);
  g.hose([[-76,-26,39],[-70,-10,31],[-62,4,17],[-55,14,3]], [9,13,12,6],cover,9);
  g.hose([[-65,-2,31],[-57,12,21],[-48,22,10],[-43,26,-3]], [4,6,5,3],leather,7);
  g.hose([[-53,12,-3],[-53,12,-18],[-49,11,-33],[-45,10,-43]], [5,6,5,3],leather,7);
  g.hose([[-48,20,-8],[-46,23,-18],[-44,23,-30],[-41,20,-41]],1.05,seam,5);
  g.hose([[-67,-15,43],[-65,-6,38],[-56,8,27],[-48,17,16],[-45,21,9]],1.3,seam,5);
  g.hose([[-71,-24,46],[-68,-10,43],[-59,4,35],[-51,16,22]], [4,5,5,3],leather,7);
  g.hose([[-54,-26,56],[-47,-12,45],[-40,-1,32],[-36,11,18]],1.4,palm,5);
  g.hose([[-52,-19,53],[-45,-7,42],[-38,4,30]],.88,seam,5);
  for(let i=0;i<3;i++)g.hose([[-54+i*2,12+i,-3-i*6],[-47+i*2,24,-4-i*6],[-37,27,-6-i*6]],1.6,palm,5);
  g.under([-65,-34,24],[.18,-.93,.6],d=>{
    d.box(0,0,0,33,38,11,leather,5);
    d.box(0,0,5,26,30,6,cover,2);
    d.label(0,0,8.5,51,19,62,seam);
  });
  if(g.tier){
    // The visible thumb saddle has two leather panels and a separate flexible
    // joint. Continuous edging follows the angle from metacarpal to fingertip.
    const top=[-.46,.61,.72];
    g.gusset([[-60,-36,46,26],[-56,-26,41,28],[-54,-16,32,25],[-50,-4,22,23],[-46,6,12,20],[-43,12,1,16]],
      top,1.92,leather,2.85,stitch);
    g.gusset([[-59,-33,45,28],[-55,-23,37,31],[-51,-13,31,27],[-49,-6,23,26]],
      top,1.15,grip,1.64,null);
    g.gusset([[-42,13,-2,15.5],[-40,14,-14,14.7],[-38,14,-24,14.1],[-36,12,-36,12.6],[-36,10,-46,9.3]],
      [-.54,.92,.12],1.54,cover,1.84,seam);
    g.hose([[-53,8,-35],[-48,17,-42],[-41,21,-44],[-35,22,-42]],1.07,edging,5);
    g.seam([[-73,-33,64],[-69,-21,59],[-61,-7,49],[-52,5,36],[-45,15,19]],seam,.63,4.25);
    for(let i=0;i<3;i++){
      const e=i*3.3;
      g.hose([[-62+e*.65,5+e,23-e],[-58+e*.52,12+e*.67,25-e],[-48+e*.37,16+e*.73,27-e],[-40,19+e*.45,27-e]],
        1.7,piping,6);
    }
  }
  sleeve(g,-1,[-74,-47,61],[-.57,-.42,.73]);
}
function triggerHand(g){
  g.hose([[41,-124,108],[36,-112,87],[32,-102,70],[31,-99,51],[28,-99,29],[26,-103,15]],
    [32,36,35,35,31,22],glove,16);
  g.loft([
    [-151,32,51,14,25,.6],[-142,31,44,26,33],[-127,33,43,27,44],
    [-101,34,39,23,44],[-77,32,36,23,42],[-63,28,36,21,33],[-56,26,34,14,22,.7]
  ],palm,14,.87,1.3);
  for(let i=0;i<3;i++){
    const y=-91-20*i,z=10+i*5;
    g.hose([[36,y,z+12],[28,y,z-2],[18,y,z-9],[4,y,z-12],[-10,y,z-9],[-20,y,z],[-24,y,z+13],[-23,y,z+22]],
      [13,12,11.5,11.5,11,10.5,10,6],glove,10);
    g.ball(31,y,z-1,13,10,12,cover,9,6);
    g.hose([[29,y,z-11],[17,y,z-18],[3,y,z-19]], [5,7,5],leather,7);
    if(g.tier){
      g.gusset([[0,y,z-12,11.5],[-12,y,z-9,11.4],[-21,y,z+1,11],[-24,y,z+12,10.8],[-23,y,z+20,7]],
        [-.92,.11,-.23],1.48,leather,1.48,seam);
      g.hose([[-29,y-6,z+10],[-34,y,z+11],[-29,y+6,z+10]],.94,piping,5);
    }
  }
  // Index through guard and thumb next to the selector.
  g.hose([[31,-64,17],[30,-60,2],[22,-59,-14],[12,-60,-21],[3,-61,-22],[-6,-60,-20],[-12,-60,-17]],
    [14,13,11.4,10.3,10,9,5],glove,11);
  g.hose([[29,-82,72],[9,-70,71],[-10,-60,61],[-22,-56,48],[-27,-55,30],[-28,-54,17],[-29,-55,9]],
    [23,21,19,15,14,12,6],glove,12);
  g.hose([[-23,-43,47],[-31,-44,32],[-34,-47,16]],[6,8,5],leather,8);
  g.hose([[-18,-52,63],[-29,-49,53],[-36,-48,40],[-39,-48,26]],.92,seam,5);
  g.hose([[14,-61,87],[-7,-50,73],[-25,-45,53],[-36,-43,34],[-39,-47,16]],[6,8,9,8,5],leather,7);
  g.hose([[13,-65,91],[-12,-51,72],[-29,-45,55],[-39,-45,33]],1.1,seam,6);
  g.hose([[7,-78,92],[-17,-68,72],[-35,-61,52],[-40,-58,27]],2,leather,6);
  if(g.tier){
    g.gusset([[28,-83,73,24],[10,-71,71,22],[-8,-61,62,20],[-21,-57,49,17],[-27,-56,35,15.5]],
      [-.48,.69,.7],1.94,leather,3.1,stitch);
    g.gusset([[-27,-55,32,15],[-28,-54,24,13],[-29,-54,16,12.7],[-29,-55,8,6]],
      [-.63,.71,.1],1.55,grip,1.88,seam);
    for(let i=0;i<4;i++)g.hose([[-37-i*.8,-56,37+i*3],[-35,-48,36+i*3],[-28,-42,35+i*3]],1.17,palm,5);
    g.seam([[11,-82,95],[-8,-73,83],[-25,-64,69],[-37,-58,57]],seam,.55,3.7);
  }
  sleeve(g,1,[43,-129,112],[.48,-.58,.65]);
}

const sets=[];
function handGeometry(tier){
  if(!sets[tier]){
    const left=new Batch(false,tier,true),right=new Batch(false,tier,true);
    support(left);triggerHand(right);
    sets[tier]=[left.bake(),right.bake()];
  }
  return sets[tier];
}
export function hands(mat,appearance){
  dress(mat,appearance);
  const cache=handGeometry(gearTier());
  const l=new T.Mesh(cache[0],mat),r=new T.Mesh(cache[1],mat);
  linkTier(mat,t=>{[l.geometry,r.geometry]=handGeometry(t);});
  l.name='Support | field watch';r.name='Trigger | grip';
  return [l,r];
}
