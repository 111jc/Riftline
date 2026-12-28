import {gunGeometry,weapons} from '../src/op-weapons.js';
const ids=process.argv.slice(2).map(Number);
function band(g,axis,at,along,filter){
 const p=g.attributes.position.array,idx=g.index.array;
 const vs=[];
 for(let i=0;i<idx.length;i+=3){
   let a=idx[i+2]*3,d=p[a+axis]*1000-at;
   for(let j=i;j<i+3;j++){
     const b=idx[j]*3,e=p[b+axis]*1000-at;
     if((e>=0)!==(d>=0)){
       const f=d/(d-e),pt=[0,1,2].map(k=>(p[a+k]+f*(p[b+k]-p[a+k]))*1000);
       if(filter(...pt))vs.push(pt[along]);
     }
     a=b;d=e;
   }
 }
 vs.sort((a,b)=>a-b);
 if(!vs.length)return '–';
 const ranges=[];
 for(const v of vs){
   if(!ranges.length||v-ranges.at(-1)[1]>32)ranges.push([v,v]);
   else ranges.at(-1)[1]=v;
 }
 return ranges.map(r=>r.map(Math.round).join(':')).join('/');
}
for(const id of ids){
 const s=weapons[id],m=gunGeometry(id,0);
 const grip=[-78,-98,-118,-135].map(y=>band(m.body,1,y,2,(x,y,z)=>Math.abs(x)<28&&z>=-22&&z<=130));
 const hold=band(s.action==='pump'?m.pump:m.body,2,s.hand,1,(x,y,z)=>Math.abs(x)<39);
 const box=g=>g?[g.boundingBox.min.toArray(),g.boundingBox.max.toArray()].map(a=>a.map(v=>Math.round(v*1000)).join(',')).join(':'):'–';
 console.log(id,s.name,'G',grip.join(' '),'H',s.hand,hold,'M',box(m.mag),'P',box(m.pump))
}
