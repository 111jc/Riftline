// Isolated reference lighting for quantitative silhouette and tint comparisons.
// Screen mimics the armoury lights in src/viewer.js without the UI or ground.
// In-map screenshots are taken independently by asset-field.mjs.
import * as T from 'three';
import '../../src/v4/embedded.js';
import '../../src/v4/originals.js';
import {cloneV4,disposeIdleV4,loadV4,releaseV4,v4Stats} from '../../src/v4/assets.js';
import sky from '../../assets/sky.webp';

const always={};
const scene=new T.Scene();
const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.2;
renderer.setClearColor(0,0);
const canvas=renderer.domElement;
const camera=new T.PerspectiveCamera(28,1,.01,16);
const lighting=new T.TextureLoader().loadAsync(sky).then(map=>{
  map.mapping=T.EquirectangularReflectionMapping;map.colorSpace=T.SRGBColorSpace;
  scene.environment=map;scene.environmentIntensity=.98;
});
scene.add(new T.HemisphereLight(0xd4edff,0x9e8c7d,1.45));
for(const [x,y,z,col,power] of [[-2,3,1,0xffead1,3.1],[1,1,-1,0xc2e5ff,4.54],[3,0,3,0xffab6c,1.15]]){
  const key=new T.DirectionalLight(col,power);key.position.set(x,y,z);scene.add(key);
}
const gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info');
const gpu=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'WebGL2';
async function init(base,lod){
  const t=performance.now(),template=await loadV4(base,lod);
  const loaded=performance.now(),root=cloneV4(template);
  root.rotation.y=Math.PI;
  const mixer=new T.AnimationMixer(root);
  for(const n of root.children)if(n.isSkinnedMesh){
    n.frustumCulled=false;
    if(n.userData.slot==='weapon')n.visible=false;
  }
  const actions={};
  let current;
  function setPose(name,phase){
    if(!actions[name]){
      const clip=template.animations.find(c=>c.name===name);
      const action=actions[name]=mixer.clipAction(clip);
      action.setLoop(T.LoopOnce,1);
      action.clampWhenFinished=true;action.paused=true;
    }
    const next=actions[name];
    if(next!==current){current?.stop();current=next;next.play();}
    next.time=phase*next.getClip().duration;
    mixer.update(0);root.updateMatrixWorld(true);
  }
  function dispose(){
    mixer.stopAllAction();mixer.uncacheRoot(root);
    root.children.find(n=>n.isSkinnedMesh).skeleton.dispose();
    releaseV4(base,lod);
  }
  return {base,lod,root,setPose,dispose,times:{loadMs:loaded-t,cloneMs:performance.now()-loaded}};
}

function frame(model,setting){
  const {clip='Idle',phase=.12,bone,second,mix=.5,dx=0,dy=0,dz=0,az=.5,el=.1,span=2.05,w=720,h=900}=setting;
  const {root,setPose}=model;
  scene.add(root);setPose(clip,phase);
  const target=bone?root.getObjectByName(bone).getWorldPosition(new T.Vector3()):new T.Vector3(0,.92,0);
  if(second)target.lerp(root.getObjectByName(second).getWorldPosition(new T.Vector3()),mix);
  target.add(new T.Vector3(dx,dy,dz));
  camera.aspect=w/h;camera.updateProjectionMatrix();
  const distance=.5*span/Math.tan(camera.fov*Math.PI/360);
  camera.position.set(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el)).multiplyScalar(distance).add(target);
  camera.lookAt(target);
  if(w!==canvas.width||h!==canvas.height)renderer.setSize(w,h,false);
  renderer.render(scene,camera);
  const image=canvas.toDataURL('image/png');
  root.removeFromParent();
  return {image,triangles:renderer.info.render.triangles,drawCalls:renderer.info.render.calls};
}
async function record(setting){
  await lighting;
  const {base='M01',lod='near'}=setting,key=base+lod;
  const model=always[key]??=await init(base,lod);
  const {image,triangles,drawCalls}=frame(model,setting);
  return {image,triangles,drawCalls,times:model.times};
}
function clear(){
  for(const k in always){always[k].dispose();delete always[k];}
  const idle=v4Stats();disposeIdleV4();
  renderer.renderLists.dispose();
  renderer.render(scene,camera);
  return {idle,after:v4Stats(),memory:renderer.info.memory};
}
window.assetsAudit={record,clear,gpu,renderer,scene,camera,v4Stats};

