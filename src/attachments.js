// Local loadouts are five stable integer codes. Game balancing, the inventory,
// the armoury viewer and the hand rig all use this compatibility table.
const item=(name,desc)=>({name,desc});
function slot(key,name,rows){
  const options=[item('原厂','保留当前枪械和预设的基础表现。'),...rows].map((o,id)=>({id,...o}));
  return {key,name,options};
}
export const attachmentSlots=[
  slot('muzzle','枪口',[
    item('低声抑制器','降低枪声警戒范围，后坐力 −6%。弹速 −9%，开镜速度 −8%。'),
    item('双室制退器','后坐力 −19%，散布 −4%。有效射程 −6%，开镜速度 −5%。'),
    item('长程导流管','弹速 +12%，射程 +9%。后坐力 +8%，移动速度 −4%。')
  ]),
  slot('grip','前握把',[
    item('垂直握把','后坐力 −15%。开镜速度 −6%，移动速度 −2%。'),
    item('斜角握把','开镜速度 +13%，后坐力 −4%。腰射散布 +8%。'),
    item('防滑护片','腰射散布 −17%。换弹时间 +5%。')
  ]),
  slot('stock','枪托',[
    item('缓冲尾托','后坐力 −14%，散布 −6%。移动速度 −4%。'),
    item('战术贴腮板','散布 −12%，开镜速度 +6%。换弹时间 +7%。'),
    item('轻量托架','移动速度 +7%，开镜速度 +9%。后坐力 +13%。')
  ]),
  slot('mag','弹匣',[
    item('扩容供弹','容量约 +33%。换弹时间 +16%，移动速度 −4%。'),
    item('快拔组件','换弹时间 −21%。开镜速度 −6%。'),
    item('短弹匣','换弹时间 −14%，移动速度 +5%。容量约 −22%。')
  ]),
  slot('optic','瞄具',[
    item('开放红点','近战视野开阔，开镜速度 +17%。远处目标较小。'),
    item('封闭全息','中距离环形分划，散布 −6%。开镜速度 −4%。'),
    item('3× 棱镜','中远距离分划，散布 −10%。开镜速度 −13%。按 Y 变倍。'),
    item('6× 远射镜','远射分划，散布 −16%。开镜速度 −23%，移动速度 −3%。按 Y 变倍。')
  ])
];
const family=w=>Number.isInteger(w?.proto)?w.proto:w?.base;
const action=w=>w?.action||(w?.revolver?'revolver':w?.pump||w?.id===3?'pump':'normal');
const helical=new Set([33,62]);
const highCapacity=new Set([14,33,59,62]);
const quietFactory=new Set([1,8,11,25,30,36,40]);

function incompatibility(w,k,n){
  if(!n)return '';
  const base=family(w),a=action(w),id=w?.id,pistol=base===5;
  if((a==='launcher'||id===111)&&k!==4)return '重型发射机构仅支持更换瞄具。';
  if(k===3&&['fixed','breach','side'].includes(a))return '固定弹仓或特殊供弹机构不支持弹匣组件。';
  if(k===3&&[136,137,138,160,163].includes(id))return '专用轮鼓的容量及底座固定。';
  if(k===0&&a==='breach')return '双管前端不兼容单管枪口配件。';
  if(k===1&&a==='breach')return '折开式枪管的前护木需要保留活动空间。';
  if(k===2&&[110,125,135].includes(id))return '当前握持结构没有肩托安装位。';
  if(k===0){
    if(a==='revolver')return '转轮型使用固定枪口。';
    if(quietFactory.has(id)||w?.integral)return '该型号为一体抑制枪管。';
    if(n===1&&(w?.heavy||id===42))return '该重型枪管不支持抑制器。';
  }
  if(k===1){
    if(pistol)return '短枪没有前握把安装位。';
    if(helical.has(id)||a==='helix')return '下置弹筒占用前握把位置。';
    if(a==='pump'&&n===1)return '泵动行程需要留空。';
  }
  if(k===2&&pistol)return '手枪没有可更换的肩托。';
  if(k===3){
    if(a==='revolver')return '转轮弹巢容量固定。';
    if(highCapacity.has(id)||a==='helix'||a==='top')return '该供弹机构的接口固定。';
    if((a==='pump'||a==='tubeLoad'||w?.tube||id===26)&&n===3)return '管式供弹不支持短弹匣。';
    if(pistol&&n===3)return '手枪弹匣不短于握把。';
  }
  if(k===4){
    if(pistol&&n>2)return '短枪仅支持非放大瞄具。';
    if(n===4&&(base===1||base===3))return '短程武器最高支持三倍镜。';
  }
  return '';
}
function slotIndex(k){
  return typeof k==='string'?attachmentSlots.findIndex(s=>s.key===k):k;
}
export function attachmentOptions(w,slotIndexOrKey){
  const k=slotIndex(slotIndexOrKey);
  return (attachmentSlots[k]?.options||[]).map(o=>{
    const reason=incompatibility(w,k,o.id);
    return {...o,disabled:!!reason,reason};
  });
}
export function normalizeAttachments(w,parts){
  return attachmentSlots.map((s,k)=>{
    const n=parts?.[k]??parts?.[s.key];
    return Number.isInteger(n)&&n>0&&n<s.options.length&&!incompatibility(w,k,n)?n:0;
  });
}
// These values are for in-game travel time and destructible material costs.
// They are intentionally independent of any real ammunition specification.
const oldBallistics=[
 [785,.54],[350,.23],[865,.72],[376,.19],[797,.59],[324,.19],
 [307,.15],[445,.36],[278,.29],[322,.18],[480,.41],
 [284,.22],[381,.19],[397,.31],[543,.38],
 [701,.58],[698,.44],[814,.52],[846,.55],[838,.69],
 [898,.81],[866,.76],[963,.88],[941,.96],[820,.67],[625,.63],
 [391,.174],[356,.146],[801,.56],[842,.61],
 [642,.48],[862,.53],[854,.66],[367,.22],[338,.24],
 [893,.83],[654,.597],[374,.17],[407,.23],[821,.615],[284,.18],[406,.28]
];
export function weaponBallistics(w){
  const row=oldBallistics[w?.id];
  return {velocity:w?.velocity??row?.[0]??750,penetration:w?.penetration??row?.[1]??.5};
}
export function magazineCapacity(w,mag){
  const n=w.capacity??w.mag;
  return mag===1?n+Math.max(1,Math.round(n/3)):mag===3?Math.max(2,Math.round(n*.78)):n;
}
export function applyAttachments(w,parts){
  const a=normalizeAttachments(w,parts);
  const [muzzle,grip,stock,mag,optic]=a;
  const b=weaponBallistics(w);
  let kick=1,move=1,reload=1,spread=1,ads=1,speed=1,range=1;
  if(muzzle===1){kick*=.94;speed*=.91;ads*=.92;}
  if(muzzle===2){kick*=.81;spread*=.96;range*=.94;ads*=.95;}
  if(muzzle===3){speed*=1.12;range*=1.09;kick*=1.08;move*=.96;}
  if(grip===1){kick*=.85;ads*=.94;move*=.98;}
  if(grip===2){ads*=1.13;kick*=.96;spread*=1.08;}
  if(grip===3){spread*=.83;reload*=1.05;}
  if(stock===1){kick*=.86;spread*=.94;move*=.96;}
  if(stock===2){spread*=.88;ads*=1.06;reload*=1.07;}
  if(stock===3){move*=1.07;ads*=1.09;kick*=1.13;}
  if(mag===1){reload*=1.16;move*=.96;}
  if(mag===2){reload*=.79;ads*=.94;}
  if(mag===3){reload*=.86;move*=1.05;}
  if(optic===1)ads*=1.17;
  if(optic===2){spread*=.94;ads*=.96;}
  if(optic===3){spread*=.9;ads*=.87;}
  if(optic===4){spread*=.84;ads*=.77;move*=.97;}
  return {...w,attachments:a,adsSpeed:ads,mag:magazineCapacity(w,mag),
    quiet:!!w.quiet||muzzle===1,velocity:Math.round(b.velocity*speed),penetration:b.penetration,
    magnified:optic>=3||(!optic&&family(w)===2),zoom:[w.zoom,55,42,24,12][optic],
    kick:w.kick*kick,spread:w.spread*spread,range:w.range*range,move:w.move*move,reload:w.reload*reload};
}
