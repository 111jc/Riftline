import {Group} from 'three';
import {createMeshBuilder,randomSequence} from './field-mesh.js';
import {upgrades,fittings} from './field-retrofit.js';
import {topography} from './field-horizon.js';
import {plantDetail} from './field-equipment.js';
import {groundClutter} from './field-debris.js';
import {horizon} from './field-zone-kit.js';
import {frostDetails} from './field-frost.js';
import {fortDetails} from './field-fort.js';
import {dockDetails} from './field-drydock.js';
import {forgeDetails} from './field-forge.js';

const builders={2:upgrades,3:fittings,4:topography,5:ctx=>{plantDetail(ctx);groundClutter(ctx);}};
function localDetails(ctx,level) {
  if(level===2&&ctx.zone!==3)upgrades(ctx);
  if(level===3)fittings(ctx);
  if(level===4)horizon(ctx,true);
  if(ctx.zone===2)frostDetails(ctx,level);
  if(ctx.zone===3)fortDetails(ctx,level);
  if(ctx.zone===4)dockDetails(ctx,level);
  if(ctx.zone===5)forgeDetails(ctx,level);
}
export function createLayers(ctx,surfaces) {
  const state=surfaces.detail;
  const groups=new Map();
  let ready=surfaces.ready;
  function clearAbove(q) {
    let removed=false;
    for(const [level,root] of groups)if(level>q){
      ctx.root.remove(root);
      root.traverse(o=>{
        o.geometry?.dispose();
        if(o.isInstancedMesh)o.dispose();
        if(o.userData.ownMaterial)o.material?.dispose();
      });
      root.clear();groups.delete(level);removed=true;
    }
    if(removed){
      for(const b of ctx.physics.boxes)if(b.spans)b.spans=b.spans.filter(s=>s.level<=q);
    }
  }
  function setQuality(q) {
    q=Math.max(0,Math.min(5,Number(q)|0));
    if(q===state.q)return ready;
    const prev=state.q;
    state.oceanQuality?.(q,prev);
    ctx.root.getObjectByName('Terrain · ridge').visible=q<4;
    clearAbove(q);
    ready=Promise.all([surfaces.ready,state.load(q)]);
    if(q>=2||prev>=2)for(const m of state.changing){
      m.dispose();m.needsUpdate=true;
    }
    for(let level=2;level<=q;level++){
      if(!builders[level]||groups.has(level))continue;
      const group=new Group();group.name='Field detail '+level;
      const g=createMeshBuilder(surfaces.atlas.rects,level);
      const random=randomSequence(381172+level*286+ctx.id);
      const build=ctx.zone>=2?localDetails:builders[level];
      build({...ctx,root:group,g,rng:random,surfaces},level);
      g.finish(group,surfaces.materials);
      groups.set(level,group);ctx.root.add(group);
    }
    return ready;
  }
  return {setQuality,get ready(){return ready;},get quality(){return state.q;},
    dispose(){clearAbove(1);state.close();}};
}

