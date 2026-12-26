import {Group,BufferGeometry,Float32BufferAttribute,Mesh} from 'three';
import {clamp,TAU,tint,randomSequence} from './field-mesh.js';
import {facade,teal,navy,steel,black,ivory,orange,yellow,rust,silver} from './field-buildings.js';
import {rail} from './field-machinery.js';

export const sides=[-1,1],opposite={n:'s',s:'n',w:'e',e:'w'};
export function placard(g,id,x,y,z,w,h,side='s',color=0xffffff,angle=0) {
  g.card(id,x,y,z,w,h,side,angle,color,'print');
}
export const newFrame=()=>({walls:[],slabs:[]});
export function support(frame,block,pieces,min=1){
  block.group=frame;block.supports=pieces;block.minSupport=min;frame.slabs.push(block);return block;
}

// One irregular lattice defines the accessible openings, hit testing, building
// load paths, shading ownership and the exposed interior of a fracture.
export function panelWall(ctx,o){
  const {g,physics,rng}=ctx;
  const {x,z,side='s',len,rows=3,rise=1,base=0,th=.46,unit=1,kind='concrete',key='concrete',
    color=0xbcb3a4,hp=94,doors=[],windows=false,frame=newFrame(),decorate,course}=o;
  const {p,dims}=facade(x,z,side);
  const cols=Math.max(1,Math.round(len/unit)),cw=len/cols,height=rows*rise;
  const fill=Array.from({length:rows},()=>Array(cols).fill(''));
  const grid=Array.from({length:rows},()=>Array(cols).fill(null));
  const get=(u,y)=>grid[clamp(Math.floor((y-base)/rise),0,rows-1)]?.[clamp(Math.floor((u+len/2)/cw),0,cols-1)];
  const bx=(u,v,f,w,h,d,c,k=key)=>g.box(...p(u,v,f),...dims(w,h,d),c,k);
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const u=cw*(i+.5)-len*.5;
    const portal=doors.some(([at,w,h])=>Math.abs(u-at)<w*.5-.001&&j<h);
    const win=typeof windows==='function'&&windows(u,j,i);
    fill[j][i]=portal?'open':win?'pane':'solid';
  }
  const node=Array.from({length:rows+1},(_,j)=>Array.from({length:cols+1},(_,i)=>{
    const jag=i>0&&j>0&&j<rows&&i<cols&&[fill[j][i],fill[j-1][i],fill[j][i-1],fill[j-1][i-1]].every(v=>v==='solid');
    return [cw*i-len*.5+(jag?.21*cw*(rng()-.5):0),base+j*rise+(jag?.19*rise*(rng()-.5):0)];
  }));
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const type=fill[j][i];if(type==='open')continue;
    const u=cw*(i+.5)-len*.5,y=base+rise*(j+.5),pane=type==='pane';
    const b=physics.add(...p(u,y),...dims(cw,rise,pane?.066:th),pane?'glass':kind,pane?10:hp);
    grid[j][i]=b;b.group=frame;
    g.own(b,()=>{
      if(pane){
        const l=u-cw/2,r=l+cw,d=y-rise/2,t=d+rise;
        g.face('glass',0x557381,p(l,d),p(r,d),p(r,t),p(l,t));
        for(const s of sides)bx(u+s*(cw/2-.024),y,0,.048,rise,.104,navy,'paint');
        for(const s of sides)bx(u,y+s*(rise/2-.021),0,cw,.042,.11,steel,'paint');
      }else{
        const v=[node[j][i],node[j][i+1],node[j+1][i+1],node[j+1][i]];
        const outside=v.map(([q,t])=>p(q,t,th/2)),inside=v.map(([q,t])=>p(q,t,-th/2));
        b.fracture={outside,inside,grid,i,j};
        const c=course?course(i,j,u):color;
        const l=j===0?.58:.965,h=j===rows-1?.86:1;
        g.face(key,c,...outside,null,[l,l,h,h]);
        g.face(key,tint(c,.79),inside[1],inside[0],inside[3],inside[2],null,[l,l,h,h]);
        for(let k=0;k<4;k++){const n=(k+1)%4;
          g.face(key,tint(c,.62),inside[k],inside[n],outside[n],outside[k]);
        }
      }
      decorate?.({i,j,u,y,p,bx,cw,rise,b,th,side,pane,cols,rows,type});
    });
  }
  frame.walls.push(grid);
  return {p,bx,dims,grid,get,frame,cap:grid[rows-1],height:base+height};
}

export function runSteps(ctx,x,z,side,height,run,width=2.37,style='metal',guard=true){
  // x,z is the upper landing. The lower end follows the outward normal.
  const {g,physics}=ctx,{p,dims}=facade(x,z,side),old=style==='block';
  const n=Math.ceil(height/.224),rise=height/n,tread=run/n;
  for(let i=0;i<n;i++){
    const f=run-(i+.5)*tread,h=(i+1)*rise;
    const b=physics.add(...p(0,h/2,f),...dims(width,h,tread),old?'concrete':'metal',old?167:124);
    g.own(b,()=>{
      g.box(...p(0,h/2,f),...dims(width,h,tread),old?0xeacba2:0x768087,old?'block':'concrete');
      g.box(...p(0,h-.042,f),...dims(width+.038,.086,tread+.019),old?0xe8d6b2:0xafb7b7,old?'pavers':'steelDeck');
      g.box(...p(0,h-.029,f+tread*.5+.012),...dims(width,.061,.042),old?0xf3d49e:i%3===0?yellow:0x9fa29a,old?'block':'paint');
      for(const s of sides){
        const edge=s*(width*.5-.04);
        if(old){
          g.box(...p(edge,h+.16,f),...dims(.154,.32,tread+.018),0xb2885b,'block');
        }else if(guard){
          if(i%3===0||i===n-1)g.box(...p(edge,h+.449,f),.068,.94,.068,yellow,'paint');
          for(const y of [.48,.939])g.bar(p(edge,h+y-rise*.5,f+tread*.5),p(edge,h+y+rise*.5,f-tread*.5),.057,yellow,'paint');
        }
      }
    });
  }
  ctx.paths.push({start:p(0,0,run+.66),end:p(0,height,-.51),height});
}

export function walkway(ctx,o) {
  const {g,physics}=ctx;
  const {x,z,axis=false,length,width=3.25,level=3.69,color=0x98512d,legs,old=false,
    steps=[],guards=true,foot=.42,rails=true,breaks=[]}=o;
  const side=axis?'w':'s',{p,dims}=facade(x,z,side);
  const n=Math.ceil(length/1.93),dx=length/n,frame=newFrame(),posts=[];
  const wallColor=old?0xf4d7b3:color;
  for(const u of legs||[-length*.5+.62,length*.5-.62]){
    for(const a of sides){
      const f=a*(width*.5-.27);
      const b=physics.add(...p(u,level*.5,f),...dims(foot,level,foot),old?'concrete':'metal',old?169:177);
      b.group=frame;posts.push({b,u});
      g.own(b,()=>{
        const key=old?'block':'metal',c=old?wallColor:color;
        g.box(...p(u,level*.5,f),foot,level,foot,c,key);
        g.box(...p(u,.26,f),foot+.23,.52,foot+.23,old?wallColor:0x797975,old?'block':'concrete');
        g.box(...p(u,level-.37,f),...dims(foot+.26,.29,foot+.1),old?0xdebb89:navy,key);
        if(!old){
          for(const sign of sides)g.box(...p(u+sign*(foot*.5-.013),level*.5,f),...dims(.038,level,foot+.091),tint(c,.72),'metal');
          if(Math.abs(u)<length*.5-1.6)for(const sign of sides)g.bar(p(u,level-1.28,f),p(u+sign*.93,level-.39,f),.117,c,'metal');
          g.card('danger',...p(u,1.01,f+a*(foot*.5+.018)),.97,foot*.84,axis?(a>0?'w':'e'):(a>0?'s':'n'),Math.PI*.5);
        }
      });
    }
  }
  const panels=[];
  for(let i=0;i<n;i++){
    const u=-length*.5+(i+.5)*dx;
    const min=Math.min(...posts.map(t=>Math.abs(u-t.u)));
    const near=posts.filter(t=>Math.abs(t.u-u)<min+1.26).map(t=>t.b);
    const b=physics.add(...p(u,level-.123),...dims(dx,.246,width),old?'concrete':'metal',old?147:108);
    support(frame,b,near);panels.push(b);
    g.own(b,()=>{
      g.box(...p(u,level-.128),...dims(dx,.254,width),old?0xdfbd8d:0xaeb5b1,old?'pavers':'steelDeck');
      for(const a of sides) {
        const f=width*.5*a;
        g.box(...p(u,level-.219,f),...dims(dx,.391,.165),wallColor,old?'block':'metal');
        if(!rails||breaks.some(([at,wide,side])=>(side===undefined||side===a)&&Math.abs(u-at)<=wide*.5))continue;
        if(old){
          g.box(...p(u,level+.208,f),...dims(dx,.431,.32),0xe8c69a,'block');
          g.box(...p(u,level+.462,f),...dims(dx,.111,.39),0xe3cb99,'render');
          g.box(...p(u-dx*.25,level+.636,f),...dims(dx*.36,.288,.35),0xe4c693,'block');
        }else{
          g.box(...p(u,level+.052,f),...dims(dx,.13,.094),yellow,'paint');
          g.box(...p(u-dx*.486,level+.494,f),.052,1,.052,yellow,'paint');
          for(const v of [.57,.995])g.box(...p(u,level+v,f),...dims(dx,.049,.049),yellow,'paint');
          if(i%3===0)g.box(...p(u,level-.38,f*.42),...dims(.84,.103,.28),0xffebbf,'light');
        }
      }
    });
  }
  for(const [s,len] of steps) {
    const start=p(s*length*.5,0);
    runSteps(ctx,start[0],start[2],axis?(s>0?'s':'n'):(s>0?'e':'w'),level,len,width,old?'block':'metal',guards);
  }
  return {p,panels,posts,frame,pieceAt:u=>panels[clamp(Math.floor((u+length*.5)/dx),0,n-1)]};
}

export function yardCover(ctx,{cargo=[],stacks=[],barriers=[]}){
  for(const [x,z,axis,color,levels=1,len=6.08] of cargo){
    let prior;
    for(let i=0;i<levels;i++){
      const piece=ctx.container(x,z,axis,color instanceof Array?color[i]:i===0?color:navy,i*2.59,len);
      if(prior)prior.above=piece;
      prior=piece;
    }
  }
  for(const args of stacks)ctx.stack(...args);
  for(const args of barriers)ctx.barrier(...args);
}

export function gabion(ctx,x,z,axis=0,len=3,h=1.32,c=0x958469){
  const {g,physics}=ctx;
  const {p,dims}=facade(x,z,axis?'w':'s');
  const n=Math.max(1,Math.round(len/1.31)),dx=len/n;
  for(let i=0;i<n;i++){
    const u=dx*(i-(n-1)*.5);
    const b=physics.add(...p(u,h*.5),...dims(dx,h,1.09),'concrete',107);
    g.own(b,()=>{
      g.box(...p(u,h*.5),...dims(dx-.034,h,1.06),c,'concrete');
      for(const a of sides){
        g.card('mesh',...p(u,h*.5,a*.536),dx-.035,h,axis?(a>0?'w':'e'):(a>0?'s':'n'),0,0x645a4c);
        g.box(...p(u,h-.06,a*.531),...dims(dx,.063,.066),0x5e5950,'paint');
        for(const s of sides)g.box(...p(u+s*dx*.467,h*.5,a*.533),.044,h,.044,0x756d60,'paint');
      }
    });
  }
}

export function strip(ctx,x,z,len,axis=0,type='white',wide=.137,dash=0,y=.011,col=0xd8d3bf){
  const n=Math.ceil(len/(dash||5)),step=len/n;
  for(let i=0;i<n;i++){
    const t=step*(i-(n-1)*.5);
    ctx.g.card(type,x+(axis?0:t),y,z+(axis?t:0),step*(dash?.51:.998),wide,'u',axis?Math.PI*.5:0,col);
  }
}
export function floorBox(ctx,x,z,w,d,type='line',width=.14){
  for(const s of sides){
    strip(ctx,x,z+s*d*.5,w,0,type,width);
    strip(ctx,x+s*w*.5,z,d,1,type,width);
  }
}
export function helipad(ctx,r=7){
  const [x,z]=ctx.layout.vehicles[2],{g}=ctx;
  const segments=44;
  for(let j=0;j<segments;j++){
    const t=j*TAU/segments,dx=Math.sin(t),dz=Math.cos(t);
    g.card('white',x+dx*r,.014,z+dz*r,TAU*r/segments+.026,.317,'u',t,0xd8d4c3);
    if(j%4===0){
      g.disc(x+dx*(r+.61),.063,z+dz*(r+.61),.143,.126,navy,'paint',6);
      g.disc(x+dx*(r+.61),.14,z+dz*(r+.61),.091,.084,0x65e8c9,'light',6);
    }
  }
  g.card('helicopter',x,.018,z,r*.81,r*.81,'u');
}
export function markSites(ctx) {
  const {g,layout,zone}=ctx;
  for(let i=0;i<layout.sites.length;i++){
    const [x,z]=layout.sites[i];
    const col=zone===3?0xdc7d3f:zone===2?0xf69223:0xe9ae55;
    if(zone===3){
      for(let j=0;j<28;j++){
        const a=j*TAU/28;
        g.card('white',x+Math.sin(a)*2.61,.018,z+Math.cos(a)*2.61,.56,.18,'u',a,col);
      }
      g.card('mark'+'ABC'[i],x-1.57,.018,z+1.03,1.11,1.49,'u',0,col);
    }else{
      floorBox(ctx,x,z,5.2,5.2,'line');
      for(let s of sides)for(let j=0;j<4;j++)
        g.card('line',x+s*2.05,.015,z-1.43+j*.93,.8,.276,'u',-.74);
      g.card('mark'+'ABC'[i],x,.016,z+1.62,1.39,1.29,'u',0,col);
    }
  }
  const [x,z]=layout.exit;
  if(zone!==3)floorBox(ctx,x,z,6.3,6.3,'white');
}
export function fence(ctx,start,end,y=2.24,old=false){
  const {g}=ctx;
  const len=Math.hypot(end[0]-start[0],end[1]-start[1]),n=Math.ceil(len/3.98),w=len/n;
  const x=(start[0]+end[0])*.5,z=(start[1]+end[1])*.5;
  const {p,dims}=facade(x,z,start[0]===end[0]?'w':'s');
  for(let j=0;j<n;j++){
    const u=w*(j-(n-1)*.5);
    if(old){
      g.box(...p(u,y*.5),...dims(w,y,.72),0xe9cf9e,'block');
      g.box(...p(u,y+.154),...dims(w,.33,.94),0xeed1a3,'render');
      for(let t=-1;t<=1;t++)g.box(...p(u+t*w*.334,y+.641),...dims(w*.193,.69,.76),0xe5c492,'block');
    }else{
      g.box(...p(u-w*.5,y*.51),.092,y*1.08,.092,steel,'paint');
      g.box(...p(u,.193),...dims(w,.38,.373),0xaeb3af,'concrete');
      g.card('mesh',...p(u,y*.5+.143),w,y-.32,start[0]===end[0]?'w':'s',0,0xa7aaaa,'grass');
      for(const v of [y,y+.25])g.box(...p(u,v),...dims(w,.048,.049),steel,'paint');
    }
  }
}
export function lamp(ctx,x,z,dir=1,h=7.44,headCount=2) {
  const {g,physics}=ctx;
  const b=physics.add(x,h*.5,z,.25,h,.25,'metal',110);
  g.own(b,()=>{
    g.disc(x,.38,z,.28,.76,0x828688,'concrete',8);
    g.disc(x,h*.5,z,.137,h,steel,'metal',8,.082);
    g.box(x,h-.47,z,.18,.064,headCount*.72,steel,'paint');
    for(let i=0;i<headCount;i++){
      const t=z+(i-(headCount-1)*.5)*.71;
      g.bar([x,h-.42,t],[x+dir*.41,h-.23,t],.062,steel,'paint');
      g.box(x+dir*.436,h-.17,t,.211,.536,.64,navy);
      g.box(x+dir*.559,h-.17,t,.051,.447,.587,ctx.zone===5?0xffbd6d:0xd7ecff,'light');
    }
    g.box(x,1.53,z,.349,.561,.346,steel);
    g.card('hazard',x,1.57,z+.18,.273,.273);
  });
}

export function horizon(ctx,high=false){
  const {root,zone,layout,surfaces}=ctx;
  const snow=zone===2,sand=zone===3,coast=zone===4;
  const rng=randomSequence(309+zone*734);
  const n=high?436:221,count=high?26:13,bound=layout.bound;
  const seed=Float32Array.from({length:520},()=>rng()*2-1);
  function noise(t,k,off){
    const j=Math.floor(t*k),u=t*k-j;
    return seed[(j%k+off)%520]*(1-u)+seed[((j+1)%k+off)%520]*u;
  }
  const vertex=[],colors=[],coord=[],indices=[],trees=[];
  for(let i=0;i<n;i++){
    const t=i/n,a=t*TAU,x=Math.sin(a),z=-Math.cos(a),edge=1/Math.max(Math.abs(x),Math.abs(z));
    const mountains=.62+.165*Math.cos(5*a+.22)+.132*Math.sin(7*a+1.73)+.115*noise(t,17,31)+.152*noise(t,32,140)+.074*noise(t,104,389);
    const shear=noise(t,97,113)*1.39+noise(t,154,59)*.52;
    const detail=noise(t,144,88)*.61+noise(t,243,208)*.32;
    const mass=snow?Math.max(.18,mountains):coast?.26+.43*Math.cos(4*a+.16)+.21*noise(t,22,197):Math.max(.12,mountains*.81);
    for(let j=0;j<=count;j++){
      const u=j/count;
      const r0=coast?103:sand?bound*edge+14:snow?bound*edge+1.76:bound*edge+25;
      const run=snow?105:coast?78:sand?121:136;
      const slope=snow?Math.pow(Math.min(1,u*1.35),1.17):Math.min(1,u*1.39);
      const frame=clamp((1-u)*4);
      const waviness=(noise(t,168,85+j*4)*1.45+shear*3.4+detail*2.8)*slope;
      const offset=run*u+waviness+(snow?3:4)*Math.sin(41*u)*slope;
      const radius=r0+offset;
      const h=(snow?87:coast?39:sand?43:52);
      const peak=mass*h*slope*frame;
      const y=j===0?-3:peak+(detail*3+shear*.67+noise(t,186,6+j)*1.91)*slope*frame+(snow?Math.sin(31*u)*1.42:0)-1.3;
      const col=snow?[.9,.95,1]:coast?[.39,.49,.53]:[.88,.776,.61],k=.85+.128*noise(t,123,196+j)+.084*shear;
      vertex.push(x*radius,y,z*radius);colors.push(col[0]*k,col[1]*k,col[2]*k);coord.push(t*43,y*.07);
      if((snow||coast)&&y>0&&y<(snow?24:12)&&rng()<(high?.16:.11))trees.push([x*radius,y,z*radius,3.4+rng()*6.46]);
      if(j===count)continue;
      const m=i*(count+1)+j,l=((i+1)%n)*(count+1)+j;
      indices.push(m,l,l+1,m,l+1,m+1);
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(vertex,3));
  geo.setAttribute('color',new Float32BufferAttribute(colors,3));
  geo.setAttribute('uv',new Float32BufferAttribute(coord,2));
  geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingSphere();
  const mesh=new Mesh(geo,surfaces.materials.stone);
  mesh.name=high?'High ridgeline':'Terrain · ridge';root.add(mesh);
  for(const [x,y,z,h] of trees){
    const r=1/Math.hypot(x,z);
    placard(ctx.g,'pineCut',x,y+h*.34,z,h*.63,h,[-x*r,0,-z*r],snow?0xf4f9ff:0x90a08f,(rng()-.5)*.13);
  }
}

