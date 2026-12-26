import {navy,teal,steel,silver,yellow,black,rust,orange,ivory} from './field-buildings.js';
import {TAU,tint,randomSequence} from './field-mesh.js';

const wornSteel=0x777c78, darkSteel=0x343432, tar=0x221f1e, iron=0x594c3f;
function gantryHardware(ctx){
  const {g,id}=ctx,{box,disc,pipe,bar,card,cable,own,face}=g;
  for(const {x,z,width,height:h,col,entry,supports} of ctx.detailInfo.gantries){
    const span=width*.5,overhang=span+2.36,trolley=x+2.91;
    const tire=0x252523,lip=tint(col,.46);
    for(let i=0;i<supports.length;i++){
      const a=i<2?-1:1,b=i%2===0?-1:1;
      const cx=x+a*span,cz=z+b*2.84;
      own(supports[i],()=>{
        // Bogie, wheel guards, flange fasteners and grease fittings.
        for(const s of [-1,1]){
          const ex=cx+s*.616;
          box(ex,.638,cz,.14,.54,1.83,lip);
          box(ex,.892,cz,.175,.08,1.96,col);
          for(const k of [-1,1]){
            const t=cz+k*.49;
            pipe([ex,.512,t],[ex+s*.126,.512,t],.269,tire,'paint',10);
            pipe([ex+s*.128,.512,t],[ex+s*.178,.512,t],.122,wornSteel,'paint',8);
            pipe([ex+s*.182,.512,t],[ex+s*.216,.512,t],.074,tire,'paint',6);
            box(ex+s*.067,.825,t,.079,.062,.077,silver,'paint');
          }
        }
        const outline=t=>[cx-.63*t*a,h*t,cz-b*1.38*t];
        for(const t of [.22,.44,.74,.91]){
          const [u,v,w]=outline(t);
          box(u,v,w,.98,.098,1.142,lip);
          if(t<.5){
            box(u,v-.115,w+b*.49,.903,.193,.052,tint(col,.82));
            for(const s of [-1,1])for(const dx of [.188,.34])box(u+s*dx,v-.119,w+b*.53,.049,.053,.045,wornSteel,'paint');
          }
        }
        const [u,v,w]=outline(.272),side=b>0?'s':'n';
        if(i===1||i===2){
          box(u,v,w+b*.66,.71,.989,.356,0x8d9895);
          box(u,v+.512,w+b*.65,.784,.074,.404,steel);
          card('hazard',u,v+.08,w+b*.846,.42,.42,side);
          card('vent',u,v-.31,w+b*.846,.53,.204,side);
          for(const off of [-.19,0,.18]) {
            cable([u+off,v-.49,w+b*.61],[cx+off,1.38,cz+b*.54],.18,.029,tar,7);
            box(u+off,v-.527,w+b*.625,.079,.095,.083,iron,'paint');
          }
        }
        const [x0,y0,z0]=outline(.095),[x1,y1,z1]=outline(.981);
        for(const off of [-.165,.15])bar([x0+off,y0,z0-b*.491],[x1+off,y1,z1-b*.495],.057,darkSteel,'paint');
        if(b>0)card('stain',cx,.285,cz+.887,1.38,.438,'s',0,0x8b694c,'grime');
      });
    }
    own(entry,()=>{
      // Galvanised anti-fall ladder cage and top service landing.
      const lx=x-span,lz=z+3.57;
      const hoop=(theta,y)=>[lx+.464*Math.cos(theta),y,lz+.117+.552*Math.sin(theta)];
      for(let y=2.77;y<h+2.2;y+=1.48)for(let k=0;k<9;k++)
        bar(hoop(k*Math.PI/9,y),hoop((k+1)*Math.PI/9,y),.035,0xd7882d,'paint');
      for(let j=1;j<5;j++)bar(hoop(j*Math.PI/5,2.77),hoop(j*Math.PI/5,h+2.16),.029,0xc8761d,'paint');
      box(lx,h+1.26,lz-1.13,1.52,.114,2.48,0x656769);
      for(let s of [-1,1]){
        box(lx+s*.71,h+1.76,lz-1.04,.072,1,.072,yellow,'paint');
        box(lx+s*.71,h+2.21,lz-1.09,.062,.067,2.17,yellow,'paint');
      }
      // Lifting trolley pulleys, twin winches and a hanging power cable chain.
      for(const s of [-1,1]){
        pipe([trolley+s*.76,h+2,z-.86],[trolley+s*.76,h+2,z+.92],.493,iron,'metal',12);
        const jx=trolley+s*.455;
        pipe([jx,h-4.57,z+.504],[jx,h-4.57,z+.563],.195,darkSteel,'paint',10);
        pipe([jx,h-4.57,z+.565],[jx,h-4.57,z+.605],.075,silver,'paint',8);
        bar([trolley+s*.72,h+.02,z+.34],[jx,h-4.44,z+.28],.045,tar,'paint');
      }
      const start=x-overhang+1.05,end=trolley-1.42,step=(end-start)/11;
      for(let j=0;j<11;j++){
        const u=start+j*step,v=u+step;
        box(u,h-.232,z+.83,.16,.194,.124,darkSteel,'paint');
        cable([u,h-.31,z+.84],[v,h-.31,z+.84],.74+.39*Math.sin(.47*j),.039,0x221f1d,7);
      }
      for(const s of [-1,1]){
        const anchorZ=z+s*1.98;
        for(let n=0;n<5;n++){
          const t=x-overhang+1.01+n*(2*overhang-2.02)*.25;
          const fixture=[t,h-.57,anchorZ];
          bar([t,h-.13,anchorZ-s*.27],fixture,.082,darkSteel,'paint');
          box(...fixture,.64,.17,.36,black,'paint');
          box(t,h-.606,anchorZ+s*.187,.532,.089,.043,0xffe1ae,'light');
        }
        for(const side of [-1,1]) {
          const cx=x+side*span;
          const corners=[[cx-side*.17,h+.09,anchorZ],[cx-side*2.4,h-.29,anchorZ],[cx-side*.67,h-2.43,anchorZ]];
          face('wire',tint(col,.78),...corners);
          for(let j=0;j<5;j++){
            const t=(j+1)/6;
            box(cx-side*(.36+.35*t),h-2.31*t,anchorZ+s*.024,.061,.069,.057,iron,'paint');
          }
        }
      }
      // Cab glazing, handrails, rear air conditioner and side inspection decals.
      const cab=x-span+1.9,cy=h-1.49,cz=z+1.59;
      for(let s of [-1,1]){
        bar([cab+s*.87,cy-.33,cz+.998],[cab+s*.421,cy+.294,cz+.998],.031,black,'paint');
        box(cab+s*1.31,cy-.64,cz+.1,.063,1.08,.06,yellow,'paint');
        box(cab+s*1.31,cy-.1,cz,.066,.052,1.97,yellow,'paint');
      }
      box(cab,cy-1.19,cz+.16,3.08,.153,2.59,steel);
      box(cab+.34,cy+1.23,cz-.1,1.11,.38,.72,0xbaaea1);
      card('vent',cab+.37,cy+1.27,cz+.273,.86,.24,'s');
    });
  }
}
function streetFittings(ctx){
  const {g,physics,id}=ctx,{own,box,disc,pipe,card,cable,bar}=g;
  const posts=physics.boxes.filter(b=>b.kind==='metal'&&b.maxHp===119);
  for(const b of posts){
    const x=(b.x0+b.x1)*.5,z=(b.z0+b.z1)*.5,h=b.y1;
    own(b,()=>{
      disc(x,.774,z,.237,.051,darkSteel,'paint',8);
      disc(x,1.28,z,.191,.057,wornSteel,'metal',8);
      for(let i=0;i<4;i++){
        const a=i*TAU/4+.52;
        disc(x+Math.cos(a)*.231,.807,z+Math.sin(a)*.231,.029,.105,0x796650,'paint',5);
      }
      box(x,1.76,z+.173,.273,.454,.159,0x606970);
      card('hazard',x,1.824,z+.267,.193,.194);
      card('serial',x,1.647,z+.269,.21,.062);
      cable([x+.085,1.58,z+.224],[x+.101,1.29,z+.071],.112,.017,tar,6);
      if(Math.abs(x)<13&&z>24){
        const side=x<0?1:-1;
        box(x,h*.577,z,.333,.124,.337,darkSteel);
        box(x+side*.33,h*.561,z,.737,.071,.121,steel);
        const p=x+side*.648,y=h*.571;
        box(p,y,z,.209,.248,.472,0xbab8a8);
        box(p,y+.13,z+.025,.271,.059,.582,ivory);
        pipe([p,y,z+.228],[p,y-.044,z+.337],.081,0x171b1d,'paint',8);
        box(p+.065,y-.091,z+.297,.027,.018,.021,0xe95521,'light');
        cable([x,h*.553,z+.151],[p,y,z-.218],.331,.019,tar,7);
      }
    });
  }
  // Circular service cover with a real recessed lip, fasteners and lifting
  // tabs, over the matching road marking. Kept below the actor step height.
  for(const [x,z] of [[-3,53],[3.9,40],[-5,28],[4.9,16],[-3,-7],[3,-34],[-4,-53],[17,-6],[-28,-6],[38,40]]){
    disc(x,.007,z,.502,.014,0x34383b,'metal',22);
    disc(x,.016,z,.472,.007,0x57544d,'paint',22);
    card('manhole',x,.023,z,.954,.954,'u',.55,0x96968e);
    card('contact',x,.009,z,1.23,1.23,'u',.55,0x71614d,'grime');
    for(let j=0;j<6;j++){
      const a=(j+.5)*TAU/6;
      box(x+Math.cos(a)*.468,.024,z+Math.sin(a)*.468,.034,.009,.034,0x797a71,'paint',a);
    }
    for(const s of [-1,1])box(x+s*.326,.026,z,.083,.011,.103,0x232525,'paint');
  }
}
function serviceRails(ctx) {
  const {g,detailInfo,id}=ctx;
  for(const {x,z,width,supports} of detailInfo.gantries){
    for(const a of [-1,1]){
      const cx=x+a*width*.5;
      const end=9.42;
      g.box(cx,.037,z,.26,.068,end*2,0x40332b);
      g.box(cx,.081,z,.112,.087,end*2,0x646666);
      g.box(cx,.134,z,.16,.056,end*2,0x8e9392,'paint');
      for(let i=-8;i<=8;i++){
        const cz=z+i*1.13;
        g.box(cx,.037,cz,.47,.062,.156,0x423a32);
        for(let s of [-1,1])g.box(cx+s*.163,.088,cz,.079,.061,.072,wornSteel,'paint');
      }
      for(let s of [-1,1]){
        g.box(cx,.163,z+s*end,.38,.308,.153,0x7f3522);
        g.card('danger',cx,.167,z+s*(end+.089),.369,.24,s>0?'s':'n');
      }
    }
  }
}
function valve(g,x,y,z,r,col=rust){
  const p=a=>[x+Math.cos(a)*r,y+Math.sin(a)*r,z];
  for(let n=0;n<10;n++)g.bar(p(TAU*n/10),p(TAU*(n+1)/10),.027,col,'paint');
  for(let n=0;n<3;n++)g.bar([x,y,z],p(n*TAU/3),.031,col,'paint');
  g.pipe([x,y,z-.16],[x,y,z+.036],.046,wornSteel,'paint',6);
}
function tanks(ctx) {
  const {g,physics,id}=ctx;
  for(const b of physics.boxes.filter(b=>b.maxHp===315)){
    const x=(b.x0+b.x1)*.5,z=(b.z0+b.z1)*.5,h=b.y1,r=(b.x1-b.x0)/1.75;
    g.own(b,()=>{
      g.pipe([x-.48,1.32,z+r-.089],[x-.48,1.32,z+r+.369],.139,darkSteel,'metal',10);
      valve(g,x-.48,1.32,z+r+.507,.21,id?orange:rust);
      g.pipe([x+.534,.962,z+r-.08],[x+.534,.962,z+r+.278],.119,wornSteel,'metal',8);
      valve(g,x+.534,.962,z+r+.426,.174,teal);
      for(let i=-2;i<=2;i++){
        const a=TAU*i/20;
        const dx=Math.sin(a),dz=Math.cos(a);
        g.card('stain',x+dx*(r+.02),h-1.22,z+dz*(r+.02),.81,2.09,[dx,0,dz],0,0x866846,'grime');
      }
      g.disc(x+.64,h+1.12,z,.152,1.28,steel,'metal',9);
      g.disc(x+.64,h+1.79,z,.286,.136,navy,'paint',9);
      g.box(x+.64,h+1.97,z,.168,.213,.174,0xff441c,'light');
    });
  }
}
function quayHardware(ctx) {
  const {g,rng}=ctx,{box,card,bar,pipe,face,cable}=g;
  // The freighter sits beyond the piers. Only its exposed container row
  // gets extra ribs and markings; the inner stacks stay inexpensive.
  for(const {x,y,z,c,n} of ctx.detailInfo.freight||[]){
    const wall=x-1.22,dark=tint(c,.63),light=tint(c,1.2);
    for(let j=0;j<17;j++){
      const v=z+(j-8)*.354;
      const p=(a,b)=>[wall+a,y+b,v];
      const l=v-.089,r=v+.089;
      face('metal',dark,[wall+.014,y-1.18,l-.034],[wall-.039,y-1.18,l],[wall-.039,y+1.18,l],[wall+.014,y+1.18,l-.034]);
      face('metal',light,[wall-.039,y-1.18,l],[wall-.039,y-1.18,r],[wall-.039,y+1.18,r],[wall-.039,y+1.18,l]);
      face('metal',dark,[wall-.039,y-1.18,r],[wall+.014,y-1.18,r+.039],[wall+.014,y+1.18,r+.039],[wall-.039,y+1.18,r]);
    }
    for(const s of [-1,1]) {
      box(wall-.022,y,z+s*3.112,.088,2.54,.128,dark);
      for(const d of [-1,1])box(wall-.027,y+d*1.19,z+s*3.029,.113,.163,.32,wornSteel);
    }
    card('serial',wall-.061,y+.83,z-2.04,1.581,.41,'w');
    card('stain',wall-.062,y+.397,z+1.87,1.07,1.37,'w',0,0x866f53,'grime');
    if(n%2===0)card('cargo',wall-.058,y,z,2.98,.81,'w');
    else card('hazard',wall-.061,y-.67,z+2.48,.467,.467,'w');
  }
  for(let j=0;j<20;j++){
    const z=-31+3.67*j;
    // Hull weathering is measured from the upper rub rail.
    card('stain',79.44,3.45,z,2.24+rng()*1.55,2.47,'w',0,0x79614b,'grime');
    box(79.397,4.711,z,.092,1.04,.091,ivory,'paint');
    box(79.394,5.23,z+1.835,.055,.071,3.67,silver,'paint');
    box(79.413,4.918,z+1.835,.048,.043,3.67,wornSteel,'paint');
    if(j%3===1){
      pipe([79.436,3.79,z],[79.37,3.79,z],.237,0x777170,'metal',11);
      pipe([79.365,3.79,z],[79.346,3.79,z],.193,0x1b2224,'paint',11);
    }
  }
  for(const z of [-33.7,-28,27,39]){
    cable([71.5,.57,z<0?-30:40],[79.37,4.5,z],.71,.062,0x615647,16);
    cable([71.5,.59,z<0?-30:40],[79.37,4.51,z+1.48],.86,.052,0x574d3a,16);
  }
  for(let i=-5;i<=5;i++) {
    const x=74.141,y=-.43,z=i*10+2.8;
    const pt=(a,r,off)=>[x+off,y+r*Math.sin(a),z+r*Math.cos(a)];
    for(let j=0;j<13;j++){
      const a=j*TAU/13,b=(j+1)*TAU/13;
      face('paint',0x272b2c,pt(a,.62,-.2),pt(b,.62,-.2),pt(b,.62,.25),pt(a,.62,.25));
      face('paint',0x252629,pt(a,.62,-.2),pt(a,.32,-.2),pt(b,.32,-.2),pt(b,.62,-.2));
      face('paint',0x151515,pt(a,.32,-.2),pt(a,.32,.25),pt(b,.32,.25),pt(b,.32,-.2));
    }
    bar([x-.34,.24,z-.49],pt(2.13,.59,.03),.047,iron);
    bar([x-.38,.24,z+.49],pt(1.01,.59,.03),.047,iron);
  }
  // Work lights, funnels and navigation equipment on the aft superstructure.
  for(let j=0;j<5;j++){
    box(82.11,6.77,31.1+j*2.19,.25,8.48,.118,0xbeb7a9,'paint');
    box(81.74,11.69,31.1+j*2.19,.76,.122,.18,0x676b66,'metal');
  }
  for(let j=-2;j<=2;j++){
    g.disc(89.48+j*.823,20.97,42,.301,1.35,0x312f2d,'metal',8);
  }
  box(88.73,23.32,33,4.9,.465,.341,silver,'metal');
  g.disc(89.48,23.92,33,.184,.42,0xff3518,'light',7);
  for(const s of [-1,1]){
    cable([89.48,23.31,33],[89.48+s*8.33,17.04,35],.16,.031,0x363636);
    box(89.48+8.42*s,17.52,33,.118,1.436,.127,navy,'metal');
    g.disc(89.48+8.42*s,18.296,33,.147,.26,s<0?0x7ae8b4:0xff5442,'light',7);
  }
}
export function plantDetail(ctx){
  gantryHardware(ctx);streetFittings(ctx);serviceRails(ctx);tanks(ctx);
  if(ctx.id)quayHardware(ctx);
}

