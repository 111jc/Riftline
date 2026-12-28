import {CylinderGeometry,Float32BufferAttribute,MeshBasicMaterial,Mesh,BackSide} from 'three';
import {TAU,tint} from './field-mesh.js';
import {teal,orange,rust,navy,yellow,silver,steel,black,ivory,facade} from './field-buildings.js';
import {sides,strip,floorBox,markSites,placard,gabion,walkway,yardCover,helipad,fence,lamp,newFrame,support} from './field-zone-kit.js';
import {truss,rail,tank} from './field-machinery.js';
import {harborCrane} from './field-port.js';

import {yardPart,dressYard,hoistHook} from './field-yard-details.js';
const marine=0x157084,bilge=0x892e21,brine=0x1a495b,primer=0xcb582b,ironColor=0x454c4d;
function wharf(ctx){
  const {g}=ctx;
  for(const side of ['n','w','e','s']){
    const [x,z]=side==='s'?[0,45.27]:side==='n'?[0,-45.27]:side==='e'?[45.27,0]:[-45.27,0];
    const {p,dims}=facade(x,z,side);
    g.box(...p(0,-1.321),...dims(91.79,2.7,1.25),0x768284,'concrete');
    g.box(...p(0,.121),...dims(91.6,.16,1.31),0x49453c);
    for(let i=-44;i<=44;i+=4){
      g.box(...p(i,.217),...dims(1.94,.073,1.3),yellow,'paint');
      if(i%8)continue;
      g.box(...p(i,-.334,.74),...dims(.74,1.83,.431),black,'paint');
      g.disc(...p(i,.19,-.863),.355,.38,navy,'metal',10);
      g.disc(...p(i,.421,-.863),.431,.139,0xe79221,'metal',9);
      const u=i+1.51;
      g.box(...p(u,.501,-.15),.104,1,.104,steel,'paint');
      g.box(...p(u,.99,-.15),.174,.211,.173,0xffb867,'light');
      if(i%16===0)rail(g,p(i+1.4,.246,-.05),p(i+6.8,.246,-.05),0xcdb457,1.01,1.89);
    }
  }
  for(const s of sides){
    fence(ctx,[-23,44.52*s],[23,44.52*s],2.47);
    // Tidal protection wall behind the team staging area.
    const wall=s*52;
    g.box(0,.15,wall,37.65,4.8,3.64,0x656967,'concrete');
    g.box(0,2.67,wall,37.74,.28,3.75,navy);
    rail(g,[-18.8,2.8,wall-s*1.65],[18.8,2.8,wall-s*1.65],yellow,1,3.1);
    for(const a of sides){
      const x=16.74*a,c=s===1?marine:primer;
      g.disc(x,4.12,wall,.64,3.3,c,'metal',9,.42);
      g.disc(x,5.84,wall,.47,.33,0xffecb0,'light',9);
      g.disc(x,6.07,wall,.46,.17,c,'metal',9);
    }
  }
}
function freighter(ctx,x,z,len){
  const {g,rng}=ctx,half=len*.5,r=7.2;
  const pts=[[-r,half*.71],[-r,-half*.693],[-r*.78,-half*.86],[-r*.41,-half*.96],[0,-half],
    [r*.41,-half*.96],[r*.78,-half*.86],[r,-half*.693],[r,half*.71],[r*.74,half],[-r*.74,half]];
  for(let i=0;i<pts.length;i++){
    const a=pts[i],b=pts[(i+1)%pts.length];
    const p=(q,y,scale=1)=>[x+q[0]*scale,y,z+q[1]*scale];
    g.face('metal',brine,p(a,.12),p(a,4.23),p(b,4.23),p(b,.12));
    g.face('metal',bilge,p(a,-2.3,.9),p(a,.12),p(b,.12),p(b,-2.3,.9));
    g.face('metal',0x696963,p(b,4.23),p(a,4.23),[x,4.23,z]);
    g.bar(p(a,4.4),p(b,4.4),.22,ivory,'paint');
  }
  const near=x>0?-1:1,dir=near<0?'w':'e';
  g.card('cargo',x+near*(r+.032),2.27,z-10.7,7.61,1.86,dir);
  g.card('serial',x+near*(r+.043),2.04,z+13.26,5.86,1.51,dir);
  for(let j=-2;j<=2;j++)for(let k=-2;k<=1;k++){
    const h=Math.ceil(rng()*3),xx=x+j*2.71,zz=z+7.18*k;
    for(let n=0;n<h;n++){
      const c=[teal,navy,orange,0xa7472d,0xc6c3ad][Math.floor(rng()*5)],y=5.57+n*2.69;
      g.box(xx,y,zz,2.68,2.61,7.1,c);
      if(j===near*2){
        const wall=xx+near*1.362;
        g.box(wall,y-1.18,zz,.091,.17,7.1,navy,'paint');
        g.card('serial',wall+near*.053,y+.763,zz+1.76,1.06,.33,dir);
        if(n%2===0)g.card('cargo',wall+near*.054,y,zz,2.96,.71,dir);
        for(let i=-2;i<=2;i++)g.box(wall,y,zz+1.66*i,.051,2.52,.104,tint(c,.76),'paint');
      }
    }
  }
  const bridgeZ=z+half*.639;
  g.box(x,8.16,bridgeZ,9.41,7.86,8.82,ivory,'concrete');
  for(let i=0;i<3;i++){
    g.box(x,5.94+i*2.36,bridgeZ,9.76,.78,9.32,0x32444c,'paint');
    g.box(x,6.57+i*2.36,bridgeZ,10.46,.22,9.81,ivory,'paint');
  }
  g.box(x,12.74,bridgeZ,13.93,2.17,7.61,0x304250,'paint');
  g.box(x,13.91,bridgeZ,14.43,.34,8.17,ivory);
  g.disc(x,16.83,bridgeZ,.137,6.31,steel,'paint',9);
  g.box(x,18.9,bridgeZ,5.38,.122,.16,steel,'paint');
  g.box(x,12.56,bridgeZ+4.77,4.13,7.16,3.6,primer);
  g.box(x,16.29,bridgeZ+4.77,4.18,.86,3.69,black,'paint');
  g.disc(x,19.96,bridgeZ,.18,.37,0xff2c1f,'light',7);
  if(x>0)for(const a of sides)g.cable([44.3,.47,a*16],[x-r,4.16,z+a*17],.93,.054,0x554939,8);
}
function waterfront(ctx){
  const {g,rng}=ctx;
  wharf(ctx);freighter(ctx,58.7,-3,62.23);
  for(const [x,z,dir,h,c] of [[-51,-23,-1,18,0xc96a2a],[-57,21,1,15,marine],[28,-55,-1,18.4,0xb9512d],[-32,61,1,12.6,steel]]){
    g.box(x,.12,z,12.1,2.77,13.46,0x89877b,'concrete');
    harborCrane(ctx,x,z,dir,h,c);
  }
  // A second working quay frames the western channel.
  g.box(-67,-.84,0,10.8,3.44,116,0x838385,'concrete');
  g.box(-67,1.04,0,11.1,.28,116,navy);
  for(let i=-5;i<=5;i++){
    const t=-67;
    g.box(t,2.38,i*9.46,2.47,2.42,6.73,i%2===0?marine:primer);
    if(i%3)g.box(t,4.91,i*9.46,2.46,2.55,6.73,navy);
    g.box(-62.68,1.71,i*9.46,.36,1.17,.38,yellow,'paint');
  }
  for(const s of sides){
    for(let i=-6;i<=6;i++){
      const x=i*13.84,z=s*(91+rng()*12),h=5.1+rng()*19;
      const clr=tint(0x6a797d,.67+rng()*.63);
      g.box(x,h*.5-1,z,11.6,h+2,12.22,clr,'distant');
      g.box(x,h+.27,z,12.19,.549,12.47,0x51606a,'distant');
      for(let f=0;f<Math.floor(h/3.31);f++) {
        const v=2.03+f*3.31;
        g.box(x,v,z-s*6.16,10.6,1.563,.135,0x263841,'distant');
        g.box(x,v-.89,z-s*6.28,11.36,.171,.379,0x989b97,'distant');
        for(let a=0;a<5;a++) {
          const u=x+(a-2)*2.1;
          g.box(u,v,z-s*6.25,.209,1.621,.163,clr,'distant');
          if(rng()>.81)g.box(u+.557,v+.247,z-s*6.24,.788,.339,.057,0xeac493,'light');
        }
      }
      if(i%2===1) {
        g.box(x,h+1.1,z,6.36,2.97,5.91,0x6f7878,'distant');
        g.disc(x+1.38,h+4.38,z,.146,4.6,ironColor,'distant',6);
        g.box(x+1.38,h+6.637,z,.266,.265,.263,0xee5533,'light');
      }else g.disc(x,h+2.01,z,2.61,3.33,0x8e9594,'distant',10);
    }
  }
  const fogBank=new CylinderGeometry(294,294,90,48,6,true),a=fogBank.attributes.position,rgba=[];
  for(let i=0;i<a.count;i++)rgba.push(1,1,1,Math.min(1,(45-a.getY(i))/52));
  fogBank.setAttribute('color',new Float32BufferAttribute(rgba,4));
  const haze=new Mesh(fogBank,new MeshBasicMaterial({color:0x9fb1c3,side:BackSide,vertexColors:true,transparent:true,depthWrite:false}));
  haze.position.y=39;haze.name='Industrial waterfront haze';haze.renderOrder=-2;ctx.root.add(haze);
}

// A decommissioned hull is held off the ground on slipway jacks. Its open
// ribs form a traversable upper route, with two ramps and cross-dock gangways.
function keel(ctx){
  const {g,physics}=ctx;
  const level=4.38;
  const spine=walkway(ctx,{x:0,z:0,length:24,width:4.8,axis:true,level,legs:[-11.14,-5.73,5.73,11.14],
    steps:[[-1,8.6],[1,8.6]],color:bilge,rails:false,foot:.53});
  const pitch=24/spine.panels.length;
  yardPart(ctx,'spine',spine);
  yardPart(ctx,'cat',{path:spine,length:24,width:4.8,level,axis:true});
  for(let i=0;i<spine.panels.length;i++){
    const b=spine.panels[i],z=(i-(spine.panels.length-1)*.5)*pitch;
    const join=i===3||i===4||i===8||i===9;
    g.own(b,()=>{
      g.box(0,level-.42,z,1.46,.576,pitch,0x363d39);
      g.box(0,level+.006,z,.083,.026,pitch,0xf69e34,'paint');
      for(const a of sides){
        g.bar([a*.72,level-.54,z],[a*2.42,level-.147,z],pitch,bilge,'metal',.187);
        g.box(a*2.29,level-.18,z,.29,.387,pitch,primer);
        if(!join){
          const support=[a*2.24,level+.071,z];
          g.bar(support,[a*2.63,level+1.35,z],.231,primer);
          g.bar([a*2.63,level+1.35,z],[a*3.93,level+3.13,z],.214,primer);
          g.bar([a*3.93,level+3.13,z],[a*4.32,level+5.039,z],.21,primer);
          g.box(a*4.28,level+5.01,z,.234,.234,pitch,0xcf7144);
          g.box(a*4.29,level+4.75,z,.211,.211,pitch,0x67352c);
          // Partly welded shell courses. Leave the branch walkways open.
          const sidePanel=(x0,y0,x1,y1,c)=>{
            const pt=(x,y,t)=>[a*x,level+y,z+t*(pitch*.5-.013)];
            const a0=pt(x0,y0,-1),a1=pt(x0,y0,1),b1=pt(x1,y1,1),b0=pt(x1,y1,-1);
            g.face('metal',c,a0,a1,b1,b0,null,[.64,.7,.95,1]);
            g.face('metal',c,b0,b1,a1,a0,null,[.86,.88,.68,.71]);
            g.bar(pt(x1,y1,-1),pt(x1,y1,1),.073,tint(c,.73),'paint');
          };
          if(i<3||i>9||i===6){
            sidePanel(3.97,3.156,4.138,4.01,tint(0xb85c3e,i%2?.84:.99));
            sidePanel(4.138,4.01,4.311,4.741,brine);
          }
          if(i!==0&&i!==spine.panels.length-1){
            sidePanel(2.273,.179,2.481,.722,tint(bilge,.86));
            sidePanel(2.481,.722,2.635,1.267,brine);
            g.bar([a*2.63,level+1.33,z-pitch*.5],[a*2.63,level+1.33,z+pitch*.5],.086,primer,'metal');
          }
          for(const v of [1.289,3.135]){
            const u=v>2?3.932:2.642;
            g.box(a*u,level+v,z,.314,.29,.306,primer);
            g.box(a*u,level+v,z+.164,.147,.147,.071,steel,'paint');
          }
          for(const y of [.43,.96])g.box(a*(2.3+y*.214),level+y,z,.069,.087,pitch,yellow,'paint');
          if(i%4===1||i%4===2){
            g.box(a*2.31,level+.59,z,.134,1.17,pitch,brine);
            g.card('warning',a*2.389,level+.963,z,pitch*.86,.194,a>0?'e':'w');
          }
        }
        g.box(a*1.94,level-.56,z,.172,.173,pitch,steel);
      }
    });
    if(!join&&i%3===0) {
      const a=i%2?1:-1;
      const plate=physics.add(a*2.13,level+.67,z,.22,1.34,pitch,'metal',68);
      b.above=plate;
      g.own(plate,()=>{
        g.box(a*2.13,level+.67,z,.214,1.34,pitch,marine);
        g.card('warning',a*2.015,level+1.11,z,pitch*.89,.221,a>0?'w':'e');
      });
    }
  }
  for(const s of sides){
    const link=walkway(ctx,{x:s*13.1,z:s*4.61,length:21.73,width:3.18,level,legs:[-9.8,0,9.8],color:s>0?marine:primer});
    yardPart(ctx,'cat',{path:link,length:21.73,width:3.18,level,axis:false});
    for(const a of sides){
      g.own(link.pieceAt(0),()=>{
        g.box(s*13.1,4.146,s*4.61+a*1.69,4.92,1.06,.165,navy);
        placard(g,'serviceWay',s*13.1,4.146,s*4.61+a*1.78,4.79,.973,a>0?'s':'n');
      });
    }
    const last=spine.pieceAt(11.43*s);
    g.own(last,()=>{
      g.box(0,level-.59,12.12*s,4.18,.919,.254,brine);
      g.card('cargo',0,level-.57,12.26*s,3.61,.75,s>0?'s':'n');
    });
  }
  for(let j=0;j<2;j++){
    const s=j===0?1:-1;
    const girder=spine.pieceAt(s*8.1);
    g.own(girder,()=>{
      truss(g,[-4.33,9.56,8.47*s],[4.33,9.56,8.47*s],1.18,.95,8,primer,.128);
      g.box(0,10.13,9.06*s,4.22,.89,.217,brine);
      placard(g,'compound',0,10.17,s*9.187,4.18,.811,s>0?'s':'n');
      for(const a of sides){
        g.box(a*3.49,9.04,8.48*s,.48,.16,.51,0xffd993,'light');
        g.cable([a*4.27,9.57,8.46*s],[a*4.27,9.57,-8.46*s],1.241,.028,0x1f2528,12);
        g.box(a*3.78,10.899,8.47*s,.133,.255,.141,0xff4d26,'light');
        g.bar([a*4.41,9.81,8.47*s],[a*3.48,8.113,8.47*s],.137,primer);
      }
      g.box(0,9.42,s*8.47,1.43,.431,.713,yellow);
      for(const a of sides)g.bar([a*.486,9.21,s*8.47],[a*.257,7.84,s*8.47],.051,navy,'paint');
      g.box(0,7.699,s*8.47,.912,.452,.533,yellow);
      g.card('danger',0,7.7,s*8.746,.891,.412,s>0?'s':'n');
      hoistHook(g,0,7.48,s*8.47);
      for(const a of sides) {
        const x=3.14*a;
        g.box(x,10.134,9.06*s,1.62,.88,.142,0x803820);
        g.card('warning',x,10.14,9.151*s,1.53,.788,s>0?'s':'n');
      }
    });
  }
}
function jib(ctx,x,z,dir){
  const {g,physics}=ctx;
  const b=physics.add(x,4.71,z,1.31,9.42,1.31,'metal',164);
  yardPart(ctx,'crane',{x,z,dir,b});
  g.own(b,()=>{
    g.disc(x,.293,z,1.093,.586,0x9e9e95,'concrete',12);
    g.disc(x,4.63,z,.716,8.78,0xedac39,'metal',12,.526);
    g.disc(x,9.26,z,.93,.754,navy,'paint',12);
    g.box(x+dir*3.7,9.85,z,12.8,.663,.66,yellow);
    g.box(x-dir*1.7,10.14,z,1.711,1.71,1.18,steel);
    g.box(x,10.69,z,.38,2.68,.31,marine);
    g.bar([x,11.99,z],[x+dir*8.74,10.09,z],.11,steel,'paint');
    const hoist=x+dir*6.27;
    g.box(hoist,9.44,z,.861,.48,.716,navy);
    for(const a of sides)g.bar([hoist+a*.29,9.23,z],[hoist+a*.21,5.83,z],.044,black,'paint');
    g.box(hoist,5.66,z,.83,.447,.562,yellow);
    g.card('danger',hoist,5.67,z+.289,.821,.36);
    g.card('warning',x,1.64,z+.715,1.11,.59);
  });
}
export function drydock(ctx) {
  const {g,building}=ctx;
  waterfront(ctx);keel(ctx);
  ctx.container(0,0,0,brine,0,3.81);
  for(const s of sides) {
    const color=s<0?marine:primer;
    const winch=ctx.solid(5.6*s,1.21,.4*s,1.41,2.42,1.78,color,'metal',151);
    yardPart(ctx,'winch',{x:5.6*s,z:.4*s,b:winch});
    g.own(winch,()=>{
      for(const a of sides) {
        g.card('vent',5.6*s,1.31,.4*s+.902*a,1.12,.94,a>0?'s':'n');
        g.card('danger',5.6*s,.41,.4*s+.904*a,1.42,.28,a>0?'s':'n');
      }
      g.box(5.6*s,2.44,.4*s,1.49,.123,1.89,navy);
    });
    const room=building({x:30*s,z:0,w:12,d:22,rows:4,stair:s<0?'w':'e',
      doors:{s:[[0,4]],n:[[0,4]],[s<0?'e':'w']:[[3,4],[-5,4]]},sign:s<0?'station':'serviceWay',accent:color,num:s<0?'01':'02',sheet:true});
    const front=room.slabs.filter(b=>s*(b.x0+b.x1)*.5>30);
    for(const b of front)if(!b.above&&Math.abs((b.z0+b.z1)*.5)>6)g.own(b,()=>{
      const x=(b.x0+b.x1)*.5,z=(b.z0+b.z1)*.5;
      g.box(x,4.671,z,b.x1-b.x0,.574,b.z1-b.z0,color);
      g.card('vent',x,4.969,z,1.83,1.7,'u');
    });
    jib(ctx,s*23.09,s*-21.31,-s);
    for(const [x,z,ax,c,levels] of [
      [-14,24.52,0,navy,1],[17,26.21,0,ivory,1],
      [10.17,14.41,1,color,1],[-9.11,10.82,1,0x788b8a,1],[20.28,9.16,0,marine,1],
      [-24.64,16.26,1,primer,2],[33.72,19.4,1,navy,1],[38.78,-10,1,0xc88847,1],
      [-32.17,31.01,0,marine,2],[-29.49,36.51,0,0x58645f,1]
    ])yardCover(ctx,{cargo:[[s*x,s*z,ax,c,levels]]});
    for(const [x,z,w,d,h] of [[3.28,22.41,2,1,2],[-18.77,17.19,2,1,2],[-31.62,15,1,2,2],[14.45,9.56,2,2,1],[-11,2.21,1,2,2],
      [7.9,6.55,1,1,2],[34.44,5,1,2,2],[26,7.68,1,1,2],[5.04,32.87,1,1,1],[27,22,2,1,2]])
      ctx.stack(x*s,z*s,w,d,h);
    for(const [x,z,axis=0] of [[-12,29.54],[13,19.32],[20.17,18.08,1],[-4.56,13.72,1],[-16.62,7.69],[-24,12.82],[4.2,4.26,1],[16.43,-1.34],[39.97,2.71,1]])ctx.barrier(x*s,z*s,axis);
    lamp(ctx,11.41*s,28.37*s,-s,8.31,3);
    ctx.barrier(-2.62*s,23.51*s,0,3.64,1.146);
    lamp(ctx,37.5*s,-16.31*s,-s,9.62,4);
    lamp(ctx,-17.44*s,13.33*s,s,7.94,2);
    strip(ctx,s*4.34,0,68,1,'line',.154);
    strip(ctx,s*11.93,0,42,1,'white',.147,4.87);
    strip(ctx,s*22.77,0,55,1,'line',.128);
    strip(ctx,0,22.54*s,54,0,'white',.136,5.91);
    for(let i=0;i<8;i++) {
      const z=20.76-5.81*i;
      g.card('drain',s*5.14,.018,z,.55,2.67,'u');
      g.box(s*6.02,.038,z,.119,.076,5.83,0x56595a,'metal');
    }
    for(let i=0;i<4;i++){
      g.card('white',s*8.49,.016,s*(19.8+i*.722),3.66,.309,'u');
    }
    g.card('arrow',s*7.47,.018,s*26.92,1.31,2.81,'u',s>0?0:Math.PI);
  }
  helipad(ctx,7.16);
  for(const [x,z] of [[-40,22],[40,-22],[-39,-38],[39,38]])tank(ctx,x,z,2.36,7.68,ivory,'08');
  dressYard(ctx,1);
}
export function dockDetails(ctx,q){
  dressYard(ctx,q);
  const {g,rng}=ctx;
  if(q===2){
    for(const s of sides)for(let i=0;i<7;i++) {
      const t=10.42-3.4*i;
      g.cable([s*36.6,4.08,t],[s*37.7,5.32,t+2.66],.58,.036,0x354544);
      g.box(36.3*s,3.17,t,.141,1.58,.174,0xb45d2f);
    }
  }
  if(q===3)for(let j=0;j<81;j++){
    const x=rng()*81-40.5,z=rng()*81-40.5;
    g.card(j%3?'cracks':'oil',x,.014,z,1.55+rng()*2.31,1.28+rng()*2.11,'u',TAU*rng(),0x807764,'grime');
  }
  if(q===5)for(const s of sides)for(const k of [-1,1]) {
    const x=s*4.79,z=k*24.87;
    let last=[x,.039,z];
    for(let j=0;j<62;j++){
      const a=j*.43,r=.197+j*.0043,next=[x+Math.cos(a)*r,.044+.014*Math.sin(2*a),z+Math.sin(a)*r];
      g.bar(last,next,.053,0x796141,'paint');last=next;
    }
    g.bar(last,[x+s*.412,.051,z+1.91],.055,0x71573b,'paint');
    g.card('contact',x,.017,z,1.17,1.08,'u',.046,0x665740,'grime');
    for(let j=0;j<9;j++){
      const dx=x+s*(j*.053+.46),dz=z+.773+j*.049;
      g.box(dx,.021,dz,.067,.032,.192+j*.036,0x896240,'wood',.58);
    }
  }
  if(q===5)for(const a of sides)for(let i=-4;i<=4;i++){
    const z=i*8+3.42,x=46.13*a,y=-.43;
    const p=(t,r,u)=>[x+a*u,y+Math.cos(t)*r,z+Math.sin(t)*r];
    for(let n=0;n<12;n++){
      const k=n*TAU/12,l=(n+1)*TAU/12;
      g.face('wire',black,p(k,.56,-.17),p(l,.56,-.17),p(l,.56,.19),p(k,.56,.19));
      g.face('wire',0x262624,p(k,.56,-.17),p(k,.33,-.17),p(l,.33,-.17),p(l,.56,-.17));
    }
    for(const s of sides)g.bar([x-.53*a,.212,z+s*.36],p(s*.58,.51,0),.048,0x6b5d47);
  }
}

