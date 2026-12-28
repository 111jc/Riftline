import assert from 'node:assert/strict';
import * as T from 'three';
import {weapons,gunGeometry,createGun,weaponHelpers} from '../src/op-weapons.js';
import {weapons as inventory,tunedGun,normalize} from '../src/data.js';
import {familyOf,gunMode,displayOrder} from '../src/arsenal.js';
import {createArms} from '../src/op-arms.js';
import {setOperatorQuality} from '../src/op-quality.js';
import {expansion} from '../src/op-longarms-expansion.js';

const ids=Object.keys(expansion).map(Number);
assert.ok(ids.length>=12);
assert.equal(weapons.length,inventory.length);
const old=normalize({primary:29,secondary:3,skin:Array(30).fill(1),owned:[291,31],kits:Array(30).fill(2)});
assert.equal(old.primary,29);assert.equal(old.secondary,3);
assert.equal(old.skin[29],1);assert.equal(old.kits[29],2);
assert.equal(old.skin.length,inventory.length);assert.equal(old.kits.length,inventory.length);
assert.ok(old.skin.slice(30).every(i=>i===0)&&old.kits.slice(30).every(i=>i===0));
assert.equal(new Set(inventory.map(w=>w.name)).size,inventory.length);
assert.equal(inventory.filter(w=>displayOrder.includes(familyOf(w))).length,inventory.length);
assert.equal(familyOf(inventory[35]),6);assert.equal(familyOf(inventory[36]),2);
assert.equal(gunMode(inventory[38],{}),'泵动');
const mm=x=>x*.001;
const stage=new T.Scene(),rig=createArms(stage),forward=new T.Vector3(0,0,-1);
const prototype=new T.MeshBasicMaterial({side:T.DoubleSide});
let shots=0,peak=0;
const summary=[];
for(const id of ids){
  const s=weapons[id],w=inventory[id],tris=[];
  assert.equal(s.id,id);assert.equal(s.name,w.name);assert.equal(s.proto,w.base);
  assert.equal(s.capacity,w.mag);
  for(let m=0;m<3;m++){
    const p=tunedGun(id,m);
    for(const key of ['damage','rpm','mag','stock','reload','zoom','range','spread','kick','move'])assert.ok(p[key]>0&&Number.isFinite(p[key]),s.name+' '+key);
  }
  const inscription=weaponHelpers.label(id);
  assert.ok(inscription>=64&&inscription<=127&&inscription!==117);
  const col=inscription%4,row=Math.floor(inscription%64/4);
  for(let tier=0;tier<3;tier++){
    const parts=gunGeometry(id,tier),meshes=[];
    assert.ok(parts.body&&parts.mag&&parts.bolt);
    assert.equal(!!parts.pump,id===38||id===39);
    assert.ok(parts.optic?.index?.count>18,s.name+' missing independent sight housing');
    let signed=false,n=0;
    for(const [key,g] of Object.entries(parts)){
      for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite),s.name+' '+key);
      assert.ok(g.index.array.every(k=>k<g.attributes.position.count));
      n+=g.index.count/3;
      const uv=g.attributes.uv,stamp=g.attributes.gear;
      for(let j=0;!signed&&j<uv.count;j++){
        if(stamp.getZ(j)!==10)continue;
        if(Math.floor(uv.getX(j)*4)===col&&Math.floor(uv.getY(j)*16)===row)signed=true;
      }
      meshes.push(new T.Mesh(g,prototype));
    }
    assert.ok(signed,s.name+' missing engraved ID');
    assert.ok(Math.abs(parts.body.boundingBox.min.z*1000-s.muzzle)<2.1,s.name+' bore');
    assert.ok(n<60000,s.name+' detail budget');
    tris.push(n);peak=Math.max(peak,n);
    if(s.scope!=='marksman'){
      for(const [x,y] of [[0,0],[0,.19],[0,-.19],[-.19,0],[.19,0]]){
        const eye=new T.Vector3(mm(s.radius*x),mm(s.sight+s.radius*y),mm(s.adsZ));
        const ray=new T.Raycaster(eye,forward,.005,1.91);
        assert.equal(ray.intersectObjects(meshes,false).length,0,s.name+' sight is obstructed');
        shots++;
      }
    }
  }
  assert.ok(tris[0]<tris[1]&&tris[1]<tris[2],s.name+' detail change');
  summary.push([w.name,w.type,...tris]);
  rig.set(id,id%8);
  const receiver=rig.root.getObjectByName(s.name);
  const rearSight=receiver.getObjectByName('optic');
  assert.equal(rearSight.parent,w.base===5?receiver.getObjectByName('bolt'):receiver,s.name+' sight parent');
  for(const quality of [0,1,2,3,4,5,1,5]){
    setOperatorQuality(quality);
    rig.update(0,{ads:1,ammo:w.mag,time:8});
    rig.root.updateMatrixWorld(true);
    assert.ok(Math.abs(rig.muzzle.x)<1e-6);
    rig.update(.026,{recoil:1,ammo:w.mag-1});
    for(const reload of [0,.13,.27,.32,.4,.53,.64,.72,.8,1]){
      rig.update(1/60,{reload,ammo:0,stock:w.stock});
      rig.root.updateMatrixWorld(true);
      rig.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
      if(reload===.4&&id===39)assert.ok(rig.root.getObjectByName('pump').rotation.x<-1);
      if(id===33){
        const mag=receiver.getObjectByName('mag'),spent=receiver.getObjectByName('Spent magazine');
        const center=mag.geometry.boundingBox.getCenter(new T.Vector3());
        const delta=center.clone().applyMatrix4(mag.matrix).sub(center);
        if(reload===.32)assert.ok(mag.visible&&delta.y<-.084&&delta.z<-.075,'helix leaves the socket forward');
        if(reload===.4)assert.ok(!mag.visible&&spent.visible&&spent.position.y<-.1&&spent.position.z<0,
          'spent helix must keep falling while the fresh one is hidden');
        if(reload===.53)assert.ok(mag.visible&&delta.y<-.08&&delta.z<0,'fresh helix approaches from the front');
        if(reload===.64)assert.ok(!spent.visible&&mag.visible&&delta.length()<.001,'helix seated');
      }
    }
  }
  const model=createGun(id);
  assert.equal(model.getObjectByName('mag').visible,id!==38);
  model.userData.dispose();
}
rig.dispose();prototype.dispose();
assert.equal(stage.children.length,0);
setOperatorQuality(1);
console.table(summary);console.log(ids.length+' additions, '+shots+' sight lines, six live presets, three kits and legacy equipment migration passed. Peak triangles: '+peak);
