// A focused render harness for the two in-game viewmodels. No save data,
// incoming user events or network access are needed to inspect a pose.
import * as T from 'three';
import {createArms} from '../src/op-arms.js';
import {createLegs} from '../src/op-rig.js';
import {Melee} from '../src/melee.js';
import {setOperatorQuality} from '../src/op-quality.js';
import {getV4} from '../src/v4/catalog.js';
import {viewGeometryStats} from '../src/v4/firstperson.js';
import {weapons} from '../src/op-weapons.js';
import {traversalLook} from '../src/v4/firstperson-traversal.js';
import sky from '../assets/sky.webp';

const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.03;
renderer.setSize(1024,576);
const scene=new T.Scene(),world=new T.Scene(),cam=new T.PerspectiveCamera(60,16/9,.012,5);
const groundCam=new T.PerspectiveCamera(75,16/9,.038,50);
const ground=new T.Mesh(new T.PlaneGeometry(14,14),new T.MeshStandardMaterial({color:0x686c71}));
ground.rotation.x=-Math.PI/2;ground.position.y=-.02;world.add(ground);
for(const view of [scene,world]){
  const key=new T.DirectionalLight(0xffe0b2,3.37);key.position.set(.78,.62,-.32);
  const rim=new T.DirectionalLight(0xc2dffd,1.14);rim.position.set(-3,2,-2);
  view.add(key,rim,new T.HemisphereLight(0xd5e6ff,0xc69978,1.18));
  view.background=new T.Color(0x949da6);view.environmentIntensity=.92;
}
const map=new T.TextureLoader().loadAsync(sky).then(texture=>{
  texture.colorSpace=T.SRGBColorSpace;texture.mapping=T.EquirectangularReflectionMapping;
  scene.environment=world.environment=texture;
});
let arms,melee,legs,current=-1;
const clean=()=>{
  if(arms){arms.dispose();melee.dispose();legs.dispose();}
  if(viewGeometryStats().length)throw Error('Unreleased geometry '+JSON.stringify(viewGeometryStats()));
};
const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
const thumb=384;
window.sheetStart=(n,title)=>{
  canvas.width=thumb*3;canvas.height=Math.ceil(n/3)*(thumb*9/16+26)+40;
  ctx.fillStyle='#121c22';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='#ffffff';ctx.font='bold 18px Microsoft YaHei, sans-serif';ctx.fillText(title,13,26);
};
window.sheet=()=>canvas.toDataURL('image/jpeg',.96);
window.firstPerson=async(actor,quality,id,pose,i)=>{
  await map;
  setOperatorQuality(quality);
  const kit=getV4(actor);
  if(current!==actor){
    clean();
    const appearance={actor,vest:2,suit:2,melee:3};
    arms=createArms(scene,appearance);melee=new Melee(scene,appearance);legs=createLegs(world,appearance);
    current=actor;
  }
  arms.set(id,0,[0,0,0,0,0]);
  const u=arms.root.children[0].material.userData.gear;
  const start=performance.now();
  while(quality>=2&&u.gearScansReady.value<.5&&performance.now()-start<3700)await new Promise(r=>setTimeout(r,25));
  const state={time:45.85,yaw:.58,ammo:26,stock:48,speed:0,ads:pose==='ads'?1:0,
    reload:pose==='reload'||pose==='feed'?.52:0,inspect:pose==='inspect'?.33:0,
    pitch:pose==='look'?-1.47:0,slide:pose==='slide'?1:0};
  if(pose==='climb'||pose==='guard')Object.assign(state,{climb:.26,grabHeight:-.08,climbReach:.66,grabDistance:.52});
  if(pose==='run')Object.assign(state,{speed:1,sprint:1,forward:1});
  if(pose==='fire')Object.assign(state,{recoil:1,ammo:25});
  if(pose.startsWith('change'))Object.assign(state,{reload:Number(pose.slice(6))/100,ammo:0});
  if(pose.startsWith('ledge')){
    const [kind,f]=pose.slice(5).split('-'),t=Number(f)/100;
    const height=kind==='step'?.84:kind==='vault'?.95:1.66;
    const progress=T.MathUtils.smoothstep(t,.083,.461),lift=T.MathUtils.smoothstep(t,.398,.808);
    const eye=1.62+(Math.max(height+(kind==='vault'?.888:1.03),1.815)-1.62)*progress;
    Object.assign(state,{climb:t,climbHeight:height,climbReach:.78,viewFov:72,
      vault:kind==='vault'?1:0,grabHeight:height-eye,climbYaw:.58,
      grabDistance:.78-.434*T.MathUtils.smoothstep(t,0,.338)-1.04*lift});
    state.pitch=traversalLook(state,0);
  }
  const strike=pose==='knife'||pose==='fists';
  melee.equip(strike?(pose==='knife'?3:0):-1);melee.update(.69,state);
  arms.update(pose==='run'?.31:.016,state);
  if(strike||state.climb>0)arms.root.visible=false;
  legs.update(.016,state);
  scene.updateMatrixWorld(true);
  cam.position.set(0,0,0);cam.rotation.set(0,0,0);cam.up.set(0,1,0);cam.fov=60;
  if(pose==='left'||pose==='right'){
    const h=arms.root.children[pose==='right'?1:0];
    const target=h.getWorldPosition(new T.Vector3());
    cam.position.copy(target).add(new T.Vector3(pose==='right'?.264:-.274,.142,.122));
    cam.fov=42;cam.lookAt(target);
  }else if(pose==='grip'||pose==='feed'){
    const h=arms.root.children[0],target=h.userData.contact.clone().applyMatrix4(arms.root.matrixWorld);
    cam.position.copy(target).add(new T.Vector3(.246,-.132,-.172));
    cam.fov=34;cam.lookAt(target);
  }else if(pose==='guard'){
    const h=melee.hands.limbs[0].hand,target=h.getWorldPosition(new T.Vector3());
    cam.position.copy(target).add(new T.Vector3(-.053,.228,.114));
    cam.fov=43;cam.lookAt(target);
  }else if(pose.startsWith('wrist')){
    const h=arms.root.children[0].children[0];
    const target=h.localToWorld(new T.Vector3(0,kit.id==='OP04'||kit.id==='OP12'?.137:.052,.044));
    cam.position.copy(h.localToWorld(new T.Vector3(0,.12,.263)));
    cam.up.set(0,-1,0).transformDirection(h.matrixWorld);cam.fov=40;cam.lookAt(target);
    u.gearWrist.value.x+=Number(pose.slice(5))||0;
  }
  cam.updateProjectionMatrix();
  if(pose==='look'||pose==='slide'){
    groundCam.position.set(0,pose==='slide'?.80:1.62,0);
    groundCam.rotation.set(pose==='slide'?-.413:-1.47,state.yaw,pose==='slide'?-.108:0,'YXZ');
    renderer.render(world,groundCam);
  }else renderer.render(scene,cam);
  const x=(i%3)*thumb,y=40+Math.floor(i/3)*(thumb*9/16+26);
  ctx.drawImage(renderer.domElement,x,y,thumb-2,thumb*9/16-1);
  ctx.fillStyle='#d7ebe4';ctx.font='14px Microsoft YaHei, sans-serif';
  ctx.fillText([kit.id,kit.name,kit.role,weapons[id].name].join(' · '),x+9,y+thumb*9/16+17);
  return renderer.domElement.toDataURL('image/jpeg',.97);
};
window.firstDone=()=>{
  clean();ground.geometry.dispose();ground.material.dispose();scene.environment.dispose();
  const gl=renderer.getContext(),dbg=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):'WebGL2';
  const metrics={gpu,remaining:renderer.info.memory};
  renderer.dispose();
  return metrics;
};
