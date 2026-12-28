// Scanned CC0 objects. Loading is lazy, per field and fully offline.
// Textures, vertex normals and UV seams survive simplification. All instances
// of one material are sent through the field builder in a single draw call.
import {Texture,TextureLoader,MeshStandardMaterial,SRGBColorSpace,RepeatWrapping} from 'three';
import {models,maps} from './field-scan-data.js';
const bank=new Map();
function decode(text,type){
 const raw=atob(text),b=new Uint8Array(raw.length);
 for(let j=0;j<b.length;j++)b[j]=raw.charCodeAt(j);
 return new type(b.buffer)
}
function source(id){
 let src=bank.get(id);
 if(src)return src;
 const [name,data,tris,dims]=models[id];
 const decoded=decode(data,Int16Array),idx=decode(tris,Uint16Array);
 const pos=[],norm=[],uv=[],shades=[];
 for(let i=0;i<decoded.length;i+=8){
  pos.push([decoded[i]/60000,decoded[i+1]/30000,decoded[i+2]/60000]);
  norm.push([decoded[i+3]*dims[0],decoded[i+4]*dims[1],decoded[i+5]*dims[2]]);
  uv.push([decoded[i+6]/15000,decoded[i+7]/15000]);
  shades.push(.64+.36*Math.min(1,decoded[i+1]/10200));
 }
 src={name,idx,pos,norm,uv,shades};bank.set(id,src);return src;
}
function texture(s,url,srgb){
 let done;
 const ready=new Promise(ok=>done=ok);
 const t=typeof document==='undefined'?new Texture():new TextureLoader().load(url,()=>done(),undefined,()=>done());
 if(typeof document==='undefined')done();
 if(srgb)t.colorSpace=SRGBColorSpace;
 t.flipY=false;t.wrapS=t.wrapT=RepeatWrapping;t.anisotropy=4;
 (s.zoneTextures??(s.zoneTextures=new Set())).add(t);s.ready=Promise.all([s.ready,ready]);
 return t;
}
function place(ctx,id,x,y,z,w,h,d,a=0,tint=0xffffff){
 const {surfaces:s,g}=ctx;
 const {name,idx,pos,norm,uv,shades}=source(id),key='scan-'+name;
 if(!s.materials[key]){
  const stone=/rock|boulder/.test(name),metal=/hydrant|trash_can|barrel/.test(name);
  const [diff,nor]=maps[name];
  const mat=new MeshStandardMaterial({vertexColors:true,map:texture(s,diff,true),
    normalMap:texture(s,nor,false),roughness:stone?.92:metal?.68:.81,metalness:metal?.22:0});
  mat.normalScale.setScalar(stone?1.11:.75);
  s.materials[key]=mat;
 }
 const ca=Math.cos(a),sa=Math.sin(a);
 const pts=pos.map(([u,v,t])=>[x+ca*u*w+sa*t*d,y+v*h,z+ca*t*d-sa*u*w]);
 const ns=norm.map(([u,v,t])=>{
  u/=w;v/=h;t/=d;const inv=1/(Math.hypot(u,v,t)||1);
  return [(ca*u+sa*t)*inv,v*inv,(ca*t-sa*u)*inv]
 });
 g.indexed(key,tint,pts,ns,uv,idx,shades);
 return {pts,idx}
}
const moss=['mossA','mossB','mossC','mossD','mossE','mossF'],sand=['aridA','aridB'];
export function rockScan(ctx,owner,x,y,z,w,h,d){
 const jungle=ctx.zone===6;
 const i=Math.abs(Math.round(x*23+z*59+h*211)),id=jungle?moss[i%6]:sand[i%2];
 const [, , ,size]=models[id];
 const swap=(size[0]>size[2])!==(w>d);
 const yaw=(swap?Math.PI*.5:0)+(i&4?Math.PI:0);
 const bury=h*(jungle?.29:.23);
 const tint=jungle?[1.07,1.12,1.02]:[1.33,1.13,.98];
 const {pts,idx}=place(ctx,id,x,y-bury,z,(swap?d:w)*1.08,h+bury,(swap?w:d)*1.08,yaw,tint);
 const b=ctx.physics.hull([pts],'concrete',0,owner,idx);
 if(b)b.scan=id;
 ctx.g.card('contact',x,y+.014,z,w*1.29,d*1.19,'u',0,0x786e55,'grime');
}
// Fit two rows of stacked military cases inside existing destructible cargo.
// The support and its saved damage ID stay intact and take the whole stack with them.
export function cargoScan(ctx,b,x,y,z,w,h,d,seed){
 if(seed>.36)return false;
 const model=seed<.176?'case':'ammo';
 b.scan=model;
 const tone=seed<.1?[.92,1,.88]:[1,1,1];
 for(let row=0;row<2;row++)for(const side of [-1,1]){
  place(ctx,model,x,y+row*h*.5,z+side*d*.25,w-.012,h*.5,d*.5-.008,side<0?Math.PI:0,tone);
 }
 if(y<.1)ctx.g.card('contact',x,.012,z,w*1.47,d*1.45,'u',0,0x785934,'grime');
 return true
}

// Placed after the original map, so changing detail level never reorders
// destruction IDs. Leave doors, stairs, objectives and vehicle exits clear.
const sizes={
 hydrant:[.31,.92,.36,'metal',117],
 bin:[.66,.92,.57,'metal',46],
 sack:[.55,.58,.49,'wood',18],
 crate:[.49,.405,.62,'wood',26],
 cask:[.62,.94,.62,'metal',65]
};
export function streetScans(ctx){
 const {zone,physics:p,layout:l,detailInfo}=ctx;
 const reserve=[...l.teams.flat(),l.spawn,l.exit,...l.loot,...l.sites,...l.enemies,...l.barrels];
 function prop(id,x,z,a=0){
  const [w,h,d,mat,hp]=sizes[id];
  if(zone===0&&z>33&&Math.abs(x)<37)return false; // Leave the southern traversal course open.
  if(Math.max(Math.abs(x),Math.abs(z))>l.bound-1.35)return false;
  if(reserve.some(([u,v])=>Math.hypot(u-x,v-z)<2.08))return false;
  if(l.vehicles.some(([u,v],i)=>Math.hypot(u-x,v-z)<[7.5,6.5,10][i]))return false;
  if(p.boxes.some(b=>{
   const k=b.hull||b;
   return k.y0<h+.12&&k.y1>.09&&k.x0<x+w*.5+.057&&k.x1>x-w*.5-.057&&k.z0<z+d*.5+.057&&k.z1>z-d*.5-.057;
  }))return false;
  const b=p.add(x,h*.5,z,w,h,d,mat,hp);
  b.noCut=true;b.scan=id;
  if(id==='sack'){
   p.lathe(b,x,z,[[0,.18],[.106,.254],[.29,.244],[.49,.115],[.58,.05]],9)
  }else if(id==='hydrant'){
   p.lathe(b,x,z,[[0,.127],[.103,.137],[.15,.108],[.46,.112],[.48,.158],[.64,.158],[.67,.125],[.81,.125],[.92,.047]],12)
  }else if(id!=='crate'){
   const r=d*.49;
   p.lathe(b,x,z,[[0,r*.93],[h*.1,r],[h*.97,r],[h,r*.979]],12)
  }
  ctx.g.own(b,()=>{
   place(ctx,id,x,0,z,w,h,d,a);
   ctx.g.card('contact',x,.017,z,w*1.64,d*1.62,'u',0,0x635b50,'grime');
  });
  return true
 }
 if(zone===7){
  for(const sx of [-1,1])for(const sz of [-1,1]){
   for(const dist of [10.7,19.65,24.21])if(prop('hydrant',sx*5.88,sz*dist,sx>0?Math.PI:0))break;
   for(const dist of [18.31,14.52,29.08,11.7,26.45])if(prop('bin',sx*7.06,sz*dist)){
    prop('sack',sx*7.09,sz*(dist+.693),sx*.12);
    prop('crate',sx*7.09,sz*(dist-.76));
    break
   }
  }
 }
 let n=0;
 if([0,1,4,5,7].includes(zone))for(const {x,y,z,w,h,d} of detailInfo.crates){
  if(y>h*.5+.02||n>=8)continue;
  const side=n%2?-1:1;
  for(const [a,b] of [[side*(w*.5+.46),0],[0,-side*(d*.5+.47)],[-side*(w*.5+.46),0]]){
   if(prop(n%3?'cask':'crate',x+a,z+b,n%3?x*.72:0)){n++;break}
  }
 }
}
