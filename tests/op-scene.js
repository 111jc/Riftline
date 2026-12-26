import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createGun} from '../src/op-weapons.js';
import {weapons} from '../src/op-weapons.js';
import {createArms} from '../src/op-arms.js';
import {createLegs,createEnemy,setOperatorQuality} from '../src/operators.js';
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(1280,720);renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1;
const env=new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(),.025).texture;
function stage(){
  const scene=new T.Scene(),light=new T.DirectionalLight(0xffe8c8,2.6);
  light.position.set(.52,.76,.38);
  scene.add(light,new T.HemisphereLight(0xe1f1ff,0xb7a496,1.45));
  scene.environment=env;scene.environmentIntensity=.6;
  scene.background=new T.Color(0x96a8b1);
  return scene;
}
function gunView(index,mode,skin=0){
  const scene=stage();
  const object=createGun(index,skin);scene.add(object);
  const bounds=new T.Box3().setFromObject(object);
  const dims=bounds.getSize(new T.Vector3());
  const centre=bounds.getCenter(new T.Vector3());
  const width=Math.max(dims.z,dims.y*16/9);
  const cam=new T.PerspectiveCamera(28,16/9,.005,20);
  const angle=mode==='angle'?[-1,.48,.79]:[-1,.1,-.08];
  cam.position.set(...angle).normalize().multiplyScalar(width*(mode==='angle'?1.18:1.27)).add(centre);
  cam.lookAt(centre);
  const fill=new T.DirectionalLight(0xe8f8ff,1.8);
  fill.position.set(-.6,.45,-.42);
  scene.add(fill);
  renderer.render(scene,cam);
  object.userData.dispose();
  console.log('gun',index,JSON.stringify(renderer.info.render));
}
function bodyView(mode,index,skin){
  const scene=stage(),cam=new T.PerspectiveCamera(47,16/9,.012,100);
  const floor=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshStandardMaterial({color:0x776f64,roughness:.85}));
  floor.rotation.x=-Math.PI/2;scene.add(floor);
  const floorgrid=new T.GridHelper(50,50,0x9f9086,0x968879);
  floorgrid.position.set(0,.001,0);scene.add(floorgrid);
  const close=mode==='head',walk=mode==='walk',fall=mode==='fall',lod=mode==='lod';
  const legs=mode==='legs'||mode==='body';
  if(legs){
    const player=createLegs(scene);
    const crouch=index===1?1:0,slide=index===2?1:0;
    const pitch=index===3?-1:index===4?-1.2:index===2?-.71:-1.535;
    const speed=index===5?1:0;
    const state={pos:new T.Vector3(),yaw:0,pitch,forward:1,strafe:0,slide,speed,crouch};
    player.update(.2,state);
    cam.fov=72;cam.updateProjectionMatrix();
    cam.position.set(0,1.62-.61*crouch-.82*slide,0);cam.rotation.x=pitch;
    renderer.render(scene,cam);
    if(mode==='body'){
      const hands=stage();hands.background=null;
      const arm=createArms(hands);arm.set(0,0);arm.update(.2,state);
      const view=new T.PerspectiveCamera(60,16/9,.012,100);
      renderer.autoClear=false;renderer.clearDepth();renderer.render(hands,view);renderer.autoClear=true;
      arm.dispose();
    }
    player.dispose();
  }else{
    const many=mode==='squad'||lod;
    const count=many?3:1;
    const actors=[];
    for(let i=0;i<count;i++){
      const a=createEnemy(scene,many?i:index%3);
      actors.push(a);
      a.root.position.set(many?(i-1)*1.05:0,0,0);
      a.root.rotation.y=many?-.25:fall?-.52:skin?skin*.01:index>2?2.72:mode==='side'?1.18:-.23;
      const death=fall?index*.2:0;
      a.update(.18,{time:1.5,speed:walk?1:0,shoot:0,death,aimPitch:walk?.18:0});
      console.log('muzzle',a.getMuzzle().toArray().join(' '));
    }
    cam.position.set(0,close?1.64:fall?1.86:1.16,close?-.94:-2.42);
    cam.lookAt(0,close?1.51:fall?.63:.92,0);
    if(lod){
      const target=new T.WebGLRenderTarget(384,216,{type:T.HalfFloatType});
      renderer.setRenderTarget(target);
      cam.position.set(0,1.6,-75);cam.lookAt(0,.94,0);
      renderer.render(scene,cam);renderer.render(scene,cam);
      const far=renderer.info.render.triangles;
      console.log('Distant actors in HDR target',JSON.stringify(renderer.info.render));
      cam.position.set(0,1.16,-2.42);cam.lookAt(0,.92,0);
      renderer.render(scene,cam);renderer.render(scene,cam);
      const near=renderer.info.render.triangles;
      console.log('Near actors in HDR target',JSON.stringify(renderer.info.render));
      if(!(near>far*2))throw Error('Actor LOD failed in floating point target');
      renderer.setRenderTarget(null);target.dispose();
    }
    renderer.render(scene,cam);
    console.log('bodies',index,JSON.stringify(renderer.info.render));
    actors.forEach(a=>a.dispose());
  }
  floor.geometry.dispose();floor.material.dispose();floorgrid.dispose();
}
function sample(mode,index,skin){
  if(['angle','catalog'].includes(mode))return gunView(index,mode,skin);
  if(['squad','lod','enemy','side','head','walk','fall','legs','body'].includes(mode))return bodyView(mode,index,skin);
  const scene=stage(),cam=new T.PerspectiveCamera(60,16/9,.012,100);
  const arms=createArms(scene);arms.set(index,skin);
  const n=parseInt(mode.slice(1),10)/100;
  const state={time:264.5,yaw:-2.72,ads:mode==='aim'?1:mode[0]==='a'?n:0,reload:mode[0]==='r'?n:0,inspect:mode==='inspect'?.37:0,
    sprint:mode==='sprint'?1:0,speed:mode==='sprint'?1:0,slide:mode==='slide'?1:0};
  if(mode==='cycle'){
    arms.update(.016,{...state,recoil:1});
    for(let j=0;j<18;j++)arms.update(60/weapons[index].rpm*.45/18,state);
  }
  arms.update(.016,state);
  if(mode==='live'){
    const target=new T.WebGLRenderTarget(384,216,{type:T.HalfFloatType});
    const sizes=[];
    renderer.setRenderTarget(target);
    for(const level of [1,3,5,0,5]){
      setOperatorQuality(level);
      arms.update(.016,state);
      renderer.render(scene,cam);
      sizes.push(renderer.info.render.triangles);
    }
    renderer.setRenderTarget(null);target.dispose();
    console.log('Live HDR quality changes',sizes.join(' '));
    if(!(sizes[0]<sizes[1]&&sizes[1]<sizes[2]&&sizes[0]===sizes[3]&&sizes[2]===sizes[4]))throw Error('Live detail test failed');
  }
  renderer.render(scene,cam);
  console.log(mode,index,JSON.stringify(arms.muzzle.clone().project(cam).toArray()),JSON.stringify(renderer.info.render));
  arms.dispose();
}
window.renderSample=async name=>{
  const q=/^q(\d)/.exec(name);
  const level=q?+q[1]:1;
  if(q)name=name.slice(2);
  setOperatorQuality(level);
  if(level>=2){
    const t=createGun(0),u=t.children[0].material.userData.gear;
    const start=performance.now();
    while(!u.gearScansReady.value&&performance.now()-start<4000)await new Promise(r=>setTimeout(r,20));
    if(!u.gearScansReady.value)throw Error('Material map failed to load');
    t.userData.dispose();
  }
  const [view,offset]=name.split('_');
  const [mode,id,skin]=view.split('-');
  if(id!==undefined){
    renderer.setSize(1440,810);
    sample(mode,+id,+skin||0);
    return renderer.domElement.toDataURL();
  }
  const canvas=document.createElement('canvas');
  canvas.width=1440;canvas.height=1215;
  const ctx=canvas.getContext('2d');
  renderer.setSize(720,405);
  for(let i=0;i<6;i++){
    sample(mode,i+(+offset||0),0);
    ctx.drawImage(renderer.domElement,i%2*720,Math.floor(i/2)*405);
  }
  return canvas.toDataURL();
};
