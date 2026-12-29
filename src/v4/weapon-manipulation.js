// Full-body handling. The camera rig can move beyond the viewport. In
// world space the same feed paths need room between the muzzle and torso,
// particularly with a long cartridge entering the back of a launcher.
import {Euler,Quaternion,Vector3} from 'three';
import {ease} from './motion-ik.js';

const rotation=new Euler(),q=new Quaternion(),off=new Vector3();
const up=new Vector3(0,1,0),reverse=new Quaternion(0,1,0,0);
const windowed=(t,a,b,c,d)=>ease(a,b,t)*(1-ease(c,d,t));

export function manipulate(m,fit,pose,center,low){
  const {root,frame,spec:s,seat,seatQ,gun}=m;
  if(pose.name==='Inspect'){
    const w=windowed(pose.phase,0,.22,.81,1);
    q.setFromAxisAngle(up,-w*(s.proto===5||s.id===110?.58:.29));
    root.quaternion.premultiply(q);
    off.copy(root.position).sub(center).applyQuaternion(q).add(center);
    root.position.lerp(off,.5);
    root.position.z+=.058*w;root.position.x-=.029*w;root.position.y+=.015*w;
  }
  if(pose.switchProgress>0){
    const w=windowed(pose.switchProgress,.13,.37,.56,.82);
    root.position.z+=.089*w;root.position.x-=.034*w;
  }
  if(pose.name==='Rifle_Pitch'&&!fit.tube){
    const dip=ease(.52,.707,pose.phase)*(1-ease(.779,1,pose.phase));
    root.position.z+=.032*dip;
  }
  if(!m.reload)return;
  const t=m.reload;
  if(fit.tube){
    const w=windowed(t,.03,.177,.63,.874);
    const rear=frame.backTube||s.id===115;
    const yaw=rear?-(s.id===115?.92:1.21):1.05;
    const pitch=rear?.056:-.079,roll=rear?-.11:.12;
    q.setFromEuler(rotation.set(pitch,yaw,roll,'YXZ')).multiply(reverse);
    root.quaternion.slerp(q,w);
    off.set(rear?-.240:-.327,rear?.143:.146,rear?.554:.319).add(center);
    off.y=Math.max(.335,off.y);
    root.position.lerp(off,w);
    if(rear){
      const arc=Math.sin(w*Math.PI);
      root.position.x-=.205*arc;root.position.y-=.094*arc;root.position.z+=.115*arc;
    }
    if(frame.backTube){
      // Grip the exposed wall, not the inaccessible far cap.
      seat.z=Math.max(frame.breech+.038,seat.z-.216);
      seat.y-=.024;
      seatQ.setFromEuler(rotation.set(-.042,2.36,.07,'YXZ'));
    }
  }
  if(s.topBox||s.action==='top'||s.id===14){
    if(s.id===151){
      // The disc is carried by its outer lip, clear of the central post.
      seat.add(off.set(-.102,-.022,-.007).applyQuaternion(gun.mag.quaternion));
      seatQ.copy(gun.mag.quaternion);
    }else{
      seat.add(off.set(-.013,.014,0).applyQuaternion(gun.mag.quaternion));
      seatQ.setFromEuler(rotation.set(-.2,-.28,-.32,'YXZ')).premultiply(gun.mag.quaternion);
    }
    root.position.y-=.094*windowed(t,.03,.163,.657,.832)*(1-low);
  }else if(s.action==='breach'){
    seatQ.setFromEuler(rotation.set(.067,-.36,-.196,'YXZ'));
    root.position.y-=.096*windowed(t,.04,.15,.714,.904)*(1-low);
  }
  if(s.id===110&&m.work>0){
    root.position.x+=.109*m.work;root.position.y-=.053*m.work;
  }
  if(m.charge>0||m.latch>0){
    const w=Math.max(m.charge,m.latch);
    root.position.z+=.066*w;
    root.position.x+=.038*w;
  }
}
