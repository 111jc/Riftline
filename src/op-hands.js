import * as T from 'three';
import {gearTier,linkTier} from './op-quality.js';
import {dress} from './op-finish.js';
import {Batch, PI, HALF, TAU, surface, rubber, iron, cloth, uniform, lit, glass} from './op-geometry.js';
import {buildGlove} from './op-glove.js';
import {viewKit,equipView,gloveChannels,tailorGlove,viewGeometry} from './v4/firstperson.js';
import {leaseSleeves} from './v4/firstperson-sleeves.js';
import {articulateWrist,guideElbow} from './v4/firstperson-wrist.js';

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
function sleeve(g,side){
  const left=side<0;
  g.under([0,0,0],null,j=>{
    // Glove cuff, closure, exposed undershirt and wrinkled oversleeve.
    j.loft([
      [-19,0,0,23,21,.49],[-15,0,0,29,25,.69],[-9,0,0,32,28],[-3,0,0,35,31],
      [3,0,0,38,33],[9,0,0,37,32,.78],[15,0,0,39,34],[23,0,0,35,31,.61]
    ],glove,16,.88,1.1);
    j.loft([
      [0,0,0,37,32,.65],[2,0,0,39,34],[15,0,0,41,35],[18,0,0,38,33,.55]
    ],leather,16,.9,.55);
    j.box(21,6,30,27,15,7,cover,2,[0,.52,0]);
    j.box(24,6,33,14,12,4,orange,1,[0,.52,0]);
    j.loft([
      [8,0,0,34,30,.55],[19,0,0,38,33],[28,0,0,41,36],[51,0,0,40,36,.74],
      [68,0,0,42,38],[79,0,0,39,35,.58],[96,0,0,38,35,.46]
    ],rubber0,16,.94,1);
    if(left)chronograph(j);
    for(let k=0;k<4;k++){
      const y=20+k*2.68;
      j.loft([[y,0,0,40,34,.62],[y+.92,0,0,41,35],[y+1.72,0,0,40.7,34.7,.71]],piping,15,.93);
    }
    j.loft([
      [62,0,0,40,36,.5],[65,0,0,45,41,.79],[69,0,0,48,42],[82,0,0,49,43],
      [88,0,0,46,41,.72],[93,0,0,45,39,.6],[102,0,0,52,46],[116,0,0,56,48],
      [136,2,0,59,51],[149,1,0,56,48,.79],[157,-1,0,53,47,.68],
      [166,-1,0,58,52],[181,0,0,63,57],[199,0,1,61,58,.83],[208,0,0,57,55,.55],
      [225,1,0,65,58],[238,2,0,68,64],[263,0,0,70,62,.9],[288,0,0,67,60,.74],
      [307,1,0,70,63],[328,side*3,0,69,61,.82],
      [340,side*5,-2,62,61,.71],[353,side*4,-4,69,67],[378,side*4,-7,70,66],[425,0,-11,61,62,.7]
    ],jacket,18,.92,3.4);
    j.loft([
      [66,0,0,48,43,.65],[68,0,0,49,45],[88,0,0,50,45],[90,0,0,47,42,.56]
    ],strap,17,.9,.6);
    j.box(8,78,44,41,18,5,cover,1.8,[0,.16,0]);
    j.box(20,78,44,11,14,5,leather,1.4,[0,.28,0]);
    j.box(20,78,46,7,10,3,orange,.95,[0,.28,0]);
    if(j.tier){
      pocket(j,left);
      for(const h of [3,14]){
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
// Keep one wrist-space mesh per hand and geometry tier. Every finger, seam
// and knuckle shares indices across the authored poses. The renderer blends
// positions and normals; no glove swaps or per-frame vertex uploads occur.
const leftPoses=[
  ['support','support'],['open','open',0],['vertical','vertical'],
  ['pistol','pistol'],['pinch','pinch'],
  ['mag','mag',1,39,65],['narrow','mag',1,32,43],['wide','mag',1,45,83],
  ['top','mag',1,41,29],['broad','support',1,60,65],
];
const fieldPoses=[...leftPoses,['slim','support']];
// Close the centre of the grasp around narrow handguards while retaining
// fingertip thickness on the outer sides of the grip.
const slim=x=>x-.010*Math.tanh(x/.021);
const rightPoses=[
  ['trigger','trigger'],['open','open',.14],['pinch','pinch'],['rest','trigger',.86],
  ['vertical','vertical'],['handle','mag',1,33,37],
];
// A palm supporting a horizontal guard is turned by roughly a third-turn
// relative to a magazine grip. Remove that rigid rotation before morphing.
// Otherwise every knuckle would collapse towards the centre at mid-reach.
function palmBasis(up,forward){
  const y=new T.Vector3(...up).normalize();
  const x=new T.Vector3(...forward).cross(y).normalize();
  const z=x.clone().cross(y);
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
}
const holdTurn=palmBasis([0,.05,-1],[1,-.09,-.28]).multiply(palmBasis([0,1,0],[.085,.1,-1]).invert());
const neutralize=holdTurn.clone().invert(),spin=new T.Quaternion(),vertex=new T.Vector3();
function gloveGeometry(side,tier,kit){
  const poses=side<0?(kit?fieldPoses:leftPoses):rightPoses;
  let mesh;
  const positions=[],normals=[],anchors=Object.create(null);
  for(let i=0;i<poses.length;i++){
    const [name,pose,curl=1,width,depth]=poses[i],g=new Batch(false,tier,true);
    const {wrist}=buildGlove(g,side,pose,{curl,width,depth});
    tailorGlove(g,side,kit);
    const a=new T.Vector3().fromArray(wrist).multiplyScalar(.001);
    const under=pose==='support';
    if(name==='broad')a.x*=1.09;
    if(name==='slim')a.x=slim(a.x);
    anchors[name]={index:i-1,at:a,under};
    // All poses rotate about the anatomical joint, not the trigger origin.
    // Offsets of their contact points are blended separately in handPose().
    for(let j=0;j<g.p.length;j+=3){
      vertex.fromArray(g.p,j);
      if(name==='broad')vertex.x*=1.09;
      if(name==='slim'){
        const slope=1-(.010/.021)/Math.cosh(vertex.x/.021)**2;
        g.n[j]/=slope;
        vertex.x=slim(vertex.x);
      }
      vertex.sub(a);
      if(under)vertex.applyQuaternion(neutralize);
      vertex.toArray(g.p,j);
      if(under)vertex.fromArray(g.n,j).normalize().applyQuaternion(neutralize).toArray(g.n,j);
    }
    if(under)a.applyQuaternion(neutralize);
    if(!mesh){mesh=g.bake();continue;}
    if(mesh.attributes.position.count*3!==g.p.length||g.p.length!==g.n.length)
      throw Error('Hand pose topology mismatch '+pose+' tier '+tier);
    const pos=new T.Float32BufferAttribute(g.p,3),normal=new T.Float32BufferAttribute(g.n,3);
    pos.name=normal.name=name;positions.push(pos);normals.push(normal);
  }
  mesh.userData.poses=anchors;
  mesh.morphTargetsRelative=false;
  mesh.morphAttributes.position=positions;mesh.morphAttributes.normal=normals;
  mesh.computeBoundingBox();mesh.computeBoundingSphere();
  return kit?gloveChannels(mesh):mesh;
}
const sets=[];
function elbowTail(g){
  // The visible forearm, watch, cuff and equipment are fixed in length.
  // Only the sleeve beyond the elbow can continue out of the view frustum.
  const p=g.attributes.position,a=new Float32Array(p.count*3);
  for(let j=0;j<p.count;j++)a[3*j+1]=Math.max(0,p.getY(j)-.225);
  g.morphTargetsRelative=true;
  g.morphAttributes.position=[new T.BufferAttribute(a,3)];
  return g;
}
function handGeometry(tier){
  if(!sets[tier]){
    const l=new Batch(false,tier,true),r=new Batch(false,tier,true);
    sleeve(l,-1);sleeve(r,1);
    sets[tier]=[gloveGeometry(-1,tier),gloveGeometry(1,tier),elbowTail(l.bake()),elbowTail(r.bake())];
  }
  return sets[tier];
}
export function hands(mat,appearance){
  dress(mat,appearance);
  const kit=viewKit(appearance),sleeves=kit&&leaseSleeves(mat,kit);
  equipView(mat,kit);
  const gloves=kit&&viewGeometry(mat,'grip/'+kit.cut,tier=>{
    const key=kit.cut+'/'+tier;
    return sets[key]??=[gloveGeometry(-1,tier,kit),gloveGeometry(1,tier,kit)];
  });
  const get=t=>kit?[...gloves(t),...sleeves(t)]:handGeometry(t);
  const cache=get(gearTier());
  const left=new T.Mesh(cache[0],mat),right=new T.Mesh(cache[1],mat);
  const foreL=new T.Mesh(cache[2],mat),foreR=new T.Mesh(cache[3],mat);
  left.add(foreL);right.add(foreR);
  for(const hand of [left,right]){
    hand.userData.contact=new T.Vector3();
    hand.userData.wrist=new T.Vector3();
    hand.userData.elbow=new T.Vector3();
    hand.userData.gripRotation=new T.Quaternion();
    hand.userData.twist=0;
    hand.frustumCulled=false;
  }
  linkTier(mat,t=>{
    [left.geometry,right.geometry,foreL.geometry,foreR.geometry]=get(t);
    // Every tier uses the same ordered pose table, so the current weights
    // and the attached wrist survive a live graphics preset change.
  });
  left.name='Support | field watch';right.name='Trigger | grip';
  foreL.name='Support forearm';foreR.name='Trigger forearm';
  return [left,right];
}
function contribution(hand,name,weight){
  if(weight<1e-7)return;
  const pose=hand.geometry.userData.poses[name];
  if(pose.index>=0)hand.morphTargetInfluences[pose.index]+=weight;
  hand.userData.wrist.addScaledVector(pose.at,weight);
  if(pose.under)hand.userData.palmTurn+=weight;
}

// contact and hand.quaternion are in weapon space. The hand origin is the
// wrist, so the sleeve joint remains exact even while all five digits relax.
export function handPose(hand,contact,base,target=base,weight=0,open=0,pinch=0,twist=0){
  hand.morphTargetInfluences.fill(0);
  const data=hand.userData;
  data.contact.copy(contact);data.twist=twist;
  data.wrist.set(0,0,0);data.palmTurn=0;
  const curled=1-open;
  contribution(hand,base,(1-weight)*(1-pinch)*curled);
  contribution(hand,target,weight*(1-pinch)*curled);
  contribution(hand,'open',open);
  contribution(hand,'pinch',pinch*curled);
  data.gripRotation.copy(hand.quaternion);
  if(data.palmTurn>0)hand.quaternion.multiply(spin.identity().slerp(holdTurn,data.palmTurn));
  hand.position.copy(data.wrist).applyQuaternion(hand.quaternion).add(contact);
}

// Analytic two-bone reach in camera coordinates. The wrist is constrained by
// the object in the hand. Elbow placement is computed from shoulder distance,
// a left/right pole and a soft reach limit so a nearly straight arm never pops.
const wrist=new T.Vector3(),axis=new T.Vector3(),pole=new T.Vector3();
const up=new T.Vector3(),xAxis=new T.Vector3(),zAxis=new T.Vector3(),joint=new T.Vector3();
const basisMatrix=new T.Matrix4(),invHand=new T.Quaternion(),roll=new T.Quaternion();
const lengthAxis=new T.Vector3(0,1,0);
export function aimForearm(root,hand,side,effort=0){
  const cuff=hand.children[0],left=side<0;
  wrist.copy(hand.position).applyQuaternion(root.quaternion).add(root.position);
  joint.set(side*(left?.185:.166),-.207,.036);
  axis.subVectors(joint,wrist);
  const d=Math.max(.001,axis.length());
  axis.multiplyScalar(1/d);
  pole.set(side*(left?.62:.72),-1,.04);
  pole.addScaledVector(axis,-pole.dot(axis));
  if(pole.lengthSq()<.00001)pole.set(0,0,1);
  pole.normalize();
  const reach=Math.min(d,.556),fore=.27,upper=.312;
  const axial=Math.max(.16,Math.min(.948,(fore*fore-upper*upper+reach*reach)/(2*fore*reach)));
  axis.multiplyScalar(axial).addScaledVector(pole,Math.sqrt(1-axial*axial));
  // In a close reload the hand can be below the shoulder and close to the
  // lens. Keep the elbow outboard instead of swinging the sleeve up the screen.
  axis.y=Math.min(-.16-.062*effort,axis.y);
  axis.x=side*Math.max(.105,axis.x*side);
  axis.z=Math.max(.087,axis.z);
  axis.normalize();
  if(hand.material.userData.viewKit)guideElbow(axis,side,hand,root,effort);
  hand.userData.elbow.copy(wrist).addScaledVector(axis,fore);
  const below=(wrist.y-.67*wrist.z+.132)/(.67*axis.z-axis.y);
  const aside=(-side*wrist.x-1.6*wrist.z+.143)/(side*axis.x+1.6*axis.z);
  cuff.morphTargetInfluences[0]=Math.max(0,Math.min(3.2,(Math.min(below,aside)-.41)/.2));
  invHand.multiplyQuaternions(root.quaternion,hand.quaternion);
  up.set(side*.29,.87,.31).applyQuaternion(hand.userData.gripRotation).applyQuaternion(root.quaternion);
  up.lerp(joint.set(side*.21,.83,.41),.52+effort*.13);
  xAxis.crossVectors(axis,up).normalize();
  zAxis.crossVectors(xAxis,axis).normalize();
  basisMatrix.makeBasis(xAxis,axis,zAxis);
  cuff.quaternion.setFromRotationMatrix(basisMatrix).premultiply(invHand.invert());
  roll.setFromAxisAngle(lengthAxis,hand.userData.twist);
  cuff.quaternion.multiply(roll);
  articulateWrist(cuff,hand,side);
}
