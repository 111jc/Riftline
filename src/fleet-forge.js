// A small indexed mesh builder for the motor pool. One material per mesh including
// glass, rubber, worn paint, lamps and printed markings. Dimensions are metres.
import * as T from 'three';
import visibility from './fleet-ao.js';
import {detailShader,labelSurfaces,disposeSurface} from './fleet-surface.js';
import {fidelity,watchFleetQuality} from './fleet-quality.js';

export const PI = Math.PI, TAU = 2 * PI;
export const add = (a, b) => [a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
export const mix = (a,b,t) => [a[0]*(1-t)+b[0]*t,a[1]*(1-t)+b[1]*t,a[2]*(1-t)+b[2]*t];
export const mul = (a,s) => [a[0]*s,a[1]*s,a[2]*s];
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit = (a) => mul(a,1/(Math.hypot(...a)||1));
const zero = [0,0,0];
export const sides = [-1,1];

export function coat(hex,rough=.66,metal=.23,emit=0,wear=1) {
  const {r,g,b}=new T.Color(hex);
  return [r,g,b,rough,metal,emit,wear];
}
export const shade = (p,n) => [p[0]*n,p[1]*n,p[2]*n,p[3],p[4],p[5],p[6]];
export const paints = {
  black: coat(0x1f2324,.69,.24), rubber: coat(0x272829,.91,.03,0,.7),
  recess: coat(0x0c1010,.87,.04,0,.35), dark: coat(0x363b3a,.59,.34),
  steel: coat(0x697171,.48,.63), bare: coat(0xa0a69e,.37,.71),
  bolt: coat(0x84847c,.52,.59), bronze: coat(0xc59b56,.37,.65),
  sand: coat(0x9a9073), green: coat(0x65674d), olive: coat(0x454937),
  straps: coat(0x3e4036,.9,.04), nylon: coat(0x61614c,.91,.03),
  cream: coat(0xe2dcc4), white: coat(0xd8dddc), red: coat(0xa73121),
  orange: coat(0xd5752c), yellow: coat(0xe5ad39),
  glass: coat(0x213439,.13,.54,0,.075), lens: coat(0x235560,.16,.49,.12,.08),
  cyan: coat(0x21ece6,.3,.09,1.85,.05), amber: coat(0xf78d1a,.35,.15,.85,.13),
  light: coat(0xffefd3,.19,.22,1.28,.12), stop: coat(0xf32717,.28,.21,.66,.13)
};

// The same small atlas provides high frequency wear, weld grime and the stencils.
// A seeded noise field prevents changes in appearance between deployments.
const stickers = [
  '07','04','16','RIFTLINE','DANGER','CHECK','FUEL','037','SERIAL','WARNING',
  'GUNSHIP','RANGER','RACK','HAZARD','FIRE','SUPPLY','BEACON','RADIO','DRONE',
  'BOMB','PANEL','TIMER','DATA','01','ENTRY','FAN','CTA','ID','PLATE','LOGO',
  'NO STEP','APC'
];
function makeStencils(){
  if(typeof document==='undefined'){
    const t=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);
    t.needsUpdate=true;
    return t;
  }
  const c=document.createElement('canvas');
  c.width=c.height=1024;
  const g=c.getContext('2d');
  const segment=(x,y,w,h)=>g.fillRect(x,y,w,h);
  function path(p,fill=true){
    g.beginPath();g.moveTo(p[0],p[1]);
    for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
    if(fill)g.fill();else g.stroke();
  }
  function label(txt,x,y,w,h,font='Arial'){
    g.save();
    g.translate(x,y);
    g.font='900 100px '+font;
    g.textAlign='center';g.textBaseline='middle';
    g.scale(w/Math.max(1,g.measureText(txt).width),h/70);
    g.fillText(txt,0,4);
    g.restore();
  }
  stickers.forEach((k,i)=>{
    g.save();
    g.translate((i%4)*256,Math.floor(i/4)*128);
    g.beginPath();g.rect(3,3,250,122);g.clip();
    g.fillStyle=g.strokeStyle='white';g.lineWidth=5;
    switch(k){
      case '07': case '04': case '16': case '037': case '01':
        label(k,128,64,234,108);
        g.globalCompositeOperation='destination-out';segment(0,61,256,6);
        segment(k.length===3?44:68,0,5,128);
        break;
      case 'RIFTLINE': case 'GUNSHIP': case 'RANGER': case 'LIFT': case 'ENTRY':
        label(({GUNSHIP:'AIR  /  016',RANGER:'V  -  07',LIFT:'▲  LIFT  ▲',ENTRY:'▼   OPEN'})[k]||k,128,66,234,86);
        break;
      case 'DANGER': case 'WARNING': case 'BREECH': case 'NO STEP':
        g.strokeRect(10,11,236,106);label(k,128,44,211,48);
        label(k==='DANGER'?'KEEP CLEAR':'AUTHORIZED USE',128,91,207,24);break;
      case 'SERIAL': case 'FUEL': case 'SUPPLY': case 'BEACON': case 'RADIO': case 'DRONE':
      case 'BOMB': case 'ID': case 'AIR':
        label(({SERIAL:'RL-3017',FUEL:'FUEL',SUPPLY:'SUPPLY',BEACON:'EXFIL',RADIO:'RELAY',DRONE:'UAV 4',BOMB:'C - 4',ID:'74-11',AIR:'JET A-1'})[k],128,36,230,55);
        segment(13,71,230,5);
        label(({RADIO:'RX  /  470.14',BOMB:'DANGER',FUEL:'FLAMMABLE',SUPPLY:'02  /  RESERVE',BEACON:'RECOVERY'})[k]||'RL  //  201-788',128,99,222,26,'monospace');break;
      case 'RACK':
        for(let j=0;j<9;j++)for(let k1=0;k1<5;k1++)segment(10+j*27,9+k1*23,18,14);break;
      case 'HAZARD':
        for(let j=-1;j<6;j++)path([j*62,2,j*62+32,2,j*62-19,126,j*62-51,126]);
        break;
      case 'FAN':
        for(let j=0;j<13;j++)segment(8+19*j,5,13,118);break;
      case 'FIRE':
        g.lineWidth=8;path([128,6,242,64,128,122,14,64,128,6],false);
        g.beginPath();
        g.moveTo(128,23);g.bezierCurveTo(138,59,80,56,105,88);
        g.bezierCurveTo(127,108,183,85,152,54);g.lineTo(148,68);g.bezierCurveTo(142,39,144,47,128,23);
        g.fill();break;
      case 'PANEL':
        g.strokeRect(11,9,234,110);g.lineWidth=3;
        for(let j=0;j<8;j++)segment(21+j*15,25,10,(1+(j*7%5))*9);
        label('RF',191,52,68,49);segment(21,89,176,8);segment(210,87,21,12);break;
      case 'TIMER': label('ARMED',128,65,232,82,'monospace');break;
      case 'DATA':
        label('LINK',59,27,100,31);
        for(let j=0;j<7;j++)segment(12,52+j*10,Math.round(54+(j*43)%54),5);
        g.lineWidth=3;g.beginPath();g.arc(180,64,52,0,TAU);g.stroke();
        g.beginPath();g.arc(180,64,35,0,TAU);g.stroke();
        segment(130,63,100,2);segment(179,14,2,100);
        g.lineWidth=7;path([180,65,212,28],false);
        segment(149,51,8,8);segment(184,87,7,7);break;
      case 'PLATE': case 'APC':
        g.lineWidth=6;g.strokeRect(9,10,238,108);label(k==='APC'?'RL  7-07':'RL  7-04',128,65,208,68);break;
      case 'CHECK': case 'CTA':
        label(k==='CHECK'?'CHECK':'CAUTION',128,34,226,42);
        segment(16,60,224,5);
        label(k==='CHECK'?'TIRE PRESSURE':'STAND CLEAR',128,92,222,31);break;
      case 'LOGO':
        path([40,110,99,12,142,12,83,110]);path([99,110,157,12,215,110,172,110,157,85,142,110]);
        break;
    }
    g.restore();
  });
  const texture=new T.CanvasTexture(c);
  texture.anisotropy=4;
  return texture;
}

function makeWear(){
  const size=256, count=size*size;
  let seed=0x24e48bd;
  function rand(){seed=Math.imul(seed,1664525)+1013904223>>>0;return seed/4294967296;}
  const rnd=Float32Array.from({length:count},rand);
  function sample(x,y,s){
    const a=Math.floor(x/s)*s,b=Math.floor(y/s)*s,fx=x/s-a/s,fy=y/s-b/s;
    const at=(i,j)=>rnd[(i&255)+((j&255)<<8)];
    return ((1-fx)*at(a,b)+fx*at(a+s,b))*(1-fy)+((1-fx)*at(a,b+s)+fx*at(a+s,b+s))*fy;
  }
  const pixels=new Uint8Array(count*4);
  for(let i=0;i<count;i++){
    const x=i&255,y=i>>8,n=.48*sample(x,y,32)+.28*sample(x,y,8)+.14*sample(x,y,4)+.1*rnd[i];
    pixels[i*4]=Math.round(n*255);pixels[i*4+1]=Math.round(rnd[i]*255);
    pixels[i*4+2]=Math.round(Math.min(1,n*.79+rand()*.26)*255);
    pixels[i*4+3]=255;
  }
  for(let j=0;j<230;j++){
    let x=rand()*256,y=rand()*256;
    const dx=rand()-.5,dy=rand()-.5,n=rand()*rand()*24+3;
    for(let i=0;i<n;i++){
      pixels[((Math.floor(x)&255)+((Math.floor(y)&255)<<8))*4+2]=255;
      x+=dx;y+=dy;
    }
  }
  const t=new T.DataTexture(pixels,size,size);
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipMapLinearFilter;t.anisotropy=4;
  t.generateMipmaps=true;t.needsUpdate=true;
  return t;
}

let liveMaterial, burntMaterial, wearTexture, stencilTexture;
const clock={value:0};
let detailed=false;
watchFleetQuality(level=>{
  if(detailed===(level>=2))return;
  detailed=level>=2;
  // Compile just two shader programs. Four higher grades use live uniforms.
  if(liveMaterial)liveMaterial.needsUpdate=true;
  if(burntMaterial)burntMaterial.needsUpdate=true;
});
export function tickStencils(t){clock.value=t;}
export function disposeFinish(){
  liveMaterial?.dispose();burntMaterial?.dispose();
  wearTexture?.dispose();stencilTexture?.dispose();
  disposeSurface();
}
export function finish(burnt=false){
  if(burnt&&burntMaterial)return burntMaterial;
  if(!burnt&&liveMaterial)return liveMaterial;
  wearTexture??=makeWear();stencilTexture??=makeStencils();
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.7,metalness:.3});
  m.name=burnt?'Fleet • charred':'Fleet • enamel';
  m.customProgramCacheKey=()=> 'fleet/pbr/5/'+(fidelity.value>=2?1:0);
  m.onBeforeCompile=shader=>{
    shader.uniforms.fleetWear={value:wearTexture};
    shader.uniforms.fleetPrint={value:stencilTexture};
    shader.uniforms.fleetBurn={value:burnt?1:0};
    shader.uniforms.fleetTime=clock;
    shader.vertexShader='attribute vec4 surface; varying vec4 vSurface; varying vec2 vPrint; varying vec2 vWear;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vSurface=surface;
      vSurface.w=mod(surface.w,4.);
      vPrint=uv;
      vWear=vec2(position.x+position.z*.724,position.y-position.z*.564+position.x*.27);`
    );
    shader.fragmentShader=`
      uniform sampler2D fleetWear; uniform sampler2D fleetPrint; uniform float fleetBurn; uniform float fleetTime;
      varying vec4 vSurface; varying vec2 vPrint; varying vec2 vWear;
    `+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
      if(vPrint.x>0.0 && texture2D(fleetPrint,vPrint).a<0.5) discard;
      vec3 patina=texture2D(fleetWear,vWear*1.06).rgb;
      float chip=smoothstep(.83,.99,patina.b)*vSurface.w;
      float grit=dot(patina.rg-vec2(.5),vec2(.53,.17))*vSurface.w;
      diffuseColor.rgb=mix(diffuseColor.rgb*(1.+grit),vec3(.145,.153,.147),chip*.72);
      diffuseColor.rgb=mix(diffuseColor.rgb, vec3(.009+.041*patina.r)*(.6+patina.g*.4)+diffuseColor.rgb*.045, fleetBurn);
      /*fleet-details*/`)
      .replace('#include <roughnessmap_fragment>',`float roughnessFactor=clamp(vSurface.x-grit*.46-chip*.13+.24*fleetBurn,.09,1.);`)
      .replace('#include <metalnessmap_fragment>',`float metalnessFactor=clamp(vSurface.y+chip*.3-fleetBurn*.09,0.,1.);`)
      .replace('#include <emissivemap_fragment>',`float pulse=vSurface.z<0.0 ? pow(max(0.0,sin(fleetTime*5.5)),6.0) : 1.0;
      totalEmissiveRadiance+=diffuseColor.rgb*abs(vSurface.z)*pulse*(1.-fleetBurn);`);
    if(detailed)detailShader(shader);
  };
  if(burnt)burntMaterial=m;else liveMaterial=m;
  return m;
}

// Geometry is emitted into a single indexed buffer. In particular screws, seams,
// stencil cutouts and the edges of each panel do not add any draw calls.
export class Forge {
  constructor(){
    this.positions=[];this.normals=[];this.uvs=[];this.colors=[];this.surfaces=[];this.indices=[];
    this.transform=null;
  }
  at(offset,rotation,fn){
    const saved=this.transform;
    const matrix=new T.Matrix4().makeRotationFromEuler(new T.Euler(...(rotation||zero)));
    matrix.setPosition(...offset);
    if(saved)matrix.premultiply(saved);
    this.transform=matrix;
    fn(this);
    this.transform=saved;
  }
  vertex(p,n,c,u=-.51,v=-.51){
    const m=this.transform?.elements;
    if(m){
      this.positions.push(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]);
      this.normals.push(m[0]*n[0]+m[4]*n[1]+m[8]*n[2],m[1]*n[0]+m[5]*n[1]+m[9]*n[2],m[2]*n[0]+m[6]*n[1]+m[10]*n[2]);
    }else{
      this.positions.push(...p);this.normals.push(...n);
    }
    this.colors.push(c[0],c[1],c[2]);this.surfaces.push(c[3],c[4],c[5],c[6]);this.uvs.push(u,v);
  }
  panel(points,c,tag=null,from=0,to=1){
    const n=unit(cross(sub(points[1],points[0]),sub(points[2],points[0])));
    const base=this.positions.length/3;
    if(tag){
      const k=stickers.indexOf(tag),u=(k%4)*.25,v=1-(Math.floor(k/4)+1)*.125;
      if(k===-1)throw Error('Unknown stencil '+tag);
      for(let j=0;j<4;j++)this.vertex(points[j],n,c,u+.002+.246*((j===1||j===2)?to:from),v+(j>=2?.123:.002));
    }else if(points.length===4){
      const w=Math.hypot(...sub(points[1],points[0])),h=Math.hypot(...sub(points[3],points[0]));
      if(!this.coarse&&w*h>.065&&Math.min(w,h)>.137){
        // Additional samples around the edge of a broad panel for the baked
        // contact lighting. Tiny detail geometry stays at its original density.
        const ticks=l=>l>.54?[0,.066,.5,.934,1]:[0,.5,1];
        const xs=ticks(w),ys=ticks(h);
        for(let j=0;j<ys.length;j++){
          const a=mix(points[0],points[3],ys[j]),b=mix(points[1],points[2],ys[j]);
          for(let i=0;i<xs.length;i++){
            this.vertex(mix(a,b,xs[i]),n,c,-.01-xs[i],-.01-ys[j]);
            if(!i||!j)continue;
            const k=base+i+j*xs.length;
            this.indices.push(k-xs.length-1,k-xs.length,k,k-xs.length-1,k,k-1);
          }
        }
        return;
      }
      if(!this.coarse&&w*h>.002){
        for(let j=0;j<4;j++)this.vertex(points[j],n,c,j===1||j===2?-1.01:-.01,j>=2?-1.01:-.01);
      }else for(const v of points)this.vertex(v,n,c);
    }else for(const v of points)this.vertex(v,n,c);
    for(let j=2;j<points.length;j++)this.indices.push(base,base+j-1,base+j);
  }
  smooth(points,normals,c){
    const base=this.positions.length/3;
    for(let i=0;i<4;i++)this.vertex(points[i],normals[i],c);
    this.indices.push(base,base+1,base+2,base,base+2,base+3);
  }
  arcTag(name,r,y,theta,w,h,c,n=5){
    const arc=(u,v)=>{
      const a=theta+(u-.5)*w/r;
      return [Math.sin(a)*r,y+(v-.5)*h,Math.cos(a)*r];
    };
    for(let i=0;i<n;i++){
      const a=i/n,b=(i+1)/n;
      this.panel([arc(a,0),arc(b,0),arc(b,1),arc(a,1)],c,name,a,b);
    }
  }
  tag(name,ctr,w,h,c=paints.cream){
    const r=mul(w,.5),u=mul(h,.5);
    this.panel([sub(sub(ctr,r),u),sub(add(ctr,r),u),add(add(ctr,r),u),add(sub(ctr,r),u)],c,name);
  }
  // Bevels are real faces catching sunlight. Flat bolts and grates use plain boxes.
  box(pos,dim,c,b=0,rotation=null){
    if(rotation){this.at(pos,rotation,()=>this.box(zero,dim,c,b));return;}
    const h=mul(dim,.5);
    b=Math.min(b,...h.map(x=>x*.96));
    const p=(axis,s)=>{
      const result=[];
      for(let j=0;j<3;j++)result[j]=pos[j]+s[j]*(h[j]-(j===axis?0:b));
      return result;
    };
    for(let k=0;k<3;k++)for(const i of sides){
      const j=(k+1)%3,l=(k+2)%3;
      const corners=[];
      for(const [a,d] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        const s=[];s[k]=i;s[j]=a;s[l]=d;corners.push(p(k,s));
      }
      this.panel(corners,c);
      if(!b)continue;
      for(const a of sides){
        const s=[];s[k]=i;s[j]=a;s[l]=-1;
        const t=s.slice();t[l]=1;
        this.panel([p(k,s),p(j,s),p(j,t),p(k,t)],shade(c,1.15));
      }
    }
    if(b)for(const x of sides)for(const y of sides)for(const z of sides){
      const s=[x,y,z];this.panel([p(0,s),p(1,s),p(2,s)],shade(c,1.12));
    }
  }
  // Revolved profiles have entries [distance from start (m), radius, segment tint].
  turn(a,axis,profile,c,n=12,cap=true,smooth=true){
    const d=unit(axis),u=unit(cross(Math.abs(d[1])<.95?[0,1,0]:[1,0,0],d)),v=cross(d,u);
    const radial=Array.from({length:n},(_,i)=>add(mul(u,Math.cos(i*TAU/n)),mul(v,Math.sin(i*TAU/n))));
    let prev;
    for(let i=0;i<profile.length;i++){
      const [t,r,mat]=profile[i],center=add(a,mul(d,t)),ring=radial.map(e=>add(center,mul(e,r)));
      if(i===0&&cap)this.panel(ring.slice().reverse(),mat||c);
      if(i>0){
        const dt=t-profile[i-1][0],dr=r-profile[i-1][1];
        if(smooth){
          const base=this.positions.length/3;
          for(let j=0;j<n;j++){
            const normal=unit(add(mul(radial[j],dt),mul(d,-dr)));
            this.vertex(prev[j],normal,mat||c);this.vertex(ring[j],normal,mat||c);
            const k=base+2*j,l=base+2*((j+1)%n);
            this.indices.push(k,l,l+1,k,l+1,k+1);
          }
        }else{
          for(let j=0;j<n;j++){
            const k=(j+1)%n;
            this.panel([prev[j],prev[k],ring[k],ring[j]],mat||c);
          }
        }
      }
      if(i===profile.length-1&&cap)this.panel(ring,mat||c);
      prev=ring;
    }
  }
  tube(a,b,r,c,n=8,r2=r,cap=true,smooth=true){
    const d=sub(b,a);
    this.turn(a,d,[[0,r],[Math.hypot(...d),r2]],c,n,cap,smooth);
  }
  pipe(points,r,c,n=7){
    for(let i=1;i<points.length;i++)this.tube(points[i-1],points[i],r,c,n,r,false);
  }
  loop(ctr,axis,r,thickness,c,n=15){
    const profile=[];
    for(let i=0;i<=6;i++)profile.push([Math.sin(i*TAU/6)*thickness,r+Math.cos(i*TAU/6)*thickness]);
    this.turn(ctr,axis,profile,c,n,false);
  }
  orb(ctr,radii,c,n=12,m=8){
    const base=this.positions.length/3;
    for(let j=0;j<=m;j++){
      const phi=PI*j/m-PI*.5;
      for(let i=0;i<n;i++){
        const a=i*TAU/n,dir=[Math.cos(phi)*Math.sin(a),Math.sin(phi),Math.cos(phi)*Math.cos(a)];
        const p=dir.map((t,k)=>radii[k]*t),normal=unit(dir.map((t,k)=>t/radii[k]));
        this.vertex(add(ctr,p),normal,c);
        if(j!==0){
          const k=base+(j-1)*n+i,l=base+(j-1)*n+(i+1)%n;
          if(j>1)this.indices.push(k,l,l+n);
          if(j<m)this.indices.push(k,l+n,k+n);
        }
      }
    }
  }
  // Join profiles with matching vertex order into a tapered shell.
  loft(rows,paint,cap=true){
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1],b=rows[i];
      for(let j=0;j<a.length;j++){
        const k=(j+1)%a.length;
        this.panel([a[j],a[k],b[k],b[j]],typeof paint==='function'?paint(i-1,j):paint);
      }
    }
    if(cap){this.panel(rows[0],typeof paint==='function'?paint(0,-1):paint);
      this.panel(rows.at(-1),typeof paint==='function'?paint(rows.length-2,-1):paint);}
  }
  mesh(name='',shadow=true){
    const g=new T.BufferGeometry();
    const encoded=visibility[name+'@'+this.positions.length/3];
    if(encoded){
      const ao=atob(encoded);
      for(let i=0;i<ao.length;i++){
        const scale=ao.charCodeAt(i)/255;
        this.colors[i*3]*=scale;this.colors[i*3+1]*=scale;this.colors[i*3+2]*=scale;
      }
    }
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(this.normals,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));
    labelSurfaces(name,this.surfaces);
    g.setAttribute('surface',new T.Float32BufferAttribute(this.surfaces,4));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uvs,2));
    g.setIndex(this.indices);
    g.computeBoundingSphere();
    const mesh=new T.Mesh(g,finish());
    mesh.castShadow=shadow;mesh.receiveShadow=true;mesh.name=name;
    return mesh;
  }
}
