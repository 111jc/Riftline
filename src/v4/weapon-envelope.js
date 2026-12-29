// Exact lowest visible weapon vertex, in the actor's local metre frame.
// Narrow phase uses a weak per-geometry support cache, never another copy of the gun.
// AABB pass rejects ordinary standing/waist-height cases without vertex work.
import {Matrix4} from 'three';
const cache=new WeakMap(),path=[];
let best,point;
function build(g,p,bounds){
  const n=p.count,cells=Array.from({length:28},()=>({
    x0:Infinity,x1:-Infinity,y0:Infinity,y1:-Infinity,z0:Infinity,z1:-Infinity,indices:[]
  }));
  const z=bounds.min.z,f=28/Math.max(.00001,bounds.max.z-z);
  for(let j=0;j<n;j++){
    const a=p.getX(j),b=p.getY(j),c=p.getZ(j);
    const cell=cells[Math.max(0,Math.min(27,(c-z)*f|0))];
    cell.x0=Math.min(cell.x0,a);cell.x1=Math.max(cell.x1,a);
    cell.y0=Math.min(cell.y0,b);cell.y1=Math.max(cell.y1,b);
    cell.z0=Math.min(cell.z0,c);cell.z1=Math.max(cell.z1,c);
    cell.indices.push(j);
  }
  const bins=cells.filter(c=>c.indices.length);
  const Type=n<=65535?Uint16Array:Uint32Array;
  for(const c of bins)c.indices=new Type(c.indices);
  const item={p,version:p.version,bins};cache.set(g,item);
  return item;
}
function scan(g,m){
  const p=g.attributes.position;
  if(!p?.count)return;
  if(!g.boundingBox)g.computeBoundingBox();
  const bounds=g.boundingBox,{min:lo,max:hi}=bounds;
  const a=m.elements,x=a[1],y=a[5],z=a[9],base=a[13];
  if(base+x*(x<0?hi.x:lo.x)+y*(y<0?hi.y:lo.y)+z*(z<0?hi.z:lo.z)>=best)return;
  let data=cache.get(g);
  if(!data||data.p!==p||data.version!==p.version)data=build(g,p,bounds);
  let k=-1;
  for(const c of data.bins){
    if(base+x*(x<0?c.x1:c.x0)+y*(y<0?c.y1:c.y0)+z*(z<0?c.z1:c.z0)>=best)continue;
    const ids=c.indices;
    for(let index=0;index<ids.length;index++){
      const j=ids[index],dot=base+x*p.getX(j)+y*p.getY(j)+z*p.getZ(j);
      if(dot<best){best=dot;k=j;}
    }
  }
  if(k>=0&&point)point.fromBufferAttribute(p,k).applyMatrix4(m);
}

function visit(node,level){
  if(!node.visible||node.name==='Spent magazine')return;
  const m=path[level]??=new Matrix4();
  m.compose(node.position,node.quaternion,node.scale);
  if(level)m.premultiply(path[level-1]);
  if(node.isMesh)scan(node.geometry,m);
  for(let i=0;i<node.children.length;i++)visit(node.children[i],level+1);
}
// If no vertex is lower than ceiling, returns ceiling and leaves out unchanged.
export function minY(m,ceiling=Infinity,out=null){
  best=ceiling;point=out;
  visit(m.root,0);
  point=null;
  return best;
}

