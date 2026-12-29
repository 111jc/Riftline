import {Vector3,Quaternion,Euler} from 'three';
import {refineGrip} from './weapon-fingers.js';
import {stockBracing} from './weapon-brace-variants.js';
import {bracing} from './weapon-brace.js';
import {seats} from './weapon-seat.js';
import {gripTable} from './weapon-profile.js';
import {levers} from './weapon-trigger.js';
import {handShape,triggerFit} from './weapon-hands.js';
import {ramp} from '../op-geometry.js';

const xAxis=new Vector3(1,0,0),yAxis=new Vector3(0,1,0),turn=new Euler(),rotation=new Quaternion(),point=new Vector3();
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const PI=Math.PI;
const triggerPoses=new Map();
export function fitWeapon(m,calibrated=true,fingers=true){
  const {frame:f,gun:g,spec:s}=m,id=s.id,grip=s.attachments?.[1]||0;
  const [y,z,angle,xL,yL,zL,width]=gripTable[id]||[-84,28,0,s.handX||0,s.handY??-32,s.hand,23];
  const rear=f.rear.clone(),rearQ=f.rearQ.clone(),hold=f.hold.clone(),holdQ=f.holdQ.clone();
  let strong='trigger',support='cradle',size=width;
  if(f.strong==='trigger'){
    rear.set(0,y*.001,z*.001);
    if(angle)rearQ.setFromAxisAngle(xAxis,-angle*PI/550);
  }else if(f.strong==='handle'){
    // A horizontal stock has no separate pistol grip. Seat the heel of the
    // palm across the wrist of the stock, with the index towards the muzzle.
    strong='stock';rearQ.setFromAxisAngle(xAxis,-Math.min(.37,Math.abs(new Euler().setFromQuaternion(rearQ).x)*.29));
  }else strong='verticalR';
  if(s.proto===5){
    support='pistol';hold.copy(rear);holdQ.identity();
  }else if(id===110||s.rotary){
    support='verticalL';
  }else if(grip===1){
    support='verticalL';hold.y-=.006;hold.z=s.hand*.001;
  }else if(grip===2||grip===3){
    hold.y-=(grip===2?.032:.025);size=grip===2?20:30;
    hold.y=Math.min(hold.y,yL*.001);
  }else{
    hold.set(xL*.001,yL*.001,zL*.001);
    if(width<0)support='verticalL';
    else holdQ.identity();
  }
  const drum=s.action==='drum'||s.action==='belt'||id===4;
  if(drum&&support==='verticalL'&&id!==110){
    holdQ.premultiply(rotation.setFromAxisAngle(yAxis,-.59));
  }
  const stock=Math.max(g.body.geometry.boundingBox.max.z,g.frameFittings?.geometry.boundingBox.max.z||0);
  const offset=new Vector3(0,clamp(.101-s.sight*.001,-.024,.03),clamp(stock+.008,.245,.362));
  if(s.proto===5)offset.set(.077,.036,.459);
  if(id===125)offset.set(.041,.026,.367);
  if(id===110)offset.set(.083,-.181,.307);
  if(s.rotary)offset.set(-.019,-.209,.215);
  if([112,114,115,118,119].includes(id))
    offset.set(id===115?-.177:-.138,.080,id===114?.243:id===119?.306:.262);
  const seat=new Vector3();
  if(calibrated&&seats[id]){
    const [ox,oy,oz,dz,dx,yaw]=seats[id];
    seat.set(ox*.001,oy*.001,oz*.001);
    if(!grip){
      hold.z+=dz*.001;hold.x+=dx*.001;
      if(yaw)holdQ.premultiply(rotation.setFromAxisAngle(yAxis,yaw*PI/180));
    }
  }
  const shapeL=support==='cradle'?handShape(drum?'wideGuard':'support',size):handShape(support);
  if(levers[id]&&!triggerPoses.has(id))triggerPoses.set(id,triggerFit(rear,rearQ,levers[id]));
  const trigger=triggerPoses.get(id);
  const shapeR=trigger?.aim||(strong==='stock'?handShape('verticalR'):handShape(strong));
  const grabShape=handShape(f.pose==='pinch'?'pinchL':f.pose)||handShape('mag');
  const calibratedHands=fingers?refineGrip(id,grip,shapeR,shapeL,trigger,hold,holdQ):{shapeR,shapeL,trigger};
  return {...calibratedHands,rear,rearQ,hold,holdQ,support,strong,stock,offset,grabShape,
    drum,seat,brace:calibrated?(stockBracing[id*16+grip*4+(s.attachments?.[2]||0)]??bracing[id*4+grip]):null,slide:hold.z-f.hold.z,tube:[112,114,115,118,119].includes(id)};
}

const pinchL=handShape('pinchL'),pinchR=handShape('pinchR');
export function gripHands(m,fit,r,l,pose,state){
  const {spec:s,frame:f,gun:g}=m;
  const {shapeR,shapeL,strong,support,hold,holdQ}=fit;
  const useTrigger=pose.name==='Rifle_Aim'||pose.name==='Rifle_Fire'||state.aiming||state.shoot>0;
  r.set(!useTrigger&&fit.trigger?fit.trigger.safe:shapeR,fit.rear,fit.rearQ);
  r.contact=strong;
  if(fit.trigger&&useTrigger&&m.age<.16){
    // Keep the other four fingers planted on the front strap.
    const curl=ramp(0,.017,m.age)*(1-ramp(.055,.16,m.age));
    for(let i=0;i<3;i++)r.fingers[i].quaternion.slerp(fit.trigger.pull.finger[i],curl);
  }
  if(m.work>0){
    const arc=Math.sin(m.work*PI);
    rotation.setFromEuler(turn.set(-.064,.146,.046+.44*m.lift,'YXZ'));
    r.mix(pinchR,m.knob,rotation,m.work);
    r.move(.052*arc,0,.024*arc);r.relax(.32*arc);
    r.contact=m.work>.985?'bolt':'reach';
  }
  point.copy(hold);point.z+=m.slide;
  rotation.copy(holdQ);
  if(s.action==='breach'&&g.pump){
    point.applyQuaternion(g.pump.quaternion).add(g.pump.position);
    rotation.premultiply(g.pump.quaternion);
  }
  l.set(shapeL,point,rotation);l.contact=support;
  const grab=m.grab;
  if(grab>0){
    const arc=Math.sin(PI*grab);
    l.mix(fit.grabShape,m.seat,m.seatQ,grab);
    l.move(-arc*(s.mag>100?.145:s.action==='top'?.113:s.proto===5?.099:.073),
      arc*(s.action==='top'?.051:-.066),arc*(s.mag>100?-.046:.023));
    l.contact=grab>.985?(g.loader?.visible?'loader':g.mag.visible?'mag':'fetch'):'reach';
    l.relax(Math.max(m.open,.42*arc));
  }
  const pinch=Math.max(m.latch,m.charge);
  if(pinch>0){
    rotation.setFromEuler(turn.set(.036-.20*(g.pump?.rotation.x||0),m.latch?-.51:-1.06,-.14,'YXZ'));
    l.mix(pinchL,m.knob,rotation,pinch);
    const arc=Math.sin(pinch*PI);
    l.move(-.072*arc,-.013*arc,0);l.relax(.26*arc);
    l.contact=pinch>.985?(m.latch?'latch':'bolt'):'reach';
  }
}
