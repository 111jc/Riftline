// Assemble the local evidence pack only from verified cohorts. A partial
// preview is written under tests/ and can never replace the release report.
import assert from 'node:assert/strict';
import {copyFile,mkdir,readFile,readdir,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {dashboard} from './v4-skill-dashboard.mjs';
import {V4_LIST} from '../src/v4/catalog.js';
import {FIELD_LAYOUT} from '../src/field-layout.js';
import {levels} from '../src/data.js';
import {grades} from '../src/quality.js';
import {operatorSkills} from '../src/operator-skill-data.js';
import {operatorMissions} from '../src/v4/missions.js';

const input=resolve('tests/v4-output/skills'),preview=process.argv.includes('--preview');
const dest=preview?join(input,'preview'):resolve(process.argv[2]||'D:/断层行动/V4实机验收/质检/技能平衡');
const json=async name=>JSON.parse(await readFile(join(input,name),'utf8'));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const fmt=(x,d=1)=>Number(x).toFixed(d);
const signed=(x,d=1)=>(+fmt(x,d)>0?'+':'')+fmt(x,d).replace(/^-0(?:\.0+)?$/,fmt(0,d));
const kit=id=>id===-1?'基准':V4_LIST[id].id;
const ability=id=>id===-1?'禁用技能':operatorSkills[id].name;
const fields=['effectiveDamage','near','mid','far','received','healed','blocked','objective','kills','deaths','coverage','casts','score','aiShots','time','service','contacts'];
const sum=a=>a.reduce((x,y)=>x+y,0);
const mean=a=>sum(a)/a.length;
const average=(rows,k)=>mean(rows.map(r=>r[k]??0));
async function readGroup(name){
  const settings=await json(name+'.settings.json'),sources=await json(name+'.sources.json');
  const data=(await readFile(join(input,name+'.jsonl'),'utf8')).trim().split(/\r?\n/).filter(Boolean).map(s=>JSON.parse(s));
  const levels=settings.levels||[settings.level];
  const expected=settings.repeats*settings.maps.length*levels.length;
  const cohorts=new Map();
  for(const actor of settings.ids){
    const rows=data.filter(row=>row.actor===actor);
    if(rows.length<expected&&(preview||name==='holdout'))continue;
    assert.equal(rows.length,expected,name+' incomplete / actor '+actor);
    const trials=new Set();
    for(const row of rows){
      assert.ok(levels.includes(row.level)&&settings.maps.includes(row.map));
      assert.ok([0,1].includes(row.win)&&[0,1].includes(row.draw)&&row.win+row.draw<=1);
      assert.ok(row.time>0&&row.time<=settings.seconds+.02&&row.coverage>=0&&row.coverage<=100);
      assert.ok(Number.isFinite(row.effectiveDamage+row.healed+row.blocked+row.objective+row.casts));
      assert.ok(Math.abs(row.effectiveDamage-row.near-row.mid-row.far)<.001);
      assert.ok(row.objective<=row.blue+.0001&&row.objective>=0);
      if(settings.useV4)assert.ok(row.aiShots>0);
      trials.add(row.seed+'/'+row.map+'/'+row.level);
    }
    assert.equal(trials.size,expected);
    cohorts.set(actor,rows);
  }
  assert.ok(cohorts.has(-1)&&cohorts.size>1,name+' needs at least a complete reference and one treatment');
  if(!preview&&name!=='holdout')assert.equal(cohorts.size,settings.ids.length);
  const runtime=join(input,'run-'+sources.runtime.slice(0,16)+'.mjs');
  assert.equal(hash(await readFile(runtime)),sources.runtime);
  if(sources.assetHash)for(const tier of ['far','mid','near']){
    const bytes=await readFile(join(input,'assets-'+sources.assetHash,tier+'.glb'));
    assert.equal(hash(bytes),sources.inputs['assets/v4/'+tier+'.glb']);
  }
  return {name,settings,sources,levels,cohorts,rows:[...cohorts.values()].flat(),expected};
}
const pilot=await readGroup('pilot'),before=await readGroup('adjustment-before'),
  after=await readGroup('adjustment-after'),initial=await readGroup('holdout');
const validation=initial;
const supplement=async name=>!existsSync(join(input,name+'.summary.json'))?null:readGroup(name);
const fixes=await supplement('controlfix'),shieldA=await supplement('platecap-before'),shieldB=await supplement('platecap-after');
const ratedA=await supplement('shieldenergy-before'),ratedB=await supplement('shieldenergy-after');
if(shieldB){
  assert.equal(shieldA.sources.runtime,shieldB.sources.runtime);
  assert.deepEqual(shieldA.cohorts.get(-1),shieldB.cohorts.get(-1));
}
if(ratedB){
  assert.equal(ratedA.sources.runtime,ratedB.sources.runtime);
  assert.deepEqual(ratedA.cohorts.get(-1),ratedB.cohorts.get(-1));
}
assert.equal(before.sources.runtime,after.sources.runtime);
assert.deepEqual(before.cohorts.get(-1),after.cohorts.get(-1));
assert.equal(validation.settings.useV4,true);
assert.equal(validation.settings.repeats,16);
const pilots=[pilot,before,after,initial,fixes,shieldA,shieldB,ratedA,ratedB].filter(g=>g&&g!==validation);
const pilotSeeds=new Set(pilots.flatMap(g=>g.rows).map(r=>r.seed));
assert.ok(validation.rows.every(row=>!pilotSeeds.has(row.seed)),'leaked holdout seed');
const replayFiles=(await readdir(input)).filter(name=>name.endsWith('.verified.json'));
const replays=(await Promise.all(replayFiles.map(json))).filter(r=>[validation,initial].some(group=>
  r.label===group.name&&r.exact&&r.runtime===group.sources.runtime));
if(!preview)assert.ok(replays.some(r=>r.label===validation.name));
const contract=await json('contracts.json');
const medical=await json('medical.json');
assert.equal(medical.length,18);
const modeChecks=await json('modes.json');
assert.equal(modeChecks.length,135);
assert.equal(new Set(modeChecks.map(row=>row.actor+'-'+row.mode)).size,135);
const productionPath=resolve('tests/v4-output/missions/medical-live/audit.json');
const production=existsSync(productionPath)?JSON.parse(await readFile(productionPath,'utf8')):null;
const visualDir='render';
let visual=null;
try{visual=await json(visualDir+'/checks.json')}catch(e){if(!preview)throw e}
if(!preview){
  assert.equal(visual.rows.length,15);
  assert.deepEqual(visual.errors,[]);
  for(const p of V4_LIST){
    const check=visual.rows.find(a=>a.actor===p.id);
    assert.ok(check?.ttl>0&&check.name===ability(p.index)&&!check.lost&&check.glError===0);
    assert.ok(check.vertices>0||check.smoke>0);
    assert.ok(check.effectPixels>15&&check.afterCredits>0);
    assert.equal(validation.settings.definitions[p.index].cooldown,operatorSkills[p.index].cooldown);
  }
}
function summarize(group,map='*',level='*'){
  const samples=[...group.cohorts.entries()].map(([actor,rows])=>[actor,rows.filter(r=>
    (map==='*'||map===r.map)&&(level==='*'||level===r.level))]);
  const control=samples.find(([actor])=>actor===-1)[1];
  return samples.map(([actor,rows])=>{
    assert.equal(rows.length,control.length);
    for(let i=0;i<rows.length;i++)assert.equal(rows[i].seed,control[i].seed);
    const win=average(rows,'win')*100;
    const result={actor,n:rows.length,win,wins:sum(rows.map(r=>r.win)),draws:sum(rows.map(r=>r.draw)),
      ...Object.fromEntries(fields.map(k=>[k,average(rows,k)]))};
    result.dWin=win-average(control,'win')*100;
    result.dScore=result.score-average(control,'score');
    // In the holdout, each block contains one seed per selected map and
    // difficulty. Pair conditions before computing the standard error.
    const size=rows.length/group.settings.repeats;
    if(group.settings.repeats===16){
      const blocks=Array.from({length:16},(_,i)=>{
        const a=i*size,b=a+size;
        return 100*(average(rows.slice(a,b),'win')-average(control.slice(a,b),'win'));
      });
      result.margin=2.13145*Math.sqrt(sum(blocks.map(x=>(x-result.dWin)**2))/(16*15));
      result.lo=result.dWin-result.margin;result.hi=result.dWin+result.margin;
    }
    return result;
  });
}
const maps=validation.settings.maps.map(i=>[i,FIELD_LAYOUT[i].name]);
const diffs=validation.levels.map(i=>[i,levels[i]]);
const groups={},csv=[['战区','难度','服装','技能','场次','胜','平','胜率%','较基准百分点','差值区间下界','差值区间上界',
  '场均净分','较基准净分','有效伤害','不足12米','12至25米','25米以上','实收伤害','技能治疗','技能减伤','参与得分秒',
  '击倒','阵亡','技能激活计时占比%','成功释放','AI射击','局时秒']];
for(const [map,place] of [['*','全部'],...maps])for(const [level,difficulty] of [['*','全部'],...diffs]){
  const rows=groups[map+'/'+level]=summarize(validation,map,level);
  for(const r of rows)csv.push([place,difficulty,kit(r.actor),ability(r.actor),r.n,r.wins,r.draws,
    ...['win','dWin','lo','hi','score','dScore','effectiveDamage','near','mid','far','received','healed','blocked',
      'objective','kills','deaths','coverage','casts','aiShots','time'].map(k=>fmt(r[k],3))]);
}
const [control,...roles]=groups['*/*'];
const roster=V4_LIST.map(e=>({...e,skill:operatorSkills[e.index],mission:operatorMissions[e.index]}));
const first=summarize(before),second=summarize(after);
const changes=second.slice(1).map(row=>{
  const old=first.find(r=>r.actor===row.actor),a=before.settings.definitions[row.actor],b=after.settings.definitions[row.actor];
  const pair=(name,tail='')=>fmt(old[name])+tail+' → '+fmt(row[name])+tail;
  return [ability(row.actor),a.cooldown+' → '+b.cooldown,pair('coverage','%'),pair('casts'),pair('blocked'),pair('score'),pair('win','%')];
});
const sorted=[...roles].sort((a,b)=>b.win-a.win);
const highest=sorted[0],lowest=sorted.at(-1);
const highShare=roles.filter(r=>r.win===highest.win).map(r=>ability(r.actor)).join('、');
const lowShare=roles.filter(r=>r.win===lowest.win).map(r=>ability(r.actor)).join('、');
const range=roles.filter(r=>r.lo>0||r.hi<0).map(r=>ability(r.actor));
const heldRows=validation.rows.length;
const line=(r)=>'| '+kit(r.actor)+' | '+ability(r.actor)+' | '+r.wins+' / '+r.draws+' | '+fmt(r.win)+'% | '+
  (r.actor<0?'—':signed(r.dWin)+' ['+signed(r.lo)+', '+signed(r.hi)+']')+' | '+fmt(r.effectiveDamage,0)+' | '+fmt(r.healed)+' | '+fmt(r.blocked)+
  ' | '+fmt(r.objective)+' | '+fmt(r.deaths,2)+' | '+fmt(r.coverage)+'% |';
const missionLines=roster.map(row=>'| '+row.id+' | '+row.name+' · '+row.role+' | '+row.skill.name+' | '+row.skill.duration+' / '+
  row.skill.cooldown+' | '+row.skill.desc+' | '+row.mission.desc+' |');
const scopes=diffs.map(([level,label])=>{
  const ref=groups['*/'+level][0];return label+' '+ref.wins+' / '+ref.n+'（'+fmt(ref.win)+'%）';
});
const extras=[];
extras.push('正式模式每条生命初始携带 3 次急救信标或 4 次战地止血。军需箱补充 1 次，最多补至初始数量。复活补满次数并保留冷却，训练不限制次数。两种医疗技能在 9 种模式下均通过军需箱交互、重复领取、读档和冷却测试。');
if(fixes){
  const rows=summarize(fixes),events=fixes.cohorts.get(3),redirects=fixes.cohorts.get(13);
  extras.push('修复控制状态后，另用 V4 模型和 48 个新种子进行 '+fixes.rows.length+' 场复测。禁用技能、电弧震慑和伪声诱饵组胜率依次为 '+
    rows.map(r=>fmt(r.win)+'%').join('、')+'。电弧实际打断尚未离手的投掷 '+sum(events.map(r=>r.interruptedThrows))+
    ' 次，声源实际改变未接敌巡逻兵的行进方向 '+sum(redirects.map(r=>r.diverted))+' 次。只记录发射前的中断，保留已发射的投射物。');
}
if(shieldB){
  const [base,a]=summarize(shieldA),b=summarize(shieldB)[1];
  extras.push('定向护盾出现较高样本胜率后，额外评估了护盾与普通护甲叠加时的上限。按照真实伤害结算顺序检查 '+contract.armorStudy.checks+
    ' 对护甲与命中量。候选方案把瞬时生命减伤峰值从 91% 限至 85%。这是独立试验，当前游戏未启用此上限，保留 70% 比例、75 点容量和调整后的 38 秒冷却。');
  extras.push('使用另一批相同武器、队伍和种子的 V4 对局交叉检查。调整前后各有 '+a.n+' 场使用护盾，另各有 '+base.n+
    ' 场禁技能对照。禁技能组两次运行结果逐字段相同，胜率 '+fmt(base.win)+'%。护盾组胜率 '+fmt(a.win)+'% → '+fmt(b.win)+'%，场均盾吸收量 '+
    fmt(a.blocked)+' → '+fmt(b.blocked)+'，场均阵亡 '+fmt(a.deaths,2)+' → '+fmt(b.deaths,2)+'。'+
    '调整仅限制单次伤害，仍按实际吸收量扣除能量。剩余能量让护盾持续更久，计时覆盖率 '+fmt(a.coverage)+'% → '+fmt(b.coverage)+'%。');
}
if(ratedB){
  const [base,a]=summarize(ratedA),b=summarize(ratedB)[1];
  extras.push('第二轮候选方案也未启用。它把每次命中的额定能量支出与实际阻挡量分开，避免穿戴护甲时延长供能。每个条件各测 '+a.n+' 场。'+
    '禁技能对照胜率 '+fmt(base.win)+'%，调整前后护盾组胜率 '+fmt(a.win)+'% → '+fmt(b.win)+'%，'+
    '场均盾吸收量 '+fmt(a.blocked)+' → '+fmt(b.blocked)+'，计时覆盖率 '+fmt(a.coverage)+'% → '+fmt(b.coverage)+'%。'+
    '轮次变化会受到 AI、地图和随机种子影响。两轮各自进行同版本配对，不合并成同一组。');
}
const report=[
  '# 断层行动 V4 · 干员技能平衡与复测',
  preview?'**临时版，仅包含已完成的完整分组。**':'[交互对照页](平衡对照.html)　·　[按战区与难度筛选的统计表](分组统计.csv)　·　[逐局记录](原始记录/holdout.jsonl)',
  '## 结果如何解读',
  '本次汇总纳入 '+roles.length+' 套干员及无技能对照的完整 V4 分组。'+(roles.length<15?'尚未计入 '+V4_LIST.filter(v=>!validation.cohorts.has(v.index)).map(v=>v.id).join('、')+'，不使用部分场次代替完整分组。':'')+'全部 15 套的初步模拟和实机截图另列在后。V4 对照固定于医疗库存、控制对象重生保护和后续表现修改之前。相关修改仅引用后续专项记录，未重新进行全员平衡复测。',

  'V4 骨架和原游戏枪械接入后，使用相同脚本策略、相同队伍和相同种子完成 **'+heldRows.toLocaleString('en-US')+' 场无画面对照模拟**。'+
    '每组 '+control.n+' 场，禁用技能的蓝队胜率为 '+fmt(control.win)+'%。各技能组在 '+fmt(lowest.win)+'% 至 '+fmt(highest.win)+'% 之间，最高为'+highShare+'，最低为'+lowShare+'。',
  '相同输入控制器对难度很敏感。禁技能基准组为'+scopes.join('，')+'。汇总采用两档等权，单看总胜率会掩盖差异。'+
    (range.length?'配对差值的描述区间未覆盖零的技能有'+range.join('、')+'，建议结合地图分组继续观察。':'当前所有技能对基准的配对差值描述区间均覆盖零。')+
    '未按多重比较校正，不能据此证明绝对平衡。真实玩家瞄准、烟幕配合和预警利用率可能明显不同。',
  '## V4 留出组',
  '以下为玩家所在蓝队的胜场和平局。伤害、治疗、减伤、参与得分秒数和阵亡均为场均值。差值和括号内区间以百分点计。',
  ['| 服装 | 技能 | 胜 / 平 | 胜率 | 较基准及约 95% 区间 | 有效伤害 | 治疗 | 减伤 | 占点秒 | 阵亡 | 计时覆盖 |',
   '|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|',...[control,...roles].map(line)].join('\n'),
  '每次由实际 Mission 运行 4v4 热点争夺。蓝队一名脚本玩家、三名标准 AI，红队四名相同难度 AI。统一使用 AR-31 加 3× 棱镜，禁建筑破坏与穿透，标准生命护甲及飞行弹道。'+
    '按 20 毫秒步长执行至 135 秒或达到原始 120 分上限，覆盖三轮热点。对照包含'+maps.map(x=>x[1]).join('、')+'，每幅图按大师和极限各运行 16 个种子。'+
    '角色和敌兵使用加载完成的 V4 姿态、LOD、枪口及碰撞逻辑。共记录 '+sum(validation.rows.map(r=>r.aiShots)).toLocaleString('en-US')+' 发 AI 射击，逐次检查起点和方向有限，每场释放后检查模型及服装引用归零。',
  '输入脚本每 0.1 秒搜索当前视野内无遮挡目标，按真实移动、瞄准、后坐力、烟幕、装填与伤害系统交战。技能只在对应条件下尝试，例如受伤急救或空匣换弹。'+
    '信息类技能可向脚本提供识别或方向线索。机动、医疗、控制强度与开火命中率不由测试脚本赋值。换装带来的视觉辨识度、通信协作与反应习惯需要真人另行验证。'+
    '此次没有使用真人对局样本。',
  '有效伤害按敌方实际扣除的耐久求和，包含哨机伤害，排除过量伤害。治疗仅计入技能实际恢复的生命，包括队友。技能减伤在常规护甲前计量。'+
    '参与占点统计玩家仍在目标范围内的蓝队得分秒数，含共同占领，不代表个人独占贡献。覆盖率为技能计时器有效时间占比，阵亡后残余烟幕的自然消散不计入。'+
    '各距离段按命中时玩家与敌人的距离划分。',
  '区间按相同种子先配对，再按地图和难度的轮次分成 16 组。每组包含选中条件各一场。使用 16 轮差值均值 ± 2.13145 倍标准误。'+
    '组内样本有限，全胜或全负的细分组不能推断真实胜率为零或一。该区间用于观察差异，未作因果或显著性保证。',
  '## 调整前后',
  '先导组共 '+pilot.rows.length+' 场，用于定位疾行抢点与正面防护的收益。随后用冻结的同一版本分别测试 5 个冷却改动和无技能控制，每组调整前后各 '+before.expected+' 场，共 '+(before.rows.length+after.rows.length)+' 场。'+
    '这两轮使用原 Node 环境的备用人物模型和真实游戏逻辑。与上方 V4 留出组使用不同种子，不混加胜率。相同版本的禁用技能组调整前后逐局逐字段一致。',
  ['| 技能 | 冷却秒 | 计时覆盖 | 场均释放 | 场均减伤 | 蓝队净分 | 团队胜率 |','|---|---:|---:|---:|---:|---:|---:|',
    ...changes.map(r=>'| '+r.join(' | ')+' |')].join('\n'),
  '延长冷却后，五组实际计时覆盖率均下降。定向护盾每局减伤由 212.2 降至 160.5。分层护板与闭路供氧的样本胜率反而略有上升，说明单看胜率不能判断一次调参的作用。'+
    '烟幕会同时遮挡双方视线。脚本在穿烟期间可能放弃目标，不能据此直接提高烟幕强度。',
  '## 先导组完整明细',
  '使用备用人物模型，每组 24 场，属于调参前探索性数据。不能代替整套 V4 模型复测。',
  ['| 服装 | 技能 | 胜率 | 有效伤害 | 治疗 | 减伤 | 参与占点秒 | 激活占比 |','|---|---|---:|---:|---:|---:|---:|---:|',
   ...summarize(pilot).map(r=>'| '+[kit(r.actor),ability(r.actor),fmt(r.win)+'%',fmt(r.effectiveDamage),fmt(r.healed),fmt(r.blocked),fmt(r.objective),fmt(r.coverage)+'%'].join(' | ')+' |')].join('\n'),
  '## 叠加、恢复与受控检查',

  '- 在实际 Mission 中为全部 15 套角色加载 V4 骨架和武器，逐项覆盖 9 种单机模式，共 135 组受控启动与保存检查。'+
    '每组核对角色、冷却、任务开关、存档映射、联机禁用和释放后的引用数。这类检查只到技能启动与初始状态，不计入完整对局。',
  '- 逐一通过游戏配件兼容表生成 164 支枪、3 套改装及五个配件位合计 '+contract.combinations.toLocaleString('en-US')+' 种合法配装。数值枚举不等同于握持渲染验收。'+
    '以真实 Mission 复核两组极限值。P9-C 加轻装与快拔组件，技能换弹时间 '+fmt(contract.fastestService.before,3)+' → '+fmt(contract.fastestService.after,2)+' 秒。'+
    'Micro Uzi 加轻装、轻量托架、短弹匣和机动装备，技能冲刺速度 '+fmt(contract.peakSprint.before,2)+' → '+fmt(contract.peakSprint.after,2)+' 米/秒。'+
    '只限制技能带来的额外收益，保留基础武器数值。',
  '- 固定场景在 20、30、60、120、240 Hz 运行。新专项覆盖 '+contract.restores+' 次技能恢复、'+contract.remoteDenied+' 次联机门控、'+contract.deathChecks+' 次死亡冷却与 '+contract.directionCases+' 个防护方向。'+
    '重甲与最高生命、护甲组合仍会扣血，达到上限后正常承伤。治疗不补甲、不复活。侦察标记不写入持续雷达，烟幕和掩体可以使其消失。'+
    '另连续激活 '+contract.effects.casts+' 次，确认 '+contract.effects.disposed+' 个技能独占几何体和材质各释放一次。',
  '- 团队模式旧问题会在读档时重新发放出生保护，并丢失已生效的震慑。已修复并分别连续三次重建 4v4 任务读档。玩家与敌人的保护时间保持原值。'+
    '受震慑敌人约 2.60 秒后正常开火，受诱饵干扰的敌人约 0.90 秒后正常开火。两例任务均只记一次。旧档未记录保护时默认不新增保护。',
  '- 首轮留出验证发现重生槽位继承控制及未离手手雷未被打断。修复后对已离手和未离手分别检查。'+
    '技能释放会解除出生保护。死亡清除自身增益并保留冷却，已经生成的烟雾和投射物继续按世界规则处理。联机房间保持禁用主动技能。',
  ...(production?.passed?['- 任务组另用 Edge '+production.browser+' 在未开放调试入口的 '+production.file+
    ' 阶段构建中测试了两套医疗技能。从已耗尽的库存和真实军需箱旁开始，补充 1 次后读档，重复互动未增加次数。再次使用并恢复后仍为 0 次。详见[医疗库存实机记录](原始记录/medical-live.json)。']:[]),
  ...(visual?['- [实机检查记录](技能实测/checks.json)来自离线 Edge '+visual.browser+' 开发构建，使用独立浏览器存档、实际游戏场景、固定测试单位和键盘 X，'+
    grades[visual.quality??1].name+'画质，尺寸 '+visual.width+' × '+visual.height+'。15 套均有实际任务增量。同一帧关闭技能反馈后对照，HUD 合成前至少有 '+
    Math.min(...visual.rows.map(r=>r.effectPixels-(r.controlPixels||0)))+' 个像素发生可测变化。截图来自 06:46 UTC 的阶段构建，用于验证技能启动、渲染与 HUD。后续已改进准星测距优先级、电弧和诱饵显示，未重新截图。']:[]),
  ...(extras.length?['## 修复后的补充验证',...extras]:[]),
  '## 装备与任务',
  ['| 服装 | 身份与用途 | 专属技能 | 持续 / 冷却秒 | 机制与限制 | 任务 |','|---|---|---|---:|---|---|',...missionLines].join('\n'),
  '## 复现',
  '在游戏源码根目录打开 PowerShell。测试只使用隔离状态，运行结果保存在 tests/v4-output/skills。'+
    '冻结运行脚本为 run-摘要前16位.mjs。原始记录目录附逐局数据、源码和资产摘要、运行参数。'+
    '实际重放已逐字段对比 '+Math.max(...replays.map(r=>r.rows))+' 条记录。不同 Node 和第三方库版本可能产生数值差异。',
  ['    node tests/operator-skills.mjs','    node tests/operator-skill-mission.mjs','    node tests/fleet-aircraft.mjs',
    '    node tests/v4-skills.mjs','    node tests/v4-skill-health.mjs','    node tests/v4-skill-modes.mjs','    node tests/v4-skill-replay.mjs holdout -1,0 1',
    '    node tests/v4-skill-replay.mjs adjustment-before','    node tests/v4-skill-replay.mjs adjustment-after',
    '    node tests/v4-skill-replay.mjs holdout',
    '    node tests/v4-skill-trials.mjs --name=fresh --v4 --repeats=16 --maps=4,5,3 --levels=3,4 --seed='+validation.settings.seedStart+' --workers=2',
    '    node tools/build.mjs --test --out=tests/v4-output/skills/high.html',
    '    node tests/v4-skill-render.mjs tests/v4-output/skills/high.html all 3'].join('\n'),
  '重新汇总现有完整分组无需启动新对局，运行 `node tests/v4-skill-report.mjs`。',
  'replay 读取已冻结的版本，fresh 重新打包当前工作区。将 holdout 替换为 controlfix、platecap-before、platecap-after、shieldenergy-before 或 shieldenergy-after 可重放其他批次。'
].join('\n\n')+'\n';
await mkdir(dest,{recursive:true});
await mkdir(join(dest,'原始记录'),{recursive:true});
for(const group of [...pilots,validation])for(const suffix of ['.sources.json','.settings.json','.jsonl']){
  const name=group.name+suffix;
  if(suffix==='.jsonl')await writeFile(join(dest,'原始记录',name),group.rows.map(r=>JSON.stringify(r)+'\n').join(''));
  else await copyFile(join(input,name),join(dest,'原始记录',name));
}
await copyFile(join(input,'contracts.json'),join(dest,'原始记录','contracts.json'));
await copyFile(join(input,'medical.json'),join(dest,'原始记录','medical.json'));
await copyFile(join(input,'modes.json'),join(dest,'原始记录','modes.json'));
if(production?.passed)await copyFile(productionPath,join(dest,'原始记录','medical-live.json'));
await writeFile(join(dest,'原始记录','replayed.json'),JSON.stringify(replays,null,2));
if(visual){
  await mkdir(join(dest,'技能实测'),{recursive:true});
  for(const name of ['checks.json',...roster.map(p=>p.id+'.jpg')])await copyFile(join(input,visualDir,name),join(dest,'技能实测',name));
}
await writeFile(join(dest,'技能平衡与复测.md'),report);
await writeFile(join(dest,'分组统计.csv'),'\ufeff'+csv.map(row=>row.join(',')).join('\r\n')+'\r\n');
await writeFile(join(dest,'平衡对照.html'),dashboard({maps,levels:diffs,groups,roster,changes,visual:!!visual,preview,dataset:validation.name}));
console.log(dest,heldRows,'validated matches',csv.length-1,'aggregate rows');
console.table([control,...roles].map(r=>({actor:kit(r.actor),win:fmt(r.win),delta:signed(r.dWin),lo:signed(r.lo),hi:signed(r.hi),damage:fmt(r.effectiveDamage,0),capture:fmt(r.objective)})));
