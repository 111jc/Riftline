// Keep changes live for the armoury and in-game cameras, including rig instances
// already attached to a scene. Mesh geometry is shared across the active models.
export let operatorQuality=1;
export const gearQuality={value:operatorQuality};
const listeners=new Set();
export function setOperatorQuality(value){
  const next=Math.max(0,Math.min(5,Math.round(+value||0)));
  if(next===operatorQuality)return;
  operatorQuality=next;
  gearQuality.value=next;
  for(const change of listeners)change(next);
}
export function linkQuality(owner,change){
  listeners.add(change);
  const off=()=>{listeners.delete(change);owner?.removeEventListener('dispose',off)};
  owner?.addEventListener('dispose',off);
  return off;
}
export function gearTier(q=operatorQuality){
  return q<2?0:q<4?1:2;
}
export function linkTier(owner,change){
  let last=gearTier();
  return linkQuality(owner,q=>{
    const tier=gearTier(q);
    if(tier!==last){last=tier;change(tier);}
  });
}
