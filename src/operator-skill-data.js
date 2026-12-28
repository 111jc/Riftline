// Stable keys match the six entries in op-actors.js. No rendering imports:
// menus may show every ability before the game has a graphics context.
export const operatorSkills=Object.freeze([
  {id:0,name:'疾行超载',role:'突击',icon:'疾',color:'#ffc26b',cooldown:22,duration:6,
    desc:'立即重置滑铲冷却，6 秒内移动速度提升 28%，瞄准时加成减半。'},
  {id:1,name:'急救信标',role:'救护',icon:'医',color:'#68f2b4',cooldown:32,duration:8,
    desc:'在脚边部署信标，8 秒内每秒为 6 米内无遮挡的自己和队友恢复 7 点生命。'},
  {id:2,name:'定向护盾',role:'重装',icon:'盾',color:'#78c8ff',cooldown:30,duration:7,
    desc:'7 秒内抵消正面 140° 范围内 70% 的来袭伤害，最多吸收 75 点。'},
  {id:3,name:'电弧震慑',role:'控场',icon:'电',color:'#bfadff',cooldown:25,duration:2.6,
    desc:'电弧从前方 15 米内的目标跳向附近敌人，最多打断 5 人的攻击并减速 2.6 秒。'},
  {id:4,name:'烟幕封锁',role:'掩护',icon:'烟',color:'#d4e3e8',cooldown:33,duration:13,
    desc:'朝准星方向布设一排烟幕，最远 18 米。烟幕阻挡视线约 13 秒，不消耗烟雾弹。'},
  {id:5,name:'哨戒机蜂',role:'工程',icon:'哨',color:'#5fe0dc',cooldown:36,duration:10,
    desc:'部署悬停哨机，10 秒内自动射击 22 米内可见的敌人，最多发射 16 次，每发 11 点伤害。'}
].map(s=>Object.freeze(s)));
