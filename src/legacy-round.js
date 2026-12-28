// 3.0 checkpoint IDs were array offsets. New tree trunks, windows and props
// change those offsets. These intervals were matched by material and the six
// world coordinates of the old colliders, or trunk centre on the snow map.
import {hullSpan} from './field-hulls.js';
import {passable} from './field-cuts.js';
const v300=[2875,2961,2718,5461,845,833,1516,1624];
export function remapV300(map,count,rows){
 if(v300[map]!==count||!Array.isArray(rows))return null;
 const result=[];
 for(const row of rows.slice(0,count)){
  if(!Array.isArray(row))continue;
  let id=row[0];
  if(!Number.isInteger(id)||id<0||id>=count)continue;
  if(map===1&&id>=2919)id+=60;
  if(map===2&&id>=2701)id+=id-2701;
  if(map===3&&id>=5075)id+=12;
  if(map===6)id+=id>=1496?103:id>=1402?47:0;
  if(map===7)id+=id>=967?16:id>=645?12:id>=323?8:4;
  result.push([id,...row.slice(1,3)]);
 }
 return result
}
// A newly solid rock may contain an old saved position. Move only a blocked
// occupant to nearby ground, accounting for the surviving wall openings.
export function clearLegacyPose(field,p,height=1.82){
 const r=.309,near=field.boxes.filter(b=>{
  const a=b.hull||b;
  return !b.dead&&a.x0<p.x+6&&a.x1>p.x-6&&a.z0<p.z+6&&a.z1>p.z-6;
 });
 function clear(x,y,z){
  if(Math.max(Math.abs(x),Math.abs(z))>field.bound-r)return false;
  for(const b of near){
   const a=b.hull||b;
   if(a.y0>=y+height-.003||a.y1<=y+.004||Math.max(0,a.x0-x,x-a.x1)**2+Math.max(0,a.z0-z,z-a.z1)**2>=r*r)continue;
   if(b.hull){
    const s=hullSpan(a,x,z,r);
    if(!s||s.hi<=y+.004||s.lo>=y+height-.003)continue;
   }else if(b.cuts&&passable(b,x,z,r,y,y+height))continue;
   return false;
  }
  return true
 }
 if(clear(p.x,p.y,p.z))return;
 for(let j=0;j<23;j++)for(let i=0,n=j===0?1:Math.min(32,8+j*2);i<n;i++){
  const x=p.x+Math.cos(2*Math.PI*i/n)*j*.22,z=p.z+Math.sin(2*Math.PI*i/n)*j*.22;
  const y=field.floor(x,z,p.y+.68,r);
  if(y<p.y-1.8&&j<10)continue;
  if(clear(x,y,z)){p.set(x,y,z);return}
 }
 p.set(field.spawn[0],0,field.spawn[1]);
}
