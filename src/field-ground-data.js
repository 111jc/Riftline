import {jungleWater} from './field-jungle-layout.js';
// The RGB terrain mask stores lane coverage, baked contact darkening and
// variable wetness/aggregate. Use the same signed distance for impact sounds.
const roadRects=[
  [[0,0,6.8,88],[-29,28,37,4.9],[33,41,35,5.3],[5,-6,61,5],[40,-39,33,5.3],[-34,-46,33,5],[-43,0,4.8,54],[45,-1,5.2,50],[34,54,12.8,12.8],[0,57,13,7],[9,-60,17,6]],
  [[0,0,80,83]],
  [[0,0,6.7,78],[2,-4,60,5.9],[-2,31,55,4.82],[-2,-36,54,4.91],[-37,53,11.4,11.4],[-31,2,5.13,47],[36,1,4.94,52]],
  [[0,0,5.61,52],[-17,18,21.5,4.17],[23,9,24.8,4.6],[-31,-15,9.91,11.1],[31,-12,10.71,11.3],[-38,7,3.72,28],[40,-4,3.29,36],[0,-36,46,4.34],[0,42,18,4.1]],
  [[0,0,49,49]],[[0,0,54,54]],[[0,0,3.2,80],[0,32,66,2.35],[0,-27,73,2.45]],[[0,0,72,72]]
];
export function roadDistance(id,x,z) {
  let best=Infinity;
  for(const t of roadRects[id]){
    const dist=Math.max(Math.abs(x-t[0])-t[2],Math.abs(z-t[1])-t[3]);
    if(dist<best)best=dist;
  }
  return best;
}
export function terrainAt(id,x,z) {
  if(id===6)return jungleWater(x,z)?'water':'dirt';
  if((id===1||id===4)&&Math.max(Math.abs(x),Math.abs(z))>(id===4?45.8:74))return 'water';
  if(id===5&&Math.abs(x)>8.5&&Math.abs(x)<9.51)return 'metal';
  return roadDistance(id,x,z)<=0?'concrete':'dirt';
}
