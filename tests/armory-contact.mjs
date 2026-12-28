import {weapons,gunGeometry} from '../src/op-weapons.js';
import assert from 'node:assert/strict';
// Rasterise each elevation at one pixel per millimetre. Small engraved
// glyphs are ignored. Detached hardware stays visible as a second island.
const requested=process.argv.slice(2);
const specSets=(requested.length?requested:['00000','11111','22222','33333','22224','33314']).map(s=>s.split('').map(Number));
function gaps(i,kit){
 const w=weapons[i],view=gunGeometry(i,0,kit);
 const W=2050,H=690,N=W*H;
 const bits=new Uint8Array(N),stack=new Uint32Array(N);
 for(const [name,g] of Object.entries(view)){
  if(['holes','loader'].includes(name)||name==='mag'&&!w.loadedRound&&['breach','fixed','launcher','tubeLoad','pump'].includes(w.action))continue;
  const p=g.attributes.position.array,data=g.index.array,gear=g.attributes.gear.array;
  for(let j=0;j<data.length;j+=3){
   if([3,10].includes(gear[4*data[j]+2]))continue;
   const a=3*data[j],b=3*data[j+1],c=3*data[j+2];
   const x=[p[a+2]*1000+1350,p[b+2]*1000+1350,p[c+2]*1000+1350,p[a+2]*1000+1350];
   const y=[300-p[a+1]*1000,300-p[b+1]*1000,300-p[c+1]*1000,300-p[a+1]*1000];
   for(let k=Math.ceil(Math.min(...y));k<=Math.max(...y);k++){
    let l=Infinity,r=-Infinity;
    for(let n=0;n<3;n++)if(y[n]<k!==y[n+1]<k){
      const u=x[n]+(x[n+1]-x[n])*(k-y[n])/(y[n+1]-y[n]);l=Math.min(l,u);r=Math.max(r,u);
    }
    if(l<r)bits.fill(1,k*W+Math.floor(l),k*W+Math.ceil(r));
   }
  }
 }
 const objects=[];
 for(let j=0;j<N;j++)if(bits[j]){
  let n=1,front=0,left=W,right=0,top=H,bottom=0;
  bits[j]=0;stack[0]=j;
  while(front<n){
   const k=stack[front++],x=k%W,y=k/W|0;
   left=Math.min(x,left);right=Math.max(x,right);top=Math.min(top,y);bottom=Math.max(bottom,y);
   for(let u=k-W;u<=k+W;u+=W)for(let t=u-1;t<=u+1;t++)if(bits[t]){bits[t]=0;stack[n++]=t;}
  }
  if(n>18)objects.push([n,left-1350,right-1350,300-bottom,300-top]);
 }
 view.dispose?.();
 objects.sort((a,b)=>b[0]-a[0]);return objects.slice(1);
}
for(const kit of specSets){let c=0;for(let i=0;i<weapons.length;i++){const s=gaps(i,kit);if(s.length){c++;console.log(kit.join(''),i,weapons[i].name,s.map(a=>a.join(',')).join('/'))}}assert.equal(c,0,'detached silhouette for '+kit.join(''));console.log(kit.join(''),weapons.length,'elevations connected');}
