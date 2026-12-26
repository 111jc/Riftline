// Indexed triangle BVH shared by the vehicle hit tests and offline AO baker.
// Build once per distinct mesh. The four rolling wheels share the same tree.
export function buildVehicleTree(positions,index){
  const count=index.length/3;
  const ids=new Uint32Array(count),points=new Float32Array(count*9);
  const centers=new Float32Array(count*3);
  for(let i=0;i<count;i++){
    const a=index[i*3]*3,b=index[i*3+1]*3,c=index[i*3+2]*3;
    ids[i]=i;
    for(let k=0;k<3;k++){
      const x=positions[a+k],y=positions[b+k],z=positions[c+k];
      points[i*9+k]=x;points[i*9+k+3]=y-x;points[i*9+k+6]=z-x;
      centers[i*3+k]=(x+y+z)/3;
    }
  }
  const nodes=[];
  function branch(start,end,depth){
    let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
    for(let j=start;j<end;j++){
      const i=ids[j]*3;
      for(let n=0;n<3;n++){
        const k=index[i+n]*3;
        const x=positions[k],y=positions[k+1],z=positions[k+2];
        if(x<x0)x0=x;if(y<y0)y0=y;if(z<z0)z0=z;
        if(x>x1)x1=x;if(y>y1)y1=y;if(z>z1)z1=z;
      }
    }
    const here=nodes.length;
    const node={x0,y0,z0,x1,y1,z1,start,end,left:-1,right:-1};
    nodes.push(node);
    if(end-start<=12||depth>=32)return here;
    const x=x1-x0,y=y1-y0,z=z1-z0;
    const axis=x>=y&&x>=z?0:y>=z?1:2;
    const at=(axis===0?x0+x1:axis===1?y0+y1:z0+z1)*.5;
    let cut=start;
    for(let j=start;j<end;j++){
      if(centers[ids[j]*3+axis]<at){
        const tmp=ids[j];ids[j]=ids[cut];ids[cut++]=tmp;
      }
    }
    if(cut===start||cut===end)cut=(start+end)>>1;
    node.left=branch(start,cut,depth+1);node.right=branch(cut,end,depth+1);
    return here;
  }
  branch(0,count,0);
  const stack=new Int32Array(40);
  function nearest(x,y,z,dx,dy,dz,limit,hit=null,eps=.00005){
    const ix=1/(dx||1e-18),iy=1/(dy||1e-18),iz=1/(dz||1e-18);
    let top=1,best=limit;
    stack[0]=0;
    while(top){
      const b=nodes[stack[--top]];
      const tx0=((ix<0?b.x1:b.x0)-x)*ix,tx1=((ix<0?b.x0:b.x1)-x)*ix;
      const ty0=((iy<0?b.y1:b.y0)-y)*iy,ty1=((iy<0?b.y0:b.y1)-y)*iy;
      const tz0=((iz<0?b.z1:b.z0)-z)*iz,tz1=((iz<0?b.z0:b.z1)-z)*iz;
      if(Math.max(eps,tx0,ty0,tz0)>Math.min(best,tx1,ty1,tz1))continue;
      if(b.left>=0){stack[top++]=b.left;stack[top++]=b.right;continue;}
      for(let j=b.start;j<b.end;j++){
        const k=ids[j]*9;
        const ax=points[k+3],ay=points[k+4],az=points[k+5],bx=points[k+6],by=points[k+7],bz=points[k+8];
        const px=dy*bz-dz*by,py=dz*bx-dx*bz,pz=dx*by-dy*bx;
        const det=ax*px+ay*py+az*pz;
        if(Math.abs(det)<1e-12)continue;
        const rx=x-points[k],ry=y-points[k+1],rz=z-points[k+2];
        const u=(rx*px+ry*py+rz*pz)/det;
        if(u<-.000001||u>1.000001)continue;
        const qx=ry*az-rz*ay,qy=rz*ax-rx*az,qz=rx*ay-ry*ax;
        const v=(dx*qx+dy*qy+dz*qz)/det;
        if(v<-.000001||u+v>1.000001)continue;
        const d=(bx*qx+by*qy+bz*qz)/det;
        if(d<eps||d>=best)continue;
        best=d;
        if(hit){
          const sign=det<0?-1:1;
          hit.x=sign*(ay*bz-az*by);hit.y=sign*(az*bx-ax*bz);hit.z=sign*(ax*by-ay*bx);
        }
      }
    }
    return best;
  }
  return {nearest};
}
