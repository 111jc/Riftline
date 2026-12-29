// Order and sample counts match the V4 GLBs, including the duplicate end
// sample of each cycle. dx and dz are in game coordinates at yaw 0, metres.
const source=[
  ['Idle','自然站立',3.6,109,true],
  ['Walk','前进 · 步行',1.08,125,true],
  ['Run','前进 · 奔跑',.72,125,true],
  ['Jump','纵跳与落地',1.66,51],
  ['Crouch','单膝蹲伏',2.1,121],
  ['Prone','卧倒',2.4,121],
  ['Slide','滑铲',1.54,121],
  ['Down','中弹倒地',1.85,57],
  ['Rifle_Aim','持枪瞄准',3,91,true],
  ['Rifle_Fire','持枪射击',1.8,109,true],
  ['Rifle_Walk','持枪前进 · 步行',1.04,125,true],
  ['Rifle_Run','持枪前进 · 奔跑',.76,125,true],
  ['Rifle_Crouch','持枪蹲伏',1.94,121],
  ['Rifle_LeanLeft','站立左探',1.6,49],
  ['Rifle_LeanRight','站立右探',1.6,49],
  ['Rifle_CrouchLeft','蹲姿左探',1.6,49],
  ['Rifle_CrouchRight','蹲姿右探',1.6,49],
  ['Rifle_Slide','持枪滑铲',1.5,121],
  ['Bind','骨架绑定检查',1,31],
  ['Glove','手套与指节检查',4.2,127,true],
  ['Rifle_Ready','低位举枪与回收',3.2,97,true],
  ['Rifle_Sweep','持枪左右搜索',4.8,145,true],
  ['Rifle_Pitch','持枪俯仰搜索',4,121,true],
  ['Rifle_PivotL','持枪左转身',1.94,59],
  ['Rifle_PivotR','持枪右转身',1.94,59],
  ['Rifle_Jump','持枪纵跳与落地',1.8,361],
  ['WalkBack','后退 · 步行',1.16,125,true],
  ['WalkLeft','左移 · 步行',1.1,125,true],
  ['WalkRight','右移 · 步行',1.1,125,true],
  ['RunBack','后退 · 奔跑',.8,125,true],
  ['RunLeft','左移 · 奔跑',.77,125,true],
  ['RunRight','右移 · 奔跑',.77,125,true],
  ['Rifle_WalkBack','持枪后退 · 步行',1.16,125,true],
  ['Rifle_WalkLeft','持枪左移 · 步行',1.1,125,true],
  ['Rifle_WalkRight','持枪右移 · 步行',1.1,125,true],
  ['Rifle_RunBack','持枪后退 · 奔跑',.8,125,true],
  ['Rifle_RunLeft','持枪左移 · 奔跑',.77,125,true],
  ['Rifle_RunRight','持枪右移 · 奔跑',.77,125,true],
  ['Grenade_Throw','投掷手榴弹',2,201]
];
const newMoves=[
  ['Climb','攀上平台',1.32],
  ['Vault','翻越矮墙',1.06],
  ['Rifle_Prone','持枪卧倒',2.4],
  ['Crawl','低姿匍匐',1.46,true],
  ['Rifle_Crawl','持枪匍匐',1.46,true],
  ['CrouchWalk','蹲姿潜行',1.14,true],
  ['Rifle_CrouchWalk','持枪蹲行',1.14,true],
  ['GetUp','卧姿起身',1.84],
  ['Rifle_GetUp','持枪起身',1.84],
  ['Reload','更换弹药',2.35,false,true],
  ['Switch','收枪与切换',.76,false,true],
  ['Hit','中弹反应',.62,false,true],
  ['Inspect','检视武器',2.6,false,true],
  ['Melee','近战轻击',.61,false,true,1],
  ['MeleeHeavy','近战重击',1.15,false,true,4],
  ['Punch','徒手出拳',.52,false,true,0],
  ['Heal','战地包扎',2.5]
];
const strideData={
  Walk:[0,-1.32,.6], Run:[0,-2.31,.325],
  WalkBack:[0,.94,.61], RunBack:[0,1.54,.37],
  WalkLeft:[-.73,0,.59], WalkRight:[.73,0,.59],
  RunLeft:[-.995,0,.398], RunRight:[.995,0,.398],
  Crawl:[0,-.68,.49], CrouchWalk:[0,-1.02,.57]
};
const pairs={Idle:'Rifle_Aim',Rifle_Aim:'Idle'};
for(const name of ['Walk','Run','Jump','Crouch','Prone','Slide','Crawl','CrouchWalk','GetUp',
  'WalkBack','WalkLeft','WalkRight','RunBack','RunLeft','RunRight']){
  pairs[name]='Rifle_'+name;
  pairs['Rifle_'+name]=name;
}
export const V4_RELEASE=.538;
export const V4_FIRE_PHASES=Object.freeze([.135,.255,.375,.65,.77]);
export const V4_SOURCE_NAMES=Object.freeze(source.map(([name])=>name));
export const V4_ACTIONS=Object.freeze([
  ...source.map(([name,label,duration,frames,loop])=>({
    name,label,duration,frames,loop:!!loop,kind:name==='Bind'||name==='Glove'?'check':'source',melee:-1
  })),
  ...newMoves.map(([name,label,duration,loop,procedural,melee=-1])=>({
    name,label,duration,frames:1+Math.round(60*duration),loop:!!loop,kind:procedural?'procedural':'added',melee
  }))
].map(a=>{
  const n=a.name;
  const [dx,dz,support]=strideData[n.replace('Rifle_','')]||[0,0,0];
  const armed=n.startsWith('Rifle_')||['Reload','Switch','Hit','Inspect'].includes(n);
  return Object.freeze({...a,armed,pair:pairs[n]||null,dx,dz,support,stride:Math.hypot(dx,dz)});
}));
export const ACTION=Object.freeze(Object.fromEntries(V4_ACTIONS.map(a=>[a.name,a])));
