import {Quaternion,Vector3} from 'three';
import {V4_SOURCE_NAMES} from './motion-actions.js';

// Baked GLB channels have a shared, linear time base for all moving joints.
// A direct, seekable sampler avoids creating 39 × 77 mixer bindings per body.
// No clip or shared template is modified. Static channels are also rewritten,
// since hand IK and other procedural layers can change them between samples.
const libraryCache=new WeakMap();
const QUAT=4, VECTOR=3, SHAPE=2;
export const ALL=1, LEGS=2, ARMS=4, SPINE=8, HEAD=16, PROP=32, HIPS=64, UPPER=ARMS|SPINE|HEAD|PROP;
const torso=/^(Spine|Chest)$/,head=/^(Head|Neck)$/,legs=/^(Thigh|Shin|Foot|Toe|Patella|Trousers)/;
function layer(name){
  if(name==='Hips')return ALL|HIPS;
  if(legs.test(name))return ALL|LEGS;
  if(torso.test(name))return ALL|SPINE;
  if(head.test(name))return ALL|HEAD;
  if(name==='Carbine'||name==='Grenade')return ALL|PROP;
  return ALL|ARMS;
}
function compile(clips){
  let library=libraryCache.get(clips);
  if(library)return library;
  const template=clips.find(c=>c.name==='Idle');
  if(!template||template.tracks.length!==77)throw Error('V4 Idle must have all 77 channels');
  let length=0;
  const channels=template.tracks.map(track=>{
    const dot=track.name.lastIndexOf('.'),key=track.name.slice(0,dot).replaceAll('.','');
    const field=track.name.slice(dot+1),width=track.getValueSize();
    const offset=length;
    length+=width;
    return {name:track.name,key,field,width,offset,mask:layer(key)};
  });
  const byName=Object.create(null);
  for(const name of V4_SOURCE_NAMES){
    const clip=clips.find(c=>c.name===name);
    if(!clip||clip.tracks.length!==channels.length)throw Error('V4 missing channels: '+name);
    const byTrack=new Map(clip.tracks.map(t=>[t.name,t]));
    const times=byTrack.get('Hips.position')?.times;
    if(!times||times.length<2||!(clip.duration>0))throw Error('V4 missing clock: '+name);
    const tracks=channels.map(c=>{
      const t=byTrack.get(c.name);
      // The exporter may collapse any constant transform to a single key.
      if(!t||t.getValueSize()!==c.width||!(t.times.length===1||
        t.times.length===times.length&&t.times.every((x,i)=>x===times[i]))){
        throw Error('V4 invalid track: '+name+'/'+c.name);
      }
      return {stride:t.times.length===1?0:c.width,values:t.values};
    });
    byName[name]={tracks,times,duration:clip.duration};
  }
  library={channels,length,byName};
  libraryCache.set(clips,library);
  return library;
}

export function bindMotion(rig){
  const {channels,length,byName}=compile(rig.animations);
  const bones=rig.bones;
  const values=channels.map(c=>{
    const obj=c.width===SHAPE?rig.body.getObjectByName(c.key):bones[c.key];
    const value=obj?.[c.field];
    if(!value||(c.width===SHAPE&&value.length<2))throw Error('V4 unresolved track '+c.name);
    return value;
  });
  const refs=[];
  for(const b of new Set(Object.values(bones))){
    if(b.isBone&&b!==bones.Hips&&b!==bones.Carbine&&b!==bones.Grenade){
      refs.push({b,p:b.position.clone(),s:b.scale.clone()});
    }
  }
  function resetBind(){
    for(const {b,p,s} of refs){b.position.copy(p);b.scale.copy(s)}
    bones.Root.quaternion.identity();
  }
  const q=new Quaternion(),v=new Vector3(),scratch=new Float64Array(4);
  function sample(name,phase,mask=ALL,weight=1){
    if(!(weight>0))return;
    const {times,tracks,duration}=byName[name];
    const t=duration*Math.min(1,Math.max(0,phase));
    let i=Math.min(times.length-2,Math.max(0,Math.floor((times.length-1)*phase)));
    while(i>0&&times[i]>t)i--;
    while(i<times.length-2&&times[i+1]<t)i++;
    const f=(t-times[i])/(times[i+1]-times[i]);
    for(let j=0;j<channels.length;j++){
      const c=channels[j];if(!(c.mask&mask))continue;
      const {values:a,stride:d}=tracks[j],m=d*i,n=m+d;
      const dst=values[j];
      if(c.width===QUAT){
        if(!d||f===0)q.fromArray(a,m);
        else if(f===1)q.fromArray(a,n);
        else{
          Quaternion.slerpFlat(scratch,0,a,m,a,n,f);
          q.fromArray(scratch);
        }
        if(weight===1)dst.copy(q);else dst.slerp(q,weight);
      }else if(c.width===VECTOR){
        v.set(a[m]+(a[n]-a[m])*f,a[m+1]+(a[n+1]-a[m+1])*f,a[m+2]+(a[n+2]-a[m+2])*f);
        if(weight===1)dst.copy(v);else dst.lerp(v,weight);
      }else{
        const x=a[m]+(a[n]-a[m])*f,y=a[m+1]+(a[n+1]-a[m+1])*f;
        if(weight===1){dst[0]=x;dst[1]=y}
        else{dst[0]+=(x-dst[0])*weight;dst[1]+=(y-dst[1])*weight}
      }
    }
  }
  function store(out,mask=ALL){
    for(let i=0;i<channels.length;i++){
      if(!(channels[i].mask&mask))continue;
      const {width,offset}=channels[i],obj=values[i];
      if(width===SHAPE){out[offset]=obj[0];out[offset+1]=obj[1]}
      else obj.toArray(out,offset);
    }
  }
  function mix(from,weight,mask=ALL){
    if(!(weight>0))return;
    for(let i=0;i<channels.length;i++){
      const c=channels[i];if(!(c.mask&mask))continue;
      const o=c.offset,obj=values[i];
      if(c.width===QUAT)obj.slerp(q.fromArray(from,o),weight);
      else if(c.width===VECTOR)obj.lerp(v.fromArray(from,o),weight);
      else{obj[0]+=(from[o]-obj[0])*weight;obj[1]+=(from[o+1]-obj[1])*weight}
    }
  }
  return {sample,resetBind,store,mix,buffer:()=>new Float64Array(length),count:channels.length};
}
