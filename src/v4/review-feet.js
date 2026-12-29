import {Vector3} from 'three';

// Read the rendered skinned sole, not the ankle transform. V4's bind-space
// +X is the operator's left. Separate the two end regions at the arch and
// exclude the upper boot, tongue and laces. Report signed millimetres to the
// training field's reference plane, leaving contact judgement to the reviewer.
const bins=new WeakMap(),point=new Vector3();
function classify(geometry){
  if(bins.has(geometry))return bins.get(geometry);
  const groups=[[],[],[],[]],a=geometry.attributes.position;
  for(let i=0;i<a.count;i++){
    if(a.getY(i)>.016)continue;
    const z=a.getZ(i);
    if(z>.012&&z<.096)continue;
    const side=a.getX(i)>0?0:2;
    groups[side+(z>=.096?1:0)].push(i);
  }
  bins.set(geometry,groups);return groups;
}
export function soleDistances(model,height){
  const boots=model.rig.body.getObjectByName('Boots');
  if(!boots?.visible||!boots.isSkinnedMesh)return null;
  return classify(boots.geometry).map(ids=>{
    let low=Infinity;
    for(let j=0;j<ids.length;j++){
      boots.getVertexPosition(ids[j],point).applyMatrix4(boots.matrixWorld);
      if(point.y<low)low=point.y;
    }
    return Number.isFinite(low)?Math.round((low-height)*1000):null;
  });
}
