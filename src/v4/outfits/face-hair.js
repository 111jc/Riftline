import {Vector3,Ray,CatmullRomCurve3} from 'three';

const V=Vector3,pi=Math.PI,tau=2*pi,cos=Math.cos,sin=Math.sin;
const clamp=t=>Math.max(0,Math.min(1,t));
function ramp(l,h,x){const t=clamp((x-l)/(h-l));return t*t*(3-2*t)}
const taper=t=>.05+.95*Math.pow(Math.max(0,sin(t*pi)),.45);
const at=(points,i)=>new V(points[i*3]*1000,points[i*3+1]*1000,points[i*3+2]*1000);

// Intersect a narrow subset of the actual head triangles so that the hair
// follows each skull, rather than floating on a universal helmet-sized sphere.
function projection(positions,indices,front){
  const full=[],n=indices.length,pts=[],cells=new Map();
  const key=(x,y)=>Math.floor(x/9)*64+Math.floor((y-1650)/9);
  const take=i=>pts[i]??=at(positions,i);
  for(let k=0;k<n;k+=3){
    const a=take(indices[k]),b=take(indices[k+1]),c=take(indices[k+2]);
    if(front){
      if(a.y>1720||a.z< -12||a.y<1583)continue;
    }else{
      if(a.y<1600||a.y<1731&&a.z>8||a.y<1722&&Math.abs(a.x)>64&&a.z> -42)continue;
    }
    if(front){
      const loX=Math.floor(Math.min(a.x,b.x,c.x)/9),hiX=Math.floor(Math.max(a.x,b.x,c.x)/9);
      const loY=Math.floor((Math.min(a.y,b.y,c.y)-1650)/9),hiY=Math.floor((Math.max(a.y,b.y,c.y)-1650)/9);
      for(let i=loX;i<=hiX;i++)for(let j=loY;j<=hiY;j++){
        const id=i*64+j;
        if(!cells.has(id))cells.set(id,[]);
        cells.get(id).push(a,b,c);
      }
    }else full.push(a,b,c);
  }
  const ray=new Ray(),hit=new V(),temp=new V(),centre=new V(0,1713,-1);
  function cast(triangles=full){
    let depth=1e5;
    for(let i=0;i<triangles.length;i+=3){
      if(!ray.intersectTriangle(triangles[i],triangles[i+1],triangles[i+2],false,temp))continue;
      const d=temp.distanceToSquared(ray.origin);
      if(d<depth){depth=d;hit.copy(temp)}
    }
    return depth<1e5;
  }
  if(front)return (x,y)=>{
    ray.origin.set(x,y,165);ray.direction.set(0,0,-1);
    return cast(cells.get(key(x,y))||[])?hit.z:null;
  };
  return (sx,angle,raise=0)=>{
    const c=cos(sx);
    // A ray exactly on the sagittal seam can miss both triangles and hit
    // the opposite nape. Offset it by a hundredth of a millimetre.
    const direction=new V(79*sin(sx)+.01,109*c*sin(angle)+.004,99*c*cos(angle));
    ray.direction.copy(direction).normalize().negate();
    ray.origin.copy(centre).addScaledVector(ray.direction,-181);
    const out=cast()&&hit.distanceToSquared(ray.origin)<139*139?hit.clone():direction.add(centre);
    return out.addScaledVector(ray.direction,-raise);
  };
}

// A parallel-transported sweep stores continuous arc length for the strand
// shader. All swept pieces live in one skin buffer with the head.
export function growHair({entry,ch,level,positions,idx,vertex}){
  const hero=level===2,mid=level===1;
  const head=entry.id,faceCount=idx.length;
  if(ch===1||ch===5||ch===7)return;
  let seed=3751+ch*137,braidRange;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function lock(points,radius,gain=1,n=hero?6:4,flat=1,braid=false){
    const a=new V(),b=new V(),tangent=new V(),across=new V(),pos=new V();
    const offset=positions.length/3,phase=rnd()*184,last=points.length-1;
    let len=0;
    for(let i=0;i<=last;i++){
      const root=points[i],t=i/last;
      tangent.subVectors(points[Math.min(i+1,last)],points[Math.max(i-1,0)]).normalize();
      if(i===0)across.set(...(Math.abs(tangent.x)<.88?[1,0,0]:[0,1,0]));
      else len+=points[i].distanceTo(points[i-1]);
      a.copy(across).addScaledVector(tangent,-across.dot(tangent)).normalize();
      b.crossVectors(tangent,a);across.copy(a);
      const w=typeof radius==='function'?radius(t):radius;
      const base=typeof gain==='function'?gain(t):gain;
      for(let j=0;j<n;j++){
        const r=j*tau/n,u=cos(r),v=sin(r);
        pos.copy(root).addScaledVector(a,w*u).addScaledVector(b,w*v*flat);
        // Sweep loose strands away from the cheek weld on the shared
        // rescue profile. The cheek itself and the weapon remain unmodified.
        if(ch===2&&pos.z>25&&pos.x< -63){
          const sweep=ramp(1713,1660,pos.y);
          pos.z-=3.8*ramp(-63,-78,pos.x)*sweep;
          pos.x+=(-63-pos.x)*.61*sweep;
        }
        const shade=base*(.87+.13*cos(2.2*r+.021*len+phase));
        // Braid vertices are solved as a short inextensible chain in the
        // chest frame before skinning. Face and roots stay on Head.
        const headW=braid?0:1,neckW=0;
        vertex(pos.x,pos.y,pos.z,phase+(u+.41*v)*w,len,-1000-shade,headW,neckW);
        if(i===last)continue;
        const p=offset+n*i+j,q=offset+n*i+(j+1)%n;
        idx.push(p,q,p+n,q,q+n,p+n);
      }
    }
  }
  function stroke(points,radius,shade=1,segments=hero?10:6,n=hero?6:4,flat=.7,braid=false){
    const path=new CatmullRomCurve3(points.map(p=>new V(...p)));
    lock(path.getPoints(segments),radius,shade,n,flat,braid);
  }
  function clasp(y,z,r){
    const set=[];
    for(let i=0;i<=12;i++)set.push(new V(r*cos(i*tau/12),y,z+r*.81*sin(i*tau/12)));
    lock(set,3.3,.48,5,1,true);
  }
  if(ch===2){
    // Low plait. The three passes alternately weave under one another, the
    // head drives the root and the neck/chest gradually take over at the tail.
    for(const side of [-1,1]){
      const a=side;
      stroke([[a*64,1716,-24],[a*42,1687,-61],[a*23,1671,-70],[a*4,1664,-78]],t=>12*taper(t),.98,hero?10:5,hero?7:4,.71);
      if(level)for(let k=0;k<(hero?4:2);k++){
        const off=k*3;
        stroke([[a*62,1730-off,-22],[a*51,1700-off,-52],[a*33,1679-off,-70],[a*4,1663-off*.4,-86]],
          t=>(4.1-k*.29)*taper(t),.88+.57*rnd(),hero?8:5,hero?5:3);
      }
    }
    // The elastic sits just under the cap slit. A fixed bundle bridges
    // the scalp and the moving root at every head pitch, including profile.
    stroke([[0,1718,-71],[0,1701,-80],[0,1685,-86],[0,1674,-86],[0,1662,-73]],
      t=>23*taper(t),1.07,hero?11:mid?8:4,hero?10:mid?7:5,.85);
    if(level)for(const s of [-1,1])for(let j=0;j<(hero?5:2);j++){
      const w=j*3.3;
      stroke([[s*61,1700+w*.7,-29],[s*44,1676+w,-61],[s*24,1667+w,-78],[s*8,1671+w,-90],[0,1683+w,-87]],
        t=>7.67*taper(t),1.02+.43*rnd(),hero?9:5,hero?5:4,.84);
    }
    const braidStart=positions.length/3;
    const passes=level?3:1;
    for(let pass=0;pass<passes;pass++){
      const curve=[],n=hero?54:mid?31:10;
      for(let i=0;i<=n;i++){
        const t=i/n,phase=t*1.87*tau+pass*tau/3;
        const taperW=(1-t*.33)*(.67+.33*ramp(0,.14,t));
        const x=-6*t+(level?11.45*sin(phase)*taperW:1.5*sin(phase));
        const z=-81-36*Math.pow(t,.67)+(level?6.3*sin(phase*2)*taperW:0);
        curve.push(new V(x,1671-133*t,z));
      }
      lock(curve,t=>(level?11.13:19.21)*(1-.31*t)*(1-.79*ramp(.9,1,t)),1.23+.32*pass,hero?8:mid?5:4,.93,true);
    }
    if(level){
      clasp(1652,-91,17);clasp(1551,-114,12);
      for(let i=0;i<(hero?7:3);i++){
        const u=(i-3)*3;
        stroke([[u*.77,1553,-113],[u,1535,-117],[u*1.31,1517,-123],[u*1.25+6,1506+rnd()*9,-126]],
          t=>4.7*(1-.94*t),.86+.42*rnd(),hero?6:3,4,1,true);
      }
    }
    braidRange={start:braidStart,end:positions.length/3};
  }
  if(ch===2||ch===6){
    // Separate curved fringes frame the goggles and leave the iris line clear.
    for(const s of [-1,1]){
      const ice=ch===6,n=hero?(ice?10:8):mid?4:2;
      for(let k=0;k<n;k++){
        const r=k/(n-1),width=(k<3?5.4:1.52)*(.89+.21*rnd());
        const left=s<0?1:0,side=ice?4:2;
        const lean=r*11-6+(rnd()-.5)*7,depth=ice?10:0;
        const bottom=1627+r*25+left*7+(rnd()-.5)*15-(ice?12:0);
        const root=[s*(24+19*r),1779-3*r,81-13*r];
        const shape=[root,[s*(42+12*r),1753+4*r,89-8*r+depth*.43],
          [s*(57+8*r),1727-4*r,75+depth*.68-r*7],[s*(63+lean*.42),1697,68+depth*.85-9*r],
          [s*(68+lean-side),bottom+16,63+depth*.9-3*r],[s*(68+lean+side),bottom,58+depth-7*r]];
        stroke(shape,t=>width*(1-.93*t*t),.78+.68*rnd(),hero?12:mid?7:4,hero?5:3,k<3?.69:.59);
      }
      if(ice&&level){
        for(let i=0;i<(hero?7:3);i++){
          const shift=(i-3)*1.54;
          const end=(s>0?1641:1624)+3.6*i;
          stroke([[s*53,1742,82],[s*(59+shift*.61),1717,89],[s*(62+shift),1696,94],
            [s*(65+shift),1675,103-shift*.4],[s*(69+shift),end+12,99-shift],[s*(76+shift*.41),end,90]],
            t=>(i<2?2.32:.88)*(1-.92*t*t),.86+.41*rnd(),hero?12:7,hero?5:3,.68);
        }
      }
      if(hero){
        for(let i=0;i<6;i++){
          const u=rnd()*11;
          stroke([[s*(52+u),1734,75],[s*(66+u),1698,70],[s*(66+u*.22),1664,66+(ice?7:2)],[s*(76+u),1630+u,58]],
            t=>.57*(1-.97*t),1.15+.34*rnd(),11,3,.56);
        }
      }
    }
  }
  if(ch===4){
    const small=head==='OP12',cy=small?1669:1691,cz=small?-86:-108,R=small?25:44;
    const origin=new V(0,1713,-1);
    if(!small&&level){
      // Each pair winds in the surface tangent frame. The roots emerge on
      // either side of a parting and merge gradually into the back bun.
      const cast=projection(positions,idx,false),rows=hero?15:10;
      for(let i=0;i<rows;i++){
        const side=2*i/(rows-1)-1;
        const centre=[],steps=hero?37:18;
        const initial=.31-.069*side*side;
        for(let j=0;j<=steps;j++){
          const t=j/steps,lat=1.31*side*(1-.83*ramp(.6,1,t));
          const theta=initial+(3.32-initial)*t+.054*side*side;
          const out=cast(lat,theta,-5.8+7.1*ramp(0,.118,t)-.57*ramp(.8,1,t));
          centre.push(out);
        }
        const threads=hero?2:1;
        for(let layer=0;layer<threads;layer++){
          const points=centre.map((p,k)=>{
            const a=k*1.99+layer*pi+i*.31;
            const normal=p.clone().sub(origin).normalize();
            const tangent=centre[Math.min(steps,k+1)].clone().sub(centre[Math.max(0,k-1)]).normalize();
            const lateral=tangent.cross(normal).normalize();
            const rise=ramp(0,.14,k/steps);
            return p.clone().addScaledVector(lateral,2.12*cos(a)*rise).addScaledVector(normal,1.47*sin(a)*rise);
          });
          lock(points,t=>(hero?4.39:6.7)*(.04+.96*ramp(0,.123,t))*(1-.48*ramp(.7,1,t)),1.18+.63*rnd(),hero?5:4,.76);
        }
      }
    }
    // Continuous under-layer at the nape, covered by opposing spiral braids.
    const cols=hero?19:mid?12:8,rows=hero?9:mid?7:5,base=positions.length/3;
    for(let j=0;j<=rows;j++)for(let i=0;i<cols;i++){
      const a=tau*i/cols,b=pi*(j/rows-.5);
      const r=(level?.874:1)*R;
      vertex(r*cos(b)*sin(a),cy+r*sin(b),cz+r*.96*cos(b)*cos(a),R*a,R*b,-1000.875);
      if(j===rows)continue;
      const k=base+j*cols+i,m=base+j*cols+(i+1)%cols;
      if(j>0)idx.push(k,m,k+cols);
      if(j<rows-1)idx.push(k+cols,m,m+cols);
    }
    if(level){
      const n=hero?26:14,loops=hero?14:8;
      for(let i=0;i<loops;i++){
        const spin=i*tau/loops,c=[];
        for(let j=0;j<=n;j++){
          const t=j/n,rad=pi*t;
          const a=spin+2.1*t+.092*sin(39*t+i*pi);
          const offset=.854+.044*cos(t*39+pi*i);
          c.push(new V(R*offset*sin(rad)*cos(a),cy+R*offset*sin(rad)*sin(a),cz+R*offset*cos(rad)));
        }
        lock(c,t=>R*(hero?.207:.32)*(.28+.72*taper(t)),1.05+.81*rnd(),hero?5:4,.95);
      }
    }
  }
  if(ch===3){
    const cast=projection(positions,idx,true);
    // Short salt-and-pepper clusters are projected onto the actual cheek,
    // not onto a flat card. The philtrum and the corners of the lips stay clear.
    if(level)for(const s of [-1,1]){
      for(let i=0;i<(hero?26:8);i++){
        const r=(i+rnd()*.63)/(hero?26:8),path=[];
        const length=8.3+7.1*r+(rnd()-.5)*4.2;
        for(let k=0;k<=5;k++){
          const t=k/5,x=s*(r*23.5+(1.1+4.7*r)*t+.45*sin(3*t+r*14));
          const y=1660.2-6.5*r*r-length*t-rnd()*.55;
          path.push(new V(x,y,(cast(x,y)??95)+.47+1.52*sin(t*pi)));
        }
        lock(path,t=>(.81+.39*r)*taper(t),.69+1.12*rnd(),4,.81);
      }
      for(let i=0;i<(hero?108:18);i++){
        const r=rnd(),u=rnd(),x0=(3+56*r)*s;
        const top=1627+33*r+6*Math.max(0,r-.34);
        const y0=top-(15+12*r)*u+(rnd()-.5)*2;
        if(Math.abs(x0)<26&&y0>1632)continue;
        let z=cast(x0,y0);
        if(!z||z<36)continue;
        const path=[];
        for(let j=0;j<=3;j++){
          const t=j/3,x=x0-s*(.31+4.1*r)*t+.65*sin(r*13+4*t),y=y0-(6+6*u)*t;
          const test=cast(x,y);
          z=test&&test>43?Math.max(z-4,test):z-2;
          path.push(new V(x,y,z+.17+1.04*sin(pi*t)));
        }
        const shade=.71+(1-r)*.94+1.82*rnd();
        lock(path,t=>(.39+.43*u)*taper(t),shade,3,.82);
      }
    }
  }
  if(ch===3||ch===8){
    const full=head==='OP11',short=head==='OP08';
    if(!full&&!short)return;
    const origin=new V(0,1713,-1);
    const cast=projection(positions,idx.slice(0,faceCount),false);
    const cols=hero?48:mid?27:13,rows=hero?21:mid?12:6;
    const base=positions.length/3,chart=[];
    function extent(a){return 1.586-.393*cos(a)-.061*sin(a)**4-.009*cos(a*3)}
    function radial(a,h){
      const t=extent(a)*h;
      const p=Math.asin(sin(t)*sin(a)),q=Math.atan2(cos(t),sin(t)*cos(a));
      const hit=cast(p,q);
      const norm=hit.sub(origin);
      // The edge near the temples is shared by the ear. A constrained radial
      // field stops ear triangles from lifting the cropped hair.
      const scale=Math.hypot(norm.x/76,norm.y/109,norm.z/(norm.z>0?98:94));
      return Math.max(.92,Math.min(1.043,scale));
    }
    const m=level?20:10,n=level?9:5;
    for(let j=0;j<=n;j++)for(let i=0;i<m;i++)chart.push(radial(tau*i/m,j/n));
    function crown(a,r,raise=0){
      const u=((a/tau)%1+1)%1*m,v=clamp(r)*n;
      const i=Math.floor(u)%m,j=Math.min(n-1,Math.floor(v)),t=extent(a)*r;
      const row=k=>chart[k*m+i]*(1-(u-i))+chart[k*m+(i+1)%m]*(u-i);
      const d=row(j)*(1-v+j)+row(j+1)*(v-j);
      const p=new V(76*sin(t)*sin(a),109*cos(t),(cos(a)>0?98:94)*sin(t)*cos(a));
      const x=p.x,y=p.y,z=p.z;
      const fade=1-ramp(.85,1,r);
      const wave=1.92*sin(x*.29+y*.17)*sin(z*.27+x*.08)+1.47*sin(y*.24-z*.18+cos(x*.1))+1.13*cos(.41*x+.15*y-.12*z);
      const amount=(full?13.9+wave:6.7+.67*wave)*fade-2.7+raise-10*ramp(.955,1,r);
      return p.multiplyScalar(d+amount/Math.max(1,p.length())).add(origin);
    }
    const top=crown(0,0);
    vertex(top.x,top.y,top.z,0,0,-2001);
    for(let j=1;j<=rows;j++)for(let i=0;i<cols;i++){
      const a=tau*i/cols,r=j/rows,p=crown(a,r);
      const gain=.81+.42*rnd()+(full ? .74 : 0)*ramp(.61,.97,r)*sin(a)**4;
      vertex(p.x,p.y,p.z,p.x,p.z,-2000-gain);
      const m=base+1+(j-1)*cols,b=m+i,next=m+(i+1)%cols;
      if(j===1)idx.push(base,b,next);
      else idx.push(b-cols,b,next-cols,next-cols,b,next);
    }
    // Tangential layers pick up light as clumps over the continuous crop.
    // A strip's centre is lifted and its sides disappear into the cap.
    function ribbon(points,width,shade,depth=1){
      const m=points.length-1,N=new V(),side=new V(),p=new V();
      const k=positions.length/3,phase=rnd()*217;
      let len=0;
      for(let i=0;i<=m;i++){
        const v=points[i],f=i/m,s=taper(f);
        if(i)len+=points[i].distanceTo(points[i-1]);
        N.copy(v).sub(origin).normalize();
        side.subVectors(points[Math.min(i+1,m)],points[Math.max(i-1,0)]).cross(N).normalize();
        for(let j=-1;j<=1;j++){
          p.copy(v).addScaledVector(side,width*s*j).addScaledVector(N,depth*s*(j===0?1.6:-1.3));
          vertex(p.x,p.y,p.z,phase+j*width,len,-1000-shade*(j===0?1:.75));
          if(j===1||i===m)continue;
          const l=k+3*i+j+1;
          idx.push(l,l+1,l+3,l+3,l+1,l+4);
        }
      }
    }
    if(level){
      const groups=hero?(full?138:46):(full?31:12);
      for(let i=0;i<groups;i++){
        const a=i*2.39996,r=full?Math.sqrt((i+.5)/groups)*.975:.61+.32*rnd();
        if(short&&cos(a)>0)continue;
        const points=[],phase=rnd()*tau,k=hero?8:5;
        const drift=(.054+.047*rnd())/Math.max(.31,sin(r*1.3));
        for(let j=0;j<=k;j++){
          const t=j/k;
          const u=a+drift*(sin(7*t+phase)+.9*(t-.5));
          const v=Math.min(.989,r+.212*(t-.5)+.025*cos(4*t+phase));
          points.push(crown(u,v,2.93*sin(pi*t)-1.83));
        }
        const silver=full&&Math.abs(sin(a))>.74&&r>.56;
        ribbon(points,5.65+rnd()*3.2,.87+rnd()*(silver?1.49:.81),1.23);
      }
    }
    if(short){
      // The quiff is parted at the operator's left. Different paths wrap
      // across the forehead, through the visor opening and down the temple.
      const waves=[
        [[38,1771,81],[18,1784,101],[2,1782,111],[-13,1768,117],[-22,1753,113],[-34,1759,107],[-26,1765,108]],
        [[31,1775,91],[11,1790,98],[-12,1786,105],[-25,1770,107],[-39,1765,105],[-44,1754,102],[-33,1748,108],[-36,1757,107]],
        [[8,1784,89],[-21,1782,98],[-36,1775,98],[-43,1761,93],[-55,1757,85],[-52,1743,95],[-43,1749,101]],
        [[18,1773,91],[4,1775,112],[-7,1764,116],[-10,1746,117],[-21,1741,115],[-26,1747,110],[-19,1747,113]],
        [[-6,1777,92],[-23,1771,107],[-31,1754,111],[-39,1740,111],[-54,1735,99],[-55,1745,95],[-49,1741,101]],
        [[-32,1773,86],[-53,1767,83],[-60,1750,85],[-55,1739,95],[-63,1730,86],[-72,1741,76],[-69,1749,69]],
        [[-54,1763,59],[-62,1749,70],[-63,1735,81],[-69,1723,76],[-58,1717,86],[-59,1726,82]],
        [[-45,1762,74],[-56,1752,86],[-48,1740,98],[-52,1728,96],[-63,1725,85],[-68,1711,69],[-62,1703,59]],
        [[41,1761,82],[36,1771,93],[23,1780,103],[8,1781,112],[2,1770,114],[12,1764,110],[17,1771,106]],
        [[-31,1771,95],[-22,1786,108],[-5,1789,113],[8,1783,112],[6,1774,118],[-4,1777,119],[-1,1781,115]]
      ];
      const total=level?waves.length:6;
      for(let i=0;i<total;i++){
        const path=new CatmullRomCurve3(waves[i].map(v=>new V(...v)));
        const points=path.getPoints(hero?19:mid?12:7),w=(i===7?3.5:i===3?4.8:7.4)*(hero?1:1.18);
        lock(points,t=>w*taper(t),.77+.67*rnd(),hero?7:mid?5:4,.72);
        if(hero)for(let j=0;j<3;j++){
          const more=points.map((p,k)=>p.clone().add(new V((j-1)*2.72+1.8*cos(.51*k+j),1.43*sin(.71*k+j),2.35+sin(k*.46))));
          ribbon(more,w*.61,1.13+.61*rnd(),1.82);
        }
      }
    }
  }
  return braidRange;
}
