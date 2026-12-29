import {Vector3,MathUtils,Box3} from 'three';
import {clamp} from '../data.js';

export const lenses=[
  ['auto','全身',0,.66,.095],
  ['body','胸挂与肩线',1.08,.72,.13],
  ['head','头部',.59,.42,.05],
  ['gun','枪械',1.35,-1.33,.18],
  ['hands','双手',.71,-1.2,.26],
  ['right','右手与扳机',.36,1.49,.105],
  ['left','左手与前托',.42,-1.31,.21],
  ['wrist','左腕与袖口',.39,-1.56,.12],
  ['wristR','右腕与袖口',.39,1.56,.12],
  ['forearm','左前臂',.65,-1.62,.18],
  ['elbow','左肘与衣褶',.5,-1.67,.26],
  ['elbowR','右肘与衣褶',.5,1.67,.26],
  ['shoulder','右肩与枪托',.62,1.84,.25],
  ['rear','背负',1,-2.77,.09],
  ['knees','膝部',.74,-.79,.16],
  ['feet','双脚与接地',.76,-1.35,.085],
  ['boot','右靴',.44,1.07,.25],
  ['forefoot','左前掌',.368,-1.49,.115],
  ['forefootR','右前掌',.368,1.49,.115],
  ['muzzle','枪口',.42,1.02,.19]
];
export const lensTable=Object.fromEntries(lenses.map(row=>[row[0],row]));
export const initialCamera=()=>({azimuth:lenses[0][3],elevation:lenses[0][4],zoom:1,track:'auto',panX:0,panY:0,fov:36});
const v=()=>new Vector3(),q=v(),w=v(),front=v(),lateral=v(),up=v(),relative=v(),focus=v();
const bone=(bones,key,out=q)=>out.setFromMatrixPosition((bones[key]||bones[key.replace('.','')]||bones.Hips).matrixWorld);
const point=(b,key)=>bone(b,key,focus);
const pair=(b,a,c,t=.5)=>point(b,a).lerp(bone(b,c),t);
const core=['Head','Mount_Helmet','Chest','Neck','Hips','Hand.L','Hand.R','Forearm.L','Forearm.R',
  'Middle2.L','Middle2.R','UpperArm.L','UpperArm.R','Shin.L','Shin.R','Toe.L','Toe.R','Foot.L','Foot.R','Mount_Back'];
function focusOn(model,track,act,phase,armed){
  const b=model.rig.bones,r=model.root.position,low=/Prone|Down|Crawl|Slide|GetUp/.test(act.name);
  switch(track){
    case 'body':return pair(b,'Chest','Neck',.34);
    case 'head':return point(b,'Head').add(w.set(0,.094,0));
    case 'wrist':return pair(b,'Hand.L','Forearm.L',.096);
    case 'wristR':return pair(b,'Hand.R','Forearm.R',.096);
    case 'forearm':return pair(b,'Forearm.L','Hand.L',.51);
    case 'elbow':return pair(b,'Forearm.L','Hand.L',.15);
    case 'elbowR':return pair(b,'Forearm.R','Hand.R',.15);
    case 'shoulder':return point(b,'UpperArm.R').add(w.set(0,-.036,0));
    case 'right':return pair(b,'Hand.R','Index2.R',.61);
    case 'left':return pair(b,'Hand.L','Middle2.L',.54);
    case 'hands':return pair(b,'Middle1.R','Middle1.L');
    case 'gun':return armed?point(b,'UpperArm.R').lerp(model.getMuzzle(q),.53):pair(b,'Hand.R','Hand.L');
    case 'muzzle':return armed?focus.copy(model.getMuzzle(q)):point(b,'Hand.R');
    case 'knees':return pair(b,'Shin.L','Shin.R');
    case 'rear':return pair(b,'Mount_Back','Mount_BackBelt',.28);
    case 'boot':return pair(b,'Foot.R','Toe.R',.45).add(w.set(0,.032,0));
    case 'forefoot':return pair(b,'Toe.L','Foot.L',.16).add(w.set(0,.051,0));
    case 'forefootR':return pair(b,'Toe.R','Foot.R',.16).add(w.set(0,.051,0));
    case 'feet':return pair(b,'Foot.L','Foot.R').add(w.set(0,.12,-.035));
  }
  // Root tracking keeps gait level. Lower with the torso for prone clips.
  const head=bone(b,'Head'),h=head.y-r.y,lowPose=clamp((1.57-h)/1.1);
  const height=act.name.includes('Jump')?1.125:low||act.name.includes('Crouch')||act.name==='Climb'||act.name==='Vault'?
    Math.max(.405,Math.min(.98,(h+.255)*.5)):.94;
  focus.copy(r);focus.y+=height;
  if(low){
    const feet=.5*(bone(b,'Foot.R',w).z+bone(b,'Foot.L',w).z);
    focus.z+=.5*(head.z+feet-2*r.z)*lowPose;
    if(armed&&/Crawl|Prone|GetUp/.test(act.name))focus.z-=.09*lowPose;
  }
  if(act.name==='Climb'||act.name==='Vault')focus.z-=.16*Math.sin(Math.PI*phase);
  else if(act.name==='Grenade_Throw')focus.y+=.073;
  else if(act.melee>0){focus.y+=.095;focus.z-=.148;}
  else focus.z+=armed?-.146:-.012;
  if(act.name.includes('Lean')||/Crouch(Left|Right)/.test(act.name))focus.x+=.53*(head.x-r.x);
  return focus;
}
// Sample the drawn rig, including a moving melee tool. For the interactive
// automatic camera keep an envelope across the clip to prevent rhythmic zoom
// while the feet stride or the operator raises a weapon. This is only sampled
// once per relevant selection; scripted recording cameras bypass the envelope.
const toolBox=new Box3();
function fitPoints(model,armed,emit){
  const {bones,tool}=model.rig;
  for(const key of core){
    const foot=key.startsWith('Foot')||key.startsWith('Toe');
    const extra=key==='Mount_Helmet'?.15:key==='Head'?.275:key==='Mount_Back'?.239:foot?.146:.158;
    emit(bone(bones,key),extra,foot?.133:extra);
  }
  if(armed)emit(model.getMuzzle(q),.121,.115);
  if(tool?.visible){
    toolBox.setFromObject(tool);
    if(!toolBox.isEmpty()){
      const {min,max}=toolBox;
      for(let n=0;n<8;n++)emit(q.set(n&1?max.x:min.x,n&2?max.y:min.y,n&4?max.z:min.z),.026,.026);
    }
  }
}
export function buildEnvelope(model,act,input){
  const count=act.melee>0?20:act.stride||/Prone|Jump|Climb|Vault|Down|Slide|GetUp|Pitch/.test(act.name)?14:8;
  const points=[];
  const emit=(p,x,y)=>points.push({v:p.clone().sub(focus),x,y});
  for(let i=0;i<=count;i++){
    const phase=i/count;
    model.update(0,{...input,clip:act.name,phase,time:phase*act.duration});
    model.root.updateMatrixWorld(true);
    focusOn(model,'auto',act,phase,input.armed);
    fitPoints(model,input.armed,emit);
  }
  return points;
}
export function placeCamera(camera,model,act,phase,armed,options){
  const {track='auto',azimuth:az=.66,elevation:rawElevation=.095,fov=36,zoom=1,target,
    panX=0,panY=0,distance}=options;
  const elevation=clamp(rawElevation,-1.38,1.5),lens=lensTable[track]||lensTable.auto;
  const cos=Math.cos(az),sin=Math.sin(az),rise=Math.sin(elevation),run=Math.cos(elevation);
  front.set(sin*run,rise,-cos*run);lateral.set(-cos,0,-sin);up.crossVectors(front,lateral);
  focusOn(model,lens[0],act,phase,armed);
  if(target){
    if(lens[0]==='auto')focus.copy(model.root.position);
    focus.add(w.fromArray(target));
  }
  camera.fov=clamp(fov,10,95);
  const tan=Math.tan(MathUtils.degToRad(camera.fov*.5)),angle=tan*camera.aspect;
  let radius=distance;
  if(!radius){
    if(lens[0]!=='auto'){
      radius=lens[2]*.5/Math.min(tan,angle*.94);
    }else{
      const base=act.name.includes('Jump')?2.66:act.name==='Grenade_Throw'?2.48:
        act.name.includes('Crawl')?1.67:act.name.includes('CrouchWalk')?1.89:2.25;
      radius=base*.5/tan;
      // Bound extremities and launchers in narrow and split views.
      // Manual distances stay literal for frame-accurate QA and camera paths.
      const fit=(r,mx,my)=>{
        const x=(Math.abs(r.dot(lateral))+mx)/(angle*.929);
        const y=(Math.abs(r.dot(up))+my)/(tan*.928);
        radius=Math.max(radius,Math.max(x,y)+r.dot(front));
      };
      if(options.envelope&&!target)for(const {v,x,y} of options.envelope)fit(v,x,y);
      fitPoints(model,armed,(p,x,y)=>fit(relative.subVectors(p,focus),x,y));
    }
    radius/=clamp(zoom,.4,9);
  }
  radius=clamp(radius,.15,20);
  focus.addScaledVector(lateral,panX).addScaledVector(up,panY);
  camera.position.copy(focus).addScaledVector(front,radius);
  camera.position.y=Math.max(.064,camera.position.y);
  camera.lookAt(focus);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  return radius;
}

// Project joint links after tone mapping. Guides never enter geometry counts,
// cast shadows or modify materials on a shared GLB.
const skip=/^(Root|Carbine|Grenade|Mount_|SleeveTwist|Patella)/;
const fingers=/^(Index|Middle|Pinky|Thumb|Ring)/;
export function overlayBones(ctx,camera,model,width,height){
  ctx.save();ctx.beginPath();ctx.rect(0,0,width,height);ctx.clip();
  const unit=clamp(height/760,.74,2.5),b=model.rig.bones,points=new Map();
  for(const n of new Set(Object.values(b))){
    if(!n?.isBone||skip.test(n.name))continue;
    q.setFromMatrixPosition(n.matrixWorld).project(camera);
    if(q.z>=1||q.z<=-1)continue;
    points.set(n,[(1+q.x)*width*.5,(1-q.y)*height*.5]);
  }
  ctx.lineCap=ctx.lineJoin='round';
  for(const stroke of ['#231914bf','#ff8a48']){
    ctx.lineWidth=(stroke.length>7?3.9:1.65)*unit;
    ctx.strokeStyle=stroke;ctx.beginPath();
    for(const [n,[x,y]] of points){
      const parent=points.get(n.parent);
      if(parent){ctx.moveTo(...parent);ctx.lineTo(x,y);}
    }
    ctx.stroke();
  }
  ctx.lineWidth=1.08*unit;ctx.strokeStyle='#452415';
  for(const [n,[x,y]] of points){
    const tiny=fingers.test(n.name);
    ctx.fillStyle=tiny?'#ffe5bd':'#f7fcfb';ctx.beginPath();
    ctx.arc(x,y,(tiny?1.34:3.1)*unit,0,Math.PI*2);ctx.fill();ctx.stroke();
  }
  ctx.restore();
}
