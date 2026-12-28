import {streetScans} from './field-scans.js';
import {city} from './field-city.js';
import {jungle} from './field-jungle.js';
import {Group} from 'three';
import {FIELD_LAYOUT} from './field-layout.js';
import {createMeshBuilder,randomSequence} from './field-mesh.js';
import {buildPhysics} from './field-physics.js';
import {makeSurfaces,makeGround,makeOcean,terrainAt} from './field-surface.js';
import {createDestruction} from './field-break.js';
import {createBuildings} from './field-buildings.js';
import {quarry,port} from './field-areas.js';
import {landscape} from './field-landscape.js';
import {machines} from './field-machinery.js';
import {street} from './field-street.js';
import {coast} from './field-port.js';
import {createLayers} from './field-layers.js';
import {frostBase} from './field-frost.js';
import {amberFort} from './field-fort.js';
import {drydock} from './field-drydock.js';
import {forge} from './field-forge.js';
import {horizon,markSites} from './field-zone-kit.js';

export {FIELD_LAYOUT};
export {prepareFieldTextures} from './field-surface.js';

export function createField(scene,id=0,fx=()=>{},quality=1) {
  const zone=Number.isInteger(id)&&FIELD_LAYOUT[id]?id:0;
  const layout=FIELD_LAYOUT[zone],root=new Group();
  id=layout.theme==='port'?1:0;
  root.name=layout.name;scene.add(root);
  const surfaces=makeSurfaces(id,zone);
  const physics=buildPhysics(layout.bound,(x,z)=>terrainAt(zone,x,z),zone===6?.04:-1.25);
  const g=createMeshBuilder(surfaces.atlas.rects);
  const ctx={id,zone,surfaces,layout,physics,g,root,rng:randomSequence(6482+zone),interior:[],animate:[],paths:[]};
  ctx.detailInfo={buildings:[],crates:[],barriers:[],containers:[],gantries:[]};
  Object.assign(ctx,createBuildings(ctx));
  if(zone<2){
    if(id)port(ctx);else quarry(ctx);
    machines(ctx);
    if(id)coast(ctx);
    street(ctx);
    landscape(ctx);
  }else{
    if(zone===2)frostBase(ctx);
    if(zone===3)amberFort(ctx);
    if(zone===4)drydock(ctx);
    if(zone===5)forge(ctx);
    if(zone===6)jungle(ctx);
    if(zone===7)city(ctx);
    markSites(ctx);horizon(ctx);
  }
  streetScans(ctx);
  const mask=makeGround(root,id,surfaces,physics.boxes,ctx.interior,zone);
  if(id)ctx.animate.push(makeOcean(root,surfaces.bank,surfaces.detail,layout.bound+1.8));
  g.finish(root,surfaces.materials);
  const fracture=createDestruction(root,physics,fx,surfaces.atlas,surfaces.bank.sandy_gravel_02);
  const layers=createLayers(ctx,surfaces);
  layers.setQuality(quality);
  let disposed=false;
  return {
    ...layout,root,boxes:physics.boxes,ray:physics.ray,paths:ctx.paths,
    get ready(){return layers.ready;},
    get quality(){return layers.quality;},
    setQuality(q){
      const before=layers.quality;
      const ready=layers.setQuality(q);
      if(before!==layers.quality)fracture.refresh();
      return ready;
    },
    move:physics.move,floor:physics.floor,ceiling:physics.ceiling,queryXZ:physics.queryXZ,
    damage:fracture.damage,blast:fracture.blast,
    setDestruction:fracture.setDestruction,saveDamage:fracture.saveDamage,loadDamage:fracture.loadDamage,
    flushDamage:fracture.flush,
    get destruction(){return fracture.config;},
    get revision(){return fracture.revision;},
    update(dt,t){
      fracture.update(dt);
      for(const fn of ctx.animate)fn(t,dt);
    },
    dispose(){
      if(disposed)return;
      disposed=true;
      scene.remove(root);
      layers.dispose();fracture.dispose();
      const materials=new Set(Object.values(surfaces.materials));
      root.traverse(o=>{
        o.geometry?.dispose();
        if(o.material)materials.add(o.material);
        if(o.isInstancedMesh)o.dispose();
      });
      const maps=new Set([surfaces.atlas.texture]);
      for(const t of surfaces.zoneTextures||[])maps.add(t);
      for(const m of materials){
        if(m.map?.isCanvasTexture)maps.add(m.map);
        m.dispose();
      }
      for(const t of maps)t.dispose();
      mask.dispose();root.clear();
    }
  };
}

