import {Vector3,Quaternion,Euler} from 'three';
import {meleeSpec} from '../melee-data.js';
import {handShape} from './weapon-hands.js';
import {clamp,ease,mix,relative,RAD,sides,TAU} from './motion-ik.js';

const {sin,cos}=Math;
const center=new Vector3(),point=new Vector3(),offset=new Vector3(),scratch=new Quaternion(),rotation=new Euler();
const pulse=(u,a,b,c,d)=>ease(a,b,u)*(1-ease(c,d,u));
function shoulders(b){
  relative(b.UpperArmR,center,scratch);relative(b.UpperArmL,point,scratch);
  return center.add(point).multiplyScalar(.5);
}
export function aimGun(ik,pitch,lean=0,recoil=0,prone=0,fold=0){
  // Reorient the mount in actor coordinates, before the gun's individual
  // stock, trigger and support contacts are solved. Keep the live bore on
  // the aim line, irrespective of the gait, hip yaw or chest roll.
  const {b}=ik;
  const pitchRad=clamp(pitch,-1.535,1.46);
  const shoulder=shoulders(b);
  const clear=pulse(fold,.05,.26,.61,.77);
  offset.set(-.111-.036*prone-.039*clear,.074+.012*prone-.074*clear,.137-.033*prone+.023*clear-.018*recoil)
    .applyEuler(rotation.set(-pitchRad*.79,0,lean*.292,'YXZ'));
  const height=Math.max(.339,shoulder.y+offset.y);
  ik.carbine(shoulder.x+offset.x,height,shoulder.z+offset.z,-pitchRad/RAD,0,16.5*lean);
}
function react(b,t){
  const hit=pulse(t,0,.23,.24,.8),settle=pulse(t,.32,.6,.65,1);
  b.Spine.rotateX(.102*hit-.034*settle);
  b.Chest.rotateY(-.132*hit+.045*settle);
  b.Chest.rotateZ(.078*hit-.024*settle);
  b.Head.rotateZ(-.156*hit);
  b.Neck.rotateX(.075*hit);
}
function manipulator(ik,p){
  const {b}=ik,u=p.phase;
  const reload=p.name==='Reload',switching=p.name==='Switch';
  const w=reload?pulse(u,.01,.175,.776,1):
    switching?pulse(u,0,.43,.49,1):pulse(u,0,.22,.81,1);
  if(!w)return;
  const low=ease(.57,.30,b.Hips.position.y);
  const check=!reload&&!switching;
  const glance=check?sin(TAU*(u-.13)):0;
  const sling=switching?pulse(u,.145,.43,.49,.81):0;
  const pull=reload?pulse(u,.63,.771,.794,.91):0;
  b.Head.rotateX((.242+.051*glance)*w);
  b.Neck.rotateY((.094+.07*glance)*w);
  b.Chest.rotateY((switching?-.14:.079)*w);
  b.Spine.rotateY(-.071*sling);b.Chest.rotateX(.087*sling);
  b.Head.rotateY(-.208*sling);
  const shoulder=shoulders(b);
  const x=shoulder.x+(reload?-.14:switching?-.145+.019*sling:-.171);
  const y=Math.max(.361,shoulder.y+(switching?-.195-.051*sling:reload?-.006:.024)+.018*glance-.028*pull);
  const z=shoulder.z+(switching?.218+.092*(1-w)+.018*sling:.186)+.068*low+.018*pull;
  const pitch=switching?44+13*sling-51*low:reload?-16+13*pull:-4+12*glance;
  const yaw=switching?19+17*sling:reload?24:31+11*glance;
  const roll=switching?9+6*sling:reload?24-17*pull:12+28*glance;
  ik.carbine(x,y,z,pitch,yaw,roll,w);
}

function strike(ik,p){
  const {b}=ik,u=p.meleeProgress,id=p.melee,model=meleeSpec(id);
  const heavy=p.meleeHeavy,contact=heavy?model.heavyImpact:model.impact;
  const fist=id===0||id===7,dual=id===5||id===9;
  const hand=fist&&p.meleeSide===-1?1:-1;
  const chop=heavy&&(id===2||id===4||id===8||id===9);
  const jab=fist||heavy&&(id===1||id===3)||!heavy&&(id===2||id===9);
  const sweep=!jab&&!chop;
  const peak=contact*(heavy?.63:.51),after=contact+(1-contact)*.28;
  const restore=ease(after,1,u),h=1-restore;
  const wind=ease(0,peak,u)*h,cut=ease(peak,contact,u)*h,follow=ease(contact,after,u)*h;
  const twist=hand*(.25*wind-(heavy?.61:.49)*cut-.094*follow);
  b.Spine.rotateY(twist*.46);b.Chest.rotateY(twist*.54);
  b.Head.rotateY(-twist*.77);b.Chest.rotateX((heavy?.116:.063)*cut-.058*wind);
  const c=shoulders(b);
  for(const s of sides){
    const attack=s===hand;
    const low=clamp((.77-c.y)*2.2);
    let x=s*.211,y=-.116,z=.345;
    if(attack){
      x+=s*((sweep?.20:.067)*wind-(sweep?.36:.224)*cut-(sweep?.173:.035)*follow);
      y+=(chop?.329:.045)*wind+(chop?-.226:.04)*cut-(chop?.221:.039)*follow;
      z-=(chop?.166:.105)*wind;
      z+=(jab?.339:.271)*cut-(sweep?.033:.037)*follow;
    }else{
      x+=s*(.139*cut-.033*wind);
      y+=.033*wind-.08*follow;
      z+=.053*wind-.164*cut;
      if(dual){x-=.109*wind;y+=.068*wind;z+=.086*cut}
    }
    ik.arm(s,c.x+x,Math.max(.133,c.y+y+.096*low),c.z+z,s*.96,-.67,-.14,
      -s*.22,.57-.55*cut,1,1,.45*s,.14*s,fist?.94:.41);
    if(attack&&!fist){
      const pitch=.36+(chop?-.66:-.21)*wind+(chop?1.93:jab?1.32:.92)*cut+.29*follow;
      const yaw=(sweep?-.92:.13)*wind+(sweep?1.18:.064)*cut+(sweep?.96:.19)*follow;
      scratch.setFromEuler(rotation.set(pitch,yaw,.12,'YXZ'));
      scratch.multiply(reverse).multiply(handShape('verticalR').rot);
      ik.worldRotation(b.HandR,scratch);ik.limitWrist(ik.arms[0],58);
    }
  }
  ik.refreshArms();
}
const reverse=new Quaternion(0,1,0,0);

function heal(ik,p){
  const {b}=ik,u=p.phase;
  const bind=pulse(u,.14,.33,.747,.933),turn=TAU*(2.4*u-.78);
  const lift=pulse(u,.012,.198,.83,1);
  b.Head.rotateX(.493*lift);
  b.Neck.rotateY(.149*lift);
  b.Chest.rotateY(.12*lift);
  b.ClavicleR.rotateY(.146*lift);b.ClavicleL.rotateY(-.163*lift);
  const c=shoulders(b);
  const low=ease(.66,.34,c.y);
  const hand=Math.max(.139,c.y-.224+.012*sin(2*turn)*bind);
  // Extend the left forearm and compress the dressing with the right palm.
  // The elbow paces in front of the carrier instead of crossing the chest.
  ik.arm(1,c.x+.095,hand,c.z+.399,.88,-.54,-.26,
    -.88,.06,.25,.13,-1,0,.214,lift);
  ik.arm(-1,c.x+mix(-.373,.009+.018*cos(turn),bind),
    Math.max(.143,hand+mix(-.185+.187*low,.168+.009*sin(turn),pulse(u,.105,.24,.811,.96))),
    c.z+mix(.336,.358-.017*cos(turn),bind),-1.4,-.62,.82,
    .91,-.151,-.04,0,-1,0,.148,lift);
  ik.refreshArms();
}
export function upperAction(ik,p,s){
  switch(p.name){
    case 'Hit':react(ik.b,p.phase);break;
    case 'Reload':case 'Switch':case 'Inspect':manipulator(ik,p);break;
    case 'Melee':case 'MeleeHeavy':case 'Punch':strike(ik,p);break;
    case 'Heal':heal(ik,p);break;
  }
  if(!p.explicit&&s.hit>0&&p.name!=='Down')react(ik.b,.23+.605*(1-clamp(s.hit)));
}
