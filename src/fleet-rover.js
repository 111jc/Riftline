import * as T from 'three';
import {Forge, PI, TAU, sides, paints as P, coat} from './fleet-forge.js';

const steel=P.steel, dark=P.dark, black=P.black, rubber=P.rubber, voidP=P.recess;
const paint=coat(0x807d61,.62,.29,0,1.25), armor=coat(0x6e7057,.67,.32,0,1.22);
const boot=coat(0x434537,.72,.33),stripe=coat(0xd2a34c,.6,.31);
const trim=coat(0x333830,.57,.39);
const rTire=coat(0x292a27,.86,.07,0,.96), tread=coat(0x323330,.83,.07,0,1.04);
const yAxis=[0,1,0], xAxis=[1,0,0],forward=[0,0,-1];

// The profile is authored along the axle. Half shafts, tread blocks, raised
// sidewalls and hub hardware all spin together. Positive X is outboard.
function tyre(b,r,w,quad=false,spare=false){
  const n=quad?22:26, h=w*.5, rim=quad?.47:.546;
  b.turn([0,0,0],xAxis,[
    [-h*.79,r*.42,voidP],[-h*.91,r*.62,rTire],[-h*.94,r*.82],[-h*.79,r*.932],
    [h*.79,r*.932,black],[h*.94,r*.824],[h*.977,r*.767],[h*.972,r*.718,tread],
    [h*.959,r*.704],[h*.95,r*(rim+.044)],[h*.906,r*(rim+.012),black],[h*.914,r*rim,voidP]
  ],rTire,n);
  const count=quad?18:21;
  for(let i=0;i<count;i++){
    b.at([0,0,0],[i*TAU/count,0,0],()=>{
      for(const s of sides){
        b.box([s*w*.238,r*.944,s*r*.034],[w*.45,r*.102,r*.153],i%3===0?rTire:tread,0,[0,s*.24,0]);
        if(s>0||!spare)b.box([s*w*.431,r*.879,s*r*.063],[w*.107,r*.126,r*.129],tread,0,[0,s*.15,-s*.32]);
      }
    });
  }
  const rimR=r*rim;
  b.turn([0,0,0],xAxis,[[h*.913,rimR*.99],[h*.97,rimR],[h*1.008,rimR*.96,steel],
    [h*1.006,rimR*.916],[h*.945,rimR*.88],[h*.928,rimR*.72],[h*.88,rimR*.691,voidP],[h*.85,rimR*.33,voidP]],quad?black:trim,n);
  b.turn([0,0,0],xAxis,[[h*.851,rimR*.376],[h,rimR*.33],[h*1.042,rimR*.266],[h*1.103,rimR*.25,black],
    [h*1.111,rimR*.181,steel],[h*1.126,rimR*.163,dark]],quad?steel:trim,10,true,false);
  for(let i=0;i<(quad?6:8);i++){
    b.at([0,0,0],[i*TAU/(quad?6:8),0,0],()=>{
      b.box([h*.924,rimR*.517,0],[h*.109,rimR*.483,rimR*.169],quad?dark:boot,0,[0,0,.037]);
      b.tube([h*.947,rimR*.361,0],[h*1.013,rimR*.361,0],rimR*.051,P.bolt,6,rimR*.046,true,false);
      b.tube([h*.948,rimR*.812,0],[h*.989,rimR*.812,0],rimR*.043,quad?steel:P.bolt,5);
    });
  }
}

function attachWheels(base,r,w,x,z,quad=false){
  const wheel=new Forge();tyre(wheel,r,w,quad);
  const model=wheel.mesh('All-terrain tire');
  const wheels=[];
  for(const end of sides)for(const side of sides){
    const steer=new T.Group(), roll=model.clone();
    steer.position.set(x*side,r,z*end);
    roll.scale.x=side;
    steer.add(roll);
    base.add(steer);
    wheels.push({steer,roll,end,side,x:x*side,z:z*end,r});
  }
  return wheels;
}

// A vehicle has a wheel carrier and a separately sprung hull. The remote
// weapon can therefore track a world-space target independently of body roll.
export function vehicleRig(){
  const root=new T.Group(), body=new T.Group();
  root.add(body);
  return {root,body,wheels:[],weapon:null};
}
export function mountWeapon(rig,origin,kind){
  const base=new T.Group(),pivot=new T.Group(),yawPart=new Forge(),gun=new Forge();
  rig.body.add(base);base.position.set(...origin);base.add(pivot);
  let length;
  if(kind===0){
    yawPart.turn([0,0,0],yAxis,[[0,.39],[.097,.391],[.113,.352,steel],[.143,.348,trim],[.178,.32,armor]],dark,18);
    yawPart.box([0,.22,.039],[.606,.197,.446],armor,.038);
    for(const s of sides){
      yawPart.box([s*.184,.314,.019],[.077,.344,.336],trim,.022,[.084,0,0]);
      yawPart.tube([s*.183,.369,.021],[s*.241,.369,.021],.082,steel,10);
      yawPart.tube([s*.233,.369,.021],[s*.253,.369,.021],.053,dark,8);
    }
    yawPart.box([-.346,.302,.056],[.218,.321,.352],P.olive,.016);
    yawPart.box([-.346,.464,.056],[.229,.036,.368],boot,.009);
    yawPart.tag('ID',[-.461,.316,.052],[0,0,.209],[0,.092,0]);
    yawPart.box([.338,.323,.02],[.185,.222,.316],armor,.023);
    yawPart.box([.338,.33,-.142],[.154,.164,.025],black);
    yawPart.tube([.342,.338,-.15],[.342,.338,-.173],.065,dark,12);
    yawPart.tube([.342,.338,-.173],[.342,.338,-.176],.053,P.lens,12);
    pivot.position.set(0,.37,.02);
    gun.box([0,.007,-.092],[.213,.206,.668],dark,.026);
    gun.box([0,.099,-.105],[.184,.043,.557],black,.013);
    gun.box([0,.136,.04],[.089,.075,.138],trim,.009);
    gun.turn([0,0,-.4],forward,[[0,.079],[.091,.077],[.107,.057,steel],[.423,.056],[.446,.044,steel],
      [.818,.037,black],[.849,.053,dark],[.983,.052],[.986,.038,steel],[.958,.036,voidP]],dark,12);
    for(let i=0;i<5;i++)gun.tube([0,0,-.543-i*.053],[0,0,-.555-i*.053],.06,black,10);
    for(let i=0;i<4;i++)gun.tube([-.142,.036,-.347+i*.05],[-.257,.035,-.347+i*.05],.017,P.bronze,6);
    length=1.39;
  }else{
    const air=kind===2;
    const scale=air?1:.76;
    yawPart.tube([0,air?.113:-.113,0],[0,0,0],air?.138:.087,dark,10);
    yawPart.orb([0,0,0],[.152*scale,.142*scale,.152*scale],trim,12,7);
    for(const s of sides)yawPart.tube([s*.102,0,0],[s*.167*scale,0,0],.059,steel);
    gun.box([0,0,-.092],[.137,.114,.326],dark,.018);
    gun.box([0,.071,-.138],[.081,.084,.138],black,.008);
    gun.tube([0,.083,-.193],[0,.083,-.222],.029,P.lens);
    gun.turn([0,0,-.211],forward,[[0,.047],[.202,.046],[.219,.03,steel],
      [.527,.028,black],[.529,.041],[.633,.041],[.637,.029,steel],[.612,.028,voidP]],dark,10);
    gun.tube([0,0,-.285],[0,0,-.31],.051,steel,10);
    if(!air)gun.box([-.085,-.036,-.094],[.093,.16,.169],P.olive,.013);
    length=.848;
    if(!air){base.scale.setScalar(.73);}
  }
  const mesh=gun.mesh('Stabilized weapon');
  const muzzle=new T.Object3D();muzzle.position.z=-length;
  pivot.add(mesh);mesh.add(muzzle);base.add(yawPart.mesh('Gimbal'));
  rig.weapon={base,pivot,mesh,muzzle};
}

// Width at floor and beltline are specified separately to form sloped armour.
function wedge(b,rows,p){
  b.loft(rows.map(([z,bottom,w0,top,w1])=>[[-w0,bottom,z],[w0,bottom,z],[w1,top,z],[-w1,top,z]]),p);
}

function roverFront(b){
  wedge(b,[[-2.216,.563,.753,1.032,.787],[-1.882,.542,.688,1.145,.781],[-.858,.516,.662,1.25,.819]],paint);
  wedge(b,[[-2.208,1.021,.747,1.078,.706],[-1.916,1.076,.782,1.175,.736],[-.818,1.172,.821,1.287,.749]],armor);
  b.box([0,1.228,-1.373],[.794,.092,.818],paint,.041,[-.105,0,0]);
  b.box([0,1.198,-1.787],[.634,.047,.038],voidP,.008);
  b.tag('LOGO',[0,1.283,-1.342],[.347,0,0],[0,-.035,-.337],P.cream);
  for(const s of sides){
    b.box([s*.569,1.234,-1.275],[.161,.026,.568],trim,.008,[-.102,0,0]);
    for(let i=0;i<7;i++)b.box([s*.569,1.226+i*.0068,-1.461+i*.065],[.137,.021,.032],steel,0,[-.257,0,0]);
    b.box([s*.698,1.165,-1.788],[.082,.093,.082],black,.013);
    b.box([s*.698,1.212,-1.787],[.065,.054,.108],steel,.009);
  }
  b.box([0,.827,-2.213],[1.029,.485,.078],trim,.026);
  b.box([0,.83,-2.25],[.929,.378,.056],voidP,.013);
  for(let i=-7;i<=7;i++)b.box([i*.06,.839,-2.279],[.022,.337,.024],boot);
  for(let i=0;i<6;i++)b.box([0,.689+.056*i,-2.279],[.899,.01,.013],dark);
  b.box([0,.861,-2.299],[.18,.114,.024],armor,.011);
  b.tag('LOGO',[0,.861,-2.316],[-.153,0,0],[0,.077,0],P.white);
  for(const s of sides){
    b.box([s*.696,.854,-2.202],[.368,.423,.128],paint,.033);
    b.box([s*.695,.864,-2.264],[.324,.281,.045],black,.017);
    b.turn([s*.649,.875,-2.28],forward,[[0,.112],[.021,.111],[.028,.096,P.bolt],[.032,.082,steel],[.041,.071,P.light]],dark,12);
    b.box([s*.807,.889,-2.288],[.057,.119,.039],P.amber,.011);
    b.box([s*.695,.757,-2.29],[.259,.032,.021],P.light);
    b.box([s*.879,.782,-2.051],[.034,.058,.119],P.amber);
    b.pipe([[s*.582,1.036,-2.217],[s*.583,1.072,-2.351],[s*.854,1.072,-2.351],[s*.854,.595,-2.33]],.024,trim);
    b.pipe([[s*.523,.613,-2.381],[s*.523,1.041,-2.38],[s*.418,1.132,-2.357],[s*.1,1.132,-2.357]],.032,trim);
  }
  b.tube([-.167,1.132,-2.357],[.167,1.132,-2.357],.032,trim);
  b.box([0,.553,-2.252],[1.921,.198,.248],trim,.053);
  b.box([0,.543,-2.369],[.815,.215,.127],dark,.036);
  b.box([0,.566,-2.43],[.396,.119,.044],voidP,.013);
  b.tube([-.141,.557,-2.449],[.141,.557,-2.449],.042,P.bolt,10);
  for(let i=-5;i<=5;i++)b.tube([i*.022-.005,.557,-2.449],[i*.022+.004,.557,-2.449],.044,dark,8);
  b.box([0,.399,-2.152],[.968,.063,.418],steel,.023,[.329,0,0]);
  for(const s of sides){
    b.box([s*.701,.537,-2.368],[.254,.087,.037],black,.014);
    b.box([s*.701,.54,-2.39],[.173,.034,.018],P.light);
    b.box([s*.439,.484,-2.365],[.087,.118,.078],P.bolt,.014);
    b.loop([s*.439,.423,-2.414],[0,0,1],.063,.015,P.orange,9);
  }
}

function armoredCab(b){
  wedge(b,[[-.952,.433,.67,1.234,.915],[.91,.433,.67,1.234,.915]],armor);
  wedge(b,[[-.788,.579,.897,1.208,.918],[.813,.579,.897,1.208,.918]],paint);
  // Tapered canopy, with an uninterrupted roof rail down both sides.
  wedge(b,[[-.911,1.215,.912,1.302,.884],[-.481,1.215,.912,1.924,.742],
    [1.714,1.215,.887,1.924,.745],[2.093,1.215,.884,1.602,.789]],armor);
  b.box([0,1.941,.619],[1.561,.089,2.325],paint,.043);
  b.box([0,1.986,.033],[1.362,.032,.998],armor,.016);
  for(const s of sides){
    // Armoured split windscreen with inset glazing and swept wipers.
    const pane=[[s*.026,1.313,-.925],[s*.815,1.313,-.925],[s*.689,1.889,-.526],[s*.026,1.889,-.526]];
    const inner=[[s*.061,1.347,-.912],[s*.762,1.347,-.912],[s*.652,1.85,-.563],[s*.061,1.85,-.563]];
    b.panel(pane,trim);b.panel(inner,P.glass);
    b.pipe([...pane,pane[0]],.024,paint,6);
    b.pipe([...inner,inner[0]],.012,black,6);
    b.tube([s*.292,1.329,-.941],[s*.436,1.486,-.841],.012,black,5);
    b.tube([s*.207,1.396,-.9],[s*.634,1.56,-.793],.013,rubber,5);
    b.box([s*.526,1.918,-.535],[.392,.057,.076],trim,.014);
    for(let i=0;i<5;i++)b.box([s*(.381+i*.072),1.92,-.574],[.053,.029,.014],P.light);
    for(const id of [0,1]){
      const start=id?.107:-.786,end=id?.928:.078,cz=.5*(start+end),length=end-start;
      const X=(y,d=0)=>s*(.921-.226*(y-1.214)+d);
      const startTop=id?.107:-.419;
      const frame=[[X(1.229),1.229,start],[X(1.229),1.229,end],
        [X(1.868),1.868,end],[X(1.868),1.868,startTop]];
      b.panel(frame,trim);b.pipe([...frame,frame[0]],.021,paint,6);
      const glass=[[X(1.304,.009),1.304,start+.098],[X(1.304,.009),1.304,end-.074],
        [X(1.799,.009),1.799,end-.074],[X(1.799,.009),1.799,startTop+.041]];
      b.panel(glass,P.glass);b.pipe([...glass,glass[0]],.018,rubber,6);
      b.box([s*.918,.927,cz],[.058,.637,length],trim,.012);
      b.box([s*.949,.939,cz],[.045,.601,length-.031],id?armor:paint,.018);
      b.box([s*.968,.702,cz],[.026,.145,length-.074],armor,.009);
      b.box([s*.982,1.12,end-.173],[.026,.076,.196],trim,.011);
      b.pipe([[s*.988,1.124,end-.242],[s*1.018,1.127,end-.243],[s*1.018,1.127,end-.103],[s*.988,1.124,end-.102]],.014,steel,5);
      for(const y of [.749,1.137]){
        b.box([s*.978,y,start+.044],[.042,.083,.141],boot,.006);
        b.tube([s*1.002,y-.052,start+.014],[s*1.002,y+.052,start+.014],.019,steel,6);
        b.tube([s*.994,y,start+.08],[s*1.004,y,start+.08],.014,P.bolt,6);
      }
      if(!id){
        b.tag('07',[s*.975,.937,cz+.033],[0,0,-s*.321],[0,.215,0]);
        b.tag('RIFTLINE',[s*.986,.703,cz],[0,0,-s*.35],[0,.055,0],boot);
      }else{
        b.tag('LOGO',[s*.975,.947,cz],[0,0,-s*.214],[0,.157,0],P.cream);
        b.tag('SERIAL',[s*.975,.835,cz],[0,0,-s*.175],[0,.057,0],P.cream);
      }
    }
    // Side rear quarter, mirror and grab rails.
    b.box([s*.788,1.572,1.327],[.094,.428,.586],trim,.018,[0,0,s*.22]);
    b.box([s*.838,1.578,1.327],[.034,.324,.48],P.glass,.01,[0,0,s*.22]);
    for(let i=0;i<3;i++)b.tube([s*.898,1.374,1.157+.171*i],[s*.81,1.804,1.157+.171*i],.014,trim,6);
    b.pipe([[s*.889,1.252,-.673],[s*1.127,1.352,-.708],[s*1.13,1.596,-.649],[s*.832,1.617,-.545]],.02,trim);
    b.box([s*1.109,1.479,-.679],[.137,.243,.086],dark,.027,[0,-s*.32,0]);
    b.box([s*1.095,1.481,-.635],[.103,.19,.016],P.glass,.006,[0,-s*.32,0]);
    b.pipe([[s*.771,.467,-.793],[s*1.003,.399,-.765],[s*1.003,.399,.805],[s*.771,.467,.82]],.038,trim);
    b.box([s*.925,.431,.004],[.178,.042,1.489],boot,.012);
    for(let i=0;i<13;i++)b.box([s*.94,.455,-.69+i*.115],[.168,.016,.035],steel);
    b.pipe([[s*.69,1.965,-.371],[s*.687,2.044,-.325],[s*.687,2.044,1.654],[s*.69,1.93,1.686]],.022,trim);
    for(const z of [.172,.842,1.43])b.tube([s*.689,1.946,z],[s*.689,2.044,z],.022,trim);
  }
  b.tube([0,1.279,-.938],[0,1.919,-.5],.038,armor,6);
  for(let j=0;j<3;j++)b.tube([-.693,2.041,.8+j*.376],[.693,2.041,.8+j*.376],.019,dark);
  b.box([0,2.121,1.187],[.973,.162,.639],P.olive,.052);
  b.box([0,2.204,1.187],[.951,.049,.593],P.green,.021);
  for(const x of sides){
    b.box([x*.306,2.143,1.187],[.062,.19,.641],P.straps,.015);
    b.box([x*.306,2.242,1.187],[.078,.012,.095],P.bolt);
  }
  b.tag('ID',[0,2.232,1.199],[.289,0,0],[0,0,-.16]);
}

function roverRear(b){
  wedge(b,[[.817,.416,.669,1.244,.885],[2.111,.516,.706,1.241,.882]],armor);
  b.box([0,.996,2.11],[1.694,.916,.043],paint,.019);
  b.box([0,1.073,2.142],[1.214,1.019,.052],trim,.017);
  b.box([0,1.073,2.173],[1.147,.972,.041],armor,.012);
  b.box([0,1.471,2.202],[.859,.2,.039],black,.011);
  b.box([0,1.466,2.224],[.754,.157,.016],P.glass,.007);
  b.at([-.194,1.123,2.286],[0,-PI*.5,0],()=>tyre(b,.433,.311,false,true));
  b.box([.492,1.004,2.24],[.348,.56,.205],boot,.019);
  b.box([.492,1.003,2.317],[.326,.507,.107],P.green,.023);
  b.box([.492,1.003,2.364],[.316,.052,.043],trim,0,[0,0,.798]);
  b.box([.492,1.003,2.364],[.316,.052,.043],trim,0,[0,0,-.798]);
  b.tube([.576,1.229,2.294],[.576,1.337,2.294],.045,black,8);
  b.pipe([[.358,1.222,2.296],[.36,1.335,2.296],[.518,1.335,2.296],[.518,1.224,2.296]],.02,armor);
  b.box([.493,.933,2.387],[.363,.061,.014],trim);
  b.box([0,.473,2.164],[1.947,.231,.304],trim,.053);
  b.box([0,.517,2.314],[.451,.162,.021],black);
  b.tag('APC',[0,.517,2.328],[.385,0,0],[0,.126,0]);
  b.box([0,.387,2.303],[.14,.106,.206],dark,.032);
  b.tube([0,.33,2.375],[0,.425,2.375],.038,steel);
  b.orb([0,.411,2.375],[.047,.047,.047],P.bolt,8,5);
  b.at([0,1.775,1.923],[-.705,0,0],()=>{
    b.box([0,0,0],[1.223,.276,.036],armor,.015);
    b.box([0,.024,.021],[.516,.182,.037],trim,.013);
    b.tag('RANGER',[0,.027,.044],[.407,0,0],[0,.107,0],P.cream);
    for(const s of sides){
      b.box([s*.426,.031,.018],[.273,.074,.022],trim,.006);
      b.box([s*.426,.031,.034],[.23,.026,.018],P.stop);
      b.box([s*.422,-.073,.021],[.241,.026,.012],stripe);
      b.tube([s*.732,.096,0],[s*.732,-.114,.006],.019,boot,6);
    }
  });
  b.tag('CHECK',[.504,1.392,2.196],[.134,0,0],[0,.064,0]);
  for(const s of sides){
    b.box([s*.778,1.029,2.157],[.182,.47,.096],trim,.027);
    for(let j=0;j<3;j++){
      b.box([s*.778,.88+j*.145,2.209],[.134,.105,.046],j===2?P.amber:j===1?P.stop:P.red,.013);
    }
    b.box([s*.752,.47,2.312],[.213,.047,.021],P.stop);
    b.box([s*.892,.482,2.059],[.317,.278,.032],rubber);
    b.tube([s*.806,1.51,1.916],[s*.908,2.523,2.029],.008,black,5,.005);
    b.tube([s*.803,1.465,1.916],[s*.836,1.823,1.954],.025,trim,6,.017);
  }
  b.turn([-.557,.323,2.059],[0,-.08,1],[[0,.071],[.215,.066],[.221,.061,P.bolt],[.177,.057,voidP]],steel,10);
}

function rover(){
  const rig=vehicleRig(),b=new Forge();
  rig.root.name='07 • Scout carrier';
  b.box([0,.494,0],[1.281,.245,4.038],black,.036);
  b.box([0,.355,.049],[1.061,.144,2.156],dark,.038);
  for(const s of sides)for(const t of sides){
    const z=t*1.434;
    const arch=[[-.668,.593],[-.441,1.042],[-.308,1.111],[.318,1.111],[.465,1.04],[.665,.591]];
    const band=arch.map(([p,y])=>[[s*.645,y-.075,z+p],[s*1.08,y-.075,z+p],[s*1.08,y,z+p],[s*.645,y+.058,z+p]]);
    b.loft(band,(i,j)=>j===0?rubber:j===1?boot:armor);
    b.pipe(arch.map(([p,y])=>[s*1.078,y-.054,z+p]),.025,trim,6);
    for(const [p,y] of arch)b.tube([s*1.077,y-.025,z+p],[s*1.091,y-.025,z+p],.015,P.bolt,6);
    b.tube([0,.47,z],[s*.854,.47,z],.087,dark);
    b.box([s*.677,.64,z],[.083,.579,1.037],black,.031);
    b.box([s*.828,.712,t*2.061],[.311,.219,.188],armor,.021);
  }
  roverFront(b);armoredCab(b);roverRear(b);
  rig.body.add(b.mesh('Composite armor'));
  rig.wheels=attachWheels(rig.root,.47,.379,.867,1.434);
  mountWeapon(rig,[0,1.998,.087],0);
  return rig;
}

export function buildRover(){return rover();}
export {attachWheels};
