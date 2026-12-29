import assert from 'node:assert/strict';
import * as T from 'three';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const variantDir=process.argv[2] ? pathToFileURL(resolve(process.argv[2])+'/') : new URL('../src/',import.meta.url);
const {createZombie}=await import(new URL('op-zombie.js',variantDir));
const {infectedPattern}=await import(new URL('op-zombie-body.js',variantDir));
const scene=new T.Scene(),dt=1/60,v=new T.Vector3(),R=180/Math.PI;
const joints=['hip','body','head','legL','legR','shinL','shinR','bootL','bootR','upperL','upperR','lowerL','lowerR','handL','handR','jaw'];
function snap(m){
 m.root.updateMatrixWorld(true);
 const mesh=m.root.children.find(x=>x.isSkinnedMesh);
 return Object.fromEntries(mesh.skeleton.bones.filter(b=>joints.includes(b.name)).map(b=>[
  b.name,{point:b.getWorldPosition(new T.Vector3()).sub(m.root.position),q:b.quaternion.clone().normalize()}
 ]));
}
function jump(a,b){
 const rows=Object.keys(a).map(n=>({joint:n,distance:a[n].point.distanceTo(b[n].point),rotation:a[n].q.angleTo(b[n].q)*R}));
 return {distance:Math.max(...rows.map(x=>x.distance)),rotation:Math.max(...rows.map(x=>x.rotation))};
}
function onset(variant,phase,target){
 const m=createZombie(scene,variant);try{
 for(let i=0;i<phase;i++){
  m.root.position.z-=1.4*dt;m.update(dt,{time:i*dt,speed:.39,travel:1.4*dt});
 }
 const before=snap(m);
 m.update(dt,{time:phase*dt,speed:.39,travel:0,...target});
 return jump(before,snap(m));
 }finally{m.dispose()}
}
function minimum(m){
 m.root.updateMatrixWorld(true);
 const mesh=m.root.children.find(x=>x.isSkinnedMesh),a=mesh.geometry.getAttribute('position');let y=Infinity;
 for(let i=0;i<a.count;i++)y=Math.min(y,mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld).y-m.root.position.y);
 return y;
}
let fails=0;
function check(label,fn){
 try{fn();console.log('PASS '+label)}catch(e){fails++;console.error('FAIL '+label+' :: '+e.message)}
}
check('small action onsets preserve previous visible pose across all variants',()=>{
 const rows=[];
 for(let variant=0;variant<3;variant++)for(const phase of [41,55,69])for(const [kind,target] of [['down',{death:.001}],['action',{attack:.016}]])
  rows.push({variant,phase,kind,...onset(variant,phase,target)});
 const summary=[0,1,2].map(variant=>{const g=rows.filter(x=>x.variant===variant);return {
   variant,maxCm:+(100*Math.max(...g.map(x=>x.distance))).toFixed(2),maxDeg:+Math.max(...g.map(x=>x.rotation)).toFixed(2)
 };});
 console.log(JSON.stringify(summary));
 assert(rows.every(x=>x.distance<=.03&&x.rotation<=5),'Transition start displaced >3cm or rotated >5°');
});
check('down animation remains grounded on flat visual fixture',()=>{
 const rows=[];
 for(let variant=0;variant<3;variant++)for(let detail=0;detail<4;detail++){
  const m=createZombie(scene,variant);try{
   m.root.children.find(x=>x.isSkinnedMesh).geometry=infectedPattern(variant,detail).geometry;
   for(let k=0;k<=42;k++){
    const d=k/42;m.update(dt,{time:k*dt,death:d,speed:0,travel:0});
    const y=minimum(m);rows.push({variant,detail,d,minY:y});
   }
  }finally{m.dispose()}
 }
 const summary=[0,1,2].map(variant=>{const g=rows.filter(x=>x.variant===variant);return{
   variant,minCm:+(Math.min(...g.map(x=>x.minY))*100).toFixed(2),maxCm:+(Math.max(...g.filter(x=>x.d>.1).map(x=>x.minY))*100).toFixed(2)
 };});
 console.log(JSON.stringify(summary));
 assert(rows.every(x=>x.minY>=-.015)&&(rows.filter(x=>x.d>.1).every(x=>x.minY<=.025)),
   'Visible surface penetrates >15mm or hovers >25mm on flat fixture');
});
check('full down clip across three entry phases has bounded visual increments and stable settle',()=>{
 const rows=[];
 for(let variant=0;variant<3;variant++)for(const phase of [41,55,69]){
  const m=createZombie(scene,variant);try{
   for(let i=0;i<phase;i++){
    m.root.position.z-=1.4*dt;m.update(dt,{time:i*dt,speed:.39,travel:1.4*dt});
   }
   let prior=snap(m),times=[];
   for(let k=0;k<=42;k++){
    const now=performance.now();
    m.update(dt,{time:(phase+k)*dt,death:Math.max(.001,k/42),speed:.39,travel:0});
    times.push(performance.now()-now);
    const current=snap(m);rows.push({variant,phase,k,...jump(prior,current)});
    prior=current;
   }
   m.update(dt,{time:(phase+43)*dt,death:1,speed:.39,travel:0});
   const settle=jump(prior,snap(m));assert(settle.distance<1e-5&&settle.rotation<1e-3,'Settled pose changed');
  }finally{m.dispose()}
 }
 console.log(JSON.stringify([0,1,2].map(variant=>{const g=rows.filter(x=>x.variant===variant);return{
   variant,maxCm:+(100*Math.max(...g.map(x=>x.distance))).toFixed(2),maxDeg:+Math.max(...g.map(x=>x.rotation)).toFixed(2)
 }})));
 // Explicit down motion differs from ordinary gait: distal extremities can
 // move rapidly, but must not teleport when the animation enters the clip.
 assert(rows.every(x=>x.distance<=.15&&x.rotation<=12),'Full visual clip has an excessive frame-to-frame discontinuity');
});
check('all 3 variants x 4 LODs have stable skeleton and valid continuous skin regions',()=>{
 const results=[];
 for(let type=0;type<3;type++){
  const base=infectedPattern(type,0).nodes;
  for(let detail=0;detail<4;detail++){
   const {geometry:g,nodes}=infectedPattern(type,detail);
   assert.deepEqual(nodes,base,'inconsistent LOD skeleton');
   const w=g.getAttribute('skinWeight'),j=g.getAttribute('skinIndex');
   let mixed=0;for(let i=0;i<w.count;i++){
    const weights=[w.getX(i),w.getY(i),w.getZ(i),w.getW(i)],indices=[j.getX(i),j.getY(i),j.getZ(i),j.getW(i)];
    assert(weights.every(x=>Number.isFinite(x)&&x>=0));assert(Math.abs(weights.reduce((a,b)=>a+b,0)-1)<1e-4);
    assert(indices.every(x=>Number.isInteger(x)&&x>=0&&x<nodes.length));
    if(weights[0]>1e-4&&weights[1]>1e-4)mixed++;
   }
   const regions=g.userData.softSkinRegions??[];
   results.push({type,detail,vertices:w.count,mixed,regions:regions.map(x=>x.name)});
  }
 }
 console.log(JSON.stringify(results));
 assert(results.every(x=>x.mixed>0&&['infectedTorso','infectedLegL','infectedLegR','infectedArmL','infectedArmR'].every(n=>x.regions.includes(n))),
  'Missing continuous soft-body shells');
});
console.log(fails?'FAIL '+fails+' infected visual checks':'PASS all infected visual checks');
process.exitCode=fails?1:0;
