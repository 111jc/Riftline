import assert from 'node:assert/strict';
import * as T from 'three';
import {weapons,gunGeometry} from '../src/op-weapons.js';
import {normalizeAttachments} from '../src/attachments.js';
import {floorplateSeat} from '../src/op-accessories.js';

const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
const xaxis=new T.Vector3(1,0,0);
let builds=0,inspected=0;
for(const spec of weapons){
  if(['drum','pump','tubeLoad'].includes(spec.action))continue;
  for(const tier of [0,1,2])for(const code of [1,2,3]){
    const parts=normalizeAttachments(spec,[0,0,0,code,0]);
    if(!parts[3])continue;
    const {mag,magFittings}=gunGeometry(spec.id,tier,parts);
    const seat=floorplateSeat(mag);
    const label=spec.name+' LOD '+tier+' mag '+code;
    assert.ok(Object.values(seat).every(Number.isFinite),label);
    if(spec.id===43){
      assert.ok(seat.d>59&&seat.d<68&&seat.w>36,label);
      assert.ok(Math.abs(seat.pitch-Math.atan(Math.tan(.304)*[1,1.287,1,.783][code]))<.001,label);
    }
    // Probe each end of the heel from below. The new cap has to reach
    // into the magazine on both sides even with a diagonal floorplate.
    const body=new T.Mesh(mag,mat),cap=new T.Mesh(magFittings,mat);
    const up=new T.Vector3(0,1,0).applyAxisAngle(xaxis,seat.pitch);
    for(const offset of [39,90].includes(spec.id)?[0]:[-.37,0,.37]){
      const start=new T.Vector3(0,-.046,seat.d*.001*offset).applyAxisAngle(xaxis,seat.pitch);
      start.add(new T.Vector3(seat.x,seat.y,seat.z).multiplyScalar(.001));
      const ray=new T.Raycaster(start,up,0,.08);
      const base=ray.intersectObject(body,false)[0];
      const hits=ray.intersectObject(cap,false);
      assert.ok(base&&hits.length,label+' at '+offset);
      assert.ok(hits[0].distance<base.distance&&hits.at(-1).distance>base.distance+.001,label+' gap at '+offset);
      inspected++;
    }
    if(code!==2)mag.dispose();
    magFittings.dispose();
    builds++;
  }
}
// Drum inserts attach to the circular cover, not the protruding axle.
for(const spec of weapons.filter(s=>s.action==='drum')){
  for(const tier of [0,1,2])for(const code of [1,2,3]){
    const parts=normalizeAttachments(spec,[0,0,0,code,0]);
    if(!parts[3])continue;
    const {mag,magFittings}=gunGeometry(spec.id,tier,parts);
    const body=new T.Mesh(mag,mat),cap=new T.Mesh(magFittings,mat);
    const sizes={27:[-147.5,83.5,99.5],82:[-126,72,68],91:[-147,69.2,79.5]}[spec.id];
    const axleX=!!sizes,scale=Math.sqrt([1,1.287,1,.783][code]);
    const center=mag.boundingBox.getCenter(new T.Vector3());
    center.y=-.055+((axleX?sizes[0]*.001:spec.magY*.001)+.055)*scale;
    const radius=(axleX?sizes[1]*.00085:.0671)*scale;
    for(const side of [-1,1])for(let sector=0;sector<12;sector++){
      const axis=new T.Vector3(axleX?side:0,0,axleX?0:side);
      const phase=(sector+.087)*Math.PI/6;
      const start=center.clone().addScaledVector(axis,.096);
      start.y+=Math.cos(phase)*radius;
      start[axleX?'z':'x']+=Math.sin(phase)*radius*(axleX?sizes[2]/sizes[1]:1);
      const ray=new T.Raycaster(start,axis.negate(),0,.091);
      const base=ray.intersectObject(body,false)[0];
      const hits=ray.intersectObject(cap,false);
      const label=spec.name+' LOD '+tier+' drum '+code+' sector '+sector;
      assert.ok(base&&hits.length>=2,label);
      assert.ok(hits.at(-1).distance>base.distance,label+' ring gap');
      inspected++;
    }
    if(code!==2)mag.dispose();
    magFittings.dispose();
    builds++;
  }
}
mat.dispose();
console.log({builds,inspected});
