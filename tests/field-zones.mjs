import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {createField,FIELD_LAYOUT} from '../src/field.js';

const checks=process.argv.includes('--full'),suggest=process.argv.includes('--suggest');
const indexes=process.argv.slice(2).filter(v=>/^\d+$/.test(v)).map(Number);
const ids=indexes.length?indexes:FIELD_LAYOUT.map((_,id)=>id);
const distance=(b,x,z)=>Math.hypot(Math.max(b.x0-x,x-b.x1,0),Math.max(b.z0-z,z-b.z1,0));
const dd=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const labels=['A','B','C'];
const total=[];
for(const id of ids){
  let contact=0;
  const scene=new Scene(),f=createField(scene,id,()=>contact++);
  const {bound:R}=f,S=R*2+1;
  assert(f.teams?.length===2&&f.teams.every(t=>t.length>=6));
  assert(f.enemies.length>=16);
  assert(['snow','sand','quarry','port','jungle','city'].includes(f.theme));
  const issues=[],warn=[];
  const blocks=f.boxes.filter(b=>b.y0<1.86&&b.y1>.325);
  const index=(x,z)=>(Math.round(z)+R)*S+Math.round(x)+R;
  const occ=new Uint8Array(S*S);
  for(const b of blocks){
    for(let x=Math.max(1-R,Math.ceil(b.x0-.38));x<=Math.min(R-1,b.x1+.38);x++){
      for(let z=Math.max(1-R,Math.ceil(b.z0-.38));z<=Math.min(R-1,b.z1+.38);z++)occ[index(x,z)]=1;
    }
  }
  function flood([sx,sz],deny=null){
    const q=new Int32Array(S*S),scores=new Int32Array(S*S);
    scores.fill(-1);
    const first=index(sx,sz);q[0]=first;scores[first]=0;
    let n=1;
    for(let i=0;i<n;i++){
      const v=q[i],x=v%S,z=Math.floor(v/S);
      if(x<=0||x>=S-1||z<=0||z>=S-1)continue;
      for(const k of [v+1,v-1,v+S,v-S]){
        const u=k%S,w=Math.floor(k/S);
        if(u<1||u>=S-1||w<1||w>=S-1||occ[k]||scores[k]>=0)continue;
        if(deny&&Math.abs(u-R-deny[0])<deny[2]&&Math.abs(w-R-deny[1])<deny[2])continue;
        scores[k]=scores[v]+1;q[n++]=k;
      }
    }
    return {scores,n};
  }
  const grid=flood(f.spawn),north=flood(f.teams[1][0]);
  const props=[f.exit,...f.sites,...f.loot,...f.barrels,...f.vehicles];
  const list=[['spawn',[f.spawn],1],['exit',[f.exit],2],['site',f.sites,1.25],['enemy',f.enemies,.53],
    ['barrel',f.barrels,.54],['loot',f.loot,.57],['S',f.teams[0],.83],['N',f.teams[1],.83]];
  const free=(x,z,r,h=1.85)=>!f.boxes.some(b=>b.y0<h&&b.y1>.26&&distance(b,x,z)<r);
  function vacancy(point,r,h){
    const [x,z]=point;
    for(let d=1;d<20;d++)for(const k of [0,1,-1,2,-2])for(const [a,b] of [[d,k],[-d,k],[k,d],[k,-d]]){
      const p=[x+a,z+b];
      if(Math.max(...p.map(Math.abs))>R-2||occ[index(...p)]||grid.scores[index(...p)]<0||!free(...p,r,h))continue;
      if(props.some(o=>o!==point&&dd(p,o)<2.38))continue;
      if(f.enemies.some(o=>o!==point&&dd(p,o)<1.93))continue;
      return p;
    }
    return null;
  }
  function verify(label,p,r,h=1.85){
    const [x,z]=p,k=index(x,z);
    const b=f.boxes.find(b=>b.y0<h&&b.y1>.26&&distance(b,x,z)<r);
    const reason=b?'blocked '+b.kind+' @ '+[(b.x0+b.x1)*.5,(b.z0+b.z1)*.5].map(v=>v.toFixed(1)).join(','):
      grid.scores[k]<0?'unreachable':north.scores[k]<0?'unreachable north':'';
    if(reason)issues.push([label,x,z,reason,suggest?vacancy(p,r,h):null]);
    for(const prop of props){
      if(prop===p)continue;
      const v=f.vehicles.indexOf(prop);
      const radius=v>=0?[2.65,1.37,5][v]:f.barrels.includes(prop)?.94:1.11;
      if(dd(p,prop)<radius)issues.push([label,x,z,'close prop '+prop.join(','),suggest?vacancy(p,r,h):null]);
    }
  }
  for(const [pre,points,r] of list)for(let j=0;j<points.length;j++)verify(pre+j,points[j],r);
  for(let j=0;j<3;j++)verify('vehicle'+j,f.vehicles[j],[3,2,6.6][j],[2.7,2,10][j]);
  for(let j=0;j<2;j++){
    const [x,z,yaw]=f.vehicles[j],p=new Vector3(x,0,z);
    for(let n=0;n<47;n++)f.move(p,-Math.sin(yaw)*.092,-Math.cos(yaw)*.092,j?.76:1.28,j?1.44:2.69,.37);
    if(Math.hypot(x-p.x,z-p.z)<3.12)issues.push(['vehicle route',j,p.toArray()]);
  }
  const [hx,hz]=f.vehicles[2];
  const ceil=f.ceiling(hx,hz,.16,4.08);
  if(ceil<19)issues.push(['heli ceiling',ceil]);
  let direct=0;
  for(const a of f.teams[0])for(const b of f.teams[1]){
    const p=new Vector3(a[0],1.51,a[1]),d=new Vector3(b[0]-a[0],0,b[1]-a[1]);
    if(!f.ray(p,d.clone().normalize(),d.length()))direct++;
  }
  for(const [i,path] of f.paths.entries()){
    const a=new Vector3(...path.start),b=new Vector3(...path.end);
    const dir=b.clone().sub(a);dir.y=0;
    const n=Math.ceil(dir.length()/.066);dir.multiplyScalar(1/n);
    for(let j=0;j<n;j++)f.move(a,dir.x,dir.z,.309,1.82,.43);
    if(a.y<path.height-.05||a.distanceTo(b)>.46)issues.push(['stair '+i,path.start,a.toArray().map(v=>+v.toFixed(3)),path.end]);
  }
  if(id===3){
    for(const block of [[0,0,9],[-40,0,11],[40,0,11]]){
      const q=flood(f.spawn,block);
      for(const site of f.sites.slice(0,2))if(q.scores[index(...site)]<0)issues.push(['route',site,'cannot survive lane closure',block]);
    }
  }
  const row={name:f.name,solids:f.boxes.length,walk:grid.n,direct,stairs:f.paths.length};
  for(let i=0;i<3;i++){
    const k=index(...f.sites[i]);row[labels[i]]=grid.scores[k]+'/'+north.scores[k];
  }
  if(checks) {
    for(const q of [0,1,2,3,4,5,1,5]){
      await f.setQuality(q);
      assert.equal(f.quality,q);let tris=0;
      f.root.traverseVisible(o=>{
        if(!o.geometry)return;
        const g=o.geometry;
        for(const attr of Object.values(g.attributes))assert(attr.array.every(Number.isFinite),f.name+' bad '+o.name);
        const count=g.attributes.position.count;
        if(g.index)assert(g.index.array.every(i=>i<count),o.name+' bad index');
        tris+=(g.index?.count||count)/3;
      });
      if(q===1||q===5)row['q'+q]=Math.round(tris);
    }
    const valid=f.boxes.filter(b=>b.maxHp>0&&b.y0<1.53);
    const first=valid[Math.floor(valid.length*.418)];
    const x=(first.x0+first.x1)*.5,y=(first.y0+first.y1)*.5,z=first.z1+.13;
    const p=new Vector3(x,y,z),d=new Vector3(0,0,-1);
    const hit=f.ray(p,d,1);
    if(hit?.box?.maxHp){
      for(let n=0;n<20&&!hit.box.dead;n++){
        const next=f.ray(p,d,1);
        if(!next||next.box!==hit.box)break;
        f.damage(next,83,d,{heavy:true});
      }
      assert(hit.box.dead||hit.box.cuts?.some(c=>c.open),'heavy fire failed to breach or collapse cover');
    }
    for(let x=-R+5;x<R;x+=13)for(let z=-R+4;z<R;z+=13)f.blast(new Vector3(x,2,z),6,235);
    for(let n=0;n<140;n++)f.update(.016,n*.016);
    const dead=f.boxes.filter(b=>b.dead);
    // Durable steel can open up while most of the surrounding support stands.
    const open=f.boxes.filter(b=>!b.dead&&b.cuts?.some(c=>c.open));
    assert(dead.length+open.length>45&&dead.length>0&&contact>0,'no breach or collapse in '+f.name);
    for(const q of [1,5]){
      await f.setQuality(q);
      assert(dead.every(b=>b.dead&&!b.spans),'quality reset resurrected destroyed wall');
    }
    row.destroyed=dead.length;row.pierced=open.length;
  }
  if(issues.length) {
    console.log(id,f.name,'issues:',JSON.stringify(issues));
    process.exitCode=1;
  }
  total.push(row);f.dispose();assert.equal(scene.children.length,0);
}
console.table(total);

