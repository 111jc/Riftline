// Removable high-detail layers share the exact support ownership of the base
// geometry. A duct vanishes with its wall segment, even if the user raises
// visual quality after destroying that segment.
import {facade,navy,steel,rust,orange,yellow,ivory,black,silver,teal} from './field-buildings.js';
import {tint,TAU,clamp} from './field-mesh.js';
import {rail} from './field-machinery.js';

const dark=0x2f3c3c,galv=0x849189,oxy=0x8e471e,weathered=0xb0a489;
function byWall(ctx,visitor) {
  for(const wing of ctx.detailInfo.buildings) {
    const {x,z,w,d,rows,group}=wing;
    const sides=[['s',x,z+d*.5,w],['n',x,z-d*.5,w],['e',x+w*.5,z,d],['w',x-w*.5,z,d]];
    for(let i=0;i<4;i++){
      const [side,cx,cz,length]=sides[i],grid=group.walls[i],{p,dims}=facade(cx,cz,side);
      const {box,bar,card,pipe}=ctx.g;
      const bx=(u,y,f,w,h,d,c,k='metal')=>box(...p(u,y,f),...dims(w,h,d),c,k);
      const cap=(u,y,f,w,h,c,k)=>card(c,...p(u,y,f),w,h,side,0,0xffffff,k);
      const tube=(a,b,r,c,k='metal',n=7)=>pipe(p(...a),p(...b),r,c,k,n,false);
      const at=(u,y)=>grid[clamp(Math.floor(y/1.03),0,rows-1)]?.[clamp(Math.floor(u+length*.5),0,Math.round(length)-1)];
      const hook=(u,y,fn)=>{
        const piece=at(u,y);
        if(piece&&!piece.dead)ctx.g.own(piece,()=>fn(piece));
      };
      visitor({wing,i,side,cx,cz,length,grid,p,dims,bx,cap,tube,at,hook});
    }
  }
}

export function upgrades(ctx){
  const {g,id,rng}=ctx;
  const {box,disc,pipe,bar,card,own,cable}=g;
  byWall(ctx,({wing,i,side,length,grid,p,dims,bx,cap,at,hook,tube})=>{
    const {rows,num,accent,doors,stair}=wing;
    const height=rows*1.03;
    // Per-building pipe routes, roof flashing and suspended utility trunking.
    const outer=side==='s'||(i===2&&stair!=='e');
    const seed=Number(num)*2+i+(id?3:0);
    const pipeColor=seed%4===0?rust:seed%4===1?teal:seed%4===2?0xd6bb71:silver;
    if(outer||seed%3===0){
      const y0=height-1.16;
      const up=height>=5.1&&i%3===0;
      for(let j=0;j<length;j+=2) {
        const u=-length*.5+j+1;
        const span=j+2>length?1:2;
        const mountY=y0-(up?.19:.05);
        if((doors[side]||[]).some(([t,w,h=3])=>Math.abs(t-u)<w*.5+1.2&&h*1.03+.36>=mountY))continue;
        hook(u-.05,mountY,b=>{
          if(b.kind==='glass')return;
          bx(u,mountY,.317,span,.088,.146,dark,'paint');
          bx(u,mountY+.08,.308,span,.047,.093,galv,'paint');
          if(j%4===0)bx(u-.6,mountY,.266,.09,.26,.238,steel,'paint');
        });
      }
    }
    const pos=(seed%2?1:-1)*(length*.5-1.53);
    if(outer&&side!==stair){
      for(let j=0;j<rows;j++){
        const v=j*1.03;
        hook(pos,v+.31,()=>{
          const from=j===0?.21:v,to=j===rows-1?height+.21:v+1.03;
          tube([pos,from,.33],[pos,to,.33],.078,pipeColor);
          tube([pos+.156,from,.278],[pos+.156,to,.278],.034,silver,'paint',5);
          bx(pos+.027,v+.51,.241,.27,.047,.167,navy,'paint');
          if(j%2===0)tube([pos,v+.454,.33],[pos,v+.535,.33],.093,0x373937,'paint');
        });
      }
      hook(pos,height-.4,()=>{
        bx(pos,height+.134,.234,.32,.239,.31,steel);
        bar(p(pos,height+.16,.2),p(pos+.02,height+.33,-.43),.116,pipeColor);
      });
      hook(pos,.27,()=>{
        tube([pos,.257,.33],[pos,.12,.544],.086,steel,'metal',7);
        bx(pos,.016,.69,.414,.031,.52,navy,'paint');
        card('drain',...p(pos,.039,.68),.37,.46,'u',i===0?0:Math.PI*.5);
      });
    }
    // Rooftop and wall-mounted air handlers. Only place them on solid bays.
    if(outer||seed%5===0){
      const u=(seed%2?-1:1)*(length*.5-1.39),y=height-1.63;
      hook(u,y,b=>{
        if(b.kind==='glass'||side===stair)return;
        bx(u,y,.393,1.52,.88,.451,0xbdbcb0);
        bx(u,y+.438,.407,1.603,.067,.493,0xcccabb);
        bx(u,y-.45,.426,1.59,.089,.558,dark,'paint');
        cap(u-.234,y,.624,.793,.792,'fan');
        cap(u+.473,y-.063,.628,.39,.55,'vent');
        cap(u+.46,y+.296,.63,.355,.114,'serial');
        for(const s of [-1,1]){
          bx(u+s*.626,y-.55,.402,.067,.142,.574,galv,'paint');
          bar(p(u+s*.621,y-.861,.17),p(u+s*.621,y-.569,.61),.043,steel,'paint');
          cap(u+s*.461,y-.867,.168,.72,.715,'stain','grime');
        }
        cable(p(u+.72,y-.21,.42),p(u+.98,y-.45,.194),.35,.019,black,6);
        tube([u+.56,y-.47,.32],[u+.62,y-.85,.32],.027,galv,'paint',5);
      });
    }
    // Reinforced roller door valances and independently attached guide posts.
    for(const [t,w,n=3] of doors[side]||[]){
      const top=n*1.03;
      if(outer)hook(t,top+.04,()=>{
        const span=Math.ceil(w/2)*2;
        tube([t-span*.5,top-.137,.073],[t+span*.5,top-.137,.073],.17,steel,'metal',10);
        for(let k=0;k<3;k++)bx(t,top-.19-.055*k,.149,span,.031,.057,k===2?navy:galv,'paint');
        for(const s of [-1,1])bx(t+s*(span*.5+.057),top-.128,.113,.192,.425,.37,navy);
      });
      if(!outer)continue;
      for(const s of [-1,1]){
        const edge=t+s*Math.ceil(w*.5);
        for(let r=0;r<n;r++) {
          hook(edge+s*.16,(r+.52)*1.03,()=>{
            bx(edge+s*.05,r*1.03+.515,-.03,.12,1.029,.43,steel,'paint');
            bx(edge+s*.116,r*1.03+.515,.151,.169,1.029,.09,tint(accent,.83),'paint');
            for(let j=0;j<2;j++)bx(edge+s*.032,r*1.03+.24+j*.56,.244,.033,.033,.024,galv,'paint');
          });
        }
      }
      const control=t+Math.ceil(w*.5)+.53;
      hook(control,1.23,b=>{
        if(b.kind==='glass')return;
        bx(control,1.32,.267,.337,.531,.177,0xaf9e6c);
        bx(control,1.32,.366,.299,.496,.043,black,'paint');
        bx(control,1.43,.395,.178,.143,.018,0x709182,'light');
        for(const a of [-1,1])bx(control+a*.061,1.209,.406,.072,.066,.024,a>0?0xc92b13:0x50b77e,'light');
        tube([control,1.055,.255],[control,.648,.252],.022,dark,'paint',5);
        tube([control,.651,.252],[control-.117,.584,.169],.022,dark,'paint',5);
      });
    }
    if(stair===side)return;
    const horizontal=i<2;
    if((outer||side==='n'&&rows>4)&&length>=10){
      // Cap seam and protruding rectangular beams tied to individual wall bays.
      for(let j=0;j<length;j+=4){
        const u=-length*.5+j+.19;
        hook(u,height-.4,()=>{
          bx(u,height-.416,.196,.064,.774,.116,tint(accent,.8),'paint');
          bx(u,height-.078,.425,.11,.113,.467,dark,'paint');
        });
      }
    }
  });
  for(const {x,z,w,d,rows,num,group,accent} of ctx.detailInfo.buildings){
    const floor=rows*1.03+.26;
    // Asymmetric industrial skylights and turbine extraction caps. A small
    // profile keeps the rooftop traversal and the stair landing unobstructed.
    const n=Math.ceil(d/2.12);
    for(let j=0;j<group.slabs.length;j++){
      const slab=group.slabs[j];
      if(slab.above||slab.dead)continue;
      const centerX=(slab.x0+slab.x1)*.5,centerZ=(slab.z0+slab.z1)*.5;
      const step=j%n,col=Math.floor(j/n);
      if(step===n-2&&col===1&&num!=='03') {
        own(slab,()=>{
          box(centerX,floor+.124,centerZ,1.58,.248,1.52,navy);
          disc(centerX,floor+.327,centerZ,.69,.259,0x7d8583,'metal',12);
          disc(centerX,floor+.522,centerZ,.79,.132,galv,'paint',12);
          card('fan',centerX,floor+.605,centerZ,1.125,1.125,'u');
          for(let k=0;k<12;k++){
            const a=k*TAU/12;
            box(centerX+Math.sin(a)*.691,floor+.342,centerZ+Math.cos(a)*.691,.087,.292,.065,dark,'paint',a);
          }
        });
      }
      if(step===2&&col>1&&col<Math.ceil(w/2.12)-2&&num!=='03'){
        own(slab,()=>{
          const dx=slab.x1-slab.x0;
          box(centerX,floor+.104,centerZ,dx,.211,1.199,steel);
          for(let s of [-1,1])box(centerX+s*dx*.223,floor+.23,centerZ,.42*dx,.047,.924,0x4f6673,'paint');
          box(centerX,floor+.276,centerZ,.065,.089,1.06,galv,'paint');
        });
      }
    }
  }
}

// Detail on transport equipment. The primary collision box is shared with
// each set of locking bars, serial plates, fasteners and loose hardware.
export function fittings(ctx) {
  const {g,rng,id}=ctx;
  const {own,box,disc,bar,pipe,card,cable}=g;
  for(const {x,z,h,len,axis,piece} of ctx.detailInfo.barriers){
    const at=(u,y,f)=>axis?[x+f,y,z+u]:[x+u,y,z+f];
    const dims=(w,h,d)=>axis?[d,h,w]:[w,h,d];
    own(piece,()=>{
      for(const s of [-1,1]) {
        const u=s*len*.351;
        const dir=axis?s>0?'e':'w':s>0?'s':'n';
        box(...at(u,h+.07,0),...dims(.223,.043,.093),steel,'paint');
        box(...at(s*len*.249,.182,0),...dims(.343,.148,.644),0x43403a,'paint');
        for(let j=0;j<3;j++) {
          const t=(rng()-.5)*(len-.28);
          card('cracks',...at(t,.44,s*.195),.32+rng()*.39,.29,dir,rng()*TAU,0xa98f6a,'grime');
          box(...at(t,.275,s*.322),...dims(.045+rng()*.179,.042,.031),0x938571,'concrete',rng()*.52);
        }
        for(let k of [-1,1])box(...at(k*(len*.5-.098),h*.76,s*.205),.046,.051,.029,0x717670,'paint');
        card('stain',...at(0,.368,s*.201),len,.23,dir,0,0x977245,'grime');
      }
      card('contact',x,.015,z,len*1.28,1.13,'u',axis?Math.PI*.5:0,0x837553,'grime');
    });
  }
  for(const {x,z,w,h,axis,color,base,len,piece} of ctx.detailInfo.containers){
    const pt=(u,v,a)=>[x+(axis?a:u),base+v,z+(axis?-u:a)];
    const dims=(u,v,a)=>axis?[a,v,u]:[u,v,a];
    const bx=(u,v,a,l,b,d,col,k='metal')=>box(...pt(u,v,a),...dims(l,b,d),col,k);
    own(piece,()=>{
      for(const s of [-1,1]){
        const dir=axis?s>0?'n':'s':s>0?'e':'w';
        const side=axis?s>0?'e':'w':s>0?'s':'n';
        for(const u of [-.96,.96])for(const a of [-1,1]){
          const y=u>0?h-.104:.104;
          bx(s*(len*.5-.104),y,a*(w*.5-.095),.241,.201,.212,tint(color,.68));
          bx(s*(len*.5+.019),y,a*(w*.5-.095),.016,.074,.11,black,'paint');
          bx(s*(len*.5-.104),y,a*(w*.5+.019),.114,.083,.014,black,'paint');
        }
        for(const a of [-.91,-.3,.3,.91]){
          for(const y of [.21,1.29,h-.195])bx(s*(len*.5+.027),y,a,.072,.134,.118,steel,'paint');
          bx(s*(len*.5+.056),.769,a+.14,.079,.157,.082,galv,'paint');
        }
        const drag=Math.sign(s)*(1+rng()*.76);
        card('stain',...pt(drag,h-.576,s*(w*.5+.012)),1.24,.96,side,0,0x967863,'grime');
        card('stain',...pt(-drag,.337,s*(w*.5+.018)),1.87,.58,side,Math.PI,0x756445,'grime');
        card('serial',...pt(s*(len*.5+.077),1.83,-.596),.84,.33,dir);
        card('freight',...pt(s*(len*.5+.076),1.31,-.62),.31,.36,dir,-.036);
      }
      for(let j=0;j<12;j++)bx((j-5.5)*.475,h-.012,0,.189,.051,w-.29,tint(color,.71));
    });
  }
  for(const {x,y,z,w,h,d,b} of ctx.detailInfo.crates){
    if(rng()<.42||b.scan)continue;
    own(b,()=>{
      for(const s of [-1,1]){
        for(const a of [-1,1]){
          const y0=y+s*(h*.5-.086);
          box(x+a*(w*.5-.14),y0,z+d*.5+.013,.255,.113,.021,0x655c48,'paint');
          box(x+a*(w*.5-.089),y0,z+d*.5+.032,.031,.031,.018,galv,'paint');
        }
        box(x+s*w*.25,y+.2,z+d*.5+.015,.089,.106,.021,silver,'paint');
      }
      card('serial',x+.03,y-.12,z+d*.5+.019,w*.42,.16,'s',0,0xcfc3a3);
      if(y-h*.5<.1)card('contact',x,.011,z,w*1.55,d*1.67,'u',0,0x785934,'grime');
    });
  }
}

