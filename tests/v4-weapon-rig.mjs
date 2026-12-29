import {Group} from 'three';
import '../tools/v4/node-assets.mjs';
import {loadV4,cloneV4,releaseV4} from '../src/v4/assets.js';
import {bindMotion} from '../src/v4/motion-sampler.js';
import {ACTION} from '../src/v4/motion-actions.js';
import {createWeapon} from '../src/v4/weapon.js';

export async function testRig(lod='near',full=false,base='M01'){
  const template=await loadV4(base,lod),body=cloneV4(template);
  const root=new Group(),axis=new Group(),bones={};
  axis.rotation.y=Math.PI;root.add(axis);axis.add(body);
  body.traverse(n=>{
    if(n.isBone)bones[n.name]=n;
    if(n.isSkinnedMesh&&n.name.startsWith('Carbine'))n.visible=false;
  });
  const rig={body,root,bones,lod,animations:template.animations,entry:{id:base==='M01'?base:'V4'+base,base,index:base==='OP05'?2:base==='OP01'?6:0}};
  const s=bindMotion(rig);
  const motion=full?(await import('../src/v4/motion.js')).createMotion(rig):null;
  const weapon=createWeapon(rig);
  function sample(clip='Rifle_Aim',phase=.25,state={}){
    weapon.restore();
    const request={clip,phase,...state};
    let pose;
    if(motion)pose=motion.update(0,request);
    else{
      s.resetBind();
      s.sample(clip==='Reload'?'Rifle_Aim':clip,phase);
      pose={...ACTION[clip],phase};
    }
    weapon.update(0,request,pose);root.updateMatrixWorld(true);
    return weapon.metrics();
  }
  function dispose(){
    weapon.dispose();motion?.dispose();
    body.children.find(n=>n.isSkinnedMesh).skeleton.dispose();releaseV4(base,lod);
  }
  return {rig,weapon,sample,dispose};
}
