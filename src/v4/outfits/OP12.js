// CH04 · 夜莺 · 夜间巡防. Four independently weighted flared coat panels,
// an asymmetric ceramic arm guard and one left forearm display.
import {frame,armFrame,choose,steps,mix,lerp,profile,ease,pi,tau,D,sin,cos,abs,max,min,sp,
  tape,plate,band,cushion,buckle,harness,chestWrap,fastener,beltRadio} from './OP09-12-parts.js';

const shell=0xe2ddd0,ivory=0xd8d3c7,bone=0xc2bdb2,crease=0x635e5a;
const dark=0x27252f,bandColor=0x343140,indigo=0x3e3a52,seam=0x8a7294,violet=0xa074be;

function helmet(k){
  k.part('composite-crown');
  const f=frame(k,'Head');
  const dome=(a,v,r=0)=>{
    const t=(.997-v)*pi/2,c=cos(a),s=sin(a);
    const h=1716+24*c+8*cos(2*a)+20*s*s*s*s;
    return [(98+r)*s*sin(t),h+(1849-h)*cos(t)+r*cos(t),6+(113+r)*c*sin(t)];
  };
  const n=choose(f,36,24,14);
  f.patch(0x4b484b,n,5,(u,v)=>dome(u*tau,v-0.048,-2),{wrap:true,double:true});
  f.patch(0xded7ca,n,choose(f,12,8,4),(u,v)=>[...dome(u*tau,v),.95+.04*cos(6*u*tau)],{wrap:true});
  if(f.d){
    f.tube(dark,steps(n-1,(_,i)=>dome(tau*i/n,0,-1)),3.1,{n:6,closed:true});
    for(const s of [-1,1]){
      const arc=steps(16,t=>dome(s*mix(.28,1.24,t),mix(.04,.647,t),.85));
      f.tube(crease,arc,.87,{n:4});
      const rear=steps(12,t=>dome(s*mix(1.84,2.88,t),.624-.31*t,1.3));
      f.tube(crease,rear,.82,{n:4});
      for(let j=0;j<2;j++){
        const strip=(u,v)=>dome((.55+j*.42+u*.62)*s,.135+j*.186+.099*u+(v-.5)*(.067+.022*sin(pi*u)),1.3);
        f.patch(dark,8,2,strip,{double:true});
        if(f.d===2)f.tube(0xf0e7d9,steps(8,t=>strip(t,1)),1,{n:4});
      }
      const seamPath=[[.28,.04],[.33,.28],[.52,.48],[.93,.61],[1.53,.66],[2.08,.62],[2.68,.49],[2.81,.19]];
      f.tube(0x857d72,seamPath.map(([a,v])=>dome(a*s,v,1)),1,{n:4,segments:18});
    }
    f.tube(0x776e65,steps(11,t=>dome(0,.42+t*.58,.7)),1.1,{n:4});
  }
  k.part('violet-panoramic-visor');
  const visor=(u,v,d=0)=>{
    const t=u*2-1,dist=abs(t);
    const y0=1679+13*dist*dist+13*(1-ease(dist/.19))-3*sin(dist*pi);
    return [t*(87+v*3),mix(y0,1739-4*dist,v),131-47*t*t+2.4*sin(v*pi)+d];
  };
  f.patch(0x785499,choose(f,42,24,12),choose(f,8,5,3),(u,v)=>{
    const g=.48+.31*v+.25*sin(3*u*pi)**2+cos((u-.22)*5*pi)**12*.94+.25*cos(11*u*pi)**6;
    return [...visor(u,v),[g,.89*g+.06,g+.08]];
  },{mat:'glass',double:true});
  f.tube(dark,steps(20,u=>visor(u,1,-.5)),4.3,{n:7});
  if(f.d)f.tube(0x9c75b3,steps(30,u=>visor(u,0,.5)),1.36,{mat:'glass',n:5});
  for(const s of [-1,1]){
    const ear=f.sub([s*85,1697,-5],[0,s*pi/2,0]);
    k.part(s>0?'headset-L':'headset-R');
    ear.ell(dark,[0,0,0],[97,109,37],{n:12});
    ear.rod(bone,[0,0,4],[0,0,19],46,{r2:43,n:22});
    ear.rod(0x3b3841,[0,0,19],[0,0,26],33,{n:20});
    ear.rod(0x515059,[0,0,26],[0,0,27],27,{n:20,mat:'metal'});
    const tem=f.sub([s*86,1717,57],[0,s*1.32,.02]);
    tem.box(dark,[0,0,0],[80,39,11],{r:5});
    if(f.d){
      ear.rod(0x393842,[0,0,27],[0,0,28],24,{n:20,mat:'fabric'});
      for(const j of [-1,1])ear.rod(0x675f59,[38*j,0,16],[38*j,0,21],2.2,{n:7,mat:'metal'});
      f.rod(0x37303b,[s*82,1724,88],[s*83,1724,97],3,{n:7,mat:'metal'});
    }
    f.tube(dark,[[s*86,1666,14],[s*66,1621,31],[s*46,1598,45],[0,1591,50]],7,{mat:'fabric',n:7});
  }
  f.tube(0x35333b,[[102,1678,23],[95,1663,62],[84,1656,87],[56,1644,118],[34,1640,124]],3.6,{n:6});
  f.ell(0x302d36,[32,1640,123],[28,16,17],{n:12,mat:'fabric'});
}

function shoulder(k){
  // Only the left shoulder carries ceramic. The top cap moves partly with
  // the clavicle, the lower two floating lames follow the upper arm.
  const axis=armFrame(k);
  const shoulderWeight=(x,y)=>{
    const t=ease(((x-193)*.6157-(y-1461)*.788+98)/119);
    return {'UpperArm.L':.25+.75*t,'Clavicle.L':.65*(1-t),Chest:.1*(1-t)};
  };
  for(let j=0;j<3;j++){
    k.part('ceramic-lame-L-'+(j+1));
    const f=axis.sub([0,0,0],[0,0,0],j?'UpperArm.L':shoulderWeight);
    const point=(u,v,r=0)=>{
      const a=(u-.5)*(2.92-.09*j),q=cos(a);
      const along=(j===0?-91:j===1?8:59)+(j===0?125:84)*v;
      // The female upper arm is tapered around the original bind axis.
      // Fit curved lames to the measured outer and front extents at each height.
      const [outside,width,centre,depth]=profile([
        [-98,12,31,-1,-12],[-76,33,80,-5,-13],[-43,50,104,-11,-14],
        [0,57,112,-13,-12],[38,58,105,-13,-10],[81,53,87,-9,-8],
        [108,51,72,-4,-5],[151,60,67,-1,-1]
      ],along);
      const lip=(1-j*.42)*9*v*v;
      const radial=centre+q*(outside-centre+lip+r);
      return [radial,-along+15*abs(sin(a))-9*q*v,depth+(width+r)*sin(a)];
    };
    const m=choose(f,18,11,7),n=choose(f,9,6,3);
    f.patch(j===0?shell:ivory,m,n,(u,v)=>[...point(u,v),.86+.12*v+.07*cos((u-.5)*pi)],{double:true});
    f.patch(crease,m,1,(u,v)=>point(u,1,-v*8),{double:true});
    f.patch(0x4d4946,m,1,(u,v)=>point(u,.965+v*.036,-2.5*(1-v)),{double:true});
    if(f.d){
      f.tube(0x988d7e,steps(m,u=>point(u,1,-3)),1.55,{n:4});
      for(const x of [.083,.917])f.rod(0x635e5c,point(x,.84,-2),point(x,.84,3),3.4,{n:7,mat:'metal'});
    }
  }
  k.part('arm-terminal-L');
  const arm=armFrame(k,1,'SleeveTwist').sub([18,0,-4]);
  for(const y of [-401,-475])band(arm,bandColor,[y,y<-440?42:46,y<-440?55:59,21],{n:20});
  const terminal=arm.sub([36,-438,31],[0,1.02,0]);
  terminal.box(0x26262c,[0,0,0],[71,116,19],{r:7});
  terminal.box(0x65626a,[0,0,8],[67,111,9],{r:4,mat:'metal'});
  terminal.box(0x1a202a,[0,0,13],[54,96,4],{r:2,mat:'glass'});
  for(const y of [-63,61])terminal.box(violet,[0,y,1],[26,16,8],{r:1});
  if(terminal.d===2){
    for(const y of [33,27,20])terminal.box(0x8b82ae,[0,y,16],[y,1.5,1],{mat:'light',r:0});
    terminal.tube(0x937da4,[[-19,-24,16],[-6,-24,16],[0,-8,16],[5,-36,16],[8,-24,16],[20,-24,16]],.68,{n:4,mat:'light'});
  }
}

function rig(k){
  harness(k,bandColor,0x615969,{width:37});
  chestWrap(k,bandColor,0x4b4555,[1240],114);
  k.part('plated-breastbone');
  const f=frame(k,'Chest');
  const outline=[[-45,1156],[45,1156],[62,1257],[103,1341],[59,1441],[-59,1441],[-103,1341],[-62,1257]];
  const bend=(x,y)=>-x*x*.0011-.27*max(0,y-1360);
  const base=f.sub([0,0,145]);
  plate(base,dark,outline,72,{curve:bend,front:-4,bevel:.14,mat:'fabric'});
  plate(f.sub([0,0,157]),shell,[[-29,1321],[29,1321],[76,1379],[54,1443],[-54,1443],[-76,1379]],30,
    {curve:bend,bevel:.18,front:3});
  plate(f.sub([0,0,152]),ivory,[[-27,1161],[27,1161],[32,1313],[-32,1313]],44,{front:2,bevel:.1});
  f.box(crease,[0,1317,151],[56,7,8],{r:2});
  for(const s of [-1,1]){
    const a=[[33,1164],[48,1169],[67,1281],[100,1343],[81,1374],[36,1313]].map(([x,y])=>[s*x,y]);
    plate(f.sub([0,0,153]),ivory,s>0?a:a.reverse(),39,{curve:bend,front:3,bevel:.14});
    tape(f,bandColor,[[s*81,1366,120],[s*108,1331,106],[s*129,1298,88],[s*152,1275,49],[s*155,1253,10]],26,
      i=>i<3?[s*.77,.51,-.51]:[0,.92,-.38],{edge:0x514d57});
    if(f.d)f.box(0x35323e,[s*159,1246,12],[13,38,44],{r:5,mat:'fabric'});
    if(f.d){
      buckle(f.sub([s*119,1307,98],[0,s*.54,s*.76]),0x534f55,27,18,2.3);
      for(const [x,y,z] of [[79,1342,148],[49,1424,138],[21,1176,151]]){
        f.rod(crease,[s*x,y,z-5],[s*x,y,z+4],2.8,{n:7,mat:'metal'});
      }
    }
  }
  k.part('chest-camera');
  const cam=f.sub([0,1418,143],[-.24,0,0]);
  cam.box(0x38363c,[0,0,-13],[66,38,22],{r:5});
  cam.box(0x29282e,[0,0,0],[79,44,31],{r:7});
  cam.box(0x444148,[0,0,16],[76,39,9],{r:4});
  cam.rod(0x18181d,[0,0,20],[0,0,25],15,{n:19,mat:'metal'});
  cam.rod(0x524d5f,[0,0,25],[0,0,29],11,{n:19,mat:'glass'});
  if(cam.d){
    cam.rod(0x181522,[0,0,29],[0,0,30],7.5,{n:15,mat:'glass'});
    cam.rod(violet,[-3,3,30],[-3,3,31],2.5,{n:8,mat:'light'});
    cam.rod(0x21222a,[26,4,20],[26,4,22],5,{n:8});
    cam.box(0xb795cb,[-25,6,21],[5,2,2],{r:0,mat:'light'});
  }
  k.part('chest-pairs');
  f.box(dark,[0,1219,151],[181,27,10],{r:2,mat:'fabric'});
  fastener(f.sub([0,1219,160]),0x2d2c34,56,29);
  for(const s of [-1,1]){
    const p=f.sub([s*83,1221,137],[0,s*.21,s*.014]);
    cushion(p,bandColor,[66,123,56],{edge:0x5b5364,fold:.5});
    cushion(p.sub([0,29,27]),indigo,[65,77,14],{fold:.32,n:12,edge:0x5e536c});
    p.box(0x2a2631,[0,27,36],[17,71,5],{mat:'fabric',r:1});
    p.box(violet,[0,-17,37],[16,28,6],{r:2});
    if(f.d)p.box(0x5d486b,[0,-13,40],[9,3,1],{r:0});
  }
}

function pack(k){
  const f=frame(k,'Mount_Back',[0,1331,-167],[0,pi,0]);
  k.part('elliptical-shell');
  f.ell(0x32303b,[0,0,-1],[237,342,146],{n:choose(f,24,20,16),mat:'fabric'});
  const shape=(u,v,r=0)=>{
    const a=u*tau,b=v*1.57;
    const ca=cos(a),sa=sin(a);
    const width=104+11*sa;
    return [width*ca*cos(b),151*sa*cos(b),17+77*sin(b)+r];
  };
  // The three slots are recessed in the oval surface, not placed in front
  // of it. Concentrate the grid on their rounded shoulders and funnel lips.
  const ys=[-150.9,-146,-132,-110,-89,-73,77,100,119,137,146,150.9];
  const vents=[[-55,28],[-8,33],[38,37]];
  const rows=f.d===2?[-10,-7,-6,-4,0,4,6,7,10]:f.d?[-9,-6,-4,4,6,9]:[-9,-3,3,9];
  for(const [centre] of vents)for(const dy of rows)ys.push(centre+dy);
  ys.sort((a,b)=>a-b);
  const margin=choose(f,9,6,3),interior=choose(f,5,3,1),half=margin+interior;
  f.patch(ivory,half*2,ys.length-1,(u,v,i,j)=>{
    const y=ys[j],t=y/151,s=Math.sqrt(max(.001,1-t*t)),rx=(104+11*t)*s;
    const [centre,w]=vents[y<-31?0:y<15?1:2],d=abs(y-centre);
    const r=Math.sqrt(max(0,49-d*d));
    const end=min(rx*.57,w+r);
    const n=abs(i-half),scale=min(1,rx/12);
    let x;
    if(n<interior)x=(end-2.4*scale)*n/interior;
    else if(n===interior)x=end-scale;
    else if(n===interior+1)x=end+.8*scale;
    else x=mix(end+.8*scale,rx,sin((n-interior-1)/(margin-1)*pi/2));
    x=min(x,rx);
    const cut=(1-ease((x-end+1.7)/2.4))*(1-ease((d-4.1)/2.9));
    const lip=(1-ease(abs(x-end)/3.7))*(1-ease((d-6)/4));
    const z=17+77*s*Math.sqrt(max(0,1-(x/rx)**2))-.2*lip-cut*7.1;
    const tone=mix(.96-.08*lip,.008,cut);
    return [Math.sign(i-half)*x,y,z,tone];
  },{double:true});
  if(f.d){
    f.tube(dark,steps(33,(_,i)=>shape(i/34,.058,0)),4.8,{closed:true,n:7});
    f.tube(0xcac4b7,[[-36,150,10],[-26,174,10],[24,174,10],[38,150,10]],6,{n:7,mat:'metal'});
    for(const s of [-1,1]){
      for(const y of [-87,113]){
        const lock=f.sub([s*(y<0?88:80),y,38],[0,s*.63,-.48*s*Math.sign(y)]);
        lock.box(0x2c2a32,[0,0,-6],[31,35,24],{r:5});
        lock.box(0x555258,[0,0,5],[23,26,8],{r:3,mat:'metal'});
        lock.box(0x27262e,[0,0,9],[18,19,6],{r:2});
        if(f.d===2)lock.box(0x5e5a60,[0,-4,13],[15,4,3],{r:1});
      }
    }
  }
}

export default function build(k){
  // Retain V4's fitted knee cup, seam and wrap so the socket follows
  // both the tibia and patellar helper through full flexion.
  k.tint({Kneepads:0xcfc8bb});
  helmet(k);coat(k);shoulder(k);rig(k);pack(k);beltAndBoots(k);
}

function coat(k){
  const rows=[[0,232,166,-12],[.13,228,163,-10],[.45,213,169,-5],[.65,204,159,-5],
    [.84,187,142,-4],[.96,173,135,0],[1,151,119,0]];
  for(const s of [-1,1]){
    const leg=s>0?'Thigh.L':'Thigh.R';
    const coatWeight=(x,y,z)=>{
      const fwd=ease((z+20)/160);
      const spread=ease((1049-y)/mix(194,124,fwd));
      const centre=z>0?1-ease(abs(x)/103):0;
      const thigh=spread*(.49+.51*ease(abs(x)/76))*(1-.73*ease((-z-34)/105));
      // Share only the zipper line between the legs. The free side flaps
      // still follow one femur; the opening at the rear follows the other.
      return {Hips:1-thigh,[leg]:thigh*(1-.5*centre),[s>0?'Thigh.R':'Thigh.L']:.5*centre*thigh};
    };
    const f=frame(k,coatWeight);
    for(let j=0;j<2;j++){
      k.part('split-hem-'+(j?'side-back':'front')+(s>0?'-L':'-R'));
      const panel=(u,v,extra=0)=>{
        const gap=ease(1-v/.71);
        const split=.53+.015*sin(pi*v);
        const a=j?mix(split+.177*gap,pi-.083*gap,u):mix(.003,split-.05*gap,u);
        const [rx,rz,z0]=profile(rows,v);
        const t=sin(a),l=cos(a);
        const fold=gap*(3.6*sin(12*a+2*v)+2.2*cos(17*a-v*5)+1.3*sin(34*a+v*4));
        const r=fold+extra;
        const vent=gap*18*ease((-l-.77)/.23);
        const x=s*((rx+r)*sp(t,.81)+vent);
        const y=814+v*250+gap*(12*t*t+3*sin(5*a));
        const z=z0+(rz+r)*sp(l,.81)+12*ease((.47-a)/.39)*Math.exp(-(((y-977)/59)**2));
        return [x,y,z];
      };
      f.patch(indigo,choose(f,j?25:9,j?15:5,j?9:3),choose(f,12,8,4),(u,v)=>{
        const g=.86+.08*cos(13*u+v*4)+.06*sin(6*u+v*9);
        return [...panel(u,v),g];
      },{double:true,mat:'fabric',flip:s<0});
      // Violet piping shares identical weights with each panel underneath.
      const line=(a,c,width)=>f.patch(c,1,choose(f,12,8,3),(u,v)=>panel(a+u*width,v,1.8),{double:true,mat:'fabric'});
      if(j){
        line(.005,seam,.012);line(.751,seam,.016);
        if(f.d)f.patch(seam,1,6,(u,v)=>panel(.76-.234*v+u*.011,.69-.49*v,2),{double:true,mat:'fabric'});
      }else{
        line(.938,seam,.058);line(.001,0x9f948c,.025);
      }
      if(f.d)f.tube(0x514a5f,steps(j?21:8,u=>panel(u,.027,1.4)),1.45,{n:4,mat:'fabric'});
    }
  }
  k.part('storm-collar');
  const collar=frame(k,'Chest');
  const lapel=(u,v)=>{
    const x=(u*2-1)*58;
    return [x,1493+42*v+5*(x/58)**2,82-.008*x*x+2*sin(v*pi)];
  };
  collar.patch(0x332f43,choose(collar,14,9,5),3,lapel,{mat:'fabric',double:true});
  collar.box(0x242331,[0,1510,84],[14,37,5],{mat:'fabric',r:2});
  if(collar.d)collar.tube(0x55505d,[[0,1494,88],[0,1512,88],[0,1529,86]],1.9,{n:5,mat:'metal'});
  k.part('standing-collar-zip');
  const spine=frame(k,(x,y)=>{
    const v=ease((y-1088)/149);
    return {Chest:v,Spine:1-v};
  });
  const line=[[0,1070,128],[0,1097,123],[0,1118,130],[0,1143,124],[0,1174,108],[0,1218,98]];
  tape(spine,0x796e72,line,7,[1,0,0],{edge:dark,r:2.5});
  for(const s of [-1,1]){
    const trim=[[98,1075,82],[94,1091,95],[89,1123,111],[84,1143,109],[80,1173,94],[78,1232,88],[84,1279,76]].map(([x,y,z])=>[s*x,y,z]);
    tape(spine,seam,trim,7,[1,0,0]);
  }
}

function beltAndBoots(k){
  const h=frame(k,'Hips');
  k.part('belt-radio-L');
  beltRadio(h.sub([118,1079,100],[0,.59,.044]),0x35303a);
  for(const s of [-1,1]){
    k.part('side-cases');
    const bag=h.sub([s*167,1069,38],[.035,s*1.18,s*.12]);
    bag.box(dark,[0,0,0],[81,95,43],{r:8});
    bag.box(bandColor,[0,3,-20],[46,81,32],{mat:'fabric',r:4});
    plate(bag.sub([0,0,34]),bone,[[-27,-40],[27,-40],[35,-30],[35,33],[26,42],[-26,42],[-35,33],[-35,-30]],18,
      {front:2,bevel:.14});
    if(bag.d)bag.box(ivory,[0,5,37],[45,61,7],{r:3});
    k.part('boot-tabs');
    const side=s>0?'.L':'.R';
    const foot=frame(k,(x,y,z)=>{
      // Match the upper boot shaft's tibia weighting as the ankle rolls.
      const shin=ease((y-56)/143)*ease((141-z)/84);
      return {['Shin'+side]:shin,['Foot'+side]:1-shin};
    },[s*169,0,-4]);
    foot.box(violet,[0,213,-62],[17,41,8],{r:2,mat:'fabric'});
    foot.box(violet,[0,210,54],[18,34,7],{r:2,mat:'fabric'});
    if(foot.d)foot.tube(ivory,[[s*38,184,26],[s*44,184,0],[s*39,184,-29]],6,{n:6});
  }
}
