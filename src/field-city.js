import {Vector3} from 'three';
import {broadleaf} from './field-trees.js';
import {facade} from './field-buildings.js';
import {panelWall,newFrame,support,runSteps,walkway,strip,helipad,lamp} from './field-zone-kit.js';
import {tint,randomSequence} from './field-mesh.js';
import {citySurfaces} from './field-city-atlas.js';
import {park} from './field-city-cars.js';

const directions=['s','n','e','w'],sides=[-1,1],graphite=0x1c353e,milk=0xebe3d1,rail=0xb4bcbc;
const pal=[0x116778,0x1d4148,0xbc5431,0x1c7857,0x353d57];
const ad=(g,id,x,y,z,w,h,side='s',tint=0xffffff)=>g.card(id,x,y,z,w,h,side,0,tint,'urbanAd');
function front(x,z,w,d,side){
 const {nx,nz}=facade(0,0,side);
 return {...facade(x+nx*w*.5,z+nz*d*.5,side),len:nx?d:w};
}
function tower(ctx,x,z,w,d,h,style,near=false){
 const {g,physics}=ctx,c=[0x78939c,0xfff3dd,0xdbc6af,0x708287][style];
 const key=near?'concrete':'far';
 if(near){
  const body=physics.add(x,h/2,z,w+.45,h,d+.45,'concrete',0);
  ctx.district.towers.push({x,z,w,d,h,style,body});
 }
 g.box(x,h*.5,z,w-.1,h,d-.1,c,key);
 const rows=Math.max(1,Math.round(h/36)),dh=h/rows;
 for(const side of directions){
  const {p,dims,len}=front(x,z,w,d,side);
  for(let j=0;j<rows;j++){
   g.card('skyline'+style,...p(0,dh*(j+.5),0),len,dh,side,0,near?0xe3eff2:0xc1dbed,'urbanFacade');
   g.box(...p(0,dh*(j+1)-.24,.06),...dims(len,.51,.32),c,key);
  }
  if(near){
   g.box(...p(0,2.34,.04),...dims(len,4.68,.25),graphite,'paint');
   const cols=Math.round(len/2);
   for(let j=0;j<cols;j++){
    const u=len*((j+.5)/cols-.5);
    g.box(...p(u,2.02,.19),...dims(len/cols-.084,3.67,.07),j%3?0x4f7c88:0x3f636e,'paint');
    g.box(...p(u,3.16,.24),...dims(len/cols,.043,.07),rail,'paint');
    g.box(...p(u,1.6,.24),...dims(len/cols,.145,.07),rail,'paint');
   }
   g.box(...p(0,4.21,.77),...dims(len+.5,.28,1.94),c,'concrete');
   physics.add(...p(0,4.21,.77),...dims(len+.5,.28,1.94),'concrete');
   g.box(...p(0,4.05,1.54),...dims(len,.06,.11),0xffecc8,'light');
   for(let j=0;j<4;j++)g.box(...p((j/3-.5)*(len-.48),h/2,.16),...dims(.29,h,.46),c,'concrete');
   if(style%2===1)ad(g,'advert',...p(0,9,.57),Math.min(len*.66,8),7.34,side);
  }
 }
 g.box(x,h+1.18,z,w*.48,2.43,d*.57,graphite,key);
 if(style===0)g.disc(x,h+4.1,z,.14,5.5,graphite,key,6);
}
function canopy(ctx,x,z,height,fall=false){
 const {g,physics}=ctx;
 const base=physics.add(x,.32,z,2.1,.64,2.1,'concrete',238);
 const b=physics.add(x,height*.41,z,.396,height*.82,.396,'wood',134);base.above=b;
 const spin=(x*5.36+z*.53);
 g.own(base,()=>{
  g.box(x,.31,z,2.1,.62,2.1,0xc7c5bb,'concrete');
  g.box(x,.63,z,2.15,.083,2.15,0x63524a,'wood');
  g.box(x,.705,z,1.7,.1,1.7,0x403827,'concrete');
  for(let j=0;j<12;j++){
   const a=spin+j*Math.PI/6;
   const u=x+.61*Math.sin(a),v=z+.61*Math.cos(a);
   g.pipe([u,.73,v],[u+.05,.97+.13*Math.sin(a*4),v],.017,0x6f813e,'wood',4,false,.004);
   for(let k=0;k<5;k++){
    const q=k*2.401+a,s=Math.sin(q),c=Math.cos(q);
    g.face('wire',k%2?0x627f36:0x93a154,[u,.79,v],[u+s*.156+c*.069,.943,v+c*.156-s*.069],
      [u+s*.319,1.04+.096*Math.cos(k*5),v+c*.319],[u+s*.14-c*.069,.878,v+c*.14+s*.069]);
   }
  }
 });
 const col=fall?[2.57,.68,.14]:[1.24,1.03,.84];
 broadleaf(ctx,b,x,.716,z,height*1.126,height*.81,spin,col);
}
function retail(ctx,x,z,id){
 const {g,physics}=ctx,w=14,d=16,h=4.24,frame=newFrame(),anchors=[],accent=pal[id];
 const shop={x,z,id,accent,walls:[],roof:[],units:[],counters:[]};
 ctx.district.shops.push(shop);
 ctx.interior.push([x-7,z-8,x+7,z+8]);
 for(const side of directions){
  const {nx,nz,len}=front(x,z,w,d,side),ax=x+nx*7,az=z+nz*8;
  const sideWall=nx!==0,back=sideWall&&nx*x>0;
  const wall=panelWall(ctx,{x:ax,z:az,side,len,rows:4,rise:1.06,th:.34,unit:1,frame,
   color:0xede3cf,hp:142,doors:back?[]:[[0,2.9,3]],
   windows:(u,j)=>!back&&j>=1&&j<3&&Math.abs(u)>1.8&&Math.abs(u)<len*.5-1,
   decorate:({j,i,u,y,bx,p,cw,pane})=>{
    if(j===1&&!pane&&i===1)ad(g,'advert',...p(u,1.62,.19),.84,.98,side);
    if(j===0){bx(u,.13,.18,cw,.26,.056,graphite,'paint');bx(u,.985,.23,cw,.113,.28,milk,'concrete')}
    if(j===3){
     bx(u,3.71,.24,cw,.94,.183,accent,'paint');
     bx(u,4.15,.36,cw,.081,.12,rail,'paint');
     if(!back){
      bx(u,3.145,.78,cw,.136,1.52,accent,'paint');
      bx(u,3.061,1.41,cw,.069,.034,0xffe7bc,'light');
      // The illuminated shop fascia is cut with its supporting wall unit.
      const key='meridian'+id,[a,b,c,t]=ctx.surfaces.atlas.rects[key];
      if(Math.abs(u)<2){
       const l=(u+1.5)/4,r=l+.25;
       // Set the letters on the front valance, clear of the overhang when
       // approaching on foot. Each bay retains its own piece of the fascia.
       bx(u,3.552,1.476,cw,.773,.109,accent,'paint');
       ad(g,[a+l*(c-a),b,a+r*(c-a),t],...p(u,3.55,1.541),cw,.712,side);
      }
     }
    }
    if(pane)bx(u,y+.335,.06,cw,.048,.032,rail,'paint');
   }});
  anchors.push(...wall.cap.filter(Boolean));
  shop.walls.push({side,back,len,p:wall.p,dims:wall.dims,grid:wall.grid});
 }
 for(let i=0;i<7;i++)for(let j=0;j<8;j++){
  const a=x+i*2-6,b=z+j*2-7;
  const slab=physics.add(a,h+.118,b,2,.236,2,'concrete',193);
  shop.roof.push({x:a,z:b,i,j,slab});
  const sorted=anchors.map(v=>[v,Math.hypot((v.x0+v.x1)/2-a,(v.z0+v.z1)/2-b)]).sort((a,b)=>a[1]-b[1]);
  support(frame,slab,sorted.filter(v=>v[1]<sorted[0][1]+1.9).map(v=>v[0]));
  g.own(slab,()=>{
   g.box(a,h+.118,b,2,.236,2,0xceccc5,'slab');
   if(j%3===0&&i%2===0)g.box(a,h-.029,b,.24,.055,1.44,0xfff7da,'light');
   if(i===0||i===6||j===0||j===7){
    const edge=i===0||i===6;
    g.box(a+(edge?(i===0?-.916:.916):0),h+.305,b+(edge?0:j===0?-.918:.918),edge?.18:2,.2,edge?2:.18,rail,'paint');
   }
  });
 }
 for(const s of sides){
  const wx=x+s*3.71;
  const b=physics.add(wx,.61,z,1.05,1.22,6.4,'wood',122);
  shop.counters.push({x:wx,z,s,b});
  g.own(b,()=>{
   g.box(wx,.605,z,1.04,1.2,6.4,0x9d8060,'wood');
   g.box(wx,1.224,z,1.15,.064,6.54,milk,'slab');
   for(let j=0;j<9;j++)for(let y of [.27,.56,.86]){
    const tint=[accent,rail,0xac5b33,0x967142,graphite][(id+Math.floor(y*8)+j*3)%5];
    for(let k=0;k<4;k++)g.box(wx-s*.539,y+.15,z-2.97+j*.68+k*.149,.107,.08,.131,[graphite,rail,milk][k%3],'paint');
    g.box(wx-s*.54,y,z-2.74+j*.68,.076,.245,.59,tint,'paint');
   }
  });
 }
 runSteps(ctx,x+Math.sign(x)*8.65,z-4.6,'n',h+.236,7.7,2.59,'metal',true);
 // Landing above the sidewalk on the side opposite the main avenue.
 const lx=x+Math.sign(x)*8.4,lz=z-3.2;
 const b=physics.add(lx,h+.116,lz,3.05,.24,2.89,'concrete',193);
 support(frame,b,anchors.filter(q=>Math.abs(q.z0-lz)<3&&Math.abs(q.x0-lx)<3));
 g.own(b,()=>g.box(lx,h+.116,lz,3.05,.24,2.89,milk,'slab'));
 for(const s of sides){
  const cx=x+s*3.75,cz=z+2.86;
  const hvac=physics.add(cx,h+.864,cz,2.4,1.24,1.59,'metal',150);
  shop.units.push({x:cx,z:cz,s,hvac});
  support(frame,hvac,frame.slabs.filter(b=>b!==hvac&&Math.abs(b.x0-cx)<2.8&&Math.abs(b.z0-cz)<2.65));
  g.own(hvac,()=>{
   g.box(cx,h+.864,cz,2.4,1.24,1.59,0xb6b7ab,'paint');
   g.card('fan',cx,h+1.489,cz,1.35,1.35,'u');
   for(let i=0;i<9;i++)g.box(cx,h+.45+i*.095,cz+.8,2,.049,.035,graphite,'paint');
  });
 }
}

function station(ctx){
 const {g,physics}=ctx;
 const skywalk=walkway(ctx,{x:0,z:0,length:32,width:3.8,level:4.63,color:0x42777d,legs:[-14,-7,7,14],steps:[[-1,7.6],[1,7.6]]});
 ctx.district.skywalk=skywalk;
 for(let j=0;j<skywalk.panels.length;j++)g.own(skywalk.panels[j],()=>{
  const step=32/skywalk.panels.length,x=step*(j+.5)-16;
  g.box(x,7.65,0,step,.25,4.6,0x859ba1,'paint');
  g.box(x,7.51,0,.113,.064,3.28,0xffeecb,'light');
  for(const s of sides){
   g.box(x,7.69,s*2.26,step,.39,.13,0x21616c,'paint');
   g.box(x,7.46,s*2.28,step,.055,.07,0x6de2db,'light');
   if(j%2===0)g.box(x,6.12,s*1.81,.105,3.1,.14,graphite,'paint');
   if(j===8){
    g.box(0,6.94,s*2.28,4.49,1.31,.104,graphite,'paint');
    ad(g,'meridian0',0,6.94,s*2.34,4.45,1.27,s>0?'s':'n');
    ad(g,'meridian6',0,6.94,s*2.222,4.45,1.27,s>0?'n':'s');
   }
  }
 });
 for(const s of sides){
  const x=s*6.35,z=6.9*s;
  const post=physics.add(x,2.85,z,.244,5.7,.244,'metal',163);
  g.own(post,()=>{
   g.disc(x,2.85,z,.125,5.7,graphite,'paint',8,.086);
   g.box(x-s*2.1,5.48,z,4.25,.12,.12,rail,'paint');
   for(let j=0;j<2;j++){
    const tx=x-s*(1+3*j);g.box(tx,5,z,.405,1.13,.34,graphite,'paint');
    for(let k=0;k<3;k++){
     const col=(j?0:2)===k?(j?0xff3521:0x37fd9a):0x1a2020;
     g.pipe([tx,5.35-k*.351,z+s*.16],[tx,5.35-k*.351,z+s*.205],.142,col,'light',12);
    }
   }
   ad(g,'meridian5',x-s*2.43,5.81,z+s*.11,2.28,.67,s>0?'s':'n');
  });
 }
}
function shelter(ctx,x,z,s){
 const {g,physics}=ctx,b=physics.add(x,1.39,z,4.87,2.78,.17,'glass',28);
 g.own(b,()=>g.box(x,1.4,z,4.84,2.72,.11,0x538788,'glass'));
 for(let sign of sides){
  ctx.solid(x+sign*2.46,1.42,z,.124,2.84,.21,graphite,'paint',135,'metal');
 }
 const roof=physics.add(x,2.84,z+s*.65,5.42,.18,1.88,'metal',205);
 g.own(roof,()=>{
  g.box(x,2.84,z+s*.65,5.42,.183,1.88,graphite,'paint');
  ad(g,'meridian6',x,2.72,z+s*1.61,2.3,.6,s>0?'s':'n');
 });
 const sign=ctx.solid(x+2.51,1.39,z+s*.86,.13,2.76,1.73,graphite,'paint',100,'metal');
 g.own(sign,()=>{for(const k of sides)ad(g,'advert',x+2.51+k*.08,1.58,z+s*.86,1.58,1.96,k<0?'w':'e')});
 const seat=physics.add(x,.24,z+s*.48,3.84,.48,.51,'wood',83);
 ctx.district.shelters.push({x,z,s,seat,sign,roof,glass:b});
 g.own(seat,()=>{
  for(const k of sides)g.box(x+k*1.5,.217,z+s*.48,.082,.435,.45,graphite,'paint');
  for(let k=-1;k<2;k++)g.box(x,.45,z+s*.48+k*.172,3.88,.081,.16,0xc79c62,'wood');
 });
}
export function city(ctx){
 const {g,rng}=ctx;
 ctx.district={shops:[],towers:[],shelters:[],checkpoints:[]};
 citySurfaces(ctx);
 // High-rise perimeter and an outer layer of towers beyond the play space.
 for(let ring=0;ring<2;ring++){
  const interval=ring?26:19;
  for(let x=-3;x<=3;x++)for(const side of directions){
   if(!ring&&x===0&&side!=='n')continue;
   const {p}=facade(0,0,side),[a,,b]=p(interval*x,0,ring?118+13*rng():77+6*rng());
   const width=interval*(.72+rng()*.24),height=(ring?57:16)+rng()*(ring?59:31);
   tower(ctx,a,b,width,width*.9,height,Math.floor(rng()*4));
  }
 }
 for(const sx of sides)for(const sz of sides){
  const k=(sx>0?1:0)+(sz<0?2:0);
  tower(ctx,46*sx,19*sz,15,21,19+6*k,k,true);
  retail(ctx,17*sx,18*sz,k+1);
  canopy(ctx,8*sx,10*sz,5.5,k===1);
  canopy(ctx,8*sx,28*sz,5.3,k===3);
  canopy(ctx,35*sx,19*sz,6.6,k===0);
  canopy(ctx,42*sx,33*sz,6.1,true);
  lamp(ctx,6.7*sx,19*sz,-sx);
  lamp(ctx,33.7*sx,9.6*sz,-sx);
  ctx.stack(sx*21,sz*19,1,2,1,1.12);
  ctx.stack(sx*52,sz*5,1,2,2);
  ctx.barrier(11*sx,8.6*sz,0,3.3);
  ctx.barrier(30*sx,26*sz,0,4.2);
  ctx.barrier(32*sx,5.2*sz,1,3.5);
 }
 // Double centre line, parking bays, pedestrian crossings, lane dashes.
 for(const s of sides){
  for(const axis of [0,1]){
   const road=(u,v,w,h,paint,dash=0)=>strip(ctx,axis?v:u,axis?u:v,w,axis,'white',h,dash,.015,paint);
   for(const k of sides){
    road(s*31,k*5.24,48,.173,0xe4ded0);
    road(s*31,k*2.73,48,.116,0xebe7da,5.8);
    road(s*31,k*.131,48,.096,0xffb030);
    road(s*9.4,k*2.65,1.22,.262,0xd5d5c9);
   }
   for(let j=-6;j<=6;j++)road(s*7.4,j*.74,2.13,.39,0xf7f4df);
   for(let j=-5;j<=5;j++)road(s*38,j*.86,2.4,.35,0xdad7d1);
  }
  // Raised fortified checkpoint islands at each spawn stop initial sightlines.
  const z=s*33.5;
  const group=newFrame();
  const stop=panelWall(ctx,{x:0,z,side:s>0?'s':'n',len:8,rows:3,rise:.92,th:.4,frame:group,kind:'concrete',color:0xb8c1bd,hp:159,
   decorate:({j,u,bx,p})=>{
    if(j===2)bx(u,2.67,.06,1,.17,.62,0x156573,'paint');
    if(j===0)bx(u,.3,.21,1,.31,.032,graphite,'paint');
    if(j===1&&Math.abs(u)<1){
     const [a,b,c,d]=ctx.surfaces.atlas.rects.meridian7,m=(a+c)*.5;
     ad(g,[u<0?a:m,b,u<0?m:c,d],...p(u,1.405,.233),1,.577,s>0?'s':'n');
    }
   }});
  ctx.district.checkpoints.push({x:0,z,s,grid:stop.grid,p:stop.p});
  for(const x of [-15,15]){shelter(ctx,x,z+s*1.3,s);ctx.stack(x-3.6,z,1,2,1)}
  lamp(ctx,6.3*s,z,-s,8.8,2);canopy(ctx,-19*s,s*44,6.2);
  for(let r=-2;r<=2;r++)ctx.barrier(r*9,s*56.1,0,5.84);
  for(let i=-2;i<=2;i++)ctx.barrier(56.4*s,i*17,1,6.63);
  for(let i=0;i<4;i++){
   const x=s*(16+i*3.1),z=s*47;
   strip(ctx,x,z,5.64,1,'white',.089);
  }
  ctx.container(-32,s*41,0,s===1?0x45767f:0xb4633c);
  ctx.stack(-27,s*41,2,1,2);
  if(s<0)ctx.container(38,-42,0,0x497a78,0,7.48);
  ctx.barrier(2*s,23*s,1,4.21);
  canopy(ctx,20*s,6.25*s,5.7,true);
  for(const k of sides){
   for(let j=0;j<4;j++)ctx.solid(k*(31+j*5.5),.395,s*54.5,.19,.79,.19,0xfb9222,'paint',65,'metal');
  }
 }
 // Offset barricades prevent direct spawn-to-spawn fire, with a central vehicle route.
 for(const s of sides)ctx.container(7.12*s,-s*32,false,s>0?0xb35427:0x385564,0,6.86);
 station(ctx);helipad(ctx,6.33);
 boulevard(ctx);
 park(ctx,2.6,30.9,'sedan',0,0x446677);
 park(ctx,-3.9,-22.8,'van',Math.PI);
 park(ctx,3.8,15.3,'taxi');
 park(ctx,-2.8,-12.4,'sedan',Math.PI,0xa2452f);
 park(ctx,2.77,-16,'van',Math.PI,0x9c9a8e);
 park(ctx,20.8,3.74,'bus',Math.PI/2);
 park(ctx,-27.9,-3.2,'taxi',-Math.PI/2);
 park(ctx,31.44,16.2,'van',0,0x48515a);
 park(ctx,-32.9,-20.6,'sedan',Math.PI,0xb54d40);
 park(ctx,-20.6,48,'sedan',0,0xd8d9d1);
 park(ctx,-13.1,-47,'taxi',0);
 park(ctx,24,-45,'sedan',Math.PI,0x315964);
 park(ctx,-4.3,15.71,'bus',0,0x126777);
}

function boulevard(ctx){
 const {g,physics}=ctx;
 const rng=randomSequence(6096);
 for(const s of sides){
  for(const i of [-1,1]){
   // Low kerbs, scuppers and bike-lane paint delineate the main intersection.
   const x=5.42*s;
   for(let j=0;j<12;j++){
    const z=(11+j*1.68)*i;
    g.box(x,.052,z,.25,.123,1.656,j%4===0?0xc9c6b8:0x929592,'concrete');
    if(j%5===0){
     g.box(x-s*.34,.012,z,.44,.022,.78,graphite,'paint');
     for(let t=-3;t<4;t++)g.box(x-s*.34,.032,z+t*.095,.36,.022,.036,rail,'paint');
    }
    if(j%2===0)g.box(z,.052,x,1.63,.116,.223,0xb0b3b2,'concrete');
   }
   const px=6.59*s,pz=i*25;
   const b=physics.add(px,2.56,pz,.151,5.12,.151,'metal',117);
   g.own(b,()=>{
    g.disc(px,2.56,pz,.082,5.12,graphite,'paint',7);
    g.box(px+s*.58,4.98,pz,1.32,.051,.063,rail,'paint');
    g.box(px+s*.58,3.04,pz,1.32,.05,.063,rail,'paint');
    const xs=px+s*.62;
    for(const side of sides)ad(g,'advert',xs,4.01,pz+side*.018,1.14,1.92,side>0?'s':'n');
   });
   for(const j of [12,27,37]){
    const side=i>0?'s':'n';
    const z=i*j;
    for(const x of [-1.4,1.3]){
     const off=x*s;
     if(j===27&&off>0)continue;
     g.card('white',off,.023,z,.21,1.53,'u',0,0xf3efda);
     for(const k of sides)g.card('white',off+k*.195,.022,z-i*.54,.192,.68,'u',i*k*.68,0xe6e4cf);
    }
   }
   for(let j=0;j<36;j++){
    const x=s*(5.6+rng()*2.39),z=i*(8+rng()*26),a=rng()*Math.PI,scale=.08+rng()*.23;
    g.card('white',x,.027,z,scale,.71*scale,'u',a,j%4?0xa8803f:0xd7d4c8);
   }
  }
  // Shared poster panels on the checkpoint wall. Cards drop with their owner.
  const q=s*33.5;
  for(const k of sides){
   const b=signOwner(ctx,s*k*2.92,q,s);
   g.own(b,()=>{
    const x=s*k*2.92,dir=s>0?'s':'n';
    if(k===1)ad(g,'advert',x,1.47,q+s*.267,1.62,1.67,dir);
    else for(let j=0;j<3;j++)ad(g,'meridian'+[0,5,6][j],x,1.971-j*.56,q+s*.244,1.65,.502,dir);
   });
  }
 }
}
function signOwner(ctx,x,z,s){
 return ctx.physics.ray(new Vector3(x,1.47,z+s*1.2),new Vector3(0,0,-s),2.1)?.box;
}
