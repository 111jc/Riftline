import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createOperator,createArms,createLegs,createEnemy,createZombie,setOperatorQuality} from '../src/operators.js';
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.11;
const env=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.03).texture;
function stage(){
  const s=new T.Scene();
  s.background=new T.Color(0x84969f);s.environment=env;s.environmentIntensity=.71;
  s.add(new T.HemisphereLight(0xeaf7ff,0xb08f75,1.35));
  for(const [x,y,z,p,c] of [[3.6,5,-3.1,2.83,0xffebca],[-4,3,3,3.7,0xb1dbff],[-1,2,-3,.83,0xe4efff]]){
    const d=new T.DirectionalLight(c,p);d.position.set(x,y,z);s.add(d);
  }
  return s;
}
const floor=new T.Mesh(new T.PlaneGeometry(12,12),new T.MeshStandardMaterial({color:0x535d61,roughness:.83}));
floor.rotation.x=-Math.PI/2;
const c=document.createElement('canvas');c.width=c.height=128;
const ctx=c.getContext('2d'),shade=ctx.createRadialGradient(64,64,0,64,64,62);
shade.addColorStop(0,'#000d');shade.addColorStop(.61,'#0005');shade.addColorStop(1,'#0000');
ctx.fillStyle=shade;ctx.fillRect(0,0,128,128);
const shadow=new T.Mesh(new T.PlaneGeometry(1.37,.9),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}));
shadow.rotation.x=-Math.PI/2;shadow.position.y=.002;
const defaults=[{suit:0,vest:2},{suit:3,vest:0},{suit:5,vest:4},{suit:2,vest:3},{suit:1,vest:1},{suit:7,vest:2}];
async function one(mode,id,w,h){
  const cam=new T.PerspectiveCamera(38,w/h,.015,45),s=stage();
  const undead=['infected','motion','maw','walker','rot'].includes(mode);
  const team=mode==='foes';
  const fp=mode==='uniform';
  const body=id%6;
  const portrait=['faces','profiles','caps','blink','eyes'].includes(mode);
  const appearance=portrait?{actor:id,suit:body,head:mode==='caps'?1:7,vest:2}:mode==='angles'?{actor:3,suit:4,vest:2,head:2}:
    mode==='vests'?{actor:0,suit:6,vest:id%5,head:id+1}:
    mode==='custom'?{actor:1,suit:id,head:id+1,vest:id%5}:
    {actor:body,head:0,...defaults[body]};
  let subject;
  if(fp){
    subject=createArms(s,{actor:id%6,suit:id,vest:2,head:0});
    subject.set(0,0);subject.update(.016,{time:121,ads:0,inspect:.39});
    cam.fov=39;cam.updateProjectionMatrix();
  }else{
    s.add(floor,shadow);
    subject=undead?createZombie(s,id%3):team?createEnemy(s,id%3,id>=3?1:0):
      createOperator(s,appearance,mode==='angles'?0:[0,21,28,12,20,25][body],0);
    const yaw=mode==='profiles'?1.01:mode==='faces'?0:mode==='angles'?[0,.99,1.6,2.31,Math.PI,-1.55][id]:
      mode==='rot'?(id<3?-1.22:2.48):mode==='walker'?-.8:mode==='motion'?.92:-.31;
    subject.root.rotation.y=yaw;
    const attack=mode==='motion'?(id<3?.28:.61):mode==='maw'?.39:0;
    const state={time:mode==='blink'?3.37+id*.23-id*.67-.097:1.4,speed:mode==='walker'||mode==='combat'?1:0,shoot:0,display:mode!=='combat',attack};
    subject.update(0,state);
    for(let i=0;i<9;i++)subject.update(1/60,state);
    const tall=id%3===2&&undead,zoom=mode==='helmets'||mode==='maw';
    const height=zoom?(tall?1.92:undead?(id%3===1?1.27:1.45):1.585):tall?1.12:.94;
    cam.position.set(0,zoom?height+.061:1.12,zoom?(undead?-1.56:-1.025):tall?-4.03:-3.34);
    cam.lookAt(0,height,zoom?-.084:0);
    if(portrait){
      const focus=subject.root.getObjectByName('Face').localToWorld(new T.Vector3(0,.119,-.015));
      cam.position.copy(focus).add(new T.Vector3(0,.015,-.585));cam.lookAt(focus);
    }
  }
  const mat=subject.root.getObjectByProperty('isMesh',true)?.material;
  if(id===0&&mat?.userData?.gear){
    const u=mat.userData.gear;
    const start=performance.now();
    while(!u.gearScansReady.value&&performance.now()-start<2800)await new Promise(resolve=>setTimeout(resolve,20));
  }
  r.render(s,cam);
  console.log(mode,id,r.info.render.triangles,r.info.render.calls);
  subject.dispose();
}
window.compose=async name=>{
  const [mode,grade]=name.split('-');
  setOperatorQuality(grade==null?3:+grade);
  const uniform=mode==='uniform',n=uniform?8:6,cols=uniform?4:3,w=uniform?464:504,h=uniform?382:664;
  const out=document.createElement('canvas');out.width=w*cols;out.height=h*2;
  const target=out.getContext('2d');r.setSize(w,h);
  for(let i=0;i<n;i++){
    await one(mode,i,w,h);
    target.drawImage(r.domElement,w*(i%cols),h*Math.floor(i/cols));
  }
  return out.toDataURL();
};
