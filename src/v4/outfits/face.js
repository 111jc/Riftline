// Mission heads are formed directly from the game's CC0 MakeHuman data.
// Distances in the sculpt and strand code are millimetres in Faultline bind space.
import * as T from 'three';
import {triangles,shapes} from '../../op-actor-face-data.js';
import {palette} from './shared-palette.js';
import {faceLOD} from './face-lod.js';
import {growHair} from './face-hair.js';
import {createPlait} from './face-braid.js';
import {makeFaceMaterial} from './face-surface.js';

// Shape blend, interpupillary half-distance, chin depth below the eye,
// jaw breadth, nose/cheek relief, hair, iris and stubble. IDs remain independent
// of the mission gear and of the ordering of the game's old save slots.
const profiles=[
  null,
  [[.81,0,0,.19,0],31.0,112,1.036, .7, .7,0x231e1b,0x503222,.37],
  [[0,.84,0,0,.16],30.6,108,1.002,1.1,1.1,0x211d20,0x462c23,.00],
  [[.13,0,.14,.73,0],31.2,114,1.055,1.6,-.65,0x343033,0x5e402d,1.00],
  [[0,.31,.39,0,.30],31.3,110,.988,-.4,1.6,0x271e1d,0x472d21,.00],
  [[.29,0,.38,.33,0],31.7,115,1.075,.4,.6,0x2d241f,0x5a452c,.55],
  [[0,.14,0,0,.86],30.4,108,.985,-.4,.7,0xb3a08d,0x4b6778,.00],
  [[.51,0,.32,.17,0],30.8,113,1.029,-.9,1.1,0x16171a,0x41291d,.46],
  [[0,.22,.09,.12,.57],30.8,111,1.063,.5,.5,0x2e2625,0x59402b,.00]
];
const bytes=s=>(Uint8Array.fromBase64?Uint8Array.fromBase64(s):Uint8Array.from(atob(s),c=>c.charCodeAt(0))).buffer;
const forms=[],lods=[],cache=new Map();
const form=i=>forms[i]??=new Int16Array(bytes(shapes[i]));
export const skinColor=id=>palette(id).skin;
const fit=(a,b,x)=>Math.max(0,Math.min(1,(x-a)/(b-a)));
function smooth(a,b,x){const f=fit(a,b,x);return f*f*(3-2*f)}
const bell=(t,r)=>Math.exp(-((t/r)**2));
const mix=(a,b,t)=>a+(b-a)*t;
function layout(level){
  if(lods[level])return lods[level];
  const ids=new Uint16Array(bytes(level===2?triangles:faceLOD[level]));
  const map=new Map(),order=[],index=[];
  for(const id of ids){
    if(!map.has(id)){map.set(id,order.length);order.push(3+3*id)}
    index.push(map.get(id));
  }
  return lods[level]={order,index,map};
}
const blended=[];
function headShape(ch){
  if(blended[ch])return blended[ch];
  const base=form(0),f=new Float32Array(base.length);
  const parts=profiles[ch][0];
  for(let i=0;i<parts.length;i++)if(parts[i]){
    const d=form(i+1),w=parts[i]*.01;
    for(let j=0;j<f.length;j++)f[j]+=w*d[j];
  }
  let top=0,chin=0,back=0,nose=0,width=0;
  for(let i=3;i<f.length;i+=3){
    const x=Math.abs(f[i]),y=f[i+1]-f[1],z=f[i+2]-f[2];
    top=Math.max(top,y);
    if(z>5&&x<30)chin=Math.max(chin,-y);
    back=Math.max(back,-z);nose=Math.max(nose,z);
    if(y> -65)width=Math.max(width,x);
  }
  return blended[ch]={f,top,chin,back,nose,width};
}

// One draw per head, including the eye shells, dynamic lids, braids and curls.
// Bone indices are looked up on the actual V4 skeleton to tolerate re-packing.
function geometry(entry,level,bones){
  const ch=Number(entry.ch.slice(2)),[,half,height,jaw,bridge,fullness]=profiles[ch];
  const {f,top,chin,back,nose,width}=headShape(ch),neutral=form(0);
  const {order,index,map}=layout(level);
  const positions=[],feature=[],motion=[],joints=[],weights=[],idx=index.slice();
  const faceMaterialZ=83.5,eyeY=1710;
  const vertex=(x,y,z,u,v,w,head=1,neck=0,blink=0,close=0,tension=0)=>{
    const id=positions.length/3;
    positions.push(x*.001,y*.001,z*.001);
    feature.push(u,v,w);
    motion.push(blink*.001,close*.001,tension*.001);
    joints.push(bones[0],bones[1],bones[2],0);
    weights.push(head,neck,Math.max(0,1-head-neck),0);
    return id;
  };
  const sy=height/chin,sx=half/f[0];
  for(const i of order){
    const X=neutral[i]*.01,Y=(neutral[i+1]-neutral[1])*.01,Z=(neutral[i+2]-neutral[2])*.01;
    const ax=Math.abs(X),front=smooth(-51,-4,Z);
    const dx=f[i],dy=f[i+1]-f[1],dz=f[i+2]-f[2];
    const temple=smooth(36,82,ax);
    const lateral=1+(jaw-1)*smooth(-12,-73,Y)*smooth(-128,-83,Y)*front;
    let x=dx*mix(sx,84/width,temple)*lateral;
    let y=eyeY+dy*mix(sy,110/top,smooth(12,73,Y));
    let z=faceMaterialZ+dz*mix(1,175/back,smooth(12,130,-dz));
    z+=(33.5-nose+bridge)*smooth(22,43,Z)*bell(X,17)*bell(Y+34,32);
    z+=front*fullness*bell(ax-44,20)*bell(Y+23,21);
    // Add small asymmetries in soft features while preserving the shared rig.
    y+=.65*Math.sin(ch*1.75)*Math.sign(X)*front*bell(ax-31,13)*bell(Y-12,14);
    if(ch===4)z+=1.85*front*bell(X,25)*bell(Y+69,12);
    if(ch===3){
      z+=1.12*front*bell(ax-23,17)*bell(Y-13,9);
      y-=.9*front*bell(ax-12,10)*bell(Y-15,12);
      const edge=-74+.55*ax-4*bell(ax-10,12);
      const tuft=smooth(edge+7,edge-22,Y)*smooth(-79,-27,Z)*smooth(-127,-105,Y)*(1-.98*bell(ax,23)*bell(Y+69,11));
      x+=Math.sign(x)*4*tuft*smooth(18,61,ax);z+=6.2*tuft;
      y-=7*tuft*smooth(-85,-111,Y);
    }
    // The original head crop ends in a ragged shoulder ring. Tuck that loop
    // inside the storm collar while preserving the neck-to-jaw transition.
    const neck=smooth(-99,-135,Y)*smooth(0,-41,Z);
    const ring=Math.max(.01,Math.hypot(X,Z+100));
    x=mix(x,57*X/ring,neck);
    z=mix(z,60*(Z+100)/ring,neck);
    y=mix(y,1500+(Y+135)*.4,neck);
    const headW=Math.max(smooth(1545,1650,y),smooth(17,66,z));
    const neckW=(1-headW)*smooth(1497,1554,y);
    const eye=bell(ax-31,15)*smooth(3,10,Z);
    const upper=eye*smooth(.1,2.75,Y)*smooth(15,5,Y);
    const lower=eye*smooth(-.15,-3.5,Y)*smooth(-14,-5,Y);
    const brow=front*bell(ax-22,21)*bell(Y-16,10);
    const lip=front*bell(ax-19,8)*bell(Y+66,5.4);
    // Ease the contact between the lips.
    const lipEdge=front*bell(ax,30)*bell(Y+67,6.9)*smooth(9,16,Z);
    y+=lipEdge*(.93-1.77*smooth(-68.2,-66.99,Y));
    y-=.53*upper-.23*lower;
    if(ch===2||ch===6||ch===8)y-=.14*upper;
    if(ch===3)y+=.16*upper;
    if(ch===2||ch===4||ch===8||ch===3)x*=1+.077*front*bell(Y+67,10)*bell(ax-18,18);
    // Preserve the shallow bow and asymmetric resting tension of the lips.
    const mouth=front*bell(Y+66,10);
    y+=mouth*(.64*bell(ax-7,5)-.39*bell(ax,4)-.54*bell(ax-20,4)+.32*Math.sign(X)*bell(ax-16,7));
    if(ch===8)y+=.67*front*bell(ax-32,19)*bell(Y-2,22)*(X>0?1:-1);
    const lidClose=-8.35*upper+2.15*lower;
    vertex(x,y,z,X,Y,Z,headW,neckW,lidClose,1.3*upper+.8*lower,-1.78*brow-.92*lip-.57*upper);
  }
  // Recessed corneal shells. Only the visible hemisphere is needed. The
  // centre is set from the same shape datum used by the lids and iris shader.
  for(const side of [-1,1]){
    const n=[8,14,24][level],m=[3,5,9][level];
    const eyeRadius=14.65;
    const origin=vertex(side*half,eyeY,faceMaterialZ+eyeRadius,0,0,1000+side);
    for(let r=1;r<=m;r++)for(let k=0;k<n;k++){
      const a=k*Math.PI*2/n,b=r/m*1.63,xx=Math.sin(b)*Math.cos(a),yy=Math.sin(b)*Math.sin(a);
      vertex(side*half+xx*15.36,eyeY+yy*14.8,faceMaterialZ+eyeRadius*Math.cos(b),xx,yy,1000+side);
      const p=origin+1+(r-1)*n+k,q=origin+1+(r-1)*n+(k+1)%n;
      if(r===1)idx.push(origin,p,q);else idx.push(p-n,p,q,p-n,q,q-n);
    }
  }
  // Upper-lid edge loops on the neutral CC0 crop. Anchor lash roots to
  // those exact vertices and use the identical blink and tension deltas.
  if(level===2){
    for(const side of [-1,1]){
      const edge=side>0?[2276,2272,2269,2264,2212,2213,3257,2223,2226,2229,2232,2235]
        :[66,62,59,54,2,1,1144,13,16,19,22,25];
      const samples=edge.map(i=>map.get(i)*3);
      const base=positions.length/3,stops=44;
      for(let j=0;j<=stops;j++){
        const v=j/stops,h=v*(edge.length-1),m=Math.min(edge.length-2,Math.floor(h)),p=samples[m],q=samples[m+1];
        const read=(data,k)=>mix(data[p+k],data[q+k],h-m)*1000;
        const x=read(positions,0),y=read(positions,1),z=read(positions,2);
        const a=read(motion,0),b=read(motion,1),c=read(motion,2);
        const profile=Math.pow(Math.max(0,Math.sin(v*Math.PI)),.49)*(.55+.66*v);
        const length=profile*(entry.sex==='女'?3.07:2.11)*(.84+.16*Math.sin(j*2.11));
        const vertical=length*(.34+.15*v);
        vertex(x,y-.21,z-.24,0,0,-4050,1,0,a,b,c);
        vertex(x+side*length*v*.7,y+vertical,z+length,j*.25,1,-4050,1,0,a-.65*vertical,b,c);
        if(j<stops){
          const l=base+j*2;
          if(side>0)idx.push(l,l+2,l+1,l+1,l+2,l+3);
          else idx.push(l,l+1,l+2,l+1,l+3,l+2);
        }
      }
    }
  }
  // The source head is a cropped body shell with a hollow throat. Close the
  // oral recess behind the contact line so light cannot leak up from below.
  const lipStart=positions.length/3;
  for(let i=0;i<=6;i++){
    const x=(i-3)*10,z=82-x*x*.009;
    vertex(x,1619,z,0,0,-3000);vertex(x,1662,z,0,0,-3000);
    if(i>0){const k=lipStart+2*i;idx.push(k-2,k,k+1,k-2,k+1,k-1)}
  }
  const plait=growHair({level,entry,ch,vertex,positions,idx});
  const g=new T.BufferGeometry();
  if(plait)g.userData.plait=plait;
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('faceCoord',new T.Float32BufferAttribute(feature,3));
  g.setAttribute('faceMotion',new T.Float32BufferAttribute(motion,3));
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  g.setIndex(idx);
  g.computeVertexNormals();g.computeBoundingSphere();
  g.name='V4 | '+entry.ch+' | head '+level;
  return g;
}

function evict(key,item){
  if(item.refs||cache.get(key)!==item)return;
  clearTimeout(item.timer);
  for(const o of item.pool){o.mat.dispose();o.plait?.mesh.dispose()}
  item.geo.dispose();cache.delete(key);
}
function release(key,item,mat,anim,plait){
  item.pool.push({mat,anim,plait});
  if(--item.refs)return;
  // Reuse recently seen hair geometry and compiled skins across LOD boundaries.
  item.timer=setTimeout(()=>evict(key,item),9000);
  item.timer.unref?.();
}
export function disposeIdleFaces(){
  for(const [key,item] of cache)evict(key,item);
}
export function dressFace(rig){
  const {body,entry,lod}=rig;
  if(entry.original)return {update(){},dispose(){}};
  const ch=Number(entry.ch.slice(2));
  if(!profiles[ch])throw new Error('Unknown V4 identity '+entry.ch);
  const sample=body.getObjectByName('Yoke')||body.getObjectByProperty('isSkinnedMesh',true);
  const sk=sample.skeleton;
  const bones=['Head','Neck','Chest'].map(n=>sk.bones.indexOf(rig.bones[n]));
  if(bones.some(i=>i<0))throw new Error('V4 head requires Head, Neck and Chest');
  const level=lod==='far'?0:lod==='mid'?1:2;
  // Uncovered curls and the low helmet bun have their own envelopes.
  const hair=(entry.id==='OP11'||entry.id==='OP12')?entry.id:entry.ch;
  const id=hair+':'+level+':'+bones.join(',');
  let value=cache.get(id);
  if(!value){
    value={geo:geometry(entry,level,bones),refs:0,pool:[],timer:null};
    cache.set(id,value);
  }else clearTimeout(value.timer);
  value.refs++;
  const previous=value.pool.pop();
  const anim=previous?.anim||new T.Vector4();
  anim.set(0,0,0,0);
  const mat=previous?.mat||makeFaceMaterial(ch,skinColor(entry.id),profiles[ch],anim);
  const plait=previous?.plait||createPlait(value.geo);
  plait?.update(rig);
  const face=new T.SkinnedMesh(plait?.mesh||value.geo,mat);
  face.name='V4 '+entry.ch+' | head';
  face.receiveShadow=true;face.castShadow=sample.castShadow;
  face.userData.slot='head';face.userData.outfit=entry.id;
  face.bind(sk,sample.bindMatrix);
  face.boundingSphere=new T.Sphere(new T.Vector3(0,.95,0),1.5);
  body.add(face);
  let t=0,disposed=false;
  return {
    update(dt=0,state={},pose={}){
      if(disposed)return;
      plait?.update(rig);
      t=state.clip&&Number.isFinite(pose.phase)?pose.phase*(pose.duration||1):(state.time??t+dt);
      const down=pose.name==='Down'?pose.phase||0:state.death||0;
      const tension=Math.min(1,(state.hit||0)+.37*(state.shoot||0));
      // Absolute playback time keeps original/optimized, scrubbing and LOD in sync.
      const step=3.5+.17*(ch%5),age=(t+ch*.83)%step;
      const blink=smooth(.112,.018,Math.abs(age-.172));
      const focus=(state.aiming||pose.armed) ? .27 : 1;
      const shift=t*1.13+ch*2.49;
      const gaze=.081*Math.tanh(5*Math.sin(shift))+.033*Math.sin(shift*2.8);
      anim.set(Math.min(1,blink+.33*tension+smooth(.47,.8,down)),
        focus*gaze+(pose.gazeX||0),focus*(.018*Math.cos(shift*1.73)-.015)+(pose.gazeY||0),tension);
    },
    dispose(){
      if(disposed)return;
      disposed=true;
      face.removeFromParent();release(id,value,mat,anim,plait);
    }
  };
}
export function faceStats(){
  let heads=0,triangles=0,bytes=0,idle=0,materials=0,geometries=0;
  for(const {refs,geo,pool} of cache.values()){
    heads+=refs;triangles+=geo.index.count/3;if(!refs)idle++;
    const copies=geo.userData.plait?1+refs+pool.length:1;
    materials+=refs+pool.length;geometries+=copies;
    for(const attr of [geo.index,...Object.values(geo.attributes)])bytes+=attr.array.byteLength*copies;
  }
  return {heads,templates:cache.size,geometries,triangles,bytes,idle,materials};
}
