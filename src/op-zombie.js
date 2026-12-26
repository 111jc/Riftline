import * as T from 'three';
import {createRig,plant} from './op-rig.js';
import {clamp,smooth,ramp} from './op-geometry.js';
import {infectedPattern} from './op-zombie-body.js';
import {gearTier,linkTier,operatorQuality} from './op-quality.js';

const sizes=[[.96,1.029,.974],[.921,.982,.99],[1.344,1.282,1.274]];
const sides=[-1,1];
const stances=[-.232,-.446,-.165];
const eyeHeights=[1.58,1.44,2.01];
const nearRange=[4.6,6.5,8,11,13,17],farRange=[12.3,15,18,21,25,29];
const farMaterial=new T.MeshLambertMaterial({vertexColors:true});
farMaterial.name='Infected | distant';
const pulse=(v,a,b,c,d)=>ramp(a,b,v)*(1-ramp(c,d,v));
let serial=0;

export function createZombie(scene,variant=0){
  const type=Math.max(0,Math.min(2,variant|0));
  const runner=type===1,big=type===2;
  const near=t=>infectedPattern(type,t+1);
  let close=near(gearTier());
  const medium=infectedPattern(type,1),far=infectedPattern(type,0);
  const rig=createRig(scene,close),{root,mesh,mat,bones:b}=rig;
  mesh.scale.set(...sizes[type]);mesh.boundingSphere.radius=1.91;
  mesh.boundingSphere.center.y=.82;
  root.name=['Infected | worker','Infected | runner','Infected | breaker'][type];
  root.userData.headHeight=eyeHeights[type];
  root.userData.variant=type;
  const order=serial++,seed=(order*2.39996323)%6.283,lead=order%2===0?1:-1;
  let phase=seed,glow=0,lastDeath=0,dist2=0;
  linkTier(mat,t=>{
    const prev=close;
    close=near(t);
    if(mesh.geometry===prev.geometry)mesh.geometry=close.geometry;
  });
  mesh.onBeforeRender=(renderer,scene,camera)=>{
    if(!camera.isPerspectiveCamera||camera.parent?.isCubeCamera)return;
    const q=operatorQuality;
    dist2=camera.position.distanceToSquared(root.position)*(camera.fov/72)**2*(big?.68:1);
    const lo=nearRange[q]**2*(mesh.geometry===close.geometry?1:.8);
    const hi=farRange[q]**2*(mesh.geometry===far.geometry?.83:1);
    mesh.geometry=dist2>hi?far.geometry:dist2>lo?medium.geometry:close.geometry;
    mesh.material=mesh.geometry===far.geometry&&!glow?farMaterial:mat;
  };
  function update(dt,{time=0,speed=0,attack=0,death=0,hit=0,stagger=0,aimPitch=0}={}){
    if(death>=1&&lastDeath>=1&&!hit&&!glow)return;
    lastDeath=death;
    const fall=smooth(death),alive=1-fall;
    const stride=clamp(speed)*alive;
    phase+=dt*(runner?6.3+stride*8.2:big?3.6+stride*4.2:3.1+stride*4.8);
    const sway=Math.sin(phase),step=Math.cos(phase),breath=Math.sin(time*2.41+seed);
    const limp=runner?.015:big?.01:.036;
    const limpDip=limp*Math.max(0,lead*sway)*stride;
    const wind=pulse(attack,0,.157,.225,.431)*alive;
    const rush=pulse(attack,.182,.521,.618,.979)*alive;
    const bite=pulse(attack,.368,.553,.616,.776)*alive;
    const collapse=pulse(death,.015,.24,.38,.735);
    const lean=lead*(.035+.073*breath+.052*sway*stride);
    const height=(runner?.906:big?.946:.926)-stride*(.022+.019*step*step)-limpDip;
    const hipY=height*alive+(big?.283:.227)*fall+alive*.005*breath-.079*wind-.072*rush-.151*collapse;
    b.hip.position.set(alive*(.032*step*stride+.014*breath*lead),hipY,-rush*(big?.214:.31)+wind*.083-.137*fall);
    b.hip.rotation.set(0,alive*(.124*sway*stride-.17*lead*wind+.139*lead*rush)+fall*.184*lead,
      alive*(lean*.4+hit*.073*stagger));
    const h=hit*alive;
    const aim=clamp(aimPitch,-.52,.64);
    const angle=stances[type]+.05*breath+.032*sway*stride+.24*wind-.382*rush-.1*bite+.27*h;
    b.body.rotation.set(angle*alive-1.61*fall-.31*collapse,
      alive*(-.105*sway*stride+.055*breath+.215*lead*wind-.242*lead*rush+.109*stagger*h),
      alive*(lean-.05*step*stride+.109*h*stagger)+fall*.131*lead);
    b.head.rotation.set((-stances[type]*.73+.038*Math.sin(time*3.76+seed)+.51*aim+.267*rush-.178*bite+.387*h)*alive+
      .094*fall,.117*Math.sin(time*2.08+seed)*alive+.51*fall*lead,lean*.91*alive+.14*lead*h);
    const open=pulse(attack,.057,.316,.488,.618);
    b.jaw.rotation.x=-.086-.089*breath*alive-.39*open-.12*fall;
    b.jaw.position.z=-.059-.018*open;
    for(const s of sides){
      const tag=s===-1?'L':'R',forward=s*sway,reach=s===lead?1:.71;
      const swing=forward*stride;
      const raise=Math.max(0,s*step)*stride;
      const drag=s===lead&&!runner?.65:1;
      const f=(-s*.135*(1-stride)+swing*(runner?.385:big?.299:.256)*drag)*alive-
        .76*fall+lead*s*rush*.17;
      plant(b,s,hipY,f,s*(big?.087:.056)+s*fall*.133,raise*(runner?.183:.13)*drag+.016*fall+.042*collapse,-.29*raise+.83*fall,-s*.36*fall);
      const arm=b['upper'+tag],lower=b['lower'+tag],hand=b['hand'+tag];
      const idle=runner?.35:big?.269:s===lead?.844:.37;
      const shoulder=idle-(runner?.87:big?.53:.38)*swing+.092*breath+
        (big?.81:-.52)*wind*reach+(.985+reach*.39)*rush-.34*h;
      arm.rotation.set(shoulder*alive+.157*fall,
        s*(.18+.28*wind-.39*rush)*alive,
        s*(.19+.071*breath+.636*wind-.485*rush+.114*h)*alive+s*(.56+.21*reach)*fall,'ZXY');
      lower.rotation.set(((runner?.977:big?.439:.552)+.183*step+.28*wind-.193*rush)*alive-.071*fall,
        s*.083*alive,-s*(.135+.119*rush)*alive);
      hand.rotation.set((.024+.124*Math.cos(time*2.17+seed)-.212*wind+.12*bite)*alive,
        -s*(1.62+.86*rush+.14*breath)*alive,-s*.085*alive,'YXZ');
    }
    glow=h>.001?1:0;
    mat.userData.gear.gearHit.value=h*.69;
  }
  update(0);
  return {root,update,getMuzzle:()=>b.head.localToWorld(new T.Vector3(0,.079,-.117)),dispose:rig.dispose};
}
