import {BufferGeometry,Float32BufferAttribute,Mesh} from 'three';
import {TAU,clamp,randomSequence,tint} from './field-mesh.js';

// Closed, indexed terrain ribbons. Shared normals are softened across talus
// slopes but strata keep their hard silhouette. All noise wraps azimuthally.
function erodedRidge(ctx,near) {
  const {id,root,surfaces}=ctx;
  const random=randomSequence(near?529357:39136);
  const values=Float32Array.from({length:1024},()=>random()*2-1);
  const count=near?540:446;
  function f(s,n,offset=0) {
    const x=s*n,i=Math.floor(x),a=x-i,t=a*a*(3-2*a);
    const left=values[(i%n+offset)&1023],right=values[((i+1)%n+offset)&1023];
    return left+(right-left)*t;
  }
  const profile=near?[
    [0,-1,.44],[2,.12,.46],[4,.63,.59],[6,1.59,.78],[8,2.68,.81],[10,4.73,.74],[11.4,7.7,.97],
    [11.8,9.2,1.13],[12.6,9.54,.9],[15,10.86,.67],[16.2,13.4,.75],[16.6,17.9,.89],[17,18.4,1.08],
    [18,18.63,1.1],[18.57,19.1,.88],[22,20.3,.66],[23.3,21.8,.74],[24,25.9,.67],[23.6,29.6,.93],
    [24.3,31.8,1.12],[24.8,32.3,1.11],[26.1,32.5,.89],[27.6,33,.85],[28.4,35.7,1.04],
    [29.3,36.7,1.13],[32.5,37.6,1.03],[37,38.2,1.07],[43,36.6,1.02],[52,13,.79],[60,-3,.62]
  ]:id?[
    [110,-5,.4],[116,1,.5],[122,3,.56],[125,7,.75],[131,9,.73],[135,12,.8],[142,18,.84],
    [146,21,.91],[149,23,.86],[156,26,.89],[167,20,.79],[180,8,.6],[192,-9,.45]
  ]:[
    [120,-8,.5],[127,14,.65],[132,25,.78],[138,30,.84],[144,38,.84],[149,43,.76],
    [154,51,.91],[159,55,.76],[166,60,.78],[172,65,.88],[176,70,.98],
    [181,72,1.04],[189,70,.95],[196,58,.95],[219,19,.7]
  ];
  const pos=[],color=[],uv=[],index=[];
  const trees=[];
  for(let k=0;k<count;k++){
    const s=k/count,a=s*TAU,dx=Math.sin(a),dz=-Math.cos(a);
    const edge=near?73/Math.max(Math.abs(dx),Math.abs(dz)):0;
    const mesa=f(s,8,77)*.37+f(s,18,309)*.21+Math.sin(5*a+.9)*.22;
    const rib=f(s,38,156)*.56+f(s,76,303)*.33+f(s,157,215)*.22;
    const crag=f(s,172,324)*.49+f(s,274,112)*.28+f(s,430,2)*.16+f(s,518,49)*.075;
    const valley=.17+.5*Math.cos(3*a+.48)+.32*Math.sin(7*a+1.14)+f(s,12,139)*.21;
    const shape=near?clamp(.71+mesa+rib*.11,.18,1.33):id?clamp(.44+valley+rib*.084,-.64,1.11):clamp(.65+f(s,11,488)*.19+Math.cos(3*a)*.19+rib*.14+crag*.046,.25,1.16);
    const ribShift=near?8.8:12.3;
    const cut=Math.pow(Math.abs(f(s,21,39)),.49);
    const shelf=near?.85+cut*.21:1;
    for(let j=0;j<profile.length;j++){
      const [distance,h,tone]=profile[j];
      const bend=clamp(distance/16);
      const fine=f(s,291,49+j*3)*.39+f(s,472,32+j)*.27;
      const lift=near?clamp(h/6.3):1;
      const t=near?bend:1;
      const r=edge+distance+(rib*ribShift+mesa*3.17+crag*2.35+fine*.83)*t;
      const y=h<=0?h:h*shape*shelf+(near?.66:id?.36:.83)*lift*(rib*3.45+crag*1.77+fine*.97)+t*.66*f(s,18,689+j);
      const x=dx*r,z=dz*r;
      const stratum=(.82+.075*f(s,16,93+j)-.05*Math.cos(y*1.96+rib*1.77))*tone;
      const light=clamp(stratum*(1-.17*crag-.19*rib+.11*f(s,87,53+j)+.078*random()),.24,1.39);
      const c=near?[.84,.75,.633]:id?[.37,.43,.47]:[.704,.636,.556];
      pos.push(x,y,z);uv.push(s*40,y*.096);
      color.push(c[0]*light,c[1]*light,c[2]*light);
      if(id&&y>1&&y<20&&j>3&&j<9&&random()>.47)trees.push([x,y,z,1.4+random()*6]);
      if(j===profile.length-1)continue;
      const m=k*profile.length+j,n=((k+1)%count)*profile.length+j;
      index.push(m,n,n+1,m,n+1,m+1);
    }
  }
  const geom=new BufferGeometry();
  geom.setAttribute('position',new Float32BufferAttribute(pos,3));
  geom.setAttribute('color',new Float32BufferAttribute(color,3));
  geom.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geom.setIndex(index);geom.computeVertexNormals();geom.computeBoundingSphere();
  const mesh=new Mesh(geom,surfaces.materials.stone);
  mesh.name=near?'Canyon benches':'High ridgeline';root.add(mesh);
  if(id){
    for(const [x,y,z,size] of trees) {
      const h=size*(.57+random()*.48);
      const inv=1/Math.max(.01,Math.hypot(x,z));
      ctx.g.card('pine',x,y+h*.28,z,h*(.45+random()*.31),h,[-x*inv,0,-z*inv],(random()-.5)*.18,tint(0xa4ada4,.62+random()*.74),'grass');
    }
  }
}
function pylons(ctx) {
  const {g}=ctx;
  const wire=0x736d66,paint=0x65635b;
  const span=(a,b,w,c=paint)=>g.bar(a,b,w,c,'distant');
  const points=[[-91,34,29],[-77,-28,37],[-33,-82,43],[34,-84,31],[80,-38,33],[83,31,36]];
  let last;
  for(const [x,z,h] of points) {
    const at=(a,b,t)=>[x+a*(3.27-2.8*t),t*h,z+b*(3.27-2.8*t)];
    for(const a of [-1,1])for(const b of [-1,1]){
      span(at(a,b,0),at(a,b,1),.164);
      for(let j=0;j<8;j++){
        const low=j/8,high=(j+1)/8;
        span(at(a,b,low),at(-a,b,high),.068);
        span(at(a,b,low),at(a,-b,high),.059);
        if(a>0)span(at(a,b,high),at(-a,b,high),.085);
        if(b>0)span(at(a,b,high),at(a,-b,high),.071);
      }
    }
    for(const t of [.71,.87,.985]){
      const len=t>.94?3.45:t>.8?5.97:4.72;
      const y=t*h;
      span([x-len,y,z],[x+len,y,z],.18);
      for(const side of [-1,1]) {
        const u=x+len*side;
        span([u,y,z],[x,y-1.64,z],.119);
        span([u,y,z],[u,y-.9,z],.145,0x334645);
        if(last&&t>.76){
          const q=[last[0]+len*side,last[2]*t-.9,last[1]];
          g.cable(q,[u,y-.9,z],3.96,.078,wire,13);
        }
      }
    }
    g.box(x,h+.14,z,.267,.256,.277,0xff532a,'light');
    last=[x,z,h];
  }
}
export function topography(ctx) {
  if(!ctx.id){erodedRidge(ctx,true);pylons(ctx);}
  erodedRidge(ctx,false);
}

