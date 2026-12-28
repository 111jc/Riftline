import assert from 'node:assert/strict';
import {Vector3} from 'three';

const v=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const checked=new WeakSet();

// Check against the imported barrel rim vertices rather than assuming every
// firearm shoots through the centre of its sight. The M134 has six individual
// ports around the rotary shaft. Only the shaft should centre in ADS.
export function checkRotary(arms,spec,{ads=false,epsilon=1e-6}={}){
  assert.ok(spec.rotary&&spec.bores===6);
  const barrel=arms.root.getObjectByName('pump');
  assert.ok(barrel?.isMesh,'rotor mesh missing');
  arms.root.updateMatrixWorld(true);
  const centre=v(0,.001,-.896),radius=.035,step=Math.PI/3;
  const local=barrel.worldToLocal(arms.muzzle.clone());
  const offset=local.clone().sub(centre);
  const k=(Math.round(Math.atan2(offset.x,offset.y)/step)+6)%6;
  assert.ok(Math.abs(offset.z)<epsilon,'incorrect axial offset');
  assert.ok(Math.abs(offset.length()-radius)<epsilon,'incorrect aperture radius');
  const actual=v(Math.sin(k*step)*radius,Math.cos(k*step)*radius,0);
  assert.ok(offset.distanceTo(actual)<epsilon,'socket between apertures');
  const axis=centre.clone().applyMatrix4(barrel.matrixWorld);
  if(ads)assert.ok(Math.abs(axis.x)<epsilon,'rotary shaft off sight axis');
  const origin=centre.clone().applyMatrix4(arms.root.matrixWorld);
  assert.ok(origin.distanceTo(axis)<epsilon,'rotor wobble');
  const direction=v(0,0,-1).transformDirection(barrel.matrixWorld);
  assert.ok(Math.abs(arms.boreDir.length()-1)<epsilon);
  assert.ok(direction.distanceTo(arms.boreDir)<epsilon,'gas jet not parallel to barrel');
  if(ads)assert.ok(direction.distanceTo(v(0,0,-1))<epsilon,'ADS not looking forward');
  if(!checked.has(barrel.geometry)){
    const a=barrel.geometry.attributes.position,p=v();
    for(let j=0;j<6;j++){
      const position=v(Math.sin(j*step)*radius,Math.cos(j*step)*radius,0).add(centre);
      let rim=0;
      for(let i=0;i<a.count;i++){
        p.fromBufferAttribute(a,i);
        if(Math.abs(p.z-position.z)<.00012&&Math.abs(p.distanceTo(position)-.008)<.0015)rim++;
      }
      assert.ok(rim>=5,'missing muzzle ring '+j);
    }
    checked.add(barrel.geometry);
  }
  return k;
}
