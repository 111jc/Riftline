// Evaluate lossless RGBE repacking only. The decoded dynamic range, colour,
// angular resolution and every single half-float component must stay exact.
import {readFile} from 'node:fs/promises';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import assert from 'node:assert/strict';
const decoder=new HDRLoader();
for(const name of ['evening_road_01_puresky','kloppenheim_01_puresky']){
 const b=await readFile('assets/'+name+'.hdr');
 const dims=/-Y (\d+) \+X (\d+)\n/.exec(b.toString('ascii',0,1024));
 const h=+dims[1],w=+dims[2],start=dims.index+dims[0].length;
 const out=Buffer.allocUnsafe(b.length+1024);
 b.copy(out,0,0,start);
 const row=new Uint8Array(w),best=new Int32Array(w+1),choice=new Int16Array(w);
 let v=start,u=start;
 for(let y=0;y<h;y++){
   const mark=b.readUInt32BE(v);assert.equal(mark,0x02020000+w);
   out.writeUInt32BE(mark,u);v+=4;u+=4;
   for(let c=0;c<4;c++){
     for(let x=0;x<w;){
       const code=b[v++];
       if(code>128){
         row.fill(b[v++],x,x+code-128);x+=code-128;
       }else{
         row.set(b.subarray(v,v+code),x);v+=code;x+=code;
       }
     }
     // Dynamic programming over the Radiance repeat/literal packet grammar.
     for(let i=w-1;i>=0;i--){
       let cost=1<<28,what=0,equal=true;
       const span=Math.min(128,w-i);
       for(let n=1;n<=span;n++){
         const tail=best[i+n];
         if(tail+n+1<cost){cost=tail+n+1;what=n}
         if(equal&&n<128){
           if(row[i+n-1]!==row[i])equal=false;
           else if(tail+2<cost){cost=tail+2;what=-n}
         }
       }
       best[i]=cost;choice[i]=what;
     }
     for(let i=0;i<w;){
       const n=choice[i];
       if(n>0){out[u++]=n;out.set(row.subarray(i,i+n),u);u+=n;i+=n}
       else {out[u++]=128-n;out[u++]=row[i];i-=n}
     }
   }
 }
 assert.equal(v,b.length);
 const source=decoder.parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
 const saved=decoder.parse(out.buffer.slice(out.byteOffset,out.byteOffset+u));
 assert.equal(source.width,saved.width);assert.equal(source.height,saved.height);
 assert.equal(Buffer.compare(Buffer.from(source.data.buffer),Buffer.from(saved.data.buffer)),0);
 console.log(name,{bytes:b.length,best:u,savings:b.length-u,deltaPercent:+(100*(1-u/b.length)).toFixed(3),decoded:'identical'});
}
