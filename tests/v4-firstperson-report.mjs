import {mkdir,readFile,copyFile,writeFile,stat} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
import {V4_LIST} from '../src/v4/catalog.js';
import {weapons} from '../src/op-weapons.js';

const src=resolve('tests/v4-output/firstperson');
const out=resolve(process.argv.find((arg,i)=>i>1&&!arg.startsWith('--'))||join(src,'delivery'));
const cpu=process.argv.includes('--cpu');
const record=join(out,'几何记录'),gallery=join(out,'实机截图');
await mkdir(record,{recursive:true});
const load=async name=>JSON.parse(await readFile(join(src,name),'utf8'));
const matrix=await load('matrix.json'),rotary=await load('rotary.json'),feet=await load('legs.json');
const drift=await load('drift.json'),initialDrift=await load('drift-sample-before.json');
assert.ok(!matrix.fails.length&&matrix.compatibility===V4_LIST.length*weapons.length);
assert.ok(!feet.obstructions.length&&feet.suits===V4_LIST.length&&rotary.minRadiusPx>180);
assert.ok(drift.kits===V4_LIST.length&&drift.vertexDriftMm<.5&&drift.mountDriftMm<.01);
for(const name of ['matrix.json','rotary.json','legs.json','touch-before.json','touch-custom-before.json','drift.json','drift-sample-before.json']){
  await copyFile(join(src,name),join(record,name));
}
const rows=[],extra=[];
const writeCsv=async(name,lines)=>writeFile(join(record,name),'\ufeff'+lines.map(r=>r.map(cell=>{
  const text=String(cell);
  return /[,"\n]/.test(text)?'"'+text.replaceAll('"','""')+'"':text;
}).join(',')).join('\r\n')+'\r\n');
const headers=['套装编号','画质档位','武器编号','型号','机构','请求改装','实际装配','左手接触对象','主手最近距离 mm','支撑手最近距离 mm','换弹手最近距离 mm','主手 2mm 内顶点','支撑手 2mm 内顶点','换弹手 2mm 内顶点','换弹动作相位','53% 可见'];
async function addTouch(file,table){
  const check=await load(file);
  assert.equal(check.alerts.length,0,'Contact issue in '+file);
  assert.equal(check.rows.length,weapons.length);
  assert.equal(check.sampledHands,check.rows.length*3);
  await copyFile(join(src,file),join(record,file));
  for(const row of check.rows){
    const {trigger,support,exchange}=row;
    assert.ok([trigger,support,exchange].every(x=>x.mm!=null&&x.mm<2));
    table.push([check.kit,check.quality,row.id,row.name,row.action,
      '['+check.requestedParts.join(' ')+']','['+row.parts.join(' ')+']',
      row.supportTarget==='gun'?'枪械':'主握手',trigger.mm,support.mm,exchange.mm,
      trigger.contacts,support.contacts,exchange.contacts,row.reloadAt,row.visibleAt53?'是':'否']);
  }
}
for(const {id} of V4_LIST)await addTouch('touch-'+id+'-q3.json',rows);
for(const k of ['11111','22224','33314','33333'])await addTouch('touch-q3-'+k+'.json',extra);
for(const f of ['touch.json','touch-custom.json','touch-q5.json'])await addTouch(f,extra);
await writeCsv('全部干员与枪械.csv',[headers,...rows]);
await writeCsv('M01附加检查.csv',[headers,...extra]);
const maxima=a=>[8,9,10].map(i=>Math.max(...a.map(r=>r[i]))).map(v=>v.toFixed(3));
const worst=maxima(rows),baseline=await load('touch-before.json'),after=await load('touch.json');
const labelMap={trigger:'主握手',support:'支撑手',exchange:'装填手'};
const fixed=baseline.alerts.filter(e=>e.visible).map(e=>[e.name,labelMap[e.label],e.mm,after.rows[e.id][e.label].mm]);
const show=labels=>labels.join('、');
const views=['腰射','瞄准','换弹','副武器','持刀','徒手','低头','翻越','攀爬','滑铲','卧倒'];
const report=[];
const h=text=>report.push(text,'');
const table=(keys,data)=>{
  report.push('| '+keys.join(' | ')+' |','| '+keys.map(()=> '---').join(' | ')+' |');
  for(const r of data)report.push('| '+r.join(' | ')+' |');
  report.push('');
};
h('# 断层行动 V4 第一人称专项验收');
h('保留原游戏的第一人称镜头、枪械、准镜、弹匣和手部握点系统。持枪、徒手、持刀、攀爬和翻越共享同一套袖口。低头及滑铲时，单独绘制带膝关节辅助骨和前掌的下身。旧装扮字段保留在存档里，不再覆盖当前任务服。');

if(!cpu){
  const game=await load('mission-q3/all.json');
  assert.equal(game.crew.length,V4_LIST.length);
  await mkdir(gallery,{recursive:true});
  await copyFile(join(src,'mission-q3/all.json'),join(record,'训练场实测.json'));
  h('## 真实训练关卡截图');
  h('在独立的离线 Edge 浏览器上下文内，通过实际游戏的测试构建进入赭岩矿区自由训练。渲染窗口为 1280 × 720，超高画质，分辨率比例 100%，关闭动态缩放。显卡为 '+game.gpu+'。');
  h('每套重新进入一次关卡，检查实际角色、枪械手套、近战手套、袖口和下装编号，再操作腰射、瞄准、射击后换弹、切枪、切入近战以及移动动作。测试会把人物放到固定箱体旁，随后以移动键和空格触发翻越与攀爬。截图为静态记录，自动步进的时间不能当作实战帧率。');
  const names=game.crew[0].frames.map(frame=>frame.name);
  assert.equal(names.length,views.length);
  const full=[];
  for(const role of V4_LIST){
    const stats=game.crew.find(e=>e.id===role.id);
    assert.equal(stats.started.online,false);
    assert.equal(stats.started.body,role.id);
    assert.equal(stats.started.glove,role.id);
    assert.equal(stats.started.sleeve,role.id);
    assert.equal(stats.started.leg,role.id);
    assert.equal(stats.started.melee,role.id);
    assert.equal(stats.frames.length,names.length);
    const frameLinks=[];
    for(const [i,name] of names.entries()){
      const f=role.id+'-'+name+'.jpg';
      const jpg=join(src,'mission-q3',f);
      assert.ok((await stat(jpg)).size>25000,f);
      await copyFile(jpg,join(gallery,f));
      frameLinks.push('['+views[i]+'](实机截图/'+f+')');
    }
    full.push([role.id+' '+role.name,role.role,...frameLinks]);
  }
  const sheets=[];
  for(const [i,name] of names.entries()){
    const f='All-'+name+'.jpg';
    await copyFile(join(src,'mission-q3',f),join(gallery,f));
    sheets.push('['+views[i]+'](实机截图/'+f+')');
  }
  h('全员同机位对照　'+sheets.join(' · '));
  h('[进入记录与操作状态](几何记录/训练场实测.json)');
  const freed=game.crew.reduce((a,e)=>[a[0]+e.release.freedBuffers,a[1]+e.release.freedMaterials],[0,0]);
  h('逐次返回大厅时，记录到 '+freed[0]+' 次第一人称几何缓冲释放事件与 '+freed[1]+' 次材质释放事件。每套的可见身体部件和袖口共享资源均已归还。');
  table(['干员','任务装',...views],full);
}
h('## 握持与视野');
h('检查使用游戏中的三维网格和实际形变权重。基础清单共 '+rows.length+' 组，逐一创建 '+matrix.suits+' 套外观并为每套切换全部 '+matrix.weapons+' 支枪。每组分别采样主握手与枪、支撑手与枪、换弹手与弹药或弹匣。手枪的支撑手按实际姿势测量与主握手的接触。');
h('每只手取 1,669 个变形后的手部网格顶点，忽略装饰护片。计算这些顶点到目标模型可见三角面的最短距离，每组取最近值。换弹在 53% 进度取样。VR-6、M1897、AT4-CS、FIM-92 的原装供弹件在该帧已进入枪膛或暂时隐藏，改采 37% 进度并记录两次可见性。改装如改变弹容量，同样处理。');
table(['项目','实测结果'],[
  ['默认装配下主握手 / 支撑手 / 换弹手三种最近距离的最大值',show(worst.map(v=>v+' mm'))],
  ['M01 其他画质或配件的附加检查',extra.length+' 组，三个最大值分别为 '+show(maxima(extra).map(v=>v+' mm'))],
  ['第一人称运行姿势',matrix.states+' 组，含 '+matrix.extraLoadouts+' 组附加装配请求的姿态采样'],
  ['居中瞄准射线',matrix.rays+' 次在枪械模型可见时未击中手部或衣袖。高倍镜接替显示的帧单独隐藏枪械。'],
  ['运动中的腕部和袖口连接点偏移',matrix.worstCuffMm.toFixed(3)+' mm'],
  ['近战和攀爬',matrix.meleeStates+' 个更新状态通过有限变换检查'],
  ['释放资源','专项检查结束后，活动第一人称几何引用 '+matrix.postDispose.view.length+' 项，枪械使用者 '+matrix.postDispose.gun.users+' 个，枪械 GPU 驻留 '+matrix.postDispose.gun.resident+' 字节。保留容量受限的 CPU 缓存。']
]);
h('[全部干员与枪械明细](几何记录/全部干员与枪械.csv) · [M01 附加检查](几何记录/M01附加检查.csv) · [姿势与资源记录](几何记录/matrix.json)');
h('最短距离只能说明接触区域的相对位置，不能据此认定整只手没有穿插，也不能代表第三人称动作。改装使用原游戏兼容性筛选，CSV 分列记录请求和实际装配。');

h('## 手型修正前后');
h('首轮发现五支细前托与支撑手有明显间隙，三支 40 毫米发射器的手掌离弹体较远。新增窄握形态并调整第一人称手的局部握点，保留原枪械变换和弹道。下表为 M01 均衡画质、默认装配下相同视角姿势的最近表面距离。');
table(['枪械','部位','调整前 mm','复测 mm'],fixed);
h('[调整前测量记录](几何记录/touch-before.json) · [复测记录](几何记录/touch.json)');
h('换弹接触另按每轮 120 等分，追踪掌心和五指末节各一个实网格顶点在运动弹匣、弹体或快速装弹器坐标系内的位置。首轮 M01 在直装弹体完全进入枪膛前，手指已经松开，最大相对位移 '+initialDrift.vertexDriftMm.toFixed(3)+' mm。现将手指松开与弹体结束显示对齐。');
h('15 套共检查 '+drift.poses.toLocaleString('zh-CN')+' 个程序推进的换弹姿态，得到 '+drift.contactSamples.toLocaleString('zh-CN')+' 个持握区段内的相对位置比较。装填挂点与六个抽样顶点的最大位移分别为 '+drift.mountDriftMm.toFixed(3)+' mm 和 '+drift.vertexDriftMm.toFixed(3)+' mm。测量排除了取物前及放开后的过渡。[修正前](几何记录/drift-sample-before.json) · [修正后](几何记录/drift.json)');
h('## M134 和下肢');
h('在 '+rotary.perKit.length+' 套干员、6 档画质、3 种瞄具请求下，记录 '+rotary.poses+' 个 M134 枪姿和 '+rotary.shots+' 次模拟击发。逐次验证 6 个开火口轮换和枪口投影。按 1920 × 1080 视口投影 '+rotary.sampledVertices.toLocaleString('zh-CN')+' 个手部与衣袖顶点样本，距离准星中心的最小半径为 '+rotary.minRadiusPx.toFixed(1)+' 像素。');
h('平地抽查 '+feet.states+' 个下肢姿势和 '+feet.rays+' 条观察射线。修复俯视侧移时鞋尖跨越中线、滑铲时鞋跟过高。站立、走跑和下蹲时，双鞋底最低点距地面约 1.0 mm，滑铲约 '+(feet.regimes.slide.minY*1000).toFixed(1)+' mm，匍匐为 '+(feet.regimes.crawl.minY*1000).toFixed(1)+' 至 '+(feet.regimes.crawl.maxY*1000).toFixed(1)+' mm。卧倒过渡改由膝部承重，双脚短时抬起可达 '+(feet.regimes.prone.maxY*100).toFixed(1)+' cm。数据描述第一人称下装在平地的竖向位置，不包含斜坡或水平脚滑测量。');
h('[M134 转管记录](几何记录/rotary.json) · [下肢记录](几何记录/legs.json)');
h('## 本机复测');
h('在 Riftline 源码目录的 PowerShell 中运行以下命令，输出到 tests/v4-output/firstperson。');
h(['~~~powershell',
  'node tests/v4-firstperson.mjs',
  'node tests/v4-firstperson-rotary.mjs',
  'node tests/v4-firstperson-drift.mjs',
  'node tests/v4-firstperson-feet.mjs',
  "foreach ($id in 'M01','V4OP01','V4OP05','OP01','OP02','OP03','OP04','OP05','OP06','OP07','OP08','OP09','OP10','OP11','OP12') {",
  '  node tests/v4-firstperson-touch.mjs --actor=$id --quality=3',
  '}',
  "foreach ($kit in '11111','22224','33314','33333') {",
  '  node tests/v4-firstperson-touch.mjs --parts=$kit --quality=3',
  '}',
  'node tests/v4-firstperson-touch.mjs',
  'node tests/v4-firstperson-touch.mjs --custom',
  'node tests/v4-firstperson-touch.mjs --quality=5',
  'node tools/build.mjs --test --out=tests/v4-output/firstperson/game.html',
  'node tests/v4-firstperson-game.mjs all 3',
  '~~~'].join('\n'));
await writeFile(join(out,'第一人称专项验收.md'),report.join('\n'));
console.log(out,rows.length,'base pairs',extra.length,'supplementary pairs',cpu?'geometry only':'with 165 mission frames');
