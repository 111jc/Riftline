import {TAU,randomSequence,tint,clamp} from './field-mesh.js';
import {ivory,steel,navy,teal,orange,yellow,silver,black,facade} from './field-buildings.js';
import {truss,tank,rail} from './field-machinery.js';
import {sides,placard,floorBox,strip,fence,helipad,walkway,yardCover,gabion,lamp,newFrame,support} from './field-zone-kit.js';

const glacier=0xc3d7df,blue=0x14577c,vermilion=0xc34226,ink=0x2d3d45;
function drifts(ctx,x,z,w,d,h){
  const {g,rng}=ctx,n=12;
  let last;
  const bend=.18*(rng()-.5);
  for(let j=0;j<=4;j++){
    const t=j/4,ring=[];
    for(let i=0;i<n;i++){
      const a=TAU*i/n+Math.sin(j*.51)*.16,r=(.91+rng()*.15)*Math.cos(t*1.475);
      const u=Math.cos(a)*r*w,v=Math.sin(a)*r*d;
      ring.push([x+u+v*bend,-.078+h*Math.sin(t*1.57)*(.83+rng()*.22),z+v]);
    }
    if(last)for(let i=0;i<n;i++){
      const k=(i+1)%n;
      g.face('snow',0xe8f2ff,last[k],last[i],ring[i],ring[k],null,j===1?[.53,.53,1,1]:null);
    }
    last=ring;
  }
  for(let j=0;j<n;j++)g.face('snow',0xf2f5fb,last[(j+1)%n],last[j],[x,h,z]);
}
function pine(ctx,x,z,h,solid=true) {
  const {g,rng,physics}=ctx;
  const draw=()=>{
    if(solid)g.disc(x,h*.41,z,.024*h,h*.82,0x463e35,'wood',7,h*.009);
    const rot=rng()*TAU;
    if(solid){
      // Radial boughs curve down under the snow. Each strip is split along
      // its midrib, keeping the canopy volumetric when viewed from overhead.
      const [l,b,r,t]=ctx.surfaces.atlas.rects.frond,mid=(l+r)*.5;
      for(let i=0;i<61;i++){
        const f=i/61,angle=rot+2.401*i;
        const dx=Math.sin(angle),dz=Math.cos(angle);
        const len=h*(.253+rng()*.097)*(.13+.87*(1-f)**.89);
        const width=len*(.31+rng()*.274);
        const twist=(rng()-.5)*.37;
        const at=(u,s)=>[
          x+u*dx*len+dz*width*s,
          h*(.202+.791*f)-len*(.46*u+.11*Math.sin(u*Math.PI))+Math.abs(s)*width*(-.33+twist)+u*u*len*.21,
          z+u*dz*len-dx*width*s
        ];
        const c=tint(0xd7e9ef,.71+f*.25+rng()*.21);
        for(const s of sides){
          const u=s>0?r:l;
          g.face('print',c,at(0,0),at(0,s),at(.57,s),at(.57,0),[[mid,b],[u,b],[u,b+(t-b)*.57],[mid,b+(t-b)*.57]]);
          g.face('print',c,at(.57,0),at(.57,s),at(1,s),at(1,0),[[mid,b+(t-b)*.57],[u,b+(t-b)*.57],[u,t],[mid,t]]);
        }
      }
    }else for(let i=0;i<2;i++){
      const a=rot+i*Math.PI*.5;
      placard(g,'pineCut',x,h*.495,z,h*(.46+rng()*.205),h,[Math.sin(a),0,Math.cos(a)],tint(0xd1e3ed,.71+.31*rng()),.057*(rng()-.5));
    }
  };
  if(solid){
    const b=physics.add(x,h*.4,z,h*.038,h*.8,h*.038,'wood',139);
    g.own(b,draw);
    g.card('contact',x,.012,z,h*.61,h*.53,'u',0,0x9ca8bc,'grime');
  }else draw();
}

function signalTower(ctx,x,z,h){
  const {g,physics}=ctx;
  const core=physics.add(x,h*.5,z,2.7,h,2.7,'metal',334);
  g.own(core,()=>{
    const at=(u,v,t)=>[x+u*(1.62-t*1.14),t*h,z+v*(1.62-t*1.14)];
    for(const a of sides)for(const b of sides){
      g.box(...at(a,b,.019),.64,.94,.64,0x9fabad,'concrete');
      for(let j=0;j<8;j++){
        const e=j/8,k=(j+1)/8,c=j%2?vermilion:ivory;
        g.bar(at(a,b,e),at(a,b,k),.169,c);
        g.bar(at(a,b,e),at(-a,b,k),.091,c,'paint');
        g.bar(at(a,b,e),at(a,-b,k),.093,c,'paint');
        if(a===1)g.bar(at(a,b,k),at(-a,b,k),.085,c,'paint');
        if(b===1)g.bar(at(a,b,k),at(a,-b,k),.085,c,'paint');
      }
    }
    for(const s of sides){
      g.pipe([x+s*.85,h*.72,z-.64],[x+s*1.46,h*.744,z-1.15],.665,0xb6c5ce,'metal',12,true,.516);
      g.box(x+s*.8,h-3,z+.51,.38,3.91,.41,0xe6e7e0);
      g.box(x+s*.8,h-3,z+.74,.23,3.56,.074,0x627681,'paint');
    }
    g.disc(x,h,z,.147,5.18,silver,'paint',8);
    g.disc(x,h+2.66,z,.174,.31,0xff391b,'light',7);
    g.box(x,h*.62,z,3.35,.216,3.35,steel);
    rail(g,[x-1.58,h*.62,z+1.55],[x+1.58,h*.62,z+1.55],vermilion);
    g.box(x,1.43,z,2.59,2.86,2.49,blue);
    g.card('hazard',x,1.4,z+1.26,.8,.8,'s');
  });
}
function receiver(ctx,x,z,r,h,angle) {
  const {g,physics}=ctx,frame=newFrame();
  const mast=physics.add(x,h*.5,z,3.59,h,3.59,'metal',311);mast.group=frame;
  const cy=h+r*.84;
  const dish=physics.add(x,cy,z,r*1.51,r*1.48,r*.74,'metal',201);support(frame,dish,[mast]);
  g.own(mast,()=>{
    g.disc(x,.39,z,3.34,.78,0x8c979c,'concrete',16);
    g.disc(x,h*.5,z,2.43,h,0xd1dad9,'concrete',18,1.61);
    g.disc(x,h*.61,z,2.08,1.49,vermilion,'metal',18);
    g.disc(x,h-.19,z,3.21,.43,ink,'metal',20);
    g.disc(x,h+.41,z,1.81,1.07,blue,'metal',18);
    for(let j=0;j<12;j++){
      const a=j*TAU/12,b=(j+1)*TAU/12;
      const p=(a,y)=>[x+Math.sin(a)*3.06,h+y,z+Math.cos(a)*3.06];
      g.bar(p(a,0),p(a,1.04),.071,yellow,'paint');g.bar(p(a,1),p(b,1),.064,yellow,'paint');
    }
    g.card('mark03',x,h*.61,z+2.115,1.58,1.11);
  });
  g.own(dish,()=>{
    const ca=Math.cos(angle),sa=Math.sin(angle),tilt=.43;
    const p=(a,t,depth=0)=>{
      const u=Math.cos(a)*t*r,v=Math.sin(a)*t*r,w=r*t*t*.26+depth;
      const f=w*Math.cos(tilt)-v*Math.sin(tilt);
      return [x+u*ca+f*sa,cy+v*Math.cos(tilt)+w*Math.sin(tilt),z-u*sa+f*ca];
    };
    const n=36;
    for(let i=0;i<n;i++){
      const a=i*TAU/n,b=(i+1)*TAU/n;
      for(let j=1;j<=5;j++){
        const t=(j-1)/5,s=j/5;
        const c=j===5&&i%9<2?vermilion:i%2?0xd9e0df:0xcdd7d8;
        g.face('paint',c,p(a,t),p(a,s),p(b,s),j===1?null:p(b,t));
        g.face('paint',0x6e7b84,p(b,s,-.065),p(a,s,-.065),p(a,t,-.065),j===1?null:p(b,t,-.065));
        if(i%3===0)g.bar(p(a,t,-.115),p(a,s,-.115),.119,steel,'paint');
        if(i%3===0)g.bar(p(a,t,.014),p(a,s,.014),.032,0x757e84,'paint');
        if(j===3||j===4)g.bar(p(a,s,.013),p(b,s,.013),.041,0x778a91,'paint');
      }
      g.bar(p(a,1),p(b,1),.123,0xc2c9c9,'paint');
      if(i%9===0)g.bar(p(a,.877),p(0,0,r*.74),.079,0x58636a);
      if(i%3===0)g.bar(p(a,.49,-.11),p(0,0,-r*.29),.117,ink);
    }
    g.pipe(p(0,0,r*.68),p(0,0,r*.86),r*.074,0xf0b467,'metal',10,true,r*.053);
    g.pipe(p(0,0,-r*.415),p(0,0,.105),r*.139,navy,'metal',14);
    for(const s of sides)g.bar([x+s*1.37,h+.53,z],[x+s*.78,cy-.47,z-r*.189],.463,steel);
  });
}
function aerialLift(ctx) {
  const {g,physics}=ctx;
  const path=t=>[-67+134*t,21.42-5.65*4*t*(1-t)+t*2.37,31.2-12.3*t];
  for(const t of [0,1]){
    const [x,y,z]=path(t);
    const tower=physics.add(x,y*.5,z,1.87,y,1.87,'metal',340);
    g.own(tower,()=>{
      g.disc(x,y*.5,z,1.084,y,0x757e80,'metal',10,.48);
      g.box(x,y,z,2.15,.578,6.5,vermilion);
      for(const a of sides)g.bar([x,y-3.1,z],[x,y-.31,z+a*2.69],.269,ink);
      g.card('warning',x,y,z+3.298,2.11,.44);
    });
  }
  for(const s of sides){
    const move=p=>[p[0],p[1],p[2]+2.41*s];
    for(let j=0;j<22;j++)
      g.bar(move(path(j/22)),move(path((j+1)/22)),.069,0x343b40,'paint');
  }
  for(const [t,s] of [[.257,-1],[.535,1],[.80,-1]]){
    const [x,y,z0]=path(t),z=z0+2.41*s;
    const pod=physics.add(x,y-3.44,z,3.34,2.93,2.71,'metal',114);
    g.own(pod,()=>{
      g.box(x,y-.08,z,.91,.37,.38,black,'paint');
      g.bar([x,y-.08,z],[x-.45,y-1.75,z],.175,navy);
      g.box(x-.12,y-1.85,z,1.83,.38,1.07,steel);
      g.box(x,y-2.16,z,3.3,.37,2.71,0xe2e5e1);
      g.box(x,y-3.13,z,3.27,1.66,2.64,0x1e3744,'paint');
      g.box(x,y-4.28,z,3.29,.881,2.72,vermilion);
      g.box(x,y-4.75,z,2.9,.22,2.45,ink);
      for(const a of sides)for(const d of sides){
        g.box(x+1.56*a,y-3.01,z+1.272*d,.16,1.67,.16,vermilion);
        g.box(x+.62*a,y-3.11,z+1.32*d,.098,1.68,.101,black,'paint');
        g.box(x+a*1.624,y-3.11,z+d*.55,.085,1.69,.099,black,'paint');
        g.disc(x+a*.541,y+.025,z+d*.078,.164,.24,black,'paint',8);
      }
      for(const side of sides){
        g.box(x,y-3.77,z+side*1.338,3.24,.078,.135,ivory,'paint');
        g.card('mine',x,y-4.23,z+side*1.37,2.51,.586,side>0?'s':'n');
        g.box(x+side*1.39,y-4.296,z,.524,.18,2.53,ivory,'paint');
        g.bar([x-.31,y-1.73,z+side*.49],[x-.38,y-.24,z],.083,steel);
      }
      g.box(x,y-4.967,z,2.22,.224,1.74,black,'paint');
      g.box(x,y-1.988,z,3.25,.133,2.69,0xd8e7ec,'snow');
    });
  }
}
function shelter(ctx,x,z,dx,dz,group) {
  const {g,physics}=ctx;
  const top=group.slabs[0].y1,frame=group;
  const ridgeRise=dx*.168;
  const bays=Math.ceil(dz/2.4);
  for(let i=0;i<bays;i++){
    const depth=(dz+.8)/bays,zz=z+(i-(bays-1)*.5)*depth;
    const anchors=frame.slabs.filter(b=>b.y1===top&&b.z0<=zz&&b.z1>=zz);
    for(const a of sides){
      const cx=x+a*dx*.25;
      const panel=physics.add(cx,top+.46,zz,dx*.5,.87,depth,'metal',119);
      support(frame,panel,anchors);
      g.own(panel,()=>{
        const e=[x+a*(dx*.51),top+.11,zz],apex=[x,top+ridgeRise,zz];
        g.bar(e,apex,depth+.014,glacier,'metal',.164);
        g.bar([e[0],e[1]+.12,e[2]],[x,top+ridgeRise+.12,zz],depth+.016,0xf1f6fa,'snow',.147);
        g.bar([e[0],top+.05,zz-depth*.5],[x,top+ridgeRise,zz-depth*.5],.118,blue);
        if(i===0||i===bays-1){
          const t=i===0?-1:1,edge=zz+t*depth*.5;
          const p0=[x,top,edge],p1=[x+a*dx*.508,top,edge],p2=[x,top+ridgeRise,edge];
          g.face('wire',0x576978,p0,p1,p2);
          g.bar(p1,p2,.182,vermilion);
          for(let j=0;j<6;j++){
            const at=x+dx*.083*j*a,v=ridgeRise*(1-j/6);
            g.box(at,top+v*.5,edge,.13,v,.155,0x94a4ac,'paint');
          }
        }
      });
    }
  }
  placard(g,'navigation',x,top+1.42,z+dz*.5+.443,1.8,1.81);
}

export function frostBase(ctx) {
  const {g,building,layout,rng}=ctx;
  const office=building({x:-29,z:13,w:18,d:16,rows:5,doors:{s:[[-2,4]],n:[[0,4]],e:[[1,4]]},accent:blue,sign:'station',num:'01',stair:'w',sheet:true});
  const garage=building({x:25,z:27,w:20,d:14,rows:5,doors:{s:[[0,5,4]],n:[[2,4]],w:[[0,4]]},accent:vermilion,sign:'serviceWay',num:'02',stair:null,sheet:true,roofKit:false});
  shelter(ctx,25,27,20,14,garage);
  const hangar=building({x:29,z:-36,w:24,d:20,rows:7,doors:{s:[[0,6,5]],n:[[4,4]],w:[[-3,4]],e:[[0,4]]},accent:blue,sign:'compound',num:'03',stair:null,sheet:true,roofKit:false});
  shelter(ctx,29,-36,24,20,hangar);
  building({x:-21,z:-29,w:16,d:16,rows:5,doors:{s:[[2,4]],n:[[0,4]],w:[[0,4]]},accent:vermilion,sign:'tower',num:'05',stair:'e'});
  building({x:51,z:-9,w:14,d:16,rows:4,doors:{s:[[0,4]],n:[[0,3]],w:[[0,4]]},accent:navy,sign:'power',num:'09',stair:'e'});
  building({x:-51,z:-20,w:16,d:16,rows:4,doors:{s:[[0,3]],n:[[0,3]],e:[[0,4]]},accent:blue,sign:'depot',num:'04',stair:'w'});
  receiver(ctx,-3,-32,8.88,9.34,.506);
  receiver(ctx,49,30,5.74,6.04,-.87);
  signalTower(ctx,-44,29,23.8);signalTower(ctx,24,-58,31.9);
  aerialLift(ctx);
  const bridge=walkway(ctx,{x:0,z:0,length:32,width:3.59,level:4.78,legs:[-14.55,-5.67,5.67,14.55],color:blue,steps:[[-1,8],[1,8]]});
  for(const s of sides) {
    const dir=s>0?'s':'n';
    g.own(bridge.pieceAt(0),()=>{
      g.box(0,4.48,s*1.973,5.26,1.17,.122,navy);
      placard(g,'compound',0,4.49,s*2.052,5.17,1.091,dir);
    });
    for(const k of [-1,1]) {
      const x=k*10.4;
      g.own(bridge.pieceAt(x),()=>{
        g.box(x,5.17,s*1.79,3.91,1.02,.129,navy);
        g.card('warning',x,5.18,s*1.87,3.71,.506,dir);
      });
    }
  }
  tank(ctx,-53,2,3.67,9.8,0xc0c8c4,'07');
  tank(ctx,-62,4,3.2,9.8,0x597a86,'08');
  yardCover(ctx,{
    cargo:[[-8,37,0,blue],[3,36,0,0xb3bec2],[22,41,0,blue],[-31,31,0,vermilion],[-50,24,1,blue,2],[-49,39,0,0xab5a33],
      [-8,18,1,0xbf522c],[9,15,1,blue],[42,14,0,blue,2],[-15,-10,1,blue],[13,-15,0,0xd6d6cc],[-2,-18,0,vermilion],
      [-37,-33,1,navy],[-36,-42,0,blue],[51,-37,1,vermilion,2],[47,-29,0,navy],[46,-48,0,blue],
      [-6,-47,0,0x6e8691],[4,-45,0,blue],[14,-50,0,vermilion],[-18,-46,1,navy],[54,50,1,vermilion],[44,56,0,blue]],
    stacks:[[-9,46,2,1,2],[11,41,2,1,2],[20,29,1,2,2],[30,25,2,1,2],[-16,28,2,1,1],[-34,17,1,1,2],[-23,9,1,2,2],
      [-3,24,2,1,2],[16,12,3,1,2],[32,4,2,2,1],[37,-7,1,2,2],[-43,-5,1,2,2],[-26,-9,2,2,2],[-5,-13,2,1,1],[5,-22,2,1,2],
      [23,-41,2,1,2],[36,-36,2,1,2],[-18,-34,2,1,2],[-56,-25,1,1,2],[48,6,1,1,2],[-41,-46,2,1,1],[-26,-53,2,1,2],[1,-39,2,2,2]],
    barriers:[[-9,30],[9,29,1],[-17,16,1],[16,5],[-8,7],[5,-5,1],[-9,-18,1],[11,-27],[11,-30,1],[-33,-13],[34,-20],[37,38],[32,49],[-21,46],[46,-22],[-45,18,1],[-40,-34,1],[6,-51],[24,-50]]
  });
  for(const row of [[-18,41,1,5],[15,46,0,5],[-1,17,0,5.1],[20,-19,1,4.6],[25,8,0,5],[-37,-2,1,5],[31,12,0,5.1],[-12,-40,0,5],[11,-41,0,5.7],[-51,-36,0,6.5],[44,-58,0,5.3],[-1,44,0,3.9]])gabion(ctx,...row);
  helipad(ctx,8.22);
  for(const [x,z] of [[-9,44],[9,45],[-15,20],[14,17],[-13,-16],[17,-9],[43,-25],[-32,-20],[9,-44],[-15,-50],[-46,41],[28,44]])lamp(ctx,x,z,x<0?1:-1,7.69,3);
  for(const s of sides) {
    fence(ctx,[-72,s*72.44],[72,s*72.44]);
    fence(ctx,[s*72.44,-72],[s*72.44,72]);
    for(const [z,len] of [[53,23],[24,18],[-14,19],[-49,20]])strip(ctx,s*5.87,z,len,1,'line',.184,5.42,.015,0xdb8f3e);
  }
  for(const [x,z] of [[-8,49],[8,48],[9,23],[-9,24],[6,-12],[-7,-22],[6,-35],[-9,-40],[30,16],[36,9],[20,39],[-28,26],[42,-23]]){
    g.disc(x,.62,z,.047,1.244,0xf06e28,'paint',6);
    g.disc(x,.947,z,.052,.2,ivory,'paint',6);
    g.disc(x,1.278,z,.068,.17,0xff6722,'light',6);
  }
  for(let k=0;k<168;k++){
    const a=(k+rng())*TAU/168,r=(74.77+rng()*11.33)/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a)));
    pine(ctx,Math.sin(a)*r,Math.cos(a)*r,5.72+rng()*12.16,false);
  }
  for(const [x,z] of [[-53,39],[-58,36],[59,39],[45,45],[42,42],[-54,13],[-38,-10],[37,10],[-48,-43],[50,-46],[57,-39],[34,-54],[-26,-47],[25,14],[-12,45],[12,37],[-46,33]]){
    pine(ctx,x,z,5.72+rng()*5.9);drifts(ctx,x,z,2.1,2.7,.83);
  }
  for(const [x,z,w,d,h] of [[-9,48,3,1.6,.36],[8.6,44.4,2.4,2.71,.41],[-6,39,3.2,1.11,.48],[15,31,1.21,4,.61],
    [-18.93,14,1.16,4.61,.52],[45,10,4.4,1.71,.62],[3,-34,3.85,1.35,.68],[17,-31,1.64,4.77,.76],[47,-2,4.37,2.74,.56],
    [-19,-37,4.2,1.45,.47],[9,-47,5.36,1.17,.48],[-53,47,4,4,.61]])drifts(ctx,x,z,w,d,h);
  for(let i=0;i<72;i++){
    const a=i*TAU/72,r=(70.1+rng()*1.76)/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a)));
    drifts(ctx,Math.sin(a)*r,Math.cos(a)*r,3+rng()*5.18,3+rng()*4.18,.5+rng()*1.37);
  }
}
export function frostDetails(ctx,q){
  const {g,rng}=ctx;
  if(q===3){
    for(const {x,z,axis,len,h,piece} of ctx.detailInfo.barriers) {
      g.own(piece,()=>g.box(x,h+.039,z,axis?.477:len,.098,axis?len:.477,0xe5ecf3,'snow'));
    }
    for(const {x,z,w,h,axis,base,len,piece} of ctx.detailInfo.containers) {
      if(piece.above)continue;
      g.own(piece,()=>{
        g.box(x,base+h+.059,z,axis?w-.08:len-.1,.162,axis?len-.1:w-.08,0xe5edf7,'snow');
        for(let i=0;i<8;i++){
          const t=(rng()-.5)*(axis?w:len)*.88,z0=z+(axis?len:w)*.5;
          const v=.093+rng()*.24;
          g.disc(x+t,base+h-v*.5,z0,v*.078,v,0xc8e2ee,'paint',5,.047);
        }
      });
    }
  }
  if(q===5){
    for(let j=0;j<460;j++){
      const x=(rng()<.5?-1:1)*(4.2+rng()*50),z=rng()*126-63;
      if(ctx.physics.floor(x,z,15,.33)>.1||ctx.interior.some(([x0,z0,x1,z1])=>x>x0&&x<x1&&z>z0&&z<z1))continue;
      const w=.12+rng()*.59;
      if(j%3===1)g.card('grass0',x,w*.42,z,w,w,'s',0,0xb4b1a5,'grass');
      else g.disc(x,.036,z,w*.71,.1,0xb5c7d9,'snow',6,w*.33);
    }
  }
}

