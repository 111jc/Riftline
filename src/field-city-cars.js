import {CanvasTexture,MeshStandardMaterial,SRGBColorSpace,Texture} from 'three';
import {TAU,tint} from './field-mesh.js';

// Parked road traffic is part of the static city batches. Each window owns
// a removable range of indices, with the cabin and chassis as its supports.
const models={
  sedan:[1.76,4.56,.855,196,0x8195a5],
  taxi:[1.76,4.56,.855,196,0xe9a532],
  van:[1.97,5.46,1.135,294,0xd1d2c9],
  bus:[2.42,10.8,1.22,512,0x258e94]
};
const signs=[
  'RL · 7624','RL · 2509','RL · 8152','RL · 3471','RL · 6220','RL · 9603','RL · 4828','RL · 1515',
  '出租  TAXI','市 政 出 租','27   中 央 广 场','城市公交','棱线速运','RIFT  EXPRESS','27','AURORA'
];
const NIGHT=0x13191e,TRIM=0x242b30,RUBBER=0x222628,ALLOY=0xa6afb1;
const DARK=0x263741,CHROME=0xbfc5c6,WHITE=0xd4d6cc,WINDOW=0x405d68;
const ICE=0xe2f4fa,AMBER=0xffa133,RED=0xe62f29,STEEL=0x48535b;
const CLEAR='trafficPaint',LABEL='trafficSign',MATTE='paint';
const UP=[0,1,0],DOWN=[0,-1,0],FRONT=[0,0,-1],BACK=[0,0,1],SIDES=[-1,1];
const tiles=signs.map((_,i)=>{
  const x=i%4*256,y=(i>>2)*64;
  return [(x+2)/1024,1-(y+62)/256,(x+254)/1024,1-(y+2)/256];
});

// Localised display boards, reflective plate stock and fleet branding. One
// texture shared across the entire district, including all four body styles.
function roadMaterials({materials,detail,bank}){
  if(materials[CLEAR])return;
  const enamel=materials[CLEAR]=new MeshStandardMaterial({vertexColors:true,metalness:.42,roughness:.297,envMapIntensity:1.12});
  // High quality reuses a resident scan. Dirt builds up towards the sills
  // and breaks up the highlight without tinting the entire vehicle brown.
  if(detail&&bank?.concrete_wall_008){
    detail.changing.push(enamel);
    enamel.customProgramCacheKey=()=>'streetPaint'+Number(detail.q>=2);
    enamel.onBeforeCompile=shader=>{
      if(detail.q<2)return;
      shader.uniforms.roadSpray={value:bank.concrete_wall_008.diff};
      const vary='varying vec3 fleetPoint;\n';
      shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n fleetPoint=position;');
      shader.fragmentShader=vary+'uniform sampler2D roadSpray;\n'+shader.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
          vec2 roadUV=vec2(fleetPoint.x+fleetPoint.z*.9375,fleetPoint.y+fleetPoint.z*.097);
          float roadSoil=texture2D(roadSpray,roadUV*vec2(.39,.81)).g;
          float roadDust=(1.0-smoothstep(.12,.86,fleetPoint.y))*(.11+.28*smoothstep(.05,.49,roadSoil));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.103,.084),roadDust);
        `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
          roughnessFactor=clamp(roughnessFactor+roadDust*.94+(roadSoil-.25)*.206,.217,.79);
        `);
    };
  }
  const canvas=typeof document!=='undefined'?document.createElement('canvas'):null;
  if(canvas){
    canvas.width=1024;canvas.height=256;
    const brush=canvas.getContext('2d');
    signs.forEach((name,i)=>{
      const led=i===10||i===14,plate=i<8;
      brush.save();
      brush.translate(i%4*256,(i>>2)*64);
      if(plate||led||i===8){
        brush.fillStyle=led?'#111c1c':i===8?'#fff3cf':'#183a65';
        brush.fillRect(0,0,256,64);
      }
      if(plate){
        brush.strokeStyle='#d4e4e5';brush.lineWidth=2;brush.strokeRect(6,5,244,54);
        brush.fillStyle='#9aa19d';
        for(const x of [15,241]){brush.beginPath();brush.arc(x,32,3,0,TAU);brush.fill();}
      }
      brush.textAlign='center';brush.textBaseline='middle';
      brush.font='bold '+(plate?43:i===13?29:50)+'px "Microsoft YaHei", Arial, sans-serif';
      brush.fillStyle=led?'#ffb72d':i===8||i===9?'#162633':'#ffffff';
      brush.fillText(name,128,34,plate?206:239);
      if(led){
        brush.fillStyle='rgba(14,21,19,.48)';
        for(let j=0;j<256;j+=4)brush.fillRect(j,0,1,64);
        for(let j=0;j<64;j+=4)brush.fillRect(0,j,256,1);
      }
      brush.restore();
    });
  }
  const texture=canvas?new CanvasTexture(canvas):new Texture();
  texture.name='Street fleet / signage';texture.colorSpace=SRGBColorSpace;texture.anisotropy=4;
  materials[LABEL]=new MeshStandardMaterial({vertexColors:true,map:texture,alphaTest:.38,
    roughness:.56,metalness:.06,emissive:0x282828,emissiveMap:texture});
}

function carriage(ctx,cx,cz,yaw,kind,color){
  const {g,physics}=ctx,[width,length,belt,hp,base]=models[kind];
  const turn=Math.round(yaw/(TAU/4))&3,angle=turn*TAU/4;
  const c=[1,0,-1,0][turn],s=[0,1,0,-1][turn];
  const at=([x,y,z])=>[cx+c*x+s*z,y,cz-s*x+c*z];
  const axis=([x,y,z])=>[c*x+s*z,y,-s*x+c*z];
  const box=(x,y,z,w,h,d,col,key=MATTE,a=0)=>g.box(...at([x,y,z]),w,h,d,col,key,angle+a);
  const bar=(a,b,w,col,key=MATTE,d=w)=>g.bar(at(a),at(b),w,col,key,d);
  const pipe=(a,b,r,col,key=MATTE,n=12,cap=true,end=r)=>g.pipe(at(a),at(b),r,col,key,n,cap,end);
  function panel(normal,col,a,b,d,e,key=CLEAR){
    // Matching mirrored panels must also match FrontSide winding.
    const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],x=d[0]-a[0],y=d[1]-a[1],z=d[2]-a[2];
    const flip=(v*z-w*y)*normal[0]+(w*x-u*z)*normal[1]+(u*y-v*x)*normal[2]<0;
    const shade=p=>Math.min(1,.59+.61*p[1]);
    const points=flip?[a,e,d,b]:[a,b,d,e];
    const ao=key===CLEAR&&Math.min(a[1],b[1],d[1],e[1])<.671?points.map(shade):null;
    g.face(key,col,...points.map(at),null,ao);
  }
  function disc(x,y,z,sign,r,col,key=MATTE,n=16,zAxis=false){
    const p=a=>zAxis?[x+r*Math.cos(a),y+r*Math.sin(a),z]:[x,y+r*Math.cos(a),z+r*Math.sin(a)];
    const center=at([x,y,z]);
    let prev=at(p(0));
    for(let j=1;j<=n;j++){
      const next=at(p(sign*j*TAU/n));
      g.face(key,col,center,prev,next);
      prev=next;
    }
  }
  function decal(id,x,y,z,w,h,dir,col=0xffffff){
    g.card(tiles[id],...at([x,y,z]),w,h,axis(dir),0,col,LABEL);
  }
  function shadow(x,z,w,d){
    g.card('contact',...at([x,.024,z]),w,d,'u',angle,0x16181b,'grime');
  }
  const plateId=Math.abs(Math.round(cx*17+cz*43+turn*3))%8;
  function plate(y,z,side,w=.474){
    box(0,y,z,w+.033,w*.28,.025,TRIM);
    decal(plateId,0,y,z+side*.016,w,w*.246,[0,0,side]);
  }
  function part(x,y,z,w,h,d,strength,support=null,glass=false){
    const b=physics.add(...at([x,y,z]),turn%2?d:w,h,turn%2?w:d,glass?'glass':'metal',strength);
    b.noCut=true;
    if(!glass)b.material='metal';
    if(support){
      b.supports=[support];b.group=support.group;
      b.group.slabs.push(b);
    }else b.group={slabs:[],walls:[]};
    return b;
  }
  const chassis=part(0,(belt+.065)/2,0,width,belt-.065,length-.064,hp);
  function glass(roof,x,y,z,w,h,d,normal,points,col=WINDOW){
    const pane=part(x,y,z,w,h,d,kind==='bus'?21:14,roof,true);
    g.own(pane,()=>panel(normal,col,...points,'glass'));
  }
  return {g,box,bar,pipe,panel,disc,decal,plate,shadow,part,chassis,glass,kind,paint:color??base,belt};
}

// A sequence of chamfered cross sections, ordered from sill to roof.
// Each station is [height, half width, front, rear, corner chamfer].
function shell({panel},rows,col,key=CLEAR){
  let prev;
  for(const [y,w,f,r,b] of rows){
    const ring=[[-w+b,y,f],[w-b,y,f],[w,y,f+b],[w,y,r-b],
      [w-b,y,r],[-w+b,y,r],[-w,y,r-b],[-w,y,f+b]];
    if(prev){
      for(let j=0;j<8;j++){
        const k=(j+1)%8;
        const n=[ring[k][2]-ring[j][2],0,ring[j][0]-ring[k][0]];
        panel(n,col,prev[j],ring[j],ring[k],prev[k],key);
      }
    }else panel(DOWN,tint(col,.44),ring[0],ring[1],ring[4],ring[5],key);
    prev=ring;
  }
  panel(UP,col,prev[0],prev[1],prev[4],prev[5],key);
  for(const side of SIDES){
    const [a,b,c,d]=side===1?[1,2,3,4]:[0,7,6,5];
    panel(UP,col,prev[a],prev[b],prev[c],prev[d],key);
  }
}

function wheel(car,k,x,z,r,width,commercial){
  const {pipe,panel,shadow,disc}=car,n=16,y=r;
  const out=[k,0,0],hub=x+.024,lip=x+.012;
  // Outer shoulder taper, sidewall, alloy lip and recessed brake rotor.
  pipe([k*(x-width),y,z],[k*(x-.027),y,z],r,RUBBER,MATTE,n,false);
  pipe([k*(x-.027),y,z],[k*x,y,z],r,RUBBER,MATTE,n,false,r*.917);
  disc(k*x,y,z,k,r*.917,RUBBER);
  pipe([k*x,y,z],[k*lip,y,z],r*.714,ALLOY,CLEAR,n,false,r*.629);
  disc(k*lip,y,z,k,r*.633,TRIM);
  const radial=(a,t,u)=>[k*u,y+r*t*Math.cos(a),z+r*t*Math.sin(a)];
  const spokes=commercial?8:5;
  for(let i=0;i<spokes;i++){
    const a=TAU*i/spokes;
    panel(out,commercial?STEEL:ALLOY,radial(a-.31,.17,hub),radial(a+.31,.17,hub),
      radial(a+.196,.69,lip+.005),radial(a-.084,.69,lip+.005));
  }
  const rh=r*(commercial?.304:.209);
  pipe([k*lip,y,z],[k*(hub+.007),y,z],rh,ALLOY,CLEAR,10,false);
  disc(k*(hub+.007),y,z,k,rh,ALLOY,CLEAR,10);
  disc(k*(hub+.009),y,z,k,r*.118,STEEL,MATTE,8);
  shadow(k*(x-.071),z,width*3.25,r*2.4);
}

// Sculpt actual openings into the lower body sides. The wheel wells are
// inset under a short rolled edge, so a tyre cannot clip through the doors.
function sill(car,x,f,r,axles,radius,level,bottom,commercial=false){
  const {box,panel,paint}=car;
  const points=[[f,bottom]];
  for(const center of axles){
    const a=radius+.046;
    points.push([center-a,bottom]);
    for(let j=0;j<=8;j++){
      const angle=j*TAU/16;
      points.push([center-a*Math.cos(angle),radius+.009+a*Math.sin(angle)]);
    }
    points.push([center+a,bottom]);
  }
  points.push([r,bottom]);
  const inner=x-(commercial?.287:.246);
  box(0,(level+bottom)*.5,(r+f)*.5,inner*2,level-bottom,r-f,NIGHT);
  for(const k of SIDES){
    const normal=[k,0,0];
    for(let i=1;i<points.length;i++){
      const [z0,y0]=points[i-1],[z1,y1]=points[i];
      const a=[k*x,y0,z0],b=[k*x,y1,z1];
      if(z0!==z1){
        panel(normal,paint,a,b,[k*x,level,z1],[k*x,level,z0]);
        const lip=y0===bottom&&y1===bottom?.059:.018;
        panel(normal,y0===bottom?TRIM:tint(paint,.71),[k*(x+.004),y0,z0],[k*(x+.004),y1,z1],
          [k*(x+.004),y1+lip,z1],[k*(x+.004),y0+lip,z0],MATTE);
      }
      panel([0,z0-z1,y1-y0],NIGHT,a,b,[inner*k,y1,z1],[inner*k,y0,z0],MATTE);
    }
    for(const z of axles)wheel(car,k,x-.035,z,radius,commercial?.273:.207,commercial);
  }
}

function mirrors(car,x,w,y,z){
  const {box,bar,paint}=car;
  for(const k of SIDES){
    bar([k*(x-w-.056),y-.056,z],[k*(x-w*.47),y,z],.036,TRIM);
    box(k*(x-w*.5),y,z,w,.096,.104,paint,CLEAR);
    box(k*(x-w*.5),y,z+.054,w*.97,.093,.015,TRIM);
    box(k*(x-w*.5),y+.002,z+.064,w*.815,.067,.008,0x8198a0,CLEAR);
    box(k*(x-w*.5),y-.021,z-.053,w*.78,.011,.008,AMBER,'light');
  }
}

function seats(car,dx,y,z,wide=.45){
  const {box,bar}=car;
  for(const k of SIDES){
    const x=k*dx;
    box(x,y,z,wide,.315,.146,TRIM);
    box(x,y+.19,z+.018,.159,.085,.046,NIGHT);
    box(x,y+.267,z+.022,wide*.605,.159,.142,0x31383b);
    for(const side of SIDES)bar([x+side*wide*.43,y-.17,z-.068],[x+side*wide*.425,y+.128,z-.025],.04,0x3b4244);
  }
}

function steering({bar,box},x,y,z,r){
  const pt=a=>[x+Math.cos(a)*r,y+Math.sin(a)*r*.84,z-Math.sin(a)*r*.55];
  for(let i=0;i<10;i++)bar(pt(i*TAU/10),pt((i+1)*TAU/10),.025,NIGHT);
  bar(pt(0),pt(TAU*.5),.042,STEEL);
  bar([x,y,z],[x,y-.19,z-.23],.063,NIGHT);
  box(x,y,z,.125,.076,.07,TRIM);
}

function nose(car,z,width,y,taillight=false){
  const {box,bar,panel,plate,disc}=car,k=taillight?1:-1;
  const van=car.kind==='van';
  const n=[0,0,k],front=z+k*.008,strip=width*.255;
  for(const side of SIDES){
    const x=side*width*.347;
    box(x,y,z,strip,van?.2:.142,.022,TRIM);
    const inner=x-side*strip*.476,outer=x+side*strip*.473;
    panel(n,taillight?0x9d201a:0x91a5b0,[inner,y+.049,z+k*.013],[outer,y+.065,z+k*.013],
      [outer,y-.052,z+k*.013],[inner,y-.033,z+k*.013]);
    bar([inner,y+.032,front+k*.009],[outer,y+.049,front+k*.009],.018,taillight?RED:ICE,'light');
    box(outer-side*.026,y-.018,front+k*.009,.045,.033,.009,AMBER,'light');
    if(!taillight){
      for(const e of [-1,1]){
        const px=x+e*.072;
        disc(px,y-.016,z-.019,-1,van?.058:.043,DARK,CLEAR,10,true);
        disc(px,y-.016,z-.022,-1,van?.041:.03,0xc2d1d1,CLEAR,10,true);
        disc(px,y-.016,z-.024,-1,.017,ICE,'light',8,true);
      }
    }
    if(!van){
      const p=[side*.887,y-.041,z-k*.147],q=[side*.887,y+.086,z-k*.147];
      const a=[side*.755,y-.047,z+k*.016],b=[side*.755,y+.069,z+k*.016];
      const wing=taillight?0x8b2019:0x616e75;
      panel(n,wing,a,b,q,p);
      panel([side,0,0],wing,p,q,[side*.887,y+.092,z-k*.357],[side*.887,y+.026,z-k*.357]);
      bar([side*.888,y+.047,z-k*.155],[side*.888,y+.064,z-k*.328],.015,taillight?RED:AMBER,'light');
    }
    box(x-side*.072,y-.221,front,.204,.054,.027,NIGHT);
    box(x-side*.072,y-.213,front+k*.018,.127,.015,.013,taillight?RED:0xc1c9b7,'light');
  }
  if(!taillight){
    box(0,y-.031,z,width*.443,.19,.023,NIGHT);
    for(let i=0;i<4;i++)box(0,y+.03-i*.047,z-.014,width*.422,.009,.009,STEEL,CLEAR);
    box(0,y-.224,z,width*.555,.121,.025,NIGHT);
  }
  box(0,y-.031,z+k*.02,.082,.046,.014,CHROME,CLEAR);
  plate(y-.181,z+k*.016,k);
}

function saloon(car){
  const {g,box,bar,disc,pipe,panel,decal,glass,shadow,part,chassis,kind,paint}=car;
  const taxi=kind==='taxi';
  const roof=part(0,1.436,.213,1.387,.108,1.478,164,chassis);
  shadow(0,0,3.01,6.04);
  sill(car,.88,-2.096,2.096,[-1.389,1.398],.32,.738,.196);
  shell(car,[[.177,.776,-2.141,-1.898,.071],[.263,.866,-2.243,-1.842,.133],
    [.574,.879,-2.244,-1.834,.13],[.738,.88,-2.201,-1.821,.105]],paint);
  shell(car,[[.19,.782,1.897,2.184,.073],[.266,.88,1.834,2.246,.132],
    [.74,.88,1.825,2.241,.136]],paint);
  shell(car,[[.732,.88,-2.201,2.241,.116],[.78,.878,-2.077,2.198,.109],
    [.855,.826,-1.119,1.608,.059]],paint);
  box(0,.852,.218,1.61,.023,2.609,TRIM);
  box(0,.865,-.841,1.49,.082,.404,DARK);
  box(0,.877,1.249,1.442,.07,.433,TRIM);
  box(0,.89,.54,.26,.16,.423,NIGHT);
  nose(car,-2.238,1.626,.592);
  nose(car,2.244,1.623,.635,true);
  box(0,.215,2.228,1.42,.106,.043,TRIM);
  box(0,.218,-2.223,1.431,.051,.056,TRIM);
  box(0,.824,1.942,1.523,.037,.062,paint,CLEAR);
  box(0,.831,1.943,.466,.024,.069,0xa11b19);
  box(0,.648,2.253,.913,.031,.017,TRIM);
  box(0,.684,2.253,.847,.012,.017,0x982b20);
  decal(15,.521,.481,2.249,.226,.056,BACK,CHROME);
  disc(-.888,.611,1.762,-1,.078,tint(paint,.4),CLEAR);
  disc(-.889,.611,1.762,-1,.071,paint,CLEAR);
  for(const k of SIDES){
    const side=[k,0,0];
    pipe([k*.596,.187,2.124],[k*.596,.187,2.263],.043,STEEL,CLEAR,10,false);
    disc(k*.596,.187,2.261,1,.037,NIGHT,MATTE,10,true);
    bar([k*.443,.755,-2.169],[k*.634,.855,-1.162],.008,tint(paint,.52),CLEAR);
    box(k*.881,.362,.02,.013,.034,1.97,tint(paint,.65),CLEAR);
    for(const z of [-.915,.216,.991]){
      box(k*.882,.537,z,.006,.39,.009,tint(paint,.275),CLEAR);
      bar([k*.881,.731,z],[k*.827,.855,z+.022],.009,tint(paint,.225),CLEAR);
    }
    for(const z of [.055,.814]){
      box(k*.884,.682,z,.017,.053,.178,tint(paint,.46),CLEAR);
      box(k*.897,.693,z,.023,.031,.149,taxi?TRIM:ALLOY,CLEAR);
    }
    if(taxi){
      box(k*.884,.764,0,.016,.054,4.026,NIGHT);
      for(let j=0;j<40;j++){
        const z=-1.93+j*.099,y=.764+(j%2?.0135:-.0135),x=k*.893;
        panel(side,WHITE,[x,y-.013,z],[x,y+.013,z],[x,y+.013,z+.095],[x,y-.013,z+.095]);
      }
      decal(9,k*.886,.532,-.355,.566,.148,side);
      box(k*.883,.485,-.355,.009,.018,.623,TRIM);
    }
    bar([k*.831,.861,-1.095],[k*.829,.868,1.542],.034,NIGHT);
    bar([k*.838,.871,-1.072],[k*.835,.878,1.511],.013,CHROME,CLEAR);
  }
  seats(car,.373,.917,.258);
  seats(car,.375,.921,1.02,.55);
  steering(car,-.397,.97,-.586,.171);
  g.own(roof,()=>{
    shell(car,[[1.375,.705,-.481,.967,.052],[1.428,.683,-.477,.953,.064],
      [1.471,.568,-.382,.869,.096],[1.49,.406,-.274,.723,.073]],paint);
    box(0,1.369,.18,1.294,.023,1.316,DARK);
    for(const k of SIDES){
      const side=[k,0,0];
      const a=[k*.823,.855,-1.106],b=[k*.685,1.398,-.426];
      const l=[k*.822,.862,.251],m=[k*.694,1.402,.246];
      const r=[k*.813,.862,1.588],t=[k*.673,1.393,.9];
      bar(a,b,.069,paint,CLEAR,.078);
      bar(l,m,.093,TRIM,MATTE,.043);
      bar(b,t,.04,TRIM);
      bar(r,t,.126,paint,CLEAR,.083);
      // Painted rear quarter and separate tempered door panes.
      const quarter=[k*.822,.859,1.248];
      panel(side,paint,quarter,r,t,[k*.684,1.389,.795]);
      bar(quarter,[k*.684,1.387,.793],.034,TRIM);
      glass(roof,k*.768,1.119,-.295,.064,.532,1.086,side,[a,l,m,b]);
      glass(roof,k*.768,1.119,.686,.064,.532,.876,side,[l,quarter,[k*.684,1.387,.793],m],0x334b58);
      bar([k*.574,.877,-1.094],[k*.045,.931,-1.024],.019,NIGHT);
    }
    mirrors(car,.96,.169,.966,-.858);
    box(0,1.29,-.453,.224,.066,.062,NIGHT);
    bar([0,1.307,-.45],[0,1.406,-.354],.018,NIGHT);
    glass(roof,0,1.117,-.773,1.511,.53,.072,FRONT,[
      [-.823,.855,-1.106],[.823,.855,-1.106],[.685,1.398,-.426],[-.685,1.398,-.426]],0x506d79);
    glass(roof,0,1.118,1.251,1.478,.53,.072,BACK,[
      [-.813,.862,1.588],[.813,.862,1.588],[.673,1.393,.9],[-.673,1.393,.9]],0x364955);
    if(taxi){
      box(0,1.497,.112,.537,.038,.201,TRIM);
      shell(car,[[1.515,.259,.03,.195,.018],[1.662,.218,.032,.191,.018]],0xffdc78,'light');
      box(0,1.663,.112,.422,.014,.147,WHITE);
      decal(8,0,1.584,.028,.408,.118,FRONT);
      decal(8,0,1.584,.1955,.408,.118,BACK);
    }
  });
}

function delivery(car){
  const {g,box,bar,panel,decal,plate,glass,shadow,part,chassis,paint}=car;
  const cargo=part(0,1.794,.985,1.942,1.318,3.384,265,chassis);
  const roof=part(0,2.298,-1.318,1.866,.313,1.312,169,chassis);
  shadow(0,0,3.41,7.14);
  sill(car,.985,-2.558,2.569,[-1.672,1.786],.387,.981,.219,true);
  shell(car,[[.201,.841,-2.655,-2.339,.057],[.293,.976,-2.694,-2.268,.116],
    [.952,.985,-2.69,-2.221,.116],[.992,.985,-2.665,-2.18,.116]],paint);
  shell(car,[[.239,.944,2.353,2.664,.086],[.416,.979,2.306,2.687,.089],
    [.995,.985,2.25,2.68,.107]],paint);
  shell(car,[[.972,.985,-2.668,2.68,.114],[1.137,.974,-2.469,2.68,.101]],paint);
  box(0,.321,-2.684,1.704,.181,.045,TRIM);
  box(0,.358,2.676,1.789,.215,.039,TRIM);
  nose(car,-2.689,1.788,.808);
  plate(.578,2.697,1,.49);
  box(0,1.127,-1.6,1.863,.073,1.616,DARK);
  box(0,1.213,-2.133,1.734,.167,.493,TRIM);
  seats(car,.426,1.377,-1.035,.557);
  steering(car,-.453,1.346,-1.836,.197);
  for(const k of SIDES){
    box(k*.986,.579,.012,.029,.156,2.493,TRIM);
    box(k*.987,.961,-.853,.034,.064,.183,TRIM);
    box(k*.994,.867,-.725,.008,.519,.013,tint(paint,.266),CLEAR);
    box(k*.765,.347,-2.694,.113,.044,.018,ICE,'light');
    box(k*.769,.367,2.699,.155,.054,.021,RED,'light');
    box(k*.905,.814,2.602,.111,.539,.172,NIGHT);
    box(k*.906,.832,2.691,.094,.439,.013,0xad1817,CLEAR);
    box(k*.906,.857,2.702,.086,.105,.013,0xffcbb1,'light');
  }
  g.own(cargo,()=>{
    shell(car,[[1.132,.974,-.759,2.678,.094],[2.243,.948,-.758,2.658,.081],
      [2.414,.924,-.764,2.629,.083],[2.461,.836,-.766,2.572,.078]],paint);
    // Roof swages and the sliding-door track.
    for(let i=-3;i<=3;i++)box(i*.208,2.474,.912,.059,.052,3.107,tint(paint,.84),CLEAR);
    const cross=y=>.974-(y-1.132)*.0234+.004;
    const dark=tint(paint).reduce((sum,c)=>sum+c,0)<.74;
    const brand=dark?0xe4e9dc:0x17435c,tag=dark?0xff994e:0xb6410b;
    for(const k of SIDES){
      const n=[k,0,0],point=(y,z)=>[k*cross(y),y,z];
      const inkNormal=[k*.999726,.023393,0];
      for(const z of [-.659,.541,2.501])bar(point(1.155,z),point(2.215,z),.012,tint(paint,.251),CLEAR);
      for(const y of [1.228,2.17])box(k*cross(y),y,.958,.024,.029,3.126,tint(paint,.74),CLEAR);
      for(const [z,col] of [[-.602,0x184c60],[-.327,0xec7220],[-.052,0x184c60]]){
        panel(n,col,point(1.245,z),point(1.245,z+.229),point(2.153,z+.718),point(2.153,z+.489));
      }
      decal(12,k*cross(1.829),1.829,1.516,1.53,.347,inkNormal,brand);
      decal(13,k*cross(1.552),1.552,1.518,1.506,.193,inkNormal,tag);
      box(k*cross(1.368),1.368,1.503,.009,.025,1.601,0xe05f1a);
      box(k*.99,1.211,-.552,.045,.184,.045,TRIM);
      box(k*.947,1.52,2.583,.061,.837,.099,tint(paint,.74),CLEAR);
      for(const y of [1.342,2.076])box(k*.814,y,2.673,.143,.073,.024,STEEL);
      box(k*.772,2.341,2.645,.154,.057,.021,0xb51719,'light');
    }
    bar([0,1.137,2.685],[0,2.394,2.648],.015,TRIM);
    box(-.094,1.388,2.682,.142,.061,.036,NIGHT);
    decal(12,.383,1.991,2.666,.549,.118,BACK,brand);
    box(0,2.387,2.634,.451,.042,.028,0xb32824,'light');
  });
  g.own(roof,()=>{
    shell(car,[[2.115,.925,-1.969,-.7,.049],[2.256,.92,-1.877,-.699,.096],
      [2.426,.893,-1.628,-.695,.073],[2.461,.838,-1.475,-.703,.064]],paint);
    const a=2.462,b=1.903;
    for(const k of SIDES){
      const p=[k*.959,1.133,-a],q=[k*.899,2.136,-b],r=[k*.903,2.136,-.742],s=[k*.975,1.133,-.742];
      bar(p,q,.095,paint,CLEAR);
      bar(r,s,.119,paint,CLEAR);
      bar(p,s,.061,TRIM);bar(q,r,.048,NIGHT);
      glass(roof,k*.944,1.636,-1.462,.066,1.005,1.406,[k,0,0],[p,q,r,s]);
      bar([k*.87,1.211,-2.429],[k*.073,1.254,-2.411],.024,NIGHT);
    }
    glass(roof,0,1.632,-2.19,1.855,.998,.094,FRONT,[
      [-.959,1.133,-a],[.959,1.133,-a],[.899,2.136,-b],[-.899,2.136,-b]],0x556f79);
    mirrors(car,1.08,.185,1.511,-2.143);
    box(0,1.989,-1.887,.242,.079,.067,TRIM);
    bar([0,1.989,-1.887],[0,2.141,-1.814],.018,NIGHT);
  });
}

function transit(car){
  const {g,box,bar,panel,disc,decal,plate,glass,shadow,part,chassis,paint,pipe}=car;
  const roof=part(0,2.787,0,2.37,.404,10.647,360,chassis);
  const cooler=part(0,3.125,.81,1.795,.39,4.342,157,roof);
  shadow(0,-2.17,4.12,8.44);shadow(0,2.17,4.12,8.44);
  sill(car,1.21,-5.196,5.196,[-3.083,3.307],.466,1.22,.227,true);
  for(const k of SIDES){
    const nose=k<0;
    const f=nose?-5.327:4.774,r=nose?-4.774:5.327;
    shell(car,[[.223,1.119,f+.06,r-.06,.062],[.358,1.204,f,r,.127],
      [1.22,1.21,f,r,.131]],paint);
    box(0,.388,k*5.325,2.166,.203,.092,TRIM);
    box(0,.471,k*5.367,2.167,.045,.026,ALLOY,CLEAR);
    plate(.388,k*5.377,k,.481);
    box(0,.888,k*5.335,1.581,.461,.043,nose?paint:TRIM,CLEAR);
    if(nose){
      decal(11,0,.902,-5.367,1.106,.226,FRONT);
      box(0,.703,-5.364,1.622,.027,.018,CHROME,CLEAR);
    }else{
      for(let i=0;i<7;i++)box(0,.7+i*.061,5.364,1.557,.029,.03,STEEL);
    }
    for(const side of SIDES){
      const x=side*.941;
      box(x,.81,k*5.329,.225,.548,.066,DARK);
      for(let j=0;j<3;j++){
        const y=.651+j*.147;
        const col=j===2?AMBER:nose?ICE:RED;
        disc(x,y,k*5.364,k,.068,STEEL,CLEAR,10,true);
        disc(x,y,k*5.367,k,.051,col,'light',10,true);
      }
    }
    // Pale wheel trim and the lower, offset service stripe.
    box(k*1.213,1.126,0,.017,.169,10.405,WHITE,CLEAR);
    box(k*1.212,.987,0,.013,.041,10.404,AMBER);
    for(const z of [-4.92,-2.208,-.23,2.254,4.627]){
      box(k*1.216,.394,z,.02,.056,.126,AMBER,'light');
      box(k*1.211,.713,z+.086,.011,.336,.012,tint(paint,.41),CLEAR);
    }
    decal(11,k*1.224,.766,-1.247,1.343,.256,[k,0,0]);
    box(k*1.211,.725,4.456,.021,.335,1.051,TRIM);
    for(let j=0;j<5;j++)box(k*1.226,.578+j*.073,4.456,.023,.032,1.043,STEEL);
  }
  box(0,1.216,0,2.343,.037,10.392,DARK);
  box(0,1.314,-4.908,2.051,.226,.572,TRIM);
  steering(car,-.682,1.489,-4.464,.237);
  box(-.659,1.544,-3.997,.567,.663,.17,NIGHT);
  box(-.657,1.912,-3.961,.376,.183,.127,TRIM);
  // Seat-back shapes, the aisle and an amber grab rail are visible
  // through the glazing without drawing a full passenger submodel.
  for(const k of SIDES){
    for(let i=0;i<9;i++){
      const z=-2.909+i*.894;
      if(k===1&&z>.14&&z<1.47)continue;
      box(k*.728,1.387,z,.714,.354,.097,0x244558);
      box(k*.728,1.596,z-.012,.705,.071,.089,STEEL);
    }
    for(const z of [-3.427,-1.147,1.528,3.916])
      bar([k*.451,1.218,z],[k*.451,2.562,z],.038,0xe5a73f);
  }
  g.own(roof,()=>{
    shell(car,[[2.571,1.209,-5.328,5.328,.118],[2.779,1.214,-5.329,5.329,.124],
      [2.929,1.187,-5.306,5.306,.142],[3.006,1.04,-5.176,5.176,.116]],WHITE);
    box(0,2.559,0,2.315,.036,10.325,DARK);
    for(const k of SIDES){
      const side=[k,0,0];
      box(k*1.199,2.562,0,.049,.104,10.455,NIGHT);
      box(k*1.197,1.239,0,.047,.099,10.455,NIGHT);
      box(k*1.211,2.801,0,.022,.082,10.35,paint,CLEAR);
      bar([k*.451,2.292,-3.974],[k*.451,2.292,4.916],.042,0xd39835);
      for(const end of SIDES){
        box(k*1.141,1.894,end*5.248,.137,1.412,.159,TRIM);
        box(k*.907,2.86,end*5.311,.186,.064,.027,end===1?RED:AMBER,'light');
      }
      const bays=[-5.195,-3.823,-2.606,-1.199,.104,1.415,2.724,4.072,5.195];
      for(let j=0;j<bays.length-1;j++){
        const a=bays[j],b=bays[j+1],mid=(a+b)*.5;
        const door=k===1&&(j===0||j===4);
        const p=[k*1.201,1.243,a],q=[k*1.201,1.243,b],r=[k*1.201,2.572,b],s=[k*1.201,2.572,a];
        glass(roof,k*1.196,1.897,mid,.051,1.362,b-a,side,[p,q,r,s],door?0x4e686e:0x38535e);
        box(k*1.196,1.903,a,.068,1.398,.077,NIGHT);
        if(door){
          box(k*1.219,1.419,mid,.044,2.284,.083,TRIM);
          box(k*1.219,.779,mid,.038,.986,b-a-.048,NIGHT);
          box(k*1.232,1.42,b-.026,.047,2.287,.077,TRIM);
          for(const edge of SIDES){
            const d=mid+edge*(b-a)*.241;
            box(k*1.245,.824,d,.015,.711,(b-a)*.408,0x2e4049,CLEAR);
            box(k*1.25,1.297,d,.02,.044,(b-a)*.399,0xfbb837);
            bar([k*1.115,1.25,d],[k*1.115,2.37,d],.032,AMBER);
          }
        }else box(k*1.197,2.176,mid,.038,.046,b-a,TRIM);
      }
      bar([k*1.109,2.569,-5.18],[k*1.245,2.293,-5.229],.051,TRIM);
      box(k*1.227,2.093,-5.231,.106,.392,.131,TRIM);
      box(k*1.227,2.094,-5.163,.091,.351,.009,ALLOY,CLEAR);
      bar([k*.556,1.266,-5.354],[k*.255,1.959,-5.357],.029,NIGHT);
      bar([k*.311,1.638,-5.36],[k*.196,2.236,-5.36],.023,NIGHT);
      box(0,2.473,k*5.323,2.253,.357,.067,NIGHT);
      decal(k<0?10:14,0,2.464,k*5.365,k<0?1.832:.521,.301,[0,0,k]);
      box(0,1.233,k*5.332,2.177,.085,.034,TRIM);
      glass(roof,0,1.768,k*5.321,2.205,1.094,.049,[0,0,k],[
        [-1.096,1.232,k*5.326],[1.096,1.232,k*5.326],[1.096,2.338,k*5.326],[-1.096,2.338,k*5.326]]);
    }
    box(1.222,2.302,-3.166,.022,.343,1.119,NIGHT);
    decal(10,1.239,2.3,-3.166,1.087,.243,[1,0,0]);
  });
  g.own(cooler,()=>{
    shell(car,[[2.991,.916,-1.484,3.101,.118],[3.269,.85,-1.239,2.857,.092],
      [3.307,.773,-1.187,2.772,.079]],0xccccbe);
    for(const z of [-.317,1.914]){
      pipe([0,3.308,z],[0,3.316,z],.564,STEEL,MATTE,16,true);
      for(let i=0;i<8;i++){
        const x=(i-3.5)*.128;
        box(x,3.319,z,.042,.002,2*Math.sqrt(.3-x*x),ALLOY);
      }
    }
  });
}

/** Place static cover on a road at ground level. Yaw is quantised to the
 * four cardinal headings, with the front bumper facing -Z at zero. */
export function park(ctx,x,z,kind='sedan',yaw=0,color){
  if(!Object.hasOwn(models,kind))kind='sedan';
  roadMaterials(ctx.surfaces);
  const car=carriage(ctx,x,z,yaw,kind,color);
  car.g.own(car.chassis,()=>{
    if(kind==='bus')transit(car);
    else if(kind==='van')delivery(car);
    else saloon(car);
  });
  return car.chassis;
}
