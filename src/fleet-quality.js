// The profile is shared by prop templates and spawned vehicles. Keep it separate
// from gameplay so a live quality change cannot alter hit boxes or handling.
export const fidelity={value:1};
export const detailRange=[.81,1,1.09,1.17,1.29,1.43];
export function projectionScale(camera){
  const e=camera.projectionMatrix.elements;
  // The auxiliary cameras drawing probe faces and the lower-resolution road
  // mirror do not need the same geometry density as the player's rifle optic.
  if(camera.parent?.type==='CubeCamera')return .42;
  const reflected=camera.matrixWorld.elements[13]<-.1&&(Math.abs(e[2])+Math.abs(e[6])>.00001);
  return Math.max(.68,Math.min(4.65,Math.abs(e[5])*.705))*(reflected?.51:1);
}
const effects=new Set();
export function watchFleetQuality(fn){
  effects.add(fn);fn(fidelity.value);
  return ()=>effects.delete(fn);
}
export function setFleetQuality(level){
  const value=Math.max(0,Math.min(5,Math.round(Number(level)||0)));
  if(value!==fidelity.value){
    fidelity.value=value;
    for(const effect of effects)effect(value);
  }
  return value;
}
