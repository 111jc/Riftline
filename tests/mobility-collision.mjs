// Node-only world regression. Test the full-size movement cylinder against
// every ground-level object using real approach steps and empty starts.
import {Scene,Vector3} from 'three';
import {createField,FIELD_LAYOUT} from '../src/field.js';
import {hullSpan,hullRay} from '../src/field-hulls.js';
const picks=process.argv.slice(2).map(Number);
const counters={objects:0,contacts:0,steps:0,grid:0,shots:0};
const round=a=>+a.toFixed(4);
function inspect(f,map){
 const R=.309,H=1.82,dir=new Vector3(),o=new Vector3(),p=new Vector3();
 const hulls=f.boxes.filter(b=>b.hull);
 const issues=[];
 function clear(x,y,z,r){
  for(const b of near){
   const a=b.hull||b;
   if(b.dead||a.y0>=y+H-.002||a.y1<=y+.003||
      Math.max(0,a.x0-x,x-a.x1)**2+Math.max(0,a.z0-z,z-a.z1)**2>=r*r)continue;
   if(b.hull){
    const span=hullSpan(a,x,z,r);
    if(!span||span.hi<=y+.003||span.lo>=y+H-.003)continue;
   }
   return b;
  }
  return null;
 }
 const near=[];
 for(const box of f.boxes){
  const b=box.hull||box;
  if(b.y1<.38||b.y0>1.82||box.dead)continue;
  const x0=(b.x0+b.x1)/2,z0=(b.z0+b.z1)/2;
  counters.objects++;
  near.length=0;
  for(const v of f.boxes){
   const q=v.hull||v;
   if(q.x0<=b.x1+1.75&&q.x1>=b.x0-1.75&&q.z0<=b.z1+1.75&&q.z1>=b.z0-1.75)near.push(v);
  }
  for(let i=0;i<4;i++){
   const dx=[-1,1,0,0][i],dz=[0,0,-1,1][i];
   const width=dx?b.x1-b.x0:b.z1-b.z0;
   const start=width*.5+.92;
   p.set(x0-dx*start,0,z0-dz*start);
   if(Math.max(Math.abs(p.x),Math.abs(p.z))>f.bound-.5||clear(p.x,0,p.z,R))continue;
   const length=start+.15,distance=.116;
   let j=0;
   for(;j<length/distance;j++){
    const x=p.x,z=p.z;
    f.move(p,dx*distance,dz*distance,R,H,.43);
    const y=f.floor(p.x,p.z,p.y+.026,.298);
    p.y=Math.max(y,p.y-.067);
    counters.steps++;
    const hit=clear(p.x,p.y,p.z,.285);
    if(hit){issues.push(['entered',box.id,hit.id,p.toArray().map(round)]);break}
    if(Math.abs(p.x-x)+Math.abs(p.z-z)<.00001){counters.contacts++;break}
   }
  }
 }
 // Independently compare downward rays against vertical samples, and
 // ensure every near-surface rendered triangle is a hittable one.
 for(const b of hulls){
  const h=b.hull;
  for(let u=1;u<10;u++)for(let v=1;v<10;v++){
   const x=h.x0+(h.x1-h.x0)*(u+.117)/10,z=h.z0+(h.z1-h.z0)*(v+.217)/10;
   const span=hullSpan(h,x,z,0);
   const y=h.y1+.1;
   const hit=hullRay(h,x,y,z,0,-1,0,500);
   counters.grid++;
   if(!span&&!hit)continue;
   if(!hit||!span||Math.abs(y-hit.at-span.hi)>.001)issues.push(['ray',b.id,x,y,z,span?.hi,hit?.at]);
  }
  for(const t of h.faces){
   const x=(t.a[0]+t.b[0]+t.c[0])/3,y=(t.a[1]+t.b[1]+t.c[1])/3,z=(t.a[2]+t.b[2]+t.c[2])/3;
   if(y<.03||Math.max(Math.abs(x),Math.abs(z))>f.bound-.05)continue;
   dir.set(-t.nx,-t.ny,-t.nz);
   o.set(x,y,z).addScaledVector(dir,-.033);
   const hit=f.ray(o,dir,.038);
   counters.shots++;
   if(!hit||!Number.isFinite(hit.dist+hit.exitDist)||hit.exitDist+.00001<hit.dist||hit.normal.dot(dir)>.00005)
    issues.push(['shot',b.id,x,y,z,hit?.dist]);
  }
 }
 for(const [name,set] of [['spawn',[f.spawn]],['exit',[f.exit]],['teams',f.teams.flat()],['sites',f.sites],
     ['enemies',f.enemies],['loot',f.loot],['vehicles',f.vehicles],['barrels',f.barrels]]){
  for(const [x,z] of set)for(const b of hulls){
   const span=hullSpan(b.hull,x,z,.34);
   if(span&&span.lo<1.8&&span.hi>.06)issues.push(['start',name,x,z,b.id,round(span.hi)]);
  }
 }
 console.log(map,f.name,'hulls',hulls.length,'errors',issues.length,JSON.stringify(issues.slice(0,6)));
 if(issues.length)process.exitCode=1;
}
for(const m of picks.length?picks:FIELD_LAYOUT.keys()){
 const f=createField(new Scene(),m,()=>{},0);inspect(f,m);f.dispose();
}
console.log(counters);

