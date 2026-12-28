import {grenadeTrim,chargeTrim} from './prop-surface.js';
import * as T from 'three';
import {Forge, PI, TAU, sides, paints as P, coat, shade, mix, tickStencils} from './fleet-forge.js';
import {installDetail} from './fleet-lod.js';
import {detailedDevice,disposeDevices} from './fleet-aerial.js';
import {fitting} from './fleet-detail.js';

const yAxis=[0,1,0],zAxis=[0,0,1];
const blink=coat(0xff3524,.23,.13,-5,.08);
const signal=coat(0x0dead9,.22,.1,-4,.08);
const green=coat(0x50fa76,.25,.16,1.32,.11);
const cable=coat(0x191d1b,.74,.08,0,.42);
const teal=coat(0x137878,.5,.31);

function buildDrone(g){
  const b=new Forge();
  const body=coat(0x424648,.53,.46), shell=coat(0x687070,.52,.29);
  b.box([0,.006,0],[.195,.103,.32],body,.025);
  b.box([0,.055,-.015],[.157,.039,.244],shell,.013);
  b.tag('DRONE',[0,.075,-.01],[.121,0,0],[0,0,-.083]);
  b.box([0,-.035,-.036],[.14,.057,.251],P.black,.014);
  b.box([0,.021,.159],[.143,.023,.014],P.recess,.005);
  for(const s of sides){
    b.tube([s*.046,.021,.162],[s*.046,.021,.169],.009,P.lens);
    b.tube([s*.054,.019,-.12],[s*.094,.134,-.156],.003,P.rubber,5);
    b.box([s*.089,-.05,.106],[.015,.066,.024],P.black);
    b.box([s*.097,.012,-.021],[.01,.021,.167],P.recess);
    b.tag('FAN',[s*.103,.012,-.021],[0,0,-s*.148],[0,.017,0],P.steel);
    for(const t of sides){
      const x=.263*s,z=.229*t;
      b.tube([s*.064,.003,t*.09],[x,.022,z],.024,body,6,.014,true,false);
      b.tube([s*.107,.013,t*.116],[x,.031,z],.008,P.steel,5,.007);
      b.turn([x,-.034,z],yAxis,[[0,.014],[.023,.028],[.062,.028],[.069,.026,P.bolt],[.084,.026,P.dark],[.093,.019,P.steel]],P.black,10);
      b.tube([x,-.032,z],[x,-.044,z],.014,t===-1?blink:(s<0?P.stop:green),8,.01);
      b.tube([x,.051,z],[x,.089,z],.009,P.bolt);
      b.tube([s*.14,0,t*.14],[s*.162,-.136,t*.137],.007,P.dark,6);
      b.tube([s*.162,-.136,t*.107],[s*.162,-.136,t*.16],.008,P.rubber,6);
      b.turn([x,.052,z],yAxis,[[0,.149],[.023,.149],[.023,.146,P.steel],[0,.146]],P.dark,20,false);
      for(let j=0;j<3;j++){
        const a=j*TAU/3;
        b.tube([x,.018,z],[x+.148*Math.cos(a),.052,z+.148*Math.sin(a)],.004,P.black,4);
      }
    }
  }
  b.tube([-.087,-.077,.105],[.087,-.077,.105],.021,P.dark);
  b.box([0,-.082,.12],[.117,.084,.108],body,.014);
  b.turn([0,-.08,.165],zAxis,[[0,.042],[.02,.042],[.024,.039,P.steel],[.034,.039],[.037,.032],[.034,.031,P.lens]],P.black,14);
  b.tube([0,-.08,.199],[0,-.08,.204],.026,P.lens,14);
  b.tube([.057,.013,.153],[.057,.013,.166],.006,blink);
  const rotor=new Forge();
  for(const s of sides){
    rotor.panel([[0,.003,-.009*s],[.113*s,0,-.02*s],[.139*s,0,-.016*s],[.121*s,.003,.004*s],[0,.003,.009*s]],P.recess);
    rotor.box([s*.118,.004,-s*.009],[.011,.002,.022],P.orange);
  }
  g.add(b.mesh('Recon drone'));
  const blade=rotor.mesh('Fan',false);
  for(const x of sides)for(const z of sides){
    const r=blade.clone();
    r.position.set(x*.263,.073,z*.229);g.add(r);
  }
}

function buildC4(g){
  const b=new Forge(), canvas=coat(0x98906a,.92,.07);
  b.box([0,0,-.017],[.282,.167,.061],P.olive,.01);
  for(const s of sides){
    b.box([s*.07,0,-.012],[.137,.156,.064],canvas,.009);
    b.box([s*.112,0,-.012],[.029,.167,.07],P.straps,.004);
    b.box([s*.112,-.042,.027],[.034,.027,.012],P.bolt,.003);
    b.box([s*.112,-.042,.035],[.027,.017,.006],P.olive);
    b.box([s*.127,.049,.027],[.011,.043,.007],P.yellow);
  }
  b.box([0,0,.021],[.143,.104,.027],P.black,.006);
  b.box([0,0,.034],[.131,.092,.013],P.dark,.005);
  b.box([-.012,.019,.041],[.085,.034,.003],P.recess);
  b.tag('TIMER',[-.012,.019,.043],[.079,0,0],[0,.026,0],P.stop);
  b.tag('BOMB',[-.026,-.022,.042],[.059,0,0],[0,.029,0],P.white);
  b.tube([.048,.018,.04],[.048,.018,.049],.0055,blink);
  for(let j=0;j<4;j++)for(let i=0;i<3;i++){
    b.box([.013+.012*j,-.011-.01*i,.043],[.009,.008,.006],j===3?P.amber:P.steel);
  }
  for(const x of sides)for(const y of sides)b.tube([x*.06,y*.041,.04],[x*.06,y*.041,.042],.0027,P.bolt,6);
  b.pipe([[-.08,0,.021],[-.092,.034,.039],[-.069,.072,.031],[-.031,.057,.029],[-.021,.046,.028]],.003,P.red);
  b.pipe([[-.074,-.02,.021],[-.083,.023,.037],[-.062,.064,.03],[-.038,.044,.032]],.003,cable);
  b.pipe([[.068,.02,.029],[.081,.031,.039],[.09,.011,.022]],.003,P.yellow);
  g.add(b.mesh('Remote charge'));
  chargeTrim(g);
}

function buildGrenade(g){
  const b=new Forge();
  b.turn([0,-.065,0],yAxis,[[0,.018],[.007,.029],[.02,.036],[.04,.039],[.063,.037],[.078,.029],[.084,.017]],P.olive,14);
  b.tube([0,-.015,0],[0,-.011,0],.039,P.black,14);
  b.tube([0,.004,0],[0,.009,0],.036,P.yellow,14,.033);
  b.turn([0,.019,0],yAxis,[[0,.017],[.005,.017],[.005,.014],[.018,.014,P.bronze],[.025,.01]],P.bolt,10);
  b.box([0,.048,0],[.038,.019,.022],P.green,.0026);
  b.box([.007,.06,0],[.043,.006,.019],P.steel);
  b.box([.036,.035,0],[.006,.054,.02],P.steel,0,[0,0,.35]);
  b.box([.044,-.019,0],[.006,.056,.02],P.steel);
  b.tube([-.007,.048,-.021],[-.007,.048,.022],.003,P.bare);
  b.loop([-.023,.049,.023],zAxis,.019,.00155,P.bare,12);
  b.arcTag('ID',.0395,-.029,0,.029,.014,P.yellow,4);
  g.add(b.mesh('Fragmentation grenade'));
  grenadeTrim(g);
}

function buildSupply(g){
  const b=new Forge(), l=new Forge(), resin=coat(0x4c5340,.79,.12),lid=coat(0x68705b,.75,.17);
  b.box([0,.252,0],[1.061,.47,.637],resin,.041);
  b.box([0,.031,0],[1.04,.063,.624],P.dark,.022);
  b.box([0,.443,0],[1.089,.061,.657],P.black,.024);
  l.box([0,.526,0],[1.085,.132,.65],lid,.036);
  l.box([0,.59,0],[.54,.019,.47],resin,.006);
  l.tag('SUPPLY',[0,.601,0],[.36,0,0],[0,0,-.163],P.cream);
  b.box([0,.487,0],[.978,.012,.571],P.recess);
  for(let i=-5;i<=5;i++){
    b.box([i*.082,.492,0],[.063,.022,.442],P.dark);
    b.box([i*.082,.504,.121],[.047,.005,.056],i%2?P.bolt:P.cyan);
  }
  for(const s of sides){
    b.box([s*.395,.253,0],[.117,.448,.671],shade(resin,1.13),.015);
    l.box([s*.395,.544,0],[.109,.151,.674],lid,.018);
    l.box([s*.395,.619,0],[.074,.012,.44],resin);
    b.box([s*.532,.245,0],[.048,.381,.395],resin,.02);
    b.box([s*.556,.28,0],[.023,.163,.299],P.recess,.012);
    b.pipe([[s*.566,.326,-.111],[s*.577,.231,-.114],[s*.577,.231,.114],[s*.566,.326,.111]],.014,P.dark);
    b.tube([s*.577,.231,-.085],[s*.577,.231,.085],.018,P.black);
    b.box([0,.248,s*.321],[.372,.21,.013],P.olive);
    b.tag('SUPPLY',[0,.25,s*.33],[s*.293,0,0],[0,.128,0]);
    b.box([0,.468,s*.335],[.208,.046,.013],P.recess);
    b.box([0,.468,s*.344],[.168,.019,.01],P.cyan);
    for(const t of sides){
      b.box([s*.486,.223,t*.289],[.141,.41,.094],resin,.018);
      b.box([s*.256,.226,t*.324],[.043,.393,.028],shade(resin,1.19),.009);
      b.box([s*.395,.431,t*.339],[.102,.176,.018],P.black,.006);
      b.box([s*.395,.441,t*.352],[.074,.143,.019],P.bolt,.006);
      b.box([s*.395,.45,t*.363],[.056,.056,.009],P.dark);
      b.box([s*.395,.393,t*.367],[.081,.019,.023],P.steel);
      l.box([s*.492,.53,t*.324],[.064,.059,.017],teal);
      b.box([s*.477,.039,t*.281],[.127,.073,.112],P.black,.013);
    }
  }
  const cap=l.mesh('Hinged lid');
  cap.geometry.translate(0,-.47,.315);
  cap.position.set(0,.47,-.315);
  g.add(b.mesh('Supply case'),cap);
  const front=new Forge(),top=new Forge();
  const gasket=coat(0x171b19,.94,.032,0,.23),cast=coat(0x424b38,.71,.21),seal=coat(0x4a5144,.78,.12);
  const foam=coat(0x252926,.91,.014,0,.16);
  const mag=coat(0x373d37,.55,.32),buckle=coat(0x878879,.41,.63);
  // The interior sits below the raised lid, which turns about its original
  // hinge point. Items stay in their foam slots while only the lid rotates.
  front.box([0,.506,0],[.972,.011,.559],gasket,.004);
  for(let i=0;i<6;i++){
    const x=-.421+i*.081;
    front.box([x,.517,.015],[.078,.016,.399],gasket,.004);
    front.box([x,.531,.034],[.069,.035,.326],mag,.011);
    for(const r of sides)front.box([x+r*.021,.55,.021],[.008,.005,.224],P.black);
    front.box([x,.537,.181],[.073,.044,.029],P.dark,.007);
    front.box([x,.534,-.117],[.065,.026,.047],P.steel,.004);
    front.tube([x-.024,.541,-.149],[x+.017,.541,-.151],.007,P.bronze,7);
    front.tube([x+.017,.541,-.151],[x+.031,.541,-.151],.006,P.bolt,7,.002);
  }
  front.box([.166,.534,.007],[.247,.047,.347],P.straps,.019);
  front.box([.166,.558,.022],[.23,.019,.307],cast,.009);
  front.box([.166,.571,-.005],[.099,.006,.031],P.cream);
  front.box([.166,.572,-.005],[.031,.006,.1],P.cream);
  for(const s of sides){
    front.box([.166,.571,s*.11],[.232,.008,.021],P.straps);
    front.box([0,.344,s*.323],[.494,.012,.021],cast,.003);
    front.box([0,.138,s*.323],[.486,.012,.021],cast,.003);
    for(const x of [-.453,.453]){
      front.box([x,.171,s*.338],[.022,.256,.006],P.olive);
      front.box([x,.297,s*.341],[.036,.016,.012],buckle,.003);
    }
    front.box([s*.577,.33,0],[.007,.022,.256],P.black);
    front.tag('SERIAL',[s*.565,.126,0],[0,0,-s*.204],[0,.063,0],P.cream);
    top.box([s*.272,.596,0],[.025,.013,.488],seal,.004);
    top.box([s*.492,.584,0],[.038,.014,.503],cast,.004);
    top.box([s*.381,.623,0],[.035,.008,.421],P.olive,.003);
    top.box([s*.311,.525,.329],[.012,.067,.008],P.olive);
    top.box([s*.493,.532,.339],[.046,.037,.008],teal,.003);
    for(const t of sides){
      // Rubber feet, captive latch pins and a lock tab.
      const x=s*.395,z=t*.347;
      front.tube([x-.046,.397,z+.016*t],[x+.046,.397,z+.016*t],.011,buckle,8);
      front.tube([x-.027,.472,z+.013*t],[x+.027,.472,z+.013*t],.008,seal,7);
      front.tube([x,.404,z+.016*t],[x,.404,z+.021*t],.008,P.recess,7);
      front.box([x,.437,z+.019*t],[.041,.039,.009],buckle,.005);
      front.box([x,.436,z+.024*t],[.012,.02,.009],P.recess);
      front.box([s*.236,.065,t*.331],[.064,.014,.026],P.dark);
      front.box([s*.292,.078,t*.33],[.04,.01,.022],P.dark);
      top.box([s*.49,.567,t*.309],[.049,.014,.037],P.dark);
      for(let i=0;i<4;i++)top.box([s*(.091+i*.046),.593,t*.241],[.026,.009,.027],P.olive);
    }
  }
  for(let i=0;i<3;i++){
    const z=-.138+i*.14;
    front.tube([.386,.54,z-.062],[.386,.54,z+.043],.037,cast,9);
    front.tube([.386,.54,z+.039],[.386,.54,z+.055],.034,P.yellow,9);
    front.tube([.386,.54,z+.054],[.386,.54,z+.064],.032,mag,9);
  }
  top.box([0,.457,0],[.966,.009,.546],gasket,.004);
  for(let j=-6;j<=6;j++)top.box([j*.07,.448,0],[.046,.024,.472],foam,.008);
  top.tag('WARNING',[0,.434,.046],[.197,0,0],[0,0,.082],P.sand);
  top.box([0,.535,.328],[.229,.081,.009],P.olive,.003);
  top.tag('ID',[0,.535,.334],[.162,0,0],[0,.058,0],P.cream);
  top.tag('HAZARD',[0,.605,.171],[.309,0,0],[0,0,-.023],P.sand);
  fitting(g,front.mesh('Case fittings',false),3,9);
  const coverTrim=top.mesh('Lid fittings',false);
  coverTrim.geometry.translate(0,-.47,.315);
  fitting(cap,coverTrim,3,9);
}

function buildBarrel(g){
  const b=new Forge(),red=coat(0x963324,.54,.31,0,1.38),rust=coat(0x67351f,.8,.45,0,1.6);
  const ring=coat(0xb0583a,.49,.45);
  const levels=[[0,.276],[.004,.289],[.019,.29,ring],[.024,.279,rust],[.274,.279],
    [.288,.293,ring],[.305,.293],[.317,.279],[.369,.279],[.562,.279,coat(0xcfbda0,.7,.2,0,1.25)],
    [.585,.279],[.598,.293,ring],[.614,.293],[.627,.279],[.86,.279],[.866,.29,rust],[.882,.29,ring],
    [.887,.282,ring],[.887,.269,ring],[.866,.269,rust],[.866,.261,shade(red,.87)]];
  b.turn([0,0,0],yAxis,levels,red,24);
  for(const s of sides){
    const x=.178*s,r=s===1?.037:.021;
    b.tube([x,.86,0],[x,.88,0],r,rust,10);
    b.tube([x,.877,0],[x,.886,0],r*.77,P.bolt,8,r*.73,true,false);
    b.box([x,.886,0],[r,.002,.007],P.dark);
  }
  for(let j=0;j<4;j++){
    b.arcTag(j%2?'FIRE':'FUEL',.281,.468,j*PI*.5+PI/24,.189,.146,j%2?red:P.black,6);
    if(!(j%2))b.arcTag('SERIAL',.281,.147,j*PI*.5+PI/24,.134,.065,P.cream,5);
  }
  const regular=b.mesh('Fuel drum');
  // Near drum has a curved, subtly dented silhouette and rolled metal lips.
  // Replacing it at range keeps the number of active draws at one per drum.
  const hi=new Forge(),iron=coat(0x603421,.54,.52),scuffed=coat(0x963b2d,.51,.41);
  const rows=[];
  for(let i=0;i<levels.length;i++){
    const row=levels[i],before=levels[i-1];
    if(before&&row[0]-before[0]>.14){
      for(let j=1;j<=5;j++)rows.push([before[0]+(row[0]-before[0])*j/6,row[1],row[2]||red]);
    }
    rows.push(row);
  }
  hi.turn([0,0,0],yAxis,rows,red,52);
  for(const h of [.018,.277,.308,.59,.618,.865]){
    const r=h<.024||h>.858?.285:h===.277||h===.59?.284:.292;
    hi.turn([0,h,0],yAxis,[[-.003,r-.002],[0,r,iron],[.002,r+.001,scuffed],[.005,r-.006,iron]],ring,52,false);
  }
  hi.turn([0,.868,0],yAxis,[[.001,.121],[.004,.136],[.005,.14,iron],[.001,.152,red]],scuffed,40,false);
  for(const s of sides){
    const x=.178*s,r=s===1?.037:.021;
    hi.turn([x,.865,0],yAxis,[[0,r*1.38],[.006,r*1.31],[.008,r*1.26,iron],[.011,r,scuffed],[.019,r*.97,iron]],rust,18);
    hi.tube([x,.879,0],[x,.892,0],r*.79,P.bolt,8,r*.73,true,false);
    hi.box([x,.893,0],[r,.002,.007],P.dark);
    hi.loop([x,.877,0],yAxis,r*1.03,.0027,iron,16);
  }
  for(let j=0;j<4;j++){
    hi.arcTag(j%2?'FIRE':'FUEL',.2803,.468,j*PI*.5+PI/24,.189,.146,j%2?red:P.black,10);
    if(!(j%2)){
      hi.arcTag('SERIAL',.2803,.147,j*PI*.5+PI/24,.134,.065,P.cream,9);
      hi.arcTag('WARNING',.2803,.724,j*PI*.5-.431,.109,.061,P.cream,8);
    }
  }
  for(const y of [.0,.355,.665]){
    hi.tube([-.277,y+.041,.031],[-.277,Math.min(y+.299,.846),.031],.0043,iron,6);
  }
  // Perturb each ring and its markings together; dents cannot float off the drum.
  for(let k=0;k<hi.positions.length;k+=3){
    const x=hi.positions[k],y=hi.positions[k+1],z=hi.positions[k+2];
    const r=Math.hypot(x,z);
    if(r<.25||y<.024||y>.861)continue;
    const a=Math.atan2(x,z);
    const ridge=Math.exp(-(((a-.568-.62*(y-.708))/.298)**2+((y-.736)/.061)**2));
    const foot=Math.exp(-(((a+.668)/.281)**2+((y-.218)/.062)**2));
    const dent=.012*ridge+.007*foot;
    hi.positions[k]=x*(1-dent/r);hi.positions[k+2]=z*(1-dent/r);
    hi.normals[k+1]+=.295*ridge*(.736-y)/.061+.179*foot*(.218-y)/.062;
  }
  const tier=fitting(g,hi.mesh('Spun rings'),3,10);
  tier.addLevel(regular,100);
  regular.visible=!tier.levels[0].object.visible;
  tier.levels[0].object.castShadow=true;
}

function buildTerminal(g){
  const b=new Forge(),plate=coat(0x767662),shell=coat(0x4c5548,.58,.38);
  b.box([0,.116,0],[.825,.217,.608],P.black,.044);
  b.box([0,.538,-.032],[.736,.802,.462],shell,.041);
  b.box([0,.541,.2],[.566,.626,.032],P.olive,.012);
  b.box([0,.555,.219],[.514,.562,.019],plate);
  b.tag('RADIO',[0,.574,.23],[.36,0,0],[0,.16,0],P.black);
  b.tag('FAN',[0,.361,.231],[.4,0,0],[0,.092,0],P.black);
  b.box([0,.545,-.263],[.549,.629,.045],P.black);
  b.tag('FAN',[0,.507,-.287],[-.476,0,0],[0,.474,0],P.dark);
  for(const s of sides){
    b.box([s*.344,.521,-.037],[.09,.814,.49],plate,.022);
    b.box([s*.344,.536,.214],[.078,.213,.027],P.olive);
    b.box([s*.345,.569,.23],[.055,.039,.017],P.amber);
    b.box([s*.392,.581,-.049],[.013,.43,.303],P.dark);
    b.tag('RACK',[s*.4,.568,-.038],[0,0,-s*.274],[0,.352,0],P.recess);
    b.pipe([[s*.365,.72,.141],[s*.413,.979,.189],[s*.413,1.11,.084],[s*.408,1.105,-.182],[s*.355,.813,-.18]],.017,P.dark,7);
    b.tube([s*.321,1.542,-.17],[s*.321,1.758,-.17],.029,P.dark);
    b.tube([s*.321,1.744,-.17],[s*.321,2.08+(s===1?.018:-.13),-.17],.009,P.black,6,.005);
  }
  b.box([0,.921,0],[.784,.127,.603],P.dark,.028);
  b.at([0,1.003,.129],[.166,0,0],()=>{
    b.box([0,0,0],[.715,.103,.358],plate,.016);
    b.box([-.088,.052,0],[.457,.013,.215],P.black);
    b.tag('RACK',[-.084,.06,.005],[.434,0,0],[0,0,-.185],P.steel);
    b.box([.18,.057,0],[.043,.025,.119],P.cyan);
    b.tube([.257,.045,-.041],[.257,.075,-.041],.033,P.recess);
    b.tube([.257,.07,-.041],[.257,.082,-.041],.028,P.red);
  });
  b.at([0,1.334,-.098],[-.146,0,0],()=>{
    b.box([0,0,0],[.766,.62,.207],shell,.04);
    b.box([0,0,.102],[.683,.526,.043],P.black,.018);
    b.box([0,.036,.127],[.619,.361,.018],P.glass,.007);
    b.tag('DATA',[0,.036,.139],[.595,0,0],[0,.33,0],P.cyan);
    b.tag('SERIAL',[-.141,-.199,.127],[.19,0,0],[0,.076,0],P.cream);
    b.box([0,.262,.152],[.748,.05,.179],shell,.014);
    b.tag('RADIO',[0,.06,-.106],[-.392,0,0],[0,.165,0]);
    b.box([0,-.131,-.106],[.273,.035,.013],P.cyan);
    for(let j=0;j<5;j++)b.box([.062+j*.052,-.188,.127],[.036,.026,.015],j===0?signal:green);
  });
  g.add(b.mesh('Signal relay'));
}

function buildBeacon(g){
  const b=new Forge();
  b.turn([0,.385,0],yAxis,[[0,.067],[.16,.078],[.17,.118,P.bolt],[.302,.118],[.312,.082,P.bolt],
    [.543,.082],[.56,.058,P.yellow],[1.037,.058,P.bare],[1.081,.089,P.dark],[1.137,.089,teal],
    [1.174,.046,P.dark],[1.38,.046,P.steel]],P.dark,12);
  for(let i=0;i<3;i++){
    b.at([0,0,0],[0,PI+i*TAU/3,0],()=>{
      const top=[0,.675,.09],foot=[0,.039,.485],joint=mix(top,foot,.65);
      b.tube(top,joint,.044,P.dark,6,.036);
      b.tube(joint,foot,.029,P.bolt,7);
      b.tube([0,.43,0],mix(joint,foot,.32),.014,P.steel,5);
      b.box(foot,[.133,.065,.167],P.rubber,.013);
      b.tube(mix(joint,foot,-.28),joint,.045,P.orange,7);
      b.tube([0,1.726,.022],[0,1.807,.133],.016,P.black);
      b.tube([0,1.798,.133],[0,2.247,.133],.013,P.black);
      b.box([0,1.648,.046],[.171,.159,.083],P.dark,.018);
      b.tag('BEACON',[0,1.65,.089],[.132,0,0],[0,.072,0],P.cream);
    });
  }
  b.turn([0,1.774,0],yAxis,[[0,.096],[.026,.144],[.074,.144],[.078,.111,P.steel],
    [.206,.111,P.cyan],[.216,.127,P.bolt],[.28,.127,signal],[.29,.111,P.bolt],
    [.392,.111,P.cyan],[.407,.142,P.steel],[.464,.142],[.49,.089],[.531,.077,signal]],P.dark,16);
  g.add(b.mesh('Extraction beacon'));
}

const templates=new Map();
const builders={grenade:buildGrenade,c4:buildC4,drone:buildDrone,supply:buildSupply,barrel:buildBarrel,terminal:buildTerminal,beacon:buildBeacon};
export function createProp(type){
  let base=templates.get(type);
  if(!base){
    if(!builders[type])throw new Error('Unknown field prop: '+type);
    base=new T.Group();base.name=type;
    builders[type](base);
    installDetail(base,type);
    templates.set(type,base);
  }
  const g=base.clone();
  if(type==='supply'){
    const lid=g.getObjectByName('Hinged lid');
    g.userData.open=t=>{lid.rotation.x=-1.61*t};
  }
  if(type==='drone'){
    g.userData.update=t=>{
      tickStencils(t);
      for(let j=1;j<5;j++)g.children[j].rotation.y=t*(j===1||j===4?87:-87)+j;
    };
    return detailedDevice(g,'recon');
  }
  else if(type==='beacon'||type==='terminal'||type==='c4')g.userData.update=t=>tickStencils(t);
  return g;
}
export function disposeProps(){
  disposeDevices();
  // Cloned parts, in particular the four drone rotors, share one buffer.
  const geometry=new Set();
  for(const o of templates.values())o.traverse(m=>{if(m.geometry)geometry.add(m.geometry)});
  for(const g of geometry)g.dispose();
}
