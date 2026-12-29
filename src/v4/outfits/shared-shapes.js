import * as T from 'three';

// Millimetre-space construction, before skinning.  A bevel is a separate
// strip on each edge (12 quads + 8 corners), with no grids on flat faces.
const edgeIndices=[];
for(let a=0;a<3;a++){
  const b=(a+1)%3,c=(a+2)%3;
  for(let s=0;s<2;s++){
    const first=s<<a,second=first|1<<b,third=second|1<<c,fourth=first|1<<c;
    const i=3*first+a,j=3*second+a,k=3*third+a,l=3*fourth+a;
    if(s)edgeIndices.push(i,j,k,i,k,l);
    else edgeIndices.push(i,k,j,i,l,k);
  }
  for(let u=0;u<2;u++)for(let v=0;v<2;v++){
    const p=3*((u<<b)|(v<<c)),q=p+3*(1<<a);
    const i=p+b,j=p+c,k=q+c,l=q+b;
    if(u===v)edgeIndices.push(i,j,k,i,k,l);
    else edgeIndices.push(i,k,j,i,l,k);
  }
}
for(let i=0;i<8;i++){
  const a=3*i;
  if(((i>>2)^(i>>1)^i)&1)edgeIndices.push(a,a+1,a+2);
  else edgeIndices.push(a,a+2,a+1);
}
function bevel(size,r){
  if(!r)return new T.BoxGeometry(...size);
  const g=new T.BufferGeometry(),p=new Float32Array(72),n=new Float32Array(72);
  for(let corner=0;corner<8;corner++){
    for(let face=0;face<3;face++){
      const ptr=9*corner+3*face;
      for(let axis=0;axis<3;axis++){
        const sign=(corner&(1<<axis))?1:-1;
        p[ptr+axis]=sign*(size[axis]*.5-(axis===face?0:r));
        n[ptr+axis]=sign*(axis===face?.994:.077);
      }
    }
  }
  g.setAttribute('position',new T.BufferAttribute(p,3));
  g.setAttribute('normal',new T.BufferAttribute(n,3));g.setIndex(edgeIndices);
  return g;
}
function shell(rows,n,open){
  const p=[],f=[];
  for(let j=0;j<rows.length;j++){
    const [y,rx,rz,x=0,z=0]=rows[j];
    for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n;
      p.push(x+rx*Math.sin(a),y,z+rz*Math.cos(a));
      if(!j)continue;
      const a0=(j-1)*n+i,a1=(j-1)*n+(i+1)%n;
      f.push(a0,a1,a1+n,a0,a1+n,a0+n);
    }
  }
  if(!open){
    for(const top of [false,true]){
      const base=top?(rows.length-1)*n:0, [y,,,x=0,z=0]=rows[base/n];
      const c=p.length/3;
      p.push(x,y,z);
      for(let i=0;i<n;i++){
        const a=3*(base+i);p.push(p[a],p[a+1],p[a+2]);
        const b=c+i+1,d=c+(i+1)%n+1;
        if(top)f.push(c,b,d);else f.push(c,d,b);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setIndex(f);g.computeVertexNormals();return g;
}
const axisY=new T.Vector3(0,1,0);
export function installShapes(k,add){
  const d=k.detail;
  const segments=(n,min=4)=>Math.max(min,Math.round(n*(d===2?1:d===1?.64:.36)));
  k.geo=(b,c,g,o={})=>add(b,c,g,o);
  k.box=(b,c,center,size,o={})=>{
    const r=Math.min(...size)*.499;
    const radius=d&&r>.45?Math.max(0,Math.min(r,o.r??Math.min(r*.32,6))):0;
    add(b,c,bevel(size,radius).translate(...center),o,center);
  };
  k.ell=(b,c,center,size,o={})=>{
    const u=segments(o.n??16,6),v=Math.max(3,Math.round(u*.62));
    add(b,c,new T.SphereGeometry(.5,u,v).scale(...size).translate(...center),o,center);
  };
  k.rod=(b,c,a,z,r,o={})=>{
    const line=new T.Vector3().fromArray(z).sub(new T.Vector3().fromArray(a));
    const len=line.length();if(!(len>.0001))return;
    const center=a.map((x,i)=>(x+z[i])*.5);
    const g=new T.CylinderGeometry(o.r2??r,r,len,segments(o.n??12),1,!!o.open);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(axisY,line.normalize()));
    add(b,c,g.translate(...center),o,center);
  };
  k.tube=(b,c,points,r,o={})=>{
    if(points.length===2){k.rod(b,c,...points,r,o);return;}
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3().fromArray(p)),!!o.closed);
    const count=segments(o.segments??3*points.length,points.length);
    add(b,c,new T.TubeGeometry(path,count,r,segments(o.n??8),!!o.closed),o);
  };
  k.shell=(b,c,rows,o={})=>add(b,c,shell(rows,segments(o.n??24,6),o.open),o);
  return k;
}
