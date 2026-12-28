// CPU-only replay. Baseline is the previous one-metre occupancy stamp and
// six simultaneous four-neighbour floods on a dirty refresh frame. Timings
// exclude mesh updates, rendering, particle generation and level loading.
import {Scene,Vector3} from 'three';
import {createField} from '../src/field.js';
import {Footprint,PatrolGrid,PatrolScheduler} from '../src/navigation.js';
import assert from 'node:assert/strict';
function legacy(f,targets){
 const r=f.bound,s=r*2+1,n=s*s,wall=new Uint8Array(n);
 const index=(x,z)=>Math.max(0,Math.min(s-1,Math.round(x)+r))+Math.max(0,Math.min(s-1,Math.round(z)+r))*s;
 const routes=targets.map(p=>({p,cost:new Uint16Array(n),q:new Int32Array(n)}));
 return ()=>{
  wall.fill(0);
  for(const b of f.boxes)if(!b.dead&&b.y1>.43&&b.y0<1.77){
   const x0=Math.max(0,Math.ceil(b.x0+r-.35)),x1=Math.min(s-1,Math.floor(b.x1+r+.35));
   if(x1<x0)continue;
   for(let z=Math.max(0,Math.ceil(b.z0+r-.35)),end=Math.min(s-1,b.z1+r+.35);z<=end;z++)wall.fill(1,z*s+x0,z*s+x1+1);
  }
  for(let k=0;k<s;k++)wall[k]=wall[s*(s-1)+k]=wall[k*s]=wall[k*s+s-1]=1;
  for(const {p,cost,q} of routes){
   const goal=index(p.x,p.z);
   assert.equal(wall[goal],0);
   cost.fill(65535);cost[goal]=0;q[0]=goal;
   let tail=1;
   for(let i=0;i<tail;i++){
    const a=q[i],c=cost[a]+1;
    for(let j=0;j<4;j++){
     const b=a+(j===0?1:j===1?-1:j===2?s:-s);
     if(!wall[b]&&cost[b]>c){cost[b]=c;q[tail++]=b}
    }
   }
  }
 };
}
const ms=()=>performance.now();
const pct=(values,n)=>+values.slice().sort((a,b)=>a-b)[Math.ceil(values.length*n)-1].toFixed(4);
const records=[];
let totalBlasts=0,allFrames=0,repairs=0,rebuilds=0,preVisits=0,postVisits=0;
for(const map of [0,3,6,7]){
 const real=createField(new Scene(),map,()=>{},0);
 // Mutating only this wrapper's counter exercises revisions that have no
 // effect at foot height. Later pulses forward actual destruction records.
 const f={bound:real.bound,boxes:real.boxes,revision:0};
 const targets=[...real.sites,...real.teams[0].slice(0,3)].map(([x,z])=>new Vector3(x,0,z));
 const before=legacy(f,targets),init=ms(),foot=new Footprint(f);
 const routes=targets.map(()=>new PatrolGrid(f,foot)),schedule=new PatrolScheduler(routes);
 const load=ms()-init;Object.assign(schedule.targets,targets);
 const costCount=()=>routes.reduce((sum,g)=>sum+g.builds+g.repairs,0);
 function frame(){
  for(const r of routes)r.used=true;
  const last=costCount(),start=ms();
  schedule.update(1/60);
  const duration=ms()-start;
  assert.ok(costCount()-last<=1);
  return duration;
 }
 for(let i=0;i<20;i++){before();frame()}
 assert.equal(costCount(),6);
 const old=[],idle=[],burst=[],first=[];
 for(let i=0;i<120;i++){
  f.revision++;
  const t=ms();before();old.push(ms()-t);idle.push(frame());
 }
 assert.equal(costCount(),6,'stable occupancy must not run a flood');
 for(const r of routes)preVisits+=r.visited;
 const spots=f.boxes.filter(b=>!b.dead&&b.maxHp&&b.y0<.36&&b.y1>.48);
 const center=new Vector3();
 for(let i=0;i<48;i++){
  const box=spots[i*101%spots.length];
  center.set((box.x0+box.x1)/2,Math.min(1.04,(box.y0+box.y1)/2),(box.z0+box.z1)/2);
  const prev=real.revision;
  real.blast(center,3.65+(i%5)*.29,188+(i%4)*24);
  if(prev===real.revision)continue;
  f.revision+=real.revision-prev;totalBlasts++;
  for(let n=0;n<6;n++){
   const elapsed=frame();
   if(n===0)first.push(elapsed);
   burst.push(elapsed);allFrames++;
  }
  real.flushDamage();
 }
 for(let k=0;k<routes.length;k++){
  const r=routes[k],ref=new PatrolGrid(f);
  ref.update(targets[k],.5);
  assert.ok(r.cost.every((v,i)=>v===ref.cost[i]),'blast-repaired route mismatch');
  repairs+=r.repairs;rebuilds+=r.builds-1;postVisits+=r.visited;
 }
 records.push({map,loadMs:+load.toFixed(2),legacy95:pct(old,.95),unchanged95:pct(idle,.95),
  dirty95:pct(first,.95),blast50:pct(burst,.5),blast95:pct(burst,.95),blast99:pct(burst,.99),
  repairs:routes.reduce((n,g)=>n+g.repairs,0),full:routes.reduce((n,g)=>n+g.builds-1,0)});
 real.dispose();
}
console.table(records);
console.log({totalBlasts,allFrames,repairs,rebuilds,preVisits,postVisits});
assert.ok(totalBlasts>40&&repairs>0);

