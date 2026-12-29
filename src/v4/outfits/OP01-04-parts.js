// Workshop patterns for the four field kits. Geometry is authored in bind-pose
// millimetres. No scene objects or materials are allocated per player here.
import {BufferGeometry,Float32BufferAttribute,Euler,Matrix4} from 'three';

const {sin,cos,PI,abs,max,min,pow}=Math;
export const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],R=PI/180;
export const both=[-1,1];
export const mix=(a,b,t)=>a+(b-a)*t;
export const ramp=t=>min(1,max(0,t));
const sp=(t,e)=>Math.sign(t)*pow(abs(t),e);
export const ring=(n,f)=>Array.from({length:n},(_,i)=>f(i*PI*2/n,i));
const plus=(a,b,t=1)=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const normal=a=>{const f=1/max(.00001,Math.hypot(...a));return [a[0]*f,a[1]*f,a[2]*f]};
export function swatch(c,f=1){
  const v=x=>min(255,max(0,Math.round(x*f)));
  return v(c>>16)<<16|v(c>>8&255)<<8|v(c&255);
}
export function join(a,b,m=0,y0=0){return (x,y)=>{
  const t=ramp((y-y0)*m);
  return {[a]:1-t,[b]:t};
}}

// Rounded rectangular section. Optical housings, zippers and seams all
// share this contour, so the rim follows the same radius as the soft shell.
export function rect(w,h,r,n=2){
  w*=.5;h*=.5;r=min(r,w*.997,h*.997);
  if(!n||r<=0)return [[w,h],[-w,h],[-w,-h],[w,-h]];
  const xy=[];
  for(let i=0;i<4;i++)for(let j=0;j<=n;j++){
    const a=(i+j/n)*PI*.5;
    xy.push([(i===1||i===2?-1:1)*(w-r)+r*cos(a),(i>1?-1:1)*(h-r)+r*sin(a)]);
  }
  return xy;
}

export function pattern(k,bone,origin=[0,0,0],rot=[0,0,0],parent,depthScale=1){
  const d=k.detail,hi=d===2,mid=d>0;
  const frame=new Matrix4().makeRotationFromEuler(new Euler(...rot)).setPosition(...origin);
  if(depthScale!==1)frame.multiply(new Matrix4().makeScale(1,1,depthScale));
  if(parent)frame.premultiply(parent);
  const m=frame.elements;
  function at([x,y,z]){
    return [m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]];
  }
  const lod=(a,b,c)=>hi?c:mid?b:a;
  function child(point,ang=[0,0,0],binding=bone){return pattern(k,binding,point,ang,frame)}
  // Ring grids use one shared seam vertex. Adjacent columns/rows are
  // counterclockwise when viewed from the outer surface. Optional fourth
  // component is a linear shading factor for stitching and edge wear.
  function grid(c,rows,o={}){
    const w=rows[0].length,h=rows.length,N=w*h;
    const pos=new Float32Array(N*3),shade=new Float32Array(N*3);
    const ix=[];let offset=0,col=false;
    for(const row of rows)for(let a of row){
      const s=a[3]??1;
      if(o.warp)a=o.warp(...a);
      pos.set(at(a),offset);
      if(s!==1)col=true;
      if(typeof s==='number')shade.fill(s,offset,offset+3);else shade.set(s,offset);
      offset+=3;
    }
    function tri(a,b,e){if(o.flip)ix.push(a,e,b);else ix.push(a,b,e)}
    for(let j=0;j<(o.loop?h:h-1);j++){
      const b=j*w,t=((j+1)%h)*w;
      for(let i=0;i<(o.wrap?w:w-1);i++){
        const z=(i+1)%w;
        tri(b+i,b+z,t+i);tri(t+i,b+z,t+z);
      }
    }
    if(o.cap||o.bottom)for(let i=1;i<w-1;i++)tri(0,i+1,i);
    if(o.cap||o.top)for(let i=N-w+1;i<N-1;i++)tri(N-w,i,i+1);
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(pos,3));
    if(col)g.setAttribute('color',new Float32BufferAttribute(shade,3));
    g.setIndex(ix);
    k.geo(o.bone||bone,c,g,{mat:o.mat||'hard',double:o.double||false});
  }
  function loft(c,sections,n=lod(8,14,22),o={}){
    const rows=sections.map(([y,rx,rz=rx,x=0,z=0,s=1],i)=>ring(n,a=>{
      const p=[x+rx*sp(sin(a),o.power||1),y,z+rz*sp(cos(a),o.power||1),s];
      return o.deform?o.deform(...p,a,i):p;
    }));
    grid(c,rows,{wrap:true,cap:true,...o});
  }
  function plate(c,center,xy,depth,o={}){
    const [x,y,z]=center,belly=o.bulge||0;
    const q=mid&&o.bevel!==0&&(hi||depth>=12)?min(o.bevel??2,depth*.34):0;
    let W=1,H=1;
    for(const [i,j] of xy){W=max(W,abs(i));H=max(H,abs(j))}
    const edge=(h,u,v,s)=>xy.map(([a,b])=>[x+a*u,y+b*v,z+h,s]);
    const back=-depth*.5,front=-back,rx=1-q/W,ry=1-q/H;
    const layers=q>0?[
      edge(back,rx,ry,.67),edge(back+q,1,1,.79),edge(front-q,1,1,.94),
      edge(front,rx,ry,1.09),edge(front,.91*rx,.91*ry,.99)
    ]:[edge(back,1,1,.81),edge(front,1,1,1.04)];
    if((mid&&(belly||o.warp))||(!mid&&o.warp&&W>42&&H>27)){
      if(hi)layers.push(edge(front+belly*.62,.62*rx,.62*ry,1));
      layers.push(edge(front+belly,.18*rx,.18*ry,.97));
    }
    grid(c,layers,{cap:true,wrap:true,...o});
  }
  function pad(c,center,[w,h,t],r=5,o={}){
    const small=w<25||h<25;
    const n=o.n??(small?lod(0,0,1):lod(0,1,3));
    plate(c,center,rect(w,h,r,n),t,{bevel:min(4,r*.53),...o});
  }
  // Thin piping and woven bands share the same parallel-transport frame.
  // Bands override the direction of their wide edge with a stable axis.
  function sweep(c,pts,r,o={}){
    const l=pts.length,loop=o.loop;
    let dir=o.axis;
    const rows=pts.map((p,i)=>{
      const a=pts[i===0?(loop?l-1:0):i-1],b=pts[i===l-1?(loop?0:l-1):i+1];
      const t=normal(plus(b,a,-1));
      if(!dir)dir=abs(t[0])<.8?X:Y;
      const v=normal(cross(t,o.axis||dir));
      dir=normal(cross(v,t));
      const R=Array.isArray(r)?r[i]:r;
      if(o.width){
        const w=typeof o.width==='number'?o.width:o.width[i];
        const path=rect(w,R*2,mid&&hi?min(1.65,R*.72):0,1);
        return path.map(([x,y])=>[...plus(plus(p,dir,x),v,y),abs(x)>w*.47?.81:1]);
      }
      return ring(o.n||lod(4,4,5),a=>plus(plus(p,dir,R*cos(a)),v,R*sin(a)));
    });
    grid(c,rows,{wrap:true,cap:!loop,...o});
  }
  const band=(c,pts,w,h,axis=X,o={})=>sweep(c,pts,h*.5,{mat:'fabric',width:w,axis,...o});
  function hem(c,[x,y,z],w,h,r,rad=1.5,o={}){
    sweep(c,rect(w,h,r,o.corners??lod(1,1,3)).map(([a,b])=>[x+a,y+b,z]),rad,{loop:true,mat:'fabric',n:4,...o});
  }
  function rod(c,from,to,r,mat='metal',n=lod(5,7,10)){
    sweep(c,[from,to],r,{n,mat});
  }
  function screw([x,y,z],r=3,c=0x898582){
    if(!hi)return;
    rod(c,[x,y,z-1],[x,y,z+1],r,'metal',8);
    rod(0x28272a,[x-r*.6,y-r*.25,z+1],[x+r*.6,y+r*.25,z+1],r*.16,'hard',4);
  }
  function zip([x,y,z],trim=0xe96625){
    if(!mid)return;
    pad(0x252629,[x,y,z],[11,14,6],2,{mat:'metal'});
    hem(0xaaa59c,[x,y-7,z+3],8,17,2,1.45,{mat:'metal',corners:1});
    pad(trim,[x,y-33,z+4],[9,41,5],2,{mat:'fabric',bevel:1});
    if(hi)pad(swatch(trim,.62),[x,y-31,z+6.6],[2,29,1],.7,{bevel:0});
  }
  return {k,d,hi,mid,lod,at,child,grid,loft,plate,pad,sweep,band,hem,rod,screw,zip};
}

export function arm(k,side=1,bone='UpperArm'){
  const suffix=side>0?'.L':'.R';
  return pattern(k,typeof bone==='string'?bone+suffix:bone,k.at('UpperArm'+suffix),[0,0,side*38*R]);
}

// The anchor follows the shoulder over its full arc, rather than running
// through the neck. The two-slope plate is pulled close to the sleeve seam
// to reserve space for the forearm on a cross-body hold.
export function harness(k,{base,web,edge,mount=0x676467,short=false,top=1470,bottom=1157,rear=true}){
  k.part('Carrier');
  const p=pattern(k,'Chest'),{hi,mid,lod,loft,band,pad,hem,sweep}=p;
  const w=k.female?.94:1,h=short?1230:bottom;
  const plateShape=[[-122*w,h],[122*w,h],[134*w,h+22],[134*w,1388],[97*w,top],[-97*w,top],[-134*w,1388],[-134*w,h+22]];
  const cloth={mat:'fabric'};
  for(const s of both){
    if(!rear&&s<0)continue;
    const front=s===1,depth=front?113:-138;
    const warp=(x,y,z)=>[x,y,z-s*x*x*.00072+(front?-ramp((y-1400)/78)*18:ramp((1320-y)/146)*32)];
    const outline=front?plateShape:plateShape.map(([x,y])=>[-x,y]).reverse();
    const midY=(top+h)*.5;
    p.plate(base,[0,midY,depth],outline.map(([x,y])=>[x,y-midY]),front?42:76,
      {mat:'fabric',warp,bevel:7});
    if(mid){
      const rim=plateShape.map(([x,y])=>[x*.976,y*.98+.02*midY,depth+(front?21:-38)]);
      sweep(edge,rim,hi?2.6:3.2,{...cloth,loop:true,warp});
      if(hi)sweep(swatch(base,.71),rim.map(([x,y,z])=>[x*.95,y*.96+.04*midY,z+s*.5]),1.45,{...cloth,loop:true,warp,n:4});
    }
  }
  for(const s of both){
    const path=[[92,top-14,121],[99,1487,92],[108,1535,66],[113,1567,30],[114,1570,-23],[111,1561,-83],[104,1528,-129],[90,1476,-163],[77,1440,-173]].map(([x,y,z])=>[s*x*w,y,z]);
    const padPath=path.map(([x,y,z],i)=>[x,y-[2,9,11,15,16,16,11,9,0][i],
      z+[-11,-12,-10,-6,5,12,19,23,21][i]]);
    band(swatch(base,.74),padPath,57,36);
    band(base,path,55,22);
    if(mid){
      const high=path.map(([x,y,z],i)=>[x,y+12*sin(i*PI/8),z+13*cos(i*PI/8)]);
      band(web,high,41,7);
      const b=p.child([s*96*w,1481,118],[-.56,0,-.22*s]);
      b.pad(swatch(base,.72),[0,0,0],[51,48,11],5);
      b.hem(mount,[0,0,7],48,42,4,3,{mat:'metal',corners:1});
      b.pad(web,[0,0,8],[35,20,7],2,cloth);
      if(hi){
        for(const side of both)sweep(edge,high.map(([x,y,z],i)=>[x+side*18,y+3.5*sin(i*PI/8),z+4*cos(i*PI/8)]),1,{...cloth,n:4});
        for(const y of [-14,14])b.pad(mount,[0,y,6],[44,6,6],2,{mat:'metal'});
      }
    }
  }
  const n=lod(10,18,28);
  // Padded moisture channels fill the lumbar concavity. The foam contacts
  // the body while the flat outer plate carries the rigid equipment.
  if(rear){
    pad(swatch(base,.77),[0,short?1354:1294,-126],[192*w,short?247:293,70],19,
      {...cloth,bevel:10,warp:(x,y,z)=>[x,y,z+.00079*x*x]});
    if(mid)for(const s of both){
      const q=p.child([s*77*w,1446,-134],[.24,0,0]);
      q.pad(swatch(base,.84),[0,0,0],[65,131,53],13,{...cloth,bevel:9});
    }
  }
  const belt=(y,rx,ry,thick,color)=>{
    loft(color,[[y-thick*.5,rx*w,ry,0,-11,.84],[y+thick*.5,rx*w+1,ry+1,0,-11,1.02]],n,
      {...cloth,power:.83,cap:false});
  };
  if(!short)belt(1230,176,115,121,base);
  for(const y of short?[1263]:[1184,1229,1274])belt(y,180+(y-1230)*.06,119,short?36:26,web);
  if(mid){
    for(const s of both)for(const x of [1.04,1.34,1.65,1.94,2.21]){
      const z=119*sp(cos(x),.83)-11;
      const xx=181*sp(sin(x),.83)*w*s;
      const h=short?1264:1230;
      p.child([xx,h,z],[0,s*x,0]).pad(base,[0,0,0],[hi?8:9,short?39:112,5],1,cloth);
    }
    if(!short){
      for(const [y,a] of [[1360,231],[1401,207],[1441,177]]){
        const warp=(x,y,z)=>[x,y,z-x*x*.00072-ramp((y-1400)/78)*18];
        pad(web,[0,y,135],[a*w,25,12],3,{...cloth,warp});
        if(hi){
          for(const s of both)sweep(edge,[-2,-1,0,1,2].map(i=>[i*a*.238*w,y+9*s,141]),.89,{...cloth,warp,n:4});
          for(const i of [-2,-1,0,1,2])pad(swatch(base,.77),[i*a*.18*w,y,141],[2,21,2],.4,{...cloth,warp,bevel:0,n:0});
        }
      }
    }
  }
  return p;
}


// Rescue and assault helmets have different edge cuts and openings.
// The front lip sits above the eyebrows and the nape wraps below the ears.
export function helmet(k,alpine=false){
  k.part('CranialShell');
  const p=pattern(k,'Head'),{hi,mid,lod,loft,band,sweep,child}=p;
  const main=alpine?0xe4dfd0:0x525358,edge=alpine?0xbeb5a3:0x24262b;
  const latch=alpine?0xa3433b:0x302e31;
  const n=lod(12,23,38);
  const hem=(a,v=0)=>[sin(a)*(98+v),1717+20*cos(a)+9*cos(2*a)+(alpine?17:29)*sin(a)**6,cos(a)*(118+v)+8];
  const bottom=ring(n,a=>hem(a));
  const rows=hi?[[0,1,.68],[.07,1.01,.99],[.26,1,1],[.45,.953,1.04],[.67,.827,1],[.83,.644,1],[.95,.368,1],[1,.16,1]]:
    mid?[[0,1,.75],[.27,1,1],[.53,.91,1],[.82,.65,1],[1,.19,1]]:[[0,1,.87],[.5,.92,1],[.88,.58,1],[1,.13,1]];
  function skull(a,v,f,gain=1,d=0){
    const [x,y,z]=hem(a);
    if(f===null){
      const i=rows.findIndex(([h])=>h>=v);
      const lo=rows[Math.max(0,i-1)],high=rows[i]||rows.at(-1);
      f=mix(lo[1],high[1],ramp((v-lo[0])/Math.max(.001,high[0]-lo[0])));
    }
    return [x*f+d*sin(a),mix(y,1851,v)+v*(1-v)*cos(a)*5+d*v,(z-8)*f+8-v*6+d*cos(a),gain];
  }
  p.grid(main,rows.map(([v,f,g])=>ring(n,a=>skull(a,v,f,g))),{wrap:true,cap:true,mat:alpine?'hard':'fabric'});
  if(mid){
    sweep(edge,bottom,4.2,{loop:true,n:6});
    if(hi)sweep(swatch(main,1.17),bottom.map(([x,y,z])=>[x*1.016,y+7,z*1.015]),1.45,{loop:true,n:4});
    const topP=child([0,1771,-105],[.34,PI,0]);
    topP.pad(alpine?0xa1998e:0x313035,[0,-22,0],[69,33,12],6,{mat:'fabric'});
    topP.pad(latch,[0,-15,6],[48,11,7],3,{mat:'fabric'});
  }
  for(const s of both){
    const cheek=alpine?
      [[81*s,1751,56],[78*s,1706,42],[68*s,1647,39],[51*s,1611,45],[29*s,1596,63],[0,1590,72]]:
      [[86*s,1751,59],[86*s,1706,49],[78*s,1650,53],[58*s,1615,59],[34*s,1596,66],[0,1590,72]];
    band(latch,cheek,14,6,[0,0,1]);
    band(latch,alpine?[[73*s,1724,-52],[64*s,1677,-49],[58*s,1647,-27],[55*s,1627,15],[51*s,1616,45]]:
      [[89*s,1724,-56],[81*s,1670,-47],[66*s,1634,5],[59*s,1617,58]],15,6,Z);
    const buckle=child(alpine?[56*s,1621,45]:[66*s,1621,56],[0,s*1.16,-.48*s]);
    if(mid)buckle.hem(0x534c4a,[0,0,0],22,19,4,3,{mat:'metal',corners:1});
    if(!alpine){
      const bracket=child([95*s,1766,10],[.04,PI*.5*s,0]);
      bracket.plate(0x303137,[0,0,0],[[-61,-13],[-45,-18],[37,-16],[52,-26],[62,-26],[60,-10],[38,13],[-43,17],[-61,5]],13,{bevel:3});
      if(mid){
        bracket.pad(0x515359,[0,0,8],[87,25,8],4);
        for(const sign of both)bracket.pad(0x333538,[0,sign*10,13],[73,6,5],2);
        for(const x of [-47,45])bracket.screw([x,-3,9],4.3,0x959498);
        if(hi)for(let i=-3;i<=3;i++)bracket.pad(0x28282a,[i*10,0,12.4],[3,10,1],1,{bevel:0,n:0});
        const swathe=Array.from({length:hi?7:4},(_,i)=>{
          const j=i/(hi?6:3),v=.22+j*.40;
          return Array.from({length:hi?6:4},(_,u)=>{
            const t=u/(hi?5:3)-.5;
            return skull((2.54+t*.54)*s,v,null,0.88+.13*cos(t*PI),1.8);
          });
        });
        const edge=swathe[0].map(([x,y,z])=>[x*.967,y+1,z*.967,.72]);
        p.grid(0x353438,[edge,...swathe],{mat:'fabric',flip:s<0});
      }
    }else if(mid){
      // Dark recessed vents with a stepped pale bevel, grouped above
      // the snow goggles' elastic strap and on the rear quarter.
      const vents=[[1.15,1810,27,18,.23],[1.52,1810,25,18,.12],[1.87,1802,19,17,-.14],
        [2.43,1774,18,23,-.27],[2.74,1771,16,25,-.19]];
      for(const [a,y,w,h,tilt] of vents){
        const ringXY=rect(w,h,Math.min(w,h)*.28,hi?3:1);
        const section=(scale,d,shade)=>ringXY.map(([u,v])=>{
          const px=(u*cos(tilt)-v*sin(tilt))*scale,py=(v*cos(tilt)+u*sin(tilt))*scale;
          const theta=s*(a+px/(y>1790?85:105)),floor=hem(theta)[1];
          return skull(theta,ramp((y+py-floor)/(1851-floor)),null,shade,d);
        });
        const o={wrap:true,flip:s<0};
        p.grid(0xc1b8a6,[section(1.26,-1,.84),section(1.11,2,1.32),section(.935,1.4,.62)],o);
        p.grid(0x191b20,[section(.98,1.7,1),section(.8,1.06,.45),section(.38,1.06,.52)],{...o,top:true});
      }
    }
  }
  return p;
}

export function headset(k,style='assault'){
  k.part('Headset');
  const p=pattern(k,'Head'),{hi,mid,lod}=p;
  const rescue=style==='rescue',recon=style==='recon';
  const casing=rescue?0x353946:0x45474c,seal=0x202024;
  for(const s of both){
    if(rescue&&s<0)continue;
    const offset=recon?84:style==='assault'&&s<0?81:89;
    const cup=p.child([s*offset,1694,-2],[0,s*PI*.5,s*.055]);
    cup.pad(seal,[0,0,-5],[86,109,33],34,{mat:'leather',bevel:10,bulge:3,n:mid?undefined:1});
    cup.pad(casing,[0,0,11],[77,98,24],25,{bevel:7,n:mid?undefined:1});
    if(mid){
      cup.pad(0x2c2e33,[0,-1,22],[58,72,10],16);
      cup.pad(casing,[0,-2,27],[53,66,9],15,{bevel:3});
      if(hi)cup.hem(0x65666c,[0,-1,25],56,70,16,1.45,{mat:'metal'});
      if(recon){
        for(const dy of [-16,13])cup.pad(0x66646a,[0,dy,32],[51,4,3],1.5,{mat:'metal'});
      }else for(let j=0;j<lod(0,3,5);j++)cup.pad(0x202025,[0,-10+j*6,32],[37,3,2],1,{bevel:0,n:0});
      for(const sign of both){
        cup.rod(0x27282c,[sign*37,-5,3],[sign*37,-5,22],7.5);
        cup.screw([sign*37,-5,22],4);
        cup.sweep(0x313136,[[sign*37,-5,19],[sign*37,26,15],[sign*22,43,10],[sign*9,54,5],[sign*9,59,4]],3.4);
      }
    }
  }
  if(recon){
    const n=lod(10,19,28);
    const arch=Array.from({length:n},(_,i)=>{
      const a=PI*i/(n-1);
      return [84*cos(a),1733+96*sin(a),-1];
    });
    p.band(0x1f1d23,arch.map(([x,y,z])=>[x*.966,y-4,z]),34,14,Z);
    p.band(0x38373d,arch,37,10,Z);
    if(mid){
      p.band(0x5e5b60,arch.map(([x,y,z])=>[x*1.04,y+4,z]),34,5,Z);
      for(const s of both)p.sweep(0x838084,arch.map(([x,y])=>[x*1.06,y+6,s*15]),1.1,{n:4});
    }
  }
  if(rescue){
    p.rod(0x202127,[100,1723,-23],[108,1803,-39],3.5);
    if(mid)p.rod(0x37363c,[108,1796,-38],[108,1808,-41],5.2);
  }
  const z=recon?120:rescue?113:143,y=rescue?1617:recon?1635:1629;
  p.sweep(0x222226,[[110,1671,26],[107,1650,58],[89,(y+1651)*.5,91],[64,y+3,z-9],[33,y,z]],3.1,{n:lod(4,6,8)});
  if(mid)p.rod(casing,[111,1673,24],[106,1663,43],6.7);
  k.ell('Head',0x2f2e31,[31,y,z],[30,22,23],{n:12,mat:'fabric'});
}
