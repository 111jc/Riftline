import {clamp,mix,ease} from './motion-ik.js';

// Complete two-step cycles per second. Preserve a momentary flight interval
// at high speed while keeping support travel within anatomical reach.
export function runningCycle(speed){
  const v=clamp(speed,.01,14);
  let stride,support;
  if(v<3.04){
    stride=mix(1.76,2.31,clamp((v-1.8)/1.24));support=mix(.361,.325,clamp((v-1.8)/1.24));
  }else if(v<4.94){
    stride=mix(2.31,3.35,(v-3.04)/1.9);support=mix(.325,.3,(v-3.04)/1.9);
  }else{
    stride=Math.min(5.76,3.35+(v-4.94)*1.37/2.96);
    support=mix(.3,.223,clamp((v-4.94)/2.96));
  }
  return {stride,support:Math.min(support,1.055/stride)};
}
export function crossCycle(speed,lateral){
  const v=clamp(speed,.01,14),native=lateral?.995:1.54;
  const stride=lateral?clamp(.497+.389*v,native,3.65):clamp(.663+.454*v,native,4.68);
  const load=ease(1.38,4.94,v);
  return {stride,support:Math.min(lateral?.398:.37,(lateral?.396+.122*load:.57+.173*load)/stride)};
}
