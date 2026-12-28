import {
  BufferGeometry,InterleavedBuffer,InterleavedBufferAttribute,Mesh,
  MeshStandardMaterial,DoubleSide,DynamicDrawUsage
} from 'three';
import {updateIndexRange} from './field-mesh.js';
import {classify,cutPoint,randomCut,evalPlane,minKey,maxKey} from './field-cuts.js';

// This operation runs on a few affected authoring faces, never on an entire
// building. Vertices retain position, normal, linear colour and the original UV.
const WIDTH=11,EPS=1e-7;
// Both the fresh fracture and the rubble reuse the bank's existing PBR maps.
export function fractureMaterial(grit){
  const material=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.94,metalness:.045});
  if(grit){
    material.map=grit.diff;
    material.normalMap=grit.nor_gl;
    material.normalScale.set(.76,.76);
    material.color.setRGB(3.74,3.91,4.07);
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        vec3 grain=texture2D(map,vMapUv).rgb;
        diffuseColor.rgb*=dot(grain,vec3(.25,.65,.10));`);
    };
  }
  return material;
}
function read(attributes,index){
  const {position:p,normal:n,color:c,uv}=attributes;
  return [p.getX(index),p.getY(index),p.getZ(index),n.getX(index),n.getY(index),n.getZ(index),
    c.getX(index),c.getY(index),c.getZ(index),uv.getX(index),uv.getY(index)];
}
function mix(a,b,t){
  const out=new Array(WIDTH);
  for(let j=0;j<WIDTH;j++)out[j]=a[j]+(b[j]-a[j])*t;
  return out;
}
function signed(plane,p){return evalPlane(plane,p[0],p[1],p[2]);}
function split(poly,plane,outside){
  let neg=0,pos=0;
  for(const v of poly) {
    const d=signed(plane,v);
    if(d>EPS)pos++;else if(d<-EPS)neg++;
  }
  if(!pos)return poly;
  if(!neg)return null;
  const inner=[],outer=[];
  let a=poly[poly.length-1],ad=signed(plane,a);
  for(const b of poly){
    const bd=signed(plane,b);
    if(ad>EPS&&bd<-EPS||ad<-EPS&&bd>EPS){
      const x=mix(a,b,ad/(ad-bd));inner.push(x);outer.push(x);
    }
    if(bd<=EPS)inner.push(b);
    if(bd>=-EPS)outer.push(b);
    a=b;ad=bd;
  }
  if(outer.length>=3&&outside)outside.push(outer);
  return inner.length>=3?inner:null;
}
function subtract(poly,cut,out){
  const prev=out.length;
  let remainder=poly;
  for(const plane of cut.planes){
    remainder=split(remainder,plane,out);
    if(!remainder){
      // Its separating plane may be late in the list. Undo temporary
      // slices if the whole face missed the actual volume.
      out.length=prev;out.push(poly);return false;
    }
  }
  return true;
}
function clip(poly,cuts,omit=null){
  let polys=[poly],touched=false;
  for(const c of cuts){
    if(c===omit||!c.planes)continue;
    const out=[];
    for(const p of polys)if(subtract(p,c,out))touched=true;
    polys=out;
    if(!polys.length)break;
  }
  return touched?polys:null;
}
function triangles(array,poly){
  const a=poly[0];
  for(let i=1;i+1<poly.length;i++){
    const b=poly[i],c=poly[i+1];
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];
    if((y*w-z*v)**2+(z*u-x*w)**2+(x*v-y*u)**2<1e-18)continue;
    array.push(...a,...b,...c);
  }
}
// Keep original triangle indices for live growth and quality changes. Only
// triangles actually cut are replaced; uncut signs, ribs and trim stay put.
function carveSpan(span,cuts,batches) {
  const target=span.b,geom=target.object?.geometry;
  if(!geom?.index)return;
  const {array}=geom.index,original=span.intact;
  let dirty=false;
  for(let i=span.start;i<span.end;i+=3) {
    const at=i-span.start;
    const ia=original?original[at]:array[i],ib=original?original[at+1]:array[i+1],ic=original?original[at+2]:array[i+2];
    if(ia===ib&&ib===ic)continue;
    const clipped=clip([read(geom.attributes,ia),read(geom.attributes,ib),read(geom.attributes,ic)],cuts);
    if(clipped===null){
      if(original&&(array[i]!==ia||array[i+1]!==ib||array[i+2]!==ic)){
        array[i]=ia;array[i+1]=ib;array[i+2]=ic;dirty=true;
      }
      continue;
    }
    if(!span.intact)span.intact=array.slice(span.start,span.end);
    if(array[i]||array[i+1]||array[i+2]){
      array[i]=array[i+1]=array[i+2]=0;dirty=true;
    }
    if(!clipped.length)continue;
    let batch=batches.get(target.key);
    if(!batch){
      batch={object:target.object,vertices:[]};batches.set(target.key,batch);
    }
    for(const face of clipped)triangles(batch.vertices,face);
  }
  if(dirty)updateIndexRange(geom.index,span.start,span.end);
}
function outline(b,c) {
  const {axis,u,v}=c;
  const planes=[];
  if(b.fracture&&Math.abs(b.fracture.outside[0][axis]-b.fracture.inside[0][axis])>.01){
    const p=b.fracture.outside;
    let area=0;
    for(let i=0;i<4;i++)area+=p[i][u]*p[(i+1)%4][v]-p[i][v]*p[(i+1)%4][u];
    const sign=area>0?1:-1;
    for(let i=0;i<4;i++) {
      const a=p[i],e=p[(i+1)%4],n=[0,0,0,0];
      n[u]=sign*(e[v]-a[v]);n[v]=sign*(a[u]-e[u]);n[3]=n[u]*a[u]+n[v]*a[v];planes.push(n);
    }
  }else{
    for(const i of [u,v]){
      const left=[0,0,0,-b[minKey[i]]],right=[0,0,0,b[maxKey[i]]];
      left[i]=-1;right[i]=1;planes.push(left,right);
    }
  }
  return planes;
}
// Rough fracture bevel, dark depth wall, chipped outer lip and a recessed
// bottom only on a blind crater. The interior is cut by any intersecting
// neighbour too, so overlapping charges cannot leave a membrane between them.
function lining(b,c,output) {
  const edges=outline(b,c),rng=randomCut(c.seed^0xb1aa721);
  const material=classify(b),timber=material==='wood',steel=material==='metal'||material==='thinMetal';
  const base=timber?[.348,.178,.068]:steel?[.217,.233,.237]:[.324,.282,.247];
  const matShade=timber?.87:steel?.61:.91;
  const masonry=!timber&&!steel;
  const uvScale=1/Math.min(.87,Math.max(.145,c.radius*2.65));
  function face(a,v,d,e,col,k){
    for(const edge of edges){
      if(signed(edge,a)>EPS&&signed(edge,v)>EPS&&signed(edge,d)>EPS&&(!e||signed(edge,e)>EPS))return;
    }
    const x=v[0]-a[0],y=v[1]-a[1],z=v[2]-a[2],u=d[0]-a[0],w=d[1]-a[1],r=d[2]-a[2];
    const nx=y*r-z*w,ny=z*u-x*r,nz=x*w-y*u,inv=1/(Math.hypot(nx,ny,nz)||1);
    const i=Math.abs(nx)>Math.abs(nz)?2:0,j=Math.abs(ny)*inv>.624?2-i:1;
    const pack=(p,l)=>[p[0],p[1],p[2],nx*inv,ny*inv,nz*inv,col[0]*l,col[1]*l,col[2]*l,p[i]*uvScale,p[j]*uvScale];
    let poly=[pack(a,k[0]),pack(v,k[1]),pack(d,k[2])];
    if(e)poly.push(pack(e,k[3]));
    for(const edge of edges){poly=split(poly,edge,null);if(!poly)return;}
    const clipped=b.cuts.length===1?null:clip(poly,b.cuts,c);
    if(clipped===null)triangles(output,poly);
    else for(const part of clipped)triangles(output,part);
  }
  // The collision hull remains convex. Subdivide long exposed edges for
  // local spall, chips and hairline stress fractures at realistic scales.
  const ring=[],radius=c.radius,depth=c.depth;
  for(let i=0;i<c.ring.length;i++){
    const a=c.ring[i],e=c.ring[(i+1)%c.ring.length];
    const n=masonry?(radius>.22?Math.min(8,Math.ceil(Math.hypot(a[0]-e[0],a[1]-e[1])/.115)):2):1;
    for(let j=0;j<n;j++){
      const t=j/n;
      ring.push([a[0]*(1-t)+e[0]*t,a[1]*(1-t)+e[1]*t]);
    }
  }
  const len=ring.length;
  const m=Math.min(depth*.26,radius*.34);
  const settings=c.open?
    [[0,1,.72],[m,1.005,.54],[depth*.48,1.012,.28],[depth-m*.73,1.01,.53],[depth,1,.68]]:
    [[0,1,.69],[depth*.29,1-(1-c.innerScale)*.29,.46],[depth,c.innerScale,.116]];
  const strips=settings.map(([d,k],i)=>ring.map(uv=>{
    if(i===0||i===settings.length-1)return cutPoint(c,uv,d,k);
    const skew=masonry?Math.min(.105,.061/radius):.014;
    return cutPoint(c,uv,d+(rng()-.5)*m*.79,k+skew*rng());
  }));
  for(let i=0;i<len;i++){
    const j=(i+1)%len;
    for(let l=0;l<strips.length-1;l++){
      const before=strips[l],after=strips[l+1];
      const varA=matShade*(.49+rng()*.76),varB=matShade*(.63+rng()*.68);
      const k0=settings[l][2],k1=settings[l+1][2];
      face(before[i],before[j],after[j],after[i],base,[k0*varA,k0*varB,k1*varB,k1*varA]);
    }
    if(!c.open){
      const floor=strips[strips.length-1];
      face(floor[i],floor[j],cutPoint(c,[0,0],depth),null,base,[.109,.127,.023]);
    }
  }
  for(let rear=0;rear<=(c.open?1:0);rear++){
    const depth0=rear?depth:0,sign=rear?1:-1;
    const crackRing=[],chipRing=[];
    const inside=strips[rear?strips.length-1:0];
    const width=Math.min(.116,Math.max(.003,radius*(steel?.23:timber?.36:.416)));
    for(let i=0;i<len;i++){
      const offset=width*(masonry?.18+rng()*1.79:.46+rng()*1.07);
      const jag=steel?(.51+rng()*.86):timber?(.33+rng()*.91):(.065+rng()**2*.56);
      chipRing.push(cutPoint(c,ring[i],depth0+sign*(.0033+width*jag),1+offset*.5/radius));
      crackRing.push(cutPoint(c,ring[i],depth0+sign*.0024,1+offset/radius));
    }
    for(let i=0;i<len;i++){
      const j=(i+1)%len;
      const v=steel?1.28+rng()*.58:.53+rng()*.62;
      face(inside[i],inside[j],chipRing[j],chipRing[i],base,[.68,.51,v,v*.84]);
      face(chipRing[i],chipRing[j],crackRing[j],crackRing[i],base,[v*.87,v,.29,.42]);
      if(timber&&i%2===0){
        const tip=cutPoint(c,ring[i],depth0+sign*(width*(.5+rng())+.01),1+(width/radius)*(2.38+rng()*.78));
        face(chipRing[i],crackRing[j],tip,null,base,[.83,.41,1.14]);
      }else if(steel&&i%3===1){
        const tip=cutPoint(c,ring[j],depth0+sign*width*1.91,1+(width/radius)*1.69);
        face(chipRing[i],chipRing[j],tip,null,base,[.37,.78,1.47]);
      }else if(masonry){
        const tip=cutPoint(c,ring[i],depth0+sign*(.002+width*rng()*.46),1+(width/radius)*(.53+rng()*1.78));
        face(chipRing[i],crackRing[j],tip,null,base,[.24+rng()*.37,.38,.84+rng()*.33]);
        if(rng()<.37){
          const vein=(k,v)=>{
            const p=cutPoint(c,ring[i],depth0+sign*.002,1+(width/radius)*k);
            p[c.u]+=ring[i][1]/radius*width*v;p[c.v]-=ring[i][0]/radius*width*v;
            return p;
          };
          const k=1.57+rng()*1.24,sk=(rng()-.5)*1.05;
          const thin=(radius<.19?.097:.042)*(.44+rng()*.68);
          const joint=vein(k,sk),edge=vein(k,sk+thin);
          const fracture=vein(k+.61+rng()*1.31,sk+(rng()-.5)*.85);
          face(vein(.79,-thin),joint,edge,vein(.79,thin),base,[.035,.08,.083,.14]);
          face(joint,fracture,edge,null,base,[.06,.32,.081]);
        }
      }
    }
  }
}

// Source streams are allocated on first damage. The common fracture surface
// is prepared ahead of time so its shader does not compile during combat.
// All damaged instances of that material share one mesh, shadow pass and
// growable GPU buffer, regardless of where on the map they were struck.
function stream(root,key,source){
  let capacity=0,attribute,used=0,dirty=false;
  const data=new Map();
  const mesh=new Mesh(new BufferGeometry(),source.material);
  mesh.name='Breach / '+key;
  mesh.castShadow=source.castShadow;mesh.receiveShadow=source.receiveShadow;
  mesh.frustumCulled=false;mesh.visible=false;root.add(mesh);
  function resize(n){
    const size=Math.max(192,3*2**Math.ceil(Math.log2(n/3)));
    const next=new BufferGeometry();
    attribute=new InterleavedBuffer(new Float32Array(size*WIDTH),WIDTH).setUsage(DynamicDrawUsage);
    next.setAttribute('position',new InterleavedBufferAttribute(attribute,3,0));
    next.setAttribute('normal',new InterleavedBufferAttribute(attribute,3,3));
    next.setAttribute('color',new InterleavedBufferAttribute(attribute,3,6));
    next.setAttribute('uv',new InterleavedBufferAttribute(attribute,2,9));
    mesh.geometry.dispose();mesh.geometry=next;capacity=size;
  }
  function set(owner,vertices){
    const old=data.get(owner);
    if(old){used-=old.length;dirty=true;}
    if(vertices?.length){
      const result=new Float32Array(vertices);
      used+=result.length;data.set(owner,result);dirty=true;
    }else if(old)data.delete(owner);
  }
  function flush(){
    if(!dirty)return;
    dirty=false;mesh.visible=used>0;
    if(!used){mesh.geometry.setDrawRange(0,0);return;}
    if(used>capacity*WIDTH||capacity>12288&&used<capacity*WIDTH*.18)resize(used/WIDTH);
    let offset=0;
    for(const vertices of data.values()){
      attribute.array.set(vertices,offset);offset+=vertices.length;
    }
    attribute.clearUpdateRanges();attribute.addUpdateRange(0,used);
    attribute.needsUpdate=true;
    mesh.geometry.setDrawRange(0,used/WIDTH);
    // An earlier pick may have cached bounds before another owner was hit.
    mesh.geometry.boundingSphere=null;mesh.geometry.boundingBox=null;
  }
  if(key==='fracture'){resize(3);mesh.geometry.setDrawRange(0,0)}
  return {set,flush};
}

export function makeCutMesh(root,grit){
  const streams=new Map(),active=new Set();
  const liningSource={material:fractureMaterial(grit),castShadow:true,receiveShadow:true};
  streams.set('fracture',stream(root,'fracture',liningSource));
  function refresh(b){
    if(!b.cuts?.length||b.dead){
      if(active.delete(b))for(const s of streams.values())s.set(b,null);
      return;
    }
    const batches=new Map();
    for(const span of b.spans||[])carveSpan(span,b.cuts,batches);
    const interior=[];
    for(const c of b.cuts)lining(b,c,interior);
    batches.set('fracture',{object:liningSource,vertices:interior});
    for(const [key,value] of batches)if(!streams.has(key)&&value.vertices.length){
      streams.set(key,stream(root,key,value.object));
    }
    for(const [key,s] of streams)s.set(b,batches.get(key)?.vertices);
    active.add(b);
  }
  function flush(){for(const s of streams.values())s.flush();}
  function rebuild(){for(const b of active)refresh(b);flush();}
  function dispose(){active.clear();streams.clear();}
  return {refresh,flush,rebuild,dispose};
}

