// Specialist equipment. All profiles and fitting stations are measured in the
// bind space of Faultline.Male.04, in mm. Frames are right-handed on both arms.
import {BufferGeometry,Float32BufferAttribute,Vector3,CatmullRomCurve3} from 'three';

export const sides=[-1,1];
export const side=s=>s>0?'.L':'.R';
export const mix=(a,b,t)=>a+(b-a)*t;
export const clamp=x=>Math.min(1,Math.max(0,x));
export const sn=(x,p)=>Math.sign(x)*Math.pow(Math.abs(x),p);
export const {sin,cos,PI}=Math;
export const tau=2*PI;
export const identity=(x,y,z)=>[x,y,z];
export const offset=(f,dx,dy,dz)=>(x,y,z)=>f(dx+x,dy+y,dz+z);
export function frame(cx,cy,cz,yaw=0,pitch=0,roll=0,parent=identity){
  const a=cos(yaw),b=sin(yaw),m=cos(pitch),n=sin(pitch),p=cos(roll),q=sin(roll);
  return (x,y,z)=>{
    const u=p*x-q*y,v=q*x+p*y,w=n*v+m*z;
    return parent(cx+a*u+b*w,cy+m*v-n*z,cz-b*u+a*w);
  };
}
// Longitudinal station is measured along shoulder -> wrist. A radial angle
// of zero faces the front. PI/2 faces out along the normal of the sleeve.
export function arm(s,station,radius=0,angle=0){
  const c=cos(angle),a=sin(angle);
  return (x,y,z)=>{
    const h=station-y,r=c*x+s*a*(radius+z);
    return [s*(193+.61566*h)+.78801*r,1461-.78801*h+s*.61566*r,-s*a*x+c*(radius+z)];
  };
}
export function outline(w,h,r=5){
  const x=w/2,y=h/2,d=Math.min(r,x*.95,y*.95);
  return [[-x+d,-y],[x-d,-y],[x,-y+d],[x,y-d],[x-d,y],[-x+d,y],[-x,y-d],[-x,-y+d]];
}

export function specialist(k){
  const d=k.detail, near=d===2, n=(a,b,c)=>near?a:d?b:c;
  // Fine paint nicks are sampled on the actual triangles, including the
  // bevels. Attaching each point with the same skin as the underlying plate
  // avoids projecting a flat decal across a curved moving shoulder.
  function worn(bone,g,opt){
    if(!near||!opt.wear)return;
    const p=g.attributes.position,idx=g.index.array;
    let seed=(Math.floor(5003*p.getX(0)+107*p.getY(0)+919*p.getZ(0)))>>>0;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const out=[],uvColor=[];
    const a=new Vector3(),b=new Vector3(),c=new Vector3(),u=new Vector3(),v=new Vector3(),normal=new Vector3();
    const axis=new Vector3(),cross=new Vector3(),pos=new Vector3(),point=new Vector3();
    for(let j=0;j<idx.length;j+=3){
      a.fromBufferAttribute(p,idx[j]);b.fromBufferAttribute(p,idx[j+1]);c.fromBufferAttribute(p,idx[j+2]);
      u.subVectors(b,a);v.subVectors(c,a);normal.crossVectors(u,v);
      const area=normal.length()*.5;
      if(area<18||opt.skipWear&&(opt.skipWear(a)||opt.skipWear(b)||opt.skipWear(c)))continue;
      normal.normalize();
      const count=Math.min(5,Math.floor(area*(opt.density??.00082)+rand()));
      for(let i=0;i<count;i++){
        const t=.04+.9*rand(),s=.05+.52*rand()**2;
        const gain=.56+.51*rand(),length=1.45+Math.min(12,Math.sqrt(area)*.51)*rand()**2;
        pos.copy(a).addScaledVector(u,t*(1-s)).addScaledVector(v,s).addScaledVector(normal,.43);
        axis.copy(u).multiplyScalar(.28+rand()).addScaledVector(v,rand()-.55).normalize();
        cross.crossVectors(normal,axis).multiplyScalar(.3+.62*rand());
        point.copy(pos).sub(cross);out.push(point.x,point.y,point.z);
        point.copy(pos).addScaledVector(axis,length);out.push(point.x,point.y,point.z);
        point.copy(pos).add(cross);out.push(point.x,point.y,point.z);
        for(const value of [gain,gain*.69,gain])uvColor.push(value,value,value);
      }
    }
    if(!out.length)return;
    const scratch=new BufferGeometry();
    scratch.setAttribute('position',new Float32BufferAttribute(out,3));
    scratch.setAttribute('color',new Float32BufferAttribute(uvColor,3));
    scratch.computeVertexNormals();
    k.geo(bone,opt.wear,scratch,{mat:'hard'});
  }
  // Quad patches for hoods, straps, curved lenses and bespoke cloth profiles.
  // Horizontal derivative crossed with vertical derivative points outwards.
  function grid(bone,color,nu,nv,sample,opt={}){
    const cols=opt.wrap?nu:nu+1;
    const pos=[],idx=[],colors=opt.shade?[]:null;
    for(let j=0;j<=nv;j++)for(let i=0;i<cols;i++){
      const p=sample(i/nu,j/nv,i,j);
      pos.push(p[0],p[1],p[2]);
      if(colors){
        const s=opt.shade(p,i/nu,j/nv,i,j);
        if(typeof s==='number')colors.push(s,s,s);
        else colors.push(s[0],s[1],s[2]);
      }
      if(j<nv&&i<nu){
        const a=j*cols+i,b=j*cols+(i+1)%cols;
        if(opt.invert)idx.push(a,a+cols,b,b,a+cols,b+cols);
        else idx.push(a,b,a+cols,b,b+cols,a+cols);
      }
    }
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(pos,3));
    if(colors)g.setAttribute('color',new Float32BufferAttribute(colors,3));
    g.setIndex(idx);
    g.computeVertexNormals();
    k.geo(bone,color,g,opt);
    worn(bone,g,opt);
  }
  function rings(bone,color,levels,opt={}){
    const {n:sides=n(32,20,10),power=1,warp,at=identity}=opt;
    grid(bone,color,sides,levels.length-1,(u,t,i,j)=>{
      const a=tau*u,[y,rx,rz,cx=0,cz=0]=levels[j];
      const x=cx+rx*sn(sin(a),power),z=cz+rz*sn(cos(a),power);
      return warp?at(...warp(x,y,z,a,t,j)):at(x,y,z);
    },{...opt,wrap:true});
  }
  // Layered plate, built on a convex outline. The front can be swept over a
  // curved local frame and all accessory geometry can use that same frame.
  function plate(bone,color,f,contour,depth,opt={}){
    const pts=contour;
    const N=pts.length;
    let x0=0,y0=0,area=0;
    for(let i=0;i<N;i++){
      const [x,y]=pts[i],[u,v]=pts[(i+1)%N];
      area+=x*v-y*u; x0+=x/N; y0+=y/N;
    }
    const poly=area<0?pts.slice().reverse():pts;
    const face=opt.crown??0;
    const edge=opt.edge??.92;
    const layers=near&&!opt.simple?[[edge,0,.52],[1,.2,.72],[1,.76,.83],[edge,.99,1.14],[edge*.92,1,1]]:
      d&&!opt.simple?[[.99,0,.56],[1,.78,.9],[edge,1,1.05]]:[[1,0,.58],[1,1,1]];
    const pos=[],colors=[],idx=[];
    const cap=(z,tint)=>{
      const a=pos.length/3;
      pos.push(...f(x0,y0,z));
      colors.push(tint,tint,tint);return a;
    };
    for(let j=0;j<layers.length;j++)for(let i=0;i<N;i++){
      const [u,v]=poly[i],[s,z,h]=layers[j];
      pos.push(...f(mix(x0,u,s),mix(y0,v,s),depth*z));
      const t=near?h*(1+.052*sin(i*171+j*53+u+v)):h;
      colors.push(t,t,t);
      const a=i+j*N,b=(i+1)%N+j*N;
      if(j+1<layers.length)idx.push(a,b,a+N,b,b+N,a+N);
    }
    const back=cap(0,.6),front=cap(depth+face,1);
    const row=(layers.length-1)*N;
    for(let i=0;i<N;i++){
      const b=(i+1)%N;
      idx.push(back,b,i,front,row+i,row+b);
    }
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(pos,3));
    g.setAttribute('color',new Float32BufferAttribute(colors,3));
    g.setIndex(idx);
    g.computeVertexNormals();
    k.geo(bone,color,g,opt);
    worn(bone,g,opt);
  }
  function panel(bone,color,f,w,h,depth,r=5,opt={}){
    plate(bone,color,f,outline(w,h,r),depth,opt);
  }
  function wire(bone,color,pts,r=2,opt={}){
    k.tube(bone,color,pts,r,{n:5,segments:Math.max(5,Math.floor(pts.length*1.65)),...opt});
  }
  function seam(bone,color,f,w,h,z,r=5,thickness=1.6,opt={}){
    // Additional straight tangents keep Catmull-Rom from bulging outside the
    // supporting panel, especially along the long side of narrow pouches.
    const poly=outline(w,h,r),pts=[];
    for(let i=0;i<8;i++){
      const [x,y]=poly[i],[a,b]=poly[(i+1)%8];
      pts.push(f(x,y,z));
      if(i%2===0)pts.push(f(mix(x,a,.2),mix(y,b,.2),z),f(mix(x,a,.8),mix(y,b,.8),z));
    }
    wire(bone,color,pts,thickness,{closed:true,segments:24,...opt});
  }
  function stud(bone,f,x,y,z,r=3.8,color=0x8b8a81){
    if(!near)return;
    k.rod(bone,color,f(x,y,z-1.5),f(x,y,z+1.6),r,{mat:'metal',n:8});
    if(r>=4.5)k.rod(bone,0x27292b,f(x,y,z+1.4),f(x,y,z+2),r*.47,{n:6});
  }
  function latch(bone,f,w=42,h=28,color=0x686768){
    panel(bone,color,f,w,h,6,4,{mat:'metal',simple:true});
    if(!near)return;
    for(const s of sides){
      panel(bone,0x282829,offset(f,s*w*.33,0,5.6),w*.16,h*.73,1.8,2,{simple:true});
      panel(bone,0x343434,offset(f,s*w*.4,0,7),w*.16,h*.58,2,1,{mat:'fabric',simple:true});
    }
  }
  function pocket(bone,f,w,h,z,color,opt={}){
    const base=opt.edge??0x33343a, nZip=opt.zip, flap=opt.flap??.37;
    panel(bone,color,f,w,h,z,Math.min(12,w*.14),{mat:'fabric',crown:3});
    if(!d)return;
    const lid=offset(f,0,h*(1-flap)*.5-2,z);
    if(flap>0)panel(bone,opt.flapColor??color,lid,w-2,h*flap,8,9,{mat:'fabric',crown:2});
    if(near){
      seam(bone,base,f,w-6,h-8,z,11,1.4,{mat:'fabric'});
      if(flap>0)seam(bone,base,lid,w-8,h*flap-4,8,7,1.15,{mat:'fabric'});
    }
    if(nZip){
      const sign=opt.sign??1;
      const u=sign*(w/2-11),v=h/2-flap*h-6;
      k.rod(bone,base,f(u,-h*.37,z+1),f(u,v,z+1),2.9,{n:6});
      if(near){
        panel(bone,0x9d988a,offset(f,u,v,z+2),8,14,5,2,{mat:'metal',simple:true});
        wire(bone,nZip,[[0,0],[-3,-25],[2,-32],[4,-24],[0,0]].map(([x,y])=>f(u+x,v+y-4,z+7)),2.3,{n:5,segments:10});
      }
    }else if(opt.clasp){
      panel(bone,base,offset(f,0,0,z+7),w*.21,h*.59,5,3,{mat:'fabric',simple:true});
      latch(bone,offset(f,0,h*.07,z+11),w*.3,h*.2);
    }else stud(bone,lid,0,-h*flap*.22,10,4.4);
  }
  // A flat, padded strap swept along a path. The broad dimension follows the
  // chosen axis; the cross product takes care of the changing surface normal.
  function strapping(bone,col,points,axis,width,depth=8,opt={}){
    const dir=new Vector3(...axis).normalize(),r=width/2;
    const path=points.map(p=>new Vector3(...p));
    const normals=path.map((_,j)=>dir.clone().cross(path[Math.min(points.length-1,j+1)].clone().sub(path[Math.max(0,j-1)])).normalize());
    const profile=near?[[-.91*r,0],[0,1.1],[.91*r,0],[r,-2],[r,2-depth],[.8*r,-depth],[-.8*r,-depth],[-r,2-depth],[-r,-2]]:
      [[-r,0],[r,0],[r,-depth],[-r,-depth]];
    const at=(i,j)=>path[j].clone().addScaledVector(dir,profile[i][0]).addScaledVector(normals[j],profile[i][1]).toArray();
    grid(bone,col,profile.length,path.length-1,(u,v,i,j)=>at(i,j),{mat:'fabric',wrap:true,...opt,
      shade:(p,u,v,i)=>near?(i===1?.98:i===0||i===2?1.28:.7):1});
  }
  // Webbing following a path over the clavicle. Keep the contact with the
  // body's shoulder line, with a little of the clavicle's movement at the top.
  function harness(s,col,x=115,z0=129,width=43,mat=0x37383a){
    // Leave a low, flat seat for the butt on the right shoulder.
    const press=s<0?1:0;
    const points=[[x-18,1380,z0-12],[x-10,1430,z0-9*press],[x,1476,112-23*press],[x+4,1525,78-17*press],
      [x+8,1558,43-4*press],[x+8,1572,-21],[x+8,1557,-75],[x+2,1500,-123],[x-6,1433,-169],[x-8,1352,-160]];
    const weight=(x,y)=>{
      const q=.25*clamp((y-1430)/125);
      return {Chest:1-q,['Clavicle'+side(s)]:q};
    };
    const path=points.map(([a,b,c])=>[s*a,b,c]);
    const samples=near?new CatmullRomCurve3(path.map(p=>new Vector3(...p))).getPoints(20).map(v=>v.toArray()):path;
    strapping(weight,col,samples,[1,0,0],width+6,20);
    if(near){
      strapping(weight,mat,samples.map(([x,y,z],i)=>[x,y+5*sin(i/(samples.length-1)*PI),z+4*cos(i/(samples.length-1)*PI)]),[1,0,0],width*.78,8);
    }
    if(d)latch(weight,frame(s*(x-2),1477-5*press,(near?118:113)-24*press,s*.065,-.48,-s*.18),width+9,26,0x696965);
  }
  // Colored binding drawn over the underlying arm. Radius is a smooth fit
  // to the local station. Center follows the sleeve's actual radial offset.
  function cuff(s,bone,y,r,w,color,opt={}){
    const xshift=opt.xshift??10;
    const mk=arm(s,y);
    const e=opt.ry??r;
    const levels=near?[[-w/2+2,r*.62,e*.62],[-w/2,r-4,e-4],[-w/2+4,r,e],[w/2-4,r,e],[w/2,r-2,e-2],[w/2-2,r*.71,e*.71]]:
      [[-w/2,r*.63,e*.63],[-w/2+3,r,e],[w/2-3,r,e],[w/2,r*.74,e*.74]];
    // The inner wrist is tucked under the elastic binding. Reserve the
    // fuller section for the outer sleeve, where it does not crowd a mag.
    const relief=y>435?(opt.relief??.12):0;
    rings(bone,color,levels,{mat:'fabric',n:n(18,12,8),at:(x,y,z)=>{
      const f=clamp(-s*x/r*1.45);
      return mk(x*(1-relief*f)+s*xshift,y,z*(1-relief*f));
    },...opt});
  }
  function bootBand(s,y,h,rx,rz,cz,c,bone='Shin'+side(s),cx=167){
    const levels=(near?[[-.46,-16],[-.5,-2],[-.4,0],[.4,0],[.5,-2],[.46,-16]]:[[-.5,-16],[-.47,0],[.47,0],[.5,-16]]).map(([a,b])=>[y+a*h,rx+b,rz+b,cx*s,cz]);
    rings(bone,c,levels,{mat:'fabric',n:n(22,14,8)});
  }
  function thighBand(s,y,h,c){
    const high=clamp((y-717)/128),size=k.female?.905:1;
    const rx=(102+2*high)*size,rz=(114+7*high)*size;
    const levels=(near?[[-.42,-17],[-.5,-2],[-.42,0],[.42,0],[.5,-2],[.42,-17]]:
      d?[[-.48,-14],[-.5,0],[.5,0],[.48,-14]]:[[-.5,0],[.5,0]])
      .map(([a,b])=>[y+a*h,rx+b,rz+b,s*(126-20*high-4*a),1-8*high]);
    rings('Thigh'+side(s),c,levels,{mat:'fabric',n:n(22,14,8),warp:(x,y,z,a)=>[
      x+s*(6+5*high)*Math.max(0,-s*sin(a))**2,y+4*cos(a),z]});
  }
  function helmet(bone,color,opt={}){
    const {rx=104,rz=120,top=1848,cz=4,base=1690,nose=62,back=0,peak=0}=opt;
    // Lower edge rises over the eyes, curving back down over the temples.
    const at=(u,t,push=0)=>{
      const a=tau*u,el=(.497*PI)*t;
      const l=cos(a),p=Math.max(0,l),f=Math.max(0,-l);
      const rim=base+nose*p**2+back*f**2;
      return [sin(a)*(rx*cos(el)+push),mix(rim,top,sin(el)),cz+l*(rz*cos(el)+push)+peak*p**4*(1-t)**4];
    };
    grid(bone,color,n(36,22,12),n(10,6,4),(u,v)=>at(u,v),{mat:'hard',double:true,wrap:true,wear:opt.wear,shade:(p,u,v)=>.8+.23*Math.min(1,6*v)});
    if(d)wire(bone,opt.edge??0x26272a,Array.from({length:n(28,18,12)},(_,i)=>at(i/n(28,18,12),0,1)),4,{closed:true,segments:n(32,24,16),n:6});
    return at;
  }
  return {grid,rings,plate,panel,wire,seam,stud,latch,pocket,strapping,harness,cuff,bootBand,thighBand,helmet,near,d,n};
}
