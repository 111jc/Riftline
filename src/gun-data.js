// Shared gameplay data. The authoritative server never loads viewmodels or player saves.
import {applyAttachments} from './attachments.js';
import {extras} from './arsenal.js';
export const weapons=[
  {name:'AR-31',nick:'隼',type:'突击步枪',desc:'中距离全自动火力，机动与精度均衡。',damage:34,rpm:720,mag:30,stock:150,reload:1.82,spread:.011,zoom:47,kick:.012,range:45,move:1,auto:true},
  {name:'V9',nick:'雨燕',type:'冲锋枪',desc:'近距离压制，移动射击时弹着更集中。',damage:23,rpm:980,mag:40,stock:200,reload:1.45,spread:.009,zoom:50,kick:.008,range:24,move:1.12,auto:true},
  {name:'MR-72',nick:'白枭',type:'精确射手步枪',desc:'半自动精确打击，适合从高处清除哨兵。',damage:91,rpm:220,mag:12,stock:72,reload:2.24,spread:.025,zoom:18,kick:.036,range:95,move:.94},
  {name:'S12',nick:'裂锤',type:'泵动霰弹枪',desc:'每发 10 枚弹丸，可快速破坏近处墙体。',damage:21,rpm:80,mag:8,stock:48,reload:2.54,spread:.051,zoom:53,kick:.052,range:16,move:1,pellets:10},
  {name:'LMG-6',nick:'磐石',type:'轻机枪',desc:'大容量弹匣，持续压制并摧毁掩体。',damage:40,rpm:640,mag:80,stock:240,reload:3.45,spread:.017,zoom:44,kick:.015,range:60,move:.84,auto:true},
  {name:'P17',nick:'雨隼',type:'半自动手枪',desc:'轻便副武器，近距离应急时快速切换。',damage:37,rpm:430,mag:17,stock:85,reload:1.26,spread:.013,zoom:53,kick:.017,range:26,move:1.14}
].map((gun,id)=>({...gun,id,base:id,pitch:1,quiet:id===1})).concat(extras);
export const kits=[
 {name:'标准',label:'保留原厂射速、伤害与后坐力。'},
 {name:'破障',label:'结构伤害 +85%，射速 −10%，后坐力 +20%。'},
 {name:'轻装',label:'换弹快 25%，后坐力 −22%，单发伤害 −10%。'}
];
export function tunedGun(i,kit=0,parts){const w=kitGun(i,kit);return parts===undefined?w:applyAttachments(w,parts)}
function kitGun(i,kit=0){
 const w=weapons[i];
 if(kit===1)return {...w,rpm:Math.round(w.rpm*.9),kick:w.kick*1.2,breach:1.85};
 if(kit===2)return {...w,reload:w.reload*.75,kick:w.kick*.78,damage:Math.round(w.damage*.9),move:w.move*1.07};
 return w;
}
