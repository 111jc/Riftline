import {save,skins,weapons} from './data.js';
export const gear=[
 {name:'岩盾防弹背心',code:'BASTION',category:'护具',price:580,desc:'初始护甲从 75 提高到 115。开启军需箱时补满护甲。'},
 {name:'荒原作战靴',code:'STRIDER',category:'机动',price:360,desc:'冲刺速度提高 12%，滑铲距离增加，落地伤害减半。'},
 {name:'夜鸮战术头盔',code:'KESTREL',category:'侦察',price:680,desc:'侦察标记持续时间增加 5 秒，回声扫描半径扩大至 36 米。'},
 {name:'穿甲弹药箱',code:'SABOT',category:'弹药',price:520,desc:'武器备弹增加 50%，对重装卫兵和载具造成额外 20% 伤害。'},
 {name:'战地医疗包',code:'RESCUE',category:'医疗',price:320,desc:'每局多带两个医疗包，治疗时间从 1.68 秒缩短至 1 秒。'},
 {name:'双联破片弹袋',code:'SHRAPNEL',category:'投掷',price:380,desc:'每局额外携带两枚手榴弹，军需箱补充至 5 枚。'},
 {name:'爆破控制器',code:'DETONATOR',category:'爆破',price:450,desc:'每局多带一组遥控炸药，爆破半径提升至 10 米。'},
 {name:'猎隼侦察机',code:'FALCON',category:'无人机',price:760,desc:'续航提升至 32 秒，可投弹两次，侦察机冷却缩短至 16 秒。'},
 {name:'远征补给背包',code:'RANGER',category:'后勤',price:620,desc:'额外携带一枚手榴弹、一组遥控炸药和一个医疗包。'}
];
export const cards=[
 {name:'侦察周卡',code:'SCOUT',days:7,price:460,daily:90,bonus:1},
 {name:'先锋月卡',code:'VANGUARD',days:30,price:1580,daily:130,bonus:3},
 {name:'终身行动卡',code:'COMMAND',days:0,price:5880,daily:160,bonus:6}
];
export const crates=[
 {name:'前线补给箱',price:120,desc:'随机获得一款永久枪械涂装。'},
 {name:'精英武装箱',price:400,desc:'随机获得一件未拥有的永久战术装备。'},
 {name:'典藏涂装箱',price:340,desc:'仅含星云、鎏金与赤蚀系列永久涂装。'}
];
export const passes=[
 {name:'精英通行证',price:1280,n:0,desc:'永久解锁本期高级奖励路线，已达到的等级可补领。'},
 {name:'豪华通行证',price:2380,n:5,desc:'解锁高级路线，额外提升 5 级，赠送 2 张装备箱券。'},
 {name:'提升 1 级',price:180,n:1,desc:'通行证经验增加 300，永久保留本期进度。'}
];
export const bundles=[6,30,68,128,328,648];
export const today=()=>{const t=new Date();return Date.UTC(t.getFullYear(),t.getMonth(),t.getDate())/86400000};
export const maxLevel=20;
export const seasonLevel=p=>Math.min(maxLevel,Math.floor(p.passXP/300)+1);
export function entitlement(p,i){return p.gear.includes(i)&&p.load.includes(i)}
export function equip(p,i){
 if(!p.gear.includes(i))return '请先解锁这件装备';
 if(p.load.includes(i)){p.load=p.load.filter(k=>k!==i);save(p);return '已卸下 '+gear[i].name}
 if(p.load.length>=3)return '最多携带三件，请先卸下一件';
 p.load.push(i);save(p);return '已装备 '+gear[i].name;
}
export function grant(p,i){
 if(p.gear.includes(i))return;
 p.gear.push(i);if(p.load.length<3)p.load.push(i);
}
export function log(p,title,delta=0){
 p.ledger.unshift({time:new Date().toLocaleString('zh-CN',{hour12:false}),title,delta:delta||0,balance:p.coins});
 p.ledger.length=Math.min(50,p.ledger.length);save(p)
}
export function topup(p,n){
 if(!bundles.includes(n))return;
 p.coins+=n*100;log(p,'模拟充值 · ¥'+n,n*100);
}
export function isActive(p,i,day=today()){
 return p.cards[i]===-1||p.cards[i]>day;
}
export function daily(p,i,day=today()){
 if(!isActive(p,i,day)||p.claims[i]>=day)return false;
 p.claims[i]=day;const c=cards[i];
 p.coins+=c.daily;log(p,c.name+' · 每日补给',c.daily);return true;
}
const item=(type,n,id=0)=>({type,n,id});
export function passItem(level,premium){
 if(premium){
  if(level===20)return item('ticket',3,2);
  if(level%5===0)return item('ticket',1,1);
  if(level%3===0)return item('ticket',2);
  if(level===1||level===11)return item('ticket',1,2);
  return item('coin',160);
 }
 if(level===20)return item('ticket',1,1);
 return level%4===0?item('ticket',1):item('coin',40+(level%3)*10);
}
export const prizeName=r=>r.type==='coin'?r.n+' 行动币':crates[r.id].name+'券 × '+r.n;
export function claimPass(p){
 const level=seasonLevel(p);let n=0,money=0,vouchers=0;
 for(let l=1;l<=level;l++)for(let i=0;i<=(p.premium?1:0);i++){
  const key=2*l+i;if(p.redeemed.includes(key))continue;
  const r=passItem(l,i);
  if(r.type==='coin'){money+=r.n;p.coins+=r.n}else{p.tickets[r.id]+=r.n;vouchers+=r.n}
  p.redeemed.push(key);n++;
 }
 if(!n)return '当前等级的奖励已全部领取';
 log(p,'通行证 · '+n+' 份奖励，含 '+vouchers+' 张箱券',money);
 return '已领 '+money+' 行动币、'+vouchers+' 张箱券';
}
export function order(p,type,i){
 const o={gear,cards,passes}[type]?.[i];if(!o)return '商品不可用';
 if(type==='gear'&&p.gear.includes(i))return '装备已拥有';
 if(type==='cards'&&isActive(p,i))return '会员卡已生效';
 if(type==='passes'){
  if(i<2&&p.premium)return '高级路线已解锁';
  if(i===2&&seasonLevel(p)>=maxLevel)return '通行证已满级';
 }
 if(p.coins<o.price)return '余额不足';
 p.coins-=o.price;
 if(type==='gear')grant(p,i);
 if(type==='cards'){
  p.cards[i]=o.days===0?-1:today()+o.days;
  p.tickets[i===2?1:0]+=o.bonus;
 }
 if(type==='passes'){
  if(i<2)p.premium=i+1;
  if(i===1)p.tickets[1]+=2;
  p.passXP=Math.min(5700,p.passXP+300*o.n);
 }
 log(p,o.name,-o.price);return null;
}
export function pool(p,id){
 const rows=[];
 if(id===1){
  for(let i=0;i<gear.length;i++)if(!p.gear.includes(i))rows.push({i,gear:true,w:1})
 }else for(let i=0;i<weapons.length;i++)for(let s=id===2?5:1;s<=7;s++){
  const k=i*10+s;
  if(!p.owned.includes(k))rows.push({i,s,key:k,w:id===2?[12,5,5][s-5]:[0,22,22,17,17,12,5,5][s]});
 }
 return rows;
}
export function draw(p,id){
 const a=pool(p,id),voucher=p.tickets[id]>0,cost=voucher?0:crates[id].price;
 if(!a.length||p.coins<cost)return null;
 let rand=Math.random()*a.reduce((s,x)=>s+x.w,0);
 const r=a.find(x=>(rand-=x.w)<0)||a.at(-1);
 p.coins-=cost;p.boxes++;if(voucher)p.tickets[id]--;
 if(r.gear)grant(p,r.i);else p.owned.push(r.key);
 log(p,crates[id].name+' · '+(r.gear?gear[r.i].name:weapons[r.i].name+' '+skins[r.s])+(voucher?'（券）':''),-cost);
 return r;
}
export function settle(p,result,xp,coins){
 p.passXP=Math.min(5700,p.passXP+xp);p.xp+=xp;p.coins+=coins;
 log(p,result,coins)
}

