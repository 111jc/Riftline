// Actual deformed mesh-to-triangle proximity checks, in metres. A local
// AABB tree guards against large invisible gaps masked by a correct IK anchor.
import {Vector3,Triangle,Matrix4,Box3} from 'three';
const V=()=>new Vector3();
const temp=V(),p=V(),q=V(),triangle=new Triangle(),bestPoint=V(),normal=V();
function dist(box,v){
  const x=Math.max(box.min.x-v.x,0,v.x-box.max.x);
  const y=Math.max(box.min.y-v.y,0,v.y-box.max.y);
  const z=Math.max(box.min.z-v.z,0,v.z-box.max.z);
  return x*x+y*y+z*z;
}
function build(positions,faces,first=0,end=faces.length){
  const box=new Box3();
  for(let i=first;i<end;i++){
    const f=faces[i];
    box.expandByPoint(positions[f.a]).expandByPoint(positions[f.b]).expandByPoint(positions[f.c]);
  }
  if(end-first<13)return {box,first,end};
  const extent=box.getSize(temp);
  const axis=extent.x>extent.y&&extent.x>extent.z?'x':extent.y>extent.z?'y':'z';
  const split=(box.min[axis]+box.max[axis])*.5;
  let pivot=first;
  for(let j=first;j<end;j++)if(faces[j][axis]<split){
    const b=faces[pivot];faces[pivot++]=faces[j];faces[j]=b;
  }
  if(pivot===first||pivot===end)pivot=(first+end)>>1;
  return {box,left:build(positions,faces,first,pivot),right:build(positions,faces,pivot,end)};
}
export function surface(nodes,frame,filter=null){
  const faces=[],positions=[],inverse=frame.matrixWorld.clone().invert();
  for(const mesh of nodes){
    const m=new Matrix4().multiplyMatrices(inverse,mesh.matrixWorld);
    const shape=mesh.geometry,offset=positions.length;
    const count=shape.attributes.position.count,idx=shape.index?.array;
    for(let i=0;i<count;i++)positions.push(mesh.getVertexPosition(i,V()).applyMatrix4(m));
    for(let j=0;j<(idx?.length??count);j+=3){
      const a=offset+(idx?.[j]??j),b=offset+(idx?.[j+1]??j+1),c=offset+(idx?.[j+2]??j+2);
      const A=positions[a],B=positions[b],C=positions[c];
      if(filter&&!filter(mesh,A,B,C,a-offset,b-offset,c-offset))continue;
      faces.push({a,b,c,x:(A.x+B.x+C.x)/3,y:(A.y+B.y+C.y)/3,z:(A.z+B.z+C.z)/3,mesh:mesh.name});
    }
  }
  const tree=build(positions,faces);
  let best,face;
  function visit(node,v){
    if(node.left){
      const dl=dist(node.left.box,v),dr=dist(node.right.box,v);
      if(dl<=dr){
        if(dl<best)visit(node.left,v);
        if(dr<best)visit(node.right,v);
      }else{
        if(dr<best)visit(node.right,v);
        if(dl<best)visit(node.left,v);
      }
    }else{
      for(let i=node.first;i<node.end;i++){
        const f=faces[i];
        triangle.a=positions[f.a];triangle.b=positions[f.b];triangle.c=positions[f.c];
        triangle.closestPointToPoint(v,q);
        const d=q.distanceToSquared(v);
        if(d<best){best=d;face=f;bestPoint.copy(q)}
      }
    }
  }
  function closest(v,hint=null){
    best=Infinity;visit(tree,v);
    if(hint){
      hint.point.copy(bestPoint);hint.mesh=face.mesh;
      const n=Triangle.getNormal(positions[face.a],positions[face.b],positions[face.c],normal);
      hint.side=Math.sign(p.subVectors(v,bestPoint).dot(n));
    }
    return Math.sqrt(best);
  }
  return {closest,count:faces.length};
}
