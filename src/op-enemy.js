import * as T from 'three';
import {HALF, PI, TAU, vec, clamp, smooth, ramp, iron, cloth, uniform, rubber, glass, surface, tone} from './op-geometry.js';
import {Tailor,createRig,lowerBody,bodyColors,plant} from './op-rig.js';
import {Gait} from './op-gait.js';
import {bendAbdomen,redistributeHipPitch} from './op-pose.js';
import {operatorQuality,gearTier,linkTier} from './op-quality.js';
import {dress} from './op-finish.js';

const sides=[-1,1],front=[0,PI,0];
const steel=iron(0x757a7b),black=surface(0x202527,.54,.29),matte=rubber(0x212625);
const hard=surface(0x434947,.54,.31),web=cloth(0x3e433c),band=cloth(0x2a302e);
const mask=cloth(0x282d2f),gloves=rubber(0x333732),grip=rubber(0x252727);
const red={...cloth(0xcd3923),f:17},stripe={...cloth(0xf56832),f:18},white=cloth(0xc8c4a8);
const optic=glass(0x9f4214),chrome=iron(0x9d8056),visor=glass(0x283e44);
const sight=glass(0x185560),wood=surface(0x5d6356,.5,.43);
const ear=surface(0x3b413e,.64,.25);
const world=(origin,point)=>point.map((v,i)=>v-origin[i]);
const shoulder=[36,1476,0],neck=[31,1555,-62],centre=[0,1032,0];
const arms=[
  {s:-1,id:'L',from:[-203,1477,-22],bend:[-197,1254,-262],hand:[91,1424,-529]},
  {s:1,id:'R',from:[204,1470,23],bend:[321,1197,-45],hand:[136,1378,-236]}
];
const rifle=[122,1470,-269];
const elbowAxes=arms.map(arm=>vec(world(arm.from,arm.hand)).normalize());
const swivel=new T.Quaternion();
const rifleEnd=[-544,-633,-699];
const isSide=s=>[0,HALF*s,0];

const along=(a,b,k)=>a.map((x,i)=>x*(1-k)+b[i]*k);
// One continuously skinned sleeve. Use a rounded bend centreline and locally
// compress the inner side of the elbow while preserving the outside volume.
// Small asymmetric surface pleats are part of the geometry, not overlapping
// tubes or a giant rigid joint sphere.
function continuousSleeve(g,arm,c,bodyJoint,upperJoint,lowerJoint){
  const origin=vec(arm.from).multiplyScalar(.001),elbow=vec(arm.bend).multiplyScalar(.001);
  const a=vec(world(arm.from,arm.bend)),end=vec(world(arm.from,arm.hand));
  const upperLength=a.length(),lowerLength=end.distanceTo(a);
  const up=a.clone().normalize(),down=end.clone().sub(a).normalize();
  const bisector=up.clone().add(down).normalize(),outside=up.clone().sub(down).normalize();
  const side=up.clone().cross(down).normalize();
  if(bisector.clone().cross(side).dot(outside)<0)side.negate();
  const p=new T.Vector3(),d=new T.Vector3();
  const weightAt=(x,y,z)=>{
    p.set(x,y,z);d.copy(p).sub(origin);
    const shoulder=d.dot(up);
    if(shoulder<.09&&d.lengthSq()<.033)
      return [bodyJoint,upperJoint,smooth(clamp((shoulder+.065)/.155))];
    const crease=d.copy(p).sub(elbow).dot(bisector);
    return [upperJoint,lowerJoint,smooth(clamp((crease+.075)/.15))];
  };
  const trim=Math.min(104,upperLength*.30,lowerLength*.32),from=a.clone().addScaledVector(up,-trim),to=a.clone().addScaledVector(down,trim);
  const profiles=[],push=(v,r,bend=0)=>profiles.push({v,r,bend});
  for(const [t,r] of [[-.22,43],[-.13,68],[.01,84],[.18,83],[.29,78],[.48,78],[.61,70],[.73,65]])
    if(t*upperLength<upperLength-trim-5)push(up.clone().multiplyScalar(t*upperLength),r);
  const steps=g.distant?5:g.tier===2?13:g.tier?9:7;
  function curved(t){const u=1-t;return from.clone().multiplyScalar(u*u).addScaledVector(a,2*t*u).addScaledVector(to,t*t)}
  for(let j=0;j<=steps;j++){
    const t=j/steps;push(curved(t),64+2.3*Math.sin(Math.PI*t),Math.sin(Math.PI*t));
  }
  for(const [t,r] of [[.25,64],[.35,61],[.48,56],[.58,53],[.69,48],[.77,45],[.82,39]])
    if(t*lowerLength>trim+5)push(a.clone().addScaledVector(down,t*lowerLength),r);
  if(g.tier===2&&!g.distant){
    for(let j=profiles.length-2;j>=0;j--){
      const l=profiles[j],r=profiles[j+1];
      if(l.bend>0||r.bend>0||l.v.distanceTo(r.v)<32)continue;
      profiles.splice(j+1,0,{v:l.v.clone().lerp(r.v,.5),r:(l.r+r.r)*.5,bend:0});
    }
  }
  const n=g.distant?7:12+g.tier*3,positions=[],indices=[],shades=[];
  for(let i=0;i<profiles.length;i++){
    const row=profiles[i],tangent=profiles[Math.min(i+1,profiles.length-1)].v.clone()
      .sub(profiles[Math.max(i-1,0)].v).normalize();
    const normal=tangent.clone().cross(side).normalize();
    for(let j=0;j<n;j++){
      const angle=j/n*TAU,cs=Math.cos(angle),sn=Math.sin(angle);
      const inside=Math.max(0,-sn),foldStrength=row.bend*(.34+.66*inside);
      const pleat=Math.sin(i*1.86+angle*2.3+.48*Math.sin(angle*3));
      const wrinkle=(g.distant?1.3:3.5+g.tier*.65)*foldStrength*pleat+
        (g.distant?.6:1.5)*Math.sin(i*.82+angle*3.1);
      const radius=row.r+wrinkle;
      // Inside of a fully flexed elbow cannot keep the same circular thickness.
      const depth=radius*(1-row.bend*.32*inside+row.bend*.035*Math.max(0,sn));
      const v=row.v.clone().addScaledVector(side,cs*radius).addScaledVector(normal,sn*depth);
      positions.push(v.x,v.y,v.z);
      shades.push(.96-.105*foldStrength*Math.max(0,-pleat));
      if(i){
        const k=(i-1)*n+j,l=(i-1)*n+(j+1)%n;
        indices.push(k,l,k+n,l,l+n,k+n);
      }
    }
  }
  for(let j=1;j<n-1;j++){
    const t=(profiles.length-1)*n;indices.push(0,j+1,j,t,t+j,t+j+1);
  }
  const sleeve=new T.BufferGeometry();
  sleeve.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  sleeve.setAttribute('occlusion',new T.Float32BufferAttribute(shades,1));
  sleeve.setIndex(indices);sleeve.computeVertexNormals();
  g.skinRegion('sleeve'+arm.id,weightAt,fabric=>fabric.merge(sleeve,c.fabric));
  sleeve.dispose();
  // Flattened flexible pad aligned to the outer bend. Its weight follows the
  // same upper/lower-arm envelope, unlike the old spherical robot-like joint.
  const mid=curved(.5),x=bisector.clone().cross(outside).normalize(),q=new T.Quaternion()
    .setFromRotationMatrix(new T.Matrix4().makeBasis(x,bisector,outside));
  const padCentre=mid.clone().addScaledVector(outside,53);
  g.skinRegion('elbowPatch'+arm.id,weightAt,patch=>patch.under(padCentre.toArray(),q,h=>{
    h.ball(0,0,0,48,53,13,c.webbing,g.distant?8:13,g.distant?5:8);
    h.ball(0,0,8,39,43,9,c.plate,g.distant?8:13,g.distant?5:8);
    if(h.tier&&!h.distant){
      h.hose([[-34,-20,9],[-33,-31,8],[-20,-42,7],[0,-46,6],[20,-42,7],[33,-31,8],[34,-20,9]],1.5,web,5);
      h.hose([[-32,22,9],[-23,37,8],[0,46,6],[23,37,8],[32,22,9]],1.45,web,5);
    }
  }));
}
function bandage(g,a,b,start,end,r,m){
  g.tube(along(a,b,start),along(a,b,end),r,m,10,r*.984);
}
function upperArm(g,arm,c,heavy,bodyJoint,upperJoint,lowerJoint){
  const s=arm.s,a=[0,0,0],b=world(arm.from,arm.bend);
  continuousSleeve(g,arm,c,bodyJoint,upperJoint,lowerJoint);
  // Enemy identification remains readable on front, rear and side views.
  bandage(g,a,b,.308,.565,86,red);
  bandage(g,a,b,.323,.374,87.8,stripe);
  bandage(g,a,b,.522,.549,87,band);
  if(g.tier){
    bandage(g,a,b,.386,.396,87.5,red);
    bandage(g,a,b,.531,.537,87.7,web);
    const axis=vec(b).normalize();
    const frontNormal=vec([s*.53,.03,-.82]);
    const x=axis.clone().cross(frontNormal).normalize();
    const z=x.clone().cross(axis);
    const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,axis,z));
    g.under(along(a,b,.442),q,p=>{
      p.box(0,0,87,46,29,5,band,2);
      p.label(0,0,90,41,18,34,white,[0,0,PI]);
      for(const t of sides)p.seam([[-18,t*12,90],[18,t*12,90]],red,.85,7.1);
    });
  }
  const p=along(a,b,.15);
  g.under(p,[-.28,0,s*.18],k=>{
    const w=heavy?89:81;
    k.box(s*64,0,2,46,heavy?153:96,131,c.plate,12);
    k.box(s*w,3,2,20,heavy?126:78,106,c.hard,7);
    k.box(s*(w+10),3,2,6,59,75,band);
    k.label(s*(w+14),6,1,117,36,62,stripe,isSide(s));
    k.label(s*(w+14),-18,0,50,12,34,white,isSide(s));
    if(heavy){
      for(let i=0;i<3;i++)k.box(s*83,46-i*54,0,22,22,124,i===2?stripe:hard,0,[0,0,s*.08]);
    }
  });
  // Elbow protection is the low-profile flexible patch in continuousSleeve.
}
function lowerArm(g,arm,c){
  const s=arm.s,a=[0,0,0],b=world(arm.bend,arm.hand);
  // Outer fabric is the same connected sleeve authored with the upper arm.
  bandage(g,a,b,.69,.76,51,c.webbing);
  bandage(g,a,b,.76,.91,46,grip);
  bandage(g,a,b,.84,.89,47,hard);
  const p=along(a,b,.42);
  const y=vec(b).normalize(),x=y.clone().cross(new T.Vector3(s*.8,.14,-1)).normalize(),z=x.clone().cross(y);
  const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
  g.under(p,q,h=>{
    h.box(0,0,46,74,117,36,c.plate,12);
    h.box(0,0,59,61,101,19,grip,6);
    for(let i=0;i<4;i++)h.box(0,-31+i*19,68,48,9,5,c.hard);
  });
  if(s<0){
    g.hose([along(a,b,.82),along(a,b,.95),b,[b[0]+22,b[1]-7,b[2]-17]], [39,46,42,31],gloves,9);
    g.hose([[b[0]-9,b[1]-12,b[2]+33],[b[0]-16,b[1]+22,b[2]+18],[b[0]+3,b[1]+48,b[2]-25]], [22,20,13],gloves,8);
    for(let j=0;j<4;j++){
      const z=b[2]-45+22*j;
      g.hose([[b[0]+2,b[1]-18,z],[b[0]+54,b[1]-11,z],[b[0]+71,b[1]+7,z],[b[0]+67,b[1]+34,z]],
        [14,13,12,9],gloves,6);
    }
  }else{
    g.hose([along(a,b,.8),[b[0]+29,b[1]-7,b[2]+19],b,[b[0]-12,b[1]+5,b[2]-27]],[39,46,42,32],gloves,10);
    g.hose([[b[0]+11,b[1]+26,b[2]+17],[b[0]-21,b[1]+39,b[2]],[b[0]-41,b[1]+41,b[2]-16]],[22,17,13],gloves,8);
    for(let j=0;j<4;j++){
      const y=b[1]+22-20*j;
      g.hose([[b[0]+12,y,b[2]-4],[b[0]+6,y,b[2]-42],[b[0]-18,y,b[2]-47],[b[0]-38,y,b[2]-30]],
        [14,13,11,8],gloves,6);
    }
  }
}

function chest(g,variant,c,hipJoint,abdomenJoint){
  const heavy=variant===1,sniper=variant===2,bodyJoint=g.joint;
  // Extend the uniform body from the pelvis through the shirt without a
  // separate belt-height cap. Strap and armour models below retain rigid weights.
  g.skinRegion('torso',(x,y,z)=>y<=1.08?
    [hipJoint,abdomenJoint,smooth(clamp((y-.96)/.12))]:
    [abdomenJoint,bodyJoint,smooth(clamp((y-1.08)/.14))],fabric=>fabric.loft([
    [-196,0,9,98,102,.66],[-171,0,9,156,119,.8],[-109,0,6,186,129],
    [-58,0,0,183,124],[-18,0,0,176,117],[17,0,0,170,113],[77,1,-1,176,125],[117,2,1,160,113,.73],
    [180,0,1,159,116],[260,0,1,182,125],[352,0,1,199,134],[412,0,0,209,127],
    [444,0,-1,205,116],[470,0,-8,154,91],[495,0,-12,83,66,.66]
  ],c.fabric,15,.87,4.2));
  g.loft([
    [73,0,0,177,126,.76],[87,0,0,183,136],[145,0,-1,184,137],[233,0,-3,186,140],
    [337,0,-2,198,144],[382,0,0,171,140],[430,0,0,129,125],[449,0,0,114,104,.68]
  ],c.webbing,14,.64,2.1);
  // Sculpted front and rear armour plates with inset webbing.
  g.loft([
    [103,0,-128,119,34,.7],[122,0,-135,145,38],[259,0,-137,151,42],
    [336,0,-135,147,41],[392,0,-124,106,35],[402,0,-117,91,32]
  ],c.plate,10,.52);
  g.box(0,305,-174,242,88,19,c.hard,8);
  g.box(0,313,-184,151,41,6,band);
  g.label(0,313,-188,134,35,39,white,front);
  for(let i=0;i<5;i++){
    const y=121+29*i;
    g.box(0,y,-179,264,18,7,web);
    for(let j=0;j<5;j++)g.box(-104+j*52,y,-183,8,19,6,c.webbing);
  }
  for(const s of sides){
    const x=125*s;
    g.hose([[x,345,-135],[s*131,437,-108],[s*137,467,-36],[s*141,464,61],[s*133,356,147]],
      [29,34,38,37,30],c.plate,8);
    g.box(x,405,-123,62,64,28,hard,7,[.32,0,0]);
    g.box(x,407,-137,44,39,13,grip,3,[.32,0,0]);
    g.box(x,403,-143,31,16,10,web,0,[.32,0,0]);
    g.box(s*179,201,27,60,167,127,c.plate,8);
    g.box(s*196,237,27,39,63,134,c.webbing,5);
    g.box(s*213,202,26,14,54,36,black);
    g.hose([[x,288,-136],[x,352,-152],[x,405,-144],[s*119,463,-88]],12,band,7);
    g.box(s*91,355,-161,49,17,18,c.plate,4);
    g.box(s*91,356,-170,21,6,5,white);
    // Two hard side inserts on the armoured variant.
    if(heavy){
      g.box(s*174,295,-73,65,150,92,c.hard,10,[.16,-s*.61,0]);
      g.box(s*199,308,-95,17,89,42,hard,4,[.16,-s*.61,0]);
    }
  }
  for(let j=0;j<3;j++){
    const x=(j-1)*90;
    g.box(x,149,-192,82,155,73,c.webbing,9);
    g.box(x,212,-194,76,69,64,grip,4,[.12,0,0]);
    g.box(x,245,-190,80,13,65,black);
    g.box(x,157,-225,83,63,25,c.plate,7);
    g.box(x,160,-241,19,129,10,band);
    g.box(x,111,-247,32,28,8,hard);
    g.box(x,112,-252,17,12,5,matte);
    for(let i=0;i<3;i++)g.box(x-23+i*23,219,-227,9,45,6,hard);
    if(g.tier){
      g.hose([[x-27,216,-217],[x-24,252,-224],[x,261,-224],[x+24,252,-224],[x+27,216,-217]],4,band,6);
      g.seam([[x-32,177,-238],[x+32,177,-238]],c.webbing,.88,6.8);
      for(const s of sides)g.seam([[x+7*s,131,-247],[x+7*s,222,-247]],c.webbing,.88,7.5);
    }
  }
  g.box(-95,349,-179,33,21,16,stripe,3);
  g.box(-95,327,-184,33,12,11,red);
  // Back-mounted radio pack, compression straps and antenna.
  g.box(0,257,163,heavy?333:280,330,115,c.webbing,14);
  g.box(0,246,226,243,261,46,c.plate,10);
  g.box(0,322,252,178,82,22,web,8);
  g.box(0,328,265,144,45,8,band);
  g.label(0,328,270,113,29,34,stripe);
  for(const s of sides){
    g.box(s*92,267,253,32,299,13,band);
    g.box(s*92,206,264,34,43,14,black);
    g.box(s*92,201,273,22,23,8,hard);
  }
  g.box(-137,338,174,66,163,81,hard,6);
  g.cyl('y',-143,427,175,12,37,black,8);
  g.tube([-143,426,175],[-164,635,201],5,black,6,3);
  g.hose([[-147,401,171],[-185,476,62],[-174,472,-89],[-152,406,-144],[-128,369,-162]],7,black,6);
  g.box(-133,371,-165,47,68,31,black,5,[-.28,.12,.18]);
  for(let i=0;i<4;i++)g.box(-132-i*2,360+i*9,-181+i*2,32,4,4,hard,0,[0,0,.18]);
  // Collar and neck protection.
  g.loft([
    [419,16,-20,95,83,.7],[457,21,-31,114,99],[481,24,-38,102,89],[527,30,-51,79,81],[555,32,-60,71,74,.7]
  ],mask,12,.95,2.4);
  g.loft([
    [407,6,-33,154,126,.68],[428,9,-29,142,137],[444,12,-33,133,133,.86],
    [459,11,-32,138,127],[479,18,-31,122,117],[492,20,-35,104,108,.65],
  ],variant===0?c.webbing:c.plate,14,.83,5.5);
  g.hose([[-92,469,-92],[-52,451,-141],[10,445,-161],[64,453,-146],[119,472,-114]],9,web,7);
  if(g.tier){
    // D-ring and shoulder clips supporting the hydration line and radio wiring.
    for(const s of sides){
      g.hose([[s*155,316,-137],[s*165,363,-137],[s*149,419,-143],[s*135,458,-100]],9,band,7);
      g.seam([[s*152,315,-149],[s*144,374,-149],[s*130,432,-131]],c.webbing,.95,7);
      g.box(s*124,389,-153,43,37,12,black,3);
      g.box(s*124,388,-161,29,22,7,c.plate,1.7);
      g.box(s*124,386,-165,14,11,5,steel);
      g.cyl('z',s*92,333,-187,4.8,8,steel,7);
    }
    g.hose([[121,449,-112],[146,421,-135],[141,393,-170],[133,339,-188],[104,313,-194],
      [88,257,-214],[112,229,-211]],5.9,web,7);
    g.box(106,244,-218,18,26,18,black,4,[.43,0,.35]);
    g.label(0,281,-185,61,15,57,white,front);
    g.seam([[-77,337,-190],[77,337,-190]],web,1,7.9);
    g.seam([[-77,291,-190],[77,291,-190]],web,1,7.9);
  }
  if(heavy||sniper){
    g.loft([
      [399,15,-27,131,121,.66],[424,17,-33,146,137],[454,12,-35,142,125],
      [481,22,-41,122,131],[504,22,-39,117,118],[524,27,-44,96,106,.74]
    ],heavy?c.hard:c.fabric,15,.8,heavy?1:7);
    if(sniper)for(let i=0;i<7;i++)g.box(-118+i*37,446,-147,45,130-i%3*18,30,c.fabric,0,[.18,0,(i-3)*.08]);
  }
}

function goggles(g,heavy){
  const start=g.p.length;
  const axis=g.matrix.elements[12]*.001;
  const outline=[[-94,151],[-80,160],[-42,163],[0,160],[42,163],[80,160],[94,151],
    [93,126],[82,107],[67,101],[34,104],[12,118],[0,121],[-12,118],[-34,104],[-67,101],[-82,107],[-93,126]];
  const curve=(z,width,ratio,mat,bevel)=>{
    const shape=outline.map(([x,y])=>[x*ratio**.6,132+(y-132)*ratio]);
    g.under([0,0,z],[0,HALF,0],h=>h.plate(shape,width,mat,bevel));
  };
  curve(-107,26,1.08,matte,4);
  curve(-119,12,.94,hard,3.2);
  curve(-126,10,.81,heavy?visor:optic,2.2);
  g.hose([[-83,146,-131],[-51,151,-131],[-3,151,-131],[42,153,-131],[80,147,-131]],1.7,heavy?steel:chrome,5);
  // Bend the whole visor, its seal and frame together around the head.
  for(let i=start;i<g.p.length;i+=3){
    const x=g.p[i]-axis;
    g.p[i+2]+=4.6*x*x;
    const u=g.n[i]-9.2*x*g.n[i+2],v=g.n[i+1],w=g.n[i+2];
    const l=1/(Math.hypot(u,v,w)||1);
    g.n[i]=u*l;g.n[i+1]=v*l;g.n[i+2]=w*l;
  }
  g.under([0,0,-118],[0,HALF,0],h=>h.plate([[-25,102],[-10,119],[0,123],[10,119],[25,102],[0,89]],18,black,2));
  for(const s of sides){
    g.box(s*95,134,-64,18,47,58,matte,5,[0,-s*.39,0]);
    g.box(s*100,135,-72,15,37,14,hard,3,[0,-s*.39,0]);
    g.cyl('x',s*103,127,-79,4,12,steel,6);
  }
}

function head(g,variant,c){
  const heavy=variant===1,sniper=variant===2;
  // Anatomical balaclava. The face projects past the helmet under the goggles.
  g.loft([
    [-5,0,8,54,57,.61],[12,0,-7,66,77],[28,0,-18,67,80],[51,0,-14,72,91],
    [72,0,-8,76,102],[90,0,-8,78,104],[107,0,-1,80,102],[129,0,0,82,101],
    [161,0,2,85,99],[193,0,6,82,91],[229,0,5,64,73],[243,0,4,43,51,.7]
  ],mask,16,.88,1.6);
  // Respirator face and integrated cheek panels.
  g.loft([
    [19,0,-73,32,28,.66],[26,0,-78,40,32],[56,0,-86,58,39],[78,0,-88,60,38],
    [97,0,-91,42,38],[119,0,-91,27,36],[127,0,-89,17,32]
  ],heavy?hard:matte,12,.74);
  for(const s of sides){
    g.ball(s*49,69,-93,23,34,21,hard,8,5,[0,-s*.3,s*.3]);
    for(let j=0;j<4;j++)g.box(s*25,47+j*10,-122,27,4,6,mask,0,[0,-s*.23,s*.14]);
    g.hose([[s*76,112,-44],[s*74,68,-50],[s*59,40,-77],[s*24,28,-95]],8,band,6);
    if(heavy){
      g.cyl('z',s*52,61,-121,26,36,black,10);
      g.cyl('z',s*52,61,-140,22,6,hard,10);
      for(let j=0;j<4;j++)g.box(s*52,49+j*7,-144,31,4,3,matte);
    }
  }
  if(heavy)g.box(0,72,-126,23,25,13,stripe,3);
  goggles(g,heavy);
  g.loft([
    [119,0,26,96,96,.68],[142,0,16,109,123],[171,0,9,112,134],[201,0,10,107,126],
    [230,0,10,93,112],[252,0,9,76,91],[267,0,15,53,64],[273,0,17,33,42]
  ],sniper?c.fabric:c.plate,16,.84,sniper?3.6:1);
  g.loft([
    [155,0,5,111,133,.6],[163,0,5,115,137],[172,0,5,113,135],[175,0,5,111,130,.77]
  ],black,16,.84);
  g.box(0,238,10,55,73,143,c.hard,9,[.05,0,0]);
  g.box(0,273,24,40,12,68,black,4);
  g.box(0,280,15,23,6,44,red,2);
  g.box(0,201,-124,72,59,15,hard,5,[.29,0,0]);
  g.box(0,202,-133,46,39,19,black,4,[.29,0,0]);
  g.box(0,203,-145,23,18,9,steel);
  g.box(0,203,-150,16,11,4,black);
  if(g.tier){
    for(const s of sides){
      g.box(s*18,200,-138,5,41,5,steel,1,[.31,0,0]);
      g.box(s*19,200,-141,3,27,3,black,0,[.31,0,0]);
      g.cyl('z',s*26,187,-134,4.6,6,steel,8);
      g.cyl('z',s*26,187,-137,2.3,2,black,6);
      g.hose([[s*21,243,-96],[s*45,244,-78],[s*67,224,-81],[s*86,201,-69],[s*106,171,-57]],4,band,6);
      g.hose([[s*22,162,-131],[s*72,163,-111],[s*91,156,-84]],3.2,c.hard,6);
      g.seam([[s*25,251,-92],[s*47,248,-79],[s*81,216,-72],[s*101,181,-52]],web,.88,6.7);
      g.hose([[s*69,99,-97],[s*84,79,-71],[s*80,46,-61],[s*59,15,-70]],6,c.plate,6);
      g.box(s*39,53,-121,27,22,10,black,3,[0,-s*.4,.13]);
      for(let j=0;j<3;j++)g.box(s*40,46+j*7,-126,23,2,4,hard,0,[0,-s*.4,.13]);
    }
    g.label(0,231,-112,39,8,34,white,[.42,PI,0]);
    g.cyl('z',0,68,-129,11.5,7,black,10);
    g.cyl('z',0,68,-133,8,5,hard,8);
    g.cyl('z',0,68,-136,4.3,4,matte,8);
  }
  for(const s of sides){
    g.box(s*55,187,-114,23,10,11,stripe,0,[0,-s*.54,0]);
    g.box(s*103,182,2,19,43,123,c.hard,5,[.13,0,0]);
    for(let k=0;k<4;k++)g.box(s*114,181,-26+18*k,8,21,10,black);
    g.cyl('x',s*93,103,5,49,39,black,12);
    g.box(s*107,106,6,36,89,69,ear,12);
    g.box(s*126,106,7,12,57,43,c.plate,4);
    g.cyl('x',s*132,112,7,14,9,hard,8);
    g.hose([[s*109,192,-23],[s*119,169,-36],[s*122,123,-37],[s*132,105,0]],6,steel,6);
    g.box(s*97,198,55,26,48,58,band,4);
    g.hose([[s*43,180,-123],[s*71,205,-93],[s*79,219,-58],[s*83,240,-9],[s*77,236,52],[s*59,218,108]],
      5.4,c.webbing,5);
    g.cyl('z',s*27,218,-128,4,12,steel,6);
    g.box(s*47,235,-85,27,14,21,c.hard,4,[.68,-s*.4,0]);
    g.box(s*53,244,-78,21,9,15,band,3,[.68,-s*.4,0]);
    g.box(s*48,74,-109,24,10,10,c.plate,3,[0,-s*.26,.07]);
    if(sniper)g.hose([[s*73,229,53],[s*104,173,76],[s*112,74,69],[s*103,4,24]], [41,35,33,27],c.fabric,8);
  }
  g.hose([[-118,110,8],[-125,75,-15],[-105,58,-93],[-68,51,-141],[-33,52,-144]],4,black,6);
  g.box(-24,53,-146,33,15,17,matte,4);
  g.box(0,206,128,103,39,19,band,5);
  g.box(0,207,139,71,24,5,stripe);
}

function fieldWeapon(g,variant){
  const heavy=variant===1,dmr=variant===2,z=rifleEnd[variant];
  const tip=heavy?-452:dmr?-455:-412;
  g.box(0,0,-36,57,76,255,black,6);
  g.box(0,8,-47,61,49,205,wood,3);
  g.box(0,-26,34,43,36,97,hard);
  g.box(0,38,-113,29,14,361,hard);
  g.box(0,0,(tip-148)/2,55,60,-148-tip,wood,6);
  for(let i=0;i<7;i++)for(const s of sides)g.box(s*28,7,-184-i*32,4,15,22,black);
  g.cyl('z',0,0,(z+tip)/2,13,tip-z,black,10);
  g.cyl('z',0,0,z+29,dmr?23:17,61,hard,10);
  g.cyl('z',0,0,z-1,11,4,black,8);
  g.box(0,22,tip+29,44,46,34,black);
  g.cyl('z',0,-4,148,17,141,hard,8);
  g.box(0,-18,218,52,89,107,grip,6);
  g.box(0,-86,35,38,116,51,grip,4,[-.21,0,0]);
  if(heavy){
    g.box(-18,-103,-95,136,145,113,camoBox,9);
    g.box(-18,-60,-95,141,36,117,hard);
    for(let i=0;i<6;i++)g.cyl('z',-33-i*12,17-i*i*2,-75,7,73,chrome,6);
  }else{
    g.box(0,-95,-92,42,144,82,hard,5,[.11,0,0]);
    g.box(0,-166,-100,48,17,85,black);
  }
  g.box(0,52,-44,44,31,80,black,3);
  g.cyl('z',0,81,-47,27,dmr?235:68,black,12);
  g.cyl('z',0,81,dmr?-175:-81,21,7,sight,10);
  if(g.tier){
    for(let i=0;i<27;i++)g.box(0,47,-291+i*12,26,6,7,hard);
    for(const s of sides){
      for(const k of [-127,-83,31,65])g.cyl('x',s*31,8,k,5.6,5,black,8);
      g.box(s*31,21,-46,4,7,173,hard);
      g.box(s*32,4,-61,3,16,87,black);
      g.label(s*34,4,-61,67,13,heavy?4:dmr?2:0,white,isSide(s));
    }
    g.cyl('y',0,109,-45,12,15,hard,10);
    g.cyl('x',0,81,-48,12,69,hard,10);
    g.cyl('x',-36,81,-48,8,5,steel,8);
    g.ring(0,81,dmr?-179:-85,23,3.4,hard,18,5);
    g.ring(0,81,dmr?-180:-86,19,1.33,black,18,5);
    g.cyl('z',0,0,z-4,13.5,5,black,12);
    g.cyl('z',0,0,z-6.8,7.9,2,matte,10);
    g.ring(0,0,z-6,10.4,.88,steel,12,4);
  }
  if(dmr){
    g.cyl('z',0,81,-139,33,65,hard,14);
    g.cyl('z',0,81,52,32,53,grip,12);
    g.cyl('y',0,107,-38,13,28,hard,8);
  }
}
const camoBox=cloth(0x4d5342);
// Find the actual minimum Y of clothing and attached body geometry after
// skinning, in model-local coordinates. Cache the vertex groups per geometry
// and calculate only the matrix row needed for the support query.
const supportNames=new Set(['hip','abdomen','body','head','upperL','upperR','lowerL','lowerR',
  'legL','legR','shinL','shinR','bootL','bootR']);
const supportLayouts=new WeakMap();
function supportLayout(mesh){
  const g=mesh.geometry;
  if(supportLayouts.has(g))return supportLayouts.get(g);
  const p=g.attributes.position.array,i=g.attributes.skinIndex.array,w=g.attributes.skinWeight.array;
  const names=mesh.skeleton.bones.map(b=>supportNames.has(b.name));
  const rigid=names.map(()=>[]),soft=[],gun=[];
  const weapon=mesh.skeleton.bones.findIndex(b=>b.name==='weapon');
  for(let n=0;n<p.length/3;n++){
    const k=n*4;
    if(i[k]===weapon&&w[k]>.999999)gun.push(n);
    if(w[k]>.999999&&names[i[k]])rigid[i[k]].push(n*3);
    else{
      let valid=true;
      for(let j=0;j<4;j++)if(w[k+j]>.000001&&!names[i[k+j]])valid=false;
      if(valid)soft.push(n);
    }
  }
  const layout={p,i,w,rigid:rigid.map(group=>Uint32Array.from(group)),soft:Uint32Array.from(soft),names,gun};
  supportLayouts.set(g,layout);return layout;
}
function bodySupportProbe(root,mesh){
  const tmp=new T.Matrix4(),rows=mesh.skeleton.bones.map(()=>new Float64Array(4));
  return ()=>{
    root.updateMatrixWorld(true);
    const {p,i,w,rigid,soft,names}=supportLayout(mesh);
    for(let n=0;n<rows.length;n++){
      if(!names[n])continue;
      const e=tmp.copy(mesh.skeleton.bones[n].matrixWorld).multiply(mesh.skeleton.boneInverses[n])
        .multiply(mesh.bindMatrix).premultiply(mesh.bindMatrixInverse).elements;
      const r=rows[n];r[0]=e[1];r[1]=e[5];r[2]=e[9];r[3]=e[13];
    }
    let lowest=Infinity;
    for(let n=0;n<rigid.length;n++){
      const r=rows[n],vertices=rigid[n];
      for(let j=0;j<vertices.length;j++){
        const k=vertices[j],y=r[0]*p[k]+r[1]*p[k+1]+r[2]*p[k+2]+r[3];
        if(y<lowest)lowest=y;
      }
    }
    for(let j=0;j<soft.length;j++){
      const n=soft[j],k=n*3,wi=n*4;let y=0;
      for(let q=0;q<4;q++){
        const weight=w[wi+q];if(weight<=0)continue;
        const r=rows[i[wi+q]];y+=weight*(r[0]*p[k]+r[1]*p[k+1]+r[2]*p[k+2]+r[3]);
      }
      if(y<lowest)lowest=y;
    }
    return lowest;
  };
}
// NPC-specific crease detailing on the already-connected shared trousers.
// Sculpt rear/side knee folds without touching the armour pieces, weights or
// the common operator mesh. Recompute only the affected shell's normals.
function sculptKneeFabric(t){
  const g=t.mesh;
  if(g.distant||!g.tier)return;
  for(const region of g.softSkinRegions){
    if(region.name!=='trouserL'&&region.name!=='trouserR')continue;
    const sign=region.name.endsWith('L')?-1:1,first=region.first,last=first+region.count;
    const local=[],indices=[];
    for(let i=first;i<last;i++){
      const k=i*3,x=g.p[k]-sign*.104,y=g.p[k+1],z=g.p[k+2]-.006;
      const angle=Math.atan2(z,x),back=Math.max(0,Math.sin(angle));
      const envelope=Math.exp(-(((y-.553)/.078)**2));
      const pleat=Math.sin((y-.553)*151+1.6*Math.sin(angle*2+sign*.5));
      const seam=Math.exp(-((Math.cos(angle)-sign*.98)**2)/.042)*.0011;
      const fold=envelope*((.0012+.0032*back)*pleat+seam);
      const r=Math.hypot(x,z)||1;
      g.p[k]+=fold*x/r;g.p[k+2]+=fold*z/r;
      const shade=1-.055*envelope*back*Math.max(0,-pleat);
      g.c[k]*=shade;g.c[k+1]*=shade;g.c[k+2]*=shade;
      local.push(g.p[k],g.p[k+1],g.p[k+2]);
    }
    for(let j=region.indexFirst;j<region.indexFirst+region.indexCount;j++)indices.push(g.indices[j]-first);
    const normals=new T.BufferGeometry();
    normals.setAttribute('position',new T.Float32BufferAttribute(local,3));
    normals.setIndex(indices);normals.computeVertexNormals();
    const n=normals.attributes.normal.array;
    for(let i=0;i<n.length;i++)g.n[first*3+i]=n[i];
    normals.dispose();
  }
}
const patterns=[];
function pattern(variant,distant=false,tier=gearTier()){
  const key=variant+(distant?9:3*tier);
  if(patterns[key])return patterns[key];
  const c=bodyColors[variant],t=lowerBody(new Tailor(distant,tier),variant,false,true);
  sculptKneeFabric(t);
  const hipJoint=t.nodes.findIndex(n=>n.name==='hip'),abdomenJoint=t.nodes.length;
  t.part('abdomen','hip',[0,1080,0],()=>{});
  const bodyJoint=t.nodes.length;
  t.part('body','hip',centre,g=>chest(g,variant,c,hipJoint,abdomenJoint));
  t.part('head','body',neck,g=>head(g,variant,c));
  t.part('aim','body',shoulder,()=>{});
  t.part('weapon','aim',rifle,g=>fieldWeapon(g,variant));
  for(const arm of arms){
    const upperJoint=t.nodes.length,lowerJoint=upperJoint+1;
    t.part('upper'+arm.id,'aim',arm.from,g=>upperArm(g,arm,c,variant===1,bodyJoint,upperJoint,lowerJoint));
    t.part('lower'+arm.id,'upper'+arm.id,arm.bend,g=>lowerArm(g,arm,c));
  }
  return patterns[key]=t.complete();
}
let stagger=0;
export function createEnemy(scene,variant=0,team=0){
  const kind=variant>=0&&variant<3?variant:0;
  let spec=pattern(kind);
  const coarse=pattern(kind,true);
  const mid=pattern(kind,false,0);
  const rig=createRig(scene,spec);
  const {root,bones:b,mat,mesh}=rig;
  const bodyBind=b.body.position.clone(),abdomenBind=b.abdomen.position.clone();
  const transitionBones=[...supportNames].map(name=>b[name]).filter(Boolean);
  const transitionStart=transitionBones.map(()=>({p:new T.Vector3(),q:new T.Quaternion()}));
  let lastDead=0,heldStart=false,groundGeometry=null,groundOffset=0;
  const supportProbe=bodySupportProbe(root,mesh);
  const lift=new T.Vector3(),aimInverse=new T.Quaternion();
  let gunOffset=0;
  dress(mat,null,team);
  linkTier(mat,t=>{
    spec=pattern(kind,false,t);
    if(mesh.geometry!==coarse.geometry)mesh.geometry=spec.geometry;
  });
  const id=stagger++,seed=(id*2.387)%TAU,lean=id%2===0?1:-1;
  const gait=new Gait(root,b,mesh.scale,seed);
  root.name=(team===1?'Blue | ':'')+['Patrol','Heavy','Marksman'][kind];
  mesh.onBeforeRender=(renderer,scene,camera)=>{
    if(!camera.isPerspectiveCamera||camera.parent?.isCubeCamera)return;
    const distance=camera.position.distanceToSquared(root.position);
    // Approximate on-screen size, preserving detail through a magnified scope
    // and on the HDR render target. Hysteresis avoids swaps at the thresholds.
    const dist2=distance*(camera.fov/72)**2;
    const range=[12,17,20,24,29,34][operatorQuality];
    const focus=[12,17,8,11,14,18][operatorQuality];
    const farLimit=range*range*(mesh.geometry===coarse.geometry?.83:1);
    const closeLimit=focus*focus*(mesh.geometry===spec.geometry?1:.83);
    mesh.geometry=dist2>farLimit?coarse.geometry:dist2>closeLimit?mid.geometry:spec.geometry;
  };
  const matrix=new T.Matrix4(),weaponM=new T.Matrix4();
  const pos=new T.Vector3(),rot=new T.Quaternion(),scale=new T.Vector3();
  const restQ=new T.Quaternion().setFromEuler(new T.Euler(0,lean*.19,lean*1.54,'YXZ'));
  const restP=new T.Vector3(lean*.58,kind===1?.091:.043,.134);
  function dropWeapon(t){
    for(const node of [b.hip,b.body,b.aim,b.weapon])node.updateMatrix();
    matrix.copy(b.hip.matrix).multiply(b.body.matrix).multiply(b.aim.matrix);
    weaponM.multiplyMatrices(matrix,b.weapon.matrix).decompose(pos,rot,scale);
    const fall=ramp(.13,.84,t);
    pos.lerp(restP,fall);
    if(t>.84)pos.y+=Math.sin((t-.84)*PI/.16)*.029;
    rot.slerp(restQ,fall);
    weaponM.compose(pos,rot,scale).premultiply(matrix.invert()).decompose(b.weapon.position,b.weapon.quaternion,scale);
  }
  function update(dt,state={}){
    const {time=0,shoot=0,hit=0,stagger=0,death=0,aimPitch=0}=state;
    const dead=clamp(death),fall=smooth(dead);
    // Preserve the actually displayed gait at the death boundary, then ease
    // into the collapse pose. A death cut must not teleport the planted limbs.
    if(dead>0&&lastDead<=0){
      heldStart=true;transitionBones.forEach((bone,i)=>{
        transitionStart[i].p.copy(bone.position);transitionStart[i].q.copy(bone.quaternion);
      });
    }else if(dead<=0)heldStart=false;
    const alive=1-fall;
    const stepping=gait.sample(dt,state,dead>0);
    const walk=stepping?gait.weight:0,run=gait.run*walk;
    const wave=gait.wave,sway=walk*gait.sway,breath=Math.sin(time*2.45+seed);
    const travel=wave*walk,pivot=travel*gait.fwd;
    const bob=2*gait.sway*gait.sway-1;
    const height=.947+.004*breath-(.028+.013*bob)*walk-(.025-.017*bob)*run-.02*hit;
    const buckle=ramp(.04,.38,dead)*(1-ramp(.42,.92,dead));
    b.hip.position.set(.027*sway+lean*.043*fall,height-(height-.229)*fall-.088*buckle,.13*fall);
    b.hip.rotation.set(0,.094*pivot+.052*gait.turn*walk+lean*.11*fall,
      -.034*sway+lean*(.034*fall+.075*buckle));
    const tilt=.024*walk+.091*run;
    b.body.position.copy(bodyBind);
    b.body.rotation.set(-.075-tilt*gait.fwd+.021*bob*walk+.185*hit-.24*buckle+1.77*fall,
      -.157*pivot-.072*travel*gait.strafe+lean*.11*hit+hit*stagger*.19,
      .013*sway-tilt*gait.strafe+lean*.1*fall+hit*stagger*.135);
    b.head.rotation.set(.062+tilt*gait.fwd+aimPitch*.52*alive+.22*hit-.24*fall,
      .063*breath*alive+.045*pivot+lean*.43*fall,.045*breath*alive-.16*hit+.041*walk*gait.strafe);
    const up=Math.max(-1.08,Math.min(1.14,aimPitch));
    const carry=state.aiming===false&&!shoot?walk*(.094+.142*run):0;
    b.aim.position.set(.036+.016*travel,.444-.012*bob*walk-.078*carry,-.012*sway);
    b.aim.rotation.set(.075+up*alive+.045*shoot-.13*hit+.012*breath+tilt*gait.fwd-carry-.81*fall,
      .041*pivot+.058*travel*gait.strafe-.07*hit,-.016*sway+lean*.61*fall);
    b.weapon.position.set(.086,-.006,-.269+.026*shoot-.026*hit);
    b.weapon.rotation.set(.025*shoot,-.075*hit,0);
    // Anticipate knee reach at mid-speed; keep the upper branch and root independent.
    const hipReserve=.034*walk*ramp(.75,1.4,gait.velocity)*(1-ramp(1.95,2.75,gait.velocity));
    if(stepping)gait.pose(.168,.102,1,0,0,hipReserve);
    if(dead)dropWeapon(dead);
    for(const s of sides){
      const k=s===-1?'L':'R';
      if(!stepping){
        const stretch=ramp(.19,.96,dead),foot=-s*.102*(1-stretch)+(.80+s*.032)*stretch;
        plant(b,s,b.hip.position.y,foot,s*(.064+.115*stretch),.019*fall,.85*fall,-s*.28*fall);
      }
      const upper=b['upper'+k];
      upper.rotation.set(.04*shoot-.47*fall,s*.31*fall,s*.04*hit+s*.46*fall);
      // Articulate each elbow around its shoulder-to-hand axis. A patrol
      // carries the rifle with both hands even when the shoulders counterturn.
      if(stepping)upper.quaternion.premultiply(swivel.setFromAxisAngle(elbowAxes[s<0?0:1],
        s*(.115+.094*run)*travel+.047*sway));
      b['lower'+k].rotation.set(-.064*shoot-.39*fall,s*.12*hit,-s*.09*fall);
    }
    // Share the terminal back-fall through the pelvis instead of folding the
    // entire uniform at one waist joint. Compensate the existing solved upper
    // body and leg transforms exactly so their world pose is not relocated.
    redistributeHipPitch(b,1.04*fall);
    bendAbdomen(b,bodyBind,abdomenBind);
    if(heldStart&&dead<.22){
      const keep=1-smooth(clamp(dead/.22));
      transitionBones.forEach((bone,i)=>{
        bone.position.lerp(transitionStart[i].p,keep);bone.quaternion.slerp(transitionStart[i].q,keep);
      });
    }else if(dead>=.22)heldStart=false;
    // Body-only floor support. Root position and the collision capsule never
    // move here. Finished bodies retain their measured support correction and
    // need no per-frame vertex scan unless visible geometry changes.
    if(dead>0){
      const resting=dead===1&&hit===0&&lastDead===1&&groundGeometry===mesh.geometry;
      if(resting)b.hip.position.y+=groundOffset;
      else{
        const floor=supportProbe();
        const weight=floor<.004?ramp(0,.16,dead):ramp(.65,1,dead);
        const dy=Number.isFinite(floor)?(.004-floor)*weight:0;
        b.hip.position.y+=dy;
        if(dead===1&&hit===0){groundGeometry=mesh.geometry;groundOffset=dy;}else groundGeometry=null;
      }
      // Ground the released prop independently from the falling torso.
      if(dead>.72){
        if(!resting){
          root.updateMatrixWorld(true);
          let low=Infinity;
          for(const vertex of supportLayout(mesh).gun)
            low=Math.min(low,mesh.getVertexPosition(vertex,lift).y);
          const bounce=dead>.84?Math.sin((dead-.84)*PI/.16)*.029:0;
          gunOffset=Number.isFinite(low)?(.004+bounce-low)*ramp(.72,.84,dead):0;
        }
        b.aim.getWorldQuaternion(aimInverse).invert();
        b.weapon.position.add(lift.set(0,gunOffset,0).applyQuaternion(aimInverse));
      }
    }else groundGeometry=null;
    lastDead=dead;
    mat.userData.gear.gearHit.value=hit*.68;
  }
  update(0);
  function getMuzzle(out=new T.Vector3()){
    return b.weapon.localToWorld(out.set(0,0,rifleEnd[kind]*.001-.013));
  }
  return {root,update,getMuzzle,resetGait:()=>gait.reset(),dispose:rig.dispose};
}
