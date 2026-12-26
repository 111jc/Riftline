import {paint} from './op-geometry.js';
import {eastern} from './op-longarms-eastern.js';
import {modern} from './op-longarms-modern.js';
import {semiAutomatic,automatic,beltFed} from './op-longarms-heavy.js';
import {opticFrame} from './op-longarms-optics.js';

// Model-space anchors for the FPS rig, in millimetres. The bore is the Z
// axis, the origin is above the trigger and the support hand follows the guard.
export const longarms={
  15:{name:'VK-47',front:-172,hand:-286,end:-367,muzzle:-591,mag:-98,magY:-112,sight:76,lens:-42,radius:18,adsZ:247,base:0x4f5451,scope:'reflex',railY:34,action:'normal'},
  16:{name:'CAR-11',front:-151,hand:-240,end:-337,muzzle:-463,mag:-88,magY:-114,sight:76,lens:-11,radius:17,adsZ:238,base:0x967c5b,scope:'tube',railY:35,action:'normal'},
  17:{name:'QB-6',front:-136,hand:-231,end:-341,muzzle:-458,mag:128,magY:-113,sight:91,lens:9,radius:19,adsZ:252,base:0x64705b,scope:'reflex',railY:52,action:'bullpup'},
  18:{name:'T-93',front:-169,hand:-312,end:-432,muzzle:-612,mag:-95,magY:-106,sight:86,lens:1,radius:18,adsZ:244,base:0x586349,scope:'tube',railY:44,action:'normal'},
  19:{name:'BR-7',front:-198,hand:-326,end:-456,muzzle:-710,mag:-109,magY:-108,sight:83,lens:23,radius:21,adsZ:257,base:0x856c50,scope:'tube',railY:38,action:'normal'},
  26:{name:'SP-8',front:-155,hand:-289,handY:-16,end:-407,muzzle:-664,mag:-98,magY:-57,sight:66,lens:-11,radius:16,adsZ:235,base:0x4b5559,scope:'reflex',railY:29,action:'tubeLoad'},
  27:{name:'AG-12',front:-187,hand:-310,end:-420,muzzle:-552,mag:-104,magY:-141,magX:-31,sight:81,lens:-18,radius:20,adsZ:247,base:0x75735f,scope:'reflex',railY:37,action:'drum'},
  28:{name:'MG-42X',front:-204,hand:-335,end:-627,muzzle:-742,mag:-126,magY:-102,magX:-49,sight:94,lens:23,radius:22,adsZ:259,base:0x56615f,scope:'tube',railY:50,action:'belt',hingeY:23,hingeZ:-196},
  29:{name:'RK-74',front:-178,hand:-301,end:-397,muzzle:-739,mag:-106,magY:-125,sight:79,lens:-27,radius:19,adsZ:250,base:0x4a5047,scope:'reflex',railY:35,action:'normal'}
};

const make={15:eastern,16:modern,17:modern,18:modern,19:modern,26:semiAutomatic,27:automatic,28:beltFed,29:eastern};
export function makeLongarm(id,parts,spec,helpers){
  const m=paint(spec.base);
  helpers.grip(parts.body,id===26?3:0,m);
  make[id](id,parts,spec,helpers,m);
  opticFrame(parts.optic,id,spec,helpers,m);
}
