// Node only. Exercise world damage, LOD switching and repeated mission
// lifetimes without allocating a browser or requiring WebGL.
import assert from 'node:assert/strict';
import * as T from 'three';
import {createField} from '../src/field.js';
import {createFleet,createProp,setFleetQuality} from '../src/fleet.js';
import {randomSequence} from '../src/field-mesh.js';
import {RoadReflection} from '../src/reflection.js';
import {Film} from '../src/film.js';
import {grades} from '../src/quality.js';

const finite=v=>assert(v.toArray().every(Number.isFinite),'non-finite position');
const factor=Number(process.argv[2]||2);
assert(Number.isSafeInteger(factor)&&factor>=1&&factor<=20);
const shotDir=new T.Vector3(0,0,-1),up=new T.Vector3(0,1,0);
const lengths={steps:0,casts:0,shots:0,explosions:0,broken:0,contacts:0,switches:0,disposed:0};

// Observe Three.js disposal signals, including shared resources. The observer
// retains no session objects and unregisters after the expected notification.
function tracker(){
  const names=[];
  const resources=new Map();
  const capture=(r,name)=>{
    if(!r||resources.has(r))return;
    const saved={name,count:0};
    saved.check=()=>saved.count++;
    resources.set(r,saved);r.addEventListener('dispose',saved.check);
  };
  function record(scene){
    scene.traverse(o=>{
      if(!o.isMesh)return;
      if(o.isInstancedMesh)capture(o,o.name+' instances');
      capture(o.geometry,o.name+' geometry');
      if(o.material?.map?.isCanvasTexture||o.name==='Ground contact')capture(o.material.map,o.name+' texture');
    });
  }
  function verify(){
    for(const [r,s] of resources){
      r.removeEventListener('dispose',s.check);
      if(s.count!==1)names.push([s.name,s.count]);
      lengths.disposed+=s.count;
    }
    resources.clear();
    assert.deepEqual(names,[],'missing or redundant release');
  }
  return {record,verify,capture};
}

function checkVisibility(g) {
  const renderer={
    target:null,shadowMap:{needsUpdate:true},draws:0,fail:1,
    setRenderTarget(v){this.target=v},getRenderTarget(){return this.target},
    clear(){},render(){if(++this.draws===this.fail)throw Error('render aborted')}
  };
  const film=new Film(grades[5],1,5);
  film.size(1280,720);
  for(const pass of [1,2,4,7]){
    renderer.fail=pass;renderer.draws=0;
    assert.throws(()=>film.draw(renderer,g,up),/render aborted/);
    assert.equal(renderer.target,null,'post-process target leaked on interrupted frame');
  }
  renderer.fail=-1;film.draw(renderer,g,up);
  assert.equal(renderer.target,null);
  const tracked=tracker();
  for(const r of [film.main,film.tmp,film.occlusion,...film.mips,film.blur,film.scatter,film.indirect,film.composite,film.quad.geometry])tracked.capture(r,'postprocess');
  film.dispose();tracked.verify();
  const mirror=new RoadReflection(g,.48,5);
  mirror.size(1280,720);
  const original=mirror.oldHook;
  renderer.fail=1;renderer.draws=0;
  assert.throws(()=>mirror.draw(renderer),/render aborted/);
  assert.equal(renderer.target,null);
  assert.equal(mirror.floor.visible,true);
  assert.equal(mirror.water.visible,true);
  assert.equal(g.legs.root.visible,true);
  assert.equal(renderer.shadowMap.needsUpdate,true);
  renderer.fail=-1;mirror.draw(renderer);
  assert.equal(renderer.draws,2,'aborted reflection was incorrectly throttled');
  mirror.water.visible=false;g.legs.root.visible=false;
  g.time+=1;mirror.draw(renderer);
  assert.equal(mirror.water.visible,false);assert.equal(g.legs.root.visible,false);
  mirror.water.visible=true;g.legs.root.visible=true;
  tracked.capture(mirror.rt,'mirror target');
  mirror.dispose();tracked.verify();
  assert.equal(mirror.floor.material.onBeforeCompile,original);
}

function checkBatches(field){
  field.root.traverse(o=>{
    if(!o.isInstancedMesh)return;
    assert(o.count>=0&&o.count<=o.instanceMatrix.count,o.name+' instance overflow');
    assert(o.instanceMatrix.array.every(Number.isFinite),o.name+' invalid matrix');
    if(o.instanceColor)assert(o.instanceColor.array.every(Number.isFinite));
  });
}
function assertMotion(fleet) {
  for(const car of fleet.cars){
    finite(car.pos);finite(car.muzzle);finite(car.velocity);
    for(const k of ['yaw','speed','attack','bank','rpm','wheelAngle','bounce','spring'])assert(Number.isFinite(car[k]),car.kind+' '+k);
    car.root.updateMatrixWorld(true);
    car.root.traverse(m=>assert(m.matrixWorld.elements.every(Number.isFinite),m.name+' invalid transform'));
  }
}

function destructionBurst(field){
  // No draw between detonations: exercises a much larger pending upload
  // queue than a normally rendered frame, including offscreen mesh batches.
  const indices=[];
  field.root.traverse(o=>{
    const idx=o.geometry?.index;
    if(idx?.usage===T.DynamicDrawUsage){
      idx.clearUpdateRanges();indices.push([idx,idx.array.slice()]);
    }
  });
  const initial=field.boxes.filter(b=>b.dead).length;
  for(let x=-69;x<70;x+=6)for(let z=-69;z<70;z+=6){
    field.blast(new T.Vector3(x,3,z),8.7,800);lengths.explosions++;
  }
  assert(field.boxes.filter(b=>b.dead).length>initial+350,'not enough breakable targets');
  let updated=0,ranges=0,largest=0;
  for(const [idx,before] of indices){
    const covered=new Uint8Array(idx.count);
    assert(idx.updateRanges.length<=24,'unbounded GPU update ranges');
    largest=Math.max(largest,idx.updateRanges.length);ranges+=idx.updateRanges.length;
    for(const r of idx.updateRanges){
      assert(r.start>=0&&r.count>0&&r.start+r.count<=idx.count);
      covered.fill(1,r.start,r.start+r.count);
    }
    for(let j=0;j<idx.count;j++)if(idx.array[j]!==before[j]){
      assert.equal(idx.array[j],0);assert(covered[j],'changed index escaped its upload window');updated++;
    }
  }
  assert(updated>50000,'stress pass did not change sufficient geometry');
  for(let i=0;i<180;i++)field.update(1/60,i/60);
  checkBatches(field);
  return {updated,ranges,largest};
}

async function mission(iteration,id){
  const rand=randomSequence(90979+iteration*31+id);
  const scene=new T.Scene();
  const fx=(p,n,k,num)=>{finite(p);finite(n);assert(Number.isFinite(num));lengths.contacts++};
  setFleetQuality(1);
  const field=createField(scene,id,fx,1),fleet=createFleet(scene,field);
  await field.ready;
  for(const type of ['supply','terminal','barrel','drone','grenade','c4','beacon']){
    const prop=createProp(type);prop.userData.update?.(0);scene.add(prop);
  }
  const tracked=tracker();tracked.record(scene);
  const g={scene,field,legs:{root:new T.Group()},camera:new T.PerspectiveCamera(70,16/9,.03,510),sun:new T.DirectionalLight(),time:1};
  g.camera.position.set(.95,1.67,28);g.camera.updateMatrixWorld(true);
  for(const car of fleet.cars){
    fleet.update(0,car,{forward:1,fire:true,yaw:0,pitch:0},fx);
    fleet.update(1/60,car,{forward:1,fire:true,yaw:0,pitch:0},fx);
    assertMotion(fleet);
  }
  const witness=field.boxes.length;
  const marker=new T.Vector3();
  let t=0;
  for(const [j,quality] of [0,1,2,3,4,5,1,5].entries()){
    setFleetQuality(quality);
    const dead=field.revision;
    await field.setQuality(quality);
    lengths.switches++;tracked.record(scene);
    assert.equal(field.revision,dead);assert.equal(field.boxes.length,witness);
    if(id===1&&j===5)checkVisibility(g);
    const c=fleet.cars[j%3];
    for(let k=0;k<132;k++) {
      const dt=k===11?0:k===61?.38:k===97?.001:1/60;
      const input={forward:k<108?1:-1,strafe:Math.sin(.53*t),yaw:Math.sin(t),pitch:.19*Math.sin(.42*t),ascend:k<80?1:-1,fire:true,brake:k%78>71};
      fleet.update(dt,c,input,fx);t+=dt;
      const target=field.boxes[Math.floor(rand()*witness)];
      marker.set((target.x0+target.x1)*.5,(target.y0+target.y1)*.5,target.z1+.27);
      const hit=field.ray(marker,shotDir,7);
      if(hit){
        finite(hit.point);finite(hit.normal);
        field.damage(hit,54,shotDir);lengths.shots++;
      }
      lengths.casts++;
      if(k%31===0){field.blast(marker,4.85,209);lengths.explosions++}
      const a=fleet.cars[(k+1)%3];
      const origin=a.pos.clone().add(new T.Vector3(0,1.24,6));
      const vh=fleet.ray(a,origin,shotDir,20);
      if(vh){finite(vh.normal);finite(vh.point)}
      lengths.casts++;
      field.update(Math.min(.066,dt),t);lengths.steps++;
      if(k%32===0){assertMotion(fleet);checkBatches(field)}
    }
  }
  const burst=destructionBurst(field);
  const allDead=field.boxes.filter(o=>o.dead);
  lengths.broken+=allDead.length;
  for(const q of [0,5,1]){
    setFleetQuality(q);await field.setQuality(q);
    tracked.record(scene);lengths.switches++;
    assert(allDead.every(o=>o.dead&&!o.spans),'a collapsed span revived after reconfiguration');
  }
  for(const car of fleet.cars)car.hp=0;
  for(let i=0;i<90;i++)fleet.update(1/60,null,{},fx);
  assertMotion(fleet);assert(fleet.cars.every(c=>c.dead));
  tracked.capture(fleet.cars[0].targets[0].material,'wreck material');
  fleet.dispose();field.dispose();fleet.dispose();field.dispose();
  scene.clear();tracked.verify();
  return {map:field.name,broken:allDead.length,...burst};
}

for(let i=0;i<factor;i++){
  for(const id of [0,1]){
    const row=await mission(i,id);
    await new Promise(resolve=>setImmediate(resolve));
    if(global.gc)global.gc();
    console.log('pass',i+1,row,'array buffers MiB',Math.round(process.memoryUsage().arrayBuffers/1048576));
  }
}
console.log('Field / fleet stability passed',lengths);

