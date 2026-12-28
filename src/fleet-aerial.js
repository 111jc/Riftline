// Presentation only. Flight, placement, targeting, collision and hit tests
// are owned by Mission and OperatorSkills, never by this LOD.
import * as T from 'three';
import {Forge,coat,paints as P,shade,finish,PI,TAU,sides,mix,tickStencils} from './fleet-forge.js';
import {fidelity,projectionScale} from './fleet-quality.js';

const Y=[0,1,0],Z=[0,0,1],X=[1,0,0],O=[0,0,0];
const black=coat(0x171d22,.48,.46,0,.37),edge=coat(0x515d62,.44,.66,0,.48);
const carbon=coat(0x343b42,.441,.314,0,.14),rubber=coat(0x151b1c,.76,.07,0,.2);
const gray=coat(0x535d5f,.55,.42,0,.54),nickel=coat(0xb6bdb7,.33,.85,0,.28);
const ceramic=coat(0xc5c4b7,.425,.268,0,.52),bone=coat(0xe5e4d7,.42,.22,0,.55);
const field=coat(0x626c56,.55,.36,0,.67),mustard=coat(0xe6a332,.472,.44,0,.64);
const orange=coat(0xde611b,.473,.34,0,.57),gold=coat(0xb8884a,.294,.75,0,.25);
const iris=coat(0x133352,.106,.68,0,.018),thermo=coat(0x523526,.106,.67,0,.02);
const enamel=coat(0x167674,.433,.37,0,.47),idLight=coat(0xa3fdff,.13,.21,3.2,.01);
const led=coat(0x11f1e4,.16,.14,2.6,.01),flash=coat(0xff3f16,.19,.12,-5.12,.01);
const dim=coat(0x10494e,.193,.31,.23,.035),stop=coat(0xff5a18,.16,.18,2.87,.035);
const family=new Map();
let skin,arcMaterial;
function laminate(){
 if(skin)return skin;
 const shared=finish();
 skin=shared.clone();skin.name='Fleet · composite and optical coatings';
 skin.customProgramCacheKey=()=>shared.customProgramCacheKey()+'/avionics-1';
 skin.onBeforeCompile=(shader,renderer)=>{
  shared.onBeforeCompile(shader,renderer);
  if(!shader.uniforms.fleetQuality)return;
  shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',projectedFinish+'\n#include <alphatest_fragment>');
 };
 return skin;
}
const projectedFinish=`
 if(abs(vSurface.x-.441)<.00015){
   vec2 bias=mat2(.707107,-.707107,.707107,.707107)*faceUV;
   vec2 cell=bias*388.;
   float visible=1.-smoothstep(.21,.66,length(fwidth(cell)));
   vec2 weave=sin(3.141593*cell);
   float band=smoothstep(-.09,.09,weave.x*weave.y);
   float ridge=mix(abs(weave.y),abs(weave.x),band);
   float filament=mix(sin(31.4159*cell.y),sin(31.4159*cell.x),band);
   float gloss=mix(abs(viewRay.y),abs(viewRay.x),band);
   float fiber=(ridge*.59+(gloss-.5)*.34-.32+.045*filament)*visible;
   diffuseColor.rgb=vColor.rgb*(.88+fiber+micro.g*.12);
   bumped=(ridge*.000033+.000003*filament)*visible;polish=fiber*.32+.027;scrape=.0;
 }else if(abs(vSurface.x-.106)<.00015){
   float angle=clamp(abs(dot(viewRay,fleetN)),0.,1.);
   float rimLens=pow(1.-angle,2.1);
   vec3 film=.5+.5*cos(vec3(.36,1.76,3.14)+angle*13.);
   diffuseColor.rgb=vColor.rgb*(1.2+.82*film)+vec3(.093,.25,.33)*rimLens;
   bumped=.0;polish=.007;scrape=.02;
 }
`;

// Work in millimetres, but supply metres to all world-space shaders.
class Bench extends Forge{
 constructor(){super();this.coarse=true}
 mesh(name,shadow=true){
  for(let i=0;i<this.positions.length;i++)this.positions[i]*=.001;
  const m=super.mesh(name,shadow);m.material=laminate();return m;
 }
}
function bolt(b,p,n=Y,r=2.15){
 const a=[p[0]+n[0]*.72,p[1]+n[1]*.72,p[2]+n[2]*.72];
 b.tube(p,a,r,edge,8,r*.88,true,false);
 b.tube(a,[a[0]+n[0]*.16,a[1]+n[1]*.16,a[2]+n[2]*.16],r*.47,P.recess,6,r*.47,true,false);
}
function ring(b,p,n,r0,r1,depth,c,segments=28){
 b.turn(p,n,[[0,r1],[depth,r1],[depth,r0],[0,r0],[0,r1]],c,segments,false);
}
function hull(b,sections,c,lip){
 b.loft(sections.map(([z,y,w,h,cut])=>[
  [-w+cut,y-h,z],[w-cut,y-h,z],[w,y-h+cut,z],[w,y+h-cut,z],
  [w-cut,y+h,z],[-w+cut,y+h,z],[-w,y+h-cut,z],[-w,y-h+cut,z]
 ]),(i,j)=>j===0?shade(c,.64):j===4?c:j===2||j===6?lip:shade(c,j<3?.82:1.04));
}
function lens(b,x,y,z,r,c=iris,n=24){
 b.turn([x,y,z],Z,[[0,r],[r*.12,r*1.022,edge],[r*.31,r,black],[r*.39,r*.922,nickel],
  [r*.39,r*.839,black],[r*.25,r*.817,P.recess],[r*.25,r*.758,gold],[r*.19,r*.73,black]],black,n,false);
 b.turn([x,y,z],Z,[[r*.192,r*.748],[r*.27,r*.59],[r*.31,r*.43],[r*.355,r*.20],[r*.36,.001]],c,n,false);
}
function deck(b,sentry){
 const shell=sentry?field:ceramic,trim=sentry?mustard:orange;
 hull(b,[[-153,8,41,20,9],[-129,10,70,37,14],[-70,10,78,43,16],
  [46,8,81,44,18],[99,6,74,40,14],[146,5,49,25,12]],carbon,black);
 hull(b,[[-133,42,46,5,3],[-87,56,62,14,8],[41,57,66,15,9],
  [96,51,62,12,6],[136,36,43,7,4]],shell,edge);
 hull(b,[[-124,-21,44,10,5],[-69,-32,64,15,9],[53,-35,61,15,9],[103,-22,45,11,7]],black,edge);
 b.box([0,73,-21],[96,6,116],carbon,2.5);
 b.box([0,76,-15],[81,3,81],sentry?gray:shade(ceramic,.82),1.35);
 b.tag(sentry?'037':'DRONE',[0,77.75,-12],[66,0,0],[0,0,-34],sentry?bone:black);
 b.tag('LOGO',[0,77.78,14],[19,0,0],[0,0,-10],sentry?trim:black);
 b.box([0,72.7,-65],[67,9,13],black,2);
 b.box([0,77.3,-65],[39,1.5,7],trim,.55);
 for(const s of sides){
  for(const z of [-72,29])bolt(b,[s*42,76,z]);
  b.box([s*55,70,1],[5.7,4,65],trim,1.1);
  b.box([s*85,8,-6],[19,47,134],shell,8);
  b.box([s*94,10,-10],[4.4,30,95],black,2);
  for(let j=0;j<10;j++)b.box([s*97,10,-50+j*8.5],[3.2,24,3.3],edge,0,[.27,0,0]);
  b.tag('ID',[s*95.2,9,47],[0,0,-s*20],[0,14,0],sentry?bone:black);
  b.box([s*75,36,76],[14,20,61],trim,4.7,[.14,0,s*.37]);
  b.box([s*76,-21,-3],[14,16,130],edge,3.1);
  b.box([s*76,-29,2],[9,4,75],nickel,1.4);
  for(const z of [-61,55])bolt(b,[s*94.7,-2,z],[s,0,0],2.8);
  const foot=[s*53,41,-103],tip=[s*76,116,-159];
  b.tube(foot,tip,2.5,carbon,8,1.86);
  b.tube(foot,mix(foot,tip,.32),6.55,black,10,5);
  b.tube(mix(foot,tip,.24),mix(foot,tip,.34),5.56,edge,10,5.32);
  b.tube(mix(foot,tip,.87),tip,3.06,rubber,8,2.53);
  b.box([s*46,6,-145],[25,27,13],edge,5);
  b.box([s*46,9,-153],[21,8,4],s<0?flash:led,1.55);
 }
 b.tag('WARNING',[0,17,-153.4],[-62,0,0],[0,17,0],bone);
 b.box([0,-4,-153],[49,10,2],P.recess,1);
 for(let i=0;i<6;i++)b.tube([-17+i*6.8,-3,-154],[-17+i*6.8,-3,-155],1.32,gold,6);
 b.box([0,6,145],[103,38,17],rubber,8);
 b.box([0,7,154],[93,30,7],black,3);
 for(const s of sides){
  lens(b,s*29,7,157,11.75,s<0?iris:thermo,18);
  b.tube([s*11,8,157],[s*11,8,161],3.1,s<0?led:stop,9);
 }
 b.box([0,21,148],[85,5,19],edge,1.7);
 b.box([0,23,154],[53,3,4],trim,1);
}
function arm(b,s,t,x,z,r,sentry){
 const ox=s*x,oz=t*z,root=[s*68,9,t*61],end=[ox,15,oz],accent=sentry?mustard:orange;
 const d=Math.hypot(ox-root[0],oz-root[2]),yaw=Math.atan2(ox-root[0],oz-root[2]);
 b.at(root,[0,yaw,0],()=>{
  hull(b,[[0,0,26,17,6],[44,3,22,13,6],[d-38,7,13,9,4],[d,6,17,11,5]],carbon,gray);
  b.box([0,1,37],[49,31,23],gray,4);
  b.box([0,17,37],[38,4,13],accent,1);
  for(const k of sides){
   bolt(b,[k*14,19.1,37]);
   b.tube([k*12,12,48],[k*10,13,d-18],2.65,edge,7);
  }
  const cable=[[0,18,9],[-5,24,31],[-5,23,65],[-5,19,d*.66],[-3,19,d-27],[1,12,d-21]];
  for(const q of sides)b.pipe(cable.map(([u,v,w])=>[u+q*2.25,v,w]),1.69,q>0?rubber:(sentry?orange:P.red),6);
  b.box([-4,20,d*.61],[17,10,5],rubber,1.2);
  b.tube([0,-2,53],[0,-33,62],9.5,edge,7,7);
  b.tube([0,-23,59],[0,-141,74],5.35,carbon,9,4.56);
  b.tube([0,-117,71],[0,-143,74],6.35,black,8,6.81);
  b.tube([0,-143,57],[0,-143,91],6.65,rubber,10);
  b.tube([0,-144,81],[0,-144,88],6.77,accent,9);
 });
 b.at(end,null,()=>{
  b.turn(O,Y,[[-35,11],[-26,18],[-22,23],[-14,25],[-7,26,edge],[4,26,black],[8,25,nickel],
   [10,23,black],[20,22.5,gold],[24,24,edge],[36,23,carbon],[41,19,edge],[43,10,black]],gray,18);
  for(let j=0;j<12;j++){
   const a=TAU*j/12;
   b.box([23.3*Math.sin(a),14,23.3*Math.cos(a)],[4.4,11,2],black,0,[0,a+.12,0]);
  }
  b.tube([0,-35,0],[0,-39,0],10.9,black,14,8);
  b.tube([0,-39,0],[0,-40,0],7.8,t<0?flash:(s<0?stop:led),14,6);
  // Double-walled shroud and swept spokes below the propeller disc.
  b.turn(O,Y,[[24,r-.5],[27,r+1,edge],[50,r,carbon],[54,r-2.6,gray],[54,r-5.6,nickel],
   [51,r-7,black],[27,r-6.5,black],[24,r-4.5,edge],[24,r-.5,gray]],carbon,40,false);
  for(let j=0;j<5;j++){
   const a=TAU*j/5+.52*s*t;
   b.at(O,[0,a,0],()=>{
    b.tube([6,4,19],[-8,28,r-4],3.42,carbon,6,2.7);
    b.box([-8,28,r-4],[12,10,7],edge,1.4);
    b.box([-8,54,r-4],[12,1.2,5],j===1||j===3?accent:gray);
   });
  }
  for(let k=-1;k<=1;k++){
   const a=s*PI*.5+k*.109;
   b.at(O,[0,a,0],()=>b.box([0,38,r+.49],[r*.073,15,1.08],accent,0,[0,0,-s*.288]));
  }
  b.at(O,[0,t<0?PI:0,0],()=>{
   b.box([0,37,r+1.3],[44,16,7],black,3);
   b.box([0,37,r+5],[33,7,2.6],t<0?flash:(s<0?stop:led),1.2);
  });
 });
}
function propeller(r,sentry){
 const p=new Bench(),n=sentry?4:3;
 p.turn(O,Y,[[-7,10],[0,16],[4,14,edge],[7,10,carbon],[8,6,black],[11,5,nickel]],black,16);
 for(let j=0;j<n;j++)p.at(O,[0,TAU*j/n,0],()=>{
  const blade=[[9,1,1,5],[24,1,5,10],[r*.5,.15,6,12],[r*.77,-.5,2,10],[r*.867,.45,-6,7],[r-10,1,-8,4]];
  const rows=blade.map(([x,y,z,w])=>[[x,y-1.33,z-w],[x,y+1.7,z+w],[x,y+3.1,z+w*.3],[x,y+1,z-w]]);
  p.loft(rows,(i,k)=>i===4?sentry?mustard:orange:i===3?nickel:k===0?black:carbon);
  bolt(p,[16,3.3,3.5],Y,1.85);
 });
 return p.mesh('Swept impeller',false);
}
function cameraPod(b,sentry){
 const trim=sentry?mustard:orange;
 // Independent pitch cradle and dampers. The skill follows the same aim
 // vector as the damage simulation; no extra tracer or hit is generated.
 b.turn([0,-42,85],Y,[[0,33],[-7,34,edge],[-11,34,black],[-16,31,nickel],[-19,29]],black,20);
 for(const s of sides){
  b.box([s*45,-64,83],[12,51,27],gray,5,[.25,0,s*.19]);
  b.tube([s*36,-79,94],[s*58,-79,94],14,black,14,14);
  b.tube([s*58,-79,94],[s*61,-79,94],10,edge,14,8);
  bolt(b,[s*61,-79,94],[s,0,0],4.6);
  b.pipe([[s*67,-27,49],[s*64,-49,54],[s*59,-68,69],[s*54,-76,92]],2.87,rubber,7);
  b.box([s*50,-57,84],[4.5,15,20],trim,1.1,[.25,0,s*.19]);
 }
 const e=new Bench();
 e.orb(O,[45,38,43],sentry?gray:ceramic,24,14);
 e.turn(O,Z,[[12,37],[21,38,carbon],[27,34,edge],[34,31,black],[38,31,black]],black,28);
 if(!sentry){
  lens(e,-5,2,37,24.1,iris,36);
  lens(e,18,11,37,8.3,thermo,16);
  lens(e,19,-8,37,6.9,iris,14);
  e.tube([-2,-26,37],[-2,-26,40],2.43,led,8);
 }else{
  lens(e,0,10,38,16.85,thermo,28);
  e.turn([0,-13,37],Z,[[0,11],[11,11,edge],[13,9,black],[30,9,black],[36,10,nickel],
   [56,10,black],[60,8.8,edge],[60,5.81,edge],[48,5.81,P.recess]],black,16,false);
  e.tube([0,-13,41],[0,-13,51],6,P.recess,12);
  for(const s of sides)lens(e,19*s,-5,38,6.5,iris,12);
 }
 e.tag('16',[0,1,-43],[24,0,0],[0,13,0],black);
 const pod=e.mesh('Stabilised camera');
 pod.position.set(0,-.079,.094);return pod;
}
function sweep(x,z,r){
 // A single transparent draw for all four swept discs. Opaque blades below
 // are still individually animated and shaded by the game environment.
 const p=[],index=[];
 for(const s of sides)for(const t of sides){
  const off=p.length/3;
  for(let i=0;i<=40;i++){
   const a=i*TAU/40;
   for(const d of [21,r-9])p.push((s*x+Math.cos(a)*d)/1000,.063,(t*z+Math.sin(a)*d)/1000);
   const k=off+i*2;
   if(i)index.push(k-2,k-1,k,k-1,k+1,k);
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(index);
 arcMaterial??=new T.MeshBasicMaterial({color:0x57606a,side:T.DoubleSide,transparent:true,opacity:.146,depthWrite:false});
 arcMaterial.forceSinglePass=true;
 const arc=new T.Mesh(g,arcMaterial);arc.name='Rotor slipstream';return arc;
}
function flight(sentry){
 const g=new T.Group(),b=new Bench();
 const x=sentry?214:263,z=sentry?173:229,r=sentry?107:149;
 deck(b,sentry);
 for(const s of sides)for(const t of sides)arm(b,s,t,x,z,r,sentry);
 const pod=cameraPod(b,sentry);
 g.add(b.mesh(sentry?'Sentinel · alloy frame':'Recon · composite frame'),pod);
 const fan=propeller(r,sentry);
 for(const s of sides)for(const t of sides){
  const rotor=fan.clone();rotor.position.set(s*x*.001,.061,t*z*.001);
  rotor.userData.direction=s*t;g.add(rotor);
 }
 g.add(sweep(x,z,r));
 if(sentry)g.rotation.y=PI;
 return g;
}
function care(){
 const b=new Bench(),g=new T.Group(),trim=coat(0x779891,.51,.43);
 b.box([0,38,0],[465,56,294],rubber,12);
 b.box([0,148,0],[461,223,288],enamel,21);
 b.box([0,208,0],[465,16,292],black,7);
 b.box([0,242,0],[470,52,294],trim,11);
 b.box([0,278,0],[482,43,307],bone,11);
 b.box([0,302,0],[414,22,276],rubber,9);
 b.box([0,311,0],[392,14,252],ceramic,6);
 b.box([0,319,0],[148,4,148],enamel,1.8);
 b.box([0,322,0],[114,3,33],bone,1);
 b.box([0,322,0],[33,3,114],bone,1);
 for(const s of sides){
  b.box([s*223,151,0],[27,249,297],carbon,11);
  b.box([s*236,147,0],[14,158,211],trim,6);
  b.box([s*243,164,0],[7,107,165],black,3);
  b.box([s*251,179,0],[14,18,139],nickel,5);
  for(let j=0;j<10;j++)b.box([s*246,108,j*16-72],[7,37,7],edge,2.5,[.12,0,0]);
  for(const t of sides){
   b.box([s*198,27,t*116],[68,54,78],black,10);
   b.box([s*203,12,t*114],[59,22,72],rubber,8);
   b.box([s*203,286,t*120],[73,66,71],carbon,10);
   b.box([s*200,318,t*112],[41,9,39],edge,4);
   bolt(b,[s*200,323,t*112],Y,5);
   b.box([s*155,214,t*151],[46,117,13],black,4);
   b.box([s*155,235,t*158],[31,50,11],nickel,3);
   b.tube([s*136,213,t*163],[s*174,213,t*163],6.4,edge,8);
   b.box([s*155,187,t*162],[27,41,10],orange,4);
   bolt(b,[s*155,257,t*164],[0,0,t],3);
  }
  b.at(O,[0,s===1?0:PI,0],()=>{
   b.box([0,146,146],[164,105,11],ceramic,5);
   b.box([0,146,152],[35,84,3],enamel,1.4);
   b.box([0,146,152],[92,31,3],enamel,1.4);
   b.tag('SERIAL',[-104,132,145],[40,0,0],[0,18,0],bone);
   b.box([0,241,150],[164,32,10],black,4);
   b.tag('PANEL',[-45,241,155.4],[52,0,0],[0,23,0],idLight);
   for(let j=0;j<7;j++)b.box([2+j*10,241,156],[5,13,2],j<5?led:dim);
   for(let j=0;j<12;j++)b.box([j*17-93.5,64,146],[9.3,28,4],black,1.6,[0,0,.31]);
   b.tag('RIFTLINE',[0,283,154.1],[136,0,0],[0,17,0],black);
  });
 }
 b.turn([141,316,-74],Y,[[0,32],[12,31,edge],[17,24,black],[26,24,nickel],[34,22,black],
  [112,22,led],[116,26,edge],[131,26,carbon],[138,18,nickel],[144,13,idLight]],black,22);
 for(const s of sides)for(const t of sides){
  b.tube([141+s*16,339,-74+t*16],[141+s*16,424,-74+t*16],2.35,edge,6);
 }
 b.tube([-148,319,-71],[-148,334,-71],25,enamel,16);
 b.tube([-148,333,-71],[-148,337,-71],16,dim,16);
 b.pipe([[-148,336,-71],[-148,348,-58],[-142,360,-24],[-139,347,41],[-143,327,72]],4.7,rubber,8);
 b.box([-144,321,73],[38,16,23],edge,5);
 // The simulation origin already includes a 25 mm clearance for the pulse
 // rings. Put only the shell back on its feet, leaving the healing origin alone.
 g.position.y=-.025;
 g.add(b.mesh('Resuscitation station'));return g;
}

function template(type){
 let obj=family.get(type);
 if(!obj){obj=type==='care'?care():flight(type==='sentry');family.set(type,obj)}
 return obj;
}
class FieldEquipment extends T.LOD{
 constructor(low,type){
  super();
  this.name=low.name;
  this.kind=type;this.elapsed=0;this.aimY=0;
  this.recoil=0;this.low=low;this.high=null;
  this.holder=new T.Group();this.holder.visible=false;
  this.addLevel(this.holder,0);this.addLevel(low,type==='care'?10:13,.12);
  this._currentLevel=1;
  this.userData.update=(t,y=0,impulse=0)=>{
   this.elapsed=t;this.aimY=y;this.recoil=impulse;
   if(this.kind==='recon')this.low.userData.update(t);
   if(fidelity.value>=2){tickStencils(t);this.detail();}
   return !!this.high&&fidelity.value>=2;
  };
 }
 detail(){
  if(!this.high){
   this.high=template(this.kind).clone();
   this.holder.add(this.high);
   this.gimbal=this.high.getObjectByName('Stabilised camera');
   this.rotors=this.high.children.filter(c=>c.name==='Swept impeller');
  }
  if(this.gimbal){
   const t=this.elapsed,aim=this.kind==='sentry',tilt=aim?-Math.asin(Math.min(.65,Math.max(-.78,this.aimY))):.185+.094*Math.sin(t*1.62);
   this.gimbal.rotation.x=tilt;
   this.gimbal.rotation.y=aim?.034*Math.sin(t*2.8):.18*Math.sin(t*1.39);
   this.gimbal.position.z=.094-.041*Math.min(.122,this.recoil);
   for(let j=0;j<this.rotors.length;j++){
    const rotor=this.rotors[j];
    rotor.rotation.y=t*(aim?104.4:89.8)*rotor.userData.direction+j*1.719;
   }
  }
 }
 update(camera){
  const level=fidelity.value;
  let near=false;
  if(level>=2){
   const a=this.matrixWorld.elements,b=camera.matrixWorld.elements;
   const reach=this.levels[1].distance*projectionScale(camera)*[0,0,.41,.63,.89,1][level]*(this._currentLevel?.92:1);
   near=(a[12]-b[12])**2+(a[13]-b[13])**2+(a[14]-b[14])**2<reach*reach;
   if(near&&!this.high){this.detail();this.holder.updateMatrixWorld(true)}
  }
  this.holder.visible=near;
  this.low.visible=!near;this._currentLevel=near?0:1;
 }
}
export function detailedDevice(low,type){return new FieldEquipment(low,type)}
export function disposeDevices(){
 const owned=new Set();
 for(const g of family.values())g.traverse(m=>{if(m.geometry)owned.add(m.geometry)});
 for(const geometry of owned)geometry.dispose();
 skin?.dispose();arcMaterial?.dispose();
}

