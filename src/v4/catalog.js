// Persist the original six gameplay roles in their historical numeric slots.
// Mission kits and the two V4 factory variants use distinct public identifiers.
const rows=[
  ['M01',   '凌川','蓝灰突击','M01','男','M01'],
  ['OP02',  '白鹭','高山救援','CH02','女'],
  ['V4OP05','砧堡','重装原型','CH05','男','OP05'],
  ['OP04',  '夜莺','电子侦察','CH04','女'],
  ['OP03',  '沙隼','荒漠侦察','CH03','男'],
  ['OP08',  '焊花','机动工程','CH08','女'],
  ['V4OP01','砾岩','城战原型','CH01','男','OP01'],
  ['OP01',  '砾岩','城市突击','CH01','男'],
  ['OP05',  '砧堡','重装支援','CH05','男'],
  ['OP06',  '霜线','雪地观察','CH06','女'],
  ['OP07',  '潮汐','水域渗透','CH07','男'],
  ['OP09',  '砾岩','雨林追踪','CH01','男'],
  ['OP10',  '白鹭','港区急救','CH02','女'],
  ['OP11',  '沙隼','城区便装','CH03','男'],
  ['OP12',  '夜莺','夜间巡防','CH04','女']
];
export const V4_LIST=Object.freeze(rows.map(([id,name,role,ch,sex,original],index)=>
  Object.freeze({id,index,name,role,ch,sex,base:original||'M01',original:!!original})));
export const V4_IDS=Object.freeze(V4_LIST.map(x=>x.id));
export function getV4(actor=0){
  if(typeof actor==='string')actor=V4_IDS.indexOf(actor);
  return (Number.isInteger(actor)&&V4_LIST[actor])||V4_LIST[0];
}
