import {TAU,clamp,tint,randomSequence} from './field-mesh.js';
import {palmFrond,plant} from './field-trees.js';
import {yardPart,dressYard} from './field-yard-details.js';
import {facade,black,ivory,navy,steel} from './field-buildings.js';
import {newFrame,support,sides,opposite,placard,fence,panelWall,runSteps,walkway,yardCover} from './field-zone-kit.js';

const alabaster=0xf6e2b9, sandstone=0xe7ba81, biscuit=0xf3d8ac, rust=0xb85531,
  turquoise=0x1a736f,blue=0x2c6685,lapis=0x1b4254,wood=0x95582e,walnut=0x573421,ochre=0xbf8452,
  brass=0xcd9a4a,clay=0xb76345;
// An original fortified hill town. The roads fork around a sunken cistern,
// reconnect under an aqueduct and terminate in separate market/archive courts.
function arch(ctx,frame,p,dims,offset,width,height,depth,anchors,light=false) {
  const {g,physics}=ctx,r=width*.5,spring=height-Math.min(height*.478,r*.94),n=14;
  const sample=(i,outer=0)=>[offset+(r+outer)*Math.cos(i* Math.PI/n),spring+(height-spring+outer)*Math.sin(i*Math.PI/n)];
  const at=(uv,f)=>p(uv[0],uv[1],f);
  for(let j=0;j<n;j++){
    const a=sample(j),b=sample(j+1),mid=(a[0]+b[0])*.5;
    const start=Math.min(a[1],b[1]),rise=Math.max(.059,height-start);
    const stone=physics.add(...p(mid,start+rise*.5),...dims(Math.abs(a[0]-b[0]),rise,depth),'concrete',111);
    support(frame,stone,anchors);
    g.own(stone,()=>{
      const upperA=[a[0],height+.015],upperB=[b[0],height+.015];
      const v=depth*.5;
      // Intrados, spandrel and two individually cut sandstone voussoirs.
      g.face('block',0xc6a176,at(a,v),at(b,v),at(b,-v),at(a,-v));
      const facadeKey=depth>.7?'block':'render';
      g.face(facadeKey,biscuit,at(a,v),at(upperA,v),at(upperB,v),at(b,v));
      g.face(facadeKey,sandstone,at(b,-v),at(upperB,-v),at(upperA,-v),at(a,-v));
      const outer=.332+(j===6||j===7?.147:0),l=sample(j,outer),u=sample(j+1,outer);
      const clr=light?(j%2?turquoise:0xf3ce94):j%2?0xe4bf8a:0xf9e3b4;
      for(const s of sides){
        const f=s*(v+.112);
        const marks=[at(a,f),at(l,f),at(u,f),at(b,f)];
        if(s<0)marks.reverse();
        g.face('block',clr,...marks);
        g.face('wire',0x906439,at(l,s*v),at(l,f),at(u,f),at(u,s*v));
        g.face('wire',0xb28759,at(a,s*v),at(a,f),at(b,f),at(b,s*v));
        if(depth>.7){
          const e=sample(j,outer+.012),d=sample(j+1,outer+.012);
          g.bar(at(e,f),at(d,f),.077,light?brass:walnut,'paint');
          g.bar(at(a,f),at(b,f),.056,walnut,'paint');
          g.bar(at(a,f),at(l,f),.028,0x916445,'paint');
        }
      }
    });
  }
  return spring;
}

function dome(ctx,x,z,base,r,clr,group=null,anchors=null,collide=true){
  const {g,physics}=ctx;
  const body=collide?physics.add(x,base+r*.724,z,r*1.68,r*1.451,r*1.68,'concrete',345):null;
  if(group&&body)support(group,body,anchors);
  g.own(body,()=>{
    const n=28;
    g.disc(x,base+r*.216,z,r*.94,r*.445,alabaster,'block',n);
    g.disc(x,base+r*.42,z,r*1.035,r*.104,brass,'metal',n);
    g.disc(x,base+r*.109,z,r*1.01,r*.075,sandstone,'block',n);
    for(let j=0;j<n;j++){
      const a=TAU*j/n,b=TAU*(j+1)/n;
      const f=(a,i)=>[x+Math.sin(a)*r*Math.cos(i),base+r*(.459+1.071*Math.sin(i)),z+Math.cos(a)*r*Math.cos(i)];
      const normal=(a,i)=>[Math.sin(a)*Math.cos(i),Math.sin(i),Math.cos(a)*Math.cos(i)];
      const panel=tint(clr,.86+ctx.rng()*.23);
      for(let k=0;k<8;k++){
        const p=k*Math.PI/16,q=(k+1)*Math.PI/16;
        g.face('metal',panel,f(a,p),f(b,p),f(b,q),f(a,q),null,null,[normal(a,p),normal(b,p),normal(b,q),normal(a,q)]);
        if(j%2===0)g.bar(f(a,p),f(a,q),r*.018,brass,'paint');
      }
      if(j%2===0){
        const dx=Math.sin(a),dz=Math.cos(a);
        const u=x+dx*.95*r,v=z+dz*.95*r,y=base+r*.268;
        g.box(u,y,v,r*.174,r*.217,.052,lapis,'paint',a);
        placard(g,'jali',u+dx*.042,y,v+dz*.042,r*.17,r*.21,[dx,0,dz]);
      }
    }
    g.disc(x,base+r*1.51,z,r*.164,r*.12,brass,'metal',14);
    g.disc(x,base+r*1.651,z,r*.044,r*.328,brass,'metal',10,r*.008);
    g.disc(x,base+r*1.69,z,r*.083,r*.093,0xf6bb4c,'metal',12,r*.061);
  });
}

function windtower(ctx,x,z,h,w,clr=alabaster,far=false) {
  const {g,physics}=ctx;
  const b=far?null:physics.add(x,h*.5,z,w,h,w,'concrete',405);
  g.own(b,()=>{
    g.box(x,h*.5,z,w,h,w,clr,'block');
    for(const y of [.55,h*.56,h*.85,h-.16]){
      g.box(x,y,z,w+.19,.293,w+.19,0xebbd84,'render');
      g.box(x,y+.185,z,w+.32,.101,w+.32,0xf5dfb8,'block');
    }
    const screen=h*.207;
    for(const s of sides)for(const axis of [0,1]){
      const dir=axis?(s>0?'e':'w'):(s>0?'s':'n');
      const {p,dims}=facade(x,z,dir);
      const at=w*.5+.041;
      g.box(...p(0,h*.71,at),...dims(w*.67,screen,.145),walnut,'paint');
      for(let j=-2;j<=2;j++)g.box(...p(j*w*.133,h*.71,at+.129),...dims(w*.043,screen,.236),biscuit,'render');
      for(const a of sides)g.box(...p(a*w*.362,h*.71,at+.114),...dims(.211,screen+.08,.255),alabaster,'block');
      g.box(...p(0,h*.537,at+.151),...dims(w*.93,.26,.379),wood,'wood');
      for(let t=-2;t<=2;t++)g.box(...p(t*w*.194,h*.537,at+.316),...dims(.146,.153,.492),walnut,'wood');
      if(!far){
        placard(g,'mosaic',...p(0,h*.478,at+.01),w*.47,h*.048,dir);
        g.box(...p(0,h*.298,at+.021),...dims(w*.318,h*.18,.119),0x30251c,'paint');
        placard(g,'jali',...p(0,h*.298,at+.096),w*.28,h*.17,dir,0xd4b190);
        for(const a of sides){
          g.box(...p(a*w*.161,h*.298,at+.118),...dims(.08,h*.188,.163),walnut,'wood');
          g.box(...p(0,h*(.298+.091*a),at+.111),...dims(w*.366,.113,.293),wood,'wood');
        }
        g.box(...p(0,h*.396,at+.212),...dims(w*.44,.11,.59),rust,'render');
        for(let k=0;k<7;k++)g.box(...p((k-3)*w*.055,h*.4,at+.236),...dims(.095,.083,.53),0xb35730,'block');
        g.card('stain',...p(0,h*.158,at),w*.443,h*.122,dir,0,0xba7a43,'grime');
        for(const a of sides)g.box(...p(a*w*.446,h*.203,at),...dims(.143,h*.392,.139),0xf2d1a6,'render');
      }
    }
    g.box(x,h+.24,z,w*.87,.454,w*.87,clr,'render');
    g.box(x,h+.596,z,w*.725,.397,w*.725,turquoise,'metal');
    g.disc(x,h+.981,z,.116,1.12,brass,'paint',8,.048);
  });
  return b;
}

function landing(ctx,x,z,w,d,h,side,frame,anchors){
  const n=side==='e'||side==='w',s=side==='e'||side==='s'?1:-1;
  // The tread strip runs parallel to the façade and opens directly onto the roof.
  const run=Math.min((n?d:w)-2.68,h*1.94),top=(n?d:w)*.5-1.42;
  const cx=x+(n?s*(w*.5+1.538):top),cz=z+(n?top:s*(d*.5+1.538));
  const b=ctx.physics.add(cx,h*.5,cz,2.74,h,2.74,'concrete',211);
  ctx.g.own(b,()=>{
    ctx.g.box(cx,h*.5,cz,2.74,h,2.74,0xe9cca1,'block');
    ctx.g.box(cx,h-.069,cz,2.79,.137,2.79,alabaster,'pavers');
  });
  runSteps(ctx,cx-(n?0:1.37),cz-(n?1.37:0),n?'n':'w',h,run,2.57,'block');
}

function riad(ctx,cfg) {
  const {g,rng,physics,interior}=ctx;
  const {x,z,w,d,rows=5,doors={s:[[0,4,4]],n:[[0,4,4]]},tone=biscuit,accent=turquoise,
    stair='e',windows=true,battlements=true,minaret=false}=cfg;
  const frame=newFrame(),caps=[],roof=[];
  interior.push([x-w*.5,z-d*.5,x+w*.5,z+d*.5]);
  const sidesList=[['s',x,z+d*.5,w],['n',x,z-d*.5,w],['e',x+w*.5,z,d],['w',x-w*.5,z,d]];
  const high=rows*1.03+.24;
  for(const [side,xx,zz,len] of sidesList){
    const apertures=doors[side]||[];
    const wall=panelWall(ctx,{
      x:xx,z:zz,len,rows,rise:1.03,side,th:.432,key:'render',color:tone,frame,hp:94,doors:apertures,
      windows:(u,j,i)=>windows&&side!==stair&&!apertures.some(([a,r])=>Math.abs(u-a)<r*.5+.82)
        &&i>0&&i<len-1&&((j===1||j===2)&&i%5===2||(j===rows-2&&rows>=6)&&i%4===1),
      decorate:({i,j,u,y,cw,p,bx,th,pane})=>{
        const f=th*.5,opp=opposite[side];
        if(pane) {
          placard(g,'jali',...p(u,y,.086),cw*.91,.97,side);
          for(const s of sides){
            bx(u+s*.462,y,.116,.093,1.032,.24,wood,'wood');
            if(j===1||j===2){
              bx(u+s*.679,y,.273,.341,1.02,.105,accent,'paint');
              for(let k=0;k<4;k++)bx(u+s*.679,y-.381+k*.242,.331,.302,.081,.057,tint(accent,.63),'paint');
            }
          }
          if(j!==2)bx(u,y-.498,.239,cw+.159,.172,.482,0xedcea1,'block');
          if(j!==1)bx(u,y+.483,.201,cw+.137,.128,.37,walnut,'wood');
          return;
        }
        const jamb=i===0||i===len-1||apertures.some(([a,w,n])=>Math.abs(Math.abs(u-a)-w*.5)<.59&&j<n);
        if(jamb){
          const v=i===0?u-.27:i===len-1?u+.27:u+(apertures.some(([a])=>a>u)?.264:-.264);
          bx(v,y,.124,.48,1.012,.366,tint(sandstone,.86+.17*rng()),'block');
        }
        if(j===0){
          bx(u,.411,.192,cw,.822,.178,0xe6c596,'block');
          bx(u,.106,.247,cw,.217,.172,0x997344,'block');
          bx(u,.832,.215,cw,.087,.171,alabaster,'render');
          bx(u,.212,-.236,cw,.424,.084,tint(ochre,.88),'block');
          g.card('stain',...p(u,.594,.284),cw,.84,side,Math.PI,0x977453,'grime');
        }
        if(j===rows-1){
          bx(u,y+.242,.177,cw,.263,.38,tint(tone,.87),'block');
          bx(u,y+.447,.214,cw,.168,.504,alabaster,'render');
          if(i%2===0)bx(u,y+.034,.38,.177,.179,.617,walnut,'wood');
          if(rows>=6)placard(g,'mosaic',...p(u,y-.216,f+.011),cw,.342,side);
        }
        if(j===rows-2&&i%3===1)g.card('stain',...p(u,y,f+.012),cw,1.03,side,0,0xbf9862,'grime');
        if(j===2&&i>1&&i%5===3&&side!==stair&&!jamb){
          bx(u,y+.13,.42,.069,.087,.588,walnut,'wood');
          bx(u,y-.05,.654,.077,.338,.091,walnut,'wood');
          g.disc(...p(u,y-.344,.653),.137,.316,0xffbf6a,'light',6);
          g.disc(...p(u,y-.146,.653),.186,.121,brass,'metal',6,.051);
          g.disc(...p(u,y-.534,.653),.056,.097,brass,'metal',6,.167);
        }
        if(j===2&&i%4===1&&!jamb&&side!==stair){
          g.card('cracks',...p(u,y,f+.012),.89,.78,side,i*.7,0x9a774d,'grime');
          if(side==='n')placard(g,'rugBlue',...p(u,y,-f-.019),.882,1.17,opp);
        }
      }
    });
    yardPart(ctx,'riad',{x:xx,z:zz,side,len,rows,wall,accent,stair,doors:apertures});
    caps.push(...wall.cap.filter(Boolean));
    for(const [at,width,n] of apertures){
      if(n<4)continue;
      const anchors=wall.grid[n].filter((q,i)=>q&&Math.abs(i+.5-len*.5-at)<=width*.5+.5);
      arch(ctx,frame,wall.p,wall.dims,at,width,n*1.03,.44,anchors,accent===turquoise&&side==='s');
      for(const a of sides){
        const hinge=at+a*(width*.5+.25);
        g.own(wall.get(hinge,2.2),()=>{
          wall.bx(hinge,2.17,.234,.63,.194,.374,alabaster,'block');
          wall.bx(hinge,2.313,.261,.51,.139,.383,accent,'paint');
        });
      }
    }
    if(side!==stair&&len>=10&&rows>=5){
      const at=-(len*.5-2.51),top=high-1.52;
      const cloth=accent===turquoise?'rugRed':'rugBlue';
      const anchor=wall.get(at,top);
      if(anchor&&!anchor.dead)g.own(anchor,()=>{
        wall.bx(at,top,.541,2.9,.156,1.04,walnut,'wood');
        for(const a of sides){
          g.bar(wall.p(at+a*1.13,top-.754,.237),wall.p(at+a*1.13,top,1.019),.136,wood,'wood');
          wall.bx(at+a*1.284,top+.416,1,.111,.84,.107,wood,'wood');
        }
        wall.bx(at,top+.767,1,2.73,.11,.131,walnut,'wood');
        placard(g,'jali',...wall.p(at,top+.363,1.025),2.59,.65,side);
        placard(g,cloth,...wall.p(at+.328,top+.156,1.077),.979,1.231,side);
        for(let i=0;i<8;i++)wall.bx(at-.11+i*.126,top-.482,1.082,.019,.138,.017,0xc6a97c,'paint');
      });
    }
  }
  const nx=Math.ceil(w/2),nz=Math.ceil(d/2),wx=(w+.42)/nx,dz=(d+.42)/nz;
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const px=x+wx*(i-(nx-1)*.5),pz=z+dz*(j-(nz-1)*.5);
    const b=physics.add(px,high-.121,pz,wx,.242,dz,'concrete',128);
    const dist=a=>Math.hypot((a.x0+a.x1)*.5-px,(a.z0+a.z1)*.5-pz);
    const nearest=Math.min(...caps.map(dist));
    support(frame,b,caps.filter(a=>dist(a)<nearest+.873));roof.push(b);
    g.own(b,()=>{
      g.box(px,high-.121,pz,wx,.242,dz,0xe7cb9e,'pavers');
      if(j%2===0)g.box(px,high-.31,pz,wx,.134,.18,wood,'wood');
      for(const a of sides){
        const edge=(e,xx,zz,dx,dd)=>{
          if(e===stair)return;
          g.box(xx,high+.168,zz,dx,.336,dd,biscuit,'block');
          if(battlements)g.box(xx,high+.547,zz,Math.min(dx,.81),.476,Math.min(dd,.81),tone,'render');
          else g.box(xx,high+.353,zz,dx,.101,dd,0xa5683b,'block');
        };
        if(j===(a>0?nz-1:0))edge(a>0?'s':'n',px,pz+a*(dz*.5-.132),wx,.32);
        if(i===(a>0?nx-1:0))edge(a>0?'e':'w',px+a*(wx*.5-.132),pz,.32,dz);
      }
    });
  }
  if(stair)landing(ctx,x,z,w,d,high,stair,frame,caps);
  if(minaret)dome(ctx,x,z,high,Math.min(w,d)*.372,0x41918b,frame,roof);
  return {high,frame,roof};
}
function palm(ctx,x,z,h,collision=true){
  const {g,rng,physics}=ctx;
  const core=collision?physics.add(x,h*.451,z,.53,h*.902,.53,'wood',94):null;
  g.own(core,()=>{
    const bend=(rng()-.5)*1.37,tilt=(rng()-.5)*.72;
    const p=f=>[x+f*f*bend,f*h,z+f*f*tilt];
    const n=collision?13:5;
    const rings=Array.from({length:n+1},(_,j)=>{
      const t=j/n,[u,y,v]=p(t);
      return Array.from({length:9},(_,i)=>{
        const a=i*TAU/9,r=(.186+(1-t)*.094)*(1+.047*Math.sin(a*3+t*.84));
        return [u+Math.sin(a)*r,y,v+Math.cos(a)*r];
      });
    });
    if(core)physics.hull?.(rings,'wood',0,core);
    for(let j=0;j<n;j++)for(let k=0;k<9;k++){
      const i=(k+1)%9,a=rings[j],b=rings[j+1];
      g.face('wood',j%2?0xb89e77:0x9a825e,a[k],a[i],b[i],b[k],null,[.57,.61,1,.9]);
    }
    const leaves=collision?17:11;
    for(let i=0;i<leaves;i++){
      const a=i*2.4;
      const rise=.92+rng()*1.41,reach=(.242+rng()*.231)*h;
      const dip=.86+rng()*2.23;
      const fan=(.61+.13*Math.sin(i*5.37))*(collision?1:.84);
      const color=tint(i%4?0x889648:0xb19949,.8+rng()*.45);
      palmFrond(ctx,p(1-i*.0033),a,reach,rise,-dip+i%4*.64,fan,color,collision?13:7);
    }
    if(collision){
      g.card('contact',x,.015,z,2,2,'u',0,0x604d31,'grime');
      plant(ctx,'scrub',x,0,z,.93,1.57,x*.46+z,0xd2c581);
    }
  });
}
function urn(ctx,x,z,h=1.18,c=clay) {
  const {g,physics}=ctx,r=h*.344;
  const b=physics.add(x,h*.493,z,r*1.59,h*.986,r*1.59,'concrete',24);
  g.own(b,()=>{
    const row=[[.0,.48],[.08,.71],[.46,1],[.66,.91],[.81,.51],[.93,.39],[.95,.45],[1,.45]];
    for(let i=0;i<row.length-1;i++) {
      const [y,r0]=row[i],[v,r1]=row[i+1];
      g.pipe([x,h*y,z],[x,h*v,z],r*r0,i===3?0xcfac67:c,'render',11,false,r*r1);
    }
    g.disc(x,h*.942,z,r*.398,.018,0x473425,'paint',11);
    g.card('contact',x,.012,z,r*3,r*3,'u',0,0x6e503f,'grime');
  });
}

function bazaar(ctx,x,z,w,rot=0,clr=turquoise){
  const {g,physics,rng}=ctx;
  const {p,dims}=facade(x,z,rot?'w':'s');
  const b=physics.add(x,.574,z,...dims(w,1.148,1.43),'wood',63);
  yardPart(ctx,'kiosk',{x,z,b,rot,wid:w,col:clr});
  g.own(b,()=>{
    g.box(...p(0,.53,0),...dims(w,1.06,1.41),0xd09d68,'wood');
    g.box(...p(0,1.12,0),...dims(w+.17,.164,1.57),walnut,'wood');
    for(const a of sides) {
      for(const s of sides)g.box(...p(a*(w*.5-.098),1.53,s*.63),.122,3.06,.127,wood,'wood');
      g.box(...p(0,2.923,a*.63),...dims(w+.18,.155,.14),walnut,'wood');
    }
    const n=9;
    for(let j=0;j<n;j++){
      const u=(j/n-.5)*(w+.46),t=u+(w+.46)/n;
      const col=j%2===0?clr:alabaster;
      const strip=(u,q)=>p(u,2.747+.681*Math.sin(q*Math.PI),-1.17+2.34*q);
      for(let k=0;k<5;k++){
        const a=k/5,z=a+.2;
        g.face('fabric',col,strip(u,a),strip(u,z),strip(t,z),strip(t,a));
      }
      g.face('fabric',col,p(u,2.52,1.17),p(t,2.48,1.17),strip(t,1),strip(u,1));
    }
    placard(g,clr===turquoise?'rugBlue':'rugRed',...p(0,.56,.715),2.66,.98,rot?'w':'s');
    for(let j=-1;j<=1;j++){
      g.box(...p(j*w*.273,1.285,0),...dims(w*.239,.15,.81),0xc3955e,'wood');
      for(let i=0;i<8;i++)g.disc(...p(j*w*.273+(rng()-.5)*.57,1.428+rng()*.09,(rng()-.5)*.49),.131,.183,[0xcb5126,0xbfa749,0x849840][j+1],'paint',6,.064);
    }
  });
}

function awning(ctx,x,z,w,d,y,col){
  const {g,rng}=ctx;
  const point=(a,b)=>[x+(a-.5)*w,y+Math.sin(a*Math.PI)*(-.74-.13*Math.sin(b*TAU))+.18*Math.sin(b*TAU*2)+.28*b,z+(b-.5)*d];
  const n=8,m=6;
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    const a=i/n,b=(i+1)/n,p=j/m,q=(j+1)/m;
    const color=tint(j%5===0?0xe4bc77:col,.92+.11*rng());
    g.face('fabric',color,point(a,p),point(a,q),point(b,q),point(b,p));
    if(j===0||j===m-1){
      const edge=j===0?p:q,u=point(a,edge),v=point(b,edge);
      g.bar(u,v,.047,walnut,'wood',.041);
      const low=(pos,i)=>[pos[0],pos[1]-.192-.034*Math.sin(i*5.74),pos[2]+(j===0?-1:1)*.067];
      const e=low(u,i),f=low(v,i+1);
      g.face('fabric',tint(col,i%2===0?.88:1.13),u,v,f,e);
      g.bar(e,f,.029,0xd8af7c,'wood');
    }else if(j%2===0)g.bar(point(a,p),point(b,p),.033,tint(col,.43),'paint');
  }
  for(const a of [0,1])for(const b of [0,1]){
    const p=point(a,b),q=[p[0],0,p[2]];
    ctx.physics.add(p[0],p[1]*.5,p[2],.124,p[1],.124,'wood');
    g.bar(q,p,.124,walnut,'wood');
    for(const v of [p[1]-.113,p[1]-.316,.18])g.disc(p[0],v,p[2],.104,.099,brass,'metal',6);
    g.bar([p[0],p[1]-.69,p[2]],point(a===0?.068:.932,b),.06,walnut,'wood');
    g.cable(p,point(1-a,b),.613,.023,0x5f4734,7);
  }
}

function portico(ctx,x,z,len,apertures,h,decor=true,parapet=true){
  const {g}=ctx;
  const w=panelWall(ctx,{x,z,len,rows:h,rise:1,th:.86,key:'block',color:0xf6dfbc,doors:apertures,
    decorate:({u,y,cw,j,i,bx})=>{
      if(j===h-1){
        bx(u,y+.323,0,cw,.27,1.08,0xf5dcb1,'render');
        bx(u,y+.506,0,cw,.127,1.21,alabaster,'block');
          if(parapet&&i%2===0)bx(u,y+.831,0,.773,.573,.763,sandstone,'block');
      }
      if(j===0)bx(u,.263,0,cw,.526,.998,0xb89c6c,'block');
    }});
  for(const [at,width,rows] of apertures){
    const anchors=w.grid[rows]?.filter((a,i)=>a&&Math.abs(i+.5-len*.5-at)<width*.5+1)||[];
    arch(ctx,w.frame,w.p,w.dims,at,width,rows,.86,anchors,decor);
    const spring=rows-Math.min(rows*.478,width*.47);
    for(const a of sides) {
      const jamb=at+a*(width*.5+.27);
      for(let j=0;j<Math.ceil(spring);j++){
        const dy=Math.min(1,spring-j);
        g.own(w.get(jamb,j+.12),()=>{
          w.bx(jamb,j+dy*.5,0,.557,dy-.008,.984,j%2?0xedd4a5:0xd8aa72,'block');
          for(const s of sides)w.bx(jamb,j+dy*.5,s*.521,.118,dy-.034,.056,turquoise,'paint');
        });
      }
      g.own(w.get(jamb,spring-.062),()=>{
        w.bx(jamb,spring-.075,0,.858,.239,1.178,0xe0b67f,'render');
        w.bx(jamb,spring+.079,0,.911,.087,1.22,brass,'metal');
      });
      g.own(w.get(jamb,.51),()=>{
        w.bx(jamb,.262,0,.779,.527,1.163,0xc39c6b,'block');
        w.bx(jamb,.531,0,.83,.097,1.221,0xeace9d,'render');
      });
    }
  }
  if(decor){
    for(let i=0;i<w.cap.length;i++){
      const q=w.cap[i],u=i+.5-len*.5;
      g.own(q,()=>placard(g,'mosaic',...w.p(u,h-.41,.449),1,.259));
    }
  }
  yardPart(ctx,'arcade',{x,z,len,height:h,wall:w,openings:apertures});
  return w;
}
function fountain(ctx,x,z,r=2.5) {
  const {g,physics}=ctx;
  const b=physics.add(x,.41,z,1.58*r,.821,r*1.58,'concrete',210);
  physics.lathe(b,x,z,[[0,r],[.284,r],[.284,r*.947],[.653,r*.947],[.653,r*.986],
    [.816,r*.986],[.816,r*.858],[.8425,r*.858]],12);
  g.own(b,()=>{
    g.disc(x,.142,z,r,.284,0xf2dfb8,'block',12);
    g.disc(x,.481,z,r*.947,.518,alabaster,'render',12);
    g.disc(x,.735,z,r*.986,.163,0xf6dda8,'block',12);
    g.disc(x,.824,z,r*.858,.037,0x347b81,'paint',12);
    for(let i=0;i<12;i++){
      const a=TAU*i/12,dx=Math.sin(a),dz=Math.cos(a);
      placard(g,'mosaic',x+dx*.921*r,.477,z+dz*.921*r,.481*r,.37,[dx,0,dz]);
    }
  });
  const finial=physics.add(x,1.341,z,r*.573,1.067,r*.57,'concrete',76);
  physics.lathe(finial,x,z,[[.787,r*.218],[1.205,r*.146],[1.592,r*.427],
    [1.592,r*.464],[1.718,r*.464],[1.718,.212],[1.98,.096]],12);
  b.above=finial;
  g.own(finial,()=>{
    g.disc(x,1.013,z,r*.218,.452,0xe5c191,'block',12,r*.146);
    g.disc(x,1.416,z,r*.149,.421,0xe3c99e,'render',12,r*.427);
    g.disc(x,1.655,z,r*.464,.126,0x367780,'paint',12);
    g.disc(x,1.819,z,.217,.322,brass,'metal',10,.096);
    for(let j=0;j<6;j++){
      const a=j*TAU/6;
      let prev;
      for(let k=0;k<=6;k++){
        const t=k/6,d=r*(.407+t*.241),p=[x+Math.sin(a)*d,1.659-.828*t*t,z+Math.cos(a)*d];
        if(k)g.bar(prev,p,.025,0x9ad6dc,'glass');prev=p;
      }
    }
  });
}
function flags(ctx,a,b,n=14) {
  const {g,rng}=ctx;
  const at=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-2.74*t*(1-t),a[2]+(b[2]-a[2])*t];
  g.cable(a,b,.685,.023,0x4a3722,16);
  for(let i=1;i<n;i++){
    const u=i/n,top=at(u),tip=[top[0]+.22,top[1]-.44-rng()*.39,top[2]+.17];
    g.face('fabric',[turquoise,alabaster,rust,brass,blue][i%5],at(u-.024),at(u+.024),tip);
  }
}
export function amberFort(ctx) {
  const {g,rng}=ctx;
  // The opening is not a straight line of fire. Each team has two low
  // bypasses before the broad central stairs and the vaulted high road.
  const gate=portico(ctx,0,36,22,[[-7,4,4],[2,6,5]],7,true);
  g.own(gate.get(2,6.21),()=>{
    g.box(2,5.94,36.611,4.68,1.026,.183,walnut,'wood');
    g.box(2,6.524,36.711,4.95,.128,.579,wood,'wood');
    placard(g,'compound',2,5.941,36.719,4.45,.921);
    for(let i=0;i<7;i++)g.bar([.029+i*.66,6.49,36.65],[.029+i*.66,6.36,37.23],.122,walnut,'wood');
    g.box(2,6.51,37.13,4.93,.134,.839,0xb67144,'render');
  });
  for(const [at,dye] of [[-2.87,'rugBlue'],[7.41,'rugRed']]){
    g.own(gate.get(at,5.64),()=>{
      g.box(at,5.213,36.84,2.241,.16,.21,wood,'wood');
      for(const side of sides)g.box(at+side*.738,5.27,36.57,.137,.117,.817,walnut,'wood');
      placard(g,dye,at,3.697,36.831,1.827,2.98);
      for(let i=0;i<17;i++)g.box(at-.82+i*.102,2.146,36.84,.027,.209,.029,i%2?biscuit:rust,'paint');
    });
    for(const dir of sides){
      const t=at+dir*1.28;
      g.own(gate.get(t,2.34),()=>{
        g.bar([t,2.67,36.41],[t,2.93,36.94],.08,walnut,'wood');
        g.disc(t,2.717,36.939,.022,.5,walnut,'metal',6);
        g.disc(t,2.34,36.938,.147,.361,0xffb659,'light',7);
        g.disc(t,2.59,36.938,.204,.162,brass,'metal',7,.046);
        g.disc(t,2.117,36.938,.062,.154,brass,'metal',7,.179);
      });
    }
  }
  portico(ctx,-34,1,20,[[-4,4,4],[4,4,4]],5,false);
  portico(ctx,37,1,12,[[0,6,4]],5,true);
  portico(ctx,0,-39,22,[[-5,4,4],[5,4,4]],5,false);
  portico(ctx,0,-1,22,[[-7,4,4],[0,4,4],[7,4,4]],5,true,false);
  walkway(ctx,{x:0,z:-1,length:22,width:3.13,level:5.24,color:alabaster,old:true,legs:[-10.47,-3.51,3.51,10.47],foot:.47,rails:true});
  // Stair approaches run alongside, leaving the gates clear underneath.
  for(const s of sides){
    const x=11.88*s,z=-1;
    ctx.solid(x,2.62,z,2.17,5.24,3.14,0xeacfa4,'block',203,'concrete');
    runSteps(ctx,x,z+s*1.57,s>0?'s':'n',5.24,9.51,2.28,'block');
  }
  riad(ctx,{x:-43,z:32,w:16,d:14,rows:6,doors:{s:[[0,4,4]],n:[[1,4,4]],e:[[0,4,3]]},stair:'w',tone:0xe6bd82,accent:blue});
  riad(ctx,{x:-19,z:22,w:12,d:14,rows:5,doors:{s:[[1,4,4]],n:[[-2,4,4]],w:[[0,4,4]]},stair:null,tone:alabaster,accent:rust,battlements:false});
  riad(ctx,{x:27,z:28,w:14,d:14,rows:6,doors:{w:[[0,4,4]],s:[[1,4,4]],n:[[0,4,4]]},stair:'e',tone:0xedc899});
  riad(ctx,{x:48,z:17,w:12,d:16,rows:5,doors:{s:[[1,4,4]],n:[[-2,4,4]],e:[[0,4,3]]},stair:null,accent:rust});
  riad(ctx,{x:24,z:10,w:12,d:10,rows:5,doors:{s:[[0,4,4]],n:[[0,4,4]]},stair:null,battlements:false,tone:0xe5ba88});
  riad(ctx,{x:-45,z:-13,w:12,d:16,rows:6,doors:{s:[[0,4,4]],n:[[0,4,4]],e:[[0,4,4]]},stair:'w',tone:0xd3a46d,accent:rust});
  riad(ctx,{x:-17,z:-14,w:8,d:16,rows:5,doors:{s:[[0,4,4]],n:[[-1,4,4]],e:[[0,4,4]],w:[[-2,4,4]]},stair:null,tone:0xf2d8a5});
  riad(ctx,{x:-32,z:-34,w:20,d:12,rows:7,doors:{s:[[0,6,5]],n:[[0,4,4]],w:[[0,4,4]]},stair:'e',tone:0xedc995,accent:turquoise,minaret:true});
  riad(ctx,{x:18,z:-13,w:10,d:16,rows:6,doors:{n:[[0,4,4]],s:[[0,4,4]],w:[[0,4,4]],e:[[0,4,4]]},stair:null,tone:0xf8d7a3,accent:rust});
  riad(ctx,{x:47,z:-15,w:12,d:16,rows:5,doors:{s:[[0,4,4]],n:[[0,4,4]],w:[[0,4,3]]},stair:'e',tone:0xe2b981});
  riad(ctx,{x:31,z:-31,w:18,d:12,rows:6,doors:{s:[[0,4,4]],n:[[0,4,4]],e:[[0,4,4]]},stair:'w',tone:alabaster,accent:blue});
  riad(ctx,{x:0,z:-24,w:14,d:14,rows:8,doors:{s:[[0,4,5]],e:[[1,4,4]],w:[[0,4,4]],n:[[0,4,4]]},stair:null,tone:0xf9dfb4,minaret:true});
  for(const [x,z,h,w] of [[-14,35,12.17,4.8],[13,35,10.91,4.1],[-47,-32,16.79,5.83],[12,-24,19.1,4.23],[42,-34,12.9,4.18],[-32,9,9.74,4.18],[-13,-39,9.3,4.76],[14,-39,10.66,4.57]])windtower(ctx,x,z,h,w);
  fountain(ctx,-2.47,24.12,2.57);fountain(ctx,31,-5.1,2.05);
  bazaar(ctx,9,15,4.4,0,rust);bazaar(ctx,-7,6.8,4.41,1,turquoise);
  bazaar(ctx,-29,17,4.75,0,0xba8543);bazaar(ctx,-25,-21,4.25,1,blue);
  bazaar(ctx,37,-9,4.32,1,rust);bazaar(ctx,29,17,4.5,0,blue);
  awning(ctx,-31,14,8.9,7.42,4.83,0xbe7436);awning(ctx,35,-12.5,8.37,6.3,4.94,0x397f79);
  awning(ctx,4.16,13.64,8.46,7.72,5.26,0xc98c4d);
  flags(ctx,[-13,7.8,36.9],[13,8.03,37.11],19);
  flags(ctx,[-12.6,6.1,22.2],[15,6.71,19.4],21);
  flags(ctx,[-26,5.86,-28],[-20,5.03,-6],16);
  flags(ctx,[21,5.78,-21.8],[41.3,6.4,-19.4],14);
  for(const [x,z,len,axis,h] of [[-3.1,42,5,0,1],[10.85,41,6,0,1],[-26,42,9,0,2],[-34,47,9,0,2],[18,20,6,0,2],
    [6,29,6,1,2],[-7.44,17,6,1,2],[-4,-11,8,0,2],[39,26,8,1,2],[-20,-4,7,0,1],[-31,-10,6,0,1],
    [-34,-20,5,1,2],[-36,-26,5,0,1],[29,-19,8,0,2],[36,-17,6,1,1],[-10,-18,5,1,2],
    [-46,-46,8,0,2],[31,-44,9,0,2],[17,-45,6,0,2],[-3,-45,8,0,2],[3,-34,8,1,1],[-44,4,8,1,2],[51,37,8,0,2]]){
    panelWall(ctx,{x,z,len,rows:h,rise:1.09,side:axis?'w':'s',key:'block',th:.49,color:0xefcb96,hp:83,decorate:({bx,u,j,y})=>{
      if(j===h-1)bx(u,y+.51,0,1,.163,.64,alabaster,'render');
    }});
  }
  yardCover(ctx,{stacks:[[-4,38,2,1,1],[15,39,2,1,2],[-28,30,2,1,2],[39,15,1,2,2],[4,20,2,1,2],[-18,18,1,1,2],[-35,6,2,1,1],
    [-24,-11,2,1,2],[-34,-14,1,2,2],[-27,-24,2,1,1],[27,-8,1,2,2],[33,-17,1,2,1],[22,-24,1,1,2],
    [11,-29,2,1,2],[-15,-31,2,2,1],[-45,-24,1,2,2],[21,-41,2,1,2],[-26,-44,1,2,1],[1,-18,1,1,2],[24,25,2,1,1],[-37,34,1,2,2]]});
  for(const [x,z] of [[-16,47],[16,47],[-23,32],[-33,27],[-40,7],[32,20],[43,6],[-9,12],[9,8],[-35,-6],[-37,-23],[34,-22],[26,-4],[11,-32],[-26,-49],[28,-48],[-52,-42],[51,33]]){
    palm(ctx,x,z,6.9+4.4*rng());urn(ctx,x+.76,z+.44,.83+rng()*.51);urn(ctx,x-.43,z+.713,.66+rng()*.48,0xab723e);
  }
  for(const a of sides) {
    fence(ctx,[-64,64.68*a],[64,64.68*a],5.4,true);
    fence(ctx,[64.68*a,-64],[64.68*a,64],4.51,true);
    for(let j=0;j<10;j++) {
      const u=-56+12*j,h=5.2+rng()*7.4;
      const c=tint(biscuit,.78+rng()*.32);
      g.box(u,h*.5,72*a,10.1,h,10.1,c,'block');
      g.box(73*a,h*.41,u,11.5,h*.82,10.7,c,'render');
      if(j%4===0)windtower(ctx,u,77*a,h+5.41,4.11,sandstone,true);
      if(j%4===1)dome(ctx,73*a,u,h*.82,3.26,j%2?turquoise:brass,null,null,false);
      if(j%2===0)palm(ctx,u+2,66*a,11.1+rng()*3.6,false);
    }
  }
  dressYard(ctx,1);
}
export function fortDetails(ctx,q){
  dressYard(ctx,q);
  const {g,rng}=ctx;
  if(q===2){
    for(const [x,z] of [[-11,40],[8,32],[-29,18],[9,15],[-27,-19],[37,-7],[24,-4],[14,-33],[35,22],[-18,-41]]){
      g.card('cracks',x,.019,z,3.1,2.28,'u',rng()*TAU,0x957046,'grime');
      g.card('stain',x+.33,.016,z+.34,2.23,1.8,'u',rng()*TAU,0x997144,'grime');
    }
  }
  if(q===3)for(const [x,z] of [[-52,19],[-26,46],[-51,50],[52,-39],[55,-1],[17,43],[-21,-48]]){
    g.card('shrub',x,.73,z,1.97,1.51,'s',0,0xb1aa64,'grass');g.card('shrub',x,.663,z,1.77,1.44,'w',0,0xc3ae74,'grass');
  }
  if(q===5)for(let i=0;i<730;i++){
    const x=rng()*116-58,z=rng()*116-58;
    if(ctx.physics.floor(x,z,10,.224)>.18||ctx.interior.some(([l,t,r,b])=>x>l&&x<r&&z>t&&z<b))continue;
    const w=.028+rng()*.093;
    g.disc(x,w*.17,z,w,w*.41,0xcfaf7b,'block',5,w*.67);
    if(i%5===1)g.card('grass0',x,w*1.57,z,w*4.76,w*3.73,'s',0,0xd6a75e,'grass');
  }
}

