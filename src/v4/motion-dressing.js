import {Mesh,MeshStandardMaterial,Float32BufferAttribute,Color} from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RAD,ease} from './motion-ik.js';

// A removable folded dressing, held under the right palm. No gameplay
// inventory or healing logic lives in the animation layer.
function dressing(){
  const shapes=[];
  function pad(color,w,h,d,x,y,z,r){
    const g=new RoundedBoxGeometry(w,h,d,2,r);
    g.translate(x,y,z);
    const tint=new Color(color),array=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<array.length;i+=3)tint.toArray(array,i);
    g.setAttribute('color',new Float32BufferAttribute(array,3));
    shapes.push(g);
  }
  pad(0xd1d3c7,.049,.089,.068,0,0,0,.006);
  pad(0x2e7376,.05,.051,.069,0,.005,0,.004);
  pad(0xffab3e,.041,.013,.066,0,-.043,0,.003);
  for(const side of [-1,1]){
    pad(0xf9f7eb,.006,.027,.0025,0,.005,side*.035,.0008);
    pad(0xf9f7eb,.017,.008,.0025,0,.005,side*.0351,.0008);
    pad(0xf9f7eb,.002,.028,.009,side*.026,.005,0,.0007);
    pad(0xf9f7eb,.002,.009,.027,side*.0261,.005,0,.0007);
  }
  const mesh=new Mesh(mergeGeometries(shapes),new MeshStandardMaterial({vertexColors:true,roughness:.91}));
  for(const geometry of shapes)geometry.dispose();
  mesh.name='Dressing';mesh.rotation.z=-38*RAD;
  mesh.position.set(.052,-.095,.004).applyQuaternion(mesh.quaternion);
  return mesh;
}

export function equipDressing(hand){
  let mesh;
  function update(pose){
    const t=pose.name==='Heal'?pose.phase:0;
    if(!(t>.074&&t<.961)){
      if(mesh)mesh.visible=false;
      return;
    }
    if(!mesh){mesh=dressing();hand.add(mesh)}
    mesh.visible=true;
    const size=ease(.074,.146,t)*(1-ease(.884,.961,t));
    const press=ease(.228,.356,t)*(1-ease(.754,.824,t));
    mesh.scale.set((1-.22*press)*size,size,size);
  }
  function dispose(){
    if(!mesh)return;
    mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();mesh=null;
  }
  return {update,dispose};
}
