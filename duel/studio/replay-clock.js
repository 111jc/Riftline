// Pure visual playback clock. The recording stays immutable; no match logic runs.
export const hz=60;
export const frameIndex=(round,time)=>Math.max(0,Math.floor((time-round.start)*hz+1e-6));
export function framePlan(cursor,round,target,key=''){
 const end=frameIndex(round,target);
 const reset=!cursor||cursor.round!==round||cursor.key!==key||end<cursor.frame;
 return {reset,first:reset?0:cursor.frame+1,end,cursor:{round,key,frame:end}};
}
export function crossed(events,from,to){
 if(to<from)return [];
 // Timeline validation establishes chronological order once per recording.
 const upper=t=>{let lo=0,hi=events.length;while(lo<hi){const m=(lo+hi)>>1;if(events[m].t<=t+1e-6)lo=m+1;else hi=m}return lo};
 return events.slice(upper(from),upper(to));
}
export function audibleCrossed(events,previous,current,silent){
 if(silent||!previous||previous.r!==current.r||previous.time>current.time)return [];
 return crossed(events,previous.tick,current.tick);
}
export function ageAt(event,tick){return Math.max(0,(tick-event.t)/hz)}
export function visualLifetime(event,tick,lifetime=.057){const age=ageAt(event,tick);return {age,remaining:Math.max(0,lifetime-age)}}
export function recordedOrigin(event){return Array.isArray(event.a)?event.a:null}
export function localSeed(round,event,index){
 let h=(Math.imul(round.index+1,2654435761)^(event.t*2246822519)^(index*3266489917))>>>0;
 return ()=>{h=(h+0x6D2B79F5)>>>0;let x=h;x=Math.imul(x^(x>>>15),x|1);x^=x+Math.imul(x^(x>>>7),x|61);return ((x^(x>>>14))>>>0)/4294967296};
}
export function visualRandom(round,event,index,emit){
 // Existing FX use Math.random internally. Restrict a deterministic seed to
 // the synchronous visual callback, and restore immediately; no simulation runs.
 const saved=Math.random;Math.random=localSeed(round,event,index);
 try{return emit()}finally{Math.random=saved}
}
