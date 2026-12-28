import {cargoScan} from './field-scans.js';
import {tint,clamp} from './field-mesh.js';

export const rust=0xc05124, orange=0xe6742f, teal=0x147788, navy=0x263f48,
  steel=0x555d5e, silver=0xb0b6ac, yellow=0xf5ac29, black=0x292d2d, ivory=0xe5decb;

export function facade(x,z,side) {
  const nx=side==='e'?1:side==='w'?-1:0,nz=side==='s'?1:side==='n'?-1:0;
  const p=(u,v,a=0)=>[x+u*nz+a*nx,v,z-u*nx+a*nz];
  const dims=(w,h,d)=>nx?[d,h,w]:[w,h,d];
  return {p,dims,nx,nz};
}
export function createBuildings(ctx) {
  const {physics,g,rng,id,interior}=ctx;
  const {own,box,bar,disc,face,card}=g;
  function solid(x,y,z,w,h,d,c,key='metal',hp=0,kind=key) {
    const b=physics.add(x,y,z,w,h,d,kind,hp);
    own(b,()=>box(x,y,z,w,h,d,c,key));return b;
  }
  function crate(x,z,size=1.36,base=0,num=0) {
    const w=size,h=size*.87,d=size*.91,y=base+h*.5;
    const b=physics.add(x,y,z,w,h,d,'wood',42+size*4);
    b.panelType='crate';
    ctx.detailInfo.crates.push({x,y,z,w,h,d,b});
    own(b,()=>{
      const seed=rng();
      if(cargoScan(ctx,b,x,base,z,w,h,d,seed))return;
      const wood=tint(0xf6deb8,.84+seed*.34);
      box(x,y,z,w-.105,h-.04,d-.105,wood,'wood');
      for(const a of [-1,1]) {
        for(const s of [-1,1]) {
          box(x+s*(w*.5-.071),y,z+a*(d*.5-.048),.123,h,.095,0xfff4de,'wood');
          box(x,y+s*(h*.5-.071),z+a*(d*.5-.044),w-.22,.123,.09,0xfff4de,'wood');
          box(x+a*(w*.5-.044),y+s*(h*.5-.071),z,.089,.123,d-.19,0xf3dec0,'wood');
        }
        const p0=[x-w*.5+.141,base+.146,z+a*(d*.5-.049)],p1=[x+w*.5-.141,base+h-.146,z+a*(d*.5-.049)];
        bar(p0,p1,.081,0xfff2de,'wood',.11);
        box(x+a*w*.25,y,z,.046,h+.021,d+.013,0x464b47,'paint');
      }
      card(num%2?'fragile':'freight',x-w*.21,y+.05,z+d*.5+.012,.38,.38,'s',-.06);
      card('freight',x+w*.5+.006,y+.02,z,.33,.33,'e',.02);
    });
    return b;
  }
  function stack(x,z,w=2,d=1,h=1,size=1.32) {
    for(let i=0;i<w;i++)for(let j=0;j<d;j++) {
      let below;
      const tall=(w+d>2&&i===w-1&&j===0)?Math.max(1,h-1):h;
      for(let l=0;l<tall;l++){
        const piece=crate(x+(i-(w-1)*.5)*(size+.05),z+(j-(d-1)*.5)*(size*.91+.034),size,size*.87*l,i+j+l);
        if(below)below.above=piece;below=piece;
      }
    }
  }
  function barrier(x,z,axis=0,len=3.3,h=1.02) {
    const D=(a,b)=>axis?[b,h,a]:[a,h,b];
    const piece=physics.add(x,h*.5,z,...D(len,.62),'concrete',148);
    piece.panelType='barrier';
    ctx.detailInfo.barriers.push({x,z,axis,len,h,piece});
    own(piece,()=>{
      const dim=(u,v,a)=>axis?[a,v,u]:[u,v,a];
      box(x,.14,z,...dim(len,.28,.63),0xb9b5aa,'concrete');
      box(x,h*.5+.075,z,...dim(len,h-.15,.37),0xd2cfc2,'concrete');
      for(const sign of [-1,1]) {
        card(id?'warning':'danger',x+(axis?sign*.193:0),h*.74,z+(axis?0:sign*.193),len-.08,h*.36,axis?(sign>0?'e':'w'):(sign>0?'s':'n'));
        box(x+(axis?0:sign*len*.35),h+.034,z+(axis?sign*len*.35:0),...dim(.144,.068,.087),steel);
      }
    });
    return piece;
  }
  function container(x,z,axis=false,color=teal,base=0,len=6.08) {
    const w=2.48,h=2.59;
    const pt=(u,v,a)=>[x+(axis?a:u),base+v,z+(axis?-u:a)];
    const dims=(u,v,a)=>axis?[a,v,u]:[u,v,a];
    const bx=(u,v,a,b,c,d,col,k='metal')=>box(...pt(u,v,a),...dims(b,c,d),col,k);
    const piece=physics.add(...pt(0,h*.5,0),...dims(len,h,w),'metal',306);
    piece.panelType='container';piece.material='thinMetal';
    ctx.detailInfo.containers.push({x,z,w,h,axis,color,base,len,piece});
    own(piece,()=>{
      bx(0,h*.5,0,len-.1,h-.08,w-.10,color);
      for(const a of [-1,1]){
        const side=axis?(a>0?'e':'w'):(a>0?'s':'n');
        const end=axis?(a>0?'n':'s'):(a>0?'e':'w');
        for(const b of [-1,1]){
          bx(b*(len*.5-.057),h*.5,a*(w*.5-.06),.115,h,.122,tint(color,.69));
          bx(0,h*.5+b*(h*.5-.059),a*(w*.5-.041),len,.12,.092,tint(color,1.17));
          bx(a*(len*.5-.048),h*.5+b*(h*.5-.072),0,.101,.138,w,tint(color,.73));
        }
        for(let j=-len*.5+.26;j<len*.5-.18;j+=.321)
          bx(j,h*.5,a*(w*.5-.036),.112,h-.23,.062,tint(color,.83));
        card(id?'cargo':'mine',...pt(0,h*.58,a*(w*.5+.01)),3.11,.81,side);
        card('serial',...pt(a*(len*.5-.8),h-.52,a*(w*.5+.013)),1.13,.42,side);
        card('freight',...pt(-a*(len*.5-.48),.56,a*(w*.5+.009)),.43,.42,side);
        for(const p of [-.91,-.3,.3,.91]){
          bx(a*(len*.5-.023),h*.5,p,.052,h-.21,.057,silver,'paint');
          bx(a*(len*.5+.004),.79,p+.084,.041,.045,.23,steel,'paint');
        }
        bx(a*len*.5,h*.5,0,.033,h-.27,.046,black,'paint');
        card('hazard',...pt(a*(len*.5+.01),1.72,.61),.43,.43,end);
      }
    });
    return piece;
  }

  // Panelised concrete with an irregular shared lattice. Both faces use world
  // projected UVs, so intact walls read as one continuous poured surface. The
  // darker fractured edges only become visible when a cell is actually lost.
  function wall(group,x,z,side,length,rows,doors,accent,sign,num,windows,finish) {
    const {p,dims}=facade(x,z,side);
    const cols=Math.round(length),cw=length/cols,ch=1.03,th=.30;
    const bx=(u,v,a,du,dv,da,col,k='metal')=>box(...p(u,v,a),...dims(du,dv,da),col,k);
    const grid=Array.from({length:rows},()=>Array(cols).fill(null));
    const kind=Array.from({length:rows},()=>Array(cols).fill(null));
    const isDoor=(i,j)=>doors.some(([at,width,h=3])=>Math.abs((i+.5)*cw-length*.5-at)<width*.5+.001&&j<h);
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const open=isDoor(i,j),window=windows&&(j===1||j===2||j===rows-2&&rows>=6)&&i>0&&i<cols-1&&((i+1)%5===3||(i+1)%5===4)&&!isDoor(i-1,j)&&!isDoor(i+1,j);
      kind[j][i]=open?'opening':window?'glass':'concrete';
    }
    const nodes=Array.from({length:rows+1},(_,j)=>Array.from({length:cols+1},(_,i)=>{
      const jagged=i>0&&i<cols&&j>0&&j<rows-1&&j!==1&&!(finish&&j===3)&&kind[j][i]==='concrete'&&kind[j][i-1]==='concrete'&&kind[j-1][i]==='concrete'&&kind[j-1][i-1]==='concrete';
      return [i*cw-length*.5+(jagged?(rng()-.5)*.31:0),j*ch+(jagged?(rng()-.5)*.32:0)];
    }));
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++) {
      const type=kind[j][i];if(type==='opening')continue;
      const u=(i+.5)*cw-length*.5,v=(j+.5)*ch;
      const glass=type==='glass',sheet=finish&&j>2&&j<rows-1;
      const hp=glass?8:sheet?61:98;
      const piece=physics.add(...p(u,v),...dims(cw,ch,glass?.055:th),glass?'glass':sheet?'metal':'concrete',hp);
      piece.group=group;grid[j][i]=piece;
      own(piece,()=>{
        if(glass) {
          const a=u-cw*.5,b=u+cw*.5,l=v-ch*.5,t=v+ch*.5;
          face('glass',0x598091,p(a,l),p(b,l),p(b,t),p(a,t));
          bx(u,v-ch*.5+.027,0,cw,.055,.135,navy,'paint');
          bx(u-cw*.5+.025,v,0,.05,ch,.14,navy,'paint');
          if(kind[j][i+1]!=='glass')bx(u+cw*.5-.025,v,0,.05,ch,.14,navy,'paint');
          if(kind[j+1]?.[i]!=='glass')bx(u,v+ch*.5-.026,0,cw,.052,.14,navy,'paint');
          return;
        }
        const points=[nodes[j][i],nodes[j][i+1],nodes[j+1][i+1],nodes[j+1][i]];
        const outside=points.map(([a,b])=>p(a,b,th*.5)),inside=points.map(([a,b])=>p(a,b,-th*.5));
        piece.fracture={outside,inside,grid,i,j};
        const color=sheet?tint(accent,1.04):j===rows-1?tint(accent,1.09):j===0?0xc0b9a8:id?0xdde5e3:0xe3dfd5;
        const key=sheet?'metal':'concrete';
        const low=j===0?.52:1,high=j===rows-1?.57:1;
        face(key,color,...outside,null,[low,low,high,high]);
        face(key,tint(0xddd8ca,.78),inside[1],inside[0],inside[3],inside[2],null,[low*.64,low*.64,high*.68,high*.68]);
        for(let k=0;k<4;k++) {
          const n=(k+1)%4;
          face(key,0x928779,inside[k],inside[n],outside[n],outside[k]);
        }
        if(sheet)for(const a of [-.32,0,.32])bx(u+a,v,.171,.065,ch,.043,tint(accent,.76));
        if(j===0)bx(u,.15,.17,cw,.3,.072,tint(navy,.84),'concrete');
        if(j===0)bx(u,.116,-.174,cw,.232,.062,navy,'paint');
        if(j===rows-1){
          bx(u,v+ch*.5-.08,.177,cw,.16,.09,tint(accent,.7),'paint');
          bx(u,v-ch*.5+.046,.161,cw,.064,.042,ivory,'paint');
        }
        const stain=(i*31+j*17+rows*19)%11;
        if(j===rows-2||j===0||(kind[j+1]?.[i]==='glass'&&stain<5)) {
          card('stain',...p(u,v,sheet?.197:.155),cw*.99,ch*.994,side,j===0?Math.PI:0,0xb39671,'grime');
        }
        if(j===1&&i%6===2&&i>0&&i<cols-1) {
          bx(u,v,.217,.583,.931,.143,0x718184);
          card('hazard',...p(u,v+.095,.295),.413,.41,side);
          card('vent',...p(u,v-.3,.297),.421,.131,side);
          bx(u,v,-.22,.45,.83,.138,steel,'paint');
          card(i%2?'cross':'hazard',...p(u,v,-.299),.382,.382,{n:'s',s:'n',e:'w',w:'e'}[side]);
        }
        if(i===cols-1){
          bx(u-.19,v,.265,.115,ch,.135,steel,'paint');
          bx(u-.19,v-.223,.269,.164,.076,.166,navy,'paint');
        }
        if(j===2&&i===cols-2)card('vent',...p(u,v,.159),.78,.62,side);
        const edge=i===0||i===cols-1;
        if(edge||isDoor(i-1,j)||isDoor(i+1,j)) {
          const sign=(i===0||isDoor(i-1,j))?-1:1;
          bx(u+sign*(cw*.5-.09),v,.176,.18,ch,.122,edge?steel:accent);
          if(j<2&&!edge)card('danger',...p(u+sign*(cw*.5-.09),v,.243),ch-.02,.153,side,Math.PI*.5);
        }
        if(j===0&&kind[1][i]==='glass')bx(u,ch-.047,.102,cw,.094,.32,silver,'concrete');
      });
    }
    group.walls.push(grid);
    const cap=grid[rows-1];
    const ownerAt=u=>cap[clamp(Math.floor((u+length*.5)/cw),0,cols-1)];
    const front=side==='s'||side==='n';
    if(sign&&front) {
      own(ownerAt(0),()=>{
        bx(0,(rows-.5)*ch,.249,4.81,1.03,.087,navy,'paint');
        const ink=['compound','station','serviceWay','restrictedZone'].includes(sign)?'print':'decal';
        card(sign,...p(0,(rows-.5)*ch,.301),4.72,.972,side,0,0xffffff,ink);
      });
    }
    const markerU=-length*.5+1.38;
    if(num&&length>6)own(ownerAt(markerU),()=>{
      const top=(rows-.51)*ch;
      card('mark'+num,...p(markerU,top,.225),1.58,.786,side);
    });
    for(const [at,width,h=3] of doors){
      const beam=grid[h]?.[clamp(Math.floor((at+length*.5)/cw),0,cols-1)]||ownerAt(at);
      own(beam,()=>{
        bx(at,h*ch+.056,.228,width+.4,.166,.25,navy,'paint');
        bx(at,h*ch+.255,.418,1.13,.13,.24,black,'paint');
        bx(at,h*ch+.216,.489,1,.077,.16,0xfff1c1,'light');
        if(rows>=5)card('clear',...p(at,h*ch+.61,.237),2.21,.476,side);
      });
      if(front&&beam&&side==='s'){
        const over=physics.add(...p(at,h*ch+.09,.89),...dims(width+1.43,.14,1.74),'metal',68);
        beam.above=over;
        own(over,()=>{
          bx(at,h*ch+.09,.89,width+1.43,.14,1.74,accent);
          bx(at,h*ch+.027,1.75,width+1.48,.171,.11,navy,'paint');
          bx(at,h*ch+.049,1.816,width+1.41,.056,.055,silver,'paint');
          for(const s of [-1,1]){
            const t=at+s*(width*.5+.34);
            bar(p(t,h*ch-.59,.19),p(t,h*ch+.02,1.55),.09,steel,'paint');
            bx(t,h*ch-.31,.18,.113,.737,.093,navy,'paint');
          }
          for(let v=at-width*.5-.53;v<at+width*.5+.54;v+=.42)bx(v,h*ch+.17,.93,.04,.057,1.55,tint(accent,.74),'paint');
          bx(at,h*ch-.006,1.443,1.68,.046,.171,0xffedbe,'light');
        });
      }
    }
    return cap;
  }
  function stairs(x,z,side,length,height) {
    const {p,dims}=facade(x,z,side);
    const count=Math.ceil(height/.215),rise=height/count,run=.353;
    const start=Math.max(-length*.5+.62,-run*count*.5-.65),width=2.4;
    const edge=width+.23;
    for(let i=0;i<count;i++) {
      const at=start+(i+.5)*run,top=(i+1)*rise;
      const piece=physics.add(...p(at,top*.5,edge-width*.5),...dims(run,top,width),'metal',140);
      own(piece,()=>{
        box(...p(at,top*.5,edge-width*.5),...dims(run,top-.01,width-.025),0x899090,'concrete');
        box(...p(at,top-.033,edge-width*.5),...dims(run+.008,.066,width+.023),steel);
        box(...p(at-run*.5-.004,top-.025,edge-width*.5),...dims(.04,.052,width),yellow,'paint');
        if(i%3===0)box(...p(at,top+.471,edge-.037),...dims(.069,.988,.07),yellow,'paint');
        for(const y of [.5,.96])bar(p(at-run*.5,top+y-rise*.5,edge-.037),p(at+run*.5,top+y+rise*.5,edge-.037),.06,yellow,'paint');
      });
    }
    const end=start+count*run+1;
    if(ctx.zone>=2)ctx.paths.push({start:p(start-.62,0,edge-width*.5),end:p(end,height,edge-width*.5),height});
    const landing=physics.add(...p(end,height*.5,edge-width*.5),...dims(2,height,width),'concrete',182);
    own(landing,()=>{
      box(...p(end,height*.5,edge-width*.5),...dims(2,height,width),0xbab7ab,'concrete');
      for(const off of [-1,0,1])box(...p(end+off,height+.51,edge-.037),...dims(.07,1.02,.07),yellow,'paint');
      for(const v of [.5,1])box(...p(end,height+v,edge-.037),...dims(2,.06,.063),yellow,'paint');
    });
  }
  function building({x,z,w,d,rows=4,doors={s:[[0,3]],n:[[0,3]]},accent=teal,num='01',sign='plant',stair='w',windows=true,sheet=false,roofKit=true}) {
    const group={walls:[],slabs:[]};
    ctx.detailInfo.buildings.push({x,z,w,d,rows,doors,accent,num,sign,stair,group});
    const y=rows*1.03,top=y+.26;
    interior.push([x-w*.5,z-d*.5,x+w*.5,z+d*.5]);
    const sides=[['s',x,z+d*.5,w],['n',x,z-d*.5,w],['e',x+w*.5,z,d],['w',x-w*.5,z,d]];
    const anchors=[];
    for(const [side,bx,bz,len] of sides) {
      const cap=wall(group,bx,bz,side,len,rows,doors[side]||[],accent,sign,num,windows&&side!==stair,sheet);
      anchors.push(...cap.filter(Boolean));
      if(side===stair)stairs(bx,bz,side,len,top);
    }
    const nw=Math.ceil(w/2.12),nd=Math.ceil(d/2.12);
    const sx=(w+.54)/nw,sz=(d+.54)/nd;
    for(let i=0;i<nw;i++)for(let j=0;j<nd;j++) {
      const cx=x+(i-(nw-1)*.5)*sx,cz=z+(j-(nd-1)*.5)*sz;
      const slab=physics.add(cx,y+.13,cz,sx,.26,sz,'concrete',134);
      slab.group=group;group.slabs.push(slab);
      const dist=b=>Math.hypot((b.x0+b.x1)*.5-cx,(b.z0+b.z1)*.5-cz);
      let min=Infinity;for(const b of anchors)min=Math.min(min,dist(b));
      slab.supports=anchors.filter(b=>dist(b)<min+.78);
      own(slab,()=>{
        box(cx,y+.13,cz,sx,.26,sz,tint(id?0x919ba2:0xafa794,.95+.047*Math.cos(i*13+j*26)),'concrete');
        if(i%2===1)card('stain',cx,y+.276,cz,sx*.96,sz*.93,'u',Math.PI,0xada899,'grime');
        if(j===0||j===nd-1)box(cx,y+.275,cz+(j===0?-1:1)*sz*.465,sx,.075,.105,navy,'paint');
        if(j%2===0)box(cx,y-.096,cz,sx,.19,.19,navy,'paint');
        if(j%3===1&&i%3===1){
          box(cx,y-.07,cz,1.4,.14,.4,black,'paint');box(cx,y-.144,cz,1.27,.038,.29,0xdaf4ff,'light');
        }
        for(const edge of [-1,1]){
          if(j===(edge>0?nd-1:0))box(cx,y+.14,cz+edge*sz*.5,sx,.27,.062,navy,'paint');
          if(i===(edge>0?nw-1:0))box(cx+edge*sx*.5,y+.14,cz,.061,.27,sz,navy,'paint');
        }
        if(rows>=5&&j===nd-1&&(i<nw*.3||i>nw*.65)) {
          const rz=cz+sz*.46;
          box(cx-sx*.47,top+.461,rz,.049,.923,.051,yellow,'paint');
          box(cx+sx*.47,top+.461,rz,.049,.923,.051,yellow,'paint');
          for(const h of [.45,.91])box(cx,top+h,rz,sx,.046,.046,yellow,'paint');
        }
        if((i===nw-1||i===0)&&j%2===1&&rows>=5){
          const edge=cx+(i===0?-.64:.64);
          bar([edge,y-.12,cz-.55],[edge,y-1.47,cz-.55],.131,accent,'paint');
          bar([edge,y-.12,cz+.53],[edge,y-1.44,cz-.55],.125,accent,'paint');
        }
        if(i===1||i===nw-2){
          box(cx,y-.237,cz,.16,.16,sz,0x697371,'paint');
          box(cx+.3,y-.244,cz,.185,.185,sz,accent,'paint');
          box(cx+.15,y-.336,cz,.623,.07,.13,navy,'paint');
        }
      });
      if(roofKit&&i===1&&j===1){
        const hvac=physics.add(cx,top+.55,cz,1.83,1.1,1.47,'metal',85);
        slab.above=hvac;
        own(hvac,()=>{
          box(cx,top+.55,cz,1.83,1.1,1.47,0xb5bbba);
          box(cx,top+.07,cz,1.91,.14,1.5,navy,'paint');
          card('fan',cx-.37,top+.6,cz+.743,.81,.81);
          card('vent',cx+.44,top+.57,cz+.744,.66,.74);
          card('hazard',cx+.92,top+.55,cz,.45,.45,'e');
          card('fan',cx,top+1.108,cz,.95,.95,'u');
        });
      }
      if(roofKit&&rows>=5&&i===nw-2&&j===nd-2&&!(id&&num==='03')){
        const antenna=physics.add(cx,top+1.276,cz,.58,2.55,.56,'metal',59);
        slab.above=antenna;
        own(antenna,()=>{
          box(cx,top+.26,cz,.81,.52,.84,navy);
          disc(cx,top+1.87,cz,.082,3.7,silver,'paint',7);
          for(let j=0;j<3;j++)box(cx,top+1.83+j*.56,cz,1.94-j*.38,.073,.084,steel,'paint');
          disc(cx,top+3.74,cz,.113,.17,0xff4423,'light',6);
          for(const side of [-1,1])bar([cx,top+1.78,cz],[cx+side*.73,top,cz+side*.46],.026,steel,'paint');
        });
      }
    }
    return group;
  }
  return {building,solid,stack,crate,barrier,container,stairs};
}

