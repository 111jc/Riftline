import * as T from 'three';
import {Batch, HALF, PI, clamp, smooth, ramp, iron, cloth, rubber, surface, uniform, tone} from './op-geometry.js';
import {finish,dress} from './op-finish.js';
import {gearTier,linkTier} from './op-quality.js';
import {viewKit,equipView} from './v4/firstperson.js';
import {legwear,settleLegwear} from './v4/firstperson-legs.js';

const bootSole=rubber(0x26292a),bootUpper=cloth(0x514d3f),bootToe=rubber(0x373834);
const stitch=cloth(0x958972),edge=cloth(0x776b55),web=cloth(0x403d34),buck=iron(0x565954);
const patch=cloth(0xd37a43),elastic=rubber(0x2a302f),hook=iron(0x383e40);
const sides=[-1,1],rot=[0,PI,0];
const hips=990,knee=545,heel=112;
const thigh=(hips-knee)/1000,shin=(knee-heel)/1000;

// Shared bind pose. Each rigid piece is painted into one joint; seams overlap
// beneath the fabric folds and straps. The entire operator costs one draw call.
export class Tailor {
  constructor(distant=false,tier=0){
    this.mesh=new Batch(distant,tier);this.nodes=[];
  }
  part(name,parent,origin,shape){
    const id=this.nodes.length;
    this.nodes.push({name,parent,origin});
    this.mesh.bone(id,origin,shape);
    return this;
  }
  complete(){
    const geometry=this.mesh.bake();
    return {geometry,nodes:this.nodes};
  }
}
export function createRig(scene,spec,player=false){
  const root=new T.Group(),mat=finish(0,true),mesh=new T.SkinnedMesh(spec.geometry,mat);
  const bones={},bind={},array=[];
  for(const {name,parent,origin} of spec.nodes){
    const b=new T.Bone();b.name=name;
    const relative=parent?bind[parent]:[0,0,0];
    b.position.set((origin[0]-relative[0])*.001,(origin[1]-relative[1])*.001,(origin[2]-relative[2])*.001);
    (parent?bones[parent]:mesh).add(b);
    bones[name]=b;bind[name]=origin;array.push(b);
  }
  const skeleton=new T.Skeleton(array);
  mesh.bind(skeleton);
  mesh.receiveShadow=true;
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.78,-.06),player?1.24:1.58);
  root.add(mesh);scene.add(root);
  return {root,mesh,bones,mat,dispose(){
    root.removeFromParent();mat.dispose();skeleton.dispose();
  }};
}

export const bodyColors=[
  [0x796f56,0x53513f,0x454838,0x303638],
  [0x4f5550,0x383d38,0x33383b,0x4e585b],
  [0x757e7d,0x50595b,0x474e4f,0x303739],
  [0x79745e,0x57533d,0x3d443b,0x323633]
].map(([u,a,p,s])=>({fabric:uniform(u),webbing:cloth(a),plate:rubber(p),hard:surface(s,.56,.3)}));

function boot(g,side,player,c){
  const n=player?18:10;
  g.loft([
    [-111,0,-53,52,132,.4],[-104,side*2,-54,57,138,.75],[-87,side*3,-55,59,139],
    [-80,side*4,-55,57,137,.72],[-76,side*4,-54,54,135]
  ],bootSole,n,.68);
  g.loft([
    [-85,side*4,-54,56,136,.6],[-74,side*4,-54,57,136],[-53,side*4,-54,57,132],
    [-39,side*3,-45,55,118],[-27,side*2,-28,53,99],[2,0,-6,51,76],
    [42,0,4,54,65,.83],[81,0,4,57,66],[105,0,3,60,69,.69],[110,0,3,48,60,.46]
  ],bootUpper,n,.84,player?1.8:1);
  g.loft([
    [-81,side*3,-126,56,66,.58],[-64,side*4,-130,57,67],[-51,side*4,-133,55,62],
    [-42,side*4,-128,51,57],[-35,side*3,-118,45,45],[-34,side*2,-109,41,38]
  ],bootToe,n,.74);
  g.loft([
    [56,0,5,57,65,.69],[62,0,5,60,69],[81,0,6,60,70],[89,0,6,56,64,.7]
  ],web,n,.92);
  g.hose([[0,65,-46],[0,14,-63],[0,-12,-89],[0,-28,-125]],player?[23,25,23,19]:19,web,player?8:5);
  for(let i=0;i<(player?6:4);i++){
    const y=-25+i*(player?14:20),z=-103+Math.min(43,i*(player?15:20));
    const h=player?11:16;
    for(const s of sides){
      const l=[s*26,y,z],r=[-s*26,y+h,Math.min(-63,z+13)];
      g.tube(l,r,player?2.6:3.8,bootSole,player?6:4);
      if(player)g.cyl('z',l[0],y,z,4,5,hook,7);
    }
  }
  if(player){
    for(const s of sides){
      g.hose([[s*51,-74,24],[s*55,-36,18],[s*51,13,8],[s*55,58,-11]],4,edge,6);
      g.hose([[s*43,-43,-143],[s*35,-38,-153],[s*18,-39,-171],[0,-39,-175]],1.45,stitch,5);
      for(let i=0;i<9;i++)g.box(54*s,-98,-145+i*23,12,18,14,bootToe,2);
    }
    g.box(0,58,-66,37,15,4,bootToe,1.5);
    g.label(0,58,-69,31,11,42,stitch,rot);
  }
  if(g.tier){
    // The toe and eye stays remain visible through the low-angle view from a
    // standing operator. Raised laces cross over the tongue, not through it.
    for(const s of sides){
      g.seam([[s*47,-71,-153],[s*38,-52,-163],[s*19,-45,-175],[0,-46,-181]],stitch,1.05,7);
      g.hose([[s*50,-66,-90],[s*42,-29,-108],[s*32,-4,-100],[s*30,35,-69],[s*37,62,-54]],
        [5,6,6,6,4],web,5);
      g.seam([[s*49,-48,-98],[s*38,-23,-111],[s*28,7,-92],[s*28,44,-70]],stitch,.95,6.7);
    }
    for(let i=0;i<(player?5:3);i++){
      const y=-25+i*16,z=-121+Math.min(49,i*15);
      for(const s of sides){
        g.tube([s*27,y,z],[-s*26,y+14,Math.min(-74,z+13)],2.9,bootSole,6);
        g.cyl('z',s*27,y,z,4.7,6,buck,8);
      }
    }
    g.box(0,-40,-146,24,4,9,web,.9,[.18,0,0]);
    g.box(0,-37,-146,12,2,4,edge,0,[.18,0,0]);
  }
}
function pants(g,s,player,c,soft=false,hinge=false){
  const n=player?16:9;
  if(soft){
    const joint=g.joint;
    g.skinRegion(s<0?'trouserL':'trouserR',(x,y,z)=>{
      if(y>.938)return [joint,0,.82*smooth(clamp((y-.938)/.09))];
      // In the full operator use a knee halfway rotation: each half of
      // the fabric bend has only half the angular change, preserving volume.
      if(hinge){
        const mid=joint+3;
        if(y<=.545)return [joint+1,mid,smooth(clamp((y-.48)/.065))];
        return [mid,joint,smooth(clamp((y-.545)/.09))];
      }
      return [joint,joint+1,1-smooth(clamp((y-.49)/.145))];
    },cloth=>cloth.loft([
      [-830,0,6,49,56,.63],[-813,0,4,60,64],[-796,0,6,60,68],
      [-781,0,0,55,62,.73],[-762,0,0,60,64],[-730,0,1,63,72],
      [-694,0,6,60,70,.7],[-653,0,6,66,73],[-619,0,13,72,77],
      [-574,0,12,74,81],[-543,0,6,69,75,.8],[-490,0,3,71,73],
      [-464,0,1,72,75],[-445,0,2,73,80],[-421,0,3,76,83],
      [-379,s*2,6,75,89,.7],[-343,s*2,6,80,93],[-290,s*3,6,83,99],
      [-238,0,4,87,103,.86],[-145,0,0,94,114],[-79,0,-2,98,123],
      [-18,-s*3,2,101,125,.84],[35,-s*5,2,86,102,.7]
    ],c.fabric,16,.92,3.6));
  }else g.loft([
    [-485,0,0,60,63,.59],[-463,0,0,70,77],[-435,0,3,73,83],[-379,s*2,6,75,89,.7],
    [-343,s*2,6,80,93],[-290,s*3,6,83,99],[-238,0,4,87,103,.86],
    [-145,0,0,94,114],[-79,0,-2,98,123],[-18,-s*3,2,101,125,.84],[35,-s*5,2,86,102,.7]
  ],c.fabric,n,.92,player?4.6:3.2);
  // Cargo pocket and adjustable thigh straps.
  g.box(s*79,-219,0,51,177,141,c.webbing,player?12:8,[.07,0,0]);
  g.box(s*96,-161,-1,28,59,148,c.plate,9,[.07,0,0]);
  g.box(s*108,-188,-3,11,44,31,web,player?4:0);
  g.loft([
    [-370,s*2,2,80,94,.68],[-363,s*2,2,82,96],[-336,s*2,2,83,97],[-332,s*2,2,77,93,.73]
  ],elastic,n,.83);
  if(player){
    g.hose([[s*63,-331,-58],[s*67,-201,-67],[s*69,-138,-83],[s*73,-82,-90]],2.8,edge,6);
    g.hose([[s*31,-330,-93],[s*33,-220,-108],[s*36,-155,-111]],1.55,stitch,5);
    g.box(s*53,-351,-72,42,24,18,elastic,3,[0,-s*.58,0]);
    g.box(s*54,-351,-82,32,16,5,buck,2,[0,-s*.58,0]);
    if(s===1){
      g.box(110,-198,-32,66,176,105,bootSole,9,[-.15,0,0]);
      g.box(110,-111,-10,49,111,66,hook,4,[-.27,0,0]);
      g.box(115,-74,29,48,101,46,elastic,6,[.92,0,0]);
      for(let j=0;j<5;j++)g.box(115,-98+j*10,9+j*8,52,6,42,hook,2,[.83,0,0]);
      g.box(122,-135,-8,58,34,82,c.webbing,5);
    }else{
      g.box(-93,-192,-44,53,149,83,c.webbing,8);
      g.box(-93,-142,-53,56,59,84,c.plate,7);
      g.box(-93,-165,-95,25,23,7,web,2);
    }
  }
}
function leg(g,s,player,c,soft=false){
  const n=player?15:10;
  if(!soft)g.loft([
    [-385,0,6,49,56,.63],[-368,0,4,60,64],[-351,0,0,61,68],[-336,0,0,55,62,.73],
    [-317,0,0,60,67],[-285,0,1,63,72],[-249,0,6,60,70,.7],[-208,0,9,66,73],
    [-174,0,13,72,77],[-129,0,12,74,81],[-98,0,6,69,75,.8],[-45,0,3,71,73],
    [-10,0,3,72,74],[34,0,1,66,71,.72]
  ],c.fabric,n,.91,player?4.8:3.6);
  g.loft([
    [-131,0,8,73,83,.63],[-125,0,8,76,86],[-100,0,8,74,83],[-95,0,8,69,77,.74]
  ],elastic,n,.93);
  g.loft([
    [-112,0,-57,39,26,.68],[-95,0,-64,51,29],[-51,0,-68,61,32],[-11,0,-69,68,36],
    [27,0,-65,66,35],[52,0,-58,52,29],[65,0,-49,34,22]
  ],c.plate,n,.67);
  g.loft([
    [-83,0,-81,32,16,.66],[-64,0,-85,47,21],[-12,0,-87,56,24],
    [19,0,-87,55,23],[34,0,-81,44,21],[41,0,-76,34,17,.78]
  ],c.hard,n,.65);
  for(let j=0;j<3;j++)g.box(0,-46+26*j,-108,68,7,8,elastic,player?3:0);
  if(player){
    for(const side of sides){
      g.cyl('z',side*42,17,-99,5,8,buck,8);
      g.cyl('z',side*39,-53,-99,4,7,elastic,8);
    }
    g.box(0,28,-105,28,8,4,hook,1.5);
    g.label(0,28,-108,24,5,50,stitch,rot);
  }
  if(g.tier){
    for(const side of sides){
      g.hose([[side*36,34,-90],[side*55,10,-82],[side*56,-43,-83],[side*37,-89,-76]],2.65,web,5);
      g.seam([[side*31,44,-85],[side*57,24,-76],[side*63,-27,-72],[side*48,-84,-73]],edge,.87,7.4);
    }
    g.hose([[-38,48,-74],[-21,53,-84],[0,54,-86],[21,53,-84],[38,48,-74]],2.3,elastic,6);
  }
}

export function lowerBody(tailor,variant=3,unarmoured=false,continuous=false){
  const player=variant===3,hinge=variant===4,soft=hinge||continuous;
  const c=variant>=3?{...bodyColors[3],webbing:{...bodyColors[3].webbing,f:13},plate:{...bodyColors[3].plate,f:14}}:bodyColors[variant];
  tailor.part('hip',null,[0,hips,0],g=>{
    // Full-body operators have a single connected torso/pelvis fabric shell.
    if(!soft)g.loft([
      [-154,0,9,98,102,.66],[-129,0,9,156,119,.8],[-67,0,6,186,129],
      [-16,0,0,183,124],[24,0,0,176,117],[62,0,3,167,112,.76]
    ],c.fabric,player?18:12,.75,2.2);
    g.loft([
      [4,0,0,185,128,.7],[7,0,0,189,131],[54,0,0,184,127],[58,0,0,176,122,.75]
    ],c.plate,player?18:12,.85);
    g.box(0,31,-132,71,47,14,elastic,4);
    g.box(0,31,-141,48,29,9,buck,3);
    g.label(0,31,-146,54,20,62,stitch,rot);
    for(const s of sides){
      g.box(s*123,28,-104,81,84,58,c.webbing,8,[0,-s*.51,0]);
      g.box(s*133,49,-117,86,43,45,c.plate,5,[0,-s*.51,0]);
      g.box(s*144,24,-137,26,24,9,elastic,0,[0,-s*.51,0]);
      g.box(s*179,5,42,52,130,87,c.plate,8);
    }
  if(player){
      // The operator's chest continues below the camera frame. This avoids an
      // exposed waist cap when the camera leans forward to inspect the boots.
      g.loft([
        [43,0,0,171,111,.54],[68,0,0,181,121],[94,0,7,177,116,.87],[117,0,13,184,119],
        [151,0,20,177,110,.64],[191,0,24,188,116],[286,0,34,202,136],[425,0,50,207,141],
      ],c.fabric,18,.84,3);
      if(unarmoured)return;
      g.loft([
        [103,0,17,181,132,.65],[110,0,17,189,139],[171,0,22,195,145],[284,0,32,216,146],
        [392,0,58,205,145],[451,0,63,186,135]
      ],c.plate,18,.65);
      for(const s of sides){
        g.box(s*53,185,-131,94,142,76,c.webbing,9,[-.13,0,0]);
        g.box(s*53,137,-161,97,58,26,web,6,[-.13,0,0]);
        g.box(s*53,153,-177,24,84,9,elastic,4);
        g.box(s*53,134,-183,35,31,8,hook,3);
        g.box(s*53,132,-188,20,16,6,buck,2);
        g.box(s*53,224,-143,80,76,59,bootSole,6,[-.1,0,0]);
        g.box(s*53,261,-147,86,15,66,hook,3);
        g.box(s*53,270,-147,69,6,54,elastic,2);
        g.box(s*148,218,-68,49,211,143,web,9,[.03,-s*.41,0]);
        g.box(s*166,193,-94,47,85,89,c.webbing,5,[.03,-s*.41,0]);
        if(g.tier){
          const x=s*53;
          // Rubber pull loops, matched mag identifiers and serrated base plates.
          g.hose([[x-29,269,-154],[x-24,285,-151],[x-16,291,-151],[x+16,291,-151],[x+24,285,-151],[x+29,269,-154]],
            [6,5,5,5,5,6],bootSole,8);
          g.box(x,291,-151,31,11,13,elastic,3);
          for(let i=-2;i<=2;i++)g.box(x+i*5,297,-151,2,2,10,hook);
          for(let i=-2;i<=2;i++)g.box(x+i*12,274,-136,4.1,3,11,hook);
          g.box(x,274,-165,51,3,15,web,1);
          g.label(x,276,-165,43,10,s<0?56:11,stitch,[-HALF,0,0]);
          g.box(x+s*32,271,-142,8,5,40,s<0?patch:edge,1);
          g.box(s*148,312,-68,45,29,102,c.plate,6,[.03,-s*.41,0]);
          g.box(s*148,321,-68,35,21,73,web,4,[.03,-s*.41,0]);
          g.box(s*148,333,-68,29,6,27,hook,2);
          g.box(s*148,337,-68,15,3,12,buck,1);
          g.seam([[s*120,293,-127],[s*120,222,-140],[s*119,143,-148]],edge,.9,7.7);
          g.seam([[s*72,245,-173],[s*72,187,-177],[s*72,113,-175]],stitch,.88,6.1);
          // Webbing and a radio clip crossing the upper side of the carrier.
          g.box(s*99,312,-94,27,147,27,web,5,[.24,-s*.23,0]);
          g.box(s*98,354,-93,43,43,20,hook,4,[.24,-s*.23,0]);
          g.box(s*98,355,-106,28,24,9,c.webbing,2,[.24,-s*.23,0]);
        }
      }
    }
  });
  for(const s of sides){
    const id=s<0?'L':'R';
    tailor.part('leg'+id,'hip',[s*104,hips,0],g=>pants(g,s,player,c,soft,hinge));
    tailor.part('shin'+id,'leg'+id,[s*104,knee,0],g=>leg(g,s,player,c,soft));
    tailor.part('boot'+id,'shin'+id,[s*104,heel,0],g=>boot(g,s,player,c));
    if(hinge)tailor.part('kneeBlend'+id,'leg'+id,[s*104,knee,0],()=>{});
  }
  return tailor;
}

// Solve a two-link leg per foot. The sole stays planted through the support half
// of a step; only the airborne foot lifts, with the knee always folding forward.
export function plant(bones,s,height,forward,lateral,lift,toe=0,yaw=0){
  const id=s<0?'L':'R';
  const v=height-heel*.001-lift;
  const bend=Math.atan2(lateral,v);
  const down=Math.hypot(v,lateral);
  const d=Math.min(thigh+shin-.0001,Math.hypot(down,forward));
  const angle=Math.acos(Math.max(-1,Math.min(1,(d*d-thigh*thigh-shin*shin)/(2*thigh*shin))));
  const start=Math.atan2(forward,down)+Math.atan2(shin*Math.sin(angle),thigh+shin*Math.cos(angle));
  bones['leg'+id].rotation.set(start,0,bend,'ZXY');
  bones['shin'+id].rotation.x=-angle;
  bones['boot'+id].rotation.set(angle-start+toe,-s*.12+yaw,-bend,'XZY');
}
// Fold from the original planted pose to a longitudinal body lying behind
// the eyes. The shins and feet are solved again after the pelvis rotates, so
// crouch, prone and prone locomotion are not a scaled-down standing rig.
export function settleProne(bones,amount,cycle=0,speed=0){
  const u=clamp(amount);
  if(u<=0)return;
  const hip=bones.hip,wave=Math.sin(cycle),effort=clamp(speed*3.1);
  const roll=wave*.047*effort;
  const heave=.006*Math.cos(2*cycle)*effort;
  const incline=-1.383*u;
  hip.position.y+=(.234+heave-hip.position.y)*u;
  hip.position.z+=(.688-.038*effort*Math.sin(2*cycle)-hip.position.z)*u;
  hip.position.x+=.049*wave*effort*u;
  hip.rotation.x=incline;
  hip.rotation.y+=(roll*.8-hip.rotation.y)*u;
  hip.rotation.z+=(roll-hip.rotation.z)*u;
  for(const s of sides){
    const id=s<0?'L':'R',a=bones['leg'+id],b=bones['shin'+id],c=bones['boot'+id];
    const flex=Math.max(0,s*wave)*effort;
    const original=thigh*Math.sin(a.rotation.x)+shin*Math.sin(a.rotation.x+b.rotation.x);
    const forward=original*(1-u)+(-.863+.027*flex)*u;
    // A pitched boot rests on the toe cap, not at the centre of its sole.
    const heelHeight=.112+.096*Math.sin(u*Math.PI*.5)+.048*flex*u;
    const v=hip.position.y-heelHeight;
    const d=Math.min(thigh+shin-.0001,Math.hypot(v,forward));
    let turn=Math.acos(Math.min(1,Math.max(-1,(d*d-thigh*thigh-shin*shin)/(2*thigh*shin))));
    let start=Math.atan2(forward,v)+Math.atan2(shin*Math.sin(turn),thigh+shin*Math.cos(turn));
    const kneel=ramp(.075,.74,u);
    // The knees touch down first. From that moment they slide back against
    // the floor while the pelvis settles, instead of folding through it.
    const padHeight=.124+flex*.022;
    const kneeAngle=-Math.acos(Math.min(1,Math.max(-1,(hip.position.y-padHeight)/thigh)));
    start+=(kneeAngle-start)*kneel;
    const kneeHeight=hip.position.y-thigh*Math.cos(start);
    const lower=-Math.acos(Math.min(1,Math.max(-1,(kneeHeight-heelHeight)/shin)));
    turn+=(Math.max(0,start-lower)-turn)*kneel;
    a.rotation.x=start-incline;
    a.rotation.z+=(s*(.092+.39*flex)-a.rotation.z)*u;
    b.rotation.x=-turn;
    b.rotation.z=-s*flex*.29*u;
    c.rotation.x=turn-start-u*(.739+.11*flex);
    c.rotation.z+=(-s*.12-c.rotation.z)*u;
    c.rotation.y+=(-s*.21-c.rotation.y)*u;
  }
}

// Lead with one knee and tuck the trailing leg for the crossing phase.
const originalTuck=[new T.Quaternion(),new T.Quaternion(),new T.Quaternion()];
export function tuckLegs(bones,climb,vault=0){
  if(!(climb>0))return;
  const tuck=ramp(.065,.35,climb)*(1-ramp(.714,.955,climb));
  bones.hip.position.y-=.167*tuck;
  bones.hip.position.z+=.11*tuck;
  bones.hip.rotation.y-=.275*tuck;
  bones.hip.rotation.z+=.197*tuck*vault;
  for(const s of sides){
    const weight=tuck*ramp(.04,.32,climb-(s<0?.09:0));
    const lift=weight*(s>0?.391:.227);
    if(weight>.001){
      const id=s<0?'L':'R',parts=[bones['leg'+id],bones['shin'+id],bones['boot'+id]];
      parts.forEach((bone,i)=>originalTuck[i].copy(bone.quaternion));
      plant(bones,s,bones.hip.position.y,s>0?.351:.173,s*.098,lift,.138*weight,-.13*weight);
      parts.forEach((bone,i)=>bone.quaternion.slerp(originalTuck[i],1-weight));
    }
  }
}
const playerGeometry=[];
function legsPattern(tier,unarmoured){
  const key=tier+(unarmoured?3:0);
  return playerGeometry[key]??=lowerBody(new Tailor(false,tier),3,unarmoured).complete();
}
export function createLegs(scene,appearance){
  const unarmoured=appearance?.vest===0;
  const kit=viewKit(appearance),clothing=kit&&legwear(kit,t=>new Tailor(false,t));
  const pattern=t=>clothing?clothing.get(t):legsPattern(t,unarmoured);
  const rig=createRig(scene,pattern(gearTier()),true);
  dress(rig.mat,appearance);
  equipView(rig.mat,kit,true);
  if(clothing)rig.mat.addEventListener('dispose',clothing.release);
  const {bones,root,mesh}=rig;
  linkTier(rig.mat,t=>{mesh.geometry=pattern(t).geometry});
  root.name='Operator | lower body';
  let cycle=0;
  function update(dt,state={}){
    const {pos,yaw=0,pitch=0,speed=0,sprint=0,crouch=0,slide=0,air=0,forward=0,strafe=0}=state;
    if(pos)root.position.copy(pos);
    root.rotation.y=state.prone>.43?(state.proneYaw??yaw):yaw;
    // Legs can never enter the frame while looking up. Keep the gait running
    // through culling so turning the camera down never restarts the step.
    mesh.visible=pitch<-.32||slide>.03;
    cycle+=dt*(8.9+sprint*4.8)*(.6+.4*speed);
    if(!mesh.visible)return;
    const move=clamp(speed)*(1-slide)*(1-air);
    const look=ramp(-.41,-1.38,pitch);
    const squat=crouch*(1-slide);
    const height=.941-.04*look-.39*squat-.57*slide-.021*move*(1+Math.cos(2*cycle))-.052*air;
    bones.hip.position.set(-.014*move*Math.cos(cycle),height,.105+.192*look+.047*squat+.065*slide);
    bones.hip.rotation.set(0,0,0);
    for(const s of sides){
      const wave=s*Math.sin(cycle),rise=Math.max(0,s*Math.cos(cycle));
      const stride=wave*move*(.29+.117*sprint);
      const f=(.08+.267*look-s*(.082-.069*look))*(1-slide)+forward*stride+slide*(.736-s*.057)+(s<0?.19:-.062)*air;
      let lat=s*(.073+.063*look+.097*squat+.031*slide)+strafe*stride;
      const lift=rise*move*(.112+.053*sprint)+air*(.174-s*.044)+slide*(clothing ? .025 : .066);
      const radiusSq=Math.max(0,.877**2-(height-.112-lift)**2);
      if(clothing){
        // Keep the inward step on its own side of the centre line. At a
        // full-speed diagonal reserve vertical reach for the planted boot.
        const side=s*lat,limit=Math.min(.269,.94*Math.sqrt(radiusSq));
        const spread=side<.061 ? .061-.068*Math.tanh((.061-side)/.068) : side;
        lat=s*Math.min(limit,spread);
      }
      const reach=Math.sqrt(Math.max(0,radiusSq-lat*lat));
      bones[s<0?'shinL':'shinR'].rotation.z=0;
      plant(bones,s,height,Math.max(-reach,Math.min(reach,f)),lat,lift,.81*slide-.25*rise*move-.24*air,-s*.12*slide);
    }
    settleProne(bones,state.prone||0,state.crawlCycle??cycle,speed);
    tuckLegs(bones,state.climb||0,state.vault||0);
    if(clothing)settleLegwear(bones,state.prone||0);
  }
  return {root,update,dispose:rig.dispose};
}
