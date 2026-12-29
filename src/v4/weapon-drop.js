// Cosmetic last-held weapon for NPC / replica deaths only. The authored
// Down clip remains unarmed on the inspection stage. Reuse the same draw
// and its lease: no loot object, collision body or game event.
import {Box3,Matrix4,Quaternion,Vector3,Euler} from 'three';
import {clamp,ease} from './motion-ik.js';

const centre=new Vector3(),half=new Vector3(),axis=new Vector3(),sample=new Vector3();
const matrix=new Matrix4(),inverse=new Matrix4(),box=new Box3(),temp=new Box3(),e=new Euler();
const supports=[-.94,-.48,0,.48,.94];

function localBounds(m,out){
  const gun=m.root;
  gun.updateWorldMatrix(true,true);
  inverse.copy(gun.matrixWorld).invert();
  out.makeEmpty();
  gun.traverseVisible(mesh=>{
    if(!mesh.isMesh)return;
    const geometry=mesh.geometry;
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    matrix.multiplyMatrices(inverse,mesh.matrixWorld);
    temp.copy(geometry.boundingBox).applyMatrix4(matrix);
    // A rotated cylinder or hinge has a loose box after a basis change.
    // Only those moving pieces need a one-off X extent check for landing.
    const a=matrix.elements;
    if(Math.abs(a[4])+Math.abs(a[8])>1e-6){
      const attr=geometry.attributes.position;
      let lo=Infinity,hi=-Infinity;
      for(let i=0;i<attr.count;i++){
        const x=attr.getX(i)*a[0]+attr.getY(i)*a[4]+attr.getZ(i)*a[8]+a[12];
        lo=Math.min(lo,x);hi=Math.max(hi,x);
      }
      temp.min.x=lo;temp.max.x=hi;
    }
    out.union(temp);
  });
  if(out.isEmpty())out.setFromCenterAndSize(centre.setScalar(0),half.set(.06,.14,.46));
}
function ground(rig,at,drop){
  if(!at)return 0;
  const owner=rig.root,c=Math.cos(owner.rotation.y),s=Math.sin(owner.rotation.y);
  let top=-.43;
  for(const z of supports){
    sample.set(0,0,z*drop.half.z).applyQuaternion(drop.endQ).add(drop.end);
    const x=owner.position.x-c*sample.x-s*sample.z,y=owner.position.z+s*sample.x-c*sample.z;
    const floor=at(x,y,owner.position.y+.16);
    if(Number.isFinite(floor))top=Math.max(top,Math.min(.16,floor-owner.position.y));
  }
  return top;
}

export function releaseWeapon(rig,m,at){
  const gun=m.root;
  if(m.reload>0){
    const spent=gun.getObjectByName('Spent magazine');
    if(spent)spent.visible=false;
    if(m.gun.mag.position.lengthSq()>.003)m.gun.mag.visible=false;
    if(m.gun.loader)m.gun.loader.visible=false;
  }
  localBounds(m,box);
  const d={center:box.getCenter(new Vector3()),half:box.getSize(new Vector3()).multiplyScalar(.5),
    startQ:gun.quaternion.clone(),endQ:new Quaternion(),end:new Vector3(),phase:-1};
  d.start=d.center.clone().applyQuaternion(d.startQ).add(gun.position);
  const side=d.start.x>.08?1:-1;
  d.endQ.setFromEuler(e.set(0,Math.PI+side*(.81+.06*(rig.entry.index%4)),side*Math.PI/2,'YXZ'));
  d.end.set(side*(.41+.095*d.half.z),0,.61+.29*d.half.z);
  d.ground=ground(rig,at,d)+.004;
  d.end.y=d.ground+d.half.x;
  d.height=Math.max(0,d.start.y-d.end.y);
  d.flight=Math.sqrt(2*d.height/9.81);
  return d;
}

export function settleWeapon(d,gun,phase){
  if(d.phase===phase)return;
  d.phase=phase;gun.visible=true;
  const t=clamp((phase-.027)/.943);
  const flight=Math.min(t/.826,1),bounce=clamp((t-.826)/.174);
  const turn=ease(0,1,flight);
  gun.quaternion.copy(d.startQ).slerp(d.endQ,turn);
  const seconds=d.flight*flight;
  const y=d.start.y-.5*9.81*seconds*seconds;
  const hop=Math.sin(Math.PI*bounce);
  const k=flight*.88+(.12*flight)*(1-(1-bounce)**2);
  centre.copy(d.start).lerp(d.end,k);
  // Track the lowest corner of the current oriented bounds through the
  // tumble. With a quarter roll at rest its height is exact in X.
  axis.set(0,1,0).applyQuaternion(invert.copy(gun.quaternion).invert());
  const radius=Math.abs(axis.x)*d.half.x+Math.abs(axis.y)*d.half.y+Math.abs(axis.z)*d.half.z;
  const floor=d.ground+radius;
  centre.y=Math.max(y,floor)+hop*Math.min(.024,.023*d.height);
  if(t===1)centre.copy(d.end);
  gun.position.copy(centre).sub(sample.copy(d.center).applyQuaternion(gun.quaternion));
}
const invert=new Quaternion();
