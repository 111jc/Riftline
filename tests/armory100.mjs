import assert from 'node:assert/strict';
import * as T from 'three';
import {weapons as catalog,normalize,tunedGun} from '../src/data.js';
import {familyOf,displayOrder} from '../src/arsenal.js';
import {weapons,createGun,gunGeometry,weaponHelpers} from '../src/op-weapons.js';
import {setOperatorQuality} from '../src/op-quality.js';
import {createArms} from '../src/op-arms.js';
import {checkRotary} from './op-bore-check.mjs';
import {applyAttachments,attachmentOptions,normalizeAttachments,attachmentSlots} from '../src/attachments.js';

assert.equal(catalog.length,164);
assert.equal(weapons.length,catalog.length);
assert.equal(new Set(catalog.map(w=>w.name)).size,catalog.length);
assert.equal(displayOrder.flatMap(group=>catalog.filter(w=>familyOf(w)===group)).length,catalog.length);
assert.equal(attachmentSlots.length,5);
const noParts=[0,0,0,0,0];
const standard=normalize({primary:41,secondary:7,skin:Array(42).fill(3),owned:[413,73,997]});
assert.equal(standard.parts.length,catalog.length);
for(const row of standard.parts)assert.deepEqual(row,noParts);
assert.equal(standard.skin[41],3);
assert.equal(standard.skin[7],3);
assert.equal(standard.primary,41);
assert.equal(standard.secondary,7);
const small=process.argv.includes('--small');
const blocked=[],errors=[],counts={variants:0,combinations:0,visuals:0,rayCount:0,full:0,maxTriangles:0,defaultMax:0};
function finite(obj,n){
  obj.updateMatrixWorld(true);
  obj.traverse(o=>{
    assert.ok(o.matrixWorld.elements.every(Number.isFinite),'transform '+n);
    if(!o.geometry)return;
    const p=o.geometry.attributes.position;
    assert.ok(p.count>0&&p.array.every(Number.isFinite),'positions '+n+' '+o.name);
    assert.ok(o.geometry.attributes.normal.array.every(Number.isFinite),'normal '+n);
    assert.ok(o.geometry.index.array.every(j=>j<p.count),'indices '+n);
  });
}
function planes(g){
  let n=0;g.traverse(m=>{n+=(m.geometry?.index?.count??0)/3;});return n;
}
const scene=new T.Scene(),rig=createArms(scene),forward=new T.Vector3(0,0,-1);
for(const w of catalog){
  const i=w.id,s=weapons[i];
  assert.equal(s.name,w.name,'catalogue order '+i);assert.equal(w.base,s.proto);
  assert.ok(w.pitch>0&&s.capacity===w.mag);
  const options=attachmentSlots.map((_,k)=>attachmentOptions(w,k).filter(a=>!a.disabled).map(a=>a.id));
  if(options.every(o=>o.length>1))counts.full++;
  assert.deepEqual(normalizeAttachments(w,[NaN,-1,undefined,99,1.2]),noParts);
  for(let k=0;k<5;k++){
    assert.deepEqual(attachmentOptions(w,k),attachmentOptions(s,k),'slot rules '+w.name+' slot '+k);
  }
  const variants=options.reduce((sets,choices)=>sets.flatMap(v=>choices.map(k=>[...v,k])),[[]]);
  counts.combinations+=variants.length;
  for(const parts of variants){
    const v=applyAttachments(w,parts);
    assert.deepEqual(parts,v.attachments);
    assert.ok(v.mag>0&&Number.isInteger(v.mag));
    assert.ok(v.velocity>120&&v.velocity<1300&&v.penetration>0&&v.penetration<=1);
    assert.ok(v.adsSpeed>.51&&v.adsSpeed<1.7);
    for(const k of ['kick','spread','range','move','damage','rpm','reload','zoom'])assert.ok(Number.isFinite(v[k])&&v[k]>0,k+' '+w.name);
    assert.equal(v.magnified,!!(parts[4]>=3||!parts[4]&&w.base===2));
    if(parts[0]===1)assert.equal(v.quiet,true);
    if(parts[3]===1)assert.ok(v.mag>w.mag);
    if(parts[3]===3)assert.ok(v.mag<w.mag);
  }
  for(const tier of small?[0]:[0,1,2]){
    const stock=gunGeometry(i,tier);
    const n=Object.values(stock).reduce((t,g)=>t+g.index.count/3,0);
    if(tier===0)counts.defaultMax=Math.max(counts.defaultMax,n);
    counts.maxTriangles=Math.max(counts.maxTriangles,n);
    assert.ok(n<75000&&n>1500,'budget '+i);
    for(const [key,g] of Object.entries(stock)){
      assert.ok(g.attributes.position.array.every(Number.isFinite),'positions '+i+' '+key);
      assert.ok(g.attributes.normal.array.every(Number.isFinite),'normals '+i);
      assert.ok(g.attributes.uv.array.every(Number.isFinite),'UVs '+i);
    }
    if(i>=42){
      const brand=weaponHelpers.label(i),col=brand%4,row=Math.floor((brand-64)/4);
      assert.ok(Object.values(stock).some(g=>{
        const {gear,uv}=g.attributes;
        for(let j=0;j<gear.count;j++)if(gear.getZ(j)===10&&Math.floor(uv.getX(j)*4)===col&&Math.floor(uv.getY(j)*16)===row)return true;
        return false;
      }),'Missing brand '+i);
    }
  }
  const codes=[noParts,...options[4].slice(1).map(j=>normalizeAttachments(w,[1+(j%3),1+((j+1)%3),1+((j+2)%3),1+j%3,j]))];
  if(!small)for(let k=0;k<4;k++)for(const n of options[k].slice(1)){
    const p=noParts.slice();p[k]=n;codes.push(p);
  }
  for(const parts of codes){
    const tuned=tunedGun(i,1,parts);
    const gun=createGun(i,i%8,parts);
    const label=w.name+' '+parts.join('/');
    finite(gun,label);
    counts.visuals++;
    assert.deepEqual(gun.userData.attachments,parts);
    if(parts[0])assert.ok(gun.userData.muzzle<s.muzzle-15,label+' muzzle');
    if(parts[1])assert.ok(gun.getObjectByName('frameFittings')||gun.getObjectByName('pumpFittings'),label+' foregrip');
    if(parts[2])assert.ok(gun.getObjectByName('frameFittings'),label+' stock');
    if(parts[3])assert.ok(gun.getObjectByName('magFittings')||gun.getObjectByName('frameFittings'),label+' mag');
    if(parts[4])assert.ok(gun.getObjectByName('optic'),label+' optic');
    if(!parts.some(Boolean)||parts[4]){
      rig.set(i,i%8,parts);
      rig.update(0,{time:1,ads:1,ammo:tuned.mag,stock:tuned.stock});
      rig.root.updateMatrixWorld(true);counts.variants++;
      assert.equal(rig.root.visible,!tuned.magnified,label+' scope transition');
      if(s.rotary)checkRotary(rig,s,{ads:true,epsilon:.00001});
      else assert.ok(Math.abs(rig.muzzle.x)<.00001,'centering '+label);
      if(!tuned.magnified){
        for(const offset of [[0,0],[.002,0],[-.002,0],[0,.002],[0,-.002]]){
          const ray=new T.Raycaster(new T.Vector3(...offset,0),forward,.012,2);
          const hit=ray.intersectObject(rig.root,true).find(h=>h.object.visible&&h.object.name!=='Illuminated reflex collimator');
          if(hit)blocked.push([w.name,parts,offset,hit.object.name,hit.distance]);
          counts.rayCount++;
        }
      }
      for(const reload of [.14,.32,.427,.703,.79,.9,1]){
        rig.update(.016,{time:1+reload,reload,ammo:0,stock:tuned.stock});
        rig.root.updateMatrixWorld(true);
        assert.ok(rig.muzzle.toArray().every(Number.isFinite),label+' animated muzzle');
        if(s.rotary)checkRotary(rig,s);
        rig.root.traverse(obj=>assert.ok(obj.matrixWorld.elements.every(Number.isFinite),label+' pose'));
      }
    }
    gun.userData.dispose();
  }
  if(!small&&(i%8===0||[7,42,43,44,59,84,91,98,99].includes(i))){
    const opts=[2,2,3,1,3],gun=createGun(i,4,opts),tri=[];
    rig.set(i,3,opts);
    for(const level of [0,3,5,1]){
      setOperatorQuality(level);rig.update(.02,{reload:.52});tri.push(planes(gun));
      finite(gun,'live '+w.name);finite(rig.root,'hands '+w.name);
    }
    assert.ok(tri[0]===tri[3]&&tri[0]<tri[1]&&tri[1]<tri[2],w.name+' LOD '+tri);
    gun.userData.dispose();
  }
}
rig.dispose();assert.equal(scene.children.length,0);
console.log(JSON.stringify(counts));
if(blocked.length)console.log(JSON.stringify(blocked.slice(0,24)));
assert.ok(counts.full>=65,'long-arm compatibility');
assert.equal(blocked.length,0,'scope centre clipped');
console.log('Armoury, profile migration, optics, loadout changes and rendering consistency passed.');
