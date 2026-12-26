import {TAU,tint,randomSequence,clamp} from './field-mesh.js';
import {facade,teal,navy,steel,silver,yellow,ivory,black,rust,orange} from './field-buildings.js';
import {terrainAt} from './field-surface.js';

const halfPi=Math.PI/2;
export function street(ctx) {
  const {id,g,layout,physics}=ctx;
  const {box,bar,disc,pipe,cable,card,own}=g;
  const rng=randomSequence(37882+id);
  const mark=(name,x,z,w,h,rot=0,col=0xdbd9c7,key='decal')=>card(name,x,.009+rng()*.003,z,w,h,'u',rot,col,key);
  const grime=(name,x,z,w,h,rot=0,col=0xffffff)=>mark(name,x,z,w,h,rot,col,'grime');
  function stripe(x,z,len,axis=0,col='line',width=.13,spacing=0) {
    const n=Math.ceil(len/(spacing||4.9)),step=len/n;
    for(let i=0;i<n;i++) {
      const t=(i-(n-1)*.5)*step;
      mark(col,x+(axis?0:t),z+(axis?t:0),step*(spacing?.54:.996),width,axis?halfPi:0,0xd4cdb8);
    }
  }
  function tracks(x,z,rotation=0,count=5) {
    const co=Math.cos(rotation),si=Math.sin(rotation);
    for(let i=0;i<count;i++){
      const t=(i-(count-1)*.5)*1.63;
      for(const a of [-1,1]){
        grime('tread',x+t*si+.88*a*co,z+t*co-.88*a*si,.48,1.65,rotation,0xaaa79f);
      }
    }
  }
  function boxMark(x,z,w,d,col='line') {
    stripe(x,z-d*.5,w,0,col);stripe(x,z+d*.5,w,0,col);
    stripe(x-w*.5,z,d,1,col);stripe(x+w*.5,z,d,1,col);
  }
  function helipad(x,z) {
    const r=7.43,segments=48;
    boxMark(x,z,17.6,17.6,'white');
    for(let i=0;i<segments;i++){
      const a=i/segments*TAU,co=Math.cos(a),si=Math.sin(a);
      mark('line',x+si*r,z+co*r,r*TAU/segments+.045,.43,a);
      if(!(i%6)) {
        mark('white',x+si*(r+1),z+co*(r+1),.92,.22,a+halfPi);
        const bx=x+si*(r+1.26),bz=z+co*(r+1.26);
        disc(bx,.052,bz,.17,.095,steel,'paint',6);
        disc(bx,.134,bz,.1,.097,0x3cff9f,'light',6);
      }
    }
    mark('helicopter',x,z,6.17,6.17);
    grime('oil',x+2.86,z+2.73,3.1,4.1,.64);grime('oil',x-2.41,z-2.79,2.7,3.3,-.31);
    for(let j=-2;j<=2;j++)mark('white',x+j*1.16,z+10.4,.56,2.02);
  }
  helipad(...layout.vehicles[2]);
  const main=id?6.1:5.43;
  for(const side of [-1,1]) {
    for(const [z,len] of id?[[46,42],[12,16],[-17,30],[-60,8]]:[[51,32],[12,22],[-26,31],[-57,17]])
      stripe(main*side,z,len,1,id?'line':'white',.175);
  }
  for(const [z,len] of id?[[46,41],[11,17],[-18,28]]:[[51,32],[12,22],[-26,31],[-57,17]]){
    stripe(0,z,len,1,id?'white':'line',.214,6.2);
  }
  for(const [x,z,dir] of [[-2.62,48,1],[2.65,38,-1],[-2.43,9,1],[2.4,-12,-1],[-2.5,-28,1],[3,-50,-1]])
    mark('arrow',x,z,1.08,3.47,dir>0?0:Math.PI);
  const roads=id?[[25,40,33],[-24,35,36],[29,-3,45],[-26,-5,36],[28,-32,42],[-26,-37,37],[-28,-55,43]]:[[-24,28,32],[23,40,30],[-26,-6,37],[30,-6,42],[30,-36,42],[-25,-45,34]];
  for(const [x,z,len] of roads){
    stripe(x,z,len,0,id?'white':'line',.145,4.82);
    for(const a of [-1,1])stripe(x,z+a*3.64,len,0,id?'line':'white',.1);
    mark('arrow',x,z-1.8,1,2.72,halfPi);
  }
  for(let i=0;i<7;i++)mark('white',-4.78+i*1.59,43.52,.604,2.08);
  mark('white',0,45.32,10.25,.23);
  boxMark(layout.vehicles[0][0],layout.vehicles[0][1],3.91,7.21);
  boxMark(layout.vehicles[1][0],layout.vehicles[1][1],2.84,4.36);
  const skid=[[1.72,57,.053,7],[-1.36,41,-.18,7],[3.8,27,.14,5],[.8,18,-.29,5],[-2,-10,.06,5],[17,id?39:40,halfPi,10],[-23,-5,halfPi+.11,6]];
  for(const v of skid)tracks(...v);
  for(let i=0;i<(id?73:52);i++) {
    const x=rng()*126-63,z=rng()*128-64;
    if(terrainAt(id,x,z)==='dirt')continue;
    const w=1.5+rng()*3.5;
    grime(i%2?'oil':'cracks',x,z,w,w*(.5+rng()*.63),rng()*TAU);
  }
  for(const [x,z] of [[-3,53],[3.9,40],[-5,28],[4.9,16],[-3,-7],[3,-34],[-4,-53],[17,-6],[-28,-6],[38,40]]){
    mark('manhole',x,z,1.02,1.02,.55);grime('cracks',x,z,3.51,2.63);
  }
  for(const z of [44,32,12,-13,-33,-51])for(const a of [-1,1])mark('drain',a*(main-.36),z,.39,1.44);
  for(const [x,z] of layout.sites){
    boxMark(x,z,5.4,5.4,'line');
    for(const side of [-1,1])for(let i=0;i<5;i++)mark('line',x+side*2.2,z-1.86+i*.92,.82,.31,-.64);
  }
  const [ex,ez]=layout.exit;
  boxMark(ex,ez,10,10,'white');
  for(let i=-2;i<=2;i++)mark('white',ex+i*1.56,ez+4.11,.77,1.27);

  function pole(x,z,side,h=7.68,flag=false) {
    const b=physics.add(x,h*.5,z,.31,h,.31,'metal',119);
    own(b,()=>{
      disc(x,.38,z,.31,.76,0xb1b1a4,'concrete',8);
      disc(x,h*.5,z,.142,h,steel,'metal',8,.093);
      disc(x,.97,z,.204,.54,navy,'paint',8);
      bar([x,h-.58,z],[x+side*.93,h+.24,z],.1,steel,'paint');
      bar([x+side*.88,h+.24,z],[x+side*2.15,h+.24,z],.112,steel,'paint');
      box(x+side*2.15,h+.17,z,.89,.214,.48,navy,'paint');
      box(x+side*2.15,h+.063,z,.743,.041,.383,0xffefb1,'light');
      if(flag){
        const flip=-side;
        box(x+flip*.61,h-1,z,1.35,.063,.081,navy,'paint');
        box(x+flip*.61,h-3.92,z,1.35,.066,.081,navy,'paint');
        card('flag',x+flip*.69,h-2.46,z,1.11,2.87,'s');
        card('flag',x+flip*.69,h-2.46,z-.01,1.11,2.87,'n');
      }
    });
    grime('contact',x,z,1.22,1.25);
  }
  const poles=id?
    [[-7.7,48,1,8.2,true],[8.55,44,-1,8.2,true],[-9.83,29,1],[13,10,-1],[-10,-3,1],[-9,-27,1],[20,-31,-1],[-42,-51,1],[35,37,1],[32,-5,-1],[-38,1,1],[-41,33,1],[-37,-57,1]]:
    [[-8.1,46,1,8.24,true],[8.64,46,-1,8.24,true],[-8.75,33,1],[11,10,-1],[-12,-2,1],[-9,-28,1],[7.74,-42,-1],[-7,-60,1],[16,37,1],[-35,32,1],[-38,-9,1],[44,-9,-1],[48,-38,-1]];
  for(const v of poles)pole(...v);
  function utility(rows) {
    let last;
    for(const [x,z,h] of rows) {
      physics.add(x,h*.5,z,.28,h,.28,'wood');
      disc(x,h*.5,z,.18,h,0x967753,'wood',7,.13);
      box(x,h-.66,z,2.62,.13,.149,steel,'paint');
      box(x,h-1.33,z,2.43,.114,.138,steel,'paint');
      for(const a of [-1,1]){
        bar([x,h-1.77,z],[x+a*1.13,h-.66,z],.09,steel,'paint');
        for(let i=0;i<3;i++)disc(x+a*1.13,h-.56+i*.1,z,.089,.077,0x34524e,'paint',6);
      }
      if(last)for(const o of [-1.13,0,1.13])
        cable([last[0]+o,last[2]-.34,last[1]],[x+o,h-.34,z],1.41+Math.abs(o)*.27,.036,0x282c2c,9);
      last=[x,z,h];
    }
  }
  if(!id){
    utility([[-22,44,10.54],[-22,25,9.73],[-43,17,11.31],[-45,-4,10.13],[-44,-24,11.64],[-45,-43,10.5],[-43,-64,11.7]]);
    utility([[16,42,9.28],[36,32,10.8],[39,13,10.29],[44,-7,10.6],[48,-32,11.2],[49,-58,10.96]]);
    utility([[-64,39,9],[-42,39,10.52],[-22,44,10.54],[16,42,9.28]]);
  }else{
    utility([[-37,28,10.27],[-39,10,9.54],[-40,-14,10.82],[-43,-36,10.29],[-39,-56,10.38]]);
    utility([[27,42,9.87],[23,20,9.24],[16,3,10.73],[11,-16,9.8],[10,-30,10.2]]);
  }
  function cone(x,z) {
    const piece=physics.add(x,.334,z,.36,.668,.36,'metal',8);
    own(piece,()=>{
      box(x,.037,z,.413,.074,.413,black,'paint');
      disc(x,.216,z,.16,.29,orange,'paint',7,.101);
      disc(x,.418,z,.101,.116,ivory,'paint',7,.073);
      disc(x,.56,z,.073,.168,orange,'paint',7,.037);
    });
    grime('contact',x,z,.76,.79);
  }
  for(const [x,z] of id?[[6.6,43],[6.67,41.25],[6.58,39.5],[-4,38],[-12,-1],[16,4],[27,26],[29,30],[-39,13]]:[[-6.31,39],[-6.06,37.4],[-5.51,35.7],[7.57,41.44],[7.11,39.6],[6.75,37.6],[10,33],[7.13,7],[-12,26],[-11,-14],[-7,-19],[12,-35],[24,39]])cone(x,z);
  // Small static wayfinding signs by the roads. The objective letters remain
  // physical objects when the tactical overlay is turned off.
  function sign(x,z,label,h=2.82,w=3.43) {
    const post=physics.add(x,h*.5,z,.134,h,.134,'metal',72);
    own(post,()=>{
      disc(x,h*.5,z,.082,h,steel,'paint',7);
      const shape=label==='speed'||label==='exit';
      if(!shape)box(x,h,z,w,w*.28,.112,navy,'paint');
      card(label,x,h,z+.062,w,shape?w:w*.261,'s');
      card(label,x,h,z-.062,w,shape?w:w*.261,'n');
    });
  }
  sign(-7.18,44.78,'speed',1.91,.77);
  sign(8.1,34,id?'sectorA':'entry',3.12,3.75);
  for(const [i,[x,z]] of layout.sites.entries())sign(x+(id?-4.4:4.3),z+3.9,'sector'+'ABC'[i],2.58,2.74);
  sign(ex-4,ez-5,'exit',2.64,1.17);sign(ex+4,ez-5,'out',2.64,3.36);
  for(const side of [-1,1])for(let j=-1;j<=1;j++) {
    const x=ex+side*5,z=ez+j*3.9;
    disc(x,.41,z,.137,.82,navy,'paint',8);
    disc(x,.79,z,.156,.12,0x46fba1,'light',8);
  }

  // Clear end-of-play silhouettes with intentional openings at the gates.
  function fence(side,from,to,offset) {
    const [bx,bz]=side==='n'?[0,-offset]:side==='s'?[0,offset]:side==='e'?[offset,0]:[-offset,0];
    const {p,dims}=facade(bx,bz,side);
    const count=Math.ceil((to-from)/4.4),len=(to-from)/count;
    for(let i=0;i<=count;i++){
      const u=from+len*i;
      box(...p(u,1.37),.104,2.74,.104,steel,'paint');
      bar(p(u,2.69),p(u,3.04,.28),.062,steel,'paint');
      if(i===count)continue;
      const pos=u+len*.5;
      box(...p(pos,.16),...dims(len,.32,.31),0xb1a899,'concrete');
      box(...p(pos,2.64),...dims(len,.072,.073),steel,'paint');
      card('mesh',...p(pos,1.46),len,2.36,side,0,0x849193,'grass');
      bar(p(u,3.04,.28),p(u+len,3.04,.28),.031,black,'paint');
      if(i%5===2)card('restricted',...p(pos,1.72,-.056),1.74,.44,{s:'n',n:'s',e:'w',w:'e'}[side]);
    }
  }
  if(!id){
    fence('n',-69,-7,72.24);fence('n',7,69,72.24);
    fence('s',-62,60,72.24);fence('w',-61,60,72.24);fence('e',-62,65,72.24);
  }else{
    fence('w',-28,18,72.45);fence('s',-63,-19,72.45);fence('n',-32,34,72.45);
  }
}

