import * as T from 'three';
import {Forge, PI, TAU, sides, paints as P, coat, mix} from './fleet-forge.js';
import {vehicleRig,mountWeapon} from './fleet-rover.js';

const air=coat(0x586264,.585,.34,0,1.17),plate=coat(0x687171,.6,.38),
  belly=coat(0x394241,.61,.32),band=coat(0xbe702e,.51,.38),seam=coat(0x283030,.65,.35);
const glass=coat(0x173336,.124,.61,0,.065),tinted=coat(0x202f37,.146,.57,0,.058);
const {dark,black,bolt,steel,recess}=P;
const yAxis=[0,1,0],zAxis=[0,0,1];

// nose -> intake -> tail fairing. Each cross section gives z, keel, beam, crown.
const hull=[
  [-2.347,.88,.227,1.236],[-2.229,.707,.516,1.516],[-1.887,.573,.729,1.885],
  [-1.372,.477,.841,2.173],[-.8,.462,.894,2.33],[.028,.462,.895,2.36],
  [.898,.512,.861,2.311],[1.413,.69,.716,2.194],[1.861,.942,.494,2.048],
  [2.266,1.244,.321,1.994],[2.639,1.405,.24,1.946]
];
const half=[[0,0],[.638,.058],[.91,.205],[.992,.360],[1,.537],[.976,.735],[.873,.894],[.605,.974],[0,1]];
export function shell(s,i,j,out=.0){
  const [z,y,w,t]=hull[i],[x,h]=half[j];
  return [s*(w*x+out),y+(t-y)*h,z];
}
function bodywork(b){
  // The split canopy is built into the airframe. Weatherstrips, defogging
  // rails and wipers follow the same stations as the glass panels.
  for(const s of sides){
    const v=(i,j,o=0)=>shell(s,i,j,o);
    const vertexNormal=(i,j)=>{
      const vec=a=>new T.Vector3(...a);
      const across=vec(v(Math.min(hull.length-1,i+1),j)).sub(vec(v(Math.max(0,i-1),j)));
      const up=vec(j===8?shell(-s,i,7):v(i,j+1)).sub(vec(j===0?shell(-s,i,1):v(i,j-1)));
      return across.cross(up).normalize().toArray();
    };
    for(let i=0;i<hull.length-1;i++)for(let j=0;j<half.length-1;j++){
      const cockpit=i<=3&&j>=4&&j<8;
      const window=i>=4&&i<6&&j>=4&&j<6;
      const mat=cockpit?(j===7?tinted:glass):window?tinted:j<2?belly:i===6&&j>2&&j<7?plate:air;
      const points=[v(i,j),v(i+1,j),v(i+1,j+1),v(i,j+1)];
      const normals=[vertexNormal(i,j),vertexNormal(i+1,j),vertexNormal(i+1,j+1),vertexNormal(i,j+1)];
      if(i<5&&j>=4){
        // Split the broad curved windshield panels for continuous reflections.
        const blend=(values,u,w)=>mix(mix(values[0],values[1],u),mix(values[3],values[2],u),w);
        for(const a of [0,.5])for(const k of [0,.5]){
          const corners=[[a,k],[a+.5,k],[a+.5,k+.5],[a,k+.5]];
          b.smooth(corners.map(([u,w])=>blend(points,u,w)),corners.map(([u,w])=>blend(normals,u,w)),mat);
        }
      }else b.smooth(points,normals,mat);
    }
    const edge=(i,j0,j1,w=.016,p=seam)=>{
      const pts=[];for(let j=j0;j<=j1;j++)pts.push(v(i,j,.002));
      b.pipe(pts,w,p,6);
    };
    const rail=(j,i0,i1,w=.016,p=seam)=>{
      const pts=[];for(let i=i0;i<=i1;i++)pts.push(v(i,j,.002));
      b.pipe(pts,w,p,6);
    };
    rail(4,0,6,.024,belly);rail(7,0,4,.021,belly);rail(6,4,6,.026,belly);
    rail(2,2,7,.009,seam);rail(3,2,7,.006,seam);
    edge(4,1,8,.031,air);edge(5,2,7,.023,air);edge(6,2,7,.031,air);
    edge(7,1,7,.008,seam);edge(2,4,7,.016,belly);
    b.pipe([v(3,4,.01),v(3,5,.01),v(3,6,.01),v(3,7,.01)],.022,belly,7);
    b.pipe([v(0,4),v(0,5),v(0,6),v(0,7),v(0,8)],.018,air,6);
    // Wiper pivots near the lower rail.
    b.pipe([v(1,4,.01),[s*.326,1.394,-2.257],[s*.413,1.519,-2.176]],.012,black,5);
    b.pipe([[s*.317,1.396,-2.267],[s*.398,1.515,-2.184],[s*.485,1.633,-2.073]],.014,black,5);
    for(let i=4;i<6;i++){
      const z=(hull[i][0]+hull[i+1][0])*.5,x=i===4?.896:.874;
      b.box([s*x,1.284,z+.218],[.033,.073,.199],seam,.011);
      b.pipe([[s*(x+.014),1.29,z+.15],[s*(x+.05),1.29,z+.151],[s*(x+.05),1.29,z+.281],[s*(x+.014),1.29,z+.282]],.013,steel,6);
      for(const y of [.987,1.376]){
        b.box([s*(i===4?.89:.883),y,hull[i][0]+.041],[.036,.063,.119],plate,.011);
      }
    }
    b.tag('16',[s*.899,1.067,-.392],[0,0,-s*.398],[s*.018,.261,0],P.cream);
    b.tag('ENTRY',[s*.898,1.287,-.377],[0,0,-s*.167],[s*.002,.044,0],P.cream);
    b.tag('LOGO',[s*.89,1.037,.414],[0,0,-s*.241],[s*.009,.162,0],P.cream);
    b.tag('RIFTLINE',[s*.891,.913,.414],[0,0,-s*.288],[s*.002,.044,0],P.cream);
    for(let j=0;j<7;j++){
      const a=mix(v(4,4,.006),v(5,4,.006),(j+1)*.122);
      const a2=mix(v(5,4,.006),v(6,4,.006),(j+1)*.122);
      for(const p of [a,a2])b.tube(p,[p[0]+s*.014,p[1],p[2]],.009,bolt,5);
    }
    for(let i=0;i<6;i++){
      const y=.924+i*.14;
      b.box([s*(.788+(i<2?-.018:.002)),y,1.146],[.037,.042,.336],seam,.005,[0,s*-.258,0]);
    }
    b.pipe([[s*.836,.741,-.561],[s*.965,.537,-.553],[s*1.013,.537,.731],[s*.861,.79,.739]],.023,belly,7);
    b.tube([s*.977,.554,-.438],[s*1.016,.554,.613],.025,steel,8);
    b.box([s*.831,.929,1.094],[.07,.118,.127],plate,.019);
    const nav=coat(s>0?0x43fa85:0xfb281d,.26,.18,-2,.1);
    b.orb([s*.873,.932,1.085],[.042,.04,.052],nav,7,5);
    // Outboard stores with a faceted pylon and a bank of flare tubes.
    b.box([s*.876,.802,.095],[.474,.122,.523],air,.031,[.041,0,.148*s]);
    b.box([s*1.045,.915,.084],[.186,.175,.418],belly,.034);
    b.turn([s*1.073,.701,-.573],zAxis,[[0,.139],[.056,.175],[.097,.175,plate],
      [.14,.175,band],[.981,.175,air],[1.012,.177,belly],[1.052,.158],[1.084,.147,recess]],belly,12);
    for(let j=0;j<7;j++){
      const x=s*1.073+(j===6?0:.094*Math.cos(j*PI/3)),y=.701+(j===6?0:.094*Math.sin(j*PI/3));
      b.turn([x,y,-.565],[0,0,-1],[[0,.042],[.019,.042],[.024,.034,bolt],[.012,.03,recess]],dark,7);
    }
    b.at([s*.729,1.123,1.465],[0,-s*.384,0],()=>{
      b.box([0,0,0],[.074,.193,.335],belly,.021);
      b.tag('RACK',[s*.039,0,0],[0,0,-s*.292],[0,.161,0],recess);
    });
  }
  b.panel([...half.map((_,j)=>shell(1,0,j)),...half.map((_,j)=>shell(-1,0,j)).reverse().slice(1,-1)],belly);
  b.pipe(hull.slice(0,5).map((_,i)=>shell(1,i,8)),.025,air,7);
  b.box([0,1.06,-2.338],[.298,.106,.084],belly,.027);
  for(const s of sides){
    b.tube([s*.066,1.059,-2.365],[s*.066,1.059,-2.392],.037,P.light,9);
    b.tube([s*.228,.878,-2.175],[s*.276,.824,-2.569],.012,black,6,.007);
  }
  b.box([0,.7,-1.981],[.288,.219,.356],belly,.057);
}

function skids(b){
  for(const s of sides){
    b.pipe([[s*.923,.243,-1.941],[s*.923,.112,-1.746],[s*.923,.056,-1.496],[s*.923,.056,1.678],
      [s*.923,.104,1.846]],.056,dark,10);
    b.tube([s*.923,.241,-1.937],[s*.923,.261,-1.973],.056,band,9,.029);
    b.tube([s*.923,.105,1.832],[s*.923,.107,1.863],.055,black);
    for(const t of sides){
      b.pipe([[s*.923,.058,t*.981],[s*.896,.227,t*.953],[s*.786,.416,t*.931],[s*.516,.604,t*.842]],.044,belly,9);
      b.tube([s*.923,.06,t*.981-.077],[s*.923,.06,t*.981+.077],.067,plate,9);
      b.tube([s*.923,.06,t*1.378],[s*.923,.06,t*1.465],.059,band,9);
      b.box([s*.921,.006,t*.887],[.079,.009,.617],black);
      b.tube([s*.836,.369,t*.944],[s*.597,.602,t*.389],.021,steel,6);
    }
  }
}

function engine(b){
  b.box([0,2.277,.304],[1.036,.301,1.611],belly,.111);
  b.box([0,2.42,.097],[.706,.154,.831],air,.063);
  b.tube([0,2.376,.08],[0,2.579,.08],.321,plate,14,.211);
  for(const s of sides){
    b.turn([s*.41,2.211,-.301],zAxis,[
      [0,.156,recess],[-.042,.168,recess],[-.051,.193,steel],[0,.229,belly],
      [.3,.251,plate],[1.283,.25,air],[1.407,.242,belly],[1.546,.203,plate],[1.741,.162,air]
    ],air,14);
    b.tag('FAN',[s*.411,2.211,-.337],[-.242,0,0],[0,.208,0],dark);
    b.turn([s*.412,2.203,1.36],[s*.188,.14,1],[[0,.16],[.323,.15],[.342,.151,bolt],[.373,.141,steel],
      [.372,.12,black],[.084,.095,recess]],dark,12);
    b.tag('FAN',[s*.662,2.211,.721],[0,0,-s*.423],[0,.127,0],recess);
    b.box([s*.393,2.451,.34],[.199,.066,.533],plate,.023);
    b.tag('NO STEP',[s*.393,2.487,.344],[.139,0,0],[0,0,-.069],P.cream);
    b.tube([s*.216,2.294,-.531],[s*.271,2.483,-.797],.012,black,6,.008);
    b.pipe([[s*.53,1.959,1.423],[s*.665,2.021,1.663],[s*.361,1.921,2.026]],.015,steel);
  }
  b.turn([0,2.451,.08],yAxis,[[0,.185],[.124,.166],[.136,.142,bolt],[.171,.128,black],
    [.228,.119,steel],[.236,.161],[.291,.162,steel],[.304,.094,black],[.518,.086,bolt]],dark,14);
  for(let j=0;j<5;j++)b.at([0,0,.08],[0,j*TAU/5,0],()=>{
    b.tube([.176,2.51,0],[.143,2.725,.038],.022,bolt,6);
    b.tube([.133,2.712,0],[.212,2.899,-.065],.013,steel,6);
  });
}

function tail(b){
  const ring=(z,r,y)=>Array.from({length:12},(_,i)=>[Math.sin(TAU*i/12)*r,y+Math.cos(TAU*i/12)*r,z]);
  const rows=[[2.32,.263,1.654],[2.621,.245,1.673],[3.418,.207,1.745],
    [3.503,.203,1.753],[4.536,.159,1.843],[4.721,.152,1.861],[4.798,.148,1.867],
    [4.947,.141,1.879],[5.486,.121,1.928],[5.726,.118,1.948]];
  b.loft(rows.map(e=>ring(...e)),(i,j)=>i===2?belly:i===4||i===6?band:i===5?P.cream:j>4&&j<8?belly:air);
  b.pipe(rows.map(q=>[0,q[2]+q[1],q[0]]),.021,belly,7);
  for(const s of sides){
    b.tag('GUNSHIP',[s*.229,1.706,3.001],[.032,0,-s*.673],[0,.117,0],P.cream);
    b.tag('DANGER',[s*.128,1.925,5.257],[.016,0,-s*.316],[0,.103,0],P.yellow);
    // Outboard stabilizers and turned-up tips.
    b.loft([[.038,1.866,4.014,.561,.058],[.957,1.912,4.243,.346,.03],[1.063,1.919,4.269,.329,.024]]
      .map(([x,y,z,d,h])=>[[s*x,y-h,z],[s*x,y+h,z],[s*x,y+h*.4,z+d],[s*x,y-h*.6,z+d]]),(i,j)=>i===1?band:air);
    b.box([s*1.002,1.977,4.427],[.022,.172,.232],air,.009,[-.214,0,0]);
    b.orb([s*1.02,1.909,4.459],[.034,.033,.056],s===1?P.cyan:P.stop,7,4);
    b.tube([s*.121,1.748,3.697],[s*.669,1.907,4.355],.012,plate,6);
    b.tube([s*.115,1.643,3.017],[s*.238,1.436,3.311],.01,black,5);
  }
  const fin=[[1.165,5.68,6.012,.024],[1.858,5.337,5.918,.081],[2.121,5.386,5.967,.067],
    [2.688,5.673,6.114,.043],[2.843,5.752,6.155,.034]];
  b.loft(fin.map(([y,start,end,w])=>[[-w,y,start],[w,y,start],[w*.52,y,end],[-w*.52,y,end]]),(i,j)=>i===3?band:j===0?belly:air);
  b.pipe([[0,1.285,5.826],[0,1.008,6.017],[0,.967,6.293]],.018,steel,6);
  b.box([0,2.861,5.898],[.091,.059,.151],dark,.018);
  b.orb([0,2.902,5.899],[.042,.035,.059],coat(0xff3121,.27,.12,-4,.1),8,5);
  b.turn([-.136,1.991,5.609],[1,0,0],[[0,.089],[.066,.128],[.266,.126],[.298,.093,steel],[.375,.088],[.388,.066,bolt],[.456,.046]],belly,10);
}

function mainRotor(){
  const b=new Forge();
  b.turn([0,-.053,0],yAxis,[[0,.163],[.036,.184],[.081,.184,bolt],[.106,.151,steel],[.159,.135,belly],[.199,.094,air]],dark,14);
  for(let i=0;i<5;i++){
    b.at([0,0,0],[0,i*TAU/5+.243,0],()=>{
      b.tube([.113,0,0],[.474,0,0],.046,steel,8,.032);
      b.box([.278,.003,0],[.161,.086,.133],belly,.021);
      b.tube([.289,-.051,0],[.289,.067,0],.03,bolt,8);
      b.tube([.22,-.088,-.067],[.509,-.03,-.052],.012,steel,6);
      const blade=[[.404,.006,.071,0],[.648,.017,.114,0],[3.712,.036,.131,-.035],
        [3.89,.037,.13,-.05],[4.031,.039,.128,-.068],[4.293,.042,.088,-.176]];
      b.loft(blade.map(([x,y,w,z])=>[[x,y-.021,z-w],[x,y+.009,z-w],[x,y+.018,z+w],[x,y-.004,z+w]]),
        (j,k)=>j===2||j===4?P.yellow:k===2?steel:dark);
    });
  }
  return b.mesh('Five-blade rotor',false);
}

function tailRotor(){
  const b=new Forge();
  b.tube([-.046,0,0],[.077,0,0],.066,steel,10,.049);
  for(let i=0;i<4;i++)b.at([0,0,0],[i*PI*.5+.296,0,0],()=>{
    b.tube([0,.022,0],[0,.165,0],.026,dark,7);
    b.box([0,.377,0],[.016,.535,.107],belly,0,[.067,.086,0]);
    b.box([0,.556,.012],[.02,.061,.113],P.cream,0,[.067,.086,0]);
    b.box([0,.657,.018],[.021,.073,.112],P.orange,0,[.067,.086,0]);
  });
  return b.mesh('Tail rotor',false);
}

// Translucent tapered arcs are only drawn while the rotors are moving.
// The blade itself remains geometry, so the stopped machine is inspectable.
function blurMesh(tail=false){
  const g=new T.BufferGeometry(),p=[],c=[],indices=[];
  const r=tail?.696:4.293,n=tail?4:5,N=17;
  for(let j=0;j<n;j++)for(let i=0;i<=N;i++){
    const a=TAU*j/n+TAU*(i/N)*.91/n+(tail?.298:.264),cs=Math.cos(a),ss=Math.sin(a);
    const opacity=.308*(1-i/N)**1.82+.032;
    const idx=p.length/3;
    for(const t of [.17,.88,.94,1]){
      if(tail)p.push(0,r*t*cs,r*t*ss);
      else p.push(r*t*cs,.03,-r*t*ss);
      if(t<.94)c.push(.022,.03,.032,t<.25?opacity*.11:opacity);
      else c.push(.513,.309,.052,opacity*.6);
    }
    if(i>0)for(let k=0;k<3;k++){
      const a=idx+k;indices.push(a-4,a-3,a,a,a-3,a+1);
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(c,4));g.setIndex(indices);
  const m=new T.MeshBasicMaterial({transparent:true,opacity:0,side:T.DoubleSide,vertexColors:true,depthWrite:false});
  m.forceSinglePass=true;
  const mesh=new T.Mesh(g,m);mesh.visible=false;
  return mesh;
}

export function buildHeli(){
  const rig=vehicleRig(),b=new Forge();
  rig.root.name='16 • Scout helicopter';
  bodywork(b);skids(b);engine(b);tail(b);
  rig.body.add(b.mesh('Scout airframe'));
  mountWeapon(rig,[0,.541,-2.012],2);
  const rotor=mainRotor(),small=tailRotor();
  rotor.position.set(0,2.958,.08);small.position.set(.302,1.991,5.609);
  rig.body.add(rotor,small);
  const blur=blurMesh(),tailBlur=blurMesh(true);
  rotor.add(blur);small.add(tailBlur);
  rig.rotor=rotor;rig.tail=small;rig.blurs=[blur,tailBlur];
  return rig;
}
