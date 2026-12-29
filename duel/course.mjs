import {Vector3} from 'three';
import {Footprint} from '../src/navigation.js';
import {line,random,bearing} from './rules.mjs';
const V=(x,y,z)=>new Vector3(x,y,z);
const cache=new Map();
// Only the neutral referee selects lanes. Both sides get the same walkable
// objective, no spawn coordinates or ray-cast API are sent to players.
export function courses(field,map){
 if(cache.has(map))return cache.get(map);
 const grid=new Footprint(field),rng=random(14773+map);
 const open=v=>{
  if(Math.max(Math.abs(v.x),Math.abs(v.z))>field.bound-6||grid.wall[grid.index(v.x,v.z)])return false;
  const h=field.floor(v.x,v.z,.43,.32);v.y=h;
  if(h<-.26||h>.36||field.ceiling(v.x,v.z,h+.05,.35)-h<2.08)return false;
  for(const dx of [-.25,.25])for(const dz of [-.25,.25]){
   const q=v.clone();field.move(q,dx,dz,.32,1.82,.35);
   if(Math.abs(q.x-v.x-dx)>.01||Math.abs(q.z-v.z-dz)>.01)return false;
  }
  return true;
 };
 const path=(a,b)=>{
  if(!open(a))return false;
  const v=a.clone();field.move(v,b.x-a.x,b.z-a.z,.32,1.82,.39);
  return v.distanceToSquared(b)<.21;
 };
 const options=[];
 for(let j=0;j<12000&&options.length<180;j++){
  const point=V(Math.round(rng()*82-41),0,Math.round(rng()*82-41));
  if(!open(point))continue;
  const theta=Math.round(rng()*8)*Math.PI/8,d=V(Math.cos(theta),0,Math.sin(theta)),s=V(d.z,0,-d.x);
  const length=8+Math.floor(rng()*11);
  const mid=[-1,1].map(n=>point.clone().addScaledVector(d,n*length*.62));
  if(!mid.every(a=>path(a,point)))continue;
  const ends=[-1,1].map(n=>point.clone().addScaledVector(d,n*length).addScaledVector(s,(rng()-.5)*7));
  if(!ends.every((a,i)=>path(a,mid[i])&&path(a.clone(),point)))continue;
  const eye=ends.map(v=>v.clone().add(V(0,1.55,0)));
  const covered=[.72,1.23,1.64].every(y=>!line(field,...eye.map(e=>e.clone().setY(y)))), wide=ends.map(v=>[-1,1].filter(n=>path(v.clone().addScaledVector(s,n*1.8),v)).length);
  if(wide.some(n=>!n))continue;
  const openSky=[...ends,...mid,point].every(q=>field.ceiling(q.x,q.z,1.8,1.2)>12);
  const score=Number(covered)*8+(wide[0]+wide[1])+9*Number(openSky)+rng();
  options.push({point,ends,score,covered,length});
 }
 if(!options.length)throw Error('未找到安全对战区 '+map);
 const chosen=[];
 for(const len of [14,10,17,12,9,11,13]){
  const score=o=>o.score-Math.abs(o.length-len)*.44-(chosen.some(c=>c.point.distanceTo(o.point)<11)?11:0);
  options.sort((a,b)=>score(b)-score(a));chosen.push(options[0]);
 }
 cache.set(map,chosen);return chosen;
}
export function spawnAt(p,course,side){
 const v=course.ends[side];
 p.spawn(v.x,v.z);
 p.yaw=p.controls.yaw=bearing(course.point.clone().sub(v));p.protection=0;
}
