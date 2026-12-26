// Riftline | original pistol and compact-weapon families.
// Millimetres. Local origin at the trigger group, firing direction along -Z.
import {makePistol} from './op-sidearms-pistols.js';
import {makePDW} from './op-sidearms-pdw.js';

export const sidearms={
  6:{front:-110,hand:-10,end:-110,muzzle:-116,mag:32,sight:44,lens:45,radius:12,adsZ:258,base:0x78827c,scope:'reflex',action:'normal',railY:18,muzzleY:2,throw:28},
  7:{front:-78,hand:-10,end:-220,muzzle:-228,mag:-43,sight:54,lens:-1,radius:14,adsZ:238,base:0x969998,scope:'tube',action:'revolver',railY:28,muzzleY:3,cylinderY:-11,cylinderZ:-43,magY:-11},
  8:{front:-150,hand:-10,end:-150,muzzle:-342,mag:33,sight:49,lens:46,radius:13,adsZ:264,base:0x435458,scope:'reflex',action:'normal',railY:21,muzzleY:2,throw:38},
  9:{front:-140,hand:-10,end:-147,muzzle:-184,mag:36,magY:-175,sight:47,lens:37,radius:13,adsZ:249,base:0x907654,scope:'reflex',action:'normal',railY:20,muzzleY:2,throw:31},
 10:{front:-102,hand:-10,end:-188,muzzle:-223,mag:35,sight:60,lens:-34,radius:15,adsZ:232,base:0xb29c77,scope:'tube',action:'normal',railY:29,muzzleY:3,throw:44},
 11:{front:-125,hand:-213,end:-287,muzzle:-464,mag:-84,magY:-124,sight:68,lens:-21,radius:16,adsZ:217,base:0x424c51,scope:'tube',action:'normal',railY:31,throw:43,charge:[-31,18,-171]},
 12:{front:-129,hand:-190,end:-255,muzzle:-318,mag:-84,magY:-151,sight:72,lens:-16,radius:18,adsZ:222,base:0x967e57,scope:'reflex',action:'normal',railY:37,handY:-3,throw:36,charge:[-44,11,-46]},
 13:{front:-138,hand:-224,end:-279,muzzle:-381,mag:-87,magY:-136,sight:75,lens:-41,radius:17,adsZ:226,base:0x566055,scope:'reflex',action:'normal',railY:37,throw:54,charge:[-47,20,-175]},
 14:{front:-163,hand:-227,end:-284,muzzle:-339,mag:-86,magY:29,sight:84,lens:-42,radius:16,adsZ:215,base:0x657173,scope:'tube',action:'bullpup',railY:52,handY:-7,throw:33,charge:[-33,10,-233]}
};

export function makeSidearm(id,parts,spec,helpers){
  if(id<11)return makePistol(id,parts,spec);
  return makePDW(id,parts,spec,helpers);
}

