import {BufferGeometry,Float32BufferAttribute} from 'three';
import {bind,rest,tri} from '../op-glove-data.js';
import {rubber} from '../op-geometry.js';

// Rest-space samples hit the dorsal side of the *actual* hand mesh. The
// same barycentric weights are applied to every trigger, magazine and fist
// pose. In particular, no rigid plate remains behind when the fingers open.
const pads=new Map(),edge=rubber(0x202124),shell={...rubber(0x515356),r:.56};
function anchor(x,z){
  let depth=Infinity,best;
  for(let i=0;i<tri.length;i+=3){
    const a=3*tri[i],b=3*tri[i+1],c=3*tri[i+2];
    const u=rest[b]-rest[a],v=rest[b+2]-rest[a+2],p=rest[c]-rest[a],q=rest[c+2]-rest[a+2];
    const det=u*q-p*v;
    if(!det)continue;
    const dx=100*x-rest[a],dz=100*z-rest[a+2];
    const wb=(dx*q-dz*p)/det,wc=(dz*u-dx*v)/det,wa=1-wb-wc;
    if(wa<0||wb<0||wc<0)continue;
    const y=wa*rest[a+1]+wb*rest[b+1]+wc*rest[c+1];
    if(y<depth){depth=y;best=[a,b,c,wa,wb,wc]}
  }
  return best;
}
function plan(name,tier){
  const key=name+'/'+tier;
  if(pads.has(key))return pads.get(key);
  const result=[];
  const segments=[10,14,18][tier];
  const add=(x,z,rx,rz,slope,h,grooves=0)=>{
    const points=[],indices=[],cuts=[];
    const onSurface=(u,v,d)=>{
      const dx=rx*u+rz*v*slope,dz=rz*v;
      for(const k of [1,.94,.83,.66,.37,0]){
        const hit=anchor(x+dx*k,z+dz*k);
        if(hit)return [...hit,d];
      }
      throw Error('Glove armour off surface '+x+' '+z);
    };
    const section=[[1,-.51],[1,h*.38],[.91,h*.89],[.73,h],[.26,h*1.018]];
    const round=t=>Math.sign(t)*Math.pow(Math.abs(t),.62);
    for(let j=0;j<section.length;j++){
      const [size,lift]=section[j];
      for(let i=0;i<segments;i++){
        const a=i*Math.PI*2/segments;
        points.push(onSurface(size*round(Math.cos(a)),size*round(Math.sin(a)),lift));
        const s=j*segments+i,t=j*segments+(i+1)%segments;
        if(j)indices.push(s-segments,t-segments,s,s,t-segments,t);
      }
    }
    const base=segments*(section.length-1);
    for(let i=1;i<segments-1;i++)indices.push(base,base+i,base+i+1);
    if(tier)for(let i=0;i<grooves;i++){
      const y=(i-.5*(grooves-1))*.33;
      cuts.push([-.48,0,.48].map(v=>onSurface(v,y,h*1.055)));
    }
    result.push({points,indices,cuts});
  };
  if(name==='ceramic'){
    // Three ivory knuckle guards, with 1.5 mm channels between them.
    for(const s of [-1,0,1])add(20*s-1,75-Math.abs(s)*1.93,9.43,12.24+s*.94,.085*s,2.16);
  }else{
    // A06 shows a low, continuous knuckle strip. Avoid separate bulbous
    // caps over the finger roots and a pair of exposed domes at the wrist.
    for(const [x,z,width,skew] of [[-26.8,75,7.64,-.13],[-10.2,79,8.27,-.05],[7.6,81,8.83,.04],[25.9,80,8.33,.12]])
      add(x,z,width,9.31,skew,1.93);
  }
  if(name==='plates'){
    // Each strip occupies one phalanx. No polygon bridges a finger joint.
    for(let digit=1;digit<=4;digit++)for(let bone=0;bone<=1;bone++){
      const [a,b]=bind[5+digit*3+bone];
      const dx=b[0]-a[0],dz=b[2]-a[2],t=bone?.5:.704;
      const width=[0,6.25,6.56,5.87,4.62][digit];
      add(a[0]+dx*t,a[2]+dz*t,width*(bone?.91:1),dz*(bone?.334:.239),dx/dz,1.38,1);
    }
    add(-1,52,24.7,8.61,-.08,1.32);
  }
  pads.set(key,result);
  return result;
}

export function fitGuard(g,side,name){
  if(!name)return;
  const at=point=>{
    let x=0,y=0,z=0,nx=0,ny=0,nz=0;
    for(let j=0;j<3;j++){
      const i=point[j],w=point[j+3];
      x+=g.p[i]*w;y+=g.p[i+1]*w;z+=g.p[i+2]*w;
      nx+=g.n[i]*w;ny+=g.n[i+1]*w;nz+=g.n[i+2]*w;
    }
    const d=point[6]/Math.max(.01,Math.hypot(nx,ny,nz));
    return [x*1000+nx*d,y*1000+ny*d,z*1000+nz*d];
  };
  for(const {points,indices,cuts} of plan(name,g.tier)){
    const patch=new BufferGeometry(),triangles=indices.slice();
    if(side>0)for(let i=0;i<triangles.length;i+=3){
      const v=triangles[i+1];triangles[i+1]=triangles[i+2];triangles[i+2]=v;
    }
    patch.setAttribute('position',new Float32BufferAttribute(points.flatMap(at),3));
    patch.setIndex(triangles);patch.computeVertexNormals();
    g.merge(patch,shell);
    for(const cut of cuts)g.hose(cut.map(at),.39,edge,5);
  }
}
