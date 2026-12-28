import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {createField,FIELD_LAYOUT} from '../src/field.js';
import {findClimb,Mobility} from '../src/mobility.js';
const input={tap:k=>k==='Space',key:()=>false,axis:a=>+(a==='KeyW')};
const still={...input,tap:()=>false};
const free=(f,p,r,h)=>!f.boxes.some(b=>!b.dead&&b.y0<p.y+h-.012&&b.y1>p.y+.017&&
  Math.hypot(Math.max(0,b.x0-p.x,p.x-b.x1),Math.max(0,b.z0-p.z,p.z-b.z1))<r);
let routes=0;
for(let map=0;map<FIELD_LAYOUT.length;map++){
  const scene=new Scene(),f=createField(scene,map,()=>{},0);
  const g={field:f,grounded:true,velocity:new Vector3(),pos:new Vector3(),eyePos:new Vector3(),eye:1.62,
    slide:0,crouch:0,sprint:0,yaw:0,pitch:0,state:{},props:[],fleet:{cars:[]},gun:{move:1}};
  const m=new Mobility(g);
  const hits={vault:0,mantle:0},closest={};
  for(const b of f.boxes){
    if(b.dead||b.y1<.452||b.y1>2.08||b.y0>.52)continue;
    if(Math.max(b.x1-b.x0,b.z1-b.z0)<.45)continue;
    const cx=(b.x0+b.x1)*.5,cz=(b.z0+b.z1)*.5;
    for(const [x,z,yaw] of [[cx,b.z1+.514,0],[cx,b.z0-.514,Math.PI],[b.x1+.514,cz,Math.PI/2],[b.x0-.514,cz,-Math.PI/2]]){
      if(Math.abs(x)>f.bound-1||Math.abs(z)>f.bound-1)continue;
      m.reset();g.pos.set(x,0,z);g.grounded=true;g.yaw=yaw;g.eye=1.62;
      if(!free(f,g.pos,.306,1.82))continue;
      const plan=findClimb(g);
      if(!plan)continue;
      hits[plan.kind]++;
      const dist=Math.hypot(x-f.spawn[0],z-f.spawn[1]);
      if(!closest[plan.kind]||closest[plan.kind].dist>dist)closest[plan.kind]={x,z,yaw,dist};
      if(hits[plan.kind]>7)continue;
      g.eyePos.set(x,1.62,z);
      m.step(input,1/60);assert.ok(m.climbing);
      let count=0;
      while(m.climbing){
        m.step(still,1/60);
        assert.ok(++count<105);
        assert.ok(free(f,g.pos,.293,Math.max(.51,g.eye-.032)),f.name+' path intersects solid');
      }
      assert.ok(g.grounded&&g.pos.distanceTo(plan.stop)<.012);
      assert.ok(free(f,g.pos,.303,plan.low?1.11:1.78));
      routes++;
    }
  }
  assert.ok(hits.vault+hits.mantle>0,f.name+' has no reachable traversal');
  console.log(f.name,hits,Object.fromEntries(Object.entries(closest).map(([k,a])=>[k,[a.x,a.z,a.yaw].map(x=>+x.toFixed(3))])));
  f.dispose();
}
console.log(routes+' real-map traversal paths checked end to end.');
