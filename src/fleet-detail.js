// Close-range fittings. These meshes are intentionally separate from the
// authoritative collision geometry. Switching quality cannot change a hit.
import * as T from 'three';
import {Forge,paints as P,coat,sides,TAU,PI,mix} from './fleet-forge.js';
import {fidelity,watchFleetQuality,projectionScale} from './fleet-quality.js';
import {shell} from './fleet-heli.js';

const iron=coat(0x535750,.47,.59), parkerized=coat(0x343934,.58,.38);
const lock=coat(0x929384,.4,.68), stripe=coat(0xc59b44,.63,.24);
const edge=coat(0x272b2b,.7,.28),strap=coat(0x34382e,.83,.09);
const black=P.black,bolt=P.bolt,steel=P.steel;
const xAxis=[1,0,0];

class CloseRange extends T.LOD{
  update(camera){
    const a=camera.matrixWorld.elements,b=this.matrixWorld.elements,level=fidelity.value;
    const distance=this.levels[0].distance;
    const radius=distance*(level===5?1.27:level===4?1:.74)*projectionScale(camera);
    const d2=(a[12]-b[12])**2+(a[13]-b[13])**2+(a[14]-b[14])**2;
    this.levels[0].object.visible=level>=this.userData.minimum&&d2<radius*radius;
    if(this.levels[1]){
      this.levels[1].object.visible=!this.levels[0].object.visible;
      this._currentLevel=this.levels[1].object.visible?1:0;
    }
  }
}
export function fitting(parent,mesh,minimum=3,distance=17){
  const group=new CloseRange();
  group.userData.minimum=minimum;group.addLevel(mesh,distance);
  mesh.castShadow=false;
  mesh.visible=fidelity.value>=minimum;
  parent.add(group);
  return group;
}

// Embossed sidewall and alternating mud evacuation grooves, authored around
// the axle. No texture translation is necessary to make them follow rotation.
function lettering(b,r,h,a,span,tag,p,start=.615,end=.736){
  const v=(t,f)=>{
    const angle=a+(t-.5)*span;
    const radius=r*(start+f*(end-start));
    return [h*(.963+.019*f)+.001,Math.cos(angle)*radius,-Math.sin(angle)*radius];
  };
  for(let i=0;i<16;i++){
    const u=i/16,w=(i+1)/16;
    b.panel([v(u,0),v(w,0),v(w,1),v(u,1)],p,tag,u,w);
  }
}
function sidewall(b,r,w,quad=false){
  const h=w*.5,mold=coat(0x484944,.83,.12),gap=coat(0x111515,.92,.04),face=coat(0x313330,.84,.09);
  const rim=quad?.47:.546,count=quad?18:21,n=quad?22:26;
  const ring=quad?.545:.607;
  b.turn([h*.948,0,0],xAxis,[[0,r*ring],[.003,r*(ring+.006)],[0,r*(ring+.014)]],mold,n,false);
  b.turn([h*.975,0,0],xAxis,[[0,r*.734],[.002,r*.739],[.001,r*.754]],gap,n,false);
  b.turn([h*.952,0,0],xAxis,[[0,r*.796],[.004,r*.8],[-.001,r*.812]],face,n,false);
  lettering(b,r,h,.19,1.19,'RIFTLINE',mold,quad?.576:.634,.719);
  lettering(b,r,h,PI+.2,.896,'ID',mold,quad?.543:.643,.717);
  for(let j=0;j<count;j++)b.at([0,0,0],[j*TAU/count,0,0],()=>{
    for(const s of sides){
      b.at([s*w*.238,r*.996,s*r*.034],[0,s*.24,0],()=>{
        b.box([-s*w*.038,0,0],[w*.249,.0018,r*.014],gap);
        b.box([s*w*.106,-.001,s*r*.022],[w*.085,.0029,r*.013],gap,0,[0,-s*.456,0]);
        b.box([s*w*.179,-.001,s*r*.042],[w*.082,.0029,r*.012],gap);
      });
    }
    b.box([h*.953,r*.829,-r*.044],[w*.026,r*.114,r*.072],face,0,[.097,.048,.088]);
    b.box([h*.959,r*.814,r*.064],[w*.021,r*.093,r*.027],mold,0,[-.244,0,.111]);
    b.tube([h*.993,r*.725,0],[h*.9935,r*.725,0],r*.0092,mold,5);
  });
  const rimR=r*rim;
  b.turn([0,0,0],xAxis,[[h*.868,rimR*.42],[h*.868,rimR*.676]],iron,24,false);
  for(let i=0;i<16;i++)b.at([0,0,0],[i*TAU/16,0,0],()=>{
    b.tube([h*.86,rimR*.588,.003],[h*.882,rimR*.588,.003],rimR*.034,gap,5);
    b.tube([h*.986,rimR*.926,0],[h*1.021,rimR*.926,0],rimR*.03,iron,6);
  });
  b.turn([h*1.119,0,0],xAxis,[[0,rimR*.141],[.004,rimR*.14],[.004,rimR*.088],[.007,rimR*.076,parkerized]],lock,10);
  b.tube([h*.969,rimR*.848,0],[h*1.073,rimR*.813,0],.006,P.black,6);
}

function carrierDetails(){
  const b=new Forge();
  for(const s of sides){
    // Close-framed cab. Recess fasteners in the hatch surround and door plates.
    for(const z of [-.711,-.071,.208,.841]){
      for(const y of [.748,1.183]){
        b.tube([s*.965,y,z],[s*.978,y,z],.0135,iron,6);
        b.tube([s*.978,y,z],[s*.983,y,z],.008,lock,6);
      }
    }
    for(const z of [-.663,-.328,-.011,.193,.442,.799]){
      b.tube([s*.986,.686,z],[s*.991,.686,z],.0065,lock,5);
    }
    const X=y=>s*(.947-.226*(y-1.214));
    for(const z of [-.451,-.021,.173,.831]){
      for(let j=0;j<5;j++){
        const y=1.238+j*.149;
        if(z<-.327&&y<1.774)continue;
        b.tube([X(y)-s*.021,y,z],[X(y)+s*.007,y,z],.0089,iron,6);
      }
    }
    b.box([s*.978,.921,-.672],[.013,.227,.043],parkerized,.002);
    b.box([s*.991,.943,-.672],[.013,.147,.027],lock,.005);
    b.box([s*.977,1.123,.556],[.009,.106,.167],parkerized,.003);
    b.tag('CTA',[s*.984,1.123,.556],[0,0,-s*.151],[0,.085,0],P.cream);
    b.tag('HAZARD',[s*.99,.697,.466],[0,0,-s*.324],[0,.031,0],stripe);
    // Sweep gasket, no-step stripe and hood latches.
    b.pipe([[s*.047,1.849,-.569],[s*.664,1.849,-.569],[s*.772,1.341,-.917]],.0068,iron,6);
    b.tube([s*.107,1.857,-.564],[s*.65,1.857,-.564],.0067,black,6);
    for(let j=0;j<5;j++){
      const x=.096+j*.129;
      b.tube([s*x,1.32,-.926],[s*x,1.32,-.949],.0087,iron,6);
    }
    b.at([s*.704,1.203,-1.803],[-.088,0,0],()=>{
      b.box([0,.036,0],[.054,.016,.078],iron,.003);
      b.box([0,.048,.009],[.022,.013,.073],bolt,.003);
    });
    b.tube([s*.771,1.299,-.997],[s*.77,1.291,-.911],.019,black,6);
    b.tube([s*.495,1.219,-1.823],[s*.498,1.179,-1.989],.008,steel,6);
    b.box([s*.841,.523,-2.361],[.098,.092,.043],iron,.009);
    b.tube([s*.841,.523,-2.365],[s*.841,.523,-2.393],.025,bolt,6);
    b.tube([s*.078,.574,-2.483],[s*.078,.564,-2.418],.008,P.bronze,6);
    b.box([s*.992,.435,.667],[.037,.009,.079],stripe);
    b.box([s*.932,.463,-.598],[.136,.008,.026],stripe);
    for(let j=0;j<14;j++){
      b.box([s*.933,.467,-.685+j*.115],[.047,.009,.009],black);
    }
    // Roof fixtures and antenna hardware visible from the chase camera.
    b.box([s*.539,2.061,1.31],[.087,.083,.483],parkerized,.011);
    for(const z of [.886,1.385]){
      b.tube([s*.535,2.037,z],[s*.535,2.082,z],.019,bolt);
      b.box([s*.336,2.233,z],[.033,.008,.036],strap);
    }
    b.tube([s*.831,1.703,1.924],[s*.838,1.826,1.947],.03,black,8);
    for(let j=0;j<6;j++){
      const p=[s*(.832+j*.0018),1.731+j*.014,1.93+j*.0025];
      b.tube(p,[p[0],p[1]+.006,p[2]],.032,iron,7);
    }
    b.box([s*.806,.813,2.214],[.143,.016,.023],iron);
    for(let j=0;j<3;j++){
      const y=.944+.144*j;
      b.box([s*.778,y,2.222],[.163,.008,.016],black);
    }
    b.pipe([[s*.583,.487,2.282],[s*.601,.398,2.349],[s*.498,.387,2.36],[s*.486,.468,2.291]],.016,steel,6);
  }
  // Recovery winch tether. A slack catenary rather than a painted line.
  const cable=[];
  for(let j=0;j<=14;j++){
    const t=j/14;
    cable.push([-.081+.517*t,.561-.11*t-.11*Math.sin(PI*t),-2.495+.081*t]);
  }
  b.pipe(cable,.009,lock,7);
  b.tag('NO STEP',[0,1.233,-1.658],[.314,0,0],[0,-.007,-.071],P.dark);
  b.box([0,2.114,1.527],[.489,.084,.039],strap,.012);
  b.tag('SERIAL',[0,2.115,1.549],[.259,0,0],[0,.058,0],P.sand);
  b.box([0,1.955,1.824],[.343,.041,.08],parkerized,.011);
  b.box([0,1.953,1.868],[.296,.021,.018],P.stop);
  b.tag('FUEL',[.501,1.159,2.374],[.132,0,0],[0,.067,0],P.sand);
  b.tag('CHECK',[-.624,.628,2.136],[.193,0,0],[0,.051,0],P.cream);
  b.at([-.194,1.123,2.286],[0,-PI*.5,0],()=>sidewall(b,.433,.311));
  return b.mesh('Armour fittings',false);
}

function quadDetails(){
  const b=new Forge();
  for(const s of sides){
    // Braided control lines, bar ends and master-cylinder caps.
    b.pipe([[s*.267,1.183,-.351],[s*.221,1.124,-.428],[s*.188,1.065,-.441],[s*.118,.941,-.372]],.0054,P.black,6);
    b.tube([s*.413,1.19,-.309],[s*.447,1.192,-.304],.024,iron,9);
    b.tube([s*.442,1.19,-.304],[s*.451,1.192,-.302],.011,bolt,6);
    b.tube([s*.242,1.202,-.365],[s*.242,1.225,-.365],.028,iron,8);
    b.tube([s*.242,1.222,-.365],[s*.242,1.235,-.365],.03,black,9);
    for(const t of sides){
      const top=[s*.191,.746,.787*t],bottom=[s*.406,.288,.787*t];
      b.tube(mix(top,bottom,.744),bottom,.024,lock);
      b.tube(mix(top,bottom,.733),mix(top,bottom,.779),.044,P.black);
      b.tube([s*.371,.34,t*.694],[s*.419,.34,t*.694],.059,iron,9);
      for(let j=0;j<5;j++)b.tube([s*(.283+j*.018),.344,t*.694],[s*(.295+j*.018),.344,t*.694],.035-j*.001,black,7);
      b.box([s*.451,.779,t*.512],[.104,.019,.052],iron,.003);
      b.tube([s*.426,.777,t*.506],[s*.426,.806,t*.506],.011,bolt,6);
    }
    b.box([s*.215,.96,.953],[.017,.043,.009],lock);
    b.tube([s*.212,.935,.942],[s*.212,.926,.948],.012,bolt);
    b.tube([s*.285,.713,.879],[s*.323,.735,.926],.022,parkerized);
    b.pipe([[s*.252,.942,.919],[s*.254,.88,.969],[s*.319,.833,.944],[s*.323,.781,.873]],.009,strap);
    b.tube([s*.312,.837,.517],[s*.362,.777,.464],.014,steel);
    b.tube([s*.364,.715,-.967],[s*.391,.722,-.968],.007,parkerized,6);
    for(let j=0;j<3;j++)b.tube([s*(.321+.036*j),.714,-.956],[s*(.321+.036*j),.713,-.966],.014,P.light);
    for(let j=0;j<4;j++){
      b.box([s*(.291+j*.049),.715,.986],[.007,.058,.005],P.red);
    }
  }
  b.turn([-.259,.602,.775],[0,.115,1],[[0,.077],[.027,.081,iron],[.034,.084,bolt],[.044,.081,iron]],lock,12);
  b.tag('HAZARD',[0,.446,-1.056],[-.128,0,0],[0,.024,0],stripe);
  b.tube([0,.899,-.21],[0,.912,-.21],.054,P.black,12);
  b.tube([0,.913,-.21],[0,.922,-.21],.041,iron,10);
  return b.mesh('Quad fittings',false);
}

function airframeDetails(){
  const b=new Forge();
  for(const s of sides){
    // Rivet lines follow the loft stations instead of straight screen-space strips.
    for(const i of [3,4,5,6,7]){
      for(let j=2;j<6;j++){
        if(i===3&&j>3)continue;
        const a=shell(s,i,j,.008),d=shell(s,i,j+1,.008);
        for(let k=0;k<4;k++){
          const p=mix(a,d,(k+.5)/4);
          b.tube([p[0]-s*.01,p[1],p[2]],[p[0]+s*.012,p[1],p[2]],.008,iron,5);
        }
      }
    }
    for(const i of [4,5,6]){
      const a=shell(s,i,3,.008),d=shell(s,i+1,3,.008);
      for(let k=0;k<8;k++){
        const p=mix(a,d,(k+.5)/8);
        b.tube(p,[p[0]+s*.007,p[1],p[2]],.0078,bolt,5);
      }
    }
    b.pipe([[s*.675,1.998,.903],[s*.506,1.882,1.649],[s*.323,1.764,2.267]],.011,iron,6);
    b.pipe([[s*.399,2.432,.783],[s*.458,2.451,.984],[s*.513,2.429,1.176]],.014,steel,7);
    b.turn([s*.412,2.203,1.36],[s*.188,.14,1],[[.245,.155],[.267,.159],[.281,.154,black]],iron,14);
    b.tube([s*.329,2.393,1.224],[s*.339,2.416,1.278],.018,bolt,8);
    for(const j of [0,1,2]){
      b.tube([s*.278,2.466,.149+j*.169],[s*.505,2.466,.149+j*.169],.009,black,6);
    }
    b.tag('DANGER',[s*.672,2.211,.269],[0,0,-s*.214],[0,.072,0],P.cream);
    b.tag('CTA',[s*.875,1.293,.351],[0,0,-s*.126],[0,.052,0],P.cream);
    b.tag('NO STEP',[s*.976,.869,.076],[s*.108,0,0],[0,0,-.206],P.cream);
    b.pipe([[s*.831,.977,-.492],[s*.972,.975,-.449],[s*1.012,.955,-.121],[s*1.051,.981,-.027]],.014,black,7);
    for(const k of [-1,1]){
      b.tube([s*.923,.052,k*.892],[s*.923,.052,k*.938],.069,iron,8);
      b.tube([s*.923,.055,k*1.031],[s*.923,.055,k*1.076],.069,iron,8);
    }
    for(let j=0;j<3;j++){
      b.tube([s*.892,.133,.892-j*.652],[s*.988,.133,.892-j*.652],.011,iron,6);
    }
    b.pipe([[s*.682,1.065,1.552],[s*.514,1.059,1.839],[s*.383,1.368,2.152]],.009,edge);
    // Conduit fittings over the tail drive shaft.
    b.tube([s*.073,1.989,3.522],[s*.058,2.034,5.393],.009,iron,6);
    b.pipe([[s*.061,1.966,5.031],[s*.129,1.881,5.142],[s*.104,1.868,5.383]],.009,black,6);
    b.pipe([[s*.063,2.139,5.438],[s*.061,2.662,5.704],[s*.036,2.78,5.773]],.007,iron,6);
    b.tag('16',[s*.057,2.537,5.821],[0,0,-s*.182],[-s*.009,.115,.077],P.cream);
    b.tag('HAZARD',[s*.107,1.638,5.568],[0,0,-s*.18],[0,.024,0],stripe);
  }
  b.box([0,2.274,1.15],[.286,.041,.738],parkerized,.01);
  b.tag('FAN',[0,2.297,1.192],[.21,0,0],[0,0,-.523],black);
  const cable=[];
  for(let j=0;j<9;j++){
    const t=j/8;
    cable.push([0,2.007+.747*t-.071*Math.sin(PI*t),2.313+3.462*t]);
  }
  b.pipe(cable,.005,edge,5);
  return b.mesh('Airframe fittings',false);
}

function mountedEquipment(){
  const b=new Forge(),fabric=coat(0x373931,.88,.043,0,.49);
  // A headset cable snakes from the helmet down to the shoulder radio.
  b.pipe([[.143,1.55,-.137],[.133,1.525,-.099],[.139,1.491,-.057],
    [.171,1.457,-.018],[.177,1.411,.042],[.179,1.367,.098]],.004,P.rubber,5);
  b.pipe([[-.144,1.518,-.153],[-.158,1.492,-.211],[-.135,1.484,-.251],
    [-.07,1.479,-.285],[-.03,1.483,-.291]],.004,black,5);
  b.orb([-.032,1.483,-.291],[.026,.011,.013],P.rubber,8,5);
  b.box([0,1.684,-.099],[.082,.036,.099],fabric,.008,[-.54,0,0]);
  b.box([0,1.693,-.081],[.052,.015,.059],P.dark,.004,[-.54,0,0]);
  b.box([0,1.648,-.292],[.046,.038,.067],P.black,.008);
  b.box([0,1.648,-.327],[.026,.024,.01],iron,.003);
  for(const s of sides){
    b.pipe([[s*.127,1.547,-.141],[s*.145,1.52,-.172],[s*.136,1.492,-.213]],.006,strap,5);
    b.box([s*.145,1.592,-.154],[.02,.027,.109],P.black,.004);
    b.tube([s*.144,1.55,-.152],[s*.156,1.55,-.152],.019,iron,9);
    for(let i=0;i<5;i++)b.box([s*.153,1.61,-.202+i*.023],[.004,.019,.007],parkerized);
    const line=[];
    for(let i=0;i<=8;i++){
      const a=-.99+.245*i;
      line.push([s*.064,1.624+.091*Math.cos(a),-.165+.131*Math.sin(a)]);
    }
    b.pipe(line,.004,fabric,5);
    b.box([s*.131,1.408,-.034],[.052,.037,.057],P.black,.006);
    b.box([s*.131,1.426,-.027],[.033,.011,.028],iron,.003);
    b.at([0,1.202,.104],[-.341,0,0],()=>{
      b.pipe([[s*.149,-.108,.061],[s*.157,.056,.053],[s*.143,.122,.071],
        [s*.122,.137,.103],[s*.119,.119,.146]],.005,strap,5);
      b.box([s*.141,-.121,.114],[.015,.031,.021],iron,.003);
      b.box([s*.118,.062,.157],[.015,.029,.008],P.black,.002);
      b.box([s*.099,-.048,.171],[.012,.193,.014],fabric,.004);
      b.box([s*.101,.025,.182],[.023,.033,.008],parkerized,.002);
    });
    b.box([s*.34,.848,-.061],[.026,.049,.049],fabric,.006,[0,-s*.422,.29*s]);
    b.box([s*.354,.852,-.063],[.013,.044,.031],parkerized,.003,[0,-s*.422,.29*s]);
    b.box([s*.314,.697,-.334],[.072,.022,.007],P.black,.002,[.292,0,0]);
  }
  b.box([0,.947,.207],[.12,.071,.056],fabric,.011);
  b.box([0,.947,.242],[.074,.042,.016],parkerized,.003);
  return b.mesh('Operator equipment',false);
}

function rotorLinkage(){
  const b=new Forge();
  for(let i=0;i<5;i++){
    b.at([0,0,0],[0,i*TAU/5+.243,0],()=>{
      b.tube([.102,.088,.011],[.264,.049,.061],.012,lock,6);
      b.tube([.263,.049,.061],[.348,.012,.078],.013,P.black,6);
      b.tube([.348,.012,.078],[.433,-.012,.068],.009,iron,6);
      b.box([.327,.051,0],[.073,.021,.126],iron,.006);
      b.tube([.324,.053,.032],[.324,.067,.032],.012,lock,6);
      b.tube([.324,.053,-.032],[.324,.067,-.032],.012,lock,6);
      b.tube([.166,-.054,.052],[.243,-.046,.052],.025,parkerized,7);
    });
  }
  return b.mesh('Rotor linkage',false);
}

function lampTrim(){
  const b=new Forge();
  for(const s of sides){
    b.turn([s*.649,.875,-2.322],[0,0,-1],[[0,.089],[.004,.085,lock],[.006,.078,iron],[.006,.071,black]],iron,24,false);
    for(let j=-2;j<=2;j++){
      const y=.023*j,z=Math.sqrt(.079**2-y*y);
      b.tube([s*.649-z,.875+y,-2.329],[s*.649+z,.875+y,-2.329],.0028,parkerized,5);
    }
    for(const z of [-.061,.061])b.tube([s*.649+z,.811,-2.321],[s*.649+z,.936,-2.321],.003,black,5);
  }
  return b.mesh('Lamp bezel',false);
}

export function upgradeVehicle(c){
  let installed=false,precision=false;
  return watchFleetQuality(level=>{
    c.parked=false;
    if(level<2&&c.rider){c.rider.rotation.set(0,0,0);c.rider.position.set(0,0,0);}
    if(level>=4&&!precision&&!c.dead){
      precision=true;
      if(c.kind===0)fitting(c.body,lampTrim(),4,2.43);
      if(c.kind===1)fitting(c.rider,mountedEquipment(),4,7.1);
      if(c.kind===2)fitting(c.rotor,rotorLinkage(),4,11.2);
    }
    if(level<3||installed||c.dead)return;
    installed=true;
    fitting(c.body,[carrierDetails,quadDetails,airframeDetails][c.kind](),3,c.kind===2?26:19);
    if(!c.wheels.length)return;
    const b=new Forge(),quad=c.kind===1;
    sidewall(b,c.wheels[0].r,quad?.263:.379,quad);
    const marks=b.mesh('Raised sidewall',false);
    for(const w of c.wheels)fitting(w.roll,marks.clone(),3,quad?11:14);
  });
}
