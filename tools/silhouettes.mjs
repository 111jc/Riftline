import {deflateSync,crc32} from 'node:zlib';
import {gunGeometry,weapons} from '../src/op-weapons.js';
// Side elevation for the HUD and range. Rasterise the same geometry as the
// actual firearm so a reskin or model change cannot leave behind a wrong icon.
function word(n){const x=Buffer.alloc(4);x.writeUInt32BE(n>>>0);return x}
function chunk(kind,bytes){
 const payload=Buffer.concat([Buffer.from(kind),bytes]);
 return Buffer.concat([word(bytes.length),payload,word(crc32(payload))])
}
function png(w,h,raw){
 return Buffer.concat([
 Buffer.from('89504e470d0a1a0a','hex'),
 chunk('IHDR',Buffer.concat([word(w),word(h),Buffer.from([8,6,0,0,0])])),
 chunk('IDAT',deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}
function icon(id){
 const w=300,h=104,ss=3,width=w*ss,height=h*ss;
 const chunks=gunGeometry(id,0),geos=Object.entries(chunks).filter(([k])=>!['loader','holes'].includes(k)&&!(k==='mag'&&!weapons[id].loadedRound&&['pump','tubeLoad','breach','fixed','launcher'].includes(weapons[id].action))).map(([,g])=>g);
 const z=Buffer.alloc(width*height),pixels=Buffer.alloc((4*w+1)*h);
 let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity;
 for(const geom of geos){
  const p=geom.attributes.position.array;
  for(let i=0;i<p.length;i+=3){
   left=Math.min(left,p[i+2]);right=Math.max(right,p[i+2]);top=Math.max(top,p[i+1]);bottom=Math.min(bottom,p[i+1]);
  }
 }
 const scale=Math.min(width/(right-left),height/(top-bottom))*.957;
 if(!Number.isFinite(scale))throw Error('Bad dimensions '+id);
 const dx=(width-scale*(right-left))*.5,dy=(height-scale*(top-bottom))*.5;
 const x=new Float64Array(4),y=new Float64Array(4);
 for(const g of geos){
  const p=g.attributes.position.array,idx=g.index.array;
  for(let k=0;k<idx.length;k+=3){
   for(let j=0;j<3;j++){
    const base=idx[k+j]*3;x[j]=dx+(p[base+2]-left)*scale;y[j]=dy+(top-p[base+1])*scale;
   }
   x[3]=x[0];y[3]=y[0];
   const start=Math.ceil(Math.min(y[0],y[1],y[2])),end=Math.floor(Math.max(y[0],y[1],y[2]));
   for(let row=start;row<=end;row++){
    let lo=width,hi=0;
    for(let e=0;e<3;e++){
     if((y[e]<=row)===(y[e+1]<=row))continue;
     const u=x[e]+(x[e+1]-x[e])*(row-y[e])/(y[e+1]-y[e]);
     lo=Math.min(lo,u);hi=Math.max(hi,u)
    }
    if(hi>lo)z.fill(1,row*width+Math.floor(lo),row*width+Math.ceil(hi));
   }
  }
 }
 let area=0;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  let a=0;for(let v=0;v<ss;v++)for(let u=0;u<ss;u++)a+=z[(j*ss+v)*width+i*ss+u];
  const pos=j*(4*w+1)+1+i*4;pixels[pos]=223;pixels[pos+1]=232;pixels[pos+2]=233;pixels[pos+3]=Math.round(a*255/(ss*ss));area+=a;
 }
 if(area<width*height*.032)throw Error('Missing silhouette #'+id);
 return 'data:image/png;base64,'+png(w,h,pixels).toString('base64')
}
export const icons=weapons.map((w,i)=>icon(i));
