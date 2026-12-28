import {BufferGeometry,Color,Float32BufferAttribute,Mesh,DynamicDrawUsage} from 'three';

export function randomSequence(seed) {
  return function random() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}
export const TAU=Math.PI*2;
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const norm=a=>mul(a,1/(Math.hypot(...a)||1));
const tintCache=new Map();
function linear(color) {
  if(Array.isArray(color))return color;
  let rgb=tintCache.get(color);
  if(!rgb){rgb=new Color(color).toArray();tintCache.set(color,rgb);}
  return rgb;
}
export const tint=(color,v=1)=>mul(linear(color),v);
const tiles={metal:2.5,wood:1.55,stone:12,concrete:3.2,deck:5,steelDeck:1.93,snow:3.12,block:3.4,pavers:2.92,ochre:3.5,render:3.93,slab:3.51};
const axial={s:[0,0,1],n:[0,0,-1],e:[1,0,0],w:[-1,0,0],u:[0,1,0],d:[0,-1,0]};
const Y=[0,1,0],X=[1,0,0];
const DYNAMIC=new Set(['metal','concrete','glass','wood','decal','paint','light','block','render','steelDeck']);

function bufferFor(meshes,key,x,z) {
  // Split the dense sets into quadrants. Single-material scenery, distant
  // silhouettes and transparency each stay in one draw call.
  const id=DYNAMIC.has(key)?key+(x<0?0:1)+(z<0?0:1):key;
  return meshes[id]??(meshes[id]={key,p:[],n:[],c:[],uv:[],i:[],index:null});
}
function vertex(b,v,n,c,k,uv,scale) {
  b.p.push(v[0],v[1],v[2]);
  b.n.push(n[0],n[1],n[2]);
  b.c.push(c[0]*k,c[1]*k,c[2]*k);
  if(uv)b.uv.push(uv[0],uv[1]);
  else if(Math.abs(n[1])>.7)b.uv.push(v[0]/scale,-v[2]/scale);
  else if(Math.abs(n[0])>.7)b.uv.push((n[0]>0?-v[2]:v[2])/scale,v[1]/scale);
  else b.uv.push((n[2]>0?v[0]:-v[0])/scale,v[1]/scale);
}
export function updateIndexRange(idx,startAt,endAt) {
    const span={start:startAt,end:endAt};
    // Chain reactions may cut hundreds of independent faces before the next
    // draw. Bound the pending index uploads per batch, including culled meshes.
    const ranges=idx.updateRanges,last=ranges[ranges.length-1];
    if(last&&span.start<=last.start+last.count&&span.end>=last.start){
      const end=Math.max(last.start+last.count,span.end);
      last.start=Math.min(last.start,span.start);last.count=end-last.start;
    }else if(ranges.length>=24){
      let start=span.start,end=span.end;
      for(const r of ranges){start=Math.min(start,r.start);end=Math.max(end,r.start+r.count);}
      idx.clearUpdateRanges();
      idx.addUpdateRange(start,end-start);
    }else idx.addUpdateRange(span.start,span.end-span.start);
    idx.needsUpdate=true;
}
export function removeGeometry(piece) {
  piece?.tree?.remove();
  if(!piece?.spans)return;
  for(const span of piece.spans) {
    const idx=span.b.index;
    if(!idx)continue;
    idx.array.fill(0,span.start,span.end);
    updateIndexRange(idx,span.start,span.end);
  }
  piece.spans=null;
}

export function createMeshBuilder(rects,level=0) {
  const meshes=Object.create(null);
  let owner;
  function own(piece,callback) {
    if(piece?.dead)return;
    const last=owner;
    owner=piece; callback(); owner=last;
  }
  function attach(b,count) {
    if(!owner)return;
    const refs=owner.spans??(owner.spans=[]);
    const start=b.i.length-count;
    const prev=refs[refs.length-1];
    if(prev&&prev.b===b&&prev.end===start)prev.end+=count;
    else refs.push({b,start,end:b.i.length,level});
  }
  function face(key,color,a,b,c,d=null,uv=null,ao=null,normals=null) {
    const target=bufferFor(meshes,key,level?1:a[0],level?1:a[2]);
    const i=target.p.length/3,scale=tiles[key]||1;
    const col=linear(color);
    const n=normals?null:norm(cross(sub(b,a),sub(c,a)));
    vertex(target,a,normals?normals[0]:n,col,ao?ao[0]:1,uv?.[0],scale);
    vertex(target,b,normals?normals[1]:n,col,ao?ao[1]:1,uv?.[1],scale);
    vertex(target,c,normals?normals[2]:n,col,ao?ao[2]:1,uv?.[2],scale);
    if(d){
      vertex(target,d,normals?normals[3]:n,col,ao?ao[3]:1,uv?.[3],scale);
      target.i.push(i,i+1,i+2,i,i+2,i+3);attach(target,6);
    }else{target.i.push(i,i+1,i+2);attach(target,3);}
  }
  // Indexed scenery shares transformed vertices and reuses the same
  // fracture spans as procedural props. Crates still break as a unit.
  function indexed(key,color,points,normals,uv,indices,shades){
    const target=bufferFor(meshes,key,points[0][0],points[0][2]);
    const offset=target.p.length/3,col=linear(color);
    for(let i=0;i<points.length;i++)vertex(target,points[i],normals[i],col,shades[i],uv[i],1);
    for(let i=0;i<indices.length;i++)target.i.push(offset+indices[i]);
    attach(target,indices.length);
  }
  function prism(key,color,o,u,v,w,shade=true) {
    const a=sub(sub(sub(o,u),v),w);
    const U=mul(u,2),V=mul(v,2),W=mul(w,2);
    const b=add(a,U),c=add(b,V),d=add(a,V);
    const e=add(a,W),f=add(b,W),g=add(c,W),h=add(d,W);
    const ao=shade&&a[1]<.16&&o[1]>.04?[.54,.54,1,1]:null;
    face(key,color,e,f,g,h,null,ao);
    face(key,color,b,a,d,c,null,ao);
    face(key,color,f,b,c,g,null,ao);
    face(key,color,a,e,h,d,null,ao);
    face(key,color,h,g,c,d);
    if(a[1]>.015||!shade||u[1]||w[1])face(key,color,a,b,f,e);
  }
  function box(x,y,z,w,h,d,color,key='metal',rot=0) {
    const c=Math.cos(rot),s=Math.sin(rot);
    prism(key,color,[x,y,z],[w*.5*c,0,-w*.5*s],[0,h*.5,0],[d*.5*s,0,d*.5*c]);
  }
  function bar(a,b,size,color,key='metal',depth=size) {
    const v=mul(sub(b,a),.5),dir=norm(v);
    const u=norm(cross(dir,Math.abs(dir[1])>.96?X:Y));
    const w=norm(cross(u,dir));
    prism(key,color,mul(add(a,b),.5),mul(u,size*.5),v,mul(w,depth*.5),false);
  }
  function pipe(a,b,r,color,key='metal',sides=10,cap=true,r2=r) {
    const axis=norm(sub(b,a));
    const u=norm(cross(axis,Math.abs(axis[1])>.96?X:Y));
    const v=cross(axis,u);
    const length=Math.hypot(...sub(a,b));
    const scale=tiles[key]||1;
    const neg=mul(axis,-1);
    let prevN=u,prevA=add(a,mul(u,r)),prevB=add(b,mul(u,r2));
    for(let j=1;j<=sides;j++){
      const t=TAU*j/sides;
      const n=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));
      const p=add(a,mul(n,r)),q=add(b,mul(n,r2));
      const normal=length>0?norm(add(n,mul(axis,(r-r2)/length))):n;
      const uu=TAU*r/(sides*scale),vv=length/scale;
      face(key,color,prevA,p,q,prevB,[[(j-1)*uu,0],[j*uu,0],[j*uu,vv],[(j-1)*uu,vv]],a[1]<.04&&b[1]>.2?[.6,.6,1,1]:null,[prevN,normal,normal,prevN]);
      if(cap){
        if(a[1]>.01||axis[1]<.9)face(key,color,a,p,prevA,null,null,null,[neg,neg,neg]);
        if(r2>.001)face(key,color,b,prevB,q,null,null,null,[axis,axis,axis]);
      }
      prevA=p;prevB=q;prevN=normal;
    }
  }
  function disc(x,y,z,r,h,c,key='metal',sides=12,r2=r) {
    pipe([x,y-h*.5,z],[x,y+h*.5,z],r,c,key,sides,true,r2);
  }
  function cable(a,b,sag,width,color=0x252525,steps=10,key='wire') {
    let last=a;
    for(let j=1;j<=steps;j++){
      const t=j/steps,p=add(mul(a,1-t),mul(b,t));
      p[1]-=sag*4*t*(1-t);
      // A crossed ribbon stays legible even when viewed from directly below.
      const offset=[width,0,width*.5];
      const v=[0,width,0];
      face(key,color,sub(last,v),sub(p,v),add(p,v),add(last,v));
      face(key,color,sub(last,offset),sub(p,offset),add(p,offset),add(last,offset));
      last=p;
    }
  }
  function card(id,x,y,z,w,h,dir='s',rot=0,color=0xffffff,key='decal') {
    const n=typeof dir==='string'?axial[dir]:dir;
    let right=Math.abs(n[1])>.95?[1,0,0]:norm(cross(Y,n));
    let up=cross(n,right);
    const co=Math.cos(rot),si=Math.sin(rot);
    const u=mul(add(mul(right,co),mul(up,si)),w*.5);
    const v=mul(add(mul(up,co),mul(right,-si)),h*.5);
    const o=[x,y,z];
    const [l,b,r,t]=Array.isArray(id)?id:rects[id];
    face(key,color,sub(sub(o,u),v),sub(add(o,u),v),add(add(o,u),v),add(sub(o,u),v),[[l,b],[r,b],[r,t],[l,t]]);
  }
  function finish(root,materials) {
    const result=[];
    for(const target of Object.values(meshes)) {
      const {key,p,n,c,uv,i}=target;
      const geometry=new BufferGeometry();
      geometry.setAttribute('position',new Float32BufferAttribute(p,3));
      geometry.setAttribute('normal',new Float32BufferAttribute(n,3));
      geometry.setAttribute('color',new Float32BufferAttribute(c,3));
      geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
      geometry.setIndex(i);
      target.index=geometry.index;
      if(DYNAMIC.has(key))geometry.index.setUsage(DynamicDrawUsage);
      target.p=target.n=target.c=target.uv=target.i=null;
      geometry.computeBoundingSphere();
      const object=new Mesh(geometry,materials[key]);
      if(!materials[key])throw Error('Unknown field material '+key);
      object.name='Terrain · '+key;
      object.castShadow=!['wire','glass','stone','ridge','far','light','decal','grass','distant','grime','print','halo'].includes(key);
      object.receiveShadow=!['wire','far','light','distant','grime','halo'].includes(key);
      target.object=object;
      root.add(object);result.push(object);
    }
    return result;
  }
  return {own,face,indexed,prism,box,bar,pipe,disc,cable,card,finish};
}

