// Shared by the original rendering path and the headless competition.
import {Vector3} from 'three';
const vec=new Vector3(),diff=new Vector3();
export const squash=1.38;
const sat=x=>Math.max(0,Math.min(1,x));
const smooth=x=>x*x*(3-2*x);
export function shapeCloud(s){
   const t=s.age,spread=1-Math.exp(-2.04*t);
   s.fade=Math.min(1,t*3,(13-t)*.31);s.r=spread*4.13*(1-.46*smooth(sat((t-10.4)/2.6)));
   s.center.copy(s.origin);s.center.y+=1.29*spread+.21*sat(t-10);s.center.x-=.074*t;
   return spread;
}
export function smokeOpacity(fields,a,b){
  if(!fields.length)return 0;
  diff.subVectors(b,a);const len=diff.length();if(len<.01)return 0;
  diff.divideScalar(len);diff.y*=squash;const inv=1/diff.lengthSq();
  let density=0;
  for(const s of fields){
   if(s.r<.005||s.fade<=0)continue;
   vec.subVectors(s.center,a);vec.y*=squash;
   const projection=vec.dot(diff),mid=projection*inv,rr=s.r*s.r;
   const chord=rr-vec.lengthSq()+projection*mid;
   if(chord<=0)continue;
   const radius=Math.sqrt(chord*inv);
   const run=Math.min(len,mid+radius)-Math.max(0,mid-radius);
   if(run<=0)continue;
   density+=run*s.fade*smooth(sat((chord/rr-.014)/.466));
   if(density>=1)return 1;
  }
  return sat(density);
 }
