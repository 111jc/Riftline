import {Scene,Vector3} from 'three';
import {createField,FIELD_LAYOUT} from '../src/field.js';
import {hullSpan} from '../src/field-hulls.js';
const rad=.185;
function inspect(f,map){
 const size=3,grid=new Map(),cell=x=>Math.floor(x/size);
 const hash=(x,z)=>(x+200)*512+(z+200);
 for(const b of f.boxes){
  if(b.dead)continue;
  const h=b.hull||b;
  for(let x=cell(h.x0-rad);x<=cell(h.x1+rad);x++)for(let z=cell(h.z0-rad);z<=cell(h.z1+rad);z++){
   const id=hash(x,z);if(!grid.has(id))grid.set(id,[]);
   grid.get(id).push(b);
  }
 }
 function covered(p){
  const {x,y,z}=p;
  for(const b of grid.get(hash(cell(x),cell(z)))||[]){
   const h=b.hull||b;
   if(h.y0>y+rad||h.y1<y-rad||x<h.x0-rad||z<h.z0-rad||x>h.x1+rad||z>h.z1+rad)continue;
   if(b.hull){
    const span=hullSpan(h,x,z,rad);
    if(!span||span.lo>y+rad||span.hi<y-rad)continue;
   }
   return true;
  }
  return false;
 }
 let area=0,miss=0,count=0;
 const names={},sample=new Map(),a=new Vector3(),b=new Vector3(),c=new Vector3(),p=new Vector3(),v=new Vector3(),w=new Vector3();
 f.root.updateMatrixWorld(true);
 f.root.traverseVisible(o=>{
  if(!o.isMesh||!o.name.startsWith('Terrain · '))return;
  const key=o.name.slice(10);
  if(/decal|paintat|far|grime|light|halo|splash|glassFX|wire|ridge|grass|river|distant|frond|palm|leaves|curtain|fern|bush|canopy|leaf|ocean|plants|reed|flame/i.test(key))return;
  const geo=o.geometry,ix=geo.index?.array,ps=geo.attributes.position;
  const read=(v,i)=>v.fromBufferAttribute(ps,ix?ix[i]:i).applyMatrix4(o.matrixWorld);
  for(let i=0;i<(ix?.length||ps.count);i+=3){
   read(a,i);read(b,i+1);read(c,i+2);
   if(Math.min(a.y,b.y,c.y)>1.8||Math.max(a.y,b.y,c.y)<.41)continue;
   p.copy(a).add(b).add(c).multiplyScalar(1/3);
   if(Math.max(Math.abs(p.x),Math.abs(p.z))>f.bound-.38||p.y>1.82||p.y<.38)continue;
   const s=v.subVectors(b,a).cross(w.subVectors(c,a)).length()*.5;
   if(s<.018)continue;
   count++;area+=s;
   if(covered(p))continue;
   miss+=s;names[key]=(names[key]||0)+s;
   const id=hash(cell(p.x),cell(p.z)),cellInfo=sample.get(id)||{key,p,s:0,n:0,max:0};
   cellInfo.s+=s;cellInfo.n++;
   if(s>cellInfo.max){cellInfo.p=p.clone();cellInfo.key=key;cellInfo.max=s;}
   sample.set(id,cellInfo);
  }
 });
 const compact=x=>+x.toFixed(1);
 const gaps=[...sample.values()].sort((a,b)=>b.s-a.s).filter(t=>t.s>.28);
 console.log(map,f.name,'triangles',count,'area',compact(area),'uncovered',compact(miss),Object.entries(names).map(([k,s])=>k+'='+compact(s)).join(' '));
 console.log(gaps.slice(0,16).map(t=>t.key+' '+t.p.toArray().map(compact).join(',')+' '+compact(t.s)).join(' | '));
}
const selection=process.argv.slice(2).map(Number);
for(const m of selection.length?selection:FIELD_LAYOUT.keys()){
 const f=createField(new Scene(),m,()=>{},0);
 inspect(f,m);f.dispose();
}

