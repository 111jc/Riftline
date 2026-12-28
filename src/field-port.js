import {
  BufferGeometry,Float32BufferAttribute,InstancedMesh,MeshStandardMaterial,
  DoubleSide,Object3D,DynamicDrawUsage,BackSide,MeshBasicMaterial,CylinderGeometry,Mesh
} from 'three';
import {facade,navy,teal,steel,black,rust,orange,yellow,ivory,silver} from './field-buildings.js';
import {rail,truss,cabin} from './field-machinery.js';
import {TAU,tint} from './field-mesh.js';

function dock(ctx) {
  const {g}=ctx;
  for(const side of ['s','n','e','w']){
    const [x,z]=side==='s'?[0,73.35]:side==='n'?[0,-73.35]:side==='w'?[-73.35,0]:[73.35,0];
    const {p,dims}=facade(x,z,side);
    g.box(...p(0,-1.19),...dims(147.83,2.46,1.09),0x999185,'concrete');
    g.box(...p(0,.081),...dims(147.83,.15,1.14),navy);
    for(let i=-70;i<=70;i+=10){
      for(let j=-2;j<=2;j++)g.box(...p(i+j*2,.18),...dims(1.96,.1,1.07),j%2?yellow:0x363b3f,'paint');
      g.box(...p(i,-.59,.66),...dims(.74,2.1,.36),black,'paint');
      g.disc(...p(i,.14,-1.82),.42,.28,black,'paint',8);
      g.disc(...p(i,.38,-1.82),.24,.34,yellow,'metal',8);
      g.disc(...p(i,.6,-1.82),.38,.17,yellow,'metal',8);
      const [bx,,bz]=p(i,0,-1.82);
      const mooring=ctx.physics.add(bx,.3425,bz,.76,.685,.76,'metal');
      ctx.physics.lathe(mooring,bx,bz,[[0,.42],[.28,.42],[.28,.24],[.515,.24],[.515,.38],[.685,.38]],8);
      if(i%20===0){
        g.box(...p(i+3.42,.44,-.43),.141,.88,.145,navy,'paint');
        g.box(...p(i+3.42,.94,-.43),.178,.21,.18,0xff9424,'light');
      }
    }
  }
}

export function harborCrane(ctx,x,z,sign,h,col) {
  const {g,physics}=ctx;
  const piece=physics.add(x,h*.5,z,3.32,h,3.6,'metal',456);
  physics.sections(piece,[[x,0,z,5.16,5.14],[x,1.26,z,5.16,5.14],
    [x,1.26,z,4.32,4.34],[x,h-.37,z,2.14,2.16],[x,h-.37,z,4.59,4.81],[x,h+.37,z,4.59,4.81]]);
  g.own(piece,()=>{
    g.box(x,.63,z,5.16,1.26,5.14,0xc0c2ba,'concrete');
    for(const a of [-1,1])for(const b of [-1,1]) {
      g.bar([x+a*1.91,.74,z+b*1.92],[x+a*.78,h,z+b*.79],.58,col);
      for(let j=0;j<4;j++){
        const y0=1.27+(h-1.27)*j/4,y1=1.27+(h-1.27)*(j+1)/4;
        const r0=1.86-j*.27,r1=r0-.27;
        const p0=[x+a*r0,y0,z+b*r0];
        const p1=[x-a*r1,y1,z+b*r1];
        g.bar(p0,p1,.187,col);
        if(b>0)g.bar(p0,[x+a*r1,y1,z-b*r1],.172,col);
      }
    }
    g.box(x,h,z,4.59,.74,4.81,col);
    g.disc(x,h+.61,z,1.84,.68,navy,'metal',12);
    g.box(x-sign*3.11,h+1.83,z,12.6,1.76,4.07,col);
    g.box(x-sign*7.68,h+1.87,z,3.61,3.64,4.42,0x808887,'concrete');
    g.card('cargo',x-sign*2.94,h+1.84,z+2.059,5.26,1.33);
    cabin(g,x+sign*2.47,h+2.81,z+1.27,col);
    rail(g,[x-sign*6,h+2.72,z+2.06],[x+sign*.86,h+2.72,z+2.06],yellow,1.04,2.4);
    const peak=[x-sign*2.01,h+12.76,z],base=[x+sign*2.1,h+1.51,z];
    const end=[x+sign*25.2,h+9.52,z];
    truss(g,base,end,1.67,1.93,16,col,.17);
    for(const side of [-1,1]){
      g.bar([x-sign*3.91,h+2.63,z+side*1.82],peak,.31,col);
      g.bar([x+sign*.75,h+2.58,z+side*1.51],peak,.39,col);
      g.cable(peak,[x-sign*8.6,h+3.54,z+side*1.59],.11,.042);
      g.cable(peak,[end[0],end[1]+1.75,z+side*.94],.28,.047);
      g.cable(peak,[x+sign*12.45,h+6.99,z+side*.89],.22,.034);
      g.bar([end[0],end[1],z+side*.52],[end[0],5.93,z+side*.24],.062,black,'paint');
    }
    g.box(end[0],5.73,z,1.64,.67,1.23,col);
    g.card('danger',end[0],5.73,z+.629,1.6,.61);
    g.disc(x-sign*2.01,h+12.94,z,.145,.42,0xff4120,'light',6);
  });
}

function lighthouse(ctx,x,z) {
  const {g,rng}=ctx;
  g.disc(x,-.41,z,16.89,3.01,0x697470,'stone',18,12.87);
  for(let i=0;i<23;i++){
    const a=i*TAU/23,r=12+rng()*1.89;
    g.disc(x+r*Math.sin(a),-.5,z+r*Math.cos(a),1.53+rng()*2.1,2+rng()*3.4,0x868786,'stone',7,1.47);
  }
  g.disc(x,1.35,z,6.78,1.04,0xb4b5ac,'concrete',18);
  for(let j=0;j<6;j++){
    const y=1.8+j*3.91,r=4.43-j*.287;
    g.disc(x,y+1.955,z,r,3.91,j%2?0xb8381f:0xe4e0d2,'concrete',20,r-.287);
    for(const a of [-1,1]){
      g.box(x+a*(r-.12),y+2.72,z,.18,1.29,.72,navy,'paint');
      g.box(x,y+2.72,z+a*(r-.12),.72,1.29,.18,navy,'paint');
    }
  }
  g.disc(x,25.52,z,3.47,.61,navy,'metal',16);
  g.disc(x,26.22,z,3.86,.82,ivory,'concrete',16);
  g.disc(x,28.2,z,2.37,3.44,0xffdf86,'light',12);
  for(let k=0;k<12;k++){
    const a=k/12*TAU,b=(k+1)/12*TAU;
    const point=(r,y,v=a)=>[x+r*Math.sin(v),y,z+r*Math.cos(v)];
    g.box(...point(2.34,28.18),.174,3.53,.18,navy,'paint');
    g.box(...point(3.77,27.12),.086,1.21,.086,navy,'paint');
    g.bar(point(3.77,27.73),point(3.77,27.73,b),.092,navy,'paint');
  }
  g.disc(x,30,z,2.9,.56,navy,'metal',16);
  g.disc(x,31.02,z,2.88,1.57,0xbf3519,'metal',16,.42);
  g.disc(x,33.25,z,.096,4.62,black,'paint',7);
  g.box(x,35.54,z,.28,.32,.28,0xff4b22,'light');
  g.box(x+6.5,3.46,z,6.54,4.33,6.06,ivory,'concrete');
  g.box(x+6.5,5.78,z,6.91,.46,6.44,rust);
}

function ship(ctx) {
  const {g,rng}=ctx;
  const cx=89.48;
  const visibleCargo=ctx.detailInfo.freight=[];
  // Wide bow and thin waterline: all hull coordinates are authored here.
  const outline=[[-9.1,48.5],[-10,40],[-10,-33],[-8.4,-43],[-4.2,-50],[0,-54],[4.2,-50],[8.4,-43],[10,-33],[10,42],[9.1,48.5]];
  for(let i=0;i<outline.length;i++){
    const a=outline[i],b=outline[(i+1)%outline.length];
    const p=(q,y,r=1)=>[cx+q[0]*r,y,q[1]*r];
    g.face('metal',0x233f4d,p(a,.12),p(a,4.6),p(b,4.6),p(b,.12));
    g.face('metal',rust,p(a,-2.5,.91),p(a,.12),p(b,.12),p(b,-2.5,.91));
    g.face('metal',0x63696a,p(b,4.6),p(a,4.6),[cx,4.6,0]);
    g.bar(p(a,4.7),p(b,4.7),.22,ivory,'paint');
  }
  g.card('cargo',cx-10.08,2.4,-17,8.71,2.11,'w');
  g.card('serial',cx-10.09,2.2,23,5.51,1.73,'w');
  const colors=[teal,orange,rust,navy,silver,0x4e6650,0x893430];
  for(let i=-3;i<=3;i++)for(let j=0;j<9;j++) {
    const h=1+Math.floor(rng()*3),x=cx+i*2.48,z=-30.7+6.49*j;
    for(let n=0;n<h;n++){
      const c=colors[Math.floor(rng()*colors.length)],y=5.92+n*2.63;
      g.box(x,y,z,2.42,2.53,6.32,c);
      if(i===-3) {
        visibleCargo.push({x,y,z,c,n});
        for(const a of [-1,1])g.box(x-1.22,y+a*1.22,z,.094,.126,6.34,tint(c,.68),'paint');
        if(n%2===0)g.card('cargo',x-1.24,y,z,2.98,.81,'w');
      }
    }
  }
  g.box(cx,9.8,36,14.12,10.4,14.3,ivory,'concrete');
  for(let i=0;i<3;i++) {
    g.box(cx,6.8+i*3.18,36,14.36,.94,14.56,0x2f4951,'paint');
    g.box(cx,7.6+i*3.18,36,15.51,.24,15.31,ivory);
  }
  g.box(cx,15.74,33,18.25,2.17,9.11,0x283c44,'paint');
  g.box(cx,16.98,33,18.73,.41,9.44,ivory);
  g.box(cx,14.89,33,18.67,.49,9.43,ivory);
  for(let i=-4;i<=4;i++)g.box(cx-9.18,15.92,33+i,.13,1.7,.097,ivory,'paint');
  g.disc(cx,20.4,33,.21,6.87,ivory,'paint',8,.129);
  g.box(cx,22,33,6.53,.13,.187,navy,'paint');
  g.box(cx,17.31,42,4.8,6.5,3.79,rust);
  g.box(cx,20.47,42,4.95,1.17,3.93,navy);
  for(const z of [-31,38])g.cable([71.59,.58,z<0?-30:40],[cx-10,4.54,z],1.32,.064,0x5f584b);
}
function windFarm(ctx) {
  const {g,root}=ctx;
  const points=[[-114,17],[-141,-15],[-150,58],[-81,-112],[-6,-118],[52,-144],[129,-58],[146,23]];
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute([-.34,.3,0,.43,.3,0,1.2,4.4,.1,.24,16,.14,-.1,16,-.04,-.82,4.6,.014],3));
  geo.setIndex([0,1,2,0,2,5,5,2,3,5,3,4]);geo.computeVertexNormals();
  const blades=new InstancedMesh(geo,new MeshStandardMaterial({color:0xdddfdc,roughness:.65,side:DoubleSide}),points.length*3);
  blades.instanceMatrix.setUsage(DynamicDrawUsage);blades.frustumCulled=false;
  root.add(blades);
  const dummy=new Object3D();
  for(const [x,z] of points) {
    g.disc(x,13.6,z,1.38,31.2,ivory,'distant',9,.57);
    g.box(x,29.3,z,1.96,1.87,4.3,ivory,'distant');
    g.disc(x,30.53,z,.15,.54,0xff3a27,'light',6);
  }
  function turn(time){
    for(let i=0;i<points.length;i++){
      const [x,z]=points[i];dummy.position.set(x,29.3,z+2.43);
      for(let j=0;j<3;j++){
        dummy.rotation.set(0,.04,time*.48+i*2.134+j*TAU/3,'YXZ');
        dummy.updateMatrix();blades.setMatrixAt(i*3+j,dummy.matrix);
      }
    }
    blades.instanceMatrix.needsUpdate=true;
  }
  turn(0);ctx.animate.push(turn);
}

export function coast(ctx) {
  dock(ctx);ship(ctx);
  // Fade from the sea's far fog colour into the environment above the true
  // horizon. Prevent the square end of the water plane showing from aircraft.
  const horizon=new CylinderGeometry(294,294,90,48,6,true),a=horizon.attributes.position;
  const rgba=[];
  for(let i=0;i<a.count;i++)rgba.push(1,1,1,Math.min(1,(45-a.getY(i))/52));
  horizon.setAttribute('color',new Float32BufferAttribute(rgba,4));
  const haze=new Mesh(horizon,new MeshBasicMaterial({
    color:0xacc3cc,side:BackSide,vertexColors:true,transparent:true,depthWrite:false,
  }));
  haze.position.y=39;haze.name='Marine haze';haze.renderOrder=-2;ctx.root.add(haze);
  lighthouse(ctx,-40,-101);
  harborCrane(ctx,-60,29,-1,13.5,0xd96529);
  harborCrane(ctx,-57,-16,-1,16.2,0xd96529);
  harborCrane(ctx,24,-65,-1,16.9,0x297183);
  windFarm(ctx);
}

