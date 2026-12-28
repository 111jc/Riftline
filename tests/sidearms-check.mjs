import * as T from 'three';
import assert from 'node:assert/strict';
import {weapons,gunGeometry,createGun} from '../src/op-weapons.js';
const max=Number(process.argv[2]||14);
for(const tier of [0,1,2]){
 for(let id=6;id<=max;id++){
  const spec=weapons[id];
  const start=performance.now();
  const parts=gunGeometry(id,tier);
  const model=new T.Group(),bounds=new T.Box3();
  assert(parts.body&&parts.mag&&parts.bolt);
  assert.ok(parts.optic?.index?.count>18,spec.name+' missing removable optic');
  if(tier===0){
    const fitted=createGun(id);
    const moving=[6,8,9].includes(id);
    const sight=fitted.getObjectByName('optic');
    assert.equal(sight.parent,moving?fitted.getObjectByName('bolt'):fitted,spec.name+' sight motion');
    const z=sight.getWorldPosition(new T.Vector3()).z;
    fitted.getObjectByName('bolt').position.z+=.029;
    const travel=sight.getWorldPosition(new T.Vector3()).z-z;
    assert.ok(Math.abs(travel-(moving?.029:0))<1e-6,spec.name+' slide alignment');
    fitted.userData.dispose();
  }
  let vertices=0,tris=0;
  for(const [key,geom] of Object.entries(parts)){
    const attr=geom.attributes;
    for(const [name,x] of Object.entries(attr)){
      assert(x.array.every(Number.isFinite),id+' '+key+' bad '+name);
      assert.equal(x.count,attr.position.count);
    }
    assert(geom.index.array.every(i=>i<attr.position.count));
    bounds.union(geom.boundingBox);
    vertices+=attr.position.count;tris+=geom.index.count/3;
    const o=new T.Mesh(geom,new T.MeshBasicMaterial({side:T.DoubleSide}));
    o.name=key;model.add(o);
  }
  model.updateMatrixWorld(true);
  const cast=new T.Raycaster();
  let open=0,n=0;
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
    const y=spec.sight*.001;
    cast.set(new T.Vector3(0,y,spec.adsZ*.001),new T.Vector3(i*spec.radius*.31,j*spec.radius*.31,spec.lens-spec.adsZ).normalize());
    const hits=cast.intersectObject(model);
    if(i===0&&j===0)assert.equal(hits.length,0,id+' '+spec.name+' sight blocked at '+hits[0]?.object.name);
    if(!hits.length)open++;n++;
  }
  const z0=bounds.min.z*1000,z1=bounds.max.z*1000;
  assert(Math.abs(z0-spec.muzzle)<5.5,id+' nose at '+z0+' vs '+spec.muzzle);
  assert(open>=15,id+' '+open+' clear rays');
  console.log(tier,spec.name,'V',vertices,'T',tris,'center',open+'/'+n,'width',Math.round(z1-z0),'ms',Math.round(performance.now()-start));
  model.children.forEach(o=>o.material.dispose());
 }
}

