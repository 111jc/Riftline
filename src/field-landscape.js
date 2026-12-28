import {rockScan} from './field-scans.js';
import {TAU,randomSequence,clamp,tint} from './field-mesh.js';
import {terrainAt} from './field-surface.js';
import {plant,broadleaf} from './field-trees.js';

function makeNoise(seed) {
  const rng=randomSequence(seed),bank=Array.from({length:128},()=>rng()*2-1);
  return function sample(x){
    const i=Math.floor(x),t=x-i,k=t*t*(3-2*t);
    return bank[i&127]*(1-k)+bank[(i+1)&127]*k;
  };
}
const lerp=(a,b,t)=>a+(b-a)*t;
function ring(ctx,profiles,segments,near,seed) {
  const {g,id}=ctx;
  const noise=makeNoise(seed);
  const rings=[];
  for(let j=0;j<profiles.length;j++) {
    const [distance,height,contrast]=profiles[j],points=[];
    for(let i=0;i<segments;i++) {
      const a=i/segments*TAU,x=Math.sin(a),z=-Math.cos(a);
      const square=1/Math.max(Math.abs(x),Math.abs(z));
      const edge=near?72.5*square:0;
      const u=i/segments;
      const hills=.63+.23*Math.sin(a*5+.2)+.15*Math.sin(a*9+1.7)+.14*Math.cos(a*2)+noise(u*22)*.18;
      const block=noise(u*45+5)*.64+noise(u*133)*.18+noise(u*73+18)*.18;
      const rough=noise(u*211+j*.24+4.5);
      const mass=near?clamp(hills+block*.27,.25,1.35):id?
        clamp(.51+Math.cos(a*3+.64)*.58+Math.cos(a*7+.81)*.27+noise(u*27)*.18,-.7,1.1):clamp(.73+.26*Math.sin(a*4+2.8)+noise(u*23)*.24,.32,1.21);
      const rr=edge+distance+(near?clamp(distance/9):1)*(block*5.9+rough*1.8+noise(u*23.3+j*.075)*6);
      const y=height>0?height*mass+(near?clamp(height/8):1)*(block*2.5+rough*(near?1.45:5))+noise(i*.7+j)*.31:height;
      const shade=contrast*(.76-block*.11+rough*.12+noise(u*42+j*.6)*.09);
      const uv=[u*(near?41:57),y/(near?9.25:18)-distance/(near?17:32)];
      points.push({p:[x*rr,y,z*rr],uv,shade});
    }
    points.push({...points[0],uv:[near?41:57,points[0].uv[1]]});
    rings.push(points);
  }
  for(let j=0;j<rings.length-1;j++){
    const color=near?[0xe7dfcd,0xf3e2c7,0xfff9ed,0xf9eee6,0xf1e8da,0xf6deca][j%6]:id?0x929287:0xddcabc;
    const key='ridge';
    for(let i=0;i<segments;i++) {
      const a=rings[j][i],b=rings[j][i+1],c=rings[j+1][i+1],d=rings[j+1][i];
      g.face(key,color,a.p,b.p,c.p,null,[a.uv,b.uv,c.uv],[a.shade,b.shade,c.shade]);
      g.face(key,color,a.p,c.p,d.p,null,[a.uv,c.uv,d.uv],[a.shade,c.shade,d.shade]);
    }
  }
}
function rock(ctx,x,y,z,w,h,d,large,owner=null) {
  const {rng,g,id}=ctx;
  const sides=large?8:5;
  const y0=y-Math.max(.08,h*.18);
  const phase=rng()*TAU;
  const belt=[],top=[];
  for(let i=0;i<sides;i++){
    const a=TAU*i/sides+phase,dx=Math.cos(a)*w,dz=Math.sin(a)*d;
    const r=.64+rng()*.5,t=.37+rng()*.45;
    belt.push([x+dx*r,y0,z+dz*r]);
    top.push([x+dx*t+w*.12,y+h*(.56+rng()*.44),z+dz*t-d*.1]);
  }
  const peak=[x+w*.2,y+h,z-d*.18];
  if(large&&owner){rng();rockScan(ctx,owner,x,y,z,w*1.62,h,d*1.62);return}
  if(large&&h>=.185)ctx.physics.hull([belt.slice().reverse(),top.slice().reverse(),[peak]],'concrete',0,owner);
  const mat=large?'stone':'far';
  const color=large?tint(0xeddfc6,.77+rng()*.52):tint(id?0x777874:0xa78160,.51+rng()*.84);
  for(let i=0;i<sides;i++){
    const j=(i+1)%sides;
    g.face(mat,color,belt[j],belt[i],top[i],top[j],null,[.44,.44,.94,1]);
    g.face(mat,color,top[j],top[i],peak);
  }
}
function shrub(ctx,x,z,scale,kind='shrub',color=0xffffff) {
  const {g,rng}=ctx;
  const rot=rng()*TAU;
  if(scale>.48)g.card('contact',x,.012,z,scale*1.22,scale*.97,'u',rot,0x958568,'grime');
  if(kind==='shrub'){
    const h=scale*(.91+rng()*.28),w=scale*(1.21+rng()*.43);
    // Low, permeable shrubs provide visual cover without blocking movement.
    plant(ctx,'scrub',x,-.019,z,h,w,rot,ctx.id?[.89,.96,.86]:[1.48,.93,.61]);
    return;
  }
  for(let i=0;i<2;i++){
    const a=rot+i*Math.PI*.5;
    g.card(kind,x,scale*.43,z,scale*1.27,scale,[Math.sin(a),0,Math.cos(a)],(rng()-.5)*.21,color,'grass');
  }
}
export function landscape(ctx) {
  const {id,rng,physics,layout}=ctx;
  if(!id) {
    ring(ctx,[[-.24,-.23,.5],[4,.7,.72],[9,3,.85],[12,6,.97],[13.4,12,1.1],[16.1,13.8,.87],[20,16,.7],[21,23,.76],[23,29,1.1],[27,32,1.14],[31,32.4,1.14],[34,35,1],[35,38,1.1],[38,39,1],[44,40,1.14],[54,12,.9]],292,true,746);
  }
  ring(ctx,id?[[118,-6,.34],[139,5,.52],[147,13,.65],[162,21,.76],[178,27,.81],[196,7,.6]]:[[131,-7,.6],[147,29,.8],[161,46,.73],[181,59,.93],[196,70,.92],[211,7,.72]],198,false,769);
  if(!id) {
    for(let i=0;i<245;i++){
      const a=(i+rng())/245*TAU,nx=Math.sin(a),nz=Math.cos(a),r=(75.2+rng()*7)/Math.max(Math.abs(nx),Math.abs(nz));
      const x=nx*r,z=nz*r,w=.83+Math.pow(rng(),1.6)*4.1,h=w*(.48+rng()*1.36),d=w*(.61+rng()*.41);
      rock(ctx,x,0,z,w,h,d,true);
    }
    for(const [x,z,w,h,d] of [[-63,20,3,3.4,3.2],[66,-32,3.6,5.2,4.2],[60,-59,5.3,4.4,5.1],[-62,-38,4.3,3.5,2.6],[-58,46,3.9,2.7,3.8],[65,29,2.3,2.1,2.8],[-49,-59,4,6,3.5],[-40,42,1.9,2.1,2.1],[54,-3,2.2,1.8,2.25],[47,-52,2.2,1.75,2.1]]){
      const owner=physics.add(x,h*.43,z,w*1.28,h*.87,d*1.25,'concrete');
      rock(ctx,x,0,z,w,h,d,true,owner);
      for(let i=0;i<9;i++){
        const a=TAU*i/9;
        const t=.32+rng()*.43;
        rock(ctx,x+Math.sin(a)*w,0,z+Math.cos(a)*d,t,t*.73,t*.8,true);
      }
    }
  }
  const restricted=layout.sites.concat(layout.vehicles,layout.loot,[layout.spawn,layout.exit]);
  for(let i=0;i<(id?134:1160);i++){
    const x=rng()*142-71,z=rng()*142-71;
    if(id && Math.max(Math.abs(x),Math.abs(z))<67)continue;
    if(!id&&terrainAt(id,x,z)!=='dirt')continue;
    if(restricted.some(([px,pz])=>Math.abs(px-x)+Math.abs(pz-z)<3.4)||physics.floor(x,z,12,.25)>.1)continue;
    if(ctx.interior.some(([l,t,r,b])=>x>l&&x<r&&z>t&&z<b))continue;
    const size=rng()*.64+.13;
    if(i%5===0) {
      const scale=.48+size*(Math.max(Math.abs(x),Math.abs(z))>55?2.5:.84);
      shrub(ctx,x,z,scale,'shrub',id?0xbecba8:0xd1b990);
    }else{
      shrub(ctx,x,z,size,'grass'+(id?2+(i&1):i%3),id?0xb1ba9c:0xffe3be);
      if(i%2===0)shrub(ctx,x+rng()*.55,z+rng()*.5,size*.72,'grass'+(id?3:0));
    }
    if(i%3===0) {
      for(let j=0;j<3;j++) {
        const t=.034+rng()*.18;
        rock(ctx,x+rng()*1.5,0,z+rng()*1.36,t,t*(.3+rng()*.52),t*.87,false);
      }
    }
  }
  const preferred=id?
    [[-21,63,4.31],[23,62,4.84],[-65,16,5.4],[-64,-27,4.5],[66,39,4.6],[66,-34,5.17],[28,-64,4.83]]:
    [[-16,54,4.91],[19,48,5.62],[-49,48,5.86],[-57,6,5.77],[-33,-34,4.95],[40,-48,5.1],
      [59,9,5.87],[53,36,4.86],[-41,-62,5.18]];
  const avoid=[...restricted,...layout.teams.flat(),...layout.enemies,...layout.barrels];
  for(const [sx,sz,h] of preferred){
    for(let j=0;j<88;j++){
      const x=sx+.71*Math.sqrt(j)*Math.cos(j*2.4),z=sz+.71*Math.sqrt(j)*Math.sin(j*2.4);
      if(Math.max(Math.abs(x),Math.abs(z))>=layout.bound-2.65||!id&&terrainAt(id,x,z)!=='dirt')continue;
      if(avoid.some(([u,v])=>Math.hypot(u-x,v-z)<2.42))continue;
      if(layout.vehicles.some(([u,v],k)=>Math.hypot(u-x,v-z)<[8,6.3,11][k]))continue;
      if(physics.boxes.some(b=>b.y0<h&&b.y1>.21&&x>b.x0-1.37&&x<b.x1+1.37&&z>b.z0-1.37&&z<b.z1+1.37))continue;
      if(ctx.interior.some(([l,t,r,b])=>x>l&&x<r&&z>t&&z<b))continue;
      const core=physics.add(x,h*.31,z,.353,h*.62,.353,'wood',133);
      broadleaf(ctx,core,x,0,z,h,h*(id?.75:1.01),x*.53+z*.61,id?[.76,1.067,.89]:[1.72,.86,.52]);
      if(id)ctx.g.disc(x,.023,z,.63,.046,0x51463a,'wood',8);
      ctx.g.card('contact',x,.016,z,1.66,1.61,'u',0,0x625642,'grime');
      break;
    }
  }
}

