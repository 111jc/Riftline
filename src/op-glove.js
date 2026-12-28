// Anatomical left-hand rest mesh with an independently authored binding for
// each grip. All shapes share indices, enabling GPU finger and thumb blends.
// Distances are millimetres, as in Batch. Right-hand winding is reversed.
import * as T from 'three';
import {rest,bind,tri,skin} from './op-glove-data.js';
import {surface,clamp} from './op-geometry.js';
const vec=(...v)=>new T.Vector3(...v),from=a=>vec(...a);
const widthAxis=vec(1,0,0),palmAxis=vec(0,1,0);
const heights=[31,9,-12,-32];
const reference=bind.map(([a,b],i)=>frame(from(a),from(b),i>=5&&i<8?palmAxis:widthAxis));
function frame(a,b,side){
 const d=b.clone().sub(a),len=d.length();d.normalize();
 const n=vec().crossVectors(d,side).normalize(),r=vec().crossVectors(n,d);
 return {a,d,len,r,n};
}
function joints(pose,opt){
 const under=pose==='support',trigger=pose==='trigger',pinch=pose==='pinch',
  fist=pose==='fist',climb=pose==='climb',guard=pose==='guard',pistol=pose==='pistol',
  magazine=pose==='mag'||pose==='open',vertical=pose==='vertical',knife=pose==='knife';
 const curl=clamp(opt.curl??(pose==='open'||guard||climb?0:1));
 let W=from(under?[-64,-43,60]:trigger?[-43,-122,104]:pistol?[-55,-34,65]:
  magazine?[-54,-28,62]:pinch?[-57,-37,72]:vertical?[-48,-25,64]:[19*-1,-9,88]);
 // R points to the index side of the palm, F from wrist to knuckles.
 const R=under?vec(0,.05,-1):climb||guard?vec(1,0,0):trigger?vec(-.015,1,.155):knife?vec(-.018,1,.416):vec(0,1,0);
 R.normalize();
 const F=under?vec(1,-.09,-.28):climb||guard?vec(.09,.02,-1):vec(.085,.1,-1);
 const P=vec().crossVectors(F,R).normalize();F.crossVectors(R,P).normalize();
 if(knife)W.set(-26,-46,69);
 const finger=[];
 let spread=heights;
 const width=(opt.width??(pistol?65:vertical?32:magazine?32:trigger?35:31))/2;
 const depth=(opt.depth??(pistol?70:vertical?34:magazine?65:trigger?52:36))/2;
 const paths=[];
 function hand(i) {
  const y=spread[i],short=[.92,1,.94,.77][i],drop=i===3?7:i===2?2:0;
  if(under){
   const z=[-34,-12,9,29][i];
   return [[6,-45,z],[30,-36,z],[36,-14-drop,z],[28,-13+19*short-drop,z-1]];
  }
  if(climb||guard){
   const x=y-15,slant=(1.4-i)*4;
   return [[x,2,-5+drop],[x+slant,-15,-30+drop],[x+slant,-31,-41+drop],[x+slant,-52,-41+drop]];
  }
  if(fist){
   const ky=y-(1-i)*.4,stagger=[1,0,3,8][i];
   return [[-20,ky,-13+stagger],[5,ky,-32+stagger],[22,ky-1,-16+stagger],[10,ky-1,3+stagger]]
  }
  if(pinch){
   if(i===0)return [[-28,13,34],[-17,12,10],[-6,8,-6],[10,8,-9]];
   return [[-21,y-5,10+drop],[-1,y-8,-9+drop],[19,y-7,2+drop],[10,y-6,20+drop]];
  }
  if(trigger){
   if(i===0)return [[-27,-67,6],[-24,-62,-16],[-8,-60,-25],[5,-61,-20]];
   // The three lower fingers wrap the raked front strap, not the magazine.
   const v=[0,-90,-111,-130][i],z=[0,7,13,20][i];
   return [[-25,v,z+12],[-15,v-1,z-13],[8,v,z-13],[19,v+2,z+7]];
  }
  const cy=trigger?[-64,-89,-110,-130][i]:y;
  const cx=trigger?-4:0,cz=trigger?32+i*4:0;
  const half=width,front=depth;
  const startX=-(half+10),startZ=-front+10+drop;
  const wide=(magazine||pistol),trim=i===3?6:i===0?1:0;
  const reach=wide?Math.min(half+6,19):half+6;
  return [
    [startX,cy,startZ],[-half+9-trim,cy-1,-front-8+drop*.6],
    [reach-7-trim,cy-2,-front-6+drop*.4],[reach+3-trim*.65,cy-3,-front+14-drop*.18]
  ].map(([x,y,z])=>[x+cx,y,z+cz]);
 }
 for(let i=0;i<4;i++){
  const path=hand(i).map(from);
  const len=[[27,22,21],[32,25,24],[28,23,23],[22,17,19]][i];
  const root=path[0];
  const opened=under?vec(1,.16,0):climb?vec(.03*(1.4-i),0,-1):guard?vec((1.5-i)*.16,-.12,-1):vec(.19+.052*i,.08-i*.08,-1);
  let relaxed=root.clone();
  for(let j=1;j<4;j++){
   const d=opened.clone().addScaledVector(P,(j-1)*.13).normalize();
   relaxed.addScaledVector(d,len[j-1]);
   path[j].lerp(relaxed,1-curl);
  }
  paths.push(path);
 }
 const thumbPose=under?[[-50,-32,20],[-48,-10,9],[-39,9,-14],[-33,10,-37]]:
   trigger?[[-19,-95,71],[-5,-74,65],[18,-64,46],[22,-64,21]]:
   (climb||guard)?[[4,-12,58],[23,-13,45],[45,-13,17],[51,-17,-6]]:
   fist?[[-2,13,56],[13,24,33],[27,14,1],[27,-8,-15]]:
   pinch?[[-28,1,55],[-22,-5,34],[-8,-8,11],[9,-7,-4]]:
   pistol?[[-43,6,41],[-41,26,22],[-39,34,-9],[-35,31,-39]]:
   magazine?[[-width-4,9,depth+13],[-width+8,31,depth+12],[width-7,42,depth+7],[width+8,43,depth-10]]:
   [[-6,15,58],[11,29,43],[width+10,27,11],[width+14,7,-7]];
 const thumb=thumbPose.map(from);
 for(let i=1;i<4;i++){
  const open=under?vec(-62,-25+i*9,23-i*20):guard||climb?vec(8+16*i,-11-3*i,61-i*25):
    thumb[0].clone().add(vec(2*i,25*i,-8*i));
  thumb[i].lerp(open,1-curl);
 }
 paths.unshift(thumb);
 function local(x,y,z){return W.clone().addScaledVector(R,x).addScaledVector(P,y-7).addScaledVector(F,z)}
 const avg=paths.slice(1).reduce((v,p)=>v.add(p[0]),vec()).multiplyScalar(.25);
 const origin=local(0,7,0);
 const mid=origin.clone().lerp(avg,.31).addScaledVector(P,4.1);
 const base0=mid.clone().addScaledVector(R,-3).addScaledVector(P,6);
 finger.push(frame(W.clone().addScaledVector(P,-7),base0,R));
 for(let i=1;i<=4;i++){
  const m=base0.clone().addScaledVector(R,i<=2?7:-12);
  finger.push(frame(m,paths[i][0],R));
 }
 for(let i=0;i<5;i++)for(let j=0;j<3;j++){
  const guide=i?R:P;
  const segment=frame(paths[i][j],paths[i][j+1],guide);
  if(!i){
   const old=reference[5+j];
   const map=v=>R.clone().multiplyScalar(v.x).addScaledVector(P,v.y).addScaledVector(F,v.z);
   const base=map(old.d),turn=new T.Quaternion().setFromUnitVectors(base,segment.d);
   segment.r.copy(map(old.r)).applyQuaternion(turn);
   segment.n.crossVectors(segment.d,segment.r).normalize();
  }
  finger.push(segment);
 }
 return {finger,W,R,P,F,paths,under,climb:climb||guard};
}
const cloth=surface(0x554f3e,.84,.015,16);
const cache=new Map();
function bakePose(pose,opt){
 const spec=joints(pose,opt),{finger,W,R,P,F}=spec;
 const p=vec(),delta=vec(),result=vec();
 const count=rest.length/3,positions=new Float32Array(rest.length);
 for(let j=0;j<count;j++){
  p.set(rest[j*3]*.01,rest[j*3+1]*.01,rest[j*3+2]*.01);
  result.set(0,0,0);
  for(let l=0;l<4;l++){
   const mass=skin[j*8+l+4]/255;if(!mass)break;
   const index=skin[j*8+l],a=reference[index],b=finger[index];
   delta.copy(p).sub(a.a);
   const along=delta.dot(a.d)/a.len;
   const depth=delta.dot(a.n);
   const width=delta.dot(a.r);
   const u=index>4?(index<8?1.13:1.21):1.065;
   const t=index>4?(index<8?1.17:1.29):1.42;
   if(!index){
    result.addScaledVector(W,mass).addScaledVector(R,p.x*1.09*mass)
     .addScaledVector(P,(p.y-7+Math.min(p.z,0)*.23)*1.21*mass).addScaledVector(F,p.z*mass);
   }else{
    result.addScaledVector(b.a,mass).addScaledVector(b.r,width*u*mass)
     .addScaledVector(b.n,depth*t*mass).addScaledVector(b.d,along*b.len*mass);
   }
  }
  result.toArray(positions,3*j);
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(positions,3));
 geometry.setIndex(new T.BufferAttribute(tri,1));geometry.computeVertexNormals();
 return {geometry,spec};
}
export function buildGlove(g,side,pose,opt={}){
 const key=[pose,opt.width,opt.depth,opt.curl].join('/');
 if(!cache.has(key))cache.set(key,bakePose(pose,opt));
 const {geometry,spec}=cache.get(key);
 const mirror=-side;
 const v0=g.p.length/3,offset=g.indices.length;
 g.merge(geometry,cloth,[0,0,0],null,[mirror,1,1]);
 if(mirror<0)for(let j=offset;j<g.indices.length;j+=3){
  const n=g.indices[j+2];g.indices[j+2]=g.indices[j+1];g.indices[j+1]=n;
 }
 finishGlove(g,v0,geometry,spec,mirror);
 const wrist=spec.W.toArray();wrist[0]*=mirror;
 return {wrist};
}


// Project raised panels onto the bind mesh once, and retain the barycentric
// anchors across all weapon poses instead of floating rigid knuckle shells.
const anchors=new Map();
function anchor(x,z){
 const key=x+','+z;
 if(anchors.has(key))return anchors.get(key);
 let back=Infinity,hit;
 for(let i=0;i<tri.length;i+=3){
  const a=3*tri[i],b=3*tri[i+1],c=3*tri[i+2];
  const ax=rest[a],az=rest[a+2],bx=rest[b]-ax,bz=rest[b+2]-az,cx=rest[c]-ax,cz=rest[c+2]-az;
  const det=bx*cz-bz*cx;if(!det)continue;
  const u=((100*x-ax)*cz-(100*z-az)*cx)/det,v=(bx*(100*z-az)-bz*(100*x-ax))/det;
  if(u<0||v<0||u+v>1)continue;
  const y=rest[a+1]*(1-u-v)+rest[b+1]*u+rest[c+1]*v;
  if(y>=back)continue;
  back=y;hit=[a/3,b/3,c/3,1-u-v,u,v];
 }
 if(!hit){
  let best=Infinity;
  for(let i=0;i<rest.length;i+=3){
   const d=(x-rest[i]*.01)**2+(z-rest[i+2]*.01)**2+Math.max(0,rest[i+1]*.006);
   if(d<best){best=d;hit=[i/3,0,0,1,0,0]}
  }
 }
 anchors.set(key,hit);return hit;
}
const overlay=surface(0x272c2b,.61,.028,5),welt=surface(0x1b201e,.82,.01,7),twill=surface(0x746654,.91,.01,7);
function finishGlove(g,v0,geometry,spec,mirror){
 const {position,normal}=geometry.attributes;
 for(let i=0;i<position.count;i++){
  const x=rest[3*i]*.01,y=rest[3*i+1]*.01,z=rest[3*i+2]*.01;
  const finger=skin[i*8];
  const base=finger>=5?bind[finger][0][1]:Math.max(0,6-z*.12);
  g.uv[(i+v0)*2]=x*.004;
  g.uv[(i+v0)*2+1]=z*.004;
  g.a[4*(v0+i)+3]=clamp(.5+(base-y)*.048);
 }
 const at=(x,z,offset)=>{
  const p=vec(),n=vec(),m=anchor(x,z),tmp=vec();
  for(let j=0;j<3;j++){
   p.addScaledVector(tmp.fromBufferAttribute(position,m[j]),m[j+3]);
   n.addScaledVector(tmp.fromBufferAttribute(normal,m[j]),m[j+3]);
  }
  p.addScaledVector(n.normalize(),offset);p.x*=mirror;return p.toArray();
 };
 const pad=(x,z,rx,rz,slope,h,m)=>{
  const count=g.tier>0?16:10,pts=[],indices=[];
  const profiles=[[1,-.74],[1,.76],[.84,h*.75],[.51,h],[.075,h*1.06]];
  for(let r=0;r<profiles.length;r++){
   const [scale,lift]=profiles[r];
   for(let i=0;i<count;i++){
    const a=i*Math.PI*2/count;
    const dx=Math.cos(a),dz=Math.sin(a);
    const xx=Math.sign(dx)*Math.pow(Math.abs(dx),.77)*rx*scale;
    const zz=Math.sign(dz)*Math.pow(Math.abs(dz),.77)*rz*scale;
    pts.push(...at(x+xx+slope*zz,z+zz,lift));
    const k=r*count+i,next=r*count+(i+1)%count;
    if(r)indices.push(k-count,next-count,k,k,next-count,next);
   }
  }
  const k=count*(profiles.length-1);
  for(let j=1;j<count-1;j++)indices.push(k,k+j,k+j+1);
  if(mirror<0)for(let j=0;j<indices.length;j+=3){const t=indices[j+1];indices[j+1]=indices[j+2];indices[j+2]=t}
  const patch=new T.BufferGeometry();
  patch.setAttribute('position',new T.Float32BufferAttribute(pts,3));patch.setIndex(indices);patch.computeVertexNormals();
  g.merge(patch,m);
 };
 for(const [x,z,r,s] of [[30,92,8,.2],[8,93,9,0],[-11,89,8.42,-.16],[-29,82,6.35,-.18]]){
  pad(x,z,r+.91,12.55,s,3,welt);
  pad(x,z,r,11.29,s,5.08,overlay);
  if(g.tier>0){
   for(let j=0;j<3;j++){
    const y=z-11.7-j*3.3;
    g.hose([at(x+s*(y-z)-r*.66,y,.51),at(x+s*(y-z),y-1.4,1.47),at(x+s*(y-z)+r*.66,y,.55)],.91,welt,5);
   }
  }
 }
 // Low profile wrist closure and twin rows of stitching follow hand curvature.
 const track=(start,end,y,off,amt)=>Array.from({length:amt},(_,j)=>{
   const x=start+(end-start)*j/(amt-1);
   return at(x,y+.074*x,off)
 });
 for(const [x,z,len] of [[38,94,26],[8,97,27],[-14,94,22],[-31,85,19]]){
  const a=[];for(let i=0;i<5;i++)a.push(at(x+(x*.0031)*len*i/4,z+len*i/4,1.02));
  g.hose(a,1.11,welt,5);
 }
 for(const z of [20,37]){
  g.hose(track(-26,26,z,1.29,13),1.34,welt,6);
  if(g.tier>0){
   for(let j=0;j<12;j++)g.hose(track(-24+4*j,-21.7+4*j,z+1.4,1.66,2),.42,twill,4);
  }
 }
}
