import {V4_LIST} from './v4/catalog.js';
// A role distinguishes outfits of the same identity in the lobby, squad
// list and network selector without importing rendering assets.
export const actors=Object.freeze(V4_LIST.map(({name,role})=>name+' · '+role));
export const suits=['荒漠沙砾','林地苔绿','夜行石墨','雪原白桦','海岸蓝灰','赤岩救援','城市数码','极光青杉'];
export const vests=['无防弹衣','轻型软甲','战术插板背心','重型防弹衣','全护防爆甲'];
export const heads=['干员原装','战术软帽','快挂头盔','夜视头盔','防毒面罩','防爆面屏','潜伏兜帽','不戴头盔'];
export const suitSwatches=[
  [0x85765b,0x65533e,0x3b3830,0xb69154],[0x4f6342,0x414d34,0x292e25,0xa4bd79],
  [0x292f38,0x373e49,0x1e2127,0x90afd0],[0xbec5c1,0x79878c,0x394252,0xe9f8ff],
  [0x455d77,0x27384a,0x252f3d,0x7fcced],[0xb75330,0x5e3d32,0x302b2b,0xffc482],
  [0x797d7e,0x535a61,0x333639,0xced7d5],[0x30655e,0x2a4945,0x233336,0x76cdb4]
];
const within=(n,options)=>Number.isInteger(n)&&n>=0&&n<options.length?n:0;
export function outfit(choice={}){
  return {actor:within(choice?.actor,actors),suit:within(choice?.suit,suits),
    vest:within(choice?.vest,vests),head:within(choice?.head,heads)};
}
