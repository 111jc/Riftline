import {DoubleSide,Vector3} from 'three';
import {V4_IDS} from '../v4/catalog.js';
import {currentOperators} from '../v4/bridge.js';
import {renderMaterial} from '../v4/outfits/shared-kit.js';

// The menu still covers the world while the shared game renderer compiles
// its field shaders. Stage representative rigs in that same pass. No player
// state or network position is needed to warm the catalogue.
// This set covers the factory armour, one/two/three cloth correctives,
// single/double-sided visors and the snow print. Their programs differ.
const examples=['V4OP05','OP05','OP06','OP10','OP12'].map(id=>V4_IDS.indexOf(id));
export class PreparedRoster{
 constructor(){
  this.spares=new Map();this.samples=[];this.probes=[];this.disposed=false;
 }
 async stage(g,teamSize){
  const create=currentOperators();
  if(!create||this.disposed)return;
  const crowded=teamSize>=4,ids=crowded?V4_IDS.map((_,i)=>i):examples;
  const forward=g.camera.getWorldDirection(new Vector3());
  const spawn=(actor,lod)=>{
   // The authored M4-R uses a different surface shader from other guns.
   // Stage both variants. take() installs the real peer's selected weapon.
   const gun=actor===examples[0]?43:actor===examples[1]?0:g.index;
   const m=create(g.scene,{actor},gun,0,null,{camera:g.camera,autoLOD:true,lod});
   m.root.position.copy(g.camera.position).addScaledVector(forward,6.5);
   m.root.position.x+=(actor%5-2)*.52;
   m.root.position.z-=Math.floor(actor/5)*.33;
   m.root.position.y-=1.35;
   return m;
  };
  for(const id of ids)this.spares.set(id,spawn(id,'far'));
  for(const id of examples)this.samples.push(spawn(id,'mid'));
  await Promise.all([...this.spares.values(),...this.samples].map(m=>m.ready));
  if(this.disposed||g.profile?.quality<2)return;
  // The close-range hardware shader adds a normal map. Exercise that
  // material on the same medium-detail mesh, avoiding high-detail clones.
  for(const m of this.samples){
   const {body,entry}=m.rig;
   const fabric=body.getObjectByName('Yoke')?.material;
   const gear=body.children.find(n=>n.userData.slot==='kit'&&!n.material.transparent);
   if(!fabric?.normalMap||!gear)continue;
   const probe=gear.clone(false);
   probe.material=renderMaterial(fabric,false,2,gear.material.side===DoubleSide,entry.id==='OP06');
   body.add(probe);this.probes.push(probe);
  }
 }
 dropSamples(){
  for(const m of this.probes){m.removeFromParent();m.material.dispose()}
  this.probes.length=0;
  for(const m of this.samples)m.dispose();
  this.samples.length=0;
 }
 unstage(){
  this.dropSamples();
  for(const m of this.spares.values()){
   m.root.removeFromParent();m.root.visible=false;
  }
  // Keep one prebuilt, low-detail body per warmed kit for the opening wave.
  // An empty or small room must not retain the entire reserve indefinitely.
  if(!this.disposed&&this.spares.size){
   this.timer=setTimeout(()=>this.release(),20000);
   this.timer.unref?.();
  }
 }
 take(g,appearance,weapon,team){
  const m=this.spares.get(appearance.actor);
  if(!m)return null;
  this.spares.delete(appearance.actor);
  m.root.userData.appearance=appearance;
  m.root.userData.team=team;
  m.setWeapon(weapon,0);
  g.scene.add(m.root);
  return m;
 }
 release(){
  clearTimeout(this.timer);
  for(const m of this.spares.values())m.dispose();
  this.spares.clear();
 }
 dispose(){
  this.disposed=true;this.dropSamples();this.release();
 }
}
