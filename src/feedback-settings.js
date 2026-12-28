export const eventLabel=['无甲命中','命中护甲','护甲破碎','命中头部','击倒确认','爆头击倒'];
export const variants=[['肉感','厚重','轻拍'],['清亮','沉钢','亮银'],['柔碎','低沉','细裂'],['强提示','低鸣','明亮'],['收束','闭锁','柔和'],['双层','撞击','回响']];
export const tailNames=['短尾','自然','长尾'];
export const factoryCodes=Object.freeze([2,4,4,3,3,3]);
export const sourceLabels=['1','2','3','O','S','A02','B02','B04','B05','B06','B07','B08','B09','B10','B11','B12','本地'];
export function feedbackSettings(value){
 const choose=(n,max,d)=>Number.isInteger(n)&&n>=0&&n<=max?n:d;
 return {
  slots:factoryCodes.map((d,i)=>choose(value?.slots?.[i],16,d)),
  tail:choose(value?.tail,2,0),visual:choose(value?.visual,9,0),
  volume:choose(value?.volume,140,100),report:choose(value?.report,120,100),space:choose(value?.space,1,0),numbers:choose(value?.numbers,1,1)
 };
}
export function feedbackCode({slots,tail,visual}){
 const mix=slots.every(k=>k<5)?'C'+slots.map(k=>sourceLabels[k]).join(''):slots.map(k=>sourceLabels[k]).join('/');
 return mix+' + V'+String(visual+1).padStart(2,'0')+' · '+tailNames[tail];
}

