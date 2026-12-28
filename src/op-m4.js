// M4A1 Assault Rifle by 3DModelsCC0 / nisu, CC0 1.0.
// https://opengameart.org/content/m4a1-assault-rifle
// The FBX meshes retain their original UV charts. The carrier, magazine,
// selector and sight are attached in model space before operator batching.
import {pieces,pigment,normal} from './op-m4-data.js';
import {addMesh} from './op-model-coat.js';
import {HALF,TAU,trim,paint,iron,rubber,tone,surface} from './op-geometry.js';
import {p,sides,face,top} from './op-longarms-parts.js';
import {stud,backStud} from './op-sidearms-kit.js';

export const fourFinish={name:'M4A1',pigment,normal};
const lower=paint(0x545d5f),barrel=paint(0x434a4e),hard=trim(0x46494b);
const cast=iron(0x484f52),bright=iron(0x899096),pad=rubber(0x2c3133);
const etch=surface(0x9ba39e,.57,.28),stencil=surface(0xbdbfb3,.62,.21);

function serviceMagazine(mag){
  addMesh(mag,pieces.Magazine,trim(0x666d70),[0,0,0],null,[1.175,1,1]);
  // A textured heel protects the bottom of the stamped metal body. It
  // also provides a broad, planar seat for each of the three field kits.
  const angle=.304;
  mag.under([0,-190.6,-122.26],[angle,0,0],b=>{
    b.box(0,1.8,0,28.1,9.3,70.14,cast,1.76);
    b.box(0,-2.6,0,38.88,10.3,65.2,p.rubber,1.99);
    b.box(0,-7.1,0,27.44,1,49.1,p.edge);
    for(const k of sides){
      b.box(k*17.33,-1.86,0,4.64,6.19,51.2,p.rib,1.47);
      for(let i=0;i<8;i++)b.box(k*19.61,-2.6,-19+i*5.49,.71,4.31,1.88,p.carbon);
    }
  });
  // Readable feed markings and pressed witness recesses, not extra decals
  // on the magazine well. These travel with the magazine during reloads.
  for(const k of sides){
    mag.label(12.37*k,-104,-97,16.62,4.1,56,etch,face(k));
    for(const [y,z,n] of [[-118,-84,1],[-140,-90,2],[-162,-97,3]]){
      mag.cyl('x',12.16*k,y,z,2.2,.43,p.slot,9);
      mag.cyl('x',12.42*k,y-.23,z,1.14,.29,p.gold,7);
      if(mag.tier)mag.label(12.53*k,y,z+5.21,3.44,2.1,44+n,etch,face(k));
    }
  }
  mag.cyl('z',0,-20.5,-97.3,4.48,41.8,p.gold,10);
  mag.cyl('z',0,-20.5,-123.8,2.96,13.5,p.copper,10,1.09);
}

function mouldedGrip(g){
  // The lower grip is enlarged only where the palm contacts it. The
  // narrow metal neck and the original curved trigger guard stay exposed.
  for(const k of sides){
    g.plate([[3,-84],[24,-73],[41,-78],[65,-144],[53,-148],[27,-151]],
      6.6,pad,1.54,k*12.8);
    g.plate([[9,-89],[20,-83],[37,-83],[57,-138],[31,-144]],2.47,p.rib,.86,k*15.52);
    g.label(k*16.96,-105,33,14.68,9.02,62,p.carbon,face(k));
    for(let i=0;i<12;i++){
      const y=-87-i*4.41;
      if(i>=3&&i<=5)continue;
      g.box(k*16.84,y,24+i*1.695,.94,1.6,20.2,p.carbon,0,[-.21,0,0]);
    }
    if(g.tier)for(let j=0;j<17;j++){
      const q=j*2.68;
      g.tube([k*17.13,-89-q,14+q*.413],[k*17.13,-92-q,36+q*.382],.367,pad,5);
    }
  }
  g.box(0,-153,43,31.36,9.74,40,p.rubber,3.13,[-.148,0,0]);
  // Raised polymer ribs along the front edge.
  for(let i=0;i<3;i++)g.box(0,-95-i*16.8,6+i*6.88,26.12,6,7,p.rubber,2.67,[.42,0,0]);
}

function receiver(g,bolt,h){
  addMesh(g,pieces.Base,lower);
  addMesh(g,pieces.Trigger,cast);
  addMesh(g,pieces.Firemode_Selector,cast);
  addMesh(g,pieces.Ejector_Lid,hard);
  addMesh(bolt,pieces.Ejector_2,bright);
  addMesh(bolt,pieces.Charging_Handle,cast);
  // An enlarged bilateral catch aligns the palm to the established pose.
  bolt.plate([[41,16],[53,14],[59,17],[55,24],[42,25]],59,p.blued,2.44);
  for(const k of sides){
    bolt.box(k*29.8,19.76,52.1,19.67,10.98,12.91,cast,2.06);
    for(let j=0;j<5;j++)bolt.box(k*(22.8+j*3.46),19.96,58.62,1.61,7.96,.86,p.edge);
    bolt.cyl('y',22*k,25.04,51.5,2.77,1.85,p.bolt,9);
  }
  // Recessed ejection port and retaining pin. Only the inner face slides.
  g.box(7.09,.1,-91.6,1.38,13.76,71.7,p.slot,.72);
  g.cyl('z',14,-10.2,-93.63,1.66,83.38,cast,9);
  for(const z of [-132.1,-55.36])g.cyl('z',14,-10.2,z,2.18,4.9,p.machined,8);
  bolt.box(12.77,2.7,-92.51,1.53,6.5,9.34,p.carbon,.59);
  bolt.cyl('x',13.34,1.74,-68.38,2.93,1.47,p.edge,11);
  bolt.cyl('x',14.03,1.74,-68.38,1.82,.54,p.slot,8);
  for(const k of sides){
    const x=12.99*k;
    g.box(x,-48.26,-106.31,1.34,28.4,63.52,tone(lower,.895),1.21);
    g.label(13.76*k,-44.99,-107.3,35.02,7.54,h.label(43),stencil,face(k));
    g.label(13.77*k,-52.38,-107.11,39,4.2,13,etch,face(k));
    g.label(13.77*k,-58,-107,26.22,3.7,14,etch,face(k));
    g.label(13.22*k,-30.12,2.86,17.21,3.28,58,etch,face(k));
    g.label(13.21*k,-40.93,23.88,12,3,16,etch,face(k));
    for(const [z,y,r] of [[-136,-25,4.18],[-20,-34,3.4],[48,-25,3.84],[-1.9,-51.1,3.3]]){
      g.cyl('x',12.57*k,y,z,r,3.47,p.edge,10);
      g.cyl('x',14.3*k,y,z,r*.68,.64,cast,10);
      if(g.tier)g.box(14.68*k,y,z,.274,.562,r*.94,p.slot,0,[.34,0,0]);
    }
    g.cyl('x',14.04*k,-34.6,9.04,5.1,4.46,p.carbon,14);
    g.cyl('x',16.34*k,-34.6,9.04,2.88,.62,cast,12);
  }
  g.plate([[-65,-10],[-52,-11],[-53,-19],[-60,-25],[-59,-43],[-68,-44],[-68,-27]],
    6.57,cast,.85,-14.69);
  g.box(-18.05,-15.26,-58.1,5.1,14.5,12.2,hard,1.49,[.25,0,0]);
  for(let j=0;j<5;j++)g.box(-20.93,-20.14+2.04*j,-58,.872,1.09,11.91,p.blued,0,[.16,0,0]);
  // One-piece top-rail riser. Mounting feet for every field optic start at y=35.
  g.box(0,31.12,-30,21.74,8.08,116,cast,1.21);
  for(let j=0;j<13;j++)g.box(0,34.33,-85.15+9.22*j,25.3,1.86,5.31,p.edge);
  for(const k of sides)for(const z of [-69,-16,17])g.cyl('x',11*k,31,z,1.95,1.68,p.bolt,8);
  mouldedGrip(g);
}

function carbineFront(g){
  addMesh(g,pieces.Barrel,barrel);
  g.cyl('z',0,0,-252,9.12,207,p.blued,16);
  g.cyl('z',0,12,-257,2.6,231,cast,9);
  // Real apertures in the guard reveal the dark inner cylinder. Thin
  // polymer ladders sit only on the side rails, leaving the bottom free.
  for(const k of sides){
    g.box(k*30.62,-.39,-251.12,4.73,16.33,143.62,p.rubber,1.28);
    for(let j=0;j<15;j++){
      const z=-315.49+j*9.25;
      g.box(33.44*k,-.43,z,3.17,17.47,5.42,p.rib,g.tier?.93:0);
      if(g.tier===2)g.box(35.07*k,-.78,z,.637,12.09,2.87,pad);
    }
    for(const z of [-327,-174])stud(g,k,30.34,-.3,z,2.94);
    for(const z of [-403.14,-367.52])g.cyl('x',10.73*k,-13.24,z,2.89,2.6,p.machined,9);
  }
  // A recessed bore stops the view through an empty handguard.
  g.cyl('z',0,0,-559,7.54,46,p.blued,16,7.13,true);
  g.cyl('z',0,0,-555,7.43,1.28,p.slot,14);
  g.ring(0,0,-586.23,8.96,.74,cast,16,5);
  g.cyl('y',0,58.66,-397.98,1.12,8.1,bright,8);
  g.cyl('y',0,63.52,-397.98,1.43,2.3,etch,8);
  if(g.tier){
    g.ring(0,0,-154.63,22.52,2.44,p.edge,28,6);
    for(let j=0;j<30;j++){
      const a=TAU*j/30;
      g.box(22.86*Math.cos(a),22.86*Math.sin(a),-158.12,2.8,2.61,8.8,p.carbon,0,[0,0,a]);
    }
    for(let j=0;j<7;j++)g.label(0,30.85,-322+j*18.59,8.28,3.09,j%2?34:50,etch,top);
  }
}

function telescoping(g){
  addMesh(g,pieces.Stock,hard);
  g.cyl('z',0,-1.3,78.4,12.74,25.3,cast,14);
  g.cyl('z',0,-1.3,72.73,14.57,6.04,p.edge,16);
  // Angled rubber butt shoe follows the stock's original rake.
  g.under([0,-57,260.6],[.147,0,0],b=>{
    b.box(0,0,0,31.56,134.7,14.61,p.rubber,3.71);
    b.box(0,1,6.41,27.4,126,4.06,pad,1.69);
    for(let j=0;j<18;j++)b.box(0,-55+j*6.65,9.02,25.42,2.93,2.39,p.rib);
    for(const y of [-45,44])backStud(b,0,y,8.62,3.83);
  });
  for(const k of sides){
    g.box(k*15.29,-9.42,151,3.46,14.41,107.6,p.edge,1.31);
    g.label(17.16*k,-9.72,150,27.55,4.77,12,etch,face(k));
    g.cyl('x',k*9,-45,152,4.81,5.06,p.carbon,10);
    g.cyl('x',k*11,-45,152,3.02,3.21,cast,10);
    if(g.tier){
      for(let i=0;i<8;i++)g.box(k*17.08,-9.73,104+i*3.46,.72,8.9,1.41,p.rib);
      g.ring(k*17.9,-20,215,6.35,1.43,p.blued,14,6,[0,HALF,0]);
    }
  }
}
export function importedM4({body:g,mag,bolt},h){
  receiver(g,bolt,h);
  serviceMagazine(mag);
  carbineFront(g);
  telescoping(g);
  // The original rear aperture folds below the primary sight on its hinge.
  for(const name of ['Sight','Sight_2','Switch1','Switch2']){
    addMesh(g,pieces[name],name==='Sight'?cast:p.edge,[0,18.65,18],null,[1,.376,.84]);
  }
}
