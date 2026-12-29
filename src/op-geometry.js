// All authoring dimensions in millimetres. Flattened draw batches retain per-vertex
// material characteristics, skinning weights and (for engravings) atlas coordinates.
import * as T from 'three';

export const PI = Math.PI, HALF = PI / 2, TAU = PI * 2;
export const clamp = x => Math.max(0, Math.min(x, 1));
export const smooth = x => { x=clamp(x); return x*x*(3-2*x); };
export const ramp = (a,b,x) => smooth((x-a)/(b-a));
export const rad = a => a * PI / 180;
export const vec = (a=[0,0,0]) => new T.Vector3(...a);
const yAxis = vec([0,1,0]);
const ZERO = [0,0,0], UNIT = [1,1,1];
export function transform(xyz,euler,scale=UNIT) {
  const q = euler?.isQuaternion ? euler : new T.Quaternion().setFromEuler(new T.Euler(...(euler||ZERO)));
  return new T.Matrix4().compose(vec(xyz),q,vec(scale));
}

// flag 0 plain, 1 uniform, 2 gun finish, 3 engraved marking,
// 4 luminous, 5 protective rubber, 6 gun trim, 7 woven, 8 tinted glass.
export const surface = (hex,rough=.58,metal=.2,flag=0) =>
  ({ c:new T.Color(hex), r:rough, m:metal, f:flag });
export const tone = (s,k) => ({...s,c:s.c.clone().multiplyScalar(k)});
export const cloth = color => surface(color,.86,.01,7);
export const uniform = color => surface(color,.83,.02,1);
export const iron = color => surface(color,.36,.66);
export const rubber = color => surface(color,.75,.04,5);
export const paint = color => surface(color,.44,.45,2);
export const trim = color => surface(color,.41,.56,6);
export const lit = color => surface(color,.35,.08,4);
export const glass = color => surface(color,.12,.64,8);

const cache = new Map();
function basic(key,create){
  let g=cache.get(key);
  if(!g){ g=create(); cache.set(key,g); }
  return g;
}
const tmp = new T.Vector3(), nor = new T.Vector3();
const nm = new T.Matrix3();
const col = new T.Color();
const TA = new T.Matrix4();
const attrs = (a,s) => new T.Float32BufferAttribute(a,s);
function signedPower(x,k){return Math.sign(x)*Math.pow(Math.abs(x),k)}
const flatBox = new T.BoxGeometry(1,1,1);
function spunEdge(length,r,r2,n){
  const b=Math.min(1.18,r*.137,r2*.137,length*.23),h=length*.5;
  const path=[[0,-h],[r-b,-h],[r-b*.26,-h+b*.2],[r,-h+b],
    [r2,h-b],[r2-b*.26,h-b*.2],[r2-b,h],[0,h]];
  return new T.LatheGeometry(path.map(p=>new T.Vector2(...p)),n);
}
// Several real pieces have a controlled edge break. Author a fast indexed
// version of the 3x3 rounded-box pattern instead of duplicating face vertices.
const bevelBox = new T.BoxGeometry(1,1,1,3,3,3);
const bpos = bevelBox.attributes.position, bnor = bevelBox.attributes.normal;
const bdata=[];
for(let i=0;i<bpos.count;i++){
  const p=tmp.fromBufferAttribute(bpos,i);
  const n=nor.copy(p);
  n.x=Math.abs(p.x)>.25?Math.sign(p.x):0;
  n.y=Math.abs(p.y)>.25?Math.sign(p.y):0;
  n.z=Math.abs(p.z)>.25?Math.sign(p.z):0;
  n.normalize();
  bdata.push([Math.sign(p.x),Math.sign(p.y),Math.sign(p.z),n.x,n.y,n.z]);
}
function boxForm(w,h,d,b){
  const radius=Math.min(b,w/2,h/2,d/2);
  const rx=w/2-radius,ry=h/2-radius,rz=d/2-radius;
  for(let i=0;i<bdata.length;i++){
    const [x,y,z,nx,ny,nz]=bdata[i];
    bpos.setXYZ(i,x*rx+nx*radius,y*ry+ny*radius,z*rz+nz*radius);
    bnor.setXYZ(i,nx,ny,nz);
  }
  return bevelBox;
}
function build(pos,idx,shades=null){
  const g = new T.BufferGeometry();
  g.setAttribute('position',attrs(pos,3));
  g.setIndex(idx);
  if(shades)g.setAttribute('occlusion',attrs(shades,1));
  g.computeVertexNormals();
  return g;
}

// Loft circular, elliptical or squared rings with individually sculpted profiles.
// Each ring is [height, centreX, centreZ, radiusX, radiusZ, occlusion, twist].
function loft(rows,n=12,shape=1,fold=0,phase=0,cap=true){
  const pos=[],idx=[],shades=[];
  let k=0;
  for(let i=0;i<rows.length;i++){
    const [y,x,z,a,b,ao=1,twist=0]=rows[i];
    const angle=twist*PI/180;
    const co=Math.cos(angle),si=Math.sin(angle);
    for(let j=0;j<n;j++,k++){
      const t=j/n*TAU+phase;
      const c=Math.cos(t),s=Math.sin(t);
      const noise=(i>0&&i<rows.length-1)?fold:0;
      const f=noise*(Math.sin(4*t+i*.68)+.42*Math.sin(7*t-.84*i+1.45));
      const offset=noise*(Math.sin(2*t+1.8*i)+.4*Math.sin(5*t+.83*i));
      const px=(a+f)*signedPower(c,shape),pz=(b+f)*signedPower(s,shape);
      pos.push(x+px*co+pz*si,y+offset,z+pz*co-px*si);
      shades.push(ao*(1+f*.018));
      if(i){
        const k0=k-n,k1=(j<n-1?k+1:k+1-n)-n;
        idx.push(k0,k,k1,k,k1+n,k1);
      }
    }
  }
  if(cap)for(let j=1;j<n-1;j++){
    const t=k-n;
    idx.push(0,j,j+1,t,t+j+1,t+j);
  }
  return build(pos,idx,shades);
}
// A curved sewn seam, tube, cable or curled finger. A transported local frame
// keeps the successive rings from twisting at a vertical tangent.
function hose(points,r,n,cap=true){
  const pos=[],idx=[],shades=[];
  const p=points.map(v=>vec(v));
  const tangent=new T.Vector3(),right=new T.Vector3(0,0,1),up=new T.Vector3();
  for(let i=0;i<points.length;i++){
    tangent.subVectors(p[Math.min(p.length-1,i+1)],p[Math.max(i-1,0)]).normalize();
    if(Math.abs(tangent.dot(right))>.99)right.set(1,0,0);
    up.crossVectors(tangent,right).normalize();
    right.crossVectors(up,tangent).normalize();
    const rad=Array.isArray(r)?r[i]:r;
    for(let j=0;j<n;j++){
      const t=j/n*TAU;
      tmp.copy(p[i]).addScaledVector(right,Math.cos(t)*rad).addScaledVector(up,Math.sin(t)*rad);
      pos.push(tmp.x,tmp.y,tmp.z);
      shades.push(1);
      if(i){
        const a=(i-1)*n+j,b=(i-1)*n+(j+1)%n;
        idx.push(a,b,a+n,b,b+n,a+n);
      }
    }
  }
  if(cap)for(let j=1;j<n-1;j++){
    const t=pos.length/3-n;
    idx.push(0,j+1,j,t,t+j,t+j+1);
  }
  return build(pos,idx,shades);
}

// Bake short-range ambient occlusion once for each unique model. Sampling an
// occupancy grid rather than casting rays in the live scene keeps the occlusion
// stable on moving clothing, the sight, and the engraved metal edges.
const directions=[];
for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
  if(!i&&!j&&!k)continue;
  const q=1/Math.hypot(i,j,k);
  directions.push(i*q,j*q,k*q);
}
function bakeAO(pos,norm,index,flags,colors,enabled,tier){
  const count=pos.length/3;
  const rgba=new Float32Array(count*4);
  let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
  for(let i=0,k=0;i<pos.length;i+=3,k+=4){
    rgba[k]=colors[i];rgba[k+1]=colors[i+1];rgba[k+2]=colors[i+2];rgba[k+3]=1;
    const x=pos[i],y=pos[i+1],z=pos[i+2];
    x0=Math.min(x0,x);y0=Math.min(y0,y);z0=Math.min(z0,z);
    x1=Math.max(x1,x);y1=Math.max(y1,y);z1=Math.max(z1,z);
  }
  if(!enabled||count<350)return rgba;
  const scale=[1,.78,.58][tier];
  const cell=Math.max(.0039,Math.max(x1-x0,y1-y0,z1-z0)/163,y1-y0>1?.015:0)*scale;
  const nx=Math.ceil((x1-x0)/cell)+16,ny=Math.ceil((y1-y0)/cell)+16,nz=Math.ceil((z1-z0)/cell)+16;
  const stride=nx*ny,grid=new Uint8Array(stride*nz);
  const p=new Float32Array(pos.length);
  for(let i=0;i<pos.length;i+=3){
    p[i]=(pos[i]-x0)/cell+8;p[i+1]=(pos[i+1]-y0)/cell+8;p[i+2]=(pos[i+2]-z0)/cell+8;
  }
  for(let j=0;j<index.length;j+=3){
    const a=index[j]*3,b=index[j+1]*3,c=index[j+2]*3;
    if(flags[index[j]*4+2]===3||flags[index[j]*4+2]===10)continue;
    const x=p[a],y=p[a+1],z=p[a+2];
    const dx=p[b]-x,dy=p[b+1]-y,dz=p[b+2]-z;
    const ex=p[c]-x,ey=p[c+1]-y,ez=p[c+2]-z;
    const n=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy),Math.abs(dz),Math.abs(ex),Math.abs(ey),Math.abs(ez)));
    if(!n)continue;
    const inv=1/n;
    for(let t=0;t<=n;t++){
      const u=x+t*dx*inv,v=y+t*dy*inv,w=z+t*dz*inv;
      for(let l=0;l<=n-t;l++){
        grid[((u+l*ex*inv)|0)+nx*((v+l*ey*inv)|0)+stride*((w+l*ez*inv)|0)]=1;
      }
    }
  }
  const d=directions;
  for(let i=0,k=0;i<pos.length;i+=3,k+=4){
    if(flags[k+2]===3||flags[k+2]===4||flags[k+2]===10)continue;
    const a=norm[i],b=norm[i+1],c=norm[i+2];
    const x=p[i]+a*.81,y=p[i+1]+b*.81,z=p[i+2]+c*.81;
    let cast=0,light=0;
    for(let j=0;j<d.length;j+=3){
      const u=d[j],v=d[j+1],w=d[j+2];
      const weight=a*u+b*v+c*w;
      if(weight<.15)continue;
      light+=weight;
      if(grid[((x+u*1.23)|0)+nx*((y+v*1.23)|0)+stride*((z+w*1.23)|0)])cast+=weight;
      else if(grid[((x+u*2.7)|0)+nx*((y+v*2.7)|0)+stride*((z+w*2.7)|0)])cast+=weight*.75;
      else if(grid[((x+u*5.4)|0)+nx*((y+v*5.4)|0)+stride*((z+w*5.4)|0)])cast+=weight*.48;
    }
    rgba[k+3]=light>0?Math.max(.35-tier*.06,1-cast/light*(.88+tier*.11)):1;
  }
  return rgba;
}

export class Batch {
  constructor(distant=false,tier=0,hero=false){
    this.p=[]; this.n=[]; this.c=[]; this.a=[]; this.uv=[];
    this.indices=[]; this.joints=[]; this.weights=[];
    this.matrix=new T.Matrix4();
    this.joint=-1;this.skinBlend=null;this.softSkinRegions=[];
    this.distant=distant;
    this.tier=distant?0:tier;
    this.hero=hero;
  }
  under(xyz,rot,func,scale=UNIT){
    const parent=this.matrix;
    this.matrix=parent.clone().multiply(transform(xyz,rot,scale));
    func(this);
    this.matrix=parent;
    return this;
  }
  bone(id,xyz,func){this.joint=id;this.under(xyz,null,func);return this;}
  // Mark only the contiguous fabric surfaces authored for smooth skinning.
  // Equipment, plates and insignia are intentionally outside this scope.
  skinRegion(name,weightAt,shape){
    if(this.joint<0||this.skinBlend)throw Error('Invalid skin region '+name);
    const first=this.p.length/3,indexFirst=this.indices.length;
    this.skinBlend=weightAt;
    try{shape(this);}finally{this.skinBlend=null;}
    this.softSkinRegions.push({name,first,count:this.p.length/3-first,
      indexFirst,indexCount:this.indices.length-indexFirst});
    return this;
  }
  merge(g,mat,xyz=ZERO,rot=null,scale=UNIT,label=-1,wear=false){
    const offset=this.p.length/3;
    TA.multiplyMatrices(this.matrix,transform(xyz,rot,scale));
    nm.getNormalMatrix(TA);
    const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv,ao=g.attributes.occlusion;
    for(let i=0;i<p.count;i++){
      tmp.fromBufferAttribute(p,i).applyMatrix4(TA);
      nor.fromBufferAttribute(n,i).applyNormalMatrix(nm);
      this.p.push(tmp.x*.001,tmp.y*.001,tmp.z*.001);
      this.n.push(nor.x,nor.y,nor.z);
      const edge=wear?1-Math.max(Math.abs(n.getX(i)),Math.abs(n.getY(i)),Math.abs(n.getZ(i))):0;
      const light=(ao?.getX(i)??1)*(1+.35*edge);
      col.copy(mat.c).multiplyScalar(light);
      this.c.push(col.r,col.g,col.b);
      this.a.push(mat.r,mat.m,label>=64?10:label>=0?3:mat.f,edge);
      if((mat.f===9||mat.f===11)&&uv){
        this.uv.push(uv.getX(i),uv.getY(i));
      }else if(label>=0){
        // 4 columns, 16 rows. The bands include a transparent border.
        this.uv.push((label%4+.025+.95*uv.getX(i))/4,(Math.floor((label%64)/4)+.045+.91*(1-uv.getY(i)))/16);
      } else {
        const k=(mat.f===1?.00225:.00515);
        this.uv.push((tmp.z+tmp.x*.64+tmp.y*.13)*k,(tmp.y+tmp.x*.78-tmp.z*.1)*k);
      }
      if(this.joint>=0){
        const blend=this.skinBlend?.(tmp.x*.001,tmp.y*.001,tmp.z*.001,this.joint);
        if(blend){
          const [a,b,raw]=blend,w=clamp(raw);
          this.joints.push(a,b,0,0);this.weights.push(1-w,w,0,0);
        }else{this.joints.push(this.joint,0,0,0);this.weights.push(1,0,0,0);}
      }
    }
    if(g.index){for(let i=0;i<g.index.count;i++)this.indices.push(offset+g.index.getX(i));}
    else{for(let i=0;i<p.count;i++)this.indices.push(offset+i);}
    return this;
  }
  box(x,y,z,w,h,d,m,b=0,rot=null){
    if(this.distant){
      if(Math.max(w,h,d)<26||Math.min(w,h,d)<4)return this;
      b=0;
    }
    if(!b&&this.hero&&this.tier>1&&Math.min(w,h,d)>=3.6&&Math.max(w,h,d)>=17)b=.54;
    const g=b>0?boxForm(w,h,d,b):flatBox;
    return this.merge(g,m,[x,y,z],rot,b>0?UNIT:[w,h,d],-1,b>0);
  }
  ball(x,y,z,a,b,c,m,n=12,l=8,rot=null){
    if(this.distant){n=6;l=4;}
    if(this.tier&&Math.max(a,b,c)>11){n+=this.tier*2;l+=this.tier;}
    return this.merge(basic('s'+n+'/'+l,()=>new T.SphereGeometry(1,n,l)),m,[x,y,z],rot,[a,b,c]);
  }
  tube(a,b,r,m,n=12,r2=r,open=false){
    if(this.distant){
      if(r<6)return this;
      n=6;
    }
    const d=vec(b).sub(vec(a)),len=d.length();
    if(len<.0001)return this;
    const q=new T.Quaternion().setFromUnitVectors(yAxis,d.normalize());
    if(this.tier&&n>=10&&r>5)n=Math.round(n*(1+this.tier*.21));
    if(this.hero&&this.tier>1&&!open&&r>=5&&len>=5&&n>=12&&r2/r>.75&&r2/r<1.3){
      const g=basic('lip'+len+'/'+r+'/'+r2+'/'+n,()=>spunEdge(len,r,r2,n));
      return this.merge(g,m,vec(a).add(vec(b)).multiplyScalar(.5).toArray(),q,UNIT,-1,true);
    }
    const t=r2/r;
    const g=basic('c'+n+'/'+t+'/'+open,()=>new T.CylinderGeometry(t,1,1,n,1,open));
    return this.merge(g,m,vec(a).add(vec(b)).multiplyScalar(.5).toArray(),q,[r,len,r]);
  }
  cyl(axis,x,y,z,r,len,m,n=12,r2=r,open=false){
    const d=axis==='x'?0:axis==='y'?1:2;
    const a=[x,y,z],b=[...a];a[d]-=len/2;b[d]+=len/2;
    return this.tube(a,b,r,m,n,r2,open);
  }
  ring(x,y,z,r,t,m,n=20,k=6,rot=null){
    if(this.tier&&r>9)n=Math.round(n*(1+this.tier*.28));
    const ratio=t/r;
    return this.merge(basic('t'+ratio+'/'+n+'/'+k,()=>new T.TorusGeometry(1,ratio,k,n)),m,[x,y,z],rot,[r,r,r]);
  }
  loft(rows,m,n=14,shape=1,fold=0,phase=0,cap=true){
    if(this.distant){
      n=7;
      if(rows.length>5)rows=rows.filter((_,i)=>!(i%2)||i===rows.length-1);
    }else if(this.tier){
      n=Math.ceil(n*(1+this.tier*.29));
      if(fold&&this.tier===2&&rows.length>5){
        // Add compression folds between the larger sculpted silhouette sections.
        const more=[];
        for(let i=0;i<rows.length;i++){
          const a=rows[i],b=rows[i+1];more.push(a);
          if(!b||b[0]-a[0]<17)continue;
          const k=fold*(i%2===0?.52:-.61);
          more.push([(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,
            (a[3]+b[3])*.5+k,(a[4]+b[4])*.5-k*.47,((a[5]??1)+(b[5]??1))*.48]);
        }
        rows=more;
      }
    }
    return this.merge(loft(rows,n,shape,fold,phase,cap),m);
  }
  hose(points,r,m,n=8,cap=true){
    if(this.distant){
      if((Array.isArray(r)?r[0]:r)<7)return this;
      n=5;
    }else if(this.tier&&(Array.isArray(r)?r[0]:r)>4){
      n+=this.tier*2;
      if(this.tier===2&&points.length>2){
        const count=points.length-1;
        const spline=new T.CatmullRomCurve3(points.map(p=>vec(p)));
        points=spline.getPoints(count*2).map(p=>p.toArray());
        if(Array.isArray(r)){
          const values=[];
          for(let i=0;i<count;i++)values.push(r[i],(r[i]+r[i+1])*.5);
          values.push(r[count]);r=values;
        }
      }
    }
    return this.merge(hose(points,r,n,cap),m);
  }
  seam(points,m,width=.54,length=4.35){
    if(!this.tier)return this;
    // Dash placement is measured on the curve so threads retain a consistent
    // length through rounded hems and tight glove seams.
    const path=new T.CatmullRomCurve3(points.map(p=>vec(p)));
    path.arcLengthDivisions=28;
    const steps=Math.max(1,Math.round(path.getLength()/length));
    for(let i=0;i<steps;i++){
      const p=path.getPointAt((i+.075)/steps),q=path.getPointAt((i+.79)/steps);
      this.tube(p.toArray(),q.toArray(),width,m,4);
    }
    return this;
  }
  // Contoured panels are genuine surfaces. Each row is [x,y,z,radius].
  // Offset along cylindrical arcs normal to a bent centreline, with the seams
  // following the same silhouette instead of cutting through the fabric.
  gusset(rows,out,span,m,depth=1.75,thread=null){
    if(!this.tier||rows.length<2)return this;
    const points=rows.map(row=>vec(row));
    const path=new T.CatmullRomCurve3(points);
    const normal=vec(out).normalize(),p=new T.Vector3(),tangent=new T.Vector3();
    const binormal=new T.Vector3(),radial=new T.Vector3();
    const v=[],ind=[],ao=[],left=[],right=[];
    const nx=this.tier===1?6:10,ny=(rows.length-1)*this.tier;
    for(let i=0;i<=ny;i++){
      const t=i/ny,s=t*(rows.length-1),a=Math.min(rows.length-2,Math.floor(s));
      const r=T.MathUtils.lerp(rows[a][3],rows[a+1][3],s-a);
      path.getPoint(t,p);path.getTangent(t,tangent);
      binormal.crossVectors(normal,tangent).normalize();
      radial.crossVectors(tangent,binormal).normalize();
      for(let j=0;j<=nx;j++){
        const u=j/nx,angle=(u-.5)*span*(.77+.23*Math.sin(t*PI));
        const h=Math.min(1,Math.sin(u*PI)*2.4)*Math.min(1,Math.sin(t*PI)*3);
        const radius=r+h*depth;
        const pt=p.clone().addScaledVector(radial,radius*Math.cos(angle)).addScaledVector(binormal,radius*Math.sin(angle));
        const ix=v.length/3;
        v.push(pt.x,pt.y,pt.z);ao.push(.69+.31*h);
        if(j===1)left.push(pt.toArray());
        if(j===nx-1)right.push(pt.toArray());
        if(i&&j)ind.push(ix-nx-2,ix-1,ix-nx-1,ix-1,ix,ix-nx-1);
      }
    }
    this.merge(build(v,ind,ao),m);
    if(thread){
      this.seam(left,thread,.48,4.1);
      this.seam(right,thread,.48,4.1);
    }
    return this;
  }
  // Drape a rectangular pocket, badge or webbing over a sleeve. Flat caps use
  // additional longitudinal segments so the printing and zipper remain flush.
  wrap(radius,func){
    const index=this.p.length,inv=this.matrix.clone().invert(),old=this.wrapRadius;
    this.wrapRadius=radius;func(this);this.wrapRadius=old;
    const p=new T.Vector3(),n=new T.Vector3();
    for(let i=index;i<this.p.length;i+=3){
      p.fromArray(this.p,i).multiplyScalar(1000).applyMatrix4(inv);
      n.fromArray(this.n,i).transformDirection(inv);
      const s=Math.sin(p.x/radius),c=Math.cos(p.x/radius),r=radius+p.z;
      p.set(s*r,p.y,c*r-radius).applyMatrix4(this.matrix).multiplyScalar(.001).toArray(this.p,i);
      n.set(c*n.x+s*n.z,n.y,c*n.z-s*n.x).transformDirection(this.matrix).toArray(this.n,i);
    }
    return this;
  }
  patch(x,y,z,w,h,d,m){
    const n=Math.max(2,Math.ceil(w/6));
    return this.merge(basic('patch'+n,()=>new T.BoxGeometry(1,1,1,n,1,1)),m,[x,y,z],null,[w,h,d]);
  }
  // Profile points are [z,y]. Profiles are extruded across the weapon X axis.
  plate(points,width,m,b=0,x=0){
    const s=new T.Shape(points.map(p=>new T.Vector2(...p)));
    const g=new T.ExtrudeGeometry(s,{depth:width-2*b,bevelEnabled:b>0,bevelSize:b,bevelThickness:b,bevelSegments:this.tier>1?2:1,curveSegments:1});
    return this.merge(g,m,[x+width/2-b,0,0],[0,-HALF,0],UNIT,-1,this.tier>0);
  }
  label(x,y,z,w,h,id,m,rot=null){
    if(this.distant)return this;
    const g=this.wrapRadius?basic('curved-label',()=>new T.PlaneGeometry(1,1,8,1)):basic('label',()=>new T.PlaneGeometry(1,1));
    return this.merge(g,m,[x,y,z],rot,[w,h,1],id);
  }
  screen(x,y,z,w,h,m,rot=null){
    const g=basic('label',()=>new T.PlaneGeometry(1,1));
    return this.merge(g,m,[x,y,z],rot,[w,h,1]);
  }
  lens(x,y,z,r,m,rot=null){
    // A shallow convex optical surface. Radial UVs also describe the internal
    // pupil and coating, independent of the world-space brushed metal pattern.
    const steps=[24,32,44][this.tier];
    const shape=basic('lens'+steps,()=>{
      const p=[0,0,.085],norm=[0,0,1],uv=[.5,.5],idx=[];
      for(let i=1;i<=4;i++){
        const u=i*.25;
        for(let j=0;j<steps;j++){
          const a=TAU*j/steps,k=1+(i-1)*steps+j,l=1+(i-1)*steps+(j+1)%steps;
          const xx=u*Math.cos(a),yy=u*Math.sin(a);
          p.push(xx,yy,.085*(1.-u*u));
          norm.push(.237*xx,.237*yy,Math.sqrt(1.-.237*.237*u*u));
          uv.push(.5+xx*.5,.5+yy*.5);
          if(i===1)idx.push(0,k,l);
          else idx.push(k-steps,k,l,l,l-steps,k-steps);
        }
      }
      const geom=new T.BufferGeometry();
      geom.setAttribute('position',attrs(p,3));
      geom.setAttribute('normal',attrs(norm,3));
      geom.setAttribute('uv',attrs(uv,2));geom.setIndex(idx);
      return geom;
    });
    return this.merge(shape,{...m,f:11},[x,y,z],rot,[r,r,r]);
  }
  bake(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',attrs(this.p,3));
    g.setAttribute('normal',attrs(this.n,3));
    g.setAttribute('color',new T.BufferAttribute(bakeAO(this.p,this.n,this.indices,this.a,this.c,!this.distant,this.tier),4));
    g.setAttribute('gear',attrs(this.a,4));
    g.setAttribute('uv',attrs(this.uv,2));
    if(this.joints.length){
      g.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.joints,4));
      g.setAttribute('skinWeight',attrs(this.weights,4));
      if(this.softSkinRegions.length)g.userData.softSkinRegions=this.softSkinRegions.map(r=>({...r}));
    }
    g.setIndex(this.indices);
    g.computeBoundingBox();g.computeBoundingSphere();
    return g;
  }
}
