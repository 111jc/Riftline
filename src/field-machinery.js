import {IcosahedronGeometry} from 'three';
import {rust,orange,teal,navy,steel,silver,yellow,black,ivory} from './field-buildings.js';
import {tint,TAU} from './field-mesh.js';

export function rail(g,a,b,color=yellow,h=1.04,space=1.8) {
  const count=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[2]-b[2])/space));
  for(let i=0;i<=count;i++){
    const t=i/count;
    g.box(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t+h*.5,a[2]+(b[2]-a[2])*t,.061,h,.061,color,'paint');
  }
  for(const y of [h,h*.5]){
    g.bar([a[0],a[1]+y,a[2]],[b[0],b[1]+y,b[2]],.055,color,'paint');
  }
}
function ladder(g,x,z,bottom,top,color,step=.38) {
  for(const side of [-1,1])g.box(x+side*.316,(bottom+top)*.5,z,.063,top-bottom,.082,color,'paint');
  for(let j=bottom+.18;j<top;j+=step)g.box(x,j,z,.63,.045,.062,color,'paint');
}
export function truss(g,a,b,h,d,count,col,width=.14,key='metal') {
  const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz)||1;
  const p=(t,y,s)=>[a[0]+dx*t-dz/length*s,a[1]+(b[1]-a[1])*t+y,a[2]+dz*t+dx/length*s];
  for(const side of [-1,1]){
    const s=d*.5*side;
    for(const y of [0,h])g.bar(p(0,y,s),p(1,y,s),width*1.46,col,key);
    for(let i=0;i<count;i++) {
      const y=i%2?0:h;
      g.bar(p(i/count,y,s),p((i+1)/count,h-y,s),width,col,key);
    }
  }
  for(let i=0;i<=count;i+=2){
    g.bar(p(i/count,0,-d*.5),p(i/count,0,d*.5),width*1.17,col,key);
    g.bar(p(i/count,h,-d*.5),p(i/count,h,d*.5),width,col,key);
  }
}
export function cabin(g,x,y,z,color) {
  g.box(x,y,z,2.27,1.85,1.9,color);
  g.box(x,y+.15,z,2.33,1.03,1.94,0x233c44,'paint');
  for(const a of [-1,1])for(const b of [-1,1]) {
    g.box(x+a*1.065,y+.13,z+b*.92,.14,1.19,.13,color);
    g.box(x+a*.48,y+.07,z+b*.96,.073,1.17,.061,black,'paint');
  }
  g.box(x,y+.97,z,2.55,.17,2.16,navy);
  g.box(x,y-1.04,z,2.55,.24,2.12,navy);
  g.card('danger',x,y-.644,z+.966,2.24,.4);
  g.box(x-.82,y+1.21,z+.75,.16,.24,.16,0xff5326,'light');
}
export function gantry(ctx,x,z,width,height,col) {
  const {g,physics}=ctx,{box,bar,disc,card,own,cable}=g;
  const supports=[];
  const span=width*.5,overhang=span+2.36,h=height;
  const entry=physics.add(x,h+.68,z,2*overhang,1.93,3.75,'metal',490);
  const group={walls:[],slabs:[entry]};
  ctx.detailInfo.gantries.push({x,z,width,height,col,entry,supports});
  entry.supports=supports;entry.minSupport=3;entry.group=group;
  for(const a of [-1,1]){
    const xx=x+a*span;
    for(const b of [-1,1]) {
      const zz=z+b*2.84;
      const leg=physics.add(xx,h*.5,zz,1.06,h,1.1,'metal',218);
      physics.sections(leg,[[xx,0,zz,1.46,1.76],[xx,.5,zz,1.46,1.76],
        [xx,.5,zz,1.27,1.66],[xx,.764,zz,1.27,1.66],[xx,.99,zz,1,1.49],
        [xx,2.326,zz,.99,1.19],[xx-a*.63,h,z+b*1.46,.91,1.02]]);
      leg.group=group;supports.push(leg);
      own(leg,()=>{
        box(xx,.25,zz,1.46,.5,1.76,0xbeb9a6,'concrete');
        box(xx,.624,zz,1.27,.28,1.66,navy);
        box(xx,.858,zz,1,.27,1.49,col);
        bar([xx,.85,zz],[xx-a*.63,h,z+b*1.46],.69,col,'metal',.92);
        for(const k of [-1,1]) {
          bar([xx+k*.38,.85,zz],[xx+k*.38-a*.63,h,z+b*1.46],.128,tint(col,.71),'metal',1.02);
        }
        box(xx,1.66,zz,.99,1.33,1.19,black,'paint');
        card('danger',xx,1.69,zz+b*.602,1.23,.88,b>0?'s':'n',Math.PI*.5);
        card('danger',xx+.503*a,1.69,zz,1.14,.88,a>0?'e':'w',Math.PI*.5);
      });
    }
    own(entry,()=>{
      bar([xx-a*.35,h*.52,z-2.13],[xx-a*.35,h*.52,z+2.13],.26,col);
      for(const b of [-1,1]){
        bar([xx-a*.35,h*.52,z+b*2.12],[xx-a*.58,h*.95,z-b*1.58],.21,tint(col,.83));
        bar([xx-a*.39,h*.63,z+b*1.89],[xx-a*3.75,h,z+b*1.52],.33,col,'metal',.39);
      }
      box(xx-a*.63,h-.34,z,1.22,.69,4.2,col);
    });
  }
  own(entry,()=>{
    for(const b of [-1,1]){
      const zz=z+b*1.47;
      box(x,h+.46,zz,2*overhang,1.37,.69,col);
      for(const y of [h-.23,h+1.12])box(x,y,zz,2*overhang+.04,.115,.922,tint(col,.75));
      for(let n=-overhang+.46;n<overhang;n+=1.57)box(x+n,h+.47,zz,.105,1.36,.887,tint(col,.86));
      box(x,h+1.25,zz,2*overhang+.03,.13,1.2,navy);
      rail(g,[x-overhang,h+1.31,zz+b*.53],[x+overhang,h+1.31,zz+b*.53],yellow,1,2.3);
      box(x-2.1,h+.42,zz+b*.491,4.44,1.19,.078,navy);
      card(ctx.id?'cargo':'mine',x-2.1,h+.43,zz+b*.548,4.27,1.07,b>0?'s':'n');
      card('load',x+5.15,h+.46,zz+b*.487,2.71,.87,b>0?'s':'n');
      for(const k of [-1,1])card('danger',x+k*(overhang-.74),h+.49,zz+b*.476,1.33,.96,b>0?'s':'n');
      cable([x-overhang+.6,h+1.25,zz],[x+.4,h+1.24,zz],1.94,.042);
    }
    for(let n=-overhang+.7;n<overhang;n+=2.07)box(x+n,h+.15,z,.26,.33,3.14,navy);
    const trolley=x+2.91;
    box(trolley,h+1.58,z,3.12,.72,3.5,navy);
    box(trolley,h+2.17,z,2.81,.81,2.86,col);
    box(trolley,h+2.61,z,3.02,.15,3.1,ivory);
    card('vent',trolley,h+2.2,z+1.443,1.28,.56);
    for(const a of [-1,1])for(const b of [-1,1])
      bar([trolley+a*.91,h+1.34,z+b*.55],[trolley+a*.47,h-4.4,z+b*.34],.054,black,'paint');
    box(trolley,h-4.56,z,1.56,.62,1.01,col);
    card('danger',trolley,h-4.56,z+.516,1.47,.58);
    bar([trolley,h-4.7,z],[trolley,h-5.49,z],.17,steel,'paint');
    bar([trolley,h-5.48,z],[trolley+.43,h-5.72,z],.17,black,'paint');
    bar([trolley+.43,h-5.72,z],[trolley+.69,h-5.19,z],.17,black,'paint');
    cabin(g,x-span+1.9,h-1.5,z+1.58,col);
    ladder(g,x-span,z+3.52,.88,h+2.15,yellow);
    bar([x-span,h+1.29,z+3.52],[x-span,h+1.29,z+1.49],.68,steel,'paint',.14);
    for(const k of [-1,1])disc(x+k*overhang,h+2.49,z+.82,.12,.27,0xff341a,'light',6);
  });
}

export function tank(ctx,x,z,r,h,col,number) {
  const {g,physics}=ctx,{disc,pipe,box,card}=g;
  const shell=physics.add(x,h*.5,z,r*1.75,h,r*1.75,'metal',315);
  physics.lathe(shell,x,z,[[0,r+.27],[.5,r+.27],[.5,r],[h,r],[h+.6,r*.35],[h+.695,r*.35]],20);
  g.own(shell,()=>{
    disc(x,.25,z,r+.27,.5,0xc1b8a3,'concrete',20);
    disc(x,h*.5+.2,z,r,h-.4,col,'metal',20);
    disc(x,h+.29,z,r,.62,col,'metal',20,r*.35);
    disc(x,h+.63,z,r*.35,.13,steel,'paint',16);
    for(let y=.65;y<=h+.01;y+=2.1)disc(x,y,z,r+.051,.079,tint(col,.66),'paint',20);
    disc(x,h*.68,z,r+.061,1.65,ctx.id?teal:rust,'metal',20);
    card('mark'+number,x,h*.68,z+r+.091,1.57,1.26);
    card('hazard',x,1.56,z+r+.086,.69,.69);
    ladder(g,x-r*.53,z+r*.887,.24,h+1.13,yellow);
    for(const a of [-1,1]){
      const xx=x+r*.64*a;
      pipe([xx,.3,z+r*.89],[xx,h+.68,z+r*.89],.127,steel,'metal',8,false);
      pipe([xx,h+.68,z+r*.89],[xx,h+.68,z],.127,steel,'metal',8,false);
      for(let y=1.17;y<h;y+=2.95)disc(xx,y,z+r*.89,.182,.123,silver,'paint',8);
    }
    const seg=12;
    for(let i=0;i<seg;i++){
      const a=i*TAU/seg,b=(i+1)*TAU/seg,dx=r*.96;
      box(x+Math.cos(a)*dx,h+.56,z+Math.sin(a)*dx,.07,1.08,.07,yellow,'paint');
      g.bar([x+Math.cos(a)*dx,h+1.08,z+Math.sin(a)*dx],[x+Math.cos(b)*dx,h+1.08,z+Math.sin(b)*dx],.063,yellow,'paint');
    }
  });
}
function pipeBridge(ctx,x,z,axis,len,h,col) {
  const {g,physics}=ctx;
  const p=(u,v,s)=>axis?[x+s,v,z+u]:[x+u,v,z+s];
  const dims=(l,v,d)=>axis?[d,v,l]:[l,v,d];
  const supports=[];
  const bridge=physics.add(x,h,z,...dims(len,.89,2.08),'metal',325);
  const group={walls:[],slabs:[bridge]};
  bridge.supports=supports;bridge.group=group;
  const count=Math.max(1,Math.round(len/14));
  bridge.minSupport=Math.ceil((count+1)*.58);
  g.own(bridge,()=>{
    for(const k of [-1,0,1]){
      const radius=k===0?.355:.249;
      g.pipe(p(-len*.5,h,k*.735),p(len*.5,h,k*.735),radius,k===0?col:k<0?steel:ivory,'metal',10);
      for(let u=-len*.5+1.27;u<len*.5;u+=5.6)g.pipe(p(u,h,k*.735),p(u+.18,h,k*.735),radius+.065,navy,'paint',8,false);
    }
  });
  for(let i=0;i<=count;i++){
    const u=i/count*len-len*.5;
    const foot=physics.add(...p(u,h*.5,0),...dims(.63,h,.74),'metal',138);
    supports.push(foot);foot.group=group;
    g.own(foot,()=>{
      g.box(...p(u,h*.47,0),.61,h*.94,.61,navy);
      g.box(...p(u,.35,0),.94,.7,.94,0xaca799,'concrete');
      g.box(...p(u,h-.5,0),...dims(.73,.26,2.7),steel);
      for(const k of [-1,1])g.bar(p(u,h-1.64,0),p(u,h-.51,k*1.21),.144,steel);
      for(const side of [-1,1])g.card('danger',...p(u,1.43,side*.313),1.18,.586,axis?(side>0?'e':'w'):(side>0?'s':'n'),Math.PI*.5);
    });
  }
}
export function chimney(ctx,x,z,h) {
  const {g}=ctx;
  const b=ctx.physics.add(x,h*.5,z,2.7,h,2.7,'concrete',424);
  g.own(b,()=>{
    g.disc(x,h*.3,z,1.66,h*.6,0xa4907f,'concrete',16,1.16);
    for(let i=0;i<6;i++){
      const step=h*.4/6;
      g.disc(x,h*.6+step*(i+.5),z,1.16-i*.04,step,i%2?rust:ivory,'metal',16,1.12-i*.04);
    }
    g.disc(x,h+.11,z,.94,.22,navy,'metal',16);
    g.disc(x,h+.32,z+.78,.125,.21,0xff2a14,'light',6);
    g.disc(x,h*.62,z,1.82,.16,steel,'paint',14);
    ladder(g,x,z+1.62,.23,h*.64,steel,.54);
  });
}
function radar(ctx) {
  const {g,physics}=ctx;
  const x=25,z=-18,y=6.44;
  const support=physics.add(x,y+3.51,z,6.24,7.02,6.24,'metal',440);
  const dome=physics.add(x,y+11.37,z,9.52,9.69,9.52,'metal',270);
  const slabs=ctx.radarRoof.slabs.filter(b=>Math.abs((b.x0+b.x1)*.5-x)<3.45&&Math.abs((b.z0+b.z1)*.5-z)<3.45);
  support.supports=slabs;support.minSupport=Math.ceil(slabs.length*.4);support.above=dome;
  support.group=ctx.radarRoof;ctx.radarRoof.slabs.push(support);
  g.own(support,()=>{
    g.disc(x,y+3.04,z,3.54,6.08,0xe1e5df,'concrete',20);
    g.disc(x,y+4.52,z,3.588,1.39,teal,'metal',20);
    g.card('mark03',x,y+4.51,z+3.63,1.7,1.13);
    g.disc(x,y+5.94,z,4.39,.33,navy,'metal',20);
    g.disc(x,y+6.52,z,3.25,.99,0xd0cfc1,'concrete',20);
    for(let i=0;i<18;i++) {
      const a=i/18*TAU,b=(i+1)/18*TAU;
      const q=(t,h)=>[x+Math.sin(t)*4.2,y+h,z+Math.cos(t)*4.2];
      g.bar(q(a,6.12),q(a,7.09),.062,yellow,'paint');
      g.bar(q(a,7.09),q(b,7.09),.062,yellow,'paint');
    }
    ladder(g,x-1.1,z+3.65,y,y+6.13,yellow);
  });
  g.own(dome,()=>{
    const geo=new IcosahedronGeometry(5.84,4),pos=geo.attributes.position;
    const point=i=>[x+pos.getX(i),y+11.37+pos.getY(i),z+pos.getZ(i)];
    for(let i=0;i<pos.count;i+=3) {
      const a=point(i),b=point(i+1),c=point(i+2);
      const mid=a.map((v,j)=>(v+b[j]+c[j])/3);
      const inset=p=>p.map((v,j)=>mid[j]+(v-mid[j])*.981);
      g.face('paint',0x76888e,a,b,c);
      const lift=p=>[x+(p[0]-x)*1.0037,y+11.37+(p[1]-y-11.37)*1.0037,z+(p[2]-z)*1.0037];
      g.face('paint',tint(0xe5e9e6,.82+ctx.rng()*.22),lift(inset(a)),lift(inset(b)),lift(inset(c)));
    }
    geo.dispose();
    g.disc(x,y+17.49,z,.098,.61,steel,'paint',8);
    g.disc(x,y+17.86,z,.164,.23,0xff3d21,'light',8);
  });
}
export function machines(ctx) {
  if(ctx.id){
    gantry(ctx,44,11,20,16,0xe76b27);
    radar(ctx);
    tank(ctx,-56,56,3.05,9,ivory,'04');
    tank(ctx,-64,56,3.15,11,steel,'05');
    tank(ctx,-60,-42,3.36,11,ivory,'06');
    tank(ctx,57,-29,3.07,9,ivory,'07');
    tank(ctx,62,4,2.51,8.6,steel,'08');
    pipeBridge(ctx,-22,9,false,24,5.88,teal);
    pipeBridge(ctx,-42,-12,true,26,5.32,teal);
    pipeBridge(ctx,42,-37,true,30,5.17,navy);
    pipeBridge(ctx,51,40,false,28,6.15,navy);
  }else{
    gantry(ctx,0,24,18.6,13.9,0xd25b26);
    for(const args of [[-53,53,3.12,10,ivory,'01'],[-60,55,3.21,12,steel,'02'],[-29,-58,3.51,17,ivory,'03'],[-21,-58,3.51,17,silver,'04'],[-13,-62,3.41,16,ivory,'05'],[56,29,3.3,12,ivory,'06'],[63,20,3.52,13,silver,'07'],[60,7,2.65,10,ivory,'08'],[-54,-25,3.17,13,ivory,'09']])tank(ctx,...args);
    chimney(ctx,-34,-63,32);chimney(ctx,-39,-63,26);
    chimney(ctx,53,23,23);
    pipeBridge(ctx,-.5,-12,false,38,7.37,rust);
    pipeBridge(ctx,-29,1,false,26,5.52,teal);
    pipeBridge(ctx,-42,32,true,26,5.11,rust);
    pipeBridge(ctx,46,43,false,30,5.36,teal);
    pipeBridge(ctx,51,-1,true,26,6.21,rust);
    pipeBridge(ctx,-32,-42,false,30,5.69,teal);
    truss(ctx.g,[-29,17,-58],[31,12,-58],2.43,3.2,22,steel,.164);
    ctx.g.bar([-29,18.1,-58],[31,13.1,-58],2.98,navy,'metal',.94);
    ctx.g.box(31,6,-58,2.26,12,2.24,steel,'metal');
    ctx.physics.add(31,6,-58,2.26,12,2.24,'metal');
  }
}

