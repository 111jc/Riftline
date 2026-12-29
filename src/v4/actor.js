import {Group,Vector3,Sphere} from 'three';
import {getV4} from './catalog.js';
import {loadV4,cloneV4,releaseV4} from './assets.js';
import {createMotion} from './motion.js';
import {ACTION} from './motion-actions.js';
import {createWeapon} from './weapon.js';
import {attendToHands} from './body-response.js';
import {dressV4,prepareWardrobe} from './wardrobe.js';
import {operatorQuality} from '../op-quality.js';
import {actors,outfit} from '../op-actors.js';

// Projected height / viewport height. A scope or a FOV change affects
// detail just like walking closer. Exit thresholds are 16% lower.
const nearAt=[.58,.42,.32,.25,.19,.145],midAt=[.24,.171,.132,.104,.077,.060];
const validLOD=new Set(['near','mid','far','original']);
export function projectedLOD(camera,pos,current,quality=operatorQuality){
  const h=.92*Math.abs(camera.projectionMatrix.elements[5])/Math.max(.1,camera.position.distanceTo(pos));
  if(h>=nearAt[quality]*(current==='near'?.84:1))return 'near';
  if(h>=midAt[quality]*(current==='far'?1:.84))return 'mid';
  return 'far';
}
function findBones(body){
  const bones=Object.create(null);
  body.traverse(n=>{
    if(!n.isBone)return;
    const name=n.name.replaceAll('.','');
    bones[name]=n;
    if(/[a-z0-9][LR]$/.test(name))bones[name.slice(0,-1)+'.'+name.at(-1)]=n;
  });
  if(new Set(Object.values(bones)).size!==70)throw Error('Incomplete V4 skeleton');
  return bones;
}
function archiveParts(body){
  const parts=new Map();
  for(const mesh of body.children){
    if(!mesh.isSkinnedMesh)continue;
    mesh.visible=!mesh.name.startsWith('Carbine');
    mesh.receiveShadow=true;
    mesh.boundingSphere=new Sphere(new Vector3(0,.89,0),1.76);
    parts.set(mesh.name,mesh);
  }
  return parts;
}
const identity=(index,skin,parts)=>index+'/'+skin+'/'+(Array.isArray(parts)?parts.join(','):JSON.stringify(parts));

export function createV4Actor(scene,appearance={},weaponId=0,skin=0,parts=null,options={}){
  const entry=getV4(appearance.actor),choice=outfit({...appearance,actor:entry.index});
  const root=new Group(),axis=new Group(),{base}=entry;
  root.name=actors[entry.index];root.userData.appearance=choice;
  root.userData.v4=entry.id;root.userData.team=options.team;
  axis.rotation.y=Math.PI;
  axis.name='V4 • +Z to -Z';root.add(axis);scene.add(root);
  let rig=null,motion,weapon,wardrobe,meshes,pose,lastState;
  let intent='',current='',request,sequence=0,dead=false,materialKey='',melee=-1;
  let manualMelee=-1,switches=0,loading=null;
  const camera=options.camera;
  function setWeapon(index,nextSkin=0,nextParts=null){
    if(dead)return;
    const key=identity(index,nextSkin,nextParts);
    if(materialKey===key)return;
    weaponId=index;skin=nextSkin;parts=nextParts;materialKey=key;
    root.userData.weapon=index;weapon?.setWeapon(index,skin,parts);
  }
  function useMelee(id){
    if(id===melee)return;
    melee=id;root.userData.melee=id;weapon?.setMelee(id);
  }
  function setMelee(id=-1){manualMelee=id;useMelee(id)}
  function place(dt,s){
    const review=s.clip?ACTION[s.clip]:null;
    useMelee(s.melee??(review?.melee>=0?review.melee:manualMelee));
    const state={...s,armed:s.armed??(review?review.armed:melee<0),weaponId,melee};
    weapon.restore?.();
    pose=motion.update(dt,state);
    if(!options.archiveOnly){
      weapon.update(dt,state,pose);
      attendToHands(rig,pose);
    }
    motion.capture?.(pose);
    wardrobe.update(dt,state,pose);
    root.userData.clip=pose.name;root.userData.phase=pose.phase;
  }
  function initialise(template,lod){
    const body=cloneV4(template);
    axis.add(body);
    meshes=archiveParts(body);
    rig={root,body,bones:findBones(body),animations:template.animations,entry,lod};
    wardrobe=dressV4(rig);
    motion=createMotion(rig);
    weapon=createWeapon(rig);
    weapon.setWeapon(weaponId,skin,parts);
    if(melee>=0)weapon.setMelee(melee);
    place(0,lastState||{time:0,display:true});
  }
  // LOD replaces only the rendered surfaces. Keep transforms, bend arrays,
  // ground contacts, clips, weapon mechanisms and hand targets.
  function changeSurfaces(template,lod){
    const swaps=[];
    for(const [name,mesh] of meshes){
      const replacement=template.scene.children.find(n=>n.name===name&&n.isSkinnedMesh);
      if(!replacement)throw Error('V4 '+base+' / '+lod+' missing '+name);
      swaps.push([mesh,replacement]);
    }
    wardrobe.dispose();
    const old=swaps.map(([m])=>[m,m.geometry,m.material]);
    try{
      for(const [m,n] of swaps){m.geometry=n.geometry;m.material=n.material}
      rig.lod=lod;wardrobe=dressV4(rig);
      wardrobe.update(0,lastState||{},pose);
    }catch(err){
      wardrobe.dispose();
      for(const [m,g,mat] of old){m.geometry=g;m.material=mat}
      rig.lod=current;wardrobe=dressV4(rig);
      throw err;
    }
    rig.body.userData.triangles=template.triangles;
    switches++;
  }
  function setLOD(lod){
    if(dead)return Promise.resolve(false);
    if(!validLOD.has(lod))return Promise.reject(Error('Unknown V4 LOD '+lod));
    if(intent===lod&&request)return request;
    const ticket=++sequence;intent=lod;loading?.abort();
    if(current===lod)return request=Promise.resolve(true);
    loading=new AbortController();
    const load=loadV4(base,lod,loading.signal).then(async template=>{
      if(!template)return false;
      if(dead||ticket!==sequence){releaseV4(base,lod);return false}
      try{await prepareWardrobe(entry,lod)}
      catch(error){releaseV4(base,lod);throw error}
      if(dead||ticket!==sequence){releaseV4(base,lod);return false}
      try{
        if(!rig)initialise(template,lod);
        else changeSurfaces(template,lod);
      }catch(err){
        if(!current)detach();
        releaseV4(base,lod);throw err;
      }
      if(current)releaseV4(base,current);
      root.userData.lod=current=lod;
      return true;
    });
    request=load;
    load.catch(err=>{
      if(dead||ticket!==sequence)return;
      intent=current;request=null;
      root.userData.assetError=String(err);
      console.error('V4',entry.id,lod,err);
    });
    return load;
  }
  function update(dt,s={}){
    if(dead)return;
    lastState=s;
    if(!rig)return;
    if(options.autoLOD&&camera&&root.visible&&!s.display&&!s.clip&&!root.userData.assetError){
      const desired=projectedLOD(camera,root.position,current);
      if(intent!==desired)setLOD(desired);
    }
    place(dt,s);
  }
  function getMuzzle(out=new Vector3()){
    if(weapon)return weapon.getMuzzle(out);
    return root.localToWorld(out.set(.092,1.397,-.807));
  }
  function metrics(){
    let visibleTriangles=0,draws=0;
    axis.traverseVisible(n=>{
      if(!n.isMesh)return;
      visibleTriangles+=(n.geometry.index?.count||n.geometry.attributes.position.count)/3;
      draws++;
    });
    return {...weapon?.metrics?.(),lod:current,requestedLOD:intent,switches,
      visibleTriangles,draws,actor:entry.id,clip:pose?.name,phase:pose?.phase};
  }
  function detach(){
    motion?.dispose();weapon?.dispose();wardrobe?.dispose();
    const palettes=new Set();
    for(const m of meshes?.values()||[])palettes.add(m.skeleton);
    for(const palette of palettes)palette.dispose();
    axis.clear();rig=motion=weapon=wardrobe=meshes=pose=lastState=null;
  }
  function dispose(){
    if(dead)return;
    dead=true;sequence++;loading?.abort();loading=null;
    detach();root.removeFromParent();
    if(current)releaseV4(base,current);
    current=intent='';request=null;
  }
  setWeapon(weaponId,skin,parts);
  const ready=setLOD(options.lod||(options.autoLOD?'far':'near'));
  return {root,update,setWeapon,setMelee,getMuzzle,metrics,setLOD,dispose,ready,
    get pending(){return request},get rig(){return rig},get pose(){return pose},
    get lod(){return current},get weapon(){return weapon},
    resetGait(){weapon?.reset?.();motion?.reset();lastState=pose=null}};
}
