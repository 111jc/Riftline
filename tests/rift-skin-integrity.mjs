// Read-only in-memory structural regression for the operator's visible clothing.
// Usage: node tests/rift-skin-integrity.mjs [--full]
// This does not render, alter collision geometry, or write any output files.
import assert from 'node:assert/strict';
import * as T from 'three';
import {createOperator} from '../src/op-actor.js';
import {setOperatorQuality} from '../src/op-quality.js';
import {createEnemy} from '../src/op-enemy.js';

const scene=new T.Scene();
const V=()=>new T.Vector3();
function components(g){
  const count=g.attributes.position.count, parent=new Int32Array(count);
  for(let i=0;i<count;i++)parent[i]=i;
  const find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i};
  const join=(i,j)=>{const a=find(i),b=find(j);if(a!==b)parent[b]=a};
  const ix=g.index.array;
  for(let i=0;i<ix.length;i+=3){join(ix[i],ix[i+1]);join(ix[i],ix[i+2])}
  const map=new Map(),p=g.attributes.position;
  const component=i=>{const id=find(i);if(!map.has(id))map.set(id,{verts:[],tris:[],min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]});return map.get(id)};
  for(let i=0;i<count;i++){
    const c=component(i);c.verts.push(i);
    [p.getX(i),p.getY(i),p.getZ(i)].forEach((v,k)=>{c.min[k]=Math.min(c.min[k],v);c.max[k]=Math.max(c.max[k],v)});
  }
  for(let i=0;i<ix.length;i+=3)component(ix[i]).tris.push([ix[i],ix[i+1],ix[i+2]]);
  return [...map.values()];
}
function buildEdges(tris){
  const edges=new Map();
  for(const [a,b,c] of tris)for(const [x,y] of [[a,b],[b,c],[c,a]]){
    const i=Math.min(x,y),j=Math.max(x,y),key=i+':'+j;
    if(!edges.has(key))edges.set(key,{i,j,n:0});
    edges.get(key).n++;
  }
  return [...edges.values()];
}
function lookupWeights(g,bones,i){
  const idx=g.attributes.skinIndex,w=g.attributes.skinWeight;
  return [0,1,2,3].map(k=>[bones[idx.getComponent(i,k)]?.name,w.getComponent(i,k)]).filter(([,v])=>v>.001);
}
function rayCoverage(tris,pointMap,centre,normal,directions=32){
  const ray=new T.Ray(),x=V().set(1,0,0).addScaledVector(normal,-normal.x).normalize();
  if(x.lengthSq()<.5)x.set(0,0,1).addScaledVector(normal,-normal.z).normalize();
  const z=V().crossVectors(normal,x),tmp=V();
  let hit=0,min=Infinity,max=-Infinity;
  for(let k=0;k<directions;k++){
    const a=2*Math.PI*k/directions;
    ray.set(centre,V().copy(x).multiplyScalar(Math.cos(a)).addScaledVector(z,Math.sin(a)));
    let nearest=Infinity;
    for(const t of tris){
      if(ray.intersectTriangle(pointMap.get(t[0]),pointMap.get(t[1]),pointMap.get(t[2]),false,tmp)){
        const d=tmp.distanceTo(centre);if(d>.025)nearest=Math.min(nearest,d);
      }
    }
    if(Number.isFinite(nearest)&&nearest<.45){hit++;min=Math.min(min,nearest);max=Math.max(max,nearest)}
  }
  return {hit,outOf:directions,min,max};
}
function trianglesInBand(c,p,lo,hi){
  return c.tris.filter(t=>Math.min(...t.map(i=>p.getY(i)))<=hi&&Math.max(...t.map(i=>p.getY(i)))>=lo);
}
function regionMixed(g,bones,atBone,predicate){
  let eligible=0,mixed=0;
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    if(!predicate(p.getX(i),p.getY(i),p.getZ(i)))continue;
    const ws=lookupWeights(g,bones,i);
    if(!ws.some(([name])=>name===atBone))continue;
    eligible++;if(ws.length>1)mixed++;
  }
  return {eligible,mixed};
}
function checkRegions(g,bones,all,coarse=false){
  const regions=g.userData.softSkinRegions;
  assert.ok(Array.isArray(regions),'missing softSkinRegions audit metadata');
  const p=g.attributes.position, result={},has=name=>bones.some(b=>b.name===name);
  const elbow=s=>has('elbowBlend'+s)?[['upper'+s,'elbowBlend'+s],['elbowBlend'+s,'lower'+s]]:[['upper'+s,'lower'+s]];
  const knee=s=>has('kneeBlend'+s)?[['leg'+s,'kneeBlend'+s],['kneeBlend'+s,'shin'+s]]:[['leg'+s,'shin'+s]];
  for(const [name,pairs,minimumSpan] of [
    ['torso',[['hip','abdomen'],['abdomen','body']],.45],
    ['sleeveL',[['body','upperL'],...elbow('L')],.50],
    ['sleeveR',[['body','upperR'],...elbow('R')],.50],
    ['trouserL',knee('L'),.66],
    ['trouserR',knee('R'),.66]
  ]){
    const r=regions.find(r=>r.name===name);
    assert.ok(r&&Number.isInteger(r.first)&&r.count>=24&&r.first>=0&&r.first+r.count<=p.count,'invalid named region '+name);
    const c=all.find(c=>c.verts.includes(r.first));
    assert.ok(c&&(name.startsWith('sleeve')?Math.hypot(...c.max.map((v,i)=>v-c.min[i])):c.max[1]-c.min[1])>=minimumSpan,'region lacks appropriate longitudinal span '+name);
    const connected=new Set(c.verts);
    const pairHits=pairs.map(()=>0);
    for(let i=r.first;i<r.first+r.count;i++){
      assert.ok(connected.has(i),'separate rigid geometry inside '+name);
      const ws=lookupWeights(g,bones,i);
      for(let k=0;k<pairs.length;k++)if(pairs[k].every(j=>ws.some(([b])=>b===j)))pairHits[k]++;
    }
    assert.ok(pairHits.every(n=>n>=(coarse?4:8)),'insufficient two-joint transition in '+name+' '+pairHits);
    result[name]={first:r.first,count:r.count,pairHits};
  }
  return result;
}
const poses=[
 ['stand',{}],['left',{lean:-1}],['right',{lean:1}],['left-crouch',{lean:-1,crouch:1}],['right-crouch',{lean:1,crouch:1}],
 ['crouch',{crouch:1}],['prone-half',{prone:.5}],['prone',{prone:1}],['climb',{climb:.5}],
 ['fall-quarter',{death:.25}],['fall-half',{death:.5}],['fall-end',{death:1}],
 ['lean-movement',{lean:1,speed:.74,forward:.65,strafe:.75}],
 ['walk-trajectory',{speed:.36,forward:1}],['run-trajectory',{speed:.95,forward:1}],['lateral-trajectory',{speed:.62,strafe:1}],
 ['turn-hit',{hit:1,strafe:1,speed:.8}]
];
// Independently evaluate real visible skinned vertex positions, not the
// production support estimate. A complete 60fps collapse follows moving gaits.
function enemyContactRegression(){
  const bodyNames=new Set(['hip','abdomen','body','head','upperL','upperR','lowerL','lowerR',
    'legL','legR','shinL','shinR','bootL','bootR']);
  const dt=1/60, rate=1.56, all=[], point=V();
  for(let actor=0;actor<3;actor++)for(const [quality,coarse] of [[0,false],[2,false],[4,false],[0,true]]){
    setOperatorQuality(quality);
    for(const [motion,vx,vz] of [['walk',0,-2.1],['run',0,-4.85],['lateral',2.75,0]]){
      const op=createEnemy(scene,actor,actor%2),root=op.root,mesh=root.getObjectByProperty('isSkinnedMesh',true);
      try{
        const camera=new T.PerspectiveCamera(72,1.8,.01,200);
        camera.position.z=coarse?95:2;mesh.onBeforeRender(null,scene,camera);
        const geometry=mesh.geometry,bones=mesh.skeleton.bones,ids=[];
        for(let i=0;i<geometry.attributes.position.count;i++){
          const ws=lookupWeights(geometry,bones,i);
          if(ws.length&&ws.every(([name])=>bodyNames.has(name)))ids.push(i);
        }
        const track=bones.filter(b=>bodyNames.has(b.name));
        root.rotation.y=.42+actor*.38;
        for(let i=0;i<65;i++){root.position.x+=vx*dt;root.position.z+=vz*dt;op.update(dt,{time:i*dt,speed:Math.hypot(vx,vz)/5})}
        const at=()=>{root.updateMatrixWorld(true);return track.map(b=>b.getWorldPosition(V()))};
        const origin=root.position.clone();let previous=at(),firstJump=0,maxStep=0,lowest=Infinity,last=null,totalMs=0;
        const frameCount=Math.ceil(1/(dt*rate));
        for(let i=1;i<=frameCount+8;i++){
          const death=Math.min(1,i*dt*rate),t=performance.now();
          op.update(dt,{time:1+i*dt,death});
          totalMs+=performance.now()-t;
          assert.ok(root.position.distanceTo(origin)<1e-8,'visual floor correction relocated the authoritative root');
          const now=at();let jump=0,minY=Infinity,near=0;
          for(let n=0;n<now.length;n++)jump=Math.max(jump,now[n].distanceTo(previous[n]));
          for(const j of ids){const y=mesh.getVertexPosition(j,point).y;minY=Math.min(minY,y);if(Math.abs(y)<.015)near++}
          if(i===1)firstJump=jump;
          maxStep=Math.max(maxStep,jump);lowest=Math.min(lowest,minY);previous=now;
          if(death===1)last={minY,near};
        }
        const row={actor,quality,coarse,motion,firstJumpMm:Math.round(firstJump*1e3),
          maxStepMm:Math.round(maxStep*1e3),lowestMm:Math.round(lowest*1e3),
          terminalMm:+(last.minY*1e3).toFixed(2),terminalContactVertices:last.near,
          updateMeanMs:+(totalMs/(frameCount+8)).toFixed(3)};
        console.log(JSON.stringify(row));all.push(row);
        assert.ok(firstJump<.080,'death onset still teleports more than 80mm '+JSON.stringify(row));
        assert.ok(maxStep<.11,'collapse has a single-frame body jump over 110mm '+JSON.stringify(row));
        assert.ok(lowest>-.025,'collapse visible body penetrates more than 25mm '+JSON.stringify(row));
        assert.ok(Math.abs(last.minY-.004)<.002&&last.near>=4,'terminal body is not supported near the ground '+JSON.stringify(row));
      }finally{op.dispose()}
    }
  }
  setOperatorQuality(1);
  assert.equal(scene.children.length,0);
  console.log('PASS: '+all.length+' real 60fps death sequences and held poses');
}
if(process.argv.includes('--enemy-contact')){enemyContactRegression();process.exit(0)}

const isEnemy=process.argv.includes('--enemy');
const enemyPoses=[
  ['stand',{}],['walk',{speed:.45,forward:1}],['run',{speed:.95,forward:1}],['side',{speed:.62,strafe:1}],
  ['stagger',{hit:1,stagger:1}],['fall-begin',{death:.1}],['fall-quarter',{death:.25}],
  ['fall-half',{death:.5}],['fall-three-quarter',{death:.75}],['fall-near-end',{death:.9}],['fall-end',{death:1}]
];
const variants=isEnemy?Array.from({length:3},(_,actor)=>[[actor,0],[actor,2],[actor,4],[actor,0,true]]).flat():process.argv.includes('--full')?Array.from({length:6},(_,actor)=>[0,2,4].map(q=>[actor,q])).flat():[[0,0],[0,2],[0,4],[1,0],[2,0],[5,0]];
let failed=0;
for(const [actorId,quality,coarse=false] of variants){
  setOperatorQuality(quality);
  const op=isEnemy?createEnemy(scene,actorId,actorId%2):createOperator(scene,{actor:actorId,suit:actorId,head:0,vest:0});
  try{
    const mesh=op.root.getObjectByProperty('isSkinnedMesh',true);
    if(coarse){const camera=new T.PerspectiveCamera(72,1.8,.01,200);camera.position.z=95;mesh.onBeforeRender(null,scene,camera)}
    const g=mesh.geometry,bones=mesh.skeleton.bones;
    const p=g.attributes.position,w=g.attributes.skinWeight,skin=g.attributes.skinIndex;
    let totalMixed=0;const all=components(g);
    for(let i=0;i<p.count;i++){
      let sum=0;
      for(let k=0;k<4;k++){const ww=w.getComponent(i,k),id=skin.getComponent(i,k);assert.ok(Number.isFinite(ww)&&ww>=0&&ww<=1&&id>=0&&id<bones.length,'invalid skin value '+i);sum+=ww;}
      assert.ok(Math.abs(sum-1)<2e-5,'weights do not sum to one at '+i);
      if(lookupWeights(g,bones,i).length>1)totalMixed++;
    }
    const waist=all.filter(c=>c.min[1]<=.91&&c.max[1]>=1.40&&c.min[0]<-.12&&c.max[0]>.12&&c.max[2]-c.min[2]>.16)
      .sort((a,b)=>b.verts.length-a.verts.length)[0];
    const base={actor:actorId,quality,coarse,type:isEnemy?'enemy':'operator',vertexCount:p.count,totalMixed,componentCount:all.length,
      candidates:all.filter(c=>c.max[1]>=.95&&c.min[1]<=1.15).map(c=>({n:c.verts.length,lo:+c.min[1].toFixed(3),hi:+c.max[1].toFixed(3)})).sort((a,b)=>b.n-a.n).slice(0,6)};
    assert.ok(waist,'no single continuous indexed cloth shell spans pelvis through chest: '+JSON.stringify(base));
    const weights=new Map();
    let waistMixed=0,zoneMixed=0,zoneTotal=0;
    for(const i of waist.verts){
      const ws=lookupWeights(g,bones,i);for(const [b] of ws)weights.set(b,(weights.get(b)||0)+1);
      if(ws.length>1)waistMixed++;
      if(p.getY(i)>.965&&p.getY(i)<1.215){zoneTotal++;if(ws.length>1)zoneMixed++}
    }
    assert.ok(zoneMixed>=(coarse?7:24)&&zoneMixed>=zoneTotal*.45,'waist transition does not contain enough soft/multi-bone vertices');
    assert.ok(['hip','abdomen','body'].every(k=>weights.has(k)),'hip/abdomen/body influences are missing on continuous waist');
    const regions=checkRegions(g,bones,all,coarse);
    const edges=buildEdges(waist.tris);
    const badEdges=edges.filter(e=>e.n!==2);
    assert.equal(badEdges.length,0,'waist primary shell has non-manifold/open edges');
    const rest=new Map(waist.verts.map(i=>[i,V().fromBufferAttribute(p,i)]));
    let bindCoverage=0;
    for(const y of [.92,.98,1.02,1.06,1.10,1.16,1.21]){
      const tris=trianglesInBand(waist,p,y-.015,y+.015);
      bindCoverage+=rayCoverage(tris,rest,V().set(0,y,0),V().set(0,1,0)).hit;
    }
    assert.equal(bindCoverage,7*32,'continuous shell does not enclose all 32 directions on all seven bind waist sections');
    const zoneEdges=edges.filter(e=>Math.min(p.getY(e.i),p.getY(e.j))>=.89&&Math.max(p.getY(e.i),p.getY(e.j))<=1.25)
      .map(e=>({...e,length:rest.get(e.i).distanceTo(rest.get(e.j))})).filter(e=>e.length>.003);
    const zoneTris=trianglesInBand(waist,p,.96,1.22),bandVerts=waist.verts.filter(i=>p.getY(i)>=.90&&p.getY(i)<=1.24);
    const report=[];
    for(const [name,state] of isEnemy?enemyPoses:poses){
      const replayState=isEnemy?{time:.344,...state}:{time:.344,display:false,aimPitch:0,lean:0,...state};
      if(state.speed&&('forward' in state||'strafe' in state)){
        const dt=1/60,velocity=state.speed*4.7,dir=V().set(state.strafe||0,0,-(state.forward||0)).normalize();
        op.root.position.set(0,0,0);
        op.update(.4,isEnemy?{time:0}:{time:0,lean:0});
        for(let frame=0;frame<28;frame++){
          op.root.position.addScaledVector(dir,velocity*dt);
          op.update(dt,{...replayState,time:.1+frame*dt});
        }
      }else op.update(0,replayState);
      op.root.updateMatrixWorld(true);
      const posed=new Map(waist.verts.map(i=>[i,mesh.localToWorld(mesh.getVertexPosition(i,V()))]));
      let stretchy=0,collapsed=0,maxStretch=0,minStretch=Infinity;
      for(const e of zoneEdges){
        const rat=posed.get(e.i).distanceTo(posed.get(e.j))/e.length;
        assert.ok(Number.isFinite(rat),'non-finite posed edge');
        maxStretch=Math.max(maxStretch,rat);minStretch=Math.min(minStretch,rat);
        if(rat>2.6)stretchy++;if(rat<.12)collapsed++;
      }
      const area=(map,t)=>V().subVectors(map.get(t[1]),map.get(t[0])).cross(V().subVectors(map.get(t[2]),map.get(t[0]))).length()*.5;
      const degenerate=zoneTris.filter(t=>area(rest,t)>1e-6&&area(posed,t)<area(rest,t)*.06).length;
      // Cross-section ray checks in the actually deformed shell, with plane
      // oriented to the bent centerline measured from nearby shell vertices.
      function centroid(y){
        // Balance samples around the full cross-section instead of taking a
        // nearest-vertex prefix that could favor one side at a higher LOD.
        const c=V(),sectors=24;
        for(let k=0;k<sectors;k++){
          const angle=2*Math.PI*k/sectors;
          let best=-1,cost=Infinity;
          for(const i of bandVerts){
            const a=Math.atan2(p.getZ(i),p.getX(i));
            const err=Math.abs(p.getY(i)-y)+.035*(1-Math.cos(a-angle));
            if(err<cost){cost=err;best=i}
          }
          c.add(posed.get(best));
        }
        return c.multiplyScalar(1/sectors);
      }
      let covered=0;const checks=3*16;
      for(const y of [.99,1.07,1.15]){
        const a=centroid(y-.047),c=centroid(y+.047),b=a.clone().lerp(c,.5),axis=c.clone().sub(a).normalize();
        // Include nearby anatomical triangles from earlier/later rings since
        // extreme bending shifts their world-plane intersection.
        covered+=rayCoverage(trianglesInBand(waist,p,y-.15,y+.15),posed,b,axis,16).hit;
      }
      report.push({name,min:+minStretch.toFixed(3),max:+maxStretch.toFixed(3),stretchy,collapsed,degenerate,covered,checks});
    }
    console.log(JSON.stringify({...base,waistVertices:waist.verts.length,waistMixed,zoneMixed,zoneTotal,regions,weights:Object.fromEntries(weights),bindCoverage,
      joints:{
        shoulders:['L','R'].map(s=>regionMixed(g,bones,'upper'+s,(x,y,z)=>y>1.36&&y<1.53&&Math.abs(x)>.14&&Math.abs(z)<.16)),
        elbows:['L','R'].map(s=>regionMixed(g,bones,'lower'+s,(x,y,z)=>y>1.08&&y<1.24&&Math.abs(x)>.13)),
        knees:['L','R'].map(s=>regionMixed(g,bones,'shin'+s,(x,y,z)=>y>.46&&y<.63))
      },poses:report}));
    assert.ok(report.every(x=>x.stretchy===0&&x.collapsed===0&&x.degenerate===0),'waist distortion greater than 2.6x edge stretch, below .12x compression, or below .06x triangle area ratio');
    assert.ok(report.every(x=>x.covered>=x.checks-2),'posed waist loses coverage in multiple radial directions');
  }catch(e){
    failed++;console.error('FAIL actor='+actorId+' q='+quality+' coarse='+coarse,e.message);
  }finally{op.dispose()}
}
setOperatorQuality(1);
assert.equal(scene.children.length,0,'leaked test actors');
assert.equal(failed,0,failed+' body/quality cases failed structural regression');
console.log('PASS: connected clothing, normalized smooth skinning, bind and posed coverage, pose deformation');

