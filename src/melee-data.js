// Reach is measured from the camera in metres, and arc is a half-angle.
// Contact and recovery are separate so a long weapon can miss during wind-up.
const rad=n=>n*Math.PI/180;
function tool(id,name,nick,type,desc,damage,heavyDamage,range,heavyRange,delay,heavyDelay,arc,heavyArc,move,style,impact,heavyImpact,force,targets,reach){
  return Object.freeze({id,name,nick,type,desc,damage,heavyDamage,range,heavyRange,delay,heavyDelay,
    arc:rad(arc),heavyArc:rad(heavyArc),move,style,impact,heavyImpact,force,targets,reach});
}
export const meleeWeapons=Object.freeze([
  tool(0,'徒手格斗','拳锋','双拳','左右交替出拳，重击用后手打出直拳。',31,67,1.52,1.73,.324,.683,24,19,1.15,'fist',.37,.48,.68,1,.079),
  tool(1,'战术小刀','砾刃','短刃','轻击横切，重击前刺。攻守转换快。',53,107,1.83,2.03,.426,.783,33,15,1.1,'slice',.366,.49,.93,1,.246),
  tool(2,'双刃匕首','幽刺','短刃','轻击快速点刺，重击反手下扎，适合单体。',59,124,1.96,2.05,.461,.895,16,18,1.09,'dagger',.329,.472,1.01,1,.286),
  tool(3,'蝴蝶刀','折影','折刀','甩开双柄快速连斩，重击翻腕穿刺。',47,96,1.79,1.93,.355,.72,31,19,1.13,'fan',.357,.461,.83,1,.221),
  tool(4,'破障手斧','山裂','重刃','轻击斜削，重击下劈。破障冲击力强。',86,171,2.14,2.29,.764,1.195,40,27,.96,'axe',.452,.531,1.85,2,.399),
  tool(5,'合金球棒','全垒','长棍','双手蓄力横扫，重击可同时击中多个目标。',66,134,2.35,2.53,.667,1.037,43,60,1.01,'bat',.41,.492,1.52,3,.642),
  tool(6,'伸缩警棍','雷节','短棍','拔出时甩开棍身，轻击快抽，重击反向挥击。',48,101,2.04,2.25,.433,.796,36,42,1.08,'baton',.353,.448,1.13,2,.472),
  tool(7,'黄铜指虎','铁拳','拳套','双手佩戴，强化近距离连续拳击与摆拳。',42,88,1.59,1.77,.34,.714,26,32,1.12,'knuckles',.357,.458,1.12,1,.091),
  tool(8,'反曲猎刀','林牙','长刃','前重刀身扫出宽弧，重击斩向斜下方。',72,142,2.18,2.37,.598,.976,42,39,1.025,'kukri',.404,.494,1.29,2,.409),
  tool(9,'工兵铲','掘岩','工兵工具','轻击用铲头直推，重击双手扬铲劈落。',74,155,2.25,2.44,.697,1.147,25,38,.98,'spade',.396,.546,1.74,2,.536)
]);
export function meleeSpec(id){return meleeWeapons[Number.isInteger(id)&&id>=0&&id<meleeWeapons.length?id:1]}
export function meleeContact(item,heavy,side,combo){
  const wide=heavy||item.id===5||item.id===8;
  return {
    id:item.id,name:item.name,type:item.type,heavy:!!heavy,side,combo,
    damage:heavy?item.heavyDamage:item.damage,range:heavy?item.heavyRange:item.range,
    arc:heavy?item.heavyArc:item.arc,force:item.force*(heavy?1.55:1),
    targets:wide?item.targets:1
  };
}
