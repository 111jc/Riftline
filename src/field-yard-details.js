// Field dressing is authored in local wall/bridge frames, after gameplay has
// created every collider. Variation is keyed by local coordinates only. Raising
// quality on a damaged map can only decorate the pieces which still exist.
import {TAU,tint} from './field-mesh.js';
import {facade} from './field-buildings.js';
import {placard,sides,opposite} from './field-zone-kit.js';

const tar=0x222a2e,steel=0x656e70,silver=0xbfc6c3,ivory=0xece5d2,brass=0xba8650,
  zinc=0x869797,jade=0x096c70,navy=0x224453,rust=0xab522d,red=0xb43d22,
  amber=0xf2aa32,cream=0xe9bb7c,walnut=0x60351e,snow=0xdee9ee;
const sin=Math.sin,cos=Math.cos,pi=Math.PI;
const mid=(b,key)=>(b[key+'0']+b[key+'1'])*.5;
const own=(g,b,f)=>{if(b&&!b.dead)g.own(b,f)};
export function yardPart(ctx,key,info){
  const record=ctx.detailInfo.district??(ctx.detailInfo.district={});
  (record[key]??(record[key]=[])).push(info);
}
function plane(g,x,z,side){
  const {p,dims}=facade(x,z,side);
  const box=(u,v,f,w,h,d,col,key='metal')=>g.box(...p(u,v,f),...dims(w,h,d),col,key);
  const card=(key,u,v,f,w,h,col=0xffffff,rot=0,m='decal')=>g.card(key,...p(u,v,f),w,h,side,rot,col,m);
  const plate=(u,v,f,w,h,col,m='wire')=>g.face(m,col,p(u-w*.5,v-h*.5,f),p(u+w*.5,v-h*.5,f),p(u+w*.5,v+h*.5,f),p(u-w*.5,v+h*.5,f));
  const wire=(a,b,sag=.09,r=.018,col=tar,steps=5)=>g.cable(p(...a),p(...b),sag,r,col,steps);
  const tube=(a,b,r,col,n=6,caps=false,key='metal')=>g.pipe(p(...a),p(...b),r,col,key,n,caps);
  const bolt=(u,v,f,r=.032,col=silver)=>{
    const at=a=>p(u+cos(a)*r,v+sin(a)*r,f+r*.268);
    g.face('wire',col,at(0),at(pi/3),at(2*pi/3),at(pi));
    g.face('wire',tint(col,.67),at(pi),at(4*pi/3),at(5*pi/3),at(0));
  };
  return {g,side,p,dims,box,plate,card,wire,tube,bolt};
}
function floor(g,id,x,z,w,d,col,turn=0,key='grime',y=.016){
  g.card(id,x,y,z,w,d,'u',turn,col,key);
}
function run(g,a,b,r,col=tar,k='paint'){g.pipe(a,b,r,col,k,5,false)}
function stroke(g,a,b,width,col){
  const x=b[0]-a[0],z=b[2]-a[2],s=width*.5/(Math.hypot(x,z)||1);
  const v=(p,t)=>[p[0]+z*s*t,p[1],p[2]-x*s*t];
  g.face('wire',col,v(a,-1),v(b,-1),v(b,1),v(a,1));
}
function consoleLid(w,u,y,f,trim,large=false){
  const {p,box,plate,card,wire}=w,k=large?1.31:1;
  box(u,y,f+.062,.479*k,.692*k,.174,tar);
  box(u,y,f+.147,.443*k,.646*k,.077,trim);
  box(u,y+.349*k,f+.113,.553*k,.055,.279,steel);
  plate(u,y+.071*k,f+.189,.339*k,.387*k,tar);
  box(u,y+.164*k,f+.196,.281*k,.102*k,.011,0x889f8c,'light');
  for(let i=0;i<3;i++)plate(u+(i-1)*.105*k,y+.012*k,f+.2,.052*k,.049*k,[0xb83a28,amber,0x7bd29e][i],'light');
  card('serial',u,y-.22*k,f+.192,.33*k,.111*k,ivory);
  wire([u+.126,y-.321*k,f+.094],[u+.287,y-.5*k,f+.009],.174,.018);
}
function wheel(w,u,y,f,r,col=red,segments=12){
  const {p,tube,g}=w;
  tube([u,y,f-.124],[u,y,f+.063],r*.193,steel,7,true);
  const ring=a=>p(u+r*cos(a),y+r*sin(a),f);
  for(let i=0;i<segments;i++){
    const a=ring(TAU*i/segments),b=ring(TAU*(i+1)/segments);
    g.bar(a,b,r*.149,col,'paint');
    if(i%(segments/3)===0)g.bar(p(u,y,f),a,r*.109,col,'paint');
  }
}
function instrument(w,u,y,f,r){
  const {g,tube,p}=w;
  tube([u,y,f-.079],[u,y,f+.027],r,tar,10,false);
  tube([u,y,f+.022],[u,y,f+.032],r*.834,ivory,10,true,'paint');
  const at=(a,k)=>p(u+r*k*cos(a),y+r*k*sin(a),f+.037);
  for(let k=0;k<9;k++){
    const a=3.628-.517*k;
    g.face('wire',k>6?red:tar,at(a-.053,.62),at(a+.053,.62),at(a+.038,.76),at(a-.038,.76));
  }
  g.bar(at(1.08,-.18),at(1.08,.664),r*.073,red,'paint');
}
// Shallow wind-packed banks are interrupted at every door. A thin gradient
// around their foot blends the shaded edge into snow or sunbaked paving.
function drift(w,u,v,f,width,rise,depth,seed,arid=false,edges=null){
  const {g,p}=w,n=Math.max(3,Math.ceil(width/.53)),key=arid?'render':'snow';
  const c=arid?0xdaaf7b:snow;
  const ring=i=>{
    const t=i/n,x=u+(t-.5)*width,y=v+.009;
    let swell=sin(pi*t)**.493*(.75+.218*sin(i*4.81+seed));
    if(edges){
      const q=p(x,0),w=q[0]*.987+q[2]*1.138;
      swell=Math.max(.036,.476+.322*sin(.763*w)+.233*cos(w*1.906)+.086*sin(w*7.692));
      if(i===0&&!edges[0]||i===n&&!edges[1])swell=0;
    }
    const z=f+depth*swell;
    return [p(x,y+rise*swell,f),p(x,y+.49*rise*swell,z*.53+f*.47),p(x,y-.007,z)];
  };
  let a=ring(0);
  for(let j=1;j<=n;j++){
    const b=ring(j);
    // A tapered end collapses one edge of the leading quad. Explicitly
    // triangulate it so the HDR reflection probe never samples a zero normal.
    if(Math.abs(b[1][1]-b[0][1])<1e-5)g.face(key,c,a[1],b[1],a[0],null,null,[1,.85,.72]);
    else if(Math.abs(a[1][1]-a[0][1])<1e-5)g.face(key,c,a[1],b[1],b[0],null,null,[1,1,.69]);
    else g.face(key,c,a[1],b[1],b[0],a[0],null,[1,1,.69,.72]);
    g.face(key,c,a[2],b[2],b[1],a[1],null,[1,1,.99,.97]);
    a=b;
  }
}
function tracks(g,x,z,heading,length,gauge,k,ink){
  const n=Math.ceil(length/2.92);
  for(let i=0;i<n;i++){
    const t=(i+.5)/n-.5,a=heading+t*k;
    const offset=length*t;
    for(const side of sides){
      const u=side*gauge+offset*k*t*.5;
      const p=x+sin(heading)*offset+cos(heading)*u;
      const q=z+cos(heading)*offset-sin(heading)*u;
      floor(g,'tread',p,q,.39,length/n+.019,ink,-a);
    }
  }
}
function modern(ctx,q){
  const {g,detailInfo,zone}=ctx,cold=zone===2;
  for(const b of detailInfo.buildings){
    const {x,z,w,d,rows,num,group,doors,stair}=b;
    const high=rows*1.03;
    for(const [i,side] of ['s','n','e','w'].entries()){
      const len=i<2?w:d;
      const face=plane(g,x+(i>1?(i===2?1:-1)*w*.5:0),z+(i<2?(i===0?1:-1)*d*.5:0),side);
      const {p,card,plate,box,wire}=face;
      const at=(u,j)=>group.walls[i]?.[j]?.[Math.floor(u+len*.5)];
      const interior=opposite[side];
      for(let j=0;j<len;j++){
        const u=j+.5-len*.5,key=(j*17+3*i+Number(num)*5);
        if(q===1){
          own(g,at(u,0),()=>{
            // Interior service colour at brush height, externally salt-stained.
            plate(u,.814,-.155,.998,.15,tint(b.accent,.61));
            plate(u,.932,-.156,.998,.024,ivory);
            if(key%3===1)card('oil',u,.291,.214,.98,.509,0x654633,pi,'grime');
            if(cold&&stair!==side)
              drift(face,u,0,.192,1,.221,.484,key,false,[at(u-1,0),at(u+1,0)]);
          });
          if(j===2||j===len-4&&i===0)own(g,at(u,1),()=>{
            const owner=at(u,1);
            if(owner.kind==='glass')return;
            g.card('mark'+num,...p(u,1.714,-.162),.73,.493,interior,0,tint(b.accent,.63));
          });
        }else if(q===2){
          const pane=at(u,1);
          if(cold&&pane?.kind==='glass'&&at(u,0)){
            own(g,at(u,0),()=>{
              box(u,1.01,.231,.976,.093,.276,steel);
              drift(face,u,1.049,.077,.982,.049+.018*(key%3),.25,key);
            });
          }
          if(i<2||side!==stair)own(g,at(u,rows-1),()=>{
            // Galvanized conduit just underneath the eaves.
            const y=high-.266;
            box(u,y,.246,1.002,.046,.04,tar,'paint');
            if(key%2===0)box(u,y,.236,.058,.111,.148,zinc,'paint');
            if(cold&&key%3===0){
              box(u,high+.04,.196,1,.101,.233,snow,'snow');
            const h=.13+.076*(key%4);
              g.disc(...p(u-.18,high-h*.5,.297),.02,h,0xd7e8eb,'paint',5,.069);
            }
          });
        }else if(q===4&&key%3===1){
          own(g,at(u,1),()=>{
            if(at(u,1).kind==='glass')return;
            g.card('stain',...p(u,1.496,-.158),.88,.906,interior,0,0x705944,'grime');
          });
          if(side!==stair&&key%5===1)own(g,at(u,rows-2),()=>{
            if(at(u,rows-2).kind==='glass')return;
            card('stain',u,high-1.47,.204,.94,1.01,0x74462e,.02,'grime');
            plate(u,high-1.353,.218,.042,.84,steel);
          });
        }
      }
      if(side===stair)continue;
      for(const [t,wide,n=3] of doors[side]||[]){
        const span=Math.ceil(wide/2)*2,top=n*1.03;
        if(q===1){
          // At-grade access markings and stop line visible through the doorway.
          const a=p(t,.012,-1.08);
          floor(g,'line',a[0],a[2],span+.64,.12,0xe1c39a,i<2?0:pi*.5,'decal');
          for(const k of sides){
            const a=p(t+k*(span*.5+.159),.018,-2.42);
            floor(g,'white',a[0],a[2],.098,3.674,0xccbea4,i<2?0:pi*.5,'decal');
          }
          const topOwner=at(t,n);
          if(topOwner)own(g,topOwner,()=>{
            g.card('clear',...p(t,top+.43,-.168),2.723,.54,interior);
          });
        }
        if(q===2){
          // Recessed hose cabinet on the inside face by the approach side.
          const pos=t-span*.5-1.466;
          const piece=at(pos,1);
          if(piece&&piece.kind!=='glass')own(g,piece,()=>{
            box(pos,1.48,-.238,.647,.861,.172,red);
            box(pos,1.48,-.341,.584,.777,.034,tar,'paint');
            box(pos,1.48,-.364,.522,.711,.018,0xa83b26);
            g.card('cross',...p(pos,1.51,-.382),.327,.337,interior);
            box(pos+.244,1.42,-.382,.037,.207,.032,silver);
          });
        }
        if(q===4){
          const a=t-span*.5-.55;
          const piece=at(a,1);
          if(piece&&piece.kind!=='glass'&&Math.abs(a)<len*.5-1)own(g,piece,()=>{
            consoleLid(face,a,1.461,.156,navy);
            wire([a-.196,1.778,.219],[a-.296,2.044,.162],.28,.016);
          });
        }
      }
    }
    if(q===1&&cold){
      for(const k of [-1,1]){
        const ax=x+w*.218*k;
        floor(g,'mark'+num,ax,z,w*.159,w*.123,0xb9b2a8,0,'decal');
        floor(g,'oil',ax+.49,z+1.83,3.16,2.31,0x736049,.18);
      }
      for(const [at,width] of doors.s||[]){
        tracks(g,x+at,z+d*.5-.871,.021,Math.min(13,d),Math.min(.913,width*.357),.21,0x989184);
      }
    }
  }
}

function catwalk(ctx,q,seg){
  const {g,zone}=ctx,{path,length,width,level,axis}=seg;
  const n=path.panels.length,size=length/n,p=path.p,cold=zone===2,hot=zone===5;
  const accent=cold?0xdd652c:hot?0xc55823:0xe98c32;
  const trim=hot?0x7c716a:0x95a29e;
  for(let i=0;i<n;i++){
    const t=(i+.5)*size-length*.5;
    const a=t-size*.5,b=t+size*.5;
    own(g,path.panels[i],()=>{
      if(q===1){
        const v=width*.5-.396;
        const line=to=>p(to,level-.44,v);
        g.bar(line(a),line(b),.18,tar,'metal',.14);
        g.bar(p(a,level-.377,v+.063),p(b,level-.377,v+.063),.151,accent,'metal',.046);
        g.cable(p(a,level-.503,v),p(b,level-.503,v),.1+.104*Math.abs(sin(i)),.031,tar,5);
        for(const s of sides){
          const u=s*(width*.5-.23);
          const dir=axis?s>0?'w':'e':s>0?'s':'n';
          const front=s*(width*.5+.099);
          // Deck plates and repeater reflectors sit on the corresponding bay.
          stroke(g,p(a+.006,level+.018,u),p(b-.098,level+.018,u),.068,accent);
          if(i%3===0)g.card('danger',...p(t,level-.215,front),size*.81,.213,dir);
          if(cold){
            const x=p(t,level+.039,u);
            g.box(...x,...(axis?[.271,.072,size]:[size,.072,.271]),snow,'snow');
          }
        }
        const e=width*.5-.214;
        g.bar(p(a,level+.006,-e),p(a,level+.006,e),.049,trim,'paint',.022);
        if(i%3===1)g.card('arrow',...p(t,level+.034,0),.687,1.127,'u',axis?(t>0?0:pi):pi*.5);
      }
      if(q===2){
        for(const s of sides){
          const f=width*.5*s;
          g.box(...p(t,level-.377,f),.169,.416,.178,trim);
          const end=t+(i%2?.52:-.52);
          if(i%2===0){
            g.bar(p(end-.201,level-.524,f),p(end+.201,level-.524,f),.141,tar,'paint',.172);
            g.bar(p(end-.167,level-.574,f+.076*s),p(end+.167,level-.574,f+.076*s),.073,cold?0xbae7ff:0xffcc6f,'light',.058);
          }
          const pl=p(t,level+.032,s*(width*.5-.501));
          placard(g,'meshFloor',...pl,.4,1.414,'u',0xb5a89c,axis?0:pi*.5);
          g.card('stain',...p(t,level+.041,s*(width*.5-.64)),.749,.817,'u',t,0x625240,'grime');
        }
        const cableF=-width*.5+.296;
        run(g,p(a,level-.341,cableF),p(b,level-.341,cableF),.097,trim,'metal');
        run(g,p(t-.084,level-.341,cableF),p(t+.084,level-.341,cableF),.124,accent);
        if(i%2===1){
          g.bar(p(t,level-.606,-width*.5+.132),p(t,level-.46,-width*.5+.56),.093,tar);
          g.bar(p(t,level-.606,-width*.5+.132),p(t,level-.26,-width*.5+.132),.093,tar);
        }
      }
      if(q===4){
        for(const s of sides){
          const v=s*(width*.5-.277);
          for(const sign of sides)g.disc(...p(a+.098*sign,level+.018,v),.044,.027,zinc,'paint',5);
          const aft=width*.5*s;
          g.cable(p(a,level-.21,aft),p(b,level-.21,aft),.182,.026,tar,5);
          const end=a+.08;
          g.bar(p(end,level-.47,aft),p(end,level-.266,aft),.122,steel,'paint');
        }
      }
    });
  }
  for(const {b} of path.posts)own(g,b,()=>{
    const x=mid(b,'x'),z=mid(b,'z'),size=b.x1-b.x0;
    if(q===1){
      g.box(x,.576,z,size+.081,.088,size+.081,accent,'metal');
      g.box(x,level-.848,z,size+.126,.168,size+.126,steel);
      floor(g,'oil',x+.21,z,1.67,1.19,0x796344,z*.71);
    }
    if(q===2&&b.id%3!==1&&b.id%4!==0){
      const w=plane(g,x,z,x<0?'e':'w');
      const f=size*.5+.059;
      consoleLid(w,0,1.551,f,cold?navy:hot?rust:jade);
      for(const s of sides)w.tube([s*.136,1.84,f+.05],[s*.136,level-.54,f+.05],.026,s>0?amber:tar,5);
      w.box(0,2.914,f+.038,.396,.065,.138,steel);
    }
  });
}

function freight(ctx,q){
  const {g,zone}=ctx,cold=zone===2;
  for(const {x,z,axis,len,w,base,h,piece} of ctx.detailInfo.containers){
    const seed=Math.imul(137,piece.id)+197,side=axis?'w':'s';
    const {p,card,box,plate,wire}=plane(g,x,z,side);
    const s=w*.5,top=base+h,u=(seed%2?1:-1)*(len*.5-.46);
    own(g,piece,()=>{
      if(q===1){
        if(cold&&base<.1)for(const a of sides)drift(plane(g,x,z,axis?a>0?'w':'e':a>0?'s':'n'),a*.419,0,s-.01,len*.879,.165+.051*(seed%4),.578,seed*a);
        if(!cold&&base<.1)floor(g,'oil',x+.66,z+.32,axis?3:len,axis?len:3,0x472f22,seed);
        for(const sign of sides){
          const dir=axis?sign>0?'w':'e':sign>0?'s':'n';
          g.card('warning',...p(sign*(len*.5-.564),base+.163,s*sign+.014*sign),.897,.118,dir,0,0xddcfb1);
          g.card('stain',...p(-.287,base+.479,(s+.017)*sign),len*.782,.886,dir,pi,0x4a4133,'grime');
          g.card('danger',...p(-sign*(len*.5-.53),top-.212,(s+.017)*sign),.81,.183,dir);
        }
      }
      if(q===2){
        // Electrical take-off and segmented reefer strip, clear of the stencil.
        if(seed%3!==2){
          const v=base+.865;
          box(u,v,s+.063,.473,.498,.172,cold?0xb15227:0x637671);
          box(u,v,s+.157,.362,.411,.063,steel,'paint');
          card('vent',u,v+.012,s+.191,.294,.267);
          wire([u-.138,v-.223,s+.065],[u-.411,v-.361,s+.016],.249,.021);
          card('stain',u,v-.43,s+.029,.626,.43,0x68422a,0,'grime');
        }
        for(const a of sides){
          const f=plane(g,x,z,axis?(a>0?'s':'n'):(a>0?'e':'w'));
          for(const d of sides){
            f.box(d*.044,base+1.31,len*.5+.052,.036,h-.39,.047,tar,'paint');
            f.plate(d*.479,base+.239,len*.5+.068,.48,.132,amber);
            f.card('stain',d*.732,top-.57,len*.5+.068,.711,.953,0x5a3c28,0,'grime');
          }
        }
      }
      if(q===4){
        for(const s0 of sides){
          const f=plane(g,x,z,axis?s0>0?'s':'n':s0>0?'e':'w');
          for(const j of sides)for(const k of [.465,1.263,2.103]){
            f.plate(j*1.11,base+k,len*.5+.046,.203,.124,zinc);
            f.box(j*1.163,base+k,len*.5+.071,.066,.177,.045,steel,'paint');
            f.plate(j*1.065,base+k,len*.5+.074,.045,.053,tar);
          }
        }
        for(let i=0;i<7;i++){
          const k=(i/7-.48)*len;
          plate(k,base+.294,s+.021,.083,.028,steel);
        }
      }
    });
  }
}

function frost(ctx,q,book){
  const {g}=ctx;
  for(const {x,z,dx,dz,top,group} of book.shed||[]){
    const rows=group.walls[0].length;
    for(const d of sides){
      const side=d>0?'s':'n',w=plane(g,x,z+d*dz*.5,side);
      const {p,plate,box,card,tube,wire}=w;
      const at=(u,j)=>group.walls[d>0?0:1][j]?.[Math.floor(u+dx*.5)];
      const wallY=rows*1.03;
      for(const s of sides){
        const u=s*(dx*.5-3.72);
        const roof=group.slabs.find(b=>b.y0>top-.31&&(mid(b,'z')-z)*d>dz*.45&&(mid(b,'x')-x)*s*d>0);
        if(q===1){
          own(g,roof,()=>{
            const pos=s*dx*.188,high=top+dx*.054;
            // Warm air exhaust in an insulated weather hood.
            box(pos,high,.545,2.486,1.024,.257,0x263f53);
            box(pos,high+.532,.618,2.704,.094,.546,zinc);
            box(pos,high+.605,.613,2.818,.123,.589,snow,'snow');
            for(let j=0;j<6;j++)plate(pos,high-.336+j*.134,.737,2.317,.067,j%2?steel:0x748998);
            box(pos,high,.751,.086,1.04,.071,0x596461,'paint');
            const tip=s*.32;
            g.disc(...p(tip,top+dx*.168+.176,.374),.082,.467,tar,'metal',6);
            g.disc(...p(tip,top+dx*.168+.455,.374),.093,.189,tint(0xfc4922,2.98),'light',7);
          });
          const row=rows-2;
          own(g,at(u,row),()=>{
            const y=(row+.39)*1.03;
            box(u,y,.253,1.798,.897,.141,0x273f45);
            card(s*d>0?'load':'restricted',u,y,.332,1.731,s*d>0?.495:.695);
            box(u,y+.514,.341,1.93,.14,.387,0xbec6be);
            box(u,y+.585,.358,1.976,.091,.407,snow,'snow');
          });
          for(let j=0;j<rows-1;j++)own(g,at(s*(dx*.5-.55),j),()=>{
            const f=s*(dx*.5-.52),v=j*1.03;
            box(f,v+.51,.233,.396,1.028,.122,0x283c4f);
            if(j<3)card('warning',f,v+.524,.304,.996,.346,ivory,pi*.5);
            plate(f,v+.079,.307,.373,.047,silver);
          });
          const pos=p(s*dx*.263,.021,1.18);
          floor(g,'oil',pos[0],pos[2],4.88,2.32,0x8b9caa,s*.089);
        }
        if(q===2){
          const a=s*(dx*.5-2.69);
          for(let j=0;j<rows-1;j++){
            const b=at(a,j);
            if(!b||b.kind==='glass')continue;
            own(g,b,()=>{
              const bottom=j*1.03;
              tube([a,bottom,.229],[a,bottom+1.031,.229],.049,0xa8bec3,5);
              tube([a+s*.136,bottom,.239],[a+s*.136,bottom+1.031,.239],.044,0x465964,5);
              box(a+s*.063,bottom+.168,.228,.302,.075,.159,zinc);
              if(j===1){
                box(a,1.581,.336,.538,.687,.287,navy);
                card('hazard',a,1.602,.492,.361,.363);
              }
            });
          }
          own(g,roof,()=>{
            const v=top+.233;
            box(s*.38,v,.526,.154,.216,.216,steel);
            wire([s*.38,v,.552],[s*dx*.35,v,.552],.218,.021);
            for(const j of [-1,0,1]){
              const t=s*dx*.351+j*.368;
              box(t,v+.037,.52,.298,.197,.32,tar);
              box(t,v+.037,.684,.231,.128,.046,0xfff2cb,'light');
            }
          });
        }
        if(q===4)own(g,roof,()=>{
          const pos=s*dx*.188,high=top+dx*.054;
          for(let j=0;j<7;j++){
            const h=.072+(.57+.5*Math.sin(seedAt(j,dx)))*.241;
            g.pipe(p(pos+(j-3)*.318,high+.536,.86),p(pos+(j-3)*.318,high+.53-h,.866),.044,0xc8e2ef,'paint',5,false,.006);
          }
          card('stain',pos,high-.34,.768,1.992,.612,0x526a73,0,'grime');
        });
      }
      if(q===1){
        tracks(g,x,z+d*(dz*.5+2.34),0,7.61,.918,.36,0xd7dbe0);
        for(const s of sides){
          const m=p(s*2.84,.03,1.18);
          floor(g,'line',m[0],m[2],.18,1.97,0xe8dcaa,0,'decal');
        }
      }
      if(q===4)for(let j=0;j<dx;j++){
        const u=j+.5-dx*.5;
        own(g,at(u,rows-1),()=>{
          if(j%3===0)card('stain',u,wallY-.62,.199,.953,1.15,0x6c6156,0,'grime');
          plate(u-.391,wallY-.583,.206,.034,.801,steel);
          plate(u-.381,wallY-.306,.211,.066,.073,silver);
        });
      }
    }
  }
  for(const {x,z,h,mast} of book.radar||[])own(g,mast,()=>{
    if(q===1)for(const side of sides){
      const u=x+side*.84;
      const t=(a,b)=>[u,a,z+2.345-a*.087+b];
      g.pipe(t(.74,0),t(h-.413,0),.116,0xa34c31,'metal',7);
      g.pipe(t(.74,.105),t(h-.423,.106),.042,steel,'metal',6);
      for(let j=1;j<h-1;j++)g.pipe(t(j+.34,0),t(j+.418,0),.143,navy,'paint',7);
    }
    if(q===2)for(const s of sides)for(const sign of sides){
      const f=plane(g,x,z,s>0?'e':'w');
      f.box(sign*.23,2.283,2.17,.641,2.76,.12,0x233c4d);
      for(let i=0;i<6;i++)f.box(sign*.23,1.17+i*.419,2.27,.538,.186,.089,0x4c5964);
    }
  });
  if(q===1){
    for(let i=0;i<8;i++){
      const z=51.84-i*.591;
      floor(g,'white',.289,z,2.62,.151,0xb8b7af,0,'decal');
    }
    for(const s of sides){
      floor(g,'arrow',s*2.88,43.42,1.11,2.38,0xd7d7c8,0,'decal');
      tracks(g,2.8*s,24.29,.054*s,13.1,.878,.581*s,0x9ca1a6);
    }
  }
}
const seedAt=(j,k)=>j*2.11+k*1.38;

function vessel(g,x,y,z,r,col,green=false){
  const a=[x,y,z],b=[x,y+r*.982,z],c=[x,y+r*1.197,z];
  const n=r>.218?7:5;
  g.pipe(a,b,r*.641,col,'paint',n,false,r);
  g.pipe(b,c,r,tint(col,.822),'paint',n,false,r*.847);
  const rim=(q)=>[x+r*.864*sin(q),c[1],z+r*.864*cos(q)];
  for(let i=0;i<n;i++)g.face('paint',tint(col,.54),c,rim(i*TAU/n),rim((i+1)*TAU/n));
  if(!green)return;
  for(let j=0;j<9;j++){
    const a=2.398*j+x+z,d=r*(1.12+.374*sin(j*4.32)),h=r*(1.37+.728*sin(j*1.011));
    const p=(u,t,v)=>[x+sin(a)*u*d+t*r*cos(a),y+r*1.14+h*v,z+cos(a)*u*d-t*r*sin(a)];
    g.face('wire',[0x547137,0x697d37,0x87934a,0x566533][j%4],p(0,0,0),p(.52,-.22,.64),p(1,0,.387+.45*sin(j*.81)),p(.46,.19,.85));
    if(j%4===1)g.face('wire',j%3?0xc74235:0xe5873e,p(.31,0,.729),p(.612,-.244,.776),p(.916,.044,.967),p(.62,.25,.972));
  }
}
function fragment(w,u,y,f,width,height,seed){
  const {g,p}=w;
  const q=(x,z,k=0)=>p(u+x*width,y+z*height,f+k);
  const contour=[[-.49,-.28],[-.26,-.33],[-.214,-.451],[.156,-.379],[.236,-.229],[.484,-.246],[.362,.084],[.477,.221],
    [.253,.235],[.082,.432],[-.156,.318],[-.284,.398],[-.274,.253],[-.446,.235],[-.392,.06]];
  for(let j=0;j<contour.length;j++){
    const a=contour[j],b=contour[(j+1)%contour.length],z=seed%2?1:-1;
    const v=([x,y],s=1)=>q(x*s*(.931+.142*sin(y*23+seed)),(y+.124*sin(x*18.3+seed))*s*z);
    const p0=v(a),p1=v(b);
    const col=seed%3?0xbb8e68:0xcfad7b;
    if(z===1)g.face('block',col,q(0,0),p0,p1);
    else g.face('block',col,q(0,0),p1,p0);
    if(j%4===0)g.face('wire',0xa98053,v(a,1.08),p0,p1,v(b,1.044));
  }
}
// A weighted fabric edge. Each fold has distinct normals, edge binding,
// backing and occasional fringe, even when seen edge-on from a balcony.
function drape(w,u,y,f,width,length,id,cloth,seed){
  const {g,p}=w,n=9;
  const at=(s,v)=>{
    const wave=sin(s*18.79+seed);
    return p(u+(s-.5)*width,y-v*length+wave*v*.037,
       f+.037*wave+v*.086+v*v*.043*cos(s*8+seed));
  };
  const [l,b,r,t]=w.atlas[id];
  for(let i=0;i<n;i++){
    const s=i/n,k=(i+1)/n,x0=l+(r-l)*s,x1=l+(r-l)*k;
    g.face('print',cloth,at(s,1),at(k,1),at(k,0),at(s,0),[[x0,b],[x1,b],[x1,t],[x0,t]],[.936,.94,.72,.83]);
    if(i%2===0)g.bar(at((i+.5)/n,.933),at((i+.5)/n,1.193),.009,0xdcbc81,'wood');
  }
}
function oldTown(ctx,q,book){
  const {g}=ctx;
  if(q===1){
    // Reuse the wall shader's existing limestone and sand samples. Wind
    // staining rises from the base course, breaking up before the lintels.
    const m=ctx.surfaces.materials.render,apply=m.onBeforeCompile,cache=m.customProgramCacheKey.bind(m);
    m.onBeforeCompile=(shader,renderer)=>{
      apply.call(m,shader,renderer);
      if(!shader.uniforms.oldSand||!shader.uniforms.oldStone)return;
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float shelterNoise=sin(stoneUV.x*3.1+age.g*4.)*.15+sin(stoneUV.x*.78)*.212;
        float shelterBase=1.-smoothstep(.81,1.79,vMasonry.y+shelterNoise+(runOff-.26)*.61);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.84,.718,.55),shelterBase);
        diffuseColor.rgb*=.975+.085*smoothstep(.12,.67,age.g+runOff*.4);
      `);
    };
    m.customProgramCacheKey=()=>cache()+'/wind-stain';
  }
  for(const {x,z,side,len,rows,wall,accent,stair,doors} of book.riad||[]){
    const w=plane(g,x,z,side);w.atlas=ctx.surfaces.atlas.rects;
    const {p,box,card,plate,tube,wire}=w;
    const high=rows*1.03;
    const at=(i,j)=>wall.grid[j]?.[i];
    const anchor=(u,y)=>wall.get(u,y);
    const key=Math.round(Math.abs(77*x+13*z));
    if(q===1){
      for(let i=0;i<len;i++){
        const u=i+.5-len*.5,k=key+i;
        own(g,at(i,0),()=>{
          if(stair!==side&&sin(.79*u+key)>.04)
            drift(w,u,0,.316,1,.136,.349,k,true,[
              at(i-1,0)&&sin(.79*(u-1)+key)>.04,at(i+1,0)&&sin(.79*(u+1)+key)>.04
            ]);
          if(at(i,1)?.kind==='glass'&&(key+i)%3!==2)
            card('stain',u+.059,.533,.319,.877,.73,0x9b7446,.021,'grime');
        });
        if(stair===side||i<1||i>=len-1)continue;
        const pane=at(i,1);
        if(!pane)continue;
        const jamb=i===1||i===len-2||!at(i-1,1)||!at(i+1,1);
        const edge=at(i-1,1)?.kind==='glass'||at(i+1,1)?.kind==='glass';
        if(pane.kind!=='glass'&&(jamb&&k%3!==2||edge&&k%7===1)){
          own(g,pane,()=>{
            const pos=u+(i===1?-.256:i===len-2?.25:sin(k)*.151);
            const y=1.063+.582*(.5+.5*sin(k*1.5713+u*1.74));
            fragment(w,pos,y,.219,.213+.076*(k%4),.251+.082*(k%3),k);
            card('stain',pos,y-.089,.225,.46,.688,0x9a7043,.022,'grime');
          });
        }
        if(pane.kind==='glass'&&i%10===2&&at(i,0)&&(i+key)%4!==0)own(g,at(i,0),()=>{
          // Place an herb pot on the solid stone sill below the glass.
          box(u,1.034,.418,.846,.154,.307,0xb98762,'block');
          vessel(g,...p(u+.115,1.113,.403),.162,key%2?0xb46333:0x53908a,true);
        });
      }
      if(stair===side)continue;
      const porch=-len*.5+2.51,level=high+.24-1.52;
      if(len>=10&&rows>=5&&(key+rows)%4!==2)own(g,anchor(porch,level),()=>{
        const clr=key%2===0?0x994e2b:0x3c8582;
        vessel(g,...p(porch-.933,level+.083,.826),.219,clr,true);
        if(key%4===1){
          box(porch+.918,level+.391,.879,.126,.641,.109,walnut,'wood');
          box(porch+.918,level+.57,.911,.41,.214,.212,0xb56b36,'wood');
        }
      });
    }
    if(q===2&&stair!==side){
      // Clay drain pipes with iron support straps and lime runoff.
      const i=key%2?1:len-2,u=i+.5-len*.5;
      if(at(i,1)&&at(i,1).kind!=='glass')for(let j=0;j<rows;j++)own(g,at(i,j),()=>{
        const y=1.03*j,top=j===rows-1?high+.159:y+1.029;
        tube([u,y-.003,.34],[u,top+.003,.34],.066,0x9b653e,6);
        tube([u,y+.484,.34],[u,y+.556,.34],.087,0x4b4a3b,6);
        box(u,y+.52,.267,.193,.047,.158,walnut,'wood');
        if(j===0){
          tube([u,.212,.34],[u,.128,.555],.063,0x744523,6);
          g.card('stain',...p(u,.013,.924),.56,.91,'u',.07,0x6c5842,'grime');
        }
      });
      if(key%3!==2){
        for(let i=0;i<len;i+=3){
          const span=Math.min(3,len-i),u=i+span*.5-len*.5;
          const y=high-.47;
          own(g,anchor(u,y),()=>{
            box(u-.47*span,y,.367,.083,.184,.339,walnut,'wood');
            if(i+3>=len)box(u+.454*span,y,.367,.083,.184,.339,walnut,'wood');
            wire([u-span*.5,y,.497],[u+span*.5-(i+3>=len?.046*span:0),y,.497],.112+.17*Math.abs(sin(i*3.8+key)),.014,0x574733);
          });
        }
      }
      if(len>=10&&key%3!==0){
        const u=len*.5-2.82,y=high-.78;
        own(g,anchor(u,y),()=>{
          box(u,y,.541,2.591,.076,.081,walnut,'wood');
          for(const s of sides)box(u+s*1.126,y,.421,.077,.208,.418,walnut,'wood');
          if(key%2===0)drape(w,u-.59,y,.587,.869,.993,'rugBlue',0xcac4a8,key);
          const colors=[0xe1c998,accent,0xb2b8a5];
          for(let j=0;j<3;j++){
            const pos=u+.17+j*.34;
            for(let k=0;k<3;k++){
              const a=(k-1)*.121;
              const h=.67+.161*sin(j+31*key);
              g.face('fabric',tint(colors[j],.7+k*.137),p(pos+a,y,.558),p(pos+a+.12,y,.566),
                p(pos+a+.133,y-h,.578+.064*sin(k)),p(pos+a-.022,y-h-.031,.593+.081*sin(k)));
            }
            box(pos,y+.019,.596,.024,.118,.055,0xc59253,'wood');
          }
        });
      }
      for(const [u,width] of doors){
        const pos=u+width*.5+.77,owner=anchor(pos,1.77);
        if(!owner||owner.kind==='glass')continue;
        own(g,owner,()=>{
          box(pos,1.85,.252,.532,.346,.072,walnut,'wood');
          placard(g,'mosaic',...p(pos,1.853,.299),.477,.294,side);
          card('mark0'+(key%9+1),pos,1.877,.311,.29,.198,ivory);
        });
      }
    }
    if(q===4&&stair!==side){
      for(let i=0;i<len;i++){
        const u=i+.5-len*.5,b=at(i,1);
        if(b?.kind==='glass')own(g,b,()=>{
          for(const s of sides){
            plate(u+s*.685,1.35,.367,.273,.029,walnut);
            plate(u+s*.666,1.84,.367,.27,.04,walnut);
            plate(u+s*.71,1.855,.372,.027,.096,brass);
          }
        });
        if((i*13+key)%11===1)own(g,at(i,rows-2),()=>{
          if(at(i,rows-2).kind==='glass'||i<1||i>len-2)return;
          const v=high-1.64+.19*sin(key+i*.713);
          card('cracks',u,v,.229,.87,.819,0x653629,.71*i,'grime');
        });
      }
    }
  }

  for(const {x,z,len,height,wall,openings} of book.arcade||[]){
    const w=plane(g,x,z,'s');w.atlas=ctx.surfaces.atlas.rects;
    const {p,box,plate,card}=w;
    for(let i=0;i<len;i++){
      const u=i+.5-len*.5,b=wall.grid[0][i];
      if(q===1&&b)own(g,b,()=>{
        drift(w,u,0,.506,1,.163,.551,i,true,[wall.grid[0][i-1],wall.grid[0][i+1]]);
        card('stain',u,.267,.503,.98,.466,0x654522,pi,'grime');
      });
      if(q===1&&i%2===0)own(g,wall.cap[i],()=>{
        box(u,height-.655,.506,.189,.184,.416,walnut,'wood');
        box(u,height-.764,.521,.133,.126,.294,0xbf8854,'block');
      });
      if(q===4&&wall.grid[1]?.[i]&&(i%4===0||i%5===0))own(g,wall.grid[1][i],()=>{
        card('cracks',u,1.45,.433,.862,.77,0x56361f,.8*i,'grime');
      });
    }
    if(q===1&&z===36){
      // Overshot timber spouts, shutters and a pair of woven sun shades.
      for(const s of sides){
        const u=s*(len*.5-1.472);
        own(g,wall.get(u,height-2.61),()=>{
          box(u,height-2.416,.446,1.529,1.854,.111,walnut,'wood');
          placard(g,'jali',...p(u,height-2.43,.509),1.411,1.716,'s');
          for(const t of sides){
            box(u+t*.755,height-2.416,.513,.118,1.951,.126,0x835537,'wood');
            box(u,height-2.416+t*.84,.531,1.52,.121,.129,0x643921,'wood');
          }
          box(u,height-2.429,.543,.057,1.68,.117,0x845333,'wood');
          box(u,height-3.382,.644,1.95,.153,.521,0xd4aa75,'block');
          vessel(g,...p(u-s*.51,height-3.31,.67),.25,0xb26732,true);
        });
        own(g,wall.get(u,height-.56),()=>{
          box(u,height-.443,.598,1.941,.155,.191,0x764328,'wood');
          for(const t of sides)g.bar(p(u+t*.84,height-.42,.606),p(u+t*.84,height-1.03,1.298),.063,walnut,'wood');
          for(let i=0;i<7;i++){
            const a=u-.983+i*.28,b=a+.281;
            const col=i%2===0?0xe1c790:0x8c472e;
            g.face('fabric',col,p(a,height-.44,.58),p(a,height-.99,1.31),p(b,height-.99,1.31),p(b,height-.44,.58));
            g.face('fabric',col,p(a,height-.99,1.31),p(a,height-1.166,1.33),p(b,height-1.149,1.338),p(b,height-.99,1.31));
          }
        });
      }
      for(const u of [-3.53,.24,4.22,9.44]){
        const b=wall.get(u,6.834);
        own(g,b,()=>{vessel(g,...p(u,7.022,.32),.215,0xce7e3e,true)});
      }
    }
    if(q===2){
      for(const [x,width,n] of openings)for(const a of sides){
        const u=x+a*(width*.5+.331),v=n-Math.min(n*.478,width*.47);
        own(g,wall.get(u,v-.236),()=>{
          plate(u,v-.377,.568,.52,.151,0xab7948);
          placard(g,'mosaic',...p(u,v-.374,.578),.469,.133,'s');
        });
      }
    }
  }
  for(const {x,z,b,rot,wid,col} of book.kiosk||[]){
    const w=plane(g,x,z,rot?'w':'s'),{p,box,plate,card}=w;
    own(g,b,()=>{
      if(q===1){
        for(const s of sides){
          // Tall pottery and hanging lamp chains behind the sales counter.
          vessel(g,...p(s*(wid*.5-.342),1.202,.263),.247,s<0?brass:0x619887);
          const u=s*wid*.298;
          g.pipe(p(u,2.937,.565),p(u,2.41,.565),.014,0x583624,'wood',4,false);
          g.disc(...p(u,2.307,.566),.104,.226,0xffc15f,'light',6);
          g.disc(...p(u,2.465,.566),.162,.128,brass,'metal',7,.047);
          g.disc(...p(u,2.149,.566),.059,.107,brass,'metal',6,.13);
          box(u,1.176,s*.732,.28,.06,.094,brass,'metal');
        }
        for(let i=0;i<4;i++){
          const u=(i-1.5)*.72;
          box(u,.67,-.744,.071,1.212,.074,walnut,'wood');
          box(u,1.335,-.529,.057,.332,.329,0xc6a469,'wood');
        }
        floor(g,'stain',x+.632,z+.93,wid,1.294,0x77543b,.16);
        for(const end of sides){
          const f=wid*.5+.021;
          const face=plane(g,x,z,rot?end>0?'s':'n':end>0?'e':'w');
          face.box(0,.621,f,1.268,.836,.053,walnut,'wood');
          face.card('rugBlue',0,.611,f+.038,1.169,.778,0xe8c892,0,'print');
          for(const s of sides)face.box(s*.636,.623,f+.064,.061,.912,.074,walnut,'wood');
        }
      }
      if(q===2){
        const tones=[0xce8738,0xc33d20,0xa9ac43,0x6f712c];
        // A few stacked rows vary the silhouette of the produce.
        for(let i=-1;i<=1;i++){
          const u=wid*.273*i;
          box(u,1.385,.394,wid*.233,.125,.05,0xbf905f,'wood');
          for(let j=0;j<7;j++){
            const pos=u+(j%4-1.5)*.167;
            const v=1.489+(j<4?0:.142),d=.287-(j<4?0:.092);
            const c=tones[(i+1+Number(rot))%4];
            g.pipe(p(pos,v-.055,d),p(pos,v+.058,d),.067,c,'paint',6,false,.091);
            g.pipe(p(pos,v+.057,d),p(pos,v+.111,d),.091,tint(c,.85),'paint',6,false,.009);
          }
        }
        box(0,2.378,1.141,1.339,.259,.095,walnut,'wood');
        placard(g,'mosaic',...p(0,2.38,1.199),1.215,.208,w.side);
      }
      if(q===4){
        for(let i=0;i<17;i++){
          const u=(i-8)*wid/16;
          const d=.15+.084*Math.abs(Math.cos(i*4.19));
          box(u,2.496-d*.5,1.168,.019,d,.031,cream,'wood');
          g.disc(...p(u,2.483-d,1.165),.037,.068,i%2?0xb2633d:brass,'paint',5,.021);
        }
        box(wid*.283,1.527,.576,.497,.204,.041,0x79604d,'wood');
        plate(wid*.283,1.534,.605,.454,.177,0xe2c189);
        card('mark03',wid*.283,1.541,.623,.194,.128,walnut);
      }
    });
  }
}

// A swept cross-section around the tangent produces a continuous rounded
// surface, with shared normals at each bend and a tapered point at the hook.
function sweep(w,points,n,material,key='paint',closed=false){
  const {g,p}=w,m=points.length,o=p(0,0,0),rings=[],normals=[];
  for(let i=0;i<m;i++){
    const a=points[i===0?(closed?m-1:0):i-1],b=points[i===m-1?(closed?0:i):i+1];
    const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
    const [x,y,z,r]=points[i],ring=[],normal=[];
    for(let j=0;j<n;j++){
      const t=j*TAU/n,nx=dy*cos(t)/len,ny=-dx*cos(t)/len,nz=sin(t);
      ring.push(p(x+r*nx,y+r*ny,z+r*nz));
      const k=p(nx,ny,nz);
      normal.push([k[0]-o[0],ny,k[2]-o[2]]);
    }
    rings.push(ring);normals.push(normal);
  }
  for(let i=0;i<(closed?m:m-1);i++){
    const t=(i+1)%m,A=rings[i],B=rings[t],a=normals[i],b=normals[t];
    for(let j=0;j<n;j++){
      const k=(j+1)%n;
      g.face(key,material(i),A[j],B[j],B[k],A[k],null,null,[a[j],b[j],b[k],a[k]]);
    }
  }
}
export function hoistHook(g,x,y,z,size=1){
  const w=plane(g,x,z,'s');
  const line=[[0,0,0,.071],[0,-.21,0,.062],[-.046,-.327,0,.073],[-.018,-.444,0,.08],
    [.071,-.548,0,.082],[.197,-.59,0,.076],[.321,-.543,0,.067],[.393,-.423,0,.051],
    [.402,-.336,0,.032],[.365,-.263,0,.009]];
  sweep(w,line.map(([u,v,f,r])=>[u*size,y+v*size,f,r*size]),6,i=>i<2?steel:ironHook,'metal');
  w.box(.01,y-.17*size,.012,.13*size,.117*size,.162*size,steel,'metal');
  g.bar([x+.028*size,y-.17*size,z+.022*size],[x+.366*size,y-.29*size,z+.022*size],.036*size,0xb18d54,'metal',.077*size);
}
const ironHook=0x646465;
function lifebuoy(w,u,y,f,r=.357,detail=false){
  const {p,g,box}=w;
  if(detail){
    for(const a of sides){
      g.cable(p(u+a*r*.87,y+r*.42,f-.069),p(u+.21*a,y-r-.33,f-.087),.131,.016,ivory,6);
      g.cable(p(u+.21*a,y-r-.33,f-.087),p(u,y-r+.076,f-.078),.221,.012,ivory,6);
    }
    return;
  }
  box(u,y,f-.146,.229,r*2.34,.089,navy);
  box(u,y+r*.813,f-.092,r*.79,.102,.146,steel);
  const ring=[];
  for(let j=0;j<20;j++){
    const a=(j-.5)*TAU/20;
    ring.push([u+cos(a)*r,y+sin(a)*r,f,r*.212]);
    if(j%5===0)box(u+cos(a)*r,y+sin(a)*r,f-.112,.074,.077,.183,zinc);
  }
  sweep(w,ring,6,i=>i%5?0xe55620:0xece4c5,'paint',true);
}
function slipway(ctx,q,book){
  const {g}=ctx,spine=book.spine[0];
  const n=spine.panels.length,span=24/n;
  if(q===2||q===4)for(const s of sides)own(g,spine.pieceAt(s*8.1),()=>{
    const z=s*8.47;
    if(q===2){
      g.disc(0,7.48,z,.123,.16,steel,'metal',9);
      for(const a of sides){
        const dir=a>0?'s':'n';
        const w=plane(g,0,z,dir);
        w.tube([0,7.7,.269],[0,7.7,.313],.188,tar,9,true);
        w.tube([0,7.7,.311],[0,7.7,.334],.117,zinc,8,true);
        w.bolt(0,7.7,.336,.054,tar);
        for(const dx of sides){
          w.box(.348*dx,7.742,.249,.084,.419,.073,steel);
          w.bolt(.348*dx,7.834,.293,.033);
          w.bolt(.348*dx,7.615,.293,.033);
        }
        for(const r of [.27,.32]){
          const u=a*r;
          run(g,[u,7.833,z],[u+a*.046,8.151,z],.041,zinc,'metal');
        }
      }
    }
    if(q===4){
      for(const a of sides){
        const k=a*.44;
        run(g,[k,9.035,z],[k+.045*a,9.258,z],.062,steel);
        for(let j=0;j<4;j++)g.disc(a*(.269+.006*j),7.981+.039*j,z,.046,.029,0xb17738,'paint',6);
        g.pipe([0,7.302,z+a*.049],[0,7.302,z+a*.098],.048,silver,'metal',7);
      }
    }
  });
  for(let j=0;j<n;j++){
    const bay=spine.panels[j],z=(j-(n-1)*.5)*span;
    const gap=j===3||j===4||j===8||j===9;
    own(g,bay,()=>{
      if(q===1){
        // Plate joints, nonslip strips, and rust around the deck drains.
        for(const sign of sides){
          const x=1.34*sign;
          g.card('white',x,4.399,z,.071,span-.14,'u',0,0xc6b681);
          floor(g,j%3?'stain':'oil',x*.91,z,.836,1.33,0x70432b,.2*j,'grime',4.403);
          if(!gap){
            g.box(2.156*sign,4.611,z,.1,.412,span-.061,0x2d4147);
            g.card('warning',2.097*sign,4.639,z,span*.829,.179,sign>0?'w':'e',0,0xbeb1a8);
            // Horizontal seam plate at the main frame splice.
            g.box(3.924*sign,7.477,z,.321,.361,.468,0x743a27);
            g.box(3.794*sign,7.462,z,.183,.247,.408,0xc77342);
          }
        }
        if(j===1||j===7){
          for(const a of sides)g.card('load',.681*a,4.405,z,1.05,.426,'u',a>0?0:pi);
        }
      }
      if(q===2){
        const k=z-span*.5+.041;
        g.box(0,4.397,k,3.95,.034,.055,0x647075);
        for(const s of sides){
          const x=s*1.74;
          g.box(x,4.411,z,.41,.043,1.48,tar,'paint');
          placard(g,'meshFloor',x,4.438,z,.349,1.41,'u',0xa48c69);
          if(gap)continue;
          const side=s>0?'w':'e';
          const w=plane(g,s*2.155,z,side);
          if(j===1||j===10)lifebuoy(w,.014,5.278,.18,.372);
          if(j===6){
            w.box(0,5.139,.117,1.152,.693,.073,navy);
            w.card('serviceStripe',0,4.95,.159,1.034,.145);
            w.card('mark03',0,5.285,.162,.39,.21);
          }
          const top=9.341;
          run(g,[4.056*s,top,k],[4.056*s,top,k+span],.077,steel,'metal');
          g.box(4.056*s,top,z,.229,.251,.181,0x994028);
          if(j%2===0){
            g.box(4.051*s,9.047,z,.25,.119,.65,navy);
            g.box(4.018*s,8.982,z,.13,.047,.556,0xffde98,'light');
          }
          for(const x of [2.674,3.933]){
            const y=x>3?7.481:5.68;
            for(const a of sides)g.box(s*(x+a*.068),y,z+.253,.071,.065,.052,silver,'paint');
          }
        }
      }
      if(q===4){
        for(const s of sides){
          const x=s*1.57;
          for(const a of sides){
            g.disc(x,4.41,z+a*.56,.041,.033,silver,'paint',6);
            g.box(s*2.354,4.161,z+a*.392,.199,.172,.21,0x6f4537);
          }
          if(gap)continue;
          const w=plane(g,s*2.155,z,s>0?'w':'e');
          if(j===1||j===10)lifebuoy(w,.014,5.278,.18,.372,true);
          const a=[s*2.47,5.507,z-.21],b=[s*3.79,7.49,z-.21],c=[s*4.11,9.34,z-.21];
          g.bar(a,b,.044,0x897f61,'paint');g.bar(b,c,.044,0x897f61,'paint');
          g.bar([s*2.49,5.32,z+.131],[s*3.86,7.393,z+.133],.046,tar,'paint');
        }
      }
    });
  }
  for(const {x,z,b} of book.winch||[])own(g,b,()=>{
    for(const s of sides){
      const w=plane(g,x,z,s>0?'s':'n');
      if(q===1){
        w.box(-.381,2.084,.948,.449,.284,.112,navy);
        w.card('load',-.381,2.076,1.012,.413,.18);
        for(let i=0;i<3;i++)w.box(.138+.122*i,2.092,.93,.081,.1,.079,i<2?0x7ae6bc:0xff6f33,'light');
        w.card('stain',.05,.721,.909,1.03,.667,0x824628,0,'grime');
      }
      if(q===2){
        const side=plane(g,x,z,s>0?'e':'w');
        side.box(.14,1.246,.758,1.17,1.73,.113,0x2b4247);
        side.card('vent',.14,1.726,.823,.81,.479);
        wheel(side,.153,.965,.984,.247,0xcd6237);
        side.tube([-.676,.156,.849],[-.676,2.14,.849],.076,zinc);
        side.wire([-.65,2.17,.854],[.33,2.18,.81],.194,.039,tar);
        side.box(.331,2.186,.749,.136,.103,.207,steel);
        side.card('serial',.1,.585,.831,.485,.148,silver);
        for(const sx of sides)for(const y of [.636,1.977])side.bolt(.14+.494*sx,y,.828,.04);
      }
      if(q===4){
        instrument(w,.461,1.768,.984,.127);
        for(const sign of sides)for(const y of [.661,2.32])w.bolt(sign*.59,y,.911,.042);
      }
    }
  });
  for(const {x,z,dir,b} of book.crane||[])own(g,b,()=>{
    const w=plane(g,x,z,dir>0?'s':'n');
    if(q===1){
      lifebuoy(w,0,2.48,.857,.364);
      w.box(.019,4.04,.628,1.107,1.176,.167,navy);
      w.card('mark0'+(dir===1?1:2),0,4.04,.726,.867,.698);
      floor(g,'oil',x+.44,z,2.761,2.49,0x59514b,.421);
    }
    if(q===2){
      for(const s of sides){
        w.tube([s*.391,.61,-.61],[s*.391,9.067,-.518],.049,tar);
        w.box(s*.411,9.321,1.01,.17,.061,1.049,0x515454);
      }
      for(let i=0;i<21;i++)w.box(.0,.91+i*.387,-.669,.761,.056,.113,zinc);
      for(const s of sides)g.cable([x,10.39,z+.071*s],[x+dir*6.38,10.115,z+.083*s],1.022,.023,tar,12);
      w.card('warning',0,.355,1.102,1.41,.254);
    }
    if(q===4)lifebuoy(w,0,2.48,.857,.364,true);
  });
  if(q===1){
    for(const s of sides){
      const z=21.31*s;
      for(const x0 of [-1.44,1.44]){
        floor(g,'danger',x0,z,2.646,.431,0xc1b497,s>0?0:pi,'decal',.021);
      }
      floor(g,'clear',0,z+s*.964,3.752,.627,0xddc5b5,s>0?0:pi,'decal',.023);
      tracks(g,8.11*s,20*s,.121*s,21.6,.891,-.19*s,0x67605c);
      for(const k of sides){
        floor(g,'oil',k*3.7,12*s,3.27,2.11,0x584f48,k*.176);
        for(let j=0;j<5;j++)floor(g,'line',k*2.92,s*(26.4+j*1.12),1.33,.194,0xcdaf76,-k*s*.52,'decal');
      }
    }
  }
}
function forgework(ctx,q,book){
  const {g,detailInfo}=ctx,fire=detailInfo.furnace;
  const copper=0xb7743c,hot=tint(0xff9555,1.94),iron=0x3c3933;
  own(g,fire,()=>{
    for(const side of ['s','n','e','w']){
      const w=plane(g,0,0,side),{p,box,plate,tube,wire,card}=w;
      if(q===1){
        // Insulated return pipes carry into the firebox with bolted elbows.
        for(const a of sides){
          const u=a*1.875;
          const k=[[u,.917,3.47],[u,3.997,3.54],[a*1.486,4.448,3.79],[a*1.078,4.45,3.824],[a*.871,4.736,3.811]];
          for(let i=1;i<k.length;i++)tube(k[i-1],k[i],.127,tint(copper,.76),8);
          for(const y of [1.533,2.423,3.98])tube([u,y,3.521],[u,y+.122,3.524],.177,iron,7);
          box(u,2.81,3.636,.31,.212,.219,0x8d4d2b);
          plate(u,2.808,3.752,.208,.082,amber);
          box(a*1.496,6.703,3.848,.146,1.08,.417,0x82482c);
          box(a*1.62,6.23,3.964,.394,.099,.481,tar);
          box(a*1.64,6.18,4.014,.334,.05,.334,hot,'light');
        }
        box(.316,2.584,3.692,1.437,.58,.186,iron);
        box(.316,2.594,3.802,1.307,.413,.071,0x181c1b);
        card('vent',.336,2.593,3.843,1.26,.384,0x9f714c);
        box(.31,2.854,3.837,.847,.039,.049,hot,'molten');
        card('stain',.32,2.437,3.888,1.58,.796,0x79351f,0,'grime');
        if(side==='s'||side==='n'){
          for(let i=0;i<3;i++)floor(g,'oil',0,(side==='s'?1:-1)*(5+.379*i),3.23+i*.84,1.78+i*.52,0x49301e,.66*i);
        }
      }
      if(q===2){
        box(-1.166,2.791,3.616,.864,.971,.334,0x49382f);
        box(-1.166,2.786,3.801,.748,.861,.051,0x826247);
        instrument(w,-1.183,2.91,3.882,.231);
        card('serial',-1.182,2.522,3.833,.553,.127,silver);
        wire([-1.828,3.83,3.68],[-1.364,3.116,3.806],.587,.035,tar,8);
        wire([1.831,3.818,3.68],[.926,2.751,3.806],.447,.028,tar,8);
        for(const a of sides){
          for(const v of [2.16,3.69,4.38])w.bolt(a*1.85,v,3.699,.052);
          const z=p(a*1.133,.014,4.362);
          floor(g,'cracks',z[0],z[2],1.625,1.498,0x895746,a);
        }
        for(let i=0;i<7;i++)box((i-3)*.46,5.575,4.035,.322,.206,.168,0x635143);
        for(const s of sides)for(let j=0;j<4;j++){
          box(s*(1.47+.154*j),8.224,3.876,.121,1.29,.216,steel);
        }
      }
      if(q===4){
        for(let i=0;i<12;i++){
          const a=(i-5.5)*.108;
          for(const h of [2.126,4.73,5.48]){
            const d=3.753+h*.053,r=sin(a)*d,z=cos(a)*d;
            g.pipe(p(r,h,z-.042),p(r*1.009,h,z+.035),.043,0x89725d,'paint',5,true);
          }
        }
        for(const s of sides){
          for(let j=0;j<5;j++){
            const y=.574+j*.219;
            box(s*1.016,y,3.81,.203,.175,.553,j%2?0x773e21:0x5d3623);
          }
        }
      }
    }
  });
  for(const {wall,z,side:s} of book.portal||[])for(const dir of sides){
    const w=plane(g,0,z,dir>0?'s':'n'),{box,tube,wire,card}=w;
    for(const a of sides){
      const u=a*3.49;
      for(let j=0;j<4;j++)own(g,wall.get(dir*u,j+.452),()=>{
        if(q===1){
          const y=.978*j;
          tube([u-.27*a,y,.536],[u-.27*a,y+.98,.536],.062,brass,6);
          box(u-.27*a,y+.452,.531,.173,.123,.158,steel);
          if(j===0)box(u-.27*a,.16,.542,.196,.318,.194,tar);
          if(j===1){
            box(u,1.436,.556,.451,.612,.084,copper);
            card('hazard',u,1.498,.613,.289,.291);
          }
          if(j===3)box(u,3.411,.571,.351,.069,.071,hot,'light');
        }
        if(q===2&&j===2){
          consoleLid(w,u,2.45,.562,navy);
          wire([u+.113,2.733,.614],[u+.197,2.957,.512],.121,.029,tar);
        }
      });
      own(g,wall.get(dir*a*2.55,4.38),()=>{
        if(q===1){
          box(a*2.838,4.26,.491,.581,.816,.303,0x6c4736);
          for(let j=0;j<3;j++)box(a*2.838,4.516-j*.249,.646,.356,.072,.077,[0xff6244,amber,0x8fbd92][j],'light');
          box(a*2.837,4.79,.566,.813,.078,.479,iron);
        }
        if(q===2){
          wire([a*2.83,4.757,.66],[a*3.612,4.794,.451],.384,.037,tar);
          card('stain',a*2.83,4.091,.682,.641,.342,0x54291f,0,'grime');
        }
      });
    }
    if(q===1)for(const a of sides){
      const u=2.5*a;
      for(let j=0;j<3;j++)own(g,wall.get(dir*u,j+.54),()=>{
        const y=.978*(j+.5);
        box(u,y,.411,.667,.956,.041,0x64584a);
        if(j===2)card('mark0'+(s>0?1:2),u,y,.447,.543,.394,ivory);
        else card('danger',u,y,.447,.895,.481,0xc5b49e,pi*.5);
      });
    }
    if(q===1&&s===dir){
      floor(g,'danger',0,z+1.113*dir,4.28,.353,0xdebc8e,0,'decal');
      for(const a of sides){
        floor(g,'line',a*2.146,z+2.91*dir,.111,3.673,ivory,0,'decal');
        floor(g,'stain',a*3.236,z+.434*dir,1.51,1.32,0x5f4639,0);
      }
      tracks(g,.11,z+2.19*dir,.164*dir,10.112,.881,.411,0x864b32);
    }
  }
  for(const {x,z,b,side} of book.press||[])own(g,b,()=>{
    for(const a of sides){
      const w=plane(g,x,z,a>0?'s':'n');
      if(q===1){
        const edge=plane(g,x,z,a>0?'e':'w');
        edge.box(0,.675,1.837,2.556,.116,.057,0x8a512c);
        edge.card('danger',0,.716,1.873,1.984,.128,0xc4ab87);
        edge.card('stain',.614,.272,1.832,1.26,.451,0x957556,0,'grime');
        edge.box(.417,1.568,1.812,1.106,.273,.139,rust);
        edge.card('serial',.42,1.556,1.892,.772,.213,ivory);
        if(a===side){
          edge.box(0,2.365,1.72,.321,.051,.379,tar,'paint');
          for(let j=0;j<2;j++)g.disc(x+a*1.62,2.44+j*.174,z,.142,.041,tar,'paint',9);
        }
        w.box(.299,1.064,1.36,1.224,.404,.099,steel);
        w.card('vent',.311,1.046,1.418,1.093,.327);
        w.box(-1.018,.627,1.397,.858,.477,.109,copper);
        w.card('load',-1.018,.677,1.46,.711,.193);
        w.card('stain',.046,.548,1.389,1.623,.598,0x67371e,0,'grime');
        floor(g,'oil',x+.564*a,z+a*1.49,2.838,1.413,0x583529,.135*a);
      }
      if(q===2){
        const edge=plane(g,x,z,a>0?'e':'w');
        const v=-.937;
        edge.box(v,1.001,1.858,.386,1.018,.221,navy);
        edge.plate(v,1.071,1.976,.287,.72,tar);
        for(let j=0;j<3;j++)edge.box(v,.884+.191*j,1.992,.17,.064,.044,[0xffc255,0xff5244,0x7fbba2][j],'light');
        edge.wire([v,1.475,1.862],[-.404,1.729,1.776],.226,.024,tar);
        instrument(w,1.33,1.033,1.433,.163);
        w.wire([1.36,.915,1.427],[1.526,.336,1.331],.238,.029,tar);
        for(let j=0;j<5;j++)w.bolt(-.568+j*.36,.493,1.379,.041,steel);
      }
    }
    if(q===4){
      for(let j=0;j<7;j++)for(const a of sides){
        const u=x+(j-3)*.451;
        run(g,[u,1.84,z+a*1.03],[u,1.84,z+a*1.113],.211,0x514437,'metal');
      }
    }
  });
  for(const {b,x,z,axis,r,center} of book.coil||[])own(g,b,()=>{
    for(const s of sides){
      const w=plane(g,x,z,axis?(s>0?'e':'w'):(s>0?'s':'n'));
      if(q===1){
        w.card('serial',r*.489,center-.236,1.114,.517,.192,0xbcb9af,.127);
        w.plate(-r*.518,center+.238,1.11,.262,.099,amber);
        w.card('stain',0,center-.389,1.116,r*1.42,r*.881,0x995331,0,'grime');
      }
      if(q===2){
        w.box(0,center+r+.019,.69,.297,.032,.114,0x724228);
        w.box(.297,center+r*.929,.612,.321,.084,.077,0x624e35);
      }
    }
  });
}
export function dressYard(ctx,q){
  if(q!==1&&q!==2&&q!==4)return;
  const book=ctx.detailInfo.district;
  if(!book)return;
  if(ctx.zone===3)oldTown(ctx,q,book);
  else{
    modern(ctx,q);
    if(ctx.zone===2||ctx.zone===4)freight(ctx,q);
    for(const segment of book.cat||[])catwalk(ctx,q,segment);
    if(ctx.zone===2)frost(ctx,q,book);
    if(ctx.zone===4)slipway(ctx,q,book);
    if(ctx.zone===5)forgework(ctx,q,book);
  }
}

