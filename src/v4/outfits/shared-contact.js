import * as T from 'three';

// Ground reactions are additional, local garment shapes. They do not change
// the reference skeleton, the two bend channels or the physics transform.
const blend=(a,b,x)=>{const f=Math.min(1,Math.max(0,(x-a)/(b-a)));return f*f*(3-2*f);};
function target(g,name,a){
  const shape=new T.BufferAttribute(a,3);shape.name=name;
  g.morphTargetsRelative=true;
  (g.morphAttributes.position??=[]).push(shape);
}
export function fitContact(g,bones,partName){
  const p=g.attributes.position,joints=g.attributes.skinIndex,weights=g.attributes.skinWeight;
  const layer=g.userData.parts||[],masks=new Uint8Array(p.count);
  const backIds=new Set(),chestNames=['Mount_Back','Chest'];
  for(let i=0;i<bones.length;i++)if(chestNames.includes(bones[i].name))backIds.add(i);
  for(const {name,start,count} of layer){
    const id=name==='ParkaHem'||name==='denim-back-pockets'?1:
       name==='trauma-pouch-L'||name==='trauma-shears-L'?2:name.startsWith('split-hem-')?3:0;
    if(id)for(let i=start;i<start+count;i++)masks[g.index.array[i]]=id;
  }
  const samples=new Map(),origin=-.125;
  let back,belt,pouch;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const flag=masks[i];
    if(flag===3)continue; // OP12's independent side and rear cloth cuts.
    if(flag===1&&z<-.082){
      belt??=new Float32Array(3*p.count);
      belt[3*i+2]=.015*blend(-.082,-.153,z);
    }
    if(flag===2){
      pouch??=new Float32Array(3*p.count);
      pouch[3*i]=.011;
      pouch[3*i+2]=-.021;
    }
    if((partName==='Belt'||partName==='ThighArmor')&&z>.074){
      pouch??=new Float32Array(3*p.count);
      pouch[3*i+2]=-.021*blend(.074,.138,z);
    }
    if(z>=origin||y<1.03)continue;
    let attached=false;
    for(let j=0;j<4;j++)if(weights.getComponent(i,j)>.5&&backIds.has(joints.getComponent(i,j)))attached=true;
    if(!attached)continue;
    back??=new Float32Array(3*p.count);
    const depth=origin-z;
    back[3*i+2]=depth;
    // Keep only the outermost support point in each transverse slice.
    const bin=Math.floor(y*60)*3+(x<-.05?0:x>.05?2:1);
    if(!samples.has(bin)||samples.get(bin)[2]>z)samples.set(bin,[x,y-1.22,z,depth]);
  }
  if(back){
    target(g,'PackCompression',back);
    g.userData.contactProbes=[...samples.values()];
  }
  if(belt)target(g,'RearGather',belt);
  if(pouch)target(g,'BeltContact',pouch);
}
// Sample actual rendered torso orientation; the pad rebounds as the chest
// rises during the second half of the fall. The same probes work on scrubs.
function depthAtPlane(rig,probes){
  const chest=rig.bones.Chest;
  chest.updateWorldMatrix(true,false);
  const e=chest.matrixWorld.elements;
  if(e[9]<.32)return 0;
  const h=e[13]-rig.body.matrixWorld.elements[13];
  let push=0;
  for(const [x,y,z,depth] of probes){
    const height=h+e[1]*x+e[5]*y+e[9]*z;
    if(height<.0015)push=Math.max(push,(.0015-height)/(depth*e[9]));
  }
  return Math.min(push,.51);
}
export function poseContact(rig,meshes,pose){
  const name=pose?.name?.replace(/^Rifle_/,'')||'',phase=pose?.phase||0;
  const front=name==='Prone'?blend(.32,.65,phase):
    name==='Crawl'?1:name==='GetUp'?1-blend(.29,.48,phase):0;
  const back=name==='Down'?blend(.45,.62,phase):0;
  for(const mesh of meshes){
    const d=mesh.morphTargetDictionary,t=mesh.morphTargetInfluences;
    if(!d)continue;
    if(d.PackCompression!==undefined)t[d.PackCompression]=back?back*depthAtPlane(rig,mesh.geometry.userData.contactProbes):0;
    if(d.RearGather!==undefined)t[d.RearGather]=name==='Slide'?blend(.31,.52,phase):back;
    if(d.BeltContact!==undefined)t[d.BeltContact]=front;
  }
}
