// Anatomical V4 hand poses. Authoring is in millimetres in weapon space,
// +X to the shooter's right, +Y up, -Z along the barrel. Each preset solves
// all 15 phalanges once, then blends their local rotations on the live rig.
import {Vector3,Quaternion,Matrix4} from 'three';

const names=['Index','Middle','Ring','Pinky','Thumb'];
const lengths=[[39,25,20],[43,27,21],[40,25,20],[33,21,17],[36,28,23]];
const D=Math.PI/180;
const zAxis=new Vector3(0,0,1);
const vector=(...a)=>new Vector3(...a);
const x=vector(),y=vector(),z=vector(),matrix=new Matrix4();
function align(q,forward,indexSide){
  y.copy(forward).normalize().negate();
  x.crossVectors(y,indexSide).normalize();
  z.crossVectors(x,y);
  return q.setFromRotationMatrix(matrix.makeBasis(x,y,z));
}
function makeHand(s,wrist,forward,indexSide,paths){
  // The V4 bind pose fans the arms out by 38 degrees. Undo it once per
  // joint; rotations below never scale the bones or alter skin weights.
  const bind=new Quaternion().setFromAxisAngle(zAxis,s*38*D);
  const undo=bind.clone().invert();
  const q=align(new Quaternion(),vector(...forward),vector(...indexSide));
  const finger=[],origin=vector(...wrist),rot=q.clone().multiply(undo);
  const point=vector(),guide=vector(),up=vector(),turn=new Quaternion(),last=new Quaternion();
  for(let i=0;i<5;i++){
    if(i===4)point.set(-s*18,-29,29);
    else point.set(s*[0,2,1,-4][i],-89+[1,-1,2,9][i],34-22.5*i);
    point.applyQuaternion(q).add(origin);last.copy(rot);
    if(i===4)up.set(-.42*s,-.25,-1);
    else up.fromArray(indexSide);
    for(let k=0;k<3;k++){
      guide.fromArray(paths[i][k]).sub(point).normalize();
      align(turn,guide,up).multiply(undo);
      up.copy(z);
      finger.push(last.clone().invert().multiply(turn));
      last.copy(turn);
      point.addScaledVector(guide,lengths[i][k]);
    }
  }
  return {offset:origin.multiplyScalar(.001),rot,finger};
}

// Derived from V4's authored fist, preserving the thumb wrap and the
// separate safe/trigger finger arcs while varying the grip cross section.
function trigger(press){
  return makeHand(-1,[57,-43,66],[-.223,.588,-.778],[.162,.809,.565],[
    press===null?[[35,38,-19],[33,39,-46],[28,38,-63]]:
      [[32,26,-15],[20,22,-39],[1.4,22,-51.5+press*1.35]],
    [[29,-4,-32],[3,-5,-35],[-17,-4,-25]],
    [[24,-23,-31],[-1,-25,-29],[-18,-24,-18]],
    [[16,-43,-26],[-4,-43,-23],[-18,-42,-11]],
    [[14,3,52],[-10,14,42],[-28,17,23]]
  ]);
}
// Lay each straight bone along a padded cross-section, then curl around
// the outside edge. Construct target points one bone length apart so a
// short pinky cannot double back through a preceding knuckle.
function curlPlane(a,b,z,edge,floor,i,lateral,vertical=false,s=1){
  const [u,v,w]=lengths[i];
  const delta=Math.min(.75*u,Math.max(-.6*u,floor-b));
  const spread=Math.max(-u*.45,Math.min(.45*u,lateral-z));
  const dx=Math.sqrt(Math.max(1,u*u-delta*delta-spread*spread));
  const path=[];
  const store=()=>path.push(vertical?[s*a,z,b]:[a,b,z]);
  const da=Math.min(dx,Math.max(dx*.75,edge-a));
  a+=da;b+=delta+(dx-da)*.22;z+=spread;store();
  const angle1=Math.atan2(delta,da);
  const angle2=Math.max(angle1+.035,Math.acos(Math.max(.10,Math.min(1,(edge-a)/v))));
  a+=v*Math.cos(angle2);b+=v*Math.sin(angle2);store();
  const angle3=Math.max(angle2+.24,Math.acos(Math.max(-.35,Math.min(.96,(edge-a)/w))));
  a+=w*Math.cos(angle3);b+=w*Math.sin(angle3);store();
  return path;
}
function roots(wrist,forward,indexSide){
  const q=align(new Quaternion(),vector(...forward),vector(...indexSide));
  return [0,1,2,3].map(i=>vector([0,2,1,-4][i],-89+[1,-1,2,9][i],34-22.5*i)
    .applyQuaternion(q).add(vector(...wrist)));
}
// Three-link fingertip IK in the receiver frame. The guard and trigger
// occupy different depths on individual weapons. The proximal and middle
// links reach towards the curved lever, the distal pad closes across it.
function fingertip(root,target){
  const outward=new Vector3(1,.065,.03),along=new Vector3(),normal=new Vector3();
  const p=root.clone(),path=[];
  for(const [length,next] of [[39,0],[25,20]]){
    along.subVectors(target,p);
    const d=Math.max(.001,along.length());
    along.multiplyScalar(1/d);
    const remain=next||Math.min(44.96,Math.max(34,d-38.2,44-(84-d)*.21));
    const u=Math.max(-length,Math.min(length,(d*d+length*length-remain*remain)/(2*d)));
    normal.copy(outward).addScaledVector(along,-outward.dot(along)).normalize();
    p.addScaledVector(along,u).addScaledVector(normal,Math.sqrt(Math.max(0,length*length-u*u)));
    path.push(p.toArray());
  }
  path.push(target.toArray());return path;
}

export function triggerFit(rear,angle,lever){
  const wrist=[57,-43,66],forward=[-.223,.588,-.778],side=[.162,.809,.565];
  const orientation=align(new Quaternion(),vector(...forward),vector(...side));
  const start=vector(0,-88,34).applyQuaternion(orientation).add(vector(...wrist));
  const target=vector(5,lever[0],lever[1]-7).addScaledVector(rear,-1000).applyQuaternion(angle.clone().invert());
  const delta=target.clone().sub(start),distance=delta.length();
  if(distance>80){
    const shift=Math.min(32,distance-80);
    delta.multiplyScalar(shift/distance);
    for(let i=0;i<3;i++)wrist[i]+=delta.getComponent(i);
    start.add(delta);
  }
  const paths=[fingertip(start,target)];
  for(let i=1;i<=3;i++){
    const p=vector([0,-2,-1,4][i],-89+[1,-1,2,9][i],34-22.5*i)
      .applyQuaternion(orientation).add(vector(...wrist));
    paths.push(curlPlane(-p.x,p.z,p.y,28,-36+4*(i-1),i,-4-20*(i-1),true,-1));
  }
  paths.push([[14,3,52],[-10,14,42],[-28,17,23]]);
  const aim=makeHand(-1,wrist,forward,side,paths);
  target.z+=1.35;
  paths[0]=fingertip(start,target);
  const pull=makeHand(-1,wrist,forward,side,paths);
  // The safe index rests along the receiver. Reusing a fixed terminal
  // target on a long stock can fold the distal link back through 180°.
  const runway=start.clone();
  const reachX=Math.min(0,Math.max(-.28,(33-start.x)/53));
  paths[0]=[39,25,20].map((len,i)=>{
    runway.addScaledVector(vector(reachX*(1-i*.24),.065-i*.042,-1).normalize(),len);
    return runway.toArray();
  });
  const safe=makeHand(-1,wrist,forward,side,paths);
  return {aim,pull,safe};
}
function vertical(s,width=17,depth=18){
  const wrist=[-(width+45),-29,depth+47],forward=[.338,.344,-.876],side=[-.15,.937,.326];
  const paths=roots(wrist,forward,side).map(({x,y,z},i)=>
    curlPlane(x,z,y,width+11,-depth-11,i,32-i*21,true,s));
  paths.push([[-s*24,20,depth+13],[s*2,30,depth+9],[s*(width+9),26,depth-7]]);
  wrist[0]*=s;forward[0]*=s;side[0]*=s;
  return makeHand(s,wrist,forward,side,paths);
}
function cradle(width=23,wide=false){
  const wrist=wide?[-width-76,-35,35]:[-width-54,-35,60];
  const forward=wide?[.878,.115,-.464]:[.664,.11,-.739];
  const side=wide?[-.459,.074,-.883]:[-.74,.074,-.669];
  const paths=roots(wrist,forward,side).map(({x,y,z},i)=>
    curlPlane(x,y,z,width+10,-12,i,-37+i*22));
  paths.push([[-width-25,-10,28],[-width-10,10,12],[-width-9,15,-10]]);
  return makeHand(1,wrist,forward,side,paths);
}
function pistol(){
  const wrist=[-85,-45,38],forward=[.517,.21,-.83],side=[-.129,.978,.155];
  const paths=roots(wrist,forward,side).map(({x,y,z},i)=>
    curlPlane(x,z,y,28,-54,i,-4-i*20,true));
  paths.push([[-44,10,12],[-40,21,-14],[-34,22,-37]]);
  return makeHand(1,wrist,forward,side,paths);
}
function pinch(s){
  const wrist=[-57,-32,62],forward=[.358,.29,-.881],side=[-.13,.953,.27];
  const paths=roots(wrist,forward,side).map(({x,y,z},i)=>
    curlPlane(x,z,y,19,-23,i,19-i*19,true,s));
  paths.push([[-s*20,12,26],[-s*5,20,9],[s*9,6,-5]]);
  wrist[0]*=s;forward[0]*=s;side[0]*=s;
  return makeHand(s,wrist,forward,side,paths);
}
const poses={
  trigger:trigger(0),safe:trigger(null),fire:trigger(1),
  verticalL:vertical(1),verticalR:vertical(-1),
  fistL:vertical(1,9,9),fistR:vertical(-1,9,9),
  mag:vertical(1,20,32),wide:vertical(1,25,39),narrow:vertical(1,16,21),
  top:vertical(1,19,15),broad:cradle(31),support:cradle(23),pistol:pistol(),
  pinchL:pinch(1),pinchR:pinch(-1)
};
const cradles=new Map();
export function handShape(name,width){
  if(width===undefined)return poses[name];
  const w=Math.min(42,Math.max(10,Math.round(width)));
  const key=name==='wideGuard'?w+50:w;
  if(!cradles.has(key))cradles.set(key,cradle(w,key>50));
  return cradles.get(key);
}

const neutral=new Quaternion(),qTemp=new Quaternion(),posTemp=new Vector3();
export function handControl(bones,side){
  const fingers=[];
  for(const name of names)for(let j=1;j<=3;j++)fingers.push(bones[name+j+side]);
  const p=vector(),anchor=vector(),q=new Quaternion();
  const result={p,q,anchor,fingers,set,mix,move,relax,poseFingers};
  function move(x,y,z){
    p.x+=x;p.y+=y;p.z+=z;anchor.x+=x;anchor.y+=y;anchor.z+=z;
  }
  function poseFingers(shape,weight=1){
    for(let i=0;i<15;i++){
      const target=fingers[i].quaternion;
      if(weight===1)target.copy(shape.finger[i]);else target.slerp(shape.finger[i],weight);
    }
  }
  function set(shape,point,orientation=neutral){
    anchor.copy(point);
    p.copy(shape.offset).applyQuaternion(orientation).add(point);
    q.multiplyQuaternions(orientation,shape.rot);
    poseFingers(shape);
    return result;
  }
  function mix(shape,point,orientation,weight){
    if(weight<=0)return result;
    anchor.lerp(point,weight);
    p.lerp(posTemp.copy(shape.offset).applyQuaternion(orientation).add(point),weight);
    q.slerp(qTemp.multiplyQuaternions(orientation,shape.rot),weight);
    poseFingers(shape,weight);
    return result;
  }
  function relax(weight){
    if(weight>0)for(const n of fingers)n.quaternion.slerp(neutral,weight);
  }
  return result;
}
