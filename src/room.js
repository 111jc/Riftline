// Persist only whitelisted options. A running round uses its own frozen snapshot.
export const ruleBook={
 destruction:['建筑破坏',[true,false],['允许','锁定']],
 durability:['结构耐久',[.7,1,1.75,3],['易损','标准','坚固','加固']],
 penetration:['穿透衰减',[true,false],['开启','关闭']],
 physics:['弹道模式',['flight','flat','instant'],['飞行与下坠','平直飞行','即时命中']],
 friendly:['队友伤害',[0,.35,1],['关闭','35%','100%']],
 health:['玩家生命',[60,100,150,200],['60','100','150','200']],
 armor:['初始护甲',[0,50,75,120],['无','50','75','120']],
 enemyHP:['AI 耐久',[.75,1,1.35,1.8],['75%','标准','135%','180%']],
 bots:['守军人数',[0,6,12,18,24],['自动','6','12','18','24']],
 respawn:['复活时间',[.35,.85,3,6],['快速','标准','3 秒','6 秒']],
 time:['局时上限',[0,5,10,15,30,-1],['默认','5 分','10 分','15 分','30 分','不限']],
 regen:['脱战恢复',[true,false],['开启','关闭']],
 bars:['敌方血条',[true,false],['命中时','关闭']],
 radar:['小地图',[true,false],['显示','隐藏']],
 supplies:['备弹补给',[1,2,0],['标准','双倍','无限']],
};
export const defaultRoom=Object.freeze({destruction:true,durability:1,penetration:true,physics:'flight',friendly:0,health:100,armor:75,enemyHP:1,bots:0,respawn:.85,time:0,regen:true,bars:true,radar:true,supplies:1});
export function roomRules(options){
 const rules={...defaultRoom};
 for(const key of Object.keys(rules))if(ruleBook[key][1].includes(options?.[key]))rules[key]=options[key];
 return rules;
}
export const rulePresets=[
 ['标准作战',{}],
 ['硬核战术',{health:60,armor:50,friendly:1,bars:false,regen:false,radar:false,durability:1.75}],
 ['破障演练',{durability:.7,supplies:0,health:150,time:-1}],
 ['竞技对决',{destruction:false,penetration:false,physics:'instant',respawn:.35,regen:false,armor:0}]
];
export const teamMode=m=>m===4||m===8;
export const supportsBots=m=>[0,1,3,7].includes(m);
export const roundSeconds=(m,room,base)=>m===6?base:room.time===-1?0:room.time?room.time*60:base;

