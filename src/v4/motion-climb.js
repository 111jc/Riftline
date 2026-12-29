import {curve,obstacle,finishObstacle} from './motion-obstacle.js';
import {stepUp} from './motion-step.js';

import {Vector3,Quaternion} from 'three';
import {clamp,ease,mix,sides,RAD,ankleHeight,bootOrientation} from './motion-ik.js';
import {sampleTraversal} from './motion-traversal.js';

// Phase, pelvis altitude above take-off, local reach, spine pitch, yaw,
// torso roll, pelvis side shift. Feet use independent curves below.
const climbBody=curve([
  [0,.96,.015,-3,0,0,0],[.083,.772,-.056,24,-6,0,-.014],
  [.152,.868,-.066,31,-9,1,-.03],[.21,1.04,-.11,38,-6,2,-.022],
  [.275,1.26,-.142,47,-3,1,-.009],[.36,1.532,-.152,59,2,1,0],
  [.436,1.727,-.147,65,5,5,.026],[.529,1.876,-.146,57,9,6,.052],
  [.623,1.977,-.081,44,11,2,.046],[.745,2.137,.032,28,1,-4,-.01],
  [.844,2.293,.017,14,-5,-1,-.032],[.907,2.254,.005,18,0,0,-.017],
  [1,2.38,.015,-3,0,0,0]
]);
const vaultBody=curve([
  [0,.96,.015,-3,0,0,0],[.074,.774,-.043,24,-5,-3,0],
  [.17,.887,-.096,40,4,4,-.036],[.239,1.021,-.128,56,11,11,-.038],
  [.327,1.149,-.14,68,18,19,.012],[.418,1.405,-.195,70,28,26,.112],
  [.522,1.469,-.143,60,26,32,.154],[.598,1.492,-.026,40,17,22,.112],
  [.728,1.452,.062,21,3,8,.051],[.778,1.383,.081,13,-8,3,.026],
  [.856,1.157,.066,16,-11,0,.003],[.899,.961,.031,19,-12,-4,-.012],
  [.933,.758,-.035,31,-4,0,-.024],
  [1,.96,.015,-3,0,0,0]
]);

// Phase, sole altitude, lateral position, local reach, foot pitch and yaw,
// knee guide. The front boot clears the edge before planting on top.
const climbLeft=curve([
  [0,0,.181,-.038,0,8,.24],[.098,0,.166,-.112,0,8,.27],
  [.16,.015,.146,-.201,21,7,.28],[.237,.256,.156,-.36,44,10,.38],
  [.329,.647,.229,-.442,58,16,.53],[.405,1.172,.332,-.257,52,28,1.13],
  [.48,1.52,.324,.104,13,21,1.05],[.531,1.509,.257,.241,-4,14,.7],
  [.59,1.42,.189,.274,0,8,.3],[.707,1.42,.189,-.033,0,8,.24],
  [.809,1.42,.189,-.188,0,8,.27],[.857,1.463,.181,-.111,9,8,.25],
  [.908,1.42,.181,-.038,0,8,.24],
  [1,1.42,.181,-.038,0,8,.24]
]);
const climbRight=curve([
  [0,0,-.181,-.038,0,-8,-.24],[.091,0,-.182,-.121,0,-8,-.28],
  [.155,.009,-.186,-.202,22,-8,-.3],[.251,.268,-.185,-.331,53,-11,-.32],
  [.32,.493,-.182,-.38,66,-12,-.39],[.415,.791,-.204,-.474,72,-14,-.38],
  [.53,1.107,-.198,-.514,58,-16,-.41],[.594,1.374,-.213,-.389,39,-14,-.55],
  [.695,1.626,-.217,.123,1,-10,-.32],[.762,1.472,-.204,.185,-8,-8,-.25],
  [.802,1.42,-.178,.146,0,-9,-.21],[.908,1.42,-.178,.146,0,-9,-.21],
  [.951,1.449,-.178,.067,7,-8,-.22],[1,1.42,-.181,-.038,0,-8,-.24]
]);
const vaultLeft=curve([
  [0,0,.181,-.038,0,8,.24],[.081,0,.157,-.111,0,11,.27],
  [.151,.109,.177,-.185,18,11,.38],[.237,.535,.297,-.274,37,24,.62],
  [.334,.982,.488,-.119,32,32,1.12],[.422,1.13,.569,.208,-12,32,1.38],
  [.526,1.201,.487,.428,-25,26,1.21],[.642,1.117,.313,.486,-11,19,.64],
  [.706,.972,.224,.473,-8,8,.43],[.791,.591,.165,.304,8,5,.26],
  [.856,.267,.154,.192,14,5,.25],[.92,0,.176,.042,0,7,.22],
  [1,0,.181,-.038,0,8,.24]
]);
const vaultRight=curve([
  [0,0,-.181,-.038,0,-8,-.24],[.096,0,-.197,-.147,0,-9,-.31],
  [.18,.024,-.192,-.276,31,-9,-.4],[.257,.317,-.134,-.42,58,-11,-.41],
  [.36,.576,-.16,-.513,68,-12,-.32],[.461,.965,-.232,-.368,43,-8,-.31],
  [.562,.999,-.261,.015,23,-6,-.34],[.673,.986,-.197,.236,12,-4,-.26],
  [.738,.843,-.15,.197,14,-5,-.32],[.819,.557,-.185,-.033,21,-11,-.36],
  [.897,.113,-.189,-.142,17,-11,-.28],[.951,0,-.187,-.108,0,-10,-.25],
  [1,0,-.181,-.038,0,-8,-.24]
]);

// Drive the lead knee through an arc, then tuck the heel and transfer
// weight to the top. A free IK pole alone can flip the knee up against
// the shoulder as the ankle moves under the hip.
const drive=curve([
  [.182,24,37,12,-3,22],[.248,37,48,11,-3,35],[.325,52,60,12,-2,54],
  [.403,66,59,13,-3,53],[.457,78,53,13,-6,42],[.497,91,45,14,-7,26],
  [.532,99,37,14,-8,6],[.566,98,24,12,-7,-5],[.608,93,13,11,-6,0],
  [.65,86,6,11,-6,0]
]);
const thigh=new Vector3(),shin=new Vector3(),end=new Vector3(),guide=new Vector3();
const ankle=new Quaternion(),toeQ=new Quaternion();
const shoulder=new Vector3(),orientation=new Quaternion(),head=new Vector3(),center=new Vector3();
const pulse=(t,a,b,c,d)=>ease(a,b,t)*(1-ease(c,d,t));
export function traverseLedge(ik,tracks,p){
  if(p.base==='Climb'&&p.climbHeight>0&&p.climbHeight<1.1){
    tracks.sample('Idle',p.basePhase);const g=obstacle(p);stepUp(ik,g);finishObstacle(ik,g);return;
  }
  const t=p.basePhase,vault=p.base==='Vault',stage=sampleTraversal(p.base,t,p),wall=obstacle(p);
  const lip=Number.isFinite(p.ledgeHeight)?clamp(p.ledgeHeight,-1,3.6):stage.ledgeHeight;
  const reach=clamp(wall.edge,-3,1.9);
  const targetHeight=p.climbHeight>0?p.climbHeight:stage.height;
  const delta=targetHeight-stage.height;
  const adapt=pulse(t,.08,.26,.72,.965);
  const rise=(lip-stage.ledgeHeight)-(1-ease(.11,.356,t))*delta;
  const lift=clamp(rise,-.35,.56)*adapt;
  const [rawHeight,z,tilt,yaw,roll,x]=(vault?vaultBody:climbBody)(t);
  const elevation=vault?(stage.height-.91)*pulse(t,.103,.34,.73,.924):(stage.height-1.42)*ease(.105,.39,t);
  const h=rawHeight+elevation+(vault?wall.landing*ease(.734,.929,t):0);
  const hipY=h-stage.y+lift;
  const bodyZ=z+clamp(reach-stage.grabDistance,-.09,.11)*pulse(t,.08,.23,.47,.69);
  const live=p.physical&&Number.isFinite(p.eye);
  
  const torso=live?(vault?tilt+16*pulse(t,.533,.676,.757,.905):
    tilt*(1-.32*pulse(t,.156,.385,.674,.904))):tilt;
  tracks.sample('Idle',t);
  const mirror=vault?-1:1;
  ik.rootPose(mirror*x,hipY,bodyZ,torso,mirror*yaw,mirror*roll,mirror*yaw*(vault?1.11:-.35),torso*.44,mirror*roll*.58,
    torso*.26,mirror*yaw*.42,mirror*roll*.38,3+8*pulse(t,.098,.213,.415,.62));
  let adjustX=0,adjustZ=0,adjustY=0;
  if(live){
    // Mobility owns the collision cylinder and the eye arc. Fit the torso
    // inside that envelope before reaching for the actual world-space lip.
    // Editing only local bone targets keeps the landing and camera intact.
    ik.relative(ik.b.Head,head,orientation);
    center.set(0,.074,.018).applyQuaternion(orientation).add(head);
    const brace=pulse(t,.114,.221,.329,.43);
    adjustX=-center.x*.74;
    adjustZ=-center.z*(.81-.29*brace);
    adjustY=clamp((p.eye-center.y)*.73,-.28,.208);
    if(vault&&t>.424&&t<.79)adjustY=Math.max(lip+.227-hipY,adjustY);
    if(vault&&adjustY>0)adjustY*=1-.43*pulse(t,.84,.884,.949,.995);
    ik.b.Hips.position.x+=adjustX;
    ik.b.Hips.position.y+=adjustY;
    ik.b.Hips.position.z+=adjustZ;
  }
  for(const s of sides){
    const left=mirror*s>0;
    const step=vault?(left?vaultLeft:vaultRight):(left?climbLeft:climbRight);
    const [sole,stepX,stepZ,pitch,swivel,poleX]=step(t);
    let depth=stepZ;
    if(!vault&&left){
      depth=mix(depth,stage.grabDistance+.31,pulse(t,.535,.59,.81,.908));
    }
    const kneeUp=vault?(left?.94:.37)*pulse(t,.21,.336,.656,.79):.07;
    let floor=sole-stage.y+lift+elevation;
    if(live){
      const brace=left?ease(.412,.559,t):ease(.592,.726,t);
      depth+=adjustZ*(vault?.65:.81-.57*brace);
      floor=Math.max(floor,lip-targetHeight+.0007);
      if(!vault&&t>(left?.48:.609))floor=Math.max(floor,lip+.0007);
      if(vault){
        floor+=wall.landing*ease(.734,.929,t);
        const crossing=ease(reach-.35,reach-.18,depth)*(1-ease(reach+wall.depth+.074,reach+wall.depth+.25,depth));
        if(t>.28&&t<.764)floor=Math.max(floor,lip+.026-.6*(1-Math.max(crossing,pulse(t,.304,.471,.682,.76))));
      }
    }
    const weight=!vault&&left?pulse(t,.192,.265,.54,.633):0;
    if(weight>0){
      const [th,sh,ab,ad,pit]=drive(t),tAngle=th*RAD,sAngle=sh*RAD;
      const limb=ik.legs[1];
      const ta=ab*RAD,sa=ad*RAD;
      thigh.set(Math.sin(ta),-Math.cos(tAngle)*Math.cos(ta),Math.sin(tAngle)*Math.cos(ta)).multiplyScalar(limb.len1);
      shin.set(Math.sin(sa),-Math.cos(sAngle)*Math.cos(sa),-Math.sin(sAngle)*Math.cos(sa)).multiplyScalar(limb.len2);
      ik.relative(limb.base,end,orientation);
      end.add(thigh).add(shin);
      const angle=mix(pitch,pit,weight);
      bootOrientation(ankle,toeQ,angle,mix(swivel,11,weight),0,Math.max(0,angle)*.47);
      const support=ankleHeight(1,ankle,toeQ);
      const height=lip+support;
      // The toe clears the front of the lip before the heel settles.
      end.y=Math.max(end.y,height+.034*weight-1.6*(1-ease(.378,.527,t)));
      end.x=mix(stepX+adjustX*.55,end.x,weight);
      end.z=mix(depth,end.z,weight);
      end.y=mix(floor+support,end.y,weight);
      guide.set(poleX,kneeUp,1).normalize().lerp(thigh.normalize(),weight);
      ik.plant(s,end,guide,ankle,toeQ);
    }else ik.step(s,mirror*stepX+adjustX*.55,depth,floor,pitch,mirror*swivel,0,
      clamp(pitch,0,41)*.51,mirror*poleX,kneeUp,1);
    ik.relative(ik.arms[s>0?1:0].base,shoulder,orientation);
    if(vault&&left){
      // Swing the counterweight above and outside the tucked leading knee.
      const draw=pulse(t,0,.181,.803,1),sweep=ease(.15,.54,t),pull=ease(.58,.87,t);
      const side=.239+.188*sweep-.16*pull;
      ik.arm(s,shoulder.x+s*side,shoulder.y+.114-.118*pull,
        shoulder.z+.336-.415*sweep+.36*pull,s*.89,.25,-.65,
        .52*s,.26,1-.58*sweep,.85,.56*s,.11*s,.28,draw);
      continue;
    }
    const touch=left?.192:.178,leave=live?(left?.302:vault?.276:.327):left?.346:vault?.318:.412;
    const contact=pulse(t,0,.123,.816,1);
    const overhead=ease(.05,.36,lip-shoulder.y);
    const extend=ease(.118,touch,t)*(1-overhead);
    const push=ease(leave,leave+(left?.187:.172),t);
    let handY=lip+(s>0?.0393:.0386)+.143*(1-extend)+(!left&&!vault?.0071*pulse(t,.39,.414,.43,.447):0);
    handY=Math.min(handY,shoulder.y+.375);
    const back=ease(.554,.833,t);
    const guideY=-.48+.31*ease(.17,.37,t)+push*(left?-.53:-.24)+
      (vault?.48*pulse(t,.33,.416,.54,.697):0);
    const freeX=shoulder.x+s*((left?.235:.338)-(left?.105:.193)*back);
    const swing=vault?pulse(t,.328,.421,.538,.715):0;
    const freeY=shoulder.y+(left?-.217:-.184)-.177*back+.103*swing;
    const freeZ=shoulder.z+(left?.348-.155*back:-.037+.224*back)+.21*swing;
    ik.arm(s,mix(s*((vault?.214:.235)+.192*overhead+.042*(1-extend)),freeX,push),mix(handY,freeY,push),
      mix(reach-.041-.272*(1-extend),freeZ,push),s*.88,guideY,-.65,
      s*(-.126+.486*push),-.094-.29*push+.55*overhead,1,push*.96,s*(1-.77*push),0,
      .027+.18*push,contact,4.3);
  }
  // Open the elbow as the glove passes the holster on recovery.
  const clearance=.136*pulse(t,.805,.93,.969,1);
  ik.b.UpperArmR.rotateZ(-clearance);ik.b.UpperArmL.rotateZ(clearance);
  finishObstacle(ik,wall);
}
