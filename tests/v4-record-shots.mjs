// Shot list for the live-map inspection renderer. Angles are degrees here;
// review.frame accepts radians and resolves tracks in the actual animated rig.
import {strict as assert} from 'node:assert';
import {ACTION,V4_ACTIONS,V4_SOURCE_NAMES} from '../src/v4/motion-actions.js';
import {V4_LIST} from '../src/v4/catalog.js';
import {weapons} from '../src/gun-data.js';
import {skins} from '../src/data.js';
import {FIELD_LAYOUT} from '../src/field-layout.js';
import {normalizeAttachments} from '../src/attachments.js';

const roles={M01:43,V4OP01:46,V4OP05:87,OP01:55,OP02:16,OP03:36,OP04:57,OP05:89,OP06:44,
  OP07:47,OP08:80,OP09:56,OP10:60,OP11:93,OP12:66};
const idMap=Object.fromEntries(V4_LIST.map(a=>[a.id,a]));
export const actors=['M01','V4OP01','V4OP05',...Array.from({length:12},(_,i)=>'OP'+String(i+1).padStart(2,'0'))].map(id=>idMap[id]);
const classes={source:'原始动作',check:'检查姿势',added:'新增动作',procedural:'程序动作'};
const touched=clip=>/^(Rifle_)?Run(Left|Right|Back)?$/.test(clip)||clip==='Rifle_Ready';
const describe=a=>a.name+' · '+a.role;
export const roleVideo=a=>'全员动作/'+a.id+'-'+a.name+'-'+a.role+'.mp4';
const pan=(a,b,d=3.66,y=5,z=36)=>({az:[a,b],elev:Array.isArray(y)?y:[y,y],dist:Array.isArray(d)?d:[d,d],fov:z});
const close=(track,a,b,d,y=10,fov=35)=>({...pan(a,b,d,y,fov),track,crop:true});
const low=(a,b,elev=12)=>({az:[a,b],elev:[elev,elev+2],fov:35,zoom:.95});
const moves=[
  ['Idle',pan(38,-22,[3.87,3.54],[8,4])],
  ['Rifle_Ready',pan(-60,-28,[3.6,3.46],[2,6])],
  ['Rifle_Aim',close('gun',35,70,[2.46,2.18],[5,8])],
  ['Rifle_Fire',close('gun',-74,-49,[2.26,1.91],[5,8]),1,.76],
  ['Reload',close('body',-61,-39,[2.05,2.46],[9,13]),1,.8],
  ['Switch',close('body',20,48,[2.33,2.49],[7,11]),1,.5],
  ['Inspect',close('body',51,20,[2.53,2.01],[13,8])],
  ['Walk',pan(66,86,3.57),2],
  ['WalkBack',pan(-72,-43,3.62),2],
  ['WalkLeft',pan(24,-4,3.58),2],
  ['WalkRight',pan(171,195,3.61),2],
  ['Run',pan(-107,-74,3.68,[4,0]),3],
  ['RunBack',pan(46,79,3.62),3],
  ['RunLeft',pan(-34,-4,3.65),3],
  ['RunRight',pan(4,34,3.65),3],
  ['Rifle_Walk',pan(-83,-48,3.62),2],
  ['Rifle_WalkBack',pan(71,95,3.58),2],
  ['Rifle_WalkLeft',pan(-11,-38,3.57),2],
  ['Rifle_WalkRight',pan(13,42,3.57),2],
  ['Rifle_Run',pan(-80,-100,3.71,[3,5]),3],
  ['Rifle_RunBack',pan(65,88,3.67),3],
  ['Rifle_RunLeft',pan(22,-9,3.64),3],
  ['Rifle_RunRight',pan(-19,17,3.64),3],
  ['Jump',pan(76,53,[4.26,4.18],[2,5]),1,.8],
  ['Rifle_Jump',pan(-61,-77,4.21,[3,6]),1,.8],
  ['Climb',pan(112,90,[4.56,4.05],[11,7]),1,.56],
  ['Vault',pan(-110,-84,[4.34,4.07],[10,7]),1,.5],
  ['Slide',low(71,92,8),1,.74],
  ['Rifle_Slide',low(-81,-57,10),1,.69],
  ['Crouch',low(61,34,7)],
  ['CrouchWalk',low(-65,-99,8),2],
  ['Rifle_Crouch',low(-38,-68,7)],
  ['Rifle_CrouchWalk',low(89,59,7),2],
  ['Prone',low(68,92,13)],
  ['Crawl',low(-78,-33,16),2],
  ['GetUp',low(78,47,11)],
  ['Rifle_Prone',low(-68,-85,11)],
  ['Rifle_Crawl',low(56,87,12),2],
  ['Rifle_GetUp',low(-80,-53,12)],
  ['Rifle_LeanLeft',pan(-15,10,3.61,5),1,.8],
  ['Rifle_LeanRight',pan(12,-12,3.61,5),1,.8],
  ['Rifle_CrouchLeft',low(-27,7,6),1,.8],
  ['Rifle_CrouchRight',low(27,-7,6),1,.8],
  ['Rifle_Sweep',pan(-22,31,[3.47,3.69],[4,9])],
  ['Rifle_Pitch',pan(-71,-91,[3.94,3.82],[5,2])],
  ['Rifle_PivotL',pan(16,47,[3.61,3.74],7)],
  ['Rifle_PivotR',pan(-16,-47,[3.61,3.74],7)],
  ['Grenade_Throw',pan(79,52,[4.13,4.29],[5,7]),1,.77],
  ['Melee',pan(51,74,[3.76,3.68],[7,4]),1,.43],
  ['MeleeHeavy',pan(-49,-71,[4.14,3.89],[7,3]),1,.62],
  ['Punch',pan(42,69,[3.47,3.56],[7,5]),1,.4],
  ['Hit',close('body',-15,-47,[2.47,2.71],8),1,.42],
  ['Heal',close('body',42,7,[2.71,2.15],13)],
  ['Down',low(-67,-99,16),1,.87],
  ['Bind',pan(18,0,3.73,4),1,.6],
  ['Glove',close('hands',-39,48,[1.29,1.64],[23,14])]
];
const extra=V4_ACTIONS.filter(a=>!moves.some(([n])=>a.name===n));
for(const a of extra)moves.push([a.name,low(-65,-49,7)]);
// Set the dolly trajectory once per movement. A per-frame bounding-box fit
// would pump the camera whenever an arm, boot or stock reaches an extremum.
const lowDolly={
  Slide:[3.82,2.86],Rifle_Slide:[3.84,3.03],
  Crouch:[3.86,3.29],Rifle_Crouch:[3.83,3.31],
  CrouchWalk:[3.37,3.24],Rifle_CrouchWalk:[3.39,3.26],
  Prone:[3.81,2.74],Rifle_Prone:[3.86,2.93],
  Crawl:[2.94,3.22],Rifle_Crawl:[3.25,3.03],
  GetUp:[2.82,3.85],Rifle_GetUp:[2.99,3.84],
  Rifle_CrouchLeft:[3.57,3.4],Rifle_CrouchRight:[3.57,3.4],Down:[3.83,2.84]
};
for(const [name,camera] of moves)if(lowDolly[name])camera.dist=lowDolly[name];
assert.equal(new Set(moves.map(([n])=>n)).size,V4_ACTIONS.length);
assert.equal(V4_SOURCE_NAMES.length,39);assert.equal(actors.length,15);assert.equal(weapons.length,164);

function actionShots(fixed){
  // Keep nearby actions on one operator. All actors have independent full
  // movement passes as well as this short mixed inspection reel.
  const starts=[0,4,7,11,15,19,23,25,29,33,36,39,43,47,51];
  const regular=moves.map(([clip,camera,cycles=1,speed=1],i)=>{
    const actor=fixed||actors[starts.findLastIndex(index=>index<=i)];
    const action=ACTION[clip],weapon=roles[actor.id];
    const extension=({OP05:.125,OP06:.182,V4OP05:.075,OP08:.062,OP03:.069})[actor.id];
    if(extension&&['Rifle_Crawl','Rifle_Prone','Rifle_GetUp'].includes(clip)){
      camera={...camera,panX:clip==='Rifle_Crawl'?extension:-extension,dist:camera.dist.map(d=>d+.08)};
    }
    const adjusted=touched(clip),sub=adjusted?clip==='Rifle_Ready'?'肩髋联动':'修正跑姿':classes[action.kind];
    const sourceMotion=!adjusted&&V4_SOURCE_NAMES.includes(clip);
    return {clip,camera,cycles,speed,actor,weapon,title:action.label,sub,sourceMotion,adjusted,
      detail:clip,chapter:action.label+(adjusted?' · '+sub:'')+'  /  '+clip};
  });
  const archived=regular.filter(s=>s.adjusted).map(s=>({...s,adjusted:false,archived:true,
    sourceMotion:true,sub:'原轨回放',chapter:s.title+' · 原轨回放  /  '+s.clip}));
  return [...regular,...archived];
}

function tourShots(){
  return actors.flatMap((actor,i)=>{
    const weapon=roles[actor.id],direction=i%2?-1:1;
    const title=describe(actor),sub=actor.original?'原版装备':'任务装备';
    return [
      {clip:'Idle',actor,weapon,title,sub,detail:'全身环视',chapter:actor.id+'  /  '+title,
       camera:pan(-34*direction,237*direction,[3.69,3.67],[5,7]),speed:.9}
    ];
  });
}
const special=[
  ['M4-R','基准卡宾枪','Rifle_Fire','right','扳机与食指'],
  ['M4-R','垂直握把 · 全息','Rifle_Fire','left','前托支撑',[2,1,1,1,2],2],
  ['G17-F','双手持枪','Rifle_Fire','hands','掌心贴合'],
  ['Rhino 60DS','转轮手枪','Reload','hands','转轮供弹',null,6],
  ['R870-C','泵动霰弹枪','Rifle_Fire','left','活动护木'],
  ['KSG-12','无托霰弹枪','Reload','hands','下方供弹'],
  ['AUG-N','无托步枪','Rifle_Fire','shoulder','贴肩位置',null,4],
  ['P90-E','上置供弹','Reload','hands','握把与弹匣'],
  ['VEC-K','紧凑冲锋枪','Rifle_Fire','left','斜角握把',[0,2,3,2,1],3],
  ['TAC-50','长枪管狙击枪','Rifle_Aim','right','后握与瞄具'],
  ['M249-B','箱式供弹机枪','Reload','hands','供弹机构'],
  ['M134','旋转机枪','Rifle_Fire','left','偏置侧握'],
  ['M134','旋转机枪','Rifle_Fire','muzzle','旋转枪口'],
  ['AT4-CS','单管发射器','Rifle_Aim','shoulder','肩部承托'],
  ['M202 FLASH','多管发射器','Rifle_Aim','hands','双手间距'],
  ['RPG-7','发射器','Rifle_Aim','right','右手握把'],
  ['M1 Garand','历史步枪','Reload','hands','握持与供弹']
];
function gunShots(all=false){
  const list=all?weapons.map(w=>[w.name,'原厂配置','Rifle_Aim','gun','实机握持']):special.filter((_,i)=>![5,7,8,14,16].includes(i));
  return list.flatMap(([name,category,cycle,track,detail,parts,skin=0])=>{
    const w=weapons.find(v=>v.name===name);
    assert(w,'Missing weapon '+name);
    const sub=category+(skin?' · '+skins[skin]:'');
    const actor=actors[0],weapon=w.id,title=name,pistol=w.base===5;
    const side=track==='right'||track==='shoulder'?1:-1;
    const size=pistol?.74:weapon===111?1.29:1;
    const middle={actor,weapon,title,sub,skin,parts:normalizeAttachments(w,parts)};
    const chapter=String(weapon+1).padStart(3,'0')+'  /  '+name+' · '+sub+(all?'':' · '+detail);
    const overview={...middle,clip:'Rifle_Aim',camera:close('gun',-side*72,-side*103,[1.92*size,1.61*size],[7,9]),
      detail:'整体握持',chapter,speed:all?1.66:1};
    const d=({left:weapon===111?.81:.7,right:.57,hands:pistol?.74:.98,muzzle:.74,shoulder:1.22})[track];
    const near={...middle,clip:cycle,camera:close(track,side*67,side*96,[d*1.25,d],[16,6]),
      detail,chapter:null,speed:cycle==='Rifle_Fire'?.72:1};
    return all?[overview]:[overview,near];
  });
}
function compareShots(){
  return actors.slice(0,3).flatMap(actor=>{
    const weapon=43,details=[
      ['Idle','整体轮廓',pan(35,-22,3.67,5),1],
      ['Rifle_Walk','左肘与胸挂',close('elbow',-82,-109,1.19,[17,26]),2],
      ['Rifle_Run','肩甲与衣褶',close('body',63,96,2.09,14),3],
      ['Rifle_Fire','扳机与手指',close('right',77,102,.75,10),1],
      ['Rifle_Crouch','屈膝与护具',close('knees',-47,-77,1.76,9),1],
      ['Walk','右靴与脚趾',close('boot',76,111,1.14,13),2],
      ['Rifle_Jump','起跳与落地',pan(-65,-52,4.4,5),1]
    ];
    return details.map(([clip,title,camera,cycles])=>({
      clip,title,camera,cycles,weapon,actor,speed:clip==='Idle'?1:.78,
      sub:'同帧对照',detail:ACTION[clip].label,chapter:actor.id+'  /  '+title,compare:true
    }));
  });
}
// A short, internal location scout. Used to check readability in each of
// the real fields before assigning role-specific maps to the long reels.
function scoutShots(){
  return ['M01','OP07','OP02','OP03','M01','OP05','OP09','OP12'].flatMap((id,map)=>{
    const actor=idMap[id],weapon=roles[id],title=FIELD_LAYOUT[map].name;
    const sub=id,detail=describe(actor);
    return [
      {clip:'Idle',actor,weapon,title,sub,detail,chapter:title,camera:pan(-32,183,3.69,6),map},
      {clip:'Rifle_Aim',actor,weapon,title,sub,detail,chapter:null,camera:close('gun',-77,60,2.2,8),map},
      {clip:'Rifle_Run',actor,weapon,title,sub,detail,chapter:null,camera:pan(-83,-107,3.66,5),map}
    ];
  });
}
export function plan(key,cfg,filter={}){
  const fixed=idMap[key];
  const sets={
    mix:['全动作实机编排','01-全动作实机编排.mp4',()=>actionShots(null)],
    tour:['十五套干员动态巡览','02-十五套干员动态巡览.mp4',tourShots],
    guns:['典型枪型握持特写','03-典型枪型握持特写.mp4',()=>gunShots(false)],
    compare:['原模与近景同帧对照','06-原模与近景同帧对照.mp4',compareShots],
    armory:['164 支原枪握持巡览','07-全枪械握持巡览.mp4',()=>gunShots(true)],
    scout:['地图光照抽检','scout.mp4',scoutShots]
  };
  const [title,file,build]=fixed?[describe(fixed)+' · 全动作',roleVideo(fixed),()=>actionShots(fixed)]:sets[key]||[];
  assert(build,'Unknown reel '+key);
  let rows=build();
  if(filter.names)rows=rows.filter(s=>filter.names.split(',').includes(s.clip));
  if(filter.actors)rows=rows.filter(s=>filter.actors.split(',').includes(s.actor.id));
  if(filter.guns)rows=rows.filter(s=>filter.guns.split(',').includes(String(s.weapon)));
  if(filter.limit)rows=rows.slice(0,+filter.limit);
  if(filter.sample)rows=rows.map(s=>({...s,sample:true}));
  assert(rows.length,'Empty shot list');
  const shots=[],chapters=[];
  let frame=0;
  for(const [index,s] of rows.entries()){
    const a=ACTION[s.clip],cycles=s.cycles??1,speed=s.speed??1;
    assert(a&&weapons[s.weapon]&&s.actor,'Incomplete shot '+index);
    const duration=a.duration*cycles/speed;
    const count=filter.sample?+filter.sample:Math.max(2,Math.round(duration*cfg.fps));
    if(s.chapter||index===0)chapters.push({title:s.chapter||s.title,start:frame,clip:s.clip,actor:s.actor.id,weapon:s.weapon});
    const ch=chapters.at(-1);
    ch.end=frame+count;
    const cyclesPerCut=a.stride?cycles:1;
    const shift=a.name.endsWith('Slide')?3.48:0;
    const offset=[-.5*cyclesPerCut*a.dx,0,-.5*(cyclesPerCut*a.dz-shift)];
    const switchFrom=s.clip==='Switch'?(s.weapon===93?43:93):undefined;
    const gunName=(switchFrom===undefined?'':weapons[switchFrom].name+' → ')+weapons[s.weapon].name;
    shots.push({...s,cycles,speed,duration,count,action:a,start:frame,number:chapters.length,offset,
      gunName,switchFrom,subject:describe(s.actor),skin:s.skin||0});
    frame+=count;
  }
  const map=Number(cfg.map??4),mapName=FIELD_LAYOUT[map].name;
  return {key,title,file,map,mapName,shots,chapters,frames:frame,fixed:fixed?.id||null,
    method:'实机编排 · '+mapName+' · '+(key==='compare'?'原模与近景同帧':'近景模型')+' · 固定时钟 · 无声'};
}
export function validatePlan(p,{actors,actions,weapons:worldGuns}){
  assert.deepEqual(actors.map(a=>a.id),V4_LIST.map(a=>a.id));
  assert.deepEqual(actions.map(a=>[a.name,a.duration,a.kind,a.armed]),V4_ACTIONS.map(a=>[a.name,a.duration,a.kind,a.armed]));
  assert.deepEqual(worldGuns.map(a=>[a.id,a.name]),weapons.map(a=>[a.id,a.name]));
  if(p.key==='mix'||p.fixed){
    assert.equal(p.shots.filter(s=>!s.archived).length,V4_ACTIONS.length);
    assert.equal(p.shots.filter(s=>s.archived).length,V4_SOURCE_NAMES.filter(touched).length);
    assert.deepEqual(p.shots.filter(s=>s.sourceMotion).map(s=>s.clip).sort(),[...V4_SOURCE_NAMES].sort());
    assert.equal(new Set(p.shots.map(s=>s.actor.id)).size,p.fixed?1:15);
  }
  if(p.key==='tour')assert.equal(new Set(p.shots.map(s=>s.actor.id)).size,15);
  if(p.key==='armory')assert.equal(new Set(p.shots.map(s=>s.weapon)).size,weapons.length);
}

// Used identically by the geometric camera preflight and browser recording.
// Returning a value and writing a named property separates the Playwright
// transfer boundary from the pure interpolation function.
export function registerLenses(){
  const rad=deg=>deg*Math.PI/180;
  const smooth=t=>t*t*(3-2*t);
  const lerp=(a,t)=>a?a[0]+(a[1]-a[0])*t:undefined;
  globalThis.__v4Lens=(s,i)=>{
    const lens=s.camera,t=i/Math.max(1,s.count-1),u=smooth(t);
    const p=t*s.cycles,cycle=Math.min(s.cycles-1,Math.floor(p)),phase=p-cycle;
    return {phase,cycle,offset:s.offset,track:lens.track||'auto',
      azimuth:rad(lerp(lens.az,u)),elevation:rad(lerp(lens.elev,u)),distance:lerp(lens.dist,u),
      fov:lens.fov,zoom:lens.zoom||1,target:lens.target,panX:lens.panX||0,panY:lens.panY||0};
  };
}
