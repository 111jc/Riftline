import {BufferGeometry,BufferAttribute,DataUtils} from 'three';
import {Batch,HALF,PI,paint,trim,iron,glass,lit,cloth} from './op-geometry.js';
import {p,face,sides,top,mouth} from './op-longarms-parts.js';
import {stud,backStud,flute} from './op-sidearms-kit.js';
import {magazineCapacity} from './attachments.js';

const oxide=trim(0x525b57),dark=iron(0x30363a),ceramic=trim(0x665d4d);
const tape=cloth(0x494d42),sand=cloth(0x988366);
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const magnifiers=[0,0,0,3,6];
const emission=(proto,muzzle)=>[0,proto===5?117:150,proto===5?34:48,proto===5?58:84][muzzle];
const railBase=s=>s.railY??[36,30,35,29,54,21][s.proto];
const isTube=s=>s.action==='pump'||s.action==='tubeLoad';
const structuralStocks=new Set([14,17,23,30,47,49,56,59,66,74,78,79,84,85]);
const foreRail=new Map([[14,-42],[16,-32],[17,-36],[23,-33],[24,-33],[30,-27],[34,-31],[37,-16],
  [47,-32],[51,-29],[56,-29],[59,-33],[60,-23],[63,-29],[65,-24],[75,-28],[84,-37],[85,-37]]);

// The rig has two different magazine measurements: capacity in rounds,
// and mag, the coordinate of the feed. Only capacity is a gameplay quantity.
export function outfittedSpec(s,parts){
  const [muzzle,grip,,mag,optic]=parts;
  const result={...s,attachments:parts,capacity:magazineCapacity(s,mag),
    muzzle:s.muzzle-emission(s.proto,muzzle),quiet:s.quiet||muzzle===1};
  if(grip){
    const floor=foreRail.get(s.id)??((s.handY??(s.action==='pump'?-23:0))-28);
    result.handY=floor-[0,26,-6,-23][grip];
    if(grip===1)result.hand-=5;
  }
  if(optic){
    const short=s.proto===5;
    const y=railBase(s);
    const long=optic>2;
    const r=long?(optic===3?22:26):short?(optic===1?12:14):optic===1?19:20;
    result.radius=r;result.railY=y;
    result.sight=Math.max(y+r+(short?14:long?29:21),s.sight-(short?2:4));
    result.scope=long?'marksman':optic===1?'reflex':'tube';
    result.lens=short?s.lens:long?(optic===3?39:78):clamp(s.lens,-54,19);
    result.adsZ=long?result.lens+(optic===3?102:93):short?258:247;
    result.reticle=[0,0,2,3,1][optic];
    result.fieldScale=optic===3?11.71:11.04;
    result.magnification=magnifiers[optic];
  }
  return result;
}

function muzzleDevice(g,s,code){
  if(!code)return;
  const pistol=s.proto===5,y=s.muzzleY??(pistol?2:0),length=emission(s.proto,code);
  const tip=s.muzzle-length,r=pistol?17:s.proto===3?22.7:s.proto===4||s.heavy?24:20.5;
  g.under([0,y,tip],null,b=>{
    b.cyl('z',0,0,length-3,r+.94,18,p.blued,18);
    b.cyl('z',0,0,length-11,r+1.58,6,p.machined,18);
    flute(b,0,0,length-3,r+1,12,20,p.slot);
    if(code===1){
      b.cyl('z',0,0,length*.5,r,length-4,p.carbon,24);
      b.cyl('z',0,0,length*.55,r+1.71,length*.54,tape,22);
      for(let j=0;j<5;j++){
        const d=length*(.29+j*.13);
        b.cyl('z',0,0,d,r+2.38,4.7,j%2?dark:p.rubber,20);
      }
      if(b.tier)for(const k of sides)b.seam([[k*r*.67,r*.9,length*.3],[k*r*.67,r*.9,length*.8]],sand,.47,5.43);
      b.cyl('z',0,0,13,r+1,13,p.blued,22);
      b.label(0,r+1.91,length*.55,19,8,20,p.ink,top);
      mouth(b,0,r,s.proto===3?10.9:6.5);
    }else if(code===2){
      b.box(0,0,length*.51,r*2.04,r*1.76,length-1,dark,4);
      for(const k of sides)for(let j=0;j<2;j++){
        const at=length*(.235+.326*j);
        b.box(k*r*1.025,0,at,1.37,r*.94,length*.22,p.slot,.64,[-.26,0,0]);
        b.box(k*r*.431,r*.895,at,r*.44,1.37,length*.18,p.slot,.35);
        b.box(k*r*1.044,0,at+length*.121,.84,r*.92,1.36,p.bolt,.37,[-.26,0,0]);
      }
      mouth(b,0,r*.83,s.proto===3?10.8:7.21);
    }else{
      b.cyl('z',0,0,length*.5,r-.9,length-2,ceramic,22);
      for(let j=0;j<5;j++)b.cyl('z',0,0,13+j*(length-29)/5,r+.63,4.1,p.blued,19);
      b.cyl('z',0,0,6,r+1.91,9,oxide,20);
      mouth(b,0,r+1.71,s.proto===3?11:7.19);
    }
  });
}
function underbarrel(g,s,code){
  const z=s.hand-(code===1?5:0);
  const y=foreRail.get(s.id)??((s.handY??(s.action==='pump'?-23:0))-28);
  g.box(0,y,z,36,18,65,dark,3.24);
  for(const k of sides){
    g.box(18*k,y-1,z,6,14,60,oxide,1.68);
    for(const dz of [-21,21])stud(g,k,21,y-1,z+dz,3.14);
  }
  if(code===1){
    g.plate([[z-21,y-6],[z+21,y-6],[z+13,y-23],[z+16,y-77],[z-14,y-78],[z-14,y-19]],32,p.rubber,3.6);
    g.cyl('y',0,y-79,z,19,10,p.blued,16);
    for(let i=0;i<8;i++)g.box(0,y-18-i*7.12,z,35,4,31,p.rib,1.8);
    g.cyl('y',0,y-85,z,12,3,p.machined,11);
  }else if(code===2){
    g.plate([[z-62,y+2],[z-54,y-18],[z+12,y-47],[z+44,y-36],[z+48,y-8],
      [z+32,y-3],[z+31,y-22],[z+12,y-28],[z-29,y-8]],34,ceramic,2.88);
    for(let j=0;j<6;j++)g.box(0,y-20-j*3.4,z-38+j*8.03,36,5.27,6.3,p.rubber,1.51,[.417,0,0]);
  }else{
    g.box(0,y-9,z,42,8,84,p.rubber,2.3);
    for(const side of sides){
      g.box(side*24,y+6,z,9,35,79,p.wrap,3.24);
      for(let i=0;i<8;i++)g.box(side*28.4,y+7,z-32+i*9.27,3,26,4.5,p.rubber,.98,[.24,0,0]);
    }
  }
}
// Remove the rear furniture before putting on a skeleton stock. Only the
// crossing triangles need new vertices. The original geometry remains shared.
// Integrated bullpup and buffer housings take an exterior brace instead.
function removeStock(source,plane){
  const index=source.index.array,position=source.attributes.position;
  const original=position.array,total=position.count;
  let cuts=0;
  for(let k=0;k<index.length;k+=3){
    const a=original[index[k]*3+2]<=plane,b=original[index[k+1]*3+2]<=plane,c=original[index[k+2]*3+2]<=plane;
    if(a!==b||a!==c)cuts++;
  }
  const output=new BufferGeometry(),attributes=[];
  for(const [key,attr] of Object.entries(source.attributes)){
    // Decode half floats before interpolating a cut triangle. Integer
    // arithmetic on the encoded bit patterns would corrupt UVs and wear.
    const src=attr.isFloat16BufferAttribute?Float32Array.from(attr.array,DataUtils.fromHalfFloat):attr.array;
    const dest=new src.constructor(attr.itemSize*(total+cuts*2));
    dest.set(src);
    attributes.push({src,dest,width:attr.itemSize});
    output.setAttribute(key,new BufferAttribute(dest,attr.itemSize,attr.normalized));
  }
  const points=output.attributes.position.array;
  for(let j=0;j<points.length;j+=3)if(points[j+2]>plane){
    points[j]=points[j+1]=0;points[j+2]=plane;
  }
  let next=total;
  const triangles=[],ring=[];
  for(let k=0;k<index.length;k+=3){
    ring.length=0;
    let a=index[k+2],az=original[3*a+2];
    for(let j=0;j<3;j++){
      const b=index[k+j],bz=original[3*b+2];
      if((az<=plane)!==(bz<=plane)){
        const t=(plane-az)/(bz-az);
        for(const attr of attributes){
          const {src,dest,width}=attr;
          for(let d=0;d<width;d++)dest[next*width+d]=src[a*width+d]*(1-t)+src[b*width+d]*t;
        }
        ring.push(next++);
      }
      if(bz<=plane)ring.push(b);
      a=b;az=bz;
    }
    if(ring.length>=3)triangles.push(ring[0],ring[1],ring[2]);
    if(ring.length===4)triangles.push(ring[0],ring[2],ring[3]);
  }
  output.name=source.name;output.setIndex(triangles);
  output.computeBoundingBox();output.computeBoundingSphere();
  return output;
}
// Find the actual top of a traditional dropped stock. An end point test
// alone misses the middle of the long, slanted faces on lever-action rifles.
function combAt(body,z){
  const p=body.attributes.position.array,a=body.index.array;
  let y=-Infinity;
  for(let j=0;j<a.length;j+=3)for(let k=0;k<3;k++){
    const u=a[j+k]*3,v=a[j+(k+1)%3]*3;
    const t=(z*.001-p[u+2])/(p[v+2]-p[u+2]);
    if(t>=0&&t<=1)y=Math.max(y,1000*(p[u+1]+t*(p[v+1]-p[u+1])));
  }
  return y;
}
function stockDevice(g,body,s,code,cut){
  if(!code)return;
  const p0=body.attributes.position;
  let z=body.boundingBox.max.z*1000,lo=1e4,hi=-1e4,w=17,topY=-1e4;
  for(let i=0;i<p0.count;i++){
    const x=p0.getX(i)*1000,y=p0.getY(i)*1000,d=z-p0.getZ(i)*1000;
    if(d<24){lo=Math.min(lo,y);hi=Math.max(hi,y);w=Math.max(w,Math.abs(x));}
    if(d>54&&d<127&&y<48)topY=Math.max(topY,y);
  }
  hi=clamp(hi,-13,40);lo=clamp(lo,-168,hi-57);w=clamp(w,18,36);
  const center=(hi+lo)*.5,height=hi-lo;
  if(code===1){
    const pitch=s.buttPitch??(s.id===43?.147:0);
    if(pitch){
      // Estimate the original pad plane at mid-height, so the toe and
      // heel both stay seated on a slanted shoulder stock.
      let depth=-Infinity;
      for(let i=0;i<p0.count;i++){
        const v=p0.getZ(i)*1000-(p0.getY(i)*1000-center)*Math.tan(pitch);
        depth=Math.max(depth,v);
      }
      z=depth;
    }
    g.under([0,center,z],[pitch,0,0],b=>{
      b.box(0,0,4,w*2+4,height,16,oxide,4.61);
      b.box(0,0,16,w*2+7,height+5,18,p.rubber,6.13);
      for(let i=0;i<12;i++){
        const y=(i/11-.5)*(height-16);
        b.box(0,y,25,w*2-3,3.56,2.77,p.rib,1.37);
      }
      for(const k of sides)for(let i=0;i<6;i++)b.box(k*(w+3.31),(i-2.5)*height*.126,12,1.13,6,13,p.slot,.41);
    });
  }else if(code===2){
    const span=Math.min(97,Math.max(57,z-129));
    const c=Math.min(z-span*.5-21,s.adsZ-span*.5-21);
    const anchors=[c-span*.32,c+span*.32];
    const seats=anchors.map(at=>combAt(body,at));
    const high=Math.max(...seats);
    const cap=clamp(Number.isFinite(high)?high+15:topY+5,-126,s.sight-s.radius-17);
    for(let i=0;i<seats.length;i++){
      const y=seats[i],h=cap-y-8;
      if(Number.isFinite(y)&&h>8){
        g.box(0,y+h*.5-4,anchors[i],23,h+4,17,p.blued,2.5);
        for(const k of sides)stud(g,k,11.7,y+3.6,anchors[i],2.56);
      }
    }
    g.box(0,cap-9,c,2*w+8,23,span,oxide,4.35);
    g.box(0,cap+4,c,2*w+13,11.5,span+4,tape,5.23);
    for(const side of sides){
      g.box((w+4)*side,cap-9,c,5.48,23,span*.59,p.rubber,1.86);
      g.label((w+6.83)*side,cap-8,c,span*.37,7,42,p.ink,face(side));
      for(const offset of [-.38,.38])stud(g,side,w+4,cap-10,c+span*offset,3.4);
    }
    if(g.tier)for(const side of sides)g.seam([[(w-1)*side,cap+10,c-span*.41],[(w-1)*side,cap+10,c+span*.41]],sand,.57,5.9);
  }else if(cut){
    let topEdge=10,bottom=-28,halfWidth=20;
    const seam=body.attributes.position;
    for(let j=0;j<seam.count;j++)if(Math.abs(seam.getZ(j)*1000-cut)<.11){
      const y=seam.getY(j)*1000;
      topEdge=Math.max(topEdge,y);bottom=Math.min(bottom,y);
      halfWidth=Math.max(halfWidth,Math.abs(seam.getX(j))*1000);
    }
    const plateHeight=topEdge-bottom+7,plateY=(topEdge+bottom)*.5;
    g.box(0,plateY,cut,2*halfWidth+5,plateHeight,18,dark,3.87);
    g.box(0,plateY,cut+10,44,plateHeight*.81,9,oxide,2.48);
    const toe=clamp(s.proto===1?248:s.proto===4?318:291,cut+93,347);
    const high=clamp(topEdge-11,-9,8),low=clamp(bottom+8,-47,-17);
    g.box(0,-41,toe-12,37,113,21,dark,4.72);
    g.box(0,-42,toe,42,121,13,p.rubber,4.43);
    for(const k of sides){
      const x=16*k;
      g.tube([x,high,cut+7],[x,5,toe-14],6.06,p.machined,11);
      g.tube([x,low,cut+7],[x,-84,toe-15],5.36,ceramic,10);
      g.tube([x,-77,toe-15],[x,6,toe-55],4.55,p.blued,9);
      g.box(x,-54,toe-24,8,71,21,p.carbon,2.2,[.16,0,0]);
      stud(g,k,22,-58,toe-22,4.19);
      stud(g,k,halfWidth+3,plateY,cut,4.4);
    }
    g.box(0,8,toe-54,43,13,66,p.rubber,4);
    g.label(0,plateY,cut+14.66,23,8,62,p.ink);
  }else{
    g.box(0,center,z+3,w*2+8,height,12,dark,3.16);
    for(const k of sides){
      g.tube([k*(w+2),hi-11,z],[k*(w+4),hi-15,z-106],5.04,p.machined,10);
      g.tube([k*(w+3),lo+11,z],[k*(w+4),hi-15,z-106],5.62,ceramic,10);
      g.box(k*(w+4),hi-15,z-100,9,19,21,p.blued,2.16);
      stud(g,k,w+9,hi-15,z-100,4.13);
      stud(g,k,w+3,lo+14,z,3.99);
    }
    g.box(0,hi-15,z-101,w*2+6,9,15,p.rubber,2.8);
    g.label(0,center,z+9.16,28,9,62,p.ink);
  }
}

const magazineRatio=code=>code===1?1.287:code===3?.783:1;
// These three imported drum shells turn about X, with slightly elliptical
// cast covers after their controls and feed neck are aligned to the rig.
const transverseCovers={
  27:[-147.5,83.5,99.5,41.2],
  82:[-126,72,68,41.4],
  91:[-147,69.2,79.5,34.2]
};
function reshapeMag(source,s,code){
  const geometry=source.clone(),b=source.boundingBox,pos=geometry.getAttribute('position');
  const ratio=magazineRatio(code),drum=s.action==='drum';
  const top=s.proto===5||s.heelFeed||s.id===34?-.133:drum?-.034:Math.max(b.min.y+.038,-.068);
  const centerZ=(b.min.z+b.max.z)*.5,centerX=(b.min.x+b.max.x)*.5;
  const radial=Math.sqrt(ratio),normal=geometry.attributes.normal;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    if(y>=top)continue;
    let sx=1,sy=1,sz=1,dx=0,dz=0;
    if(drum){
      const t=clamp((top-y)/.021,0,1),rate=t*(radial-1),derivative=t<1?(1-radial)/.021:0;
      const rx=transverseCovers[s.id]?.18:1,rz=transverseCovers[s.id]?1:.18;
      sx+=rate*rx;sy+=rate+(y+.055)*derivative;sz+=rate*rz;
      dx=(x-centerX)*rx*derivative;dz=(z-centerZ)*rz*derivative;
      pos.setXYZ(i,x+(x-centerX)*rate*rx,y+(y+.055)*rate,z+(z-centerZ)*rate*rz);
    }else{
      const t=clamp((top-y)/.035,0,1);
      sx+=(ratio-1)*t*.049;sy=ratio;
      dx=t<1?x*(1-ratio)*.049/.035:0;
      pos.setXYZ(i,x*sx,top+(y-top)*ratio,z);
    }
    // Transform the baked bevel normals with the inverse transpose of
    // the local stretch, retaining the original hard edges and UV seams.
    const nx=normal.getX(i)/sx,nz=normal.getZ(i)/sz,ny=(normal.getY(i)-nx*dx-nz*dz)/sy;
    const n=Math.hypot(nx,ny,nz)||1;
    normal.setXYZ(i,nx/n,ny/n,nz/n);
  }
  geometry.computeBoundingBox();geometry.computeBoundingSphere();
  return geometry;
}
// Recover the actual heel plane from the built mesh. Extending a curved
// magazine changes its rake, so the lowest vertex alone is not a seat.
const heelCache=new WeakMap();
export function floorplateSeat(geometry){
  const cached=heelCache.get(geometry);
  if(cached)return cached;
  const {min}=geometry.boundingBox;
  const p=geometry.attributes.position.array,idx=geometry.index.array;
  let best=0,seat=null;
  for(let j=0;j<idx.length;j+=3){
    const a=idx[j]*3,b=idx[j+1]*3,c=idx[j+2]*3;
    if(Math.min(p[a+1],p[b+1],p[c+1])>min.y+.009)continue;
    const dx=p[b]-p[a],dy=p[b+1]-p[a+1],dz=p[b+2]-p[a+2];
    const ex=p[c]-p[a],ey=p[c+1]-p[a+1],ez=p[c+2]-p[a+2];
    const projected=dx*ez-ex*dz;
    if(projected<=best)continue;
    const slope=(dy*ex-dx*ey)/projected;
    if(Math.abs(slope)>1.25||Math.abs(dy*ez-dz*ey)>projected*.12)continue;
    const left=Math.min(p[a],p[b],p[c]),right=Math.max(p[a],p[b],p[c]);
    const front=Math.min(p[a+2],p[b+2],p[c+2]),back=Math.max(p[a+2],p[b+2],p[c+2]);
    if(back-front<.024||right-left<.017)continue;
    best=projected;
    const pitch=Math.atan(slope),z=(front+back)*.5;
    seat={x:(left+right)*500,y:(p[a+1]+(p[a+2]-z)*slope)*1000,z:z*1000,
      w:(right-left)*1000+3,d:(back-front)*1000/Math.cos(pitch)+3,pitch};
  }
  // Rounded ammunition packs have no flat floor. Fit a narrow saddle.
  if(!seat){
    let u=Infinity,v=-Infinity,l=Infinity,r=-Infinity;
    for(let i=0;i<p.length;i+=3)if(p[i+1]<min.y+.011){
      u=Math.min(u,p[i+2]);v=Math.max(v,p[i+2]);
      l=Math.min(l,p[i]);r=Math.max(r,p[i]);
    }
    seat={x:500*(l+r),w:Math.max(24,(r-l)*1000),y:min.y*1000,
      z:500*(u+v),d:clamp((v-u)*1000,26,71),pitch:0};
  }
  heelCache.set(geometry,seat);
  return seat;
}
function magazineFittings(g,geometry,s,code){
  if(s.action==='drum'){
    const {min,max}=geometry.boundingBox;
    const x=500*(min.x+max.x),z=500*(min.z+max.z),low=min.y*1000;
    const cover=transverseCovers[s.id],factor=Math.sqrt(magazineRatio(code)),axisScale=1+(factor-1)*.18;
    const rad=(cover?cover[1]*.85:67.1)*factor,ctr=-55+((cover?cover[0]:s.magY)+55)*factor;
    for(const side of sides){
      const axis=cover?'x':'z';
      const xx=x+(cover?side*(max.x-min.x)*475:0);
      const zz=cover?z:z+side*48.2*axisScale;
      g.cyl(axis,xx,ctr,zz,16,12,code===2?p.amber:oxide,13);
      g.cyl(axis,xx,ctr,zz,8.54,16,p.carbon,9);
      // The hub projects beyond the stamped cover. Seat the ring on the
      // cover itself, not the furthest vertex of the central axle.
      const at=[cover?x+side*cover[3]*axisScale:x,ctr,cover?z:z+side*39.65*axisScale];
      g.under(at,null,b=>b.ring(0,0,0,rad,2.8,code===1?ceramic:p.blued,24,6,cover?[0,HALF,0]:null),
        [1,1,cover?cover[2]/cover[1]:1]);
    }
    if(code===2)g.hose([[x-27,low+12,z],[x-23,low-12,z],[x,low-16,z],[x+23,low-12,z],[x+27,low+12,z]],4.86,tape,8);
    return;
  }
  const {x,y,z,w,d,pitch}=floorplateSeat(geometry);
  g.under([x,y,z],[pitch,0,0],b=>{
    if(code===2){
      b.box(0,3,0,w+4,16,d+5,p.wrap,3.13);
      b.hose([[-w*.34,4,0],[-w*.43,-19,0],[0,-25,0],[w*.43,-19,0],[w*.34,4,0]],4.2,p.rubber,8);
      b.box(0,4,d*.5+3,w*.56,6,2.16,p.amber,.73);
    }else{
      b.box(0,0,0,w+5,11,d+2,code===1?ceramic:p.gray,2.41);
      for(const side of sides){
        b.box(side*(w*.5+2.87),0,0,2.41,6,d*.7,p.carbon,.69);
        b.box(side*(w*.5+4.13),0,0,1.1,2,d*.48,code===1?p.amber:p.ink);
      }
    }
  });
}

// Scope identity and the aiming centres change together. The transparent sight
// film and the magnified view are owned by op-arms and share these anchors.
export function makeOpticalUnit(g,s,h,code,m=oxide){
  const {sight:y,lens:z,radius:r}=s,small=s.proto===5,rail=railBase(s);
  const tube=code===2,zoom=code>=3,length=zoom?(code===3?137:247):tube?(small?29:56):(small?18:26);
  const mid=z-length*.5,span=zoom?(code===3?91:136):small?37:60;
  const mount=zoom?(code===3?-24:-46):mid;
  const width=small?16:21;
  const bottom=y-r-3;
  g.box(0,rail+4,mount,width*2,9,span,p.carbon,2.24);
  g.box(0,(rail+bottom)*.5+3,mount,width*2-6,Math.max(5,bottom-rail-1),span-8,m,2.15);
  for(const k of sides){
    g.box(k*(width-2),rail+4,mount,8.17,9.15,span-5,p.blued,1.4);
    for(const off of [-.32,.32])stud(g,k,width+2,rail+4,mount+span*off,small?2.22:3.1);
  }
  if(code===1){
    const thick=small?3:4,corner=small?4:6.2;
    g.box(0,y-r-2.15,mid,2*r+2*thick+2,6,length+4,p.blued,1.81);
    for(const k of sides){
      g.box(k*(r+thick*.5),y-corner*.5,mid,thick,2*r+2-corner,length,p.carbon,1.22);
      g.box(k*(r+thick*.5-corner*.5),y+r-corner*.33,mid,thick,corner*1.83,length,p.carbon,1.15,[0,0,k*.789]);
      backStud(g,k*(r+thick*.5),y-r+1.9,z+.46,1.46);
      g.box(k*(r+thick+.28),y-6,mid,2.13,r,length*.83,m,.89);
      g.cyl('z',k*(r+.7),y-r+7,z+1,1.17,1.62,lit(0xb7d397),8);
    }
    g.box(0,y+r+thick*.5,mid,2*r-1.4*corner,thick,length,p.carbon,1.08);
    g.box(0,y+r+thick,mid,2*r-1.72*corner,1.53,length-3,m,.59);
    g.box(0,bottom-3,z,2*r+3,9.42,9.7,p.blued,1.4);
    g.label(0,bottom-3,z+5.03,r*1.44,4.53,24,p.ink);
  }else if(tube){
    const thick=small?3.7:5.12;
    h.tunnel(g,0,y,mid,r,thick,length,p.blued,30);
    for(const k of sides)h.tunnel(g,0,y,mid+k*(length*.5-3.19),r+.22,thick+1.33,6,m,26);
    h.dial(g,0,y+r+thick+3,mid,small?6.58:9.3,8,p.machined);
    g.cyl('z',-r-thick,y-r*.43,mid,small?5.9:8.18,length,p.carbon,12);
    backStud(g,-r-thick,y-r*.43,z,3.65);
    g.ring(0,y,z+1.44,r+2.38,.81,p.bolt,32,5);
    flute(g,0,y,z-4,r+thick+1.45,8,28,p.carbon);
  }else{
    const front=z-length,flared=code===4,R=flared?31.7:26.4;
    g.cyl('z',0,y,mid,17.2,length-7,p.carbon,24);
    g.cyl('z',0,y,front+28,R,55,m,24);
    g.cyl('z',0,y,front+64,R,33,p.blued,24,17);
    g.lens(0,y,front+.14,R-3,glass(0x26575b),[0,PI,0]);
    g.ring(0,y,front,R-1,1.93,p.rubber,25,6);
    g.cyl('z',0,y,z-25,r+5.4,48,p.blued,24);
    g.ring(0,y,z,r+4.52,2.87,p.rubber,29,6);
    g.ring(0,y,z+1.11,r+1.17,1.51,p.edge,32,6);
    g.lens(0,y,z+.31,r-.23,flared?glass(0x254f6a):glass(0x70462c));
    h.dial(g,0,y+24,mid,flared?16.8:12.37,flared?23:15,p.blued);
    h.dial(g,-24,y,mid,12.67,17,dark,[0,0,HALF]);
    flute(g,0,y,z-12,r+5.77,15,32,m);
    for(const k of sides){
      g.cyl('z',0,y,mount+k*span*.32,21.8,13,m,20);
      g.box(0,y-16,mount+k*span*.32,24,24,13,p.carbon,2);
    }
    if(g.tier){
      g.label(0,y+r+5.61,z-29,32,7,flared?97:95,p.ink,top);
      g.ring(0,y,z-21,r+5.58,1.25,p.machined,26,6);
      g.ring(0,y,z-40,r+5.84,1.53,m,26,6);
    }
  }
}

// Share stock geometry across builds. The returned list is the complete set
// of private buffers to dispose when a slot, quality profile or gun changes.
export function fitAccessories(base,s,h,parts,tier){
  const [muzzle,grip,stock,mag,optic]=parts,owned=[];
  const shape={...base},result=outfittedSpec(s,parts);
  const frame=new Batch(false,tier,true),moving=new Batch(false,tier,true);
  const save=(key,batch)=>{
    if(!batch.p.length)return;
    const geometry=batch.bake();geometry.name=s.name+' | '+key;
    shape[key]=geometry;owned.push(geometry);
  };
  if(muzzle)muzzleDevice(frame,s,muzzle);
  let cut=0;
  if(stock===3&&!structuralStocks.has(s.id)&&base.body.boundingBox.max.z>.218){
    cut=s.proto===1?117:147;
    shape.body=removeStock(base.body,cut*.001);owned.push(shape.body);
  }
  if(stock)stockDevice(frame,cut?shape.body:base.body,result,stock,cut);
  if(grip)underbarrel(s.action==='pump'?moving:frame,s,grip);
  if(mag){
    if(isTube(s)){
      const dual=s.id===38||s.id===84,y=dual?-24:-32;
      const tip=s.muzzle+(mag===1?0:58);
      for(const x of dual?[-14.6,14.6]:[0]){
        const r=dual?14.56:16.77;
        frame.cyl('z',x,y,tip+52,r,98,mag===1?ceramic:oxide,15);
        frame.cyl('z',x,y,tip,r+1.13,12,mag===1?dark:p.amber,14);
        if(s.id===3)frame.box(0,-19,tip+69,23,39,12,p.blued,3.41);
        flute(frame,x,y,tip+24,r+.17,24,14,p.carbon);
      }
    }else{
      if(mag!==2){
        shape.mag=reshapeMag(base.mag,s,mag);owned.push(shape.mag);
      }
      const fittings=new Batch(false,tier,true);
      magazineFittings(fittings,shape.mag,s,mag);save('magFittings',fittings);
    }
  }
  if(optic){
    const optical=new Batch(false,tier,true);
    makeOpticalUnit(optical,result,h,optic,paint(s.base));save('optic',optical);
  }
  save('frameFittings',frame);save('pumpFittings',moving);
  return {shape,owned,spec:result};
}
