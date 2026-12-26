// Second armoury series. Individual moving assemblies share the operator
// rig, but each weapon has its own stock, feed, receiver, barrel and optics.
import {paint} from './op-geometry.js';
import {makeVanguard} from './op-longarms-vanguard.js';
import {makeCompact} from './op-sidearms-expansion.js';
import {makeScout} from './op-precision-expansion.js';
import {makeSupport} from './op-longarms-support.js';
import {opticFrame} from './op-longarms-optics.js';

export const expansion={
  30:{front:-134,hand:-255,handY:-4,end:-356,muzzle:-568,mag:139,magY:-117,sight:90,lens:1,radius:19,adsZ:247,base:0x58696b,scope:'tube',railY:49,action:'bullpup',charge:[-47,14,-85],throw:46},
  31:{front:-157,hand:-293,end:-385,muzzle:-568,mag:-94,magY:-121,sight:79,lens:-14,radius:19,adsZ:245,base:0x907655,scope:'reflex',railY:35,action:'normal',charge:[-40,3,3],throw:38},
  32:{front:-184,hand:-312,end:-447,muzzle:-658,mag:-106,magY:-108,sight:85,lens:22,radius:21,adsZ:253,base:0x747660,scope:'tube',railY:39,action:'normal',charge:[48,15,-135],throw:56},
  33:{front:-112,hand:-231,handY:-37,end:-319,muzzle:-371,mag:-231,magY:-42,sight:72,lens:-24,radius:17,adsZ:226,base:0x4f565c,scope:'tube',railY:31,action:'helix',charge:[48,6,-22],throw:38},
  34:{front:-109,hand:-177,handY:-11,end:-219,muzzle:-284,mag:34,magY:-157,sight:71,lens:-6,radius:17,adsZ:219,base:0xb5986b,scope:'reflex',railY:32,action:'normal',charge:[-36,3,-15],throw:34},
  35:{front:-169,hand:-312,handY:-5,end:-468,muzzle:-774,mag:-89,magY:-105,sight:93,lens:94,radius:26,adsZ:190,base:0x808c8d,scope:'marksman',railY:36,action:'bolt',hiltZ:54,throw:96},
  36:{front:-164,hand:-277,handY:-7,end:-376,muzzle:-652,mag:-91,magY:-109,sight:89,lens:83,radius:23,adsZ:170,base:0x676955,scope:'marksman',railY:37,action:'normal',charge:[44,1,-21],throw:48},
  37:{front:-185,hand:-305,handY:-13,end:-418,muzzle:-572,mag:-112,magY:-123,sight:78,lens:-12,radius:19,adsZ:248,base:0x56674e,scope:'reflex',railY:36,action:'normal',charge:[-47,8,-16],throw:57},
  38:{front:-152,hand:-334,handY:-17,end:-448,muzzle:-676,muzzleY:5,mag:-95,magY:-57,sight:70,lens:-12,radius:17,adsZ:238,base:0x756654,scope:'reflex',railY:32,action:'pump',throw:59},
  39:{front:-205,hand:-333,handY:-12,end:-515,muzzle:-691,mag:-111,magY:-99,magX:-61,sight:93,lens:17,radius:22,adsZ:254,base:0x657253,scope:'tube',railY:48,action:'belt',hingeY:22,hingeZ:-193,charge:[52,7,3],throw:63},
  40:{front:-124,hand:-10,end:-147,muzzle:-308,muzzleY:2,mag:35,magY:-124,sight:48,lens:41,radius:13,adsZ:263,base:0x516360,scope:'reflex',railY:22,action:'normal',throw:32},
  41:{front:-148,hand:-10,end:-165,muzzle:-208,muzzleY:2,mag:34,magY:-163,sight:51,lens:43,radius:14,adsZ:249,base:0x99958b,scope:'reflex',railY:23,action:'normal',throw:36}
};

export function makeExpansion(id,parts,s,h){
  const m=paint(s.base);
  if(s.proto!==5)h.grip(parts.body,s.proto,m);
  if(id<=32)makeVanguard(id,parts,s,h,m);
  else if(id===33||id===34||id>=40)makeCompact(id,parts,s,h,m);
  else if(id===35||id===36)makeScout(id,parts,s,h,m);
  else makeSupport(id,parts,s,h,m);
  if(s.scope!=='marksman'&&s.proto!==5)opticFrame(parts.optic,id,s,h,m);
}
