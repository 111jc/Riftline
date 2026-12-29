import {buildGlove} from './op-glove.js';
import * as T from 'three';
import {Batch,clamp,PI,HALF,cloth,uniform,rubber,surface,iron,lit,glass} from './op-geometry.js';
import {finish,dress} from './op-finish.js';
import {gearTier,linkTier} from './op-quality.js';
import {viewKit,equipView,gloveChannels,tailorGlove,viewGeometry} from './v4/firstperson.js';
import {leaseSleeves} from './v4/firstperson-sleeves.js';
import {articulateWrist,guideElbow} from './v4/firstperson-wrist.js';

const cotton={...cloth(0x746b56),f:13},fabric=uniform(0x726d59),palm=cloth(0x3d3c34);
const black=rubber(0x1d2224),armour={...rubber(0x343b38),f:14},saddle=rubber(0x403e35);
const seam=cloth(0x998969),ink={...cloth(0xbda776),f:15},nylon=cloth(0x534f44),welt=cloth(0x2c2d2a);
const buckle=iron(0x586164),steel=iron(0x868d8a),orange=cloth(0xc87232),signal=lit(0x85bfae);
const sides=[-1,1],cache=[];
const wrist=new T.Vector3(),goal=new T.Vector3(),yDir=new T.Vector3(),xDir=new T.Vector3(),zDir=new T.Vector3();
const normal=new T.Vector3(),basis=new T.Matrix4();
const face=k=>[0,k*HALF,0];
const rootAnchor=[.019,-.009,.088];

function cuff(g,s){
  g.loft([[-32,0,0,30,26,.6],[-14,0,0,37,32],[5,0,0,40,34],[17,0,0,39,34],[25,0,0,36,33,.62]],cotton,15,.86,.9);
  g.loft([[-10,0,0,39,34,.68],[-7,0,0,41,36],[11,0,0,42,36],[15,0,0,39,35,.71]],black,16,.91);
  g.loft([[12,0,0,35,31,.78],[18,0,0,37,34],[41,0,0,39,35],[72,0,0,45,38],[93,0,0,42,36,.72]],welt,15,.92,1.26);
  g.box(4,2,36,27,18,6,armour,2.75);
  g.box(9,2,40,13,13,3,orange,1.27);
  if(g.tier){
    for(const side of sides)g.seam([[-28,6*side,27],[-17,6*side,32],[0,6*side,37],[17,6*side,32],[28,6*side,27]],seam,.58,4.61);
  }
  if(s===-1){
    g.loft([[25,0,0,41,37],[30,0,0,44,39],[64,0,0,45,40],[67,0,0,43,38]],black,16,.9);
    g.under([0,46,39],[.03,.025,PI],w=>{
      w.box(0,0,-1,54,51,14,black,5);
      w.box(0,0,4.5,53,47,8,buckle,3.3);
      w.box(0,0,7.8,46,41,8.1,black,3.7);
      w.box(0,0,11.5,39,32,2.7,glass(0x132727),1.23);
      if(w.tier)w.screen(0,0,13.16,38,31,surface(0x121b1c,.22,.11,9));
      else{
        w.label(0,4,13.43,34,13,28,signal);
        w.label(0,-8,13.43,22,7,29,signal);
      }
      for(const k of sides){
        w.box(26*k,6,6,5,18,6,black,1.29);
        w.box(29*k,6,6,2,10,4,k>0?steel:orange,.75);
        for(const v of sides){
          w.cyl('z',21*k,18*v,11,2.43,3,steel,9);
          w.cyl('z',21*k,18*v,12.7,1.17,1,black,6);
        }
      }
      w.label(0,18.3,12.1,17,3.5,42,ink);
    });
  }else{
    g.loft([[32,0,0,39,37],[34,0,0,42,39],[60,0,0,44,40],[62,0,0,41,38]],saddle,16,.94);
    g.box(0,48,39,31,23,7,black,2);
    g.label(0,48,42.7,47,13,62,ink);
  }
  g.loft([[66,0,0,41,38,.62],[72,0,0,45,41],[88,0,1,46,45],[98,0,0,48,44,.68],
    [109,0,0,55,47],[124,0,0,57,51],[143,0,0,55,47,.75],[155,0,0,54,46,.7],
    [176,0,0,62,53],[187,0,0,61,56],[202,0,1,59,54,.73],[219,0,0,66,63],
    [241,0,0,64,58],[260,0,0,63,58,.75],[278,0,0,69,64],[310,0,0,66,62,.91],
    [352,0,0,79,72],[394,0,0,77,70],[451,0,0,66,62,.67]],fabric,17,.89,3.5);
  g.loft([[70,0,0,46,43,.74],[73,0,0,48,45],[94,0,0,51,46],[96,0,0,50,44,.73]],cotton,17,.92);
  g.box(0,83,46,42,18,7,armour,1.98);
  g.box(0,83,51,28,10,3.5,nylon,1.32);
  g.box(s*13,83,53,8,10,2.2,orange,.8);
  g.under([0,165,55],[.108,-.12*s,0],q=>q.wrap(54,p=>{
    p.patch(0,1,-7,67,116,19,cotton);
    p.patch(0,0,3,62,108,7,nylon);
    p.patch(6,10,7,39,51,5,saddle);
    p.label(6,12,9.68,74,26,62,ink,[0,0,PI]);
    p.label(6,-5,9.66,27,6.52,33,seam,[0,0,PI]);
    p.patch(-19,0,7,8,91,3,black);
    p.patch(-19,-30,10,9,14,6,buckle);
    p.hose([[-19,-32,12],[-23,-28,18],[-21,-13,16],[-17,-14,15],[-17,-29,16],[-19,-32,12]],1.48,welt,5);
    if(g.tier){
      for(const sign of sides)p.seam([[sign*27,-49,6.83],[sign*27,45,6.83]],seam,.47,4.2);
      for(let i=0;i<18;i++)p.box(-19,35-i*4.23,8.8,5.2,1.2,.84,buckle);
    }
  }));
}
function handData(s,tier,kit){
  const i=Number(s>0),index=kit?kit.cut+'/'+tier+'/'+i:tier*2+i;
  const result={},ds=[];
  if(cache[index])return cache[index];
  if(!kit){
    const sleeve=new Batch(false,tier,true);cuff(sleeve,s);
    result.sleeve=sleeve.bake();
  }
  for(const [name,curl,width,depth] of [['knife',1,36,32],['knife',1,32,32],['fist',1],['guard',0],['guard',1]]){
    const g=new Batch(false,tier,true);
    buildGlove(g,s,name,{curl,width,depth});
    tailorGlove(g,s,kit);
    ds.push(g);
  }
  // Keep one hand mesh, matching topology from open fingers through the
  // closed fist. No mesh pop when the offhand catches a two-handed handle.
  const shape=result.closed=ds[0].bake();
  shape.name=(s<0?'Left ':'Right ')+'tactical glove';
  shape.morphAttributes.position=ds.slice(1).map(b=>new T.Float32BufferAttribute(b.p,3));
  shape.morphAttributes.normal=ds.slice(1).map(b=>new T.Float32BufferAttribute(b.n,3));
  shape.computeBoundingBox();shape.computeBoundingSphere();
  if(kit)gloveChannels(shape);
  return cache[index]=result;
}
function glovesFor(mat,kit){
  if(!kit)return (s,t)=>handData(s,t).closed;
  const get=viewGeometry(mat,'melee/'+kit.cut,
    tier=>sides.map(s=>handData(s,tier,kit).closed));
  return (s,t)=>get(t)[Number(s>0)];
}
export function createHandRig(parent,appearance){
  const mat=finish();
  dress(mat,appearance);
  const kit=viewKit(appearance),sleeves=kit&&leaseSleeves(mat,kit);
  equipView(mat,kit);
  const gloves=glovesFor(mat,kit);
  const partsFor=(s,t)=>kit?{closed:gloves(s,t),sleeve:sleeves(t)[Number(s>0)]}:handData(s,t);
  const limbs=[];
  for(const s of sides){
    const parts=partsFor(s,gearTier());
    const hand=new T.Mesh(parts.closed,mat),arm=new T.Mesh(parts.sleeve,mat);
    hand.name=s<0?'Left glove':'Right glove';
    arm.name=s<0?'Left sleeve':'Right sleeve';
    hand.frustumCulled=arm.frustumCulled=false;
    parent.add(arm,hand);
    limbs.push({arm,hand,s,parts});
  }
  linkTier(mat,tier=>{
    for(const l of limbs){
      l.parts=partsFor(l.s,tier);l.arm.geometry=l.parts.sleeve;l.hand.geometry=l.parts.closed;
    }
  });
  function pose(sign,pos,q,open=false,extension=0,bare=false,curl=.46,thin=0){
    const l=limbs[Number(sign>0)];
    const {hand,arm,s}=l;
    hand.position.copy(pos);hand.quaternion.copy(q);
    const m=hand.morphTargetInfluences,relax=clamp(Number(open)),amount=clamp(curl);
    m[0]=bare?0:thin*(1-relax);m[1]=bare?1-relax:0;
    m[2]=relax*(1-amount);m[3]=relax*amount;
    wrist.fromArray(rootAnchor);
    if(!bare){
      const grip=1-relax;
      wrist.x+=.007*grip;wrist.y-=.037*grip;wrist.z-=.019*grip;
    }
    wrist.x*=s;
    wrist.applyQuaternion(q).add(pos);
    // Anchor each forearm at the actual moving wrist. The elbow remains below
    // the field of view even at full reach, without rotating the sleeve as a card.
    goal.set(s*(.286+.047*extension),-.365+.025*extension,-.054);
    // Shoulder to wrist is not a single straight shaft: keep the elbow
    // outboard and down until the forearm straightens at full extension.
    yDir.subVectors(goal,wrist);
    const d=Math.max(.111,yDir.length());
    yDir.normalize();
    const bend=clamp((.61-d)/.32);
    yDir.x+=s*.23*bend;
    yDir.y-=.16*bend;
    yDir.z=Math.max(.065,yDir.z);yDir.normalize();
    if(kit)guideElbow(yDir,s,hand,null,extension);
    normal.set(s*.51,.94,.21);
    xDir.crossVectors(yDir,normal).normalize();zDir.crossVectors(xDir,yDir).normalize();
    arm.position.copy(wrist);arm.quaternion.setFromRotationMatrix(basis.makeBasis(xDir,yDir,zDir));
    if(kit){
      arm.morphTargetInfluences[0]=Math.max(0,(d+.081-.446)/.216);
      articulateWrist(arm,hand,s);
    }
    else arm.scale.set(.939,Math.max(.79,(d+.081)/.45),.938);
  }
  return {pose,limbs,clock:(time,yaw,speed)=>mat.userData.gear.gearWrist.value.set(time,yaw,speed),dispose(){mat.dispose()}};
}
export function gloveDisplay(appearance){
  const root=new T.Group(),mat=finish();
  dress(mat,appearance);
  const kit=viewKit(appearance),gloves=glovesFor(mat,kit);
  equipView(mat,kit);
  for(const s of sides){
    const glove=new T.Mesh(gloves(s,gearTier()),mat);
    glove.morphTargetInfluences[1]=1;glove.position.set(s*.071,-.01,0);
    glove.rotation.set(1.88,-s*.42,s*.54,'YXZ');
    linkTier(mat,t=>glove.geometry=gloves(s,t));
    root.add(glove);
  }
  root.userData.dispose=()=>{root.removeFromParent();mat.dispose()};
  return root;
}
