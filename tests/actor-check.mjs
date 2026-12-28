import assert from 'node:assert/strict';
import * as T from 'three';
import {createArms,createEnemy,createLegs,createOperator,createZombie,setOperatorQuality} from '../src/operators.js';
import {actors,suits,heads,vests} from '../src/op-actors.js';
import {weapons} from '../src/op-weapons.js';

const scene=new T.Scene(),cam=new T.PerspectiveCamera(72,1.8,.01,220);
const bounds=obj=>{obj.updateMatrixWorld(true);return new T.Box3().setFromObject(obj,true)};
const seen=new Set();
function finite(object){
  object.updateMatrixWorld(true);
  object.traverse(node=>{
    assert.ok(node.matrixWorld.elements.every(Number.isFinite),node.name+' transform');
    const g=node.geometry;
    if(!g||seen.has(g.uuid))return;
    seen.add(g.uuid);
    for(const [key,attr] of Object.entries(g.attributes))assert.ok(attr.array.every(Number.isFinite),g.name+' '+key);
    if(g.index)assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
    if(node.isSkinnedMesh){
      const skin=g.attributes.skinIndex;
      assert.ok(skin.array.every(i=>i<node.skeleton.bones.length));
    }
  });
}
for(const choices of [actors,suits,vests,heads]){
  assert.equal(new Set(choices).size,choices.length);
  for(const choice of choices)assert.match(choice,/[\u3400-\u9fff]/);
}
const bodyBoxes=[];
for(let actor=0;actor<actors.length;actor++){
  const appearance={actor,suit:actor,head:0,vest:actor%5};
  const player=createOperator(scene,appearance);
  const {root}=player;
  assert.equal(root.name,actors[actor]);
  assert.equal(!!root.getObjectByName('Plate carrier'),appearance.vest>0);
  const b=bounds(root);
  assert.ok(b.min.y>-.01&&b.min.y<.01&&b.max.y>1.66&&b.max.y<2.02);
  bodyBoxes.push(+b.max.y.toFixed(3));
  for(let t=0;t<16;t++){
    root.rotation.y=t*Math.PI/8;
    player.update(1/60,{time:t/60,display:true});
    finite(root);
  }
  player.dispose();
}
// Cosmetic differences must not produce six different body sizes.
assert.ok(Math.max(...bodyBoxes)-Math.min(...bodyBoxes)<.055,'heights diverged '+bodyBoxes.join(' '));
for(let n=0;n<suits.length;n++){
  const appearance={actor:3,suit:n,head:n%heads.length,vest:n%vests.length};
  const player=createOperator(scene,appearance),legs=createLegs(scene,appearance),arms=createArms(scene,appearance);
  for(const item of [player,legs,arms]){
    const u=item.root.getObjectByProperty('isMesh',true).material.userData.gear;
    assert.equal(u.gearSuit.value,n);
    item.update(.016,{time:12.1,pitch:-1.4,display:false,aimPitch:.04,speed:.63,forward:1});
    finite(item.root);
    item.dispose();
  }
}
const player=createOperator(scene,{actor:2,head:5,vest:4,suit:7});
const viewer=createArms(scene,{actor:2,head:5,vest:4,suit:7});
for(const w of weapons){
  player.setWeapon(w.id,w.id%8);viewer.set(w.id,w.id%8);
  assert.equal(player.root.userData.weapon,w.id);
  assert.ok(player.root.getObjectByName(w.name));
  for(let i=0;i<76;i++){
    const state={time:i/60,aimPitch:Math.sin(i/43)*.44,display:i<35,shoot:i===37?1:0,recoil:i===37?1:0,
      reload:i>48?(i-48)/28:0,ads:i>37&&i<48?1:0,speed:.35};
    player.update(1/60,state);viewer.update(1/60,state);
    assert.ok(player.getMuzzle().toArray().every(Number.isFinite));
    assert.ok(viewer.muzzle.toArray().every(Number.isFinite));
    finite(player.root);finite(viewer.root);
  }
}
player.dispose();viewer.dispose();
for(let variant=0;variant<3;variant++){
  const enemy=createEnemy(scene,variant,0),friend=createEnemy(scene,variant,1);
  assert.equal(enemy.root.children[0].material.userData.gear.gearTeam.value,0);
  assert.equal(friend.root.children[0].material.userData.gear.gearTeam.value,1);
  assert.strictEqual(enemy.root.children[0].geometry,friend.root.children[0].geometry);
  enemy.dispose();friend.dispose();
}
const zHeights=[];
for(let type=0;type<3;type++){
  const z=createZombie(scene,type),mesh=z.root.children[0];
  const b=bounds(z.root);
  zHeights.push(+b.max.y.toFixed(3));
  assert.ok(Math.abs(b.max.y-[1.74,1.61,2.24][type])<.077);
  assert.equal(z.root.getObjectByName('weapon'),undefined);
  const start=z.getMuzzle().z;
  let approach=start;
  for(let i=0;i<60;i++){
    z.update(1/60,{time:i/60,attack:i/60});
    finite(z.root);approach=Math.min(approach,z.getMuzzle().z);
  }
  assert.ok(approach<start-.28,'bite needs a forward reach');
  for(const q of [0,1,2,3,4,5]){
    setOperatorQuality(q);
    cam.position.z=95;mesh.onBeforeRender(null,scene,cam);
    const far=mesh.geometry.index.count/3;
    finite(z.root);
    cam.position.z=2;mesh.onBeforeRender(null,scene,cam);
    const near=mesh.geometry.index.count/3;
    finite(z.root);
    assert.ok(far<3600&&near>far&&near<30000);
  }
  for(let i=0;i<=45;i++){
    z.update(1/60,{time:1+i/60,speed:.86,hit:i===0?1:0,death:i/45});
    finite(z.root);
  }
  const dead=bounds(z.root);
  assert.ok(dead.min.y<.06&&dead.min.y>-.12&&dead.max.y<.86);
  z.dispose();
}
assert.equal(scene.children.length,0);
setOperatorQuality(1);
console.log('Height ranges verified',bodyBoxes,zHeights);
console.log('All wardrobe categories, '+weapons.length+' weapons, both teams, infection attacks, LOD, skinning, poses and disposal passed.');
