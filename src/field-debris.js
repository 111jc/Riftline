import {TAU,randomSequence,tint,clamp} from './field-mesh.js';
import {steel,navy,teal,black,ivory,silver,rust,yellow} from './field-buildings.js';
import {terrainAt} from './field-surface.js';

function rockPatch(ctx,x,z,size,budget) {
  const {g,rng,id}=ctx;
  const palette=id?[0x666c6a,0x828380,0x6a6657,0x4d5361]:[0xb69b78,0x967e5e,0xccb69a,0x765f49,0x9f8b75];
  const bearing=rng()*TAU,co=Math.cos(bearing),si=Math.sin(bearing);
  for(let j=0;j<budget;j++){
    const k=rng()*TAU,d=size*Math.pow(rng(),.66),u=Math.cos(k)*d,v=Math.sin(k)*d*.6;
    const px=x+u*co+v*si,pz=z+v*co-u*si;
    const w=Math.min(.158,.024+Math.pow(rng(),3)*.13)*Math.min(1,size+.14);
    const h=w*(.29+.57*rng()),len=w*(.59+rng()*.79);
    const phase=rng()*TAU;
    const ring=[];
    const color=tint(palette[Math.floor(rng()*palette.length)],.62+rng()*.48);
    for(let i=0;i<5;i++){
      const a=phase+i*TAU/5,r=.69+rng()*.39;
      ring.push([px+Math.sin(a)*w*r,.002,pz+Math.cos(a)*len*r]);
    }
    const cap=[px+w*.18,h,pz+len*.13],crest=[px-w*.33,h*.71,pz-len*.34];
    for(let i=0;i<5;i++)g.face('far',color,ring[i],ring[(i+1)%5],i<3?cap:crest,null,null,[.56,.62,1.14]);
    g.face('far',color,ring[3],crest,cap);g.face('far',color,ring[0],cap,crest);
    if(w>.069)g.card('contact',px,.007,pz,w*3.4,len*3.75,'u',phase,0x4a3f33,'grime');
  }
  g.card('oil',x,.006,z,size*1.83,size*1.38,'u',bearing,id?0x878786:0x8a7455,'grime');
}
function tuft(ctx,x,z,h) {
  const {g,rng,id}=ctx;
  const palette=id?[0x52603e,0x9a9260,0x798152,0x777145]:[0xb98944,0xc1a065,0x93713e,0x907b42,0x987856];
  const clr=palette[Math.floor(rng()*palette.length)];
  for(let j=0;j<19;j++) {
    const a=rng()*TAU,u=Math.sin(a),v=Math.cos(a);
    const d=rng()*.27*h;
    const y=h*(.36+rng()*.83);
    const spread=(.13+rng()*.69)*h;
    const tx=x+d*u,tz=z+d*v,w=(.013+rng()*.04)*h;
    const tip=[tx+spread*u+h*.17,y*(1.-d*.43/h),tz+spread*v];
    const roll=h*(.2+rng()*.13);
    const mid=[tx+(tip[0]-tx)*.41,y*.72,tz+(tip[2]-tz)*.42];
    const c=tint(clr,.54+rng()*.85);
    const l=[mid[0]-w*v,mid[1],mid[2]+w*u],r=[mid[0]+w*v,mid[1],mid[2]-w*u];
    g.face('wire',c,[tx-w*v,0,tz+w*u],[tx+w*v,0,tz-w*u],r,l,null,[.21,.24,.77,.76]);
    g.face('wire',c,l,r,tip,null,null,[.73,.82,1.28]);
    if(j%7===0){
      const e=[tip[0]+.04,tip[1]+roll*.52,tip[2]-.024];
      g.face('wire',tint(clr,1.24),[tip[0]-.013,tip[1]*.957,tip[2]],[tip[0]+.013,tip[1]*.98,tip[2]],e);
    }
  }
  g.card('contact',x,.008,z,h*1.21,h*.84,'u',rng()*TAU,0x594222,'grime');
}
function sides(ctx){
  const {g,id,physics,rng}=ctx;
  const excluded=(x,z)=>ctx.interior.some(([l,t,r,b])=>x>l&&x<r&&z>t&&z<b);
  const patches=[];
  for(const a of [-1,1]) {
    for(let i=0;i<34;i++){
      const z=-54+i*3.36+rng()*2.53;
      const x=a*((id?5.92:6.37)+rng()*2.67);
      patches.push([x,z,.64+rng()]);
    }
    for(let i=0;i<15;i++)patches.push([a*(10+rng()*44),39+(rng()-.5)*5.4,.9+rng()*.68]);
    for(let i=0;i<14;i++)patches.push([a*(12+rng()*37),-6+(rng()-.5)*8.7,.69+rng()]);
  }
  for(let i=0;i<116;i++){
    const x=rng()*132-66,z=rng()*133-66;
    if(!id&&terrainAt(id,x,z)!=='dirt')continue;
    patches.push([x,z,1.15+rng()*.99]);
  }
  for(const [x,z,s] of patches) {
    if(physics.floor(x,z,5,.22)>.1||excluded(x,z))continue;
    rockPatch(ctx,x,z,s*(id?.71:1),id?3+Math.floor(rng()*5):6+Math.floor(rng()*11));
    if(!id&&Math.abs(x)>6.42||id&&Math.abs(x)>32&&rng()>.87){
      const n=1+Math.floor(rng()*2.83);
      for(let j=0;j<n;j++)tuft(ctx,x+s*(rng()-.5),z+s*(rng()-.5),.135+rng()*.341);
    }
  }
  for(const {x,z,w,d} of ctx.detailInfo.buildings)for(const a of [-1,1])for(const s of [-1,1]){
    const u=x+a*(w*.5+.39),v=z+s*(d*.5+.36);
    if(physics.floor(u,v,3,.1)>.3)continue;
    rockPatch(ctx,u,v,.94,9);
    if(!id||rng()<.45)tuft(ctx,u+.11,v-.22,.33+rng()*.23);
  }
  for(const {x,z,axis,len,h,piece} of ctx.detailInfo.barriers) {
    const side=rng()>.5?-1:1,u=x+(axis?.39:len*.42)*side,v=z+(axis?len*.42:.38)*side;
    rockPatch(ctx,u,v,.641,6);
    if(rng()<.29)tuft(ctx,u+.24,v+.07,.239);
  }
}

// Loose packaging, snapped plank ends and cable offcuts, kept below foot
// clearance. The spatial distribution favours loading bays, not open lanes.
function worksite(ctx){
  const {g,rng,id}=ctx;
  const colors=[0x995f38,0x64675f,0xc5bda4,0x654c34,0xb4905f,0x6d6358];
  for(const {x,y,z,w,h,d,b} of ctx.detailInfo.crates){
    if(y-h*.5>.14||rng()<.46)continue;
    const side=rng()<.5?1:-1;
    const ox=x+side*(w*.51+rng()*.66),oz=z+d*.71;
    const n=3+Math.floor(rng()*5);
    for(let j=0;j<n;j++){
      const a=rng()*TAU,dx=ox+(rng()-.5)*1.64,dz=oz+(rng()-.5)*1.46;
      if(j%3===0){
        g.card(j%2?'fragile':'freight',dx,.014+rng()*.009,dz,.16+rng()*.125,.22+rng()*.092,'u',a,0xa49987);
      }else{
        const col=colors[Math.floor(rng()*colors.length)];
        g.box(dx,.021,dz,.073+rng()*.47,.031+rng()*.025,.036+rng()*.09,col,j%2?'wood':'metal',a);
      }
    }
    if(rng()<.42){
      const start=ox-.67;
      let p=[start,.034,oz];
      for(let i=1;i<=24;i++){
        const a=i*.471;
        const q=[start+i*.057+.32*Math.sin(a),.037+.015*Math.cos(a),oz+.296*Math.cos(a)];
        g.bar(p,q,.032,0x2c2b29,'paint');p=q;
      }
    }
  }
  const paper=(x,z)=>{
    for(let i=0;i<9;i++){
      const a=rng()*TAU,d=rng()*2.05,dx=x+Math.cos(a)*d,dz=z+Math.sin(a)*d;
      g.card(i%2?'freight':'serial',dx,.016+rng()*.007,dz,.102+rng()*.226,.09+rng()*.22,'u',rng()*TAU,0xa7a091);
    }
  };
  paper(-5.17,43.19);paper(5.86,35.21);paper(-4.81,16.68);paper(3.42,-7.03);
}
function tarps(ctx){
  const {g,rng}=ctx;
  const palette=[0x7d8666,0x627579,0x85734f,0x536369,0x948662];
  for(const {x,y,z,w,h,d,b} of ctx.detailInfo.crates) {
    if(b.above||rng()<.58)continue;
    g.own(b,()=>{
      const col=palette[Math.floor(rng()*palette.length)],rise=y+h*.5;
      const width=w*(.75+rng()*.31);
      const fall=.19+rng()*.37,rot=rng()*.17-.085;
      const cloth=[];
      for(let i=0;i<=10;i++){
        const t=i/10,px=x+width*(t-.5),shift=(px-x)*rot;
        const fold=Math.sin(t*22.73)*.028+(rng()-.5)*.073;
        const k=fall*(.53+.51*Math.sin(t*2.37+1.29));
        const v=rise+.037+Math.abs(fold);
        cloth.push([[px,v-.016,z-d*.43+shift],[px,v,z-.1+shift],[px,v+.014,z+d*.46+shift*.11],
          [px+fold*.33,rise-.073,z+d*.5+.039+Math.abs(fold)],
          [px+fold*.56,rise-.093-k,z+d*.5+.04+Math.abs(fold)*1.5]]);
      }
      for(let j=0;j<10;j++){
        for(let k=0;k<4;k++){
          const a=cloth[j][k],b=cloth[j+1][k],c=cloth[j+1][k+1],d=cloth[j][k+1];
          const tone=.79+.1*Math.cos(2.13*j)+.15*rng();
          g.face('wire',tint(col,tone),a,d,c,b,null,[.9,1.06,.86,.81]);
        }
      }
      for(const i of [1,9]) {
        const pt=cloth[i];
        for(let j=0;j<4;j++){
          const a=pt[j].slice(),b=pt[j+1].slice();
          a[1]+=.012;b[1]+=.012;
          g.bar(a,b,.021,0x393b31,'paint');
        }
        const q=pt[4];
        g.box(q[0],q[1],q[2]+.015,.044,.043,.017,0x878472,'paint');
      }
    });
  }
}
function pallet(ctx,x,z,rot,h=0) {
  const {g}=ctx,cs=Math.cos(rot),sn=Math.sin(rot);
  const box=(u,y,v,w,b,d,col)=>g.box(x+u*cs+v*sn,h+y,z+v*cs-u*sn,w,b,d,col,'wood',rot);
  for(const a of [-1,0,1]){
    box(a*.524,.064,0,.125,.127,1.02,0xbea47b);
    for(const s of [-1,1])box(a*.524,.068,s*.479,.129,.093,.059,0x805937);
  }
  for(let j=0;j<7;j++)box(0,.148,(j-3)*.16,1.24,.051,.126,j%2?0xcbb28a:0xdec495);
  g.card('contact',x,.011,z,1.71,1.55,'u',rot,0x6f5d42,'grime');
}
function coiledHose(ctx,x,z,rot) {
  const {g}=ctx,p=(angle,r,h)=>[x+Math.cos(angle)*r,h,z+Math.sin(angle)*r*.815];
  let last=p(rot,.34,.038);
  for(let i=1;i<=57;i++){
    const a=TAU*i/15+rot,q=p(a,.34+.004*i,.04+Math.sin(a*.79)*.017);
    g.bar(last,q,.038,0x222220,'paint');last=q;
  }
  const tip=[x+.73,.033,z+.87];g.bar(last,tip,.039,0x222220,'paint');g.bar(tip,[x+.81,.033,z+.966],.063,0x866443,'metal');
}
function logistics(ctx) {
  const {id}=ctx;
  const lot=id?[[7.3,42.88,.15],[-9.2,44.97,-.18],[25.7,16,.06],[19,15,-.12],[-35,-6.3,-.12],[-12,23,.23],[9.8,-25,-.1],[17.3,-35,.2],[-39,-31,.01]]:
    [[-10.23,43.41,-.09],[10.68,35.33,.17],[16.26,31.72,.013],[-17.33,21.38,.12],[-11.24,6.84,.17],[24.13,5.91,-.11],[12.3,-14.6,.17],[-18.8,-15.87,.04],[27.7,-35.47,.06]];
  for(const [x,z,a] of lot){
    pallet(ctx,x,z,a);
    coiledHose(ctx,x+1.34,z+.49,a);
  }
}
export function groundClutter(ctx){
  sides(ctx);worksite(ctx);tarps(ctx);logistics(ctx);
}

