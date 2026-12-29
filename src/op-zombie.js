import * as T from 'three';
import {createRig,plant} from './op-rig.js';
import {Gait} from './op-gait.js';
import {clamp,smooth,ramp} from './op-geometry.js';
import {infectedPattern} from './op-zombie-body.js';
import {gearTier,linkTier,operatorQuality} from './op-quality.js';

const sizes=[[.96,1.029,.974],[.921,.982,.99],[1.344,1.282,1.274]];
const sides=[-1,1];
const stances=[-.232,-.446,-.165];
const eyeHeights=[1.58,1.44,2.01];
// Late prone contact correction, fitted against actual skinned mesh surfaces
// across all four detail levels. Preserve planted leg solve and entity root.
const settleDrop=[.070,.060,.090],settleHead=[.05,0,.10],settleElbow=[0,0,.10];
const nearRange=[4.6,6.5,8,11,13,17],farRange=[12.3,15,18,21,25,29];
const farMaterial=new T.MeshLambertMaterial({vertexColors:true});
farMaterial.name='Infected | distant';
const pulse=(v,a,b,c,d)=>ramp(a,b,v)*(1-ramp(c,d,v));
let serial=0;
// Immutable, LOD-specific support samples. Select per skin-weight group along
// all signed axes/diagonals once; CPU evaluation is only used on down poses.
const supportCache=new WeakMap();
const supportDirections=[];
for(const x of [-1,0,1])for(const y of [-1,0,1])for(const z of [-1,0,1])if(x||y||z)supportDirections.push([x,y,z]);
function supports(geometry){
  const prev=supportCache.get(geometry);if(prev)return prev;
  const p=geometry.getAttribute('position'),w=geometry.getAttribute('skinWeight'),j=geometry.getAttribute('skinIndex'),groups=new Map();
  for(let i=0;i<p.count;i++){
    const a=j.getX(i),b=j.getY(i),blend=w.getY(i);
    const key=blend>1e-4&&w.getX(i)>1e-4?a+'/'+b+'/'+Math.round(blend*4):String(blend>.9999?b:a);
    let group=groups.get(key);if(!group){group=supportDirections.map(()=>({v:Infinity,i:-1}));groups.set(key,group)}
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    for(let k=0;k<supportDirections.length;k++){const d=supportDirections[k],v=x*d[0]+y*d[1]+z*d[2];if(v<group[k].v)group[k]={v,i}}
  }
  const ids=[...new Set([...groups.values()].flat().map(x=>x.i).filter(i=>i>=0))];
  supportCache.set(geometry,ids);return ids;
}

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
  const gait=new Gait(root,b,mesh.scale,seed);
  let glow=0,lastDeath=0,dist2=0,presentedMode=null,transition=null;
  const poseBones=mesh.skeleton.bones,groundPoint=new T.Vector3(),entryRotation=new T.Quaternion();
  const resetPresentation=()=>{gait.reset();lastDeath=0;glow=0;transition=null;presentedMode=null;mesh.position.y=0;};
  function smoothEntry(mode,death,dt){
    if(mode!==presentedMode){
      // Do not invent an entry pose when a preview jumps well inside a down clip.
      transition=presentedMode&&dt>0&&death<.18?{
        p:poseBones.map(x=>x.position.clone()),q:poseBones.map(x=>x.quaternion.clone()),
        elapsed:0,ready:false
      }:null;
      presentedMode=mode;
    }
  }
  function applyEntry(mode,dt){
    if(!transition)return;
    // Decay a fixed entry-pose residual while the target clip moves in time.
    // Interpolating from a frozen whole pose to an already moving target would
    // delay the fall and then force the character to catch up in a few frames.
    if(!transition.ready){
      for(let i=0;i<poseBones.length;i++){
        transition.p[i].sub(poseBones[i].position);
        transition.q[i].premultiply(entryRotation.copy(poseBones[i].quaternion).invert());
      }
      transition.ready=true;
    }
    const k=smooth(transition.elapsed/(mode==='down'?.23:.18));
    for(let i=0;i<poseBones.length;i++){
      poseBones[i].position.addScaledVector(transition.p[i],1-k);
      poseBones[i].quaternion.multiply(entryRotation.identity().slerp(transition.q[i],1-k));
    }
    transition.elapsed+=Math.max(0,dt);
    if(k>=1)transition=null;
  }
  function groundDown(death){
    mesh.position.y=0;
    if(!death)return;
    root.updateMatrixWorld(true);
    let minY=Infinity;
    for(const id of supports(mesh.geometry)){
      mesh.getVertexPosition(id,groundPoint).applyMatrix4(mesh.matrixWorld);
      minY=Math.min(minY,groundPoint.y-root.position.y);
    }
    if(Number.isFinite(minY))mesh.position.y=Math.max(-.085,Math.min(.12,.004-minY));
  }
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
  function update(dt,state={}){
    const {time=0,attack=0,death=0,hit=0,stagger=0,aimPitch=0}=state;
    if(death>=1&&lastDeath>=1&&!hit&&!glow&&!transition)return;
    const mode=death>0?'down':attack>.015?'action':'move';
    smoothEntry(mode,death,dt);
    lastDeath=death;
    const fall=smooth(death),alive=1-fall;
    const walking=gait.sample(dt,state,death>0||attack>.015);
    const stride=walking?gait.weight:0;
    const sway=gait.wave,step=gait.sway,breath=Math.sin(time*2.41+seed);
    const limp=runner?.015:big?.01:.036;
    const limpDip=limp*Math.max(0,lead*sway)*stride;
    const wind=pulse(attack,0,.157,.225,.431)*alive;
    const rush=pulse(attack,.182,.521,.618,.979)*alive;
    const bite=pulse(attack,.368,.553,.616,.776)*alive;
    const collapse=pulse(death,.015,.24,.38,.735);
    const settle=ramp(.50,.94,death);
    const lean=lead*(.035+.073*breath+.052*sway*stride);
    const height=(runner?.906:big?.946:.926)-stride*(.022+.019*step*step)-limpDip;
    const hipY=height*alive+(big?.283:.227)*fall+alive*.005*breath-.079*wind-.072*rush-.151*collapse-settleDrop[type]*settle;
    b.hip.position.set(alive*(.032*step*stride+.014*breath*lead),hipY,-rush*(big?.214:.31)+wind*.083-.137*fall);
    b.hip.rotation.set(0,alive*(.124*sway*stride-.17*lead*wind+.139*lead*rush)+fall*.184*lead,
      alive*(lean*.4+hit*.073*stagger));
    const h=hit*alive;
    const aim=Math.max(-.52,Math.min(.64,aimPitch));
    const angle=stances[type]+.05*breath+.032*sway*stride+.24*wind-.382*rush-.1*bite+.27*h;
    b.body.rotation.set(angle*alive-1.61*fall-.31*collapse,
      alive*(-.105*sway*stride+.055*breath+.215*lead*wind-.242*lead*rush+.109*stagger*h),
      alive*(lean-.05*step*stride+.109*h*stagger-.081*stride*gait.strafe)+fall*.131*lead);
    b.head.rotation.set((-stances[type]*.73+.038*Math.sin(time*3.76+seed)+.51*aim+.267*rush-.178*bite+.387*h)*alive+
      .094*fall+settleHead[type]*settle,.117*Math.sin(time*2.08+seed)*alive+.51*fall*lead,lean*.91*alive+.14*lead*h);
    const open=pulse(attack,.057,.316,.488,.618);
    b.jaw.rotation.x=-.086-.089*breath*alive-.39*open-.12*fall;
    b.jaw.position.z=-.059-.018*open;
    if(walking)gait.pose(big?.191:.16,.135,1,runner?0:lead);
    for(const s of sides){
      const tag=s===-1?'L':'R',reach=s===lead?1:.71;
      const swing=s*sway*stride*(gait.fwd+.48*gait.strafe);
      if(!walking){
        const f=-s*.135*alive-.76*fall+lead*s*rush*.17;
        plant(b,s,hipY,f,s*(big?.087:.056)+s*fall*.133,.016*fall+.042*collapse,.83*fall,-s*.36*fall);
      }
      const arm=b['upper'+tag],lower=b['lower'+tag],hand=b['hand'+tag];
      const idle=runner?.35:big?.269:s===lead?.844:.37;
      const shoulder=idle-(runner?.87:big?.53:.38)*swing+.092*breath+
        (big?.81:-.52)*wind*reach+(.985+reach*.39)*rush-.34*h;
      arm.rotation.set(shoulder*alive+.157*fall,
        s*(.18+.28*wind-.39*rush)*alive,
        s*(.19+.071*breath+.636*wind-.485*rush+.114*h)*alive+s*(.56+.21*reach)*fall,'ZXY');
      lower.rotation.set(((runner?.977:big?.439:.552)+.183*step*stride+.28*wind-.193*rush)*alive-.071*fall+settleElbow[type]*settle,
        s*.083*alive,-s*(.135+.119*rush)*alive);
      hand.rotation.set((.024+.124*Math.cos(time*2.17+seed)-.212*wind+.12*bite)*alive,
        -s*(1.62+.86*rush+.14*breath)*alive,-s*.085*alive,'YXZ');
    }
    applyEntry(mode,dt);
    groundDown(death);
    glow=h>.001?1:0;
    mat.userData.gear.gearHit.value=h*.69;
  }
  update(0);
  return {root,update,resetGait:resetPresentation,getMuzzle:()=>b.head.localToWorld(new T.Vector3(0,.079,-.117)),dispose:rig.dispose};
}
