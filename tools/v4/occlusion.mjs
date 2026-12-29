// Per-piece, two-sided depth tests. Never trust other accessories as occluders:
// other equipment may be removed. The mask drives a low-error preliminary
// reduction on concealed surfaces; no face is culled for failing this test.
const directions=[[0,0,1],[1,0,0],[0,1,0]];
for(let i=0;i<12;i++){
  const z=(i+.5)/12,r=Math.sqrt(1-z*z),a=i*2.399963229728653;
  directions.push([Math.cos(a)*r,Math.sin(a)*r,z]);
}
function visibility(p,index,seen,size){
  const zhi=new Float32Array(size*size),zlo=new Float32Array(size*size);
  const x=new Float32Array(seen.length),y=new Float32Array(seen.length),z=new Float32Array(seen.length);
  for(const [nx,ny,nz] of directions){
    const ax=Math.abs(nx)>.8?0:1,ay=1-ax;
    const den=Math.sqrt(1-(nx*ax+ny*ay)**2);
    const ux=-nz*ay/den,uy=nz*ax/den,uz=(nx*ay-ny*ax)/den;
    const vx=ny*uz-nz*uy,vy=nz*ux-nx*uz,vz=nx*uy-ny*ux;
    let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
    for(let v=0;v<x.length;v++){
      const a=p[v*3],b=p[v*3+1],c=p[v*3+2];
      const u=x[v]=ux*a+uy*b+uz*c,t=y[v]=vx*a+vy*b+vz*c;
      z[v]=nx*a+ny*b+nz*c;
      if(left>u)left=u;if(right<u)right=u;
      if(bottom>t)bottom=t;if(top<t)top=t;
    }
    const sx=(size-4)/(right-left||1),sy=(size-4)/(top-bottom||1);
    for(let v=0;v<x.length;v++){
      x[v]=2+(x[v]-left)*sx;
      y[v]=2+(y[v]-bottom)*sy;
    }
    zhi.fill(-Infinity);zlo.fill(Infinity);
    for(let j=0;j<index.length;j+=3){
      const a=index[j],b=index[j+1],c=index[j+2];
      const xa=x[a],ya=y[a],dxb=x[b]-xa,dyb=y[b]-ya,dxc=x[c]-xa,dyc=y[c]-ya;
      const det=dxb*dyc-dxc*dyb;
      if(Math.abs(det)<1e-10)continue;
      const xmin=Math.ceil(Math.min(xa,x[b],x[c])),xmax=Math.floor(Math.max(xa,x[b],x[c]));
      const ymin=Math.ceil(Math.min(ya,y[b],y[c])),ymax=Math.floor(Math.max(ya,y[b],y[c]));
      const u=dyc/det,v=-dxc/det,s=-dyb/det,t=dxb/det;
      const za=z[a],zb=z[b]-za,zc=z[c]-za;
      for(let r=ymin;r<=ymax;r++){
        let fx=u*(xmin-xa)+v*(r-ya),fy=s*(xmin-xa)+t*(r-ya);
        for(let px=xmin,id=r*size+xmin;px<=xmax;px++,id++,fx+=u,fy+=s){
          if(fx<0||fy<0||fx+fy>1)continue;
          const depth=za+fx*zb+fy*zc;
          if(depth>zhi[id])zhi[id]=depth;
          if(depth<zlo[id])zlo[id]=depth;
        }
      }
    }
    const margin=.00018+.38/Math.min(sx,sy);
    for(let v=0;v<x.length;v++){
      const i=Math.round(x[v])+Math.round(y[v])*size;
      if(z[v]+margin>=zhi[i]||z[v]-margin<=zlo[i])seen[v]++;
    }
  }
  return seen;
}
const memo=new WeakMap();
export function exposed(mesh,points,index,size=448){
  if(memo.has(mesh))return memo.get(mesh);
  const seen=visibility(points,index,new Uint8Array(points.length/3),size);
  memo.set(mesh,{seen});return memo.get(mesh);
}

