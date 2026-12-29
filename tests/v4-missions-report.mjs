// Package the actual measured records after all input sets pass and agree
// on one build. Run this file in the Riftline root after the browser checks.
import {readFile,mkdir,writeFile,copyFile,stat} from 'node:fs/promises';
import {join,resolve,basename} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {V4_LIST} from '../src/v4/catalog.js';
import {missionFor} from '../src/v4/missions.js';
const root=resolve('tests/v4-output/missions'),input=resolve(process.argv[2]||'tests/v4-output/lead/pilot5.html');
const out=resolve(process.argv[3]||'D:/断层行动/V4实机验收/质检/任务与存档');
const meta=await stat(input),sha256=createHash('sha256').update(await readFile(input)).digest('hex');
const get=async file=>JSON.parse((await readFile(join(root,file),'utf8')).replace(/^\uFEFF/,''));
const [played,live,medical,ui,logic,sim,legacy,reg,browser,medSim]=await Promise.all([
 'played-finals/audit.json','live/audit.json','medical-live/audit.json','built/audit.json',
 'logic.json','scripted-finals/audit.json','legacy.json','regressions.json','browser-regressions.json','medical-logic/audit.json'
].map(get));
for(const record of [played,live,medical,ui]){
 assert.equal(record.size,meta.size);assert.equal(record.file,basename(input));
 assert.equal(record.fileTimeUTC,meta.mtime.toISOString());assert.equal(record.browser,played.browser);
}
assert.equal(played.results.length,15);assert.equal(sim.results.length,15);
assert.equal(logic.operators.length,15);assert.equal(ui.rows.length,15);assert.equal(ui.screens.length,11);
assert.equal(medical.passed,true);assert.equal(medSim.passed,true);assert.equal(live.passed,true);
assert.deepEqual([...live.errors,...played.errors,...sim.errors,...legacy.failures,...ui.error],[]);
assert.equal(legacy.cases.length,54);assert.equal(legacy.maps,8);assert.equal(legacy.storyChapters,4);
assert.ok(reg.length>=14&&browser.length>=3&&[...reg,...browser].every(r=>r.exit===0));
for(const row of medical.rows){
 assert.deepEqual(row.steps.map(s=>s.uses),[0,1,1,0,0]);
 assert.deepEqual(row.steps.map(s=>s.loot),[0,1,1,1,1]);
}
const labels={ShiftLeft:'左 Shift',KeyX:'X',KeyW:'W',KeyR:'R',KeyC:'C',Mouse2:'右键瞄准'};
const rows=V4_LIST.map(e=>{
 const spec=missionFor(e.id),full=logic.operators.find(r=>r.key===e.id),r=played.results.find(r=>r.key===e.id);
 assert.equal(full.reward,60);assert.equal(full.repeatReward,0);assert.equal(full.restores,4);
 assert.equal(r.reward,60);assert.equal(r.finished,spec.goal);assert.equal(r.startingValue,spec.goal-1);
 assert.equal(r.mission,spec.name);assert.equal(ui.rows.find(row=>row.id===e.id).skill,r.skill);
 const code=e.original?'原装 '+e.base:e.id;
 return {...r,name:e.name,role:e.role,code,desc:spec.desc,unit:spec.unit,keys:r.input.map(k=>labels[k]).join(' + ')};
}).sort((a,b)=>Number(!a.code.startsWith('原装'))-Number(!b.code.startsWith('原装'))||a.code.localeCompare(b.code));
const raw='验证记录',shots='实机截图',fixtures='独立测试档',scripts='复验脚本';
for(const sub of [raw,shots,fixtures,scripts])await mkdir(join(out,sub),{recursive:true});
const copy=(file,path)=>copyFile(join(root,file),join(out,path));
for(const row of rows){
 const key=row.key;
 const seed=await get('played-finals/fixtures/'+key+'.json');
 assert.equal(seed.actor,key);
 assert.equal(JSON.parse(seed.storage['riftline.local.v1']).duties[key],row.startingValue);
 await copy('played-finals/fixtures/'+key+'.json',fixtures+'/'+key+'.json');
 await copy('played-finals/'+key+'-active.jpg',shots+'/'+key+'-对局.jpg');
 await copy('played-finals/'+key+'-settled.jpg',shots+'/'+key+'-结算.jpg');
 await copy('built/'+key+'.jpg',shots+'/'+key+'-整备.jpg');
}
const fullshots=[
 ['live/01-sprint','01-冲刺达标','疾行达标后显示待结算'],
 ['live/02-live-duty','02-战况面板','按 Tab 核对待入账奖励'],
 ['live/03-settled','03-自然结算','超时后首次奖励计入本局'],
 ['live/04-award-status','04-任务完成','回到整备确认领取状态'],
 ['live/05-ledger','05-交易记录','账户中只增加一笔'],
 ['live/06-training-range','06-训练武器库','训练武器库与跟拍切换'],
 ['live/07-follow','07-训练跟拍','切换到外部视角'],
 ['live/08-first-person','08-第一人称','回到第一人称并选 M134'],
 ['built/1440x810','09-横屏整备','1440 × 810 整备页'],
 ['built/390x844','10-竖屏整备','390 × 844 紧凑窗口']
];
for(const [source,target] of fullshots)await copy(source+'.jpg',shots+'/'+target+'.jpg');
await copy('live/cross-role-fixture.json',fixtures+'/M01-换人续局.json');
for(const {key} of medical.rows){
 await copy('medical-live/'+key+'-fixture.json',fixtures+'/'+key+'-空库存.json');
 for(const stage of ['empty','resupplied','used'])await copy('medical-live/'+key+'-'+stage+'.jpg',shots+'/'+key+'-'+stage+'.jpg');
}
const logs=[
 ['played-finals/audit.json','15套末次贡献实机.json'],['built/audit.json','整备与窗口.json'],
 ['live/audit.json','换人续局与训练.json'],['medical-live/audit.json','医疗补给实机.json'],
 ['logic.json','从零累计与重复结算.json'],['legacy.json','旧版存档迁移.json'],
 ['scripted-finals/audit.json','末次贡献逻辑模拟.json'],['medical-logic/audit.json','医疗补给逻辑模拟.json'],
 ['regressions.json','逻辑回归清单.json'],['browser-regressions.json','浏览器复测清单.json']
];
for(const [source,name] of logs)await copy(source,raw+'/'+name);
for(const test of [...reg,...browser])await copy(test.test+'.log',raw+'/'+test.test+'.log');
const auditScripts=['v4-missions','v4-missions-finals','v4-missions-ui','v4-missions-live','v4-missions-medical','v4-missions-legacy','v4-missions-report','mobility-actors'];
for(const script of auditScripts)await copyFile('tests/'+script+'.mjs',join(out,scripts,script+'.mjs'));
const build={file:basename(input),size:meta.size,timestamp:meta.mtime.toISOString(),sha256,
browser:played.browser,profiles:rows.length,oldRoundChecks:legacy.cases.length,logicChecks:reg.length,roster:rows};
await writeFile(join(out,raw,'构建及结果索引.json'),JSON.stringify(build,null,2));
const methods=[
 ['正式构建实机','每套单独加载临时测试档，任务距目标还差 1 个计量单位，赭岩矿区数据撤离倒计时还有 6.5 秒。实机输入触发最后一次有效贡献。每局布置 1 或 2 名守军，使用原游戏碰撞、弹道、技能、敌人和结算。主任务倒计时自然结束，专属任务按实际贡献独立结算，每份账户从 615 增至 675 行动币。'],
 ['覆盖范围','15 套均使用 M4-R 和原有默认配件。护盾测试把守军放在防护方向，治疗测试预留生命缺口，换弹测试预置弹匣少 9 发。远镜校准需要静止右键瞄准，供氧蹲行测试把蹲键单独配置为 C。每个临时浏览器上下文独立保存，网络关闭，未启用调试接口。'],
 ['从零累计与防重复','Node 运行原 Mission 与 OperatorSkills，从 0 累计每一套的全部目标。各套重复加载 3 次部分进度和 1 次待结算进度，共 60 次。另测同一结算事件重复触发、重复载入已结算进度、错误身份、超范围数值、死亡、训练、联机限制与 7,500 次小数治疗增量。全程使用内存存档。'],
 ['旧档与跨局','只读加载交接备份中的旧版源码，为旧 6 个角色各生成 9 种模式的测试账户与战局。54 份均可由新游戏恢复，合计涉及 8 张地图、4 章剧情、6 个生效中的旧技能。核对原账户的全部字段、当前武器、弹药、血量、队伍得分、波次、在场烟幕和炸药。另用同一账户完成三次脚本剧情结算，跨局治疗贡献只触发一次专属奖励。'],
 ['读档修复','重复恢复会留下旧烟幕和炸药，已改为先清除场上瞬态物件再加载快照。新建组队战局再读档原会刷新 1.75 秒玩家保护、1.2 秒 AI 保护，导致震慑失效。现保存并限制剩余保护、开火延迟、震慑与投掷冷却，下一帧重查视线。旧档缺少计时字段时不额外给予保护。'],
 ['原有断言的变更','tests/mobility-actors.mjs 原来要求角色总数必须等于 6。更新为 15，并验证 15 个 ID 和标签唯一、原 6 个槽位及其装扮兼容。全部原射线、通行、瞄准点和释放断言保留。共运行 4,800 组角色与旧装扮组合，432,000 次射线检查和 57,600 次通行检查。这部分检查实际判定范围，美术穿插需另看模型质检。'],
 ['适用边界','本页为固定构建的实机截图与测试记录。浏览器在每项临近达标时接手，从零累计由独立逻辑测试覆盖。全部为可重复的受控场景，不能据此推算真人胜率或绝对平衡。V4 按整套穿着，旧版装扮只保存旧字段。离线账户可以编辑，防重复覆盖正常游戏路径，无法阻止手工改写本地 JSON。']
];
const commands=[
 'node tests/v4-missions.mjs','node tests/v4-missions-legacy.mjs',
 'node tests/mobility-actors.mjs','node tests/v4-missions-finals.mjs --simulate','node tests/v4-missions-medical.mjs',
 ...['ui','live','medical','finals'].map(name=>'node tests/v4-missions-'+name+'.mjs "'+input+'"'),
 'node tests/v4-missions-finals.mjs "'+input+'" "--fixtures='+join(out,fixtures)+'" --only=OP02,OP10'
];
const intro='从工程根目录 '+process.cwd()+' 运行。复验脚本目录保存此次脚本副本，实际执行使用工程 tests 下的文件及相对依赖。若要测另一份非调试成品，可将命令中的 HTML 路径替换成对应文件。浏览器测试均使用全新离线 Edge 上下文。依次执行，避免同时占用多个 WebGL 实例。';
const note='独立测试档目录内的 18 份 JSON 包含测试账户和临时战局，仅用于脚本，请勿导入日常游戏账户。15 份按服装编号命名的测试档可用 --fixtures 指定目录重放。另三份为换人续局和两套空库存记录，对应脚本从真实游戏逻辑构造同等起始条件。旧档迁移脚本默认依赖 tests/v4-output/before/src 备份，也可通过首个参数指定旧版 src。';
const medText=medical.rows.map(r=>r.key+'（每条生命 '+r.maxUses+' 次）用尽后在军需箱旁按 F，从 0 补至 1。续局再按 F 仍为 1，按 X 后降至 0，生命从 35 升到 '+r.steps[3].hp.toFixed(1)+'。再次续局后库存仍为 0，拾取计数仍为 1。').join('\n\n');
const roundText='凌川测试档从 58.5 米、615 币开始。两次在大厅换人，再继续对局都恢复了凌川。实际按 Shift、W 和 X 达到 60 米时，存档余额仍为 615。结算时入账一次，导出再导入后有 675 币。训练跟拍、切回第一人称和 M134 切换均未增加任务或奖励。';
const testInfo='验收文件 '+basename(input)+'，'+meta.size.toLocaleString('en-US')+' 字节，离线 Microsoft Edge '+played.browser+'。15 套任务在 1152 × 648 窗口中实测，换人续局采用 1280 × 720，整备页另验证 11 种尺寸。';
const md=['# 断层行动 V4 · 任务与存档验收',
 '[打开截图对照页](任务与存档验收.html)',testInfo,'SHA-256  '+sha256,
 '## 实机结算',
 ['| 套装 | 身份与用途 | 技能 | 专属任务 | 输入 | 初始到达标 | 首次奖励 |','|---|---|---|---|---|---|---|',
 ...rows.map(r=>'| '+r.code+' | '+r.name+' · '+r.role+' | '+r.skill+' | ['+r.mission+'](实机截图/'+r.key+'-结算.jpg) | '+r.keys+' | '+r.startingValue+' → '+r.finished+' '+r.unit+' | '+r.reward+' 币 |')].join('\n'),
 '## 换人续局和医疗补给',roundText,medText,...methods.flatMap(([h,p])=>['## '+h,p]),
 '## 复验',intro,note,'~~~powershell\n'+commands.join('\n')+'\n~~~','## 记录',
 logs.map(([,name])=>'- ['+name+'](验证记录/'+name+')').join('\n')].join('\n\n');
await writeFile(join(out,'验收说明.md'),md);
const details=fullshots.map(([,id,title])=>[id,title]);
for(const r of medical.rows)for(const [stage,title] of [['empty','技能耗尽'],['resupplied','军需箱补充'],['used','使用补充次数']])
 details.push([r.key+'-'+stage,r.key+' · '+title]);
const frames=details.map(([id,title])=>`<a class="photo" target="_blank" href="实机截图/${id}.jpg"><img loading="lazy" src="实机截图/${id}.jpg" alt="${title}"><div>${title} ↗</div></a>`).join('');
const html=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>任务与存档验收 · 断层行动 V4</title>
<style>
*{box-sizing:border-box}
:root{color-scheme:dark;--edge:#33454b;--a:#ffad73;--ok:#87e2c8;font:15px/1.7 "Segoe UI","Microsoft YaHei",sans-serif;color:#eaf1f1;background:#0d161c}
body{margin:0}main{width:min(1272px,94%);margin:auto;padding-bottom:3rem}
header{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--edge);padding:1.5rem 0;gap:1rem;flex-wrap:wrap}
header strong{letter-spacing:.14em;font-size:1rem;color:var(--a)}
h1,h2,h3,p,figure{margin:0}
h1{font-size:clamp(2rem,3.5vw,3.6rem);font-weight:700;letter-spacing:.035em;line-height:1.22}
h2{font-size:1.52rem;margin:2.6rem 0 .8rem;letter-spacing:.04em;border-left:.2rem solid var(--a);padding-left:.88rem}
p{color:#b8cbd3;max-width:81em;margin:.58rem 0}
a{color:#aee1ed;text-underline-offset:.32em}a:hover{color:white}
nav{display:flex;gap:1.5rem;flex-wrap:wrap}nav a{text-decoration:none}
.intro{padding:2.4rem 0 1.2rem}
.stats,.photos{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1rem}
.stats{padding:1.6rem 0;border-block:1px solid var(--edge)}
.stats b{display:block;font:600 2.2rem/1.2 "Segoe UI";color:var(--ok)}
.stats span{color:#bccdd4;display:block;margin-top:.3rem}
.review{display:grid;grid-template-columns:minmax(235px,23%) minmax(0,1fr);gap:1.5rem;margin:1.5rem 0}
button{font:inherit;color:inherit;cursor:pointer;background:transparent;border:1px solid var(--edge);padding:.4rem .88rem}
button:hover{background:#20333b}button:focus-visible{outline:2px solid var(--a)}
button[aria-pressed=true]{background:#ffaf7a17;color:#ffc19c;border-color:#ff9d5c}
.crew{display:grid;align-content:start;gap:.18rem}
.crew button{display:grid;grid-template-columns:5.4rem 3rem auto;align-items:center;text-align:left;gap:.25rem;min-height:2.65rem;border-width:0 0 1px;border-left:3px solid transparent}
.crew button[aria-pressed=true]{border-left-color:var(--a)}
.crew small{font-size:.8rem;color:#a7bdc5}.crew b{font-size:1.03rem}.crew span{font-size:.9rem}
.body{display:flex;align-items:center;gap:1.25rem;justify-content:space-between;flex-wrap:wrap}
.body h3{font-size:1.5rem;line-height:1.3}.tabs{display:flex;gap:.38rem}
#shot{display:flex;align-items:center;justify-content:center;aspect-ratio:16/9;background:#132228;overflow:hidden;border:1px solid var(--edge);margin-top:.85rem}
#shot img{width:100%;height:100%;object-fit:contain}
#line{color:var(--ok);font-size:1.04rem;margin:.8rem 0 .1rem}
#desc{margin:.2rem 0}
.photo{display:block;min-width:0;border:1px solid #2e4048;text-decoration:none;background:#142229}
.photo:hover{border-color:var(--a)}.photo img{display:block;width:100%;aspect-ratio:16/9;object-fit:contain;background:#0b1318}
.photo div{padding:.58rem .8rem;color:#cedfe5}
details{padding:.9rem 0;border-bottom:1px solid var(--edge)}summary{font-weight:600;cursor:pointer}
pre,code{font:13px/1.7 Consolas,monospace;overflow-wrap:anywhere}pre{background:#071119;border:1px solid var(--edge);padding:1rem;white-space:pre-wrap}
.links{display:flex;flex-wrap:wrap;gap:.8rem 1.3rem}
@media(max-width:920px){
 :root{font-size:14px}.photos{grid-template-columns:repeat(2,minmax(0,1fr))}.review{display:flex;flex-direction:column}.crew{display:flex;overflow:auto;padding-bottom:.5rem;gap:.6rem}
 .crew button{grid-template-columns:auto auto;white-space:nowrap;gap:.06rem .75rem;border:1px solid var(--edge)}
 .crew span{grid-column:1/-1}.body{gap:.8rem}.stats{grid-template-columns:repeat(2,1fr)}
}
@media(max-width:480px){.photos{grid-template-columns:1fr}.stats b{font-size:1.7rem}.crew button{min-height:3.4rem}.tabs button{font-size:.95rem;padding:.42rem .62rem}}
</style></head><body><main>
<header><strong>RIFTLINE　/　V4</strong><nav><a href="#actors">逐套检查</a><a href="#inventory">换人与补给</a><a href="#method">测试范围</a><a href="#records">原始记录</a></nav></header>
<section class="intro"><h1>干员任务与存档</h1><p>${testInfo}</p><p>每个独立测试档都从距目标还差一个计量单位开始。实机输入达标，主任务超时后仍按专属任务进度计入一次奖励。</p></section>
<div class="stats">
 <div><b>${rows.length} / 15</b><span>实机达标并结算的套装</span></div>
 <div><b>${legacy.cases.length} / 54</b><span>可迁移的旧版测试档</span></div>
 <div><b>${logic.operators.reduce((s,r)=>s+r.restores,0)}</b><span>逻辑测试中的进度恢复次数</span></div>
 <div><b>0</b><span>重复结算额外发放的行动币</span></div>
</div>
<h2 id="actors">逐套检查</h2>
<p>选择套装后切换到整备、对局或结算截图。点击图片查看原尺寸。各套装初始余额均为 615 行动币。</p>
<div class="review">
 <div class="crew" aria-label="套装选择">${rows.map((r,i)=>`<button data-i="${i}" aria-pressed="${i===0}"><small>${r.code}</small><b>${r.name}</b><span>${r.role}</span></button>`).join('')}</div>
 <figure><div class="body"><h3 id="name"></h3><div class="tabs">${['整备','对局','结算'].map(v=>`<button data-view="${v}" aria-pressed="${v==='对局'}">${v}截图</button>`).join('')}</div></div>
 <a id="shot" target="_blank"><img id="pic" alt=""></a><figcaption aria-live="polite"><div id="line"></div><p id="desc"></p><a id="fixture">检查本套独立测试档 ↗</a></figcaption></figure>
</div>
<h2 id="inventory">换人续局与医疗补给</h2>
<p>${roundText}</p>${medText.split('\n\n').map(p=>'<p>'+p+'</p>').join('')}
<div class="photos">${frames}</div>
<h2 id="method">测试范围与局限</h2>
${methods.map(([h,p],i)=>`<details ${i===0||i===6?'open':''}><summary>${h}</summary><p>${p}</p></details>`).join('')}
<h2 id="records">原始记录与复验</h2>
<div class="links">${logs.map(([,name])=>`<a href="验证记录/${name}">${name.replace('.json','')}</a>`).join('')}</div>
<p>${intro}</p><p>${note}</p>
<pre>${commands.join('\n')}</pre>
<p>构建文件的 SHA-256 为 <code>${sha256}</code>。</p>
<a href="验证记录/构建及结果索引.json">查看构建与结果索引</a>　<a href="验收说明.md">查看完整文字记录</a>
<script>
const data=${JSON.stringify(rows)};
const buttons=Array.from(document.querySelectorAll('[data-i]')),tabs=Array.from(document.querySelectorAll('[data-view]'));
const get=id=>document.getElementById(id);
let chosen=0,view='对局';
function draw(){
 const r=data[chosen];
 get('name').textContent=r.name+' · '+r.role+'　/　'+r.skill;
 get('line').textContent=r.mission+'　　 '+r.startingValue+' → '+r.finished+' '+r.unit+'　　 结算 +'+r.reward+' 行动币';
 get('desc').textContent=r.desc+'　测试输入 '+r.keys+'。';
 get('pic').alt=r.code+' '+r.name+' '+view+'截图';
 get('pic').src='实机截图/'+r.key+'-'+view+'.jpg';get('shot').href=get('pic').src;
 get('fixture').href='独立测试档/'+r.key+'.json';
 buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===chosen)));
 tabs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));
}
buttons.forEach((b,i)=>b.onclick=()=>{chosen=i;draw()});
tabs.forEach(b=>b.onclick=()=>{view=b.dataset.view;draw()});
draw();
</script></main></body></html>`;
await writeFile(join(out,'任务与存档验收.html'),html);
console.log('Packaged',out,rows.length,'outfits',legacy.cases.length,'legacy cases',sha256);
