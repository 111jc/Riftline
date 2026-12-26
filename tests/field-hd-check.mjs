// Hardware-independent coverage for the six geometry levels.
// No browser or DOM is needed for geometry / visibility / collision checks.
import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {createField} from '../src/field.js';

for(const id of [0,1]){
  const scene=new Scene(),field=createField(scene,id,undefined,1);
  const count=field.boxes.length;
  const target=new Vector3(...(id?[14,1,37]:[-17,1,42]));
  const data=[];
  function inspect(q){
    assert.equal(field.quality,q);
    assert.equal(field.boxes.length,count,'visual quality must not mutate navigation');
    let triangles=0,draws=0;
    field.root.traverseVisible(m=>{
      if(!m.isMesh)return;
      const {index,attributes}=m.geometry;
      assert(attributes.position.array.every(v=>Number.isFinite(v)),m.name+' finite positions');
      const n=attributes.position.count;
      assert(!index||index.array.every(v=>v<n),m.name+' indexed bounds');
      if(m.isInstancedMesh&&m.count===0)return;
      draws++;
      triangles+=(index?index.count:n)/3*(m.isInstancedMesh?m.count:1);
    });
    for(let level=2;level<=5;level++)assert.equal(!!field.root.getObjectByName('Field detail '+level),level<=q);
    assert.equal(field.root.getObjectByName('Terrain · ridge').visible,q<4);
    return {quality:q,draws,triangles};
  }
  for(let q=0;q<6;q++){
    await field.setQuality(q);
    data.push(inspect(q));
    if(q>1)assert(data[q].triangles>data[q-1].triangles);
  }
  const ruined=field.blast(target,6.3,250);
  assert(ruined>8);
  const dead=field.boxes.filter(b=>b.dead);
  const dir=new Vector3(0,0,-1),origin=target.clone();origin.z+=5;
  const dist=field.ray(origin,dir,20)?.dist??Infinity;
  const revision=field.revision;
  for(const q of [0,5,2,4,1,5,1]){
    await field.setQuality(q);field.update(.016,2);
    inspect(q);
    assert(dead.every(b=>b.dead&&b.spans===null),'destroyed supports cannot come back');
    assert(field.boxes.every(b=>!b.spans||b.spans.every(s=>s.level<=q)),'discarded geometry is released');
    assert.equal(field.revision,revision);
    assert.equal(field.ray(origin,dir,20)?.dist??Infinity,dist,'breach visibility is stable');
  }
  field.dispose();assert.equal(scene.children.length,0);
  console.log(field.name,'broken',ruined,'all levels verified');console.table(data);
}

