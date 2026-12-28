import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createOperator,createLegs} from '../src/operators.js';
import {setOperatorQuality} from '../src/op-quality.js';
import {Melee,meleeWeapons,createMeleeModel} from '../src/melee.js';
import {Mobility} from '../src/mobility.js';
import {buildPhysics} from '../src/field-physics.js';

const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.03;
const env=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.02).texture;
function stage(hand=false){
  const s=new T.Scene();
  s.background=hand?null:new T.Color(0x94a7ad);
  s.environment=env;s.environmentIntensity=.77;
  s.add(new T.HemisphereLight(0xe1eeff,0xab8f78,1.3));
  for(const [x,y,z,p,c] of [[3.6,5,3.1,2.77,0xffebca],[-4,3,-3,2.77,0xb1dbff],[-1,2,3,.76,0xe4efff]]){
    const d=new T.DirectionalLight(c,p);d.position.set(x,y,z);s.add(d);
  }
  return s;
}
const floor=new T.Mesh(new T.PlaneGeometry(80,80),new T.MeshStandardMaterial({color:0x6a6762,roughness:.86}));
floor.rotation.x=-Math.PI/2;
const crate=new T.Mesh(new T.BoxGeometry(4,1.32,.42),new T.MeshStandardMaterial({color:0x71523d}));
crate.position.set(0,.66,-.83);
const grid=new T.GridHelper(80,80,0x9a8e73,0x998f7f);grid.position.y=.004;
const gear={suit:0,actor:0,vest:2,head:2};
const hands=stage(true),m=new Melee(hands,gear);
const level=stage(),body=createOperator(level,gear),legs=createLegs(level,gear);
level.add(floor,grid);
const idle=stage();
const input={tap:k=>k==='Space',axis:()=>0,key:()=>false};
const g={field:buildPhysics(20,()=> 'sand'),pos:new T.Vector3(),velocity:new T.Vector3(),grounded:true,
  eye:1.62,eyePos:new T.Vector3(0,1.62,0),yaw:0,pitch:-.32,time:0,state:{}};
g.field.bound=20;g.field.add(0,.66,-.83,4,1.32,.42);
const mob=new Mobility(g);
function sample(mode,id,w,h){
  const camera=new T.PerspectiveCamera(60,w/h,.012,60),cam=camera;
  if(mode==='catalog'){
    const model=createMeleeModel(id);
    idle.add(model);
    const box=new T.Box3().setFromObject(model,true);
    const centre=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());
    const span=Math.max(size.x/(w/h),size.y,size.z);
    cam.fov=25;cam.updateProjectionMatrix();
    cam.position.set(-.42,.19,1).normalize().multiplyScalar(span*2.72).add(centre);
    cam.lookAt(centre);r.render(idle,cam);model.userData.dispose();return;
  }
  const phase=id/9;
  if(mode==='carry'||mode==='prone'||mode==='third'){
    legs.root.visible=false;body.root.visible=true;
    body.setMelee(mode==='prone'?-1:id);
    const stance=mode==='prone'?phase:0;
    body.root.rotation.y=mode==='prone'?1.26:-.39;body.root.position.set(0,0,0);
    const spec=meleeWeapons[id];
    body.update(0,{time:1.54,display:true,prone:stance,crawlCycle:phase*6.28,speed:stance*.3,
      meleeProgress:mode==='third'?spec.heavyImpact:0,meleeHeavy:true});
    cam.fov=38;cam.updateProjectionMatrix();
    cam.position.set(0,1.19,-3.18);cam.lookAt(0,.889,0);
    if(mode==='prone'){cam.position.set(0,1.03,-3);cam.lookAt(.31,.84,0);}
    r.render(level,cam);return;
  }
  const state={time:162,yaw:.26,inspect:mode==='inspect'?.35:0};
  const world=mode==='climb'||mode==='feet';
  if(world){
    legs.root.visible=true;body.root.visible=false;
    const worldCam=new T.PerspectiveCamera(72,w/h,.038,80);
    if(mode==='climb'){
      level.add(crate);
      mob.reset();g.pos.set(0,0,0);g.velocity.set(0,0,0);g.grounded=true;g.eye=1.62;
      mob.step(input,.001);
      const dur=mob.plan?.duration||.62;
      for(let j=0;j<90*phase;j++)mob.step(input,dur/90);
      Object.assign(state,g.state,{pitch:g.pitch});
      worldCam.position.copy(g.eyePos);worldCam.rotation.x=g.pitch;
    }else{
      level.remove(crate);
      Object.assign(state,{pos:new T.Vector3(),yaw:0,pitch:-1.44,prone:phase,crawlCycle:phase*6.28,crouch:phase,speed:.26});
      worldCam.position.set(0,1.62-1.204*phase,0);worldCam.rotation.x=-1.44;
    }
    legs.update(.016,state);r.render(level,worldCam);
    r.autoClear=false;r.clearDepth();
  }else{
    const bg=new T.Color(0x809098);r.setClearColor(bg);r.clear();
  }
  const chosen=world?1:id;
  m.reset();m.equip(chosen);m.update(.55,{});
  const item=m.spec;
  if(mode==='strike'||mode==='heavy'||mode==='wind'||mode==='follow'){
    const hard=mode!=='strike';
    m.attack(hard);
    const t=hard?item.heavyImpact:item.impact;
    const frame=mode==='wind'?t*.648:mode==='follow'?t+(1-t)*.31:t;
    m.update(frame*m.duration,state);
  }else m.update(.016,state);
  r.render(hands,cam);r.autoClear=true;
  if(world)level.remove(crate);
}
window.compose=async name=>{
  const [mode,grade,focus]=name.split('-');
  const tall=['catalog','carry','third'].includes(mode);
  const cols=focus!=null?1:tall?5:2,rows=focus!=null?1:tall?2:5;
  const w=focus!=null?1440:tall?324:608,h=focus!=null?810:tall?526:342;
  const result=document.createElement('canvas');result.width=w*cols;result.height=h*rows;
  const ctx=result.getContext('2d');
  setOperatorQuality(grade==null?3:+grade);
  r.setSize(w,h);
  const u=body.root.children[0].material.userData.gear;
  const begin=performance.now();
  while(u.gearScans.value&&!u.gearScansReady.value&&performance.now()-begin<5000)await new Promise(ok=>setTimeout(ok,16));
  for(let i=0;i<cols*rows;i++){
    sample(mode,focus==null?i:+focus,w,h);
    const x=i%cols*w,y=Math.floor(i/cols)*h;
    ctx.drawImage(r.domElement,x,y);
    if(cols>1&&!tall){
      ctx.fillStyle='#fcf7e9';ctx.fillRect(x+w*.5-1,y+h*.5-1,3,3);
    }
  }
  console.log(name,'last frame',r.info.render.calls,r.info.render.triangles);
  return result.toDataURL();
};
