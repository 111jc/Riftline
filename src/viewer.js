import {canCapture} from './no-capture.js';
import {createMeleeModel} from './melee.js';
import * as T from 'three';
import {createGun,createOperator} from './operators.js';
import {createProp} from './fleet.js';
import {shade} from './effects.js';
import {clamp} from './data.js';
import sky from '../assets/sky.webp';
let panorama;
export class Viewer{
 constructor(screen,host,id,skin=0,appearance=null,pose=null,parts=null,blade=null){
  this.screen=screen;this.host=host;
  const box=id<0;
  const scene=this.scene=new T.Scene();
  this.actor=appearance?createOperator(scene,appearance,id,skin,parts):null;
  this.pose=pose;
  const model=this.model=this.actor?.root||(blade!==null?createMeleeModel(blade,0,screen.profile):box?createProp('supply'):createGun(id,skin,parts));
  this.rotor=new T.Group();scene.add(this.rotor);this.rotor.add(model);
  const b=new T.Box3().setFromObject(model);model.position.sub(b.getCenter(new T.Vector3()));
  let size=b.getSize(new T.Vector3());
  this.width=Math.max(size.x,size.z);this.height=size.y;this.zoom=1;
  this.yaw=box?-.56:1.36;this.pitch=box?.34:.13;this.zoom=box?.78:1;this.drag=false;
  if(blade!==null){this.yaw=.28;this.pitch=.04;this.zoom=1.18;}
  if(this.actor){
   model.position.set(0,-.91,0);this.width=1.23;this.height=1.88;
   // Turntable shadows retain the scale and perspective of the boots.
   const contact=shade(model,1.24,.88,.91);
   const ring=new T.Mesh(new T.RingGeometry(.651,.654,100),new T.MeshBasicMaterial({
    color:0x86aec3,transparent:true,opacity:.26,depthWrite:false
   }));
   ring.rotation.x=-Math.PI/2;ring.position.y=-.006;model.add(ring);
   this.floor=[contact,ring];contact.position.y=.0015;
   host.setAttribute('aria-busy','true');
   this.actor.ready?.then(()=>host.setAttribute('aria-busy','false'),()=>{
    if(host.isConnected)host.setAttribute('aria-label','干员加载失败，请重新选择');
   });
   this.yaw=pose.yaw;this.pitch=pose.pitch;this.zoom=pose.zoom;
   this.actor.update(0,{time:0,display:true});
  }
  if(!panorama){panorama=new T.TextureLoader().load(sky);panorama.mapping=T.EquirectangularReflectionMapping;panorama.colorSpace=T.SRGBColorSpace}
  scene.environment=panorama;scene.environmentIntensity=.98;
  scene.add(new T.HemisphereLight(0xd4edff,0x9e8c7d,1.45));
  for(let [x,y,z,col,power] of [[-2,3,1,0xffead1,3.1],[1,1,-1,0xc2e5ff,4.54],[3,0,3,0xffab6c,1.15]]){
   const key=new T.DirectionalLight(col,power);key.position.set(x,y,z);scene.add(key);
  }
  this.camera=new T.PerspectiveCamera(28,1,.01,16);
  const r=screen.r;r.setClearColor(0,0);r.toneMappingExposure=1.2;r.shadowMap.enabled=false;
  r.domElement.hidden=false;host.appendChild(r.domElement);
  host.onpointerdown=e=>{if(canCapture())host.setPointerCapture(e.pointerId);this.drag=true};
  host.onpointerup=host.onpointercancel=host.onlostpointercapture=()=>{this.drag=false};
  host.onpointermove=e=>{if(this.drag){
   if(this.pose)this.pose.auto=false;
   this.yaw+=clamp(e.movementX,-90,90)*.012;
   const tilt=this.actor?.54:1.55;this.pitch=clamp(this.pitch+clamp(e.movementY,-64,64)*.012,-tilt,tilt);
  }};
  host.onwheel=e=>{this.zoom=clamp(this.zoom-e.deltaY*.001,this.actor?.74:.62,this.actor?2.8:1.9)};
  this.t=performance.now();this.resize();this.tick(0);
 }
 resize(){
  const {clientWidth:w,clientHeight:h}=this.host;this.camera.aspect=w/h;
  const s=Math.min(1.6,devicePixelRatio*1.2);
  this.screen.r.setSize(Math.floor(w*s),Math.floor(h*s),false);
  this.camera.updateProjectionMatrix();
 }
 tick(t){
  if(t&&t-this.last<(this.drag?10:32))return;
  const dt=this.last?clamp((t-this.last)/1000,0,.08):0;this.last=t;let d=Math.max(0,(t-this.t)/1000);
  if(this.actor){
   if(this.pose.auto&&!this.drag)this.yaw+=dt*.83;
   Object.assign(this.pose,{yaw:this.yaw,pitch:this.pitch,zoom:this.zoom});
   this.rotor.rotation.set(this.pitch,this.yaw,0,'XYZ');
   this.rotor.position.y=-Math.max(0,1-1/this.zoom)*.93;
   this.actor.update(dt,{display:true,time:d});
  }else this.rotor.rotation.set(this.pitch,this.yaw+.063*Math.sin(d*.86),.014+.018*Math.sin(d),'XYZ');
  if(this.opening){
   const k=clamp((t-this.opening)/630);
   this.model.userData.open(1-(1-k)**3);
   this.zoom=.78-.23*k;this.rotor.position.y=-.17*k;
   this.lamp.intensity=.34*Math.sin(k*Math.PI);
   this.rotor.rotation.y*=1-k*.55;
  }else if(this.revealed){
   const k=1-clamp(d*1.39);
   this.rotor.rotation.y-=k*k*1.42;this.rotor.position.y=-k*k*this.width*.21;
   this.rotor.scale.setScalar(1-.29*k);
  }
  this.camera.position.z=Math.max(this.height*(this.actor?2.22:2.89),this.width*2.39/this.camera.aspect)/this.zoom;
  const r=this.screen.r;r.clear();r.render(this.scene,this.camera);
 }
 open(color){
  this.opening=performance.now();
  this.lamp=new T.PointLight(color,0,2.2);this.lamp.position.set(0,.39,.17);this.scene.add(this.lamp);
  this.host.style.setProperty('--loot',color);this.host.classList.add('unseal');
 }
 dispose(){
  for(const prop of this.floor||[]){prop.geometry.dispose();prop.material.dispose()}
  const canvas=this.screen.canvas;canvas.hidden=true;document.getElementById('app').prepend(canvas);
  this.actor?.dispose();this.model.userData.dispose?.();this.scene.clear();this.screen.clear();
 }
}
