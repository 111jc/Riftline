// Package the indexed offline player after accounting for every movie.
// --preview=check-mix,check-v4route uses only the internal verification folder.
import {args,repo,base,output,verify,readDelivery,run,hash,stamp} from './v4-record-core.mjs';
import {readFile,writeFile,mkdir,access} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {relative,join} from 'node:path';
import {actors} from './v4-record-shots.mjs';
import {ACTION,V4_ACTIONS,V4_SOURCE_NAMES} from '../src/v4/motion-actions.js';

const preview=!!args.preview,root=preview?verify:output;
const keys=preview?String(args.preview).split(','):['mix','tour','guns','first','follow','revision'];
const path=f=>relative(root,f).replaceAll('\\','/');
const list=[],records=[],people=new Set(),types={source:'原始动作',check:'检查姿势',procedural:'程序动作',added:'补充动作',driven:'速度状态'};
const csv=[['影片','章节','开始时间','结束时间','起始帧','结束帧（不含）','战区','干员','动作','片段名','类型','武器或道具','标称倍率','文件']];
const findActor=id=>actors.find(a=>a.id===id);
const pad=n=>String(n).padStart(2,'0');
const num=n=>n.toLocaleString('en-US');
const unique=items=>[...new Set(items)];
const categories={mix:'动作总览',tour:'装备巡览',guns:'持枪检查',compare:'同帧对照',armory:'全枪械',first:'第一人称实战',follow:'第三人称训练跟拍'};
Object.assign(categories,{revision:'并排对照','revision-first':'首轮试玩','revision-new':'修正版本'});
const coverDir=join(root,'封面');await mkdir(coverDir,{recursive:true});

async function cover(key,r){
  const file=join(coverDir,key+'.jpg');
  const s=r.shots?.find(s=>r.revision?s.mode==='sole':s.clip===(key==='mix'?'Rifle_Walk':'Rifle_Ready'))||r.shots?.[0];
  const frame=r.kind==='first'?Math.round(5*r.video.fps):r.kind==='follow'?Math.round(3.33*r.video.fps):
    s?s.start+Math.floor(s.count*.54):0;
  await run('ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-y','-ss',String(Math.min(frame,r.video.frames-1)/r.video.fps),
    '-threads','2','-i',r.file,'-vf','scale=min(1440\\,iw):-2:flags=lanczos','-frames:v','1','-q:v','2',file]);
  await access(file);return path(file);
}
function cue(c,r){
  const rows=(r.shots||[]).filter(s=>s.start>=c.start&&s.start<c.end);
  const s=rows[0];
  let name=c.title,short='',info='';
  const end=stamp(c.end/r.video.fps,true);
  if(s){
    if(r.revision){
      name=s.title;short=s.clip+'  /  '+s.speed.toFixed(2)+'×';
    }else if(r.key==='tour'){
      name=s.subject;short=s.actor.id+'   /   全身环视';
    }else if(r.key==='armory'||r.key==='guns'){
      name=s.gunName;short=s.sub;
    }else if(r.key==='compare'){
      name=s.title;short=s.actor.id+'   /   '+s.detail;
    }else{
      name=s.action.label+(s.adjusted||s.archived?' · '+s.sub:'');short=s.clip;
    }
    const labels=unique(rows.map(x=>x.clip)).join(' + ');
    const gear=unique(rows.map(x=>x.action.armed?x.gunName:x.action.melee===1?'战术小刀':
      x.action.melee===4?'破障手斧':x.action.melee===0?'徒手':x.clip==='Grenade_Throw'?'手榴弹':'空手')).join('、');
    info=[s.actor.id+' '+s.subject,gear,unique(rows.map(x=>x.adjusted||x.archived?x.sub:types[x.action.kind])).join('、'),labels].join('　/　');
    if(r.key==='guns')info+='　/　'+rows.at(-1).detail;
  }else{
    const a=r.actor;
    info=(a?a.id+'  '+a.name+' · '+a.role+'　/　':'')+(r.kind==='first'?'本机人机对战':'自由训练')+'　/　游戏原声音效';
  }
  info+='　/　'+stamp(c.start/r.video.fps,true)+' – '+end;
  return {name,short,info,start:c.start,end:c.end};
}

for(const key of keys){
  const r=await readDelivery(key);
  assert.equal(r.test,preview,'Only release recordings can be published');
  const dataDir=join(preview?join(verify,key):root,'复核数据'),meta=join(dataDir,key+'.json');
  const a=JSON.parse(await readFile(meta,'utf8'));
  assert.equal(a.sha256,r.sha256);assert.equal(await hash(r.file),r.sha256);
  assert.equal(a.frameCheck.frames,r.video.frames);
  if(!preview){
    assert(!r.debug,'No debug capture in final player');
    assert(!a.frameCheck.rare.length,'Inspect uniform frames before publishing');
    if(r.fixed||r.key==='mix'){
      const actions=unique(r.shots.map(x=>x.clip)).sort();
      assert.deepEqual(actions,Object.keys(ACTION).sort());
      if(r.fixed){
        assert.deepEqual(unique(r.shots.map(s=>s.actor.id)),[r.fixed]);
        people.add(r.fixed);
      }
    }
    if(r.key==='armory')assert.equal(unique(r.shots.map(s=>s.weapon)).length,164);
    if(r.key==='tour')assert.equal(unique(r.shots.map(s=>s.actor.id)).length,15);
    if(r.kind)assert(r.replayCheck?.hud&&r.replayCheck?.input&&r.replayCheck?.sfx,'Missing input replay check');
  }
  const actualKey=r.kind||r.key,actor=findActor(r.fixed),{duration,fps,width,height,frames}=r.video;
  const method=r.kind?(r.kind==='first'?'实时对局规则 · 自动键鼠':'自由训练 · 自动键鼠'):'验收页实机编排';
  const caption=actor?r.fixed+'   /   '+r.chapters.length+' 段':(r.pcm?'原声':'无声')+'   /   '+r.chapters.length+' 章';
  const shortTitle=actor?actor.name+' · '+actor.role:r.title;
  const folder=join(preview?join(verify,key):root,'抽帧');
  const sheet=join(folder,key+'.jpg');
  await access(sheet);
  const poster=await cover(key,r);
  list.push({key,title:preview?'内部预览 · '+r.title:r.title,shortTitle,caption,tag:(categories[actualKey]||'全员动作')+'　/　'+method,
    summary:[width+' × '+height,fps+' fps',num(frames)+' 帧',r.mapName||'零号船坞',r.pcm?'游戏音效 · 立体声':'无声'].join('　·　'),
    fps,duration,file:path(r.file),sheet:path(sheet),json:path(meta),poster,
    linked:r.revision?'revision':r.fixed||r.key==='mix'?'actors':null,
    group:actor?'按干员查看':r.revision?'动作修正':'专题',chapters:r.chapters.map(c=>cue(c,r))});
  records.push(a);
  for(const [index,c] of r.chapters.entries()){
    const actions=(r.shots||[]).filter(s=>s.start>=c.start&&s.start<c.end);
    if(!actions.length)actions.push(null);
    for(const s of actions){
      const start=s?.start??c.start,end=s?start+s.count:c.end,operator=s?.actor||r.actor;
      const prop=s?.action.armed?s.gunName:s?.action.melee===1?'战术小刀':s?.action.melee===4?'破障手斧':
        s?.action.melee===0?'徒手':s?.clip==='Grenade_Throw'?'手榴弹':s?'空手':'见对局 HUD';
      csv.push([r.title,index+1,stamp(start/fps,true),stamp(end/fps,true),start,end,r.mapName||'零号船坞',
        operator.id+' '+operator.name+' · '+operator.role,s?.action.label||c.title,s?.clip||'',
        s?s.adjusted||s.archived?s.sub:types[s.action.kind]:r.kind==='first'?'本机实战':'训练跟拍',prop,s?.speed||1,path(r.file)]);
    }
  }
}
if(!preview){
  assert.equal(new Set(records.find(a=>a.key==='tour').shots.map(s=>s.actor)).size,15);
  await access(join(base,'动作验收-V4.html'));
}
const data=JSON.stringify(list).replaceAll('<','\\u003c');
let html=(await readFile(join(repo,'tests/v4-record-index.tpl'),'utf8')).replace('__V4_VIDEO_DATA__',()=>data);
if(preview)html=html.replace('id="toStage"','id="toStage" hidden');
const player=join(root,'播放目录.html');
await writeFile(player,html,'utf8');

const total=f=>records.reduce((n,r)=>n+f(r),0);
const counts={movies:list.length,chapters:total(r=>r.chapters.length),frames:total(r=>r.measured.frames),
  duration:+total(r=>r.measured.duration).toFixed(3),bytes:total(r=>r.measured.bytes),sampled:total(r=>r.frameCheck.sampleCount)};
const proof=unique(records.map(r=>r.sourceSHA256));
const summary={...counts,sourceHashes:proof,moviesVerified:records.map(a=>({key:a.key,file:a.file,sha256:a.sha256,
  ...a.measured,sampleCount:a.frameCheck.sampleCount,flags:a.alerts.length,holds:a.frameCheck.holds.length}))};
await writeFile(join(root,'录制总表.json'),JSON.stringify(summary,null,2),'utf8');
const quote=cell=>'"'+String(cell).replaceAll('"','""')+'"';
await writeFile(join(root,'章节索引.csv'),'\ufeff'+csv.map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n','utf8');

const lines=[
  '# 断层行动 V4 · 录制与复核',
  '',
  '[打开播放目录](播放目录.html)　·　[章节索引](章节索引.csv)　·　[复核总表](录制总表.json)',
  '',
  '在本机 Edge 或 Chrome 中打开播放目录。每部影片有独立的 MP4 章节，也可以在网页中搜索动作、装备或枪名，单章循环、调速、逐帧查看。',
  '',
  '共 '+counts.movies+' 部影片，'+num(counts.chapters)+' 个章节，'+num(counts.frames)+' 帧，合计 '+stamp(counts.duration)+'，文件约 '+(counts.bytes/1024**3).toFixed(2)+' GiB。总时长包括动作原轨回放和专题特写。',
  '',
  '## 画面与声音来源',
  '',
  '- [动作修正对照和测量说明](动作修正/说明.md) 记录了首轮验收构建和修正版的同机位对照。跑姿慢镜标出右脚后跟、前掌相对地面的距离。另有高速运动状态、肩臂、头颈至髋部、放枪、换弹和双向切枪等镜头。两版可独立播放，也可并排查看。',
  '- 编排演示使用离线验收页中的零号船坞实景、原游戏渲染管线、V4 干员和原枪械。镜头与动作相位由脚本指定。攀爬和翻越使用验收页的练习木箱及路障。画面中的速度是动作标称倍率。相位按视频帧数取整，画面不含配乐或配音。',
  '- 第一人称实战使用本机团队竞技，训练跟拍使用自由训练模式。输入脚本通过游戏页面的按键和鼠标事件驱动。先在同代码的测试构建记录输入轨迹，再用正式离线构建复放，核对输入、HUD 字样与采样音效事件。视频保留游戏本身的 UI、对手 AI、弹药、伤害及音效。音效使用离线 Web Audio 上下文在同一时间轴生成，未收录桌面、麦克风或背景音乐。',
  '- 使用固定时钟逐帧采集，视频帧率用于控制播放节奏。实际游戏性能请查性能报告。输出 H.264、yuv420p，实战与跟拍另含 AAC 立体声音轨。每个章节起点强制关键帧，FFmpeg 直接封装视频流。',
  '',
  '## 逐片核对',
  '',
  '| 影片 | 分辨率 | 帧率 | 总帧数 | 时长 | 章节 | 抽帧 | 记录 |',
  '|---|---:|---:|---:|---:|---:|---:|---|'
];
for(const [i,d] of list.entries()){
  const a=records[i],m=a.measured;
  lines.push('| ['+d.title+']('+d.file+') | '+m.width+'×'+m.height+' | '+m.fps+' | '+num(m.frames)+' | '+stamp(m.duration,true)+' | '+m.chapters+
    ' | ['+a.frameCheck.sampleCount+']('+d.sheet+') | [数据]('+d.json+') |');
}
lines.push('','## 验收范围','',
  '每个文件都用 FFprobe 核对分辨率、编码、帧数、时长、章节时间与关键帧。另用 FFmpeg 解码全部视频帧，检查低对比度、极亮或极暗画面，以及连续近静止帧。按章节及关键动作抽取 '+num(counts.sampled)+' 个不同帧位制作校对图，表中链接为每片的精选抽帧。相同帧号在不同影片中分开计数。',
  '',
  '自动检测使用 96×54 灰度缩图。平均亮度低于 7、高于 249 或标准差低于 4 会标为异常。帧间平均灰度差小于 0.12 且持续约 0.44 秒的段落会标为近静止。近静止可来自姿势停留或战绩界面。取景记录抽查头、足、手等关节及地图遮挡。特写允许局部取景。检测不覆盖每个网格之间的穿插，动作与握持的独立几何测试见项目质检报告。');

const notes=JSON.parse(await readFile(join(verify,'manual-notes.json'),'utf8').catch(()=>'{}'));
for(const [i,a] of records.entries()){
  if(a.audio){
    lines.push('','- '+list[i].title+'。原声音效 '+a.audio.sampleRate+' Hz，'+a.audio.channels+' 声道。解码峰值 '+a.audio.peak.toFixed(3)+
      '，削波采样 '+a.audio.clipped+'，采样音源播放记录 '+a.audio.events+' 条。');
  }
}
const alerts=records.filter(a=>a.frameCheck.rare.length||a.frameCheck.holds.length||a.alerts.length||notes[a.key]);
if(alerts.length){
  lines.push('','## 观察记录','');
  for(const a of alerts){
    const line=[];
    if(a.frameCheck.rare.length)line.push('低对比度或亮度异常 '+a.frameCheck.rare.length+' 帧');
    if(a.frameCheck.holds.length)line.push('近静止 '+a.frameCheck.holds.length+' 段');
    if(a.alerts.length)line.push('取景提示 '+a.alerts.length+' 项');
    if(notes[a.key])line.push(notes[a.key]);
    lines.push('- '+a.title+'。'+line.join('。'));
  }
}
if(!preview){
  lines.push('','## 动作章节','',
    '以下是全动作合集的章节顺序。源包共 '+V4_SOURCE_NAMES.length+' 段，含检查姿势。新增和程序动作为 '+(V4_ACTIONS.length-V4_SOURCE_NAMES.length)+' 段。四向跑步的空手和持枪版、低位举枪与回收各有一段修正表现，片尾另附原轨回放。原轨回放仍挂接游戏枪械。','',
    '| 序号 | 开始 | 动作 | 片段名 | 类型 |','|---:|---:|---|---|---|');
  const mix=records.find(a=>a.key==='mix');
  for(const [i,c] of mix.chapters.entries()){
    const a=ACTION[c.clip];
    lines.push('| '+pad(i+1)+' | '+stamp(c.start/mix.measured.fps,true)+' | '+a.label+' | '+a.name+' | '+(mix.shots[i].variant||types[a.kind])+' |');
  }
}
lines.push('','## 复现录制','',
  '在游戏工程根目录运行。需先用同一份源码准备游戏调试版、正式离线版和动作验收网页。环境需要 Node、playwright-core、支持 WebCodecs H.264 的 Edge 或 Chrome、FFmpeg 和 FFprobe。录制使用独立浏览器上下文。输入轨迹和逐片检查图位于 tests/v4-output/record/edit 下。','',
  '~~~powershell',
  'node tests/v4-record.mjs --reel=mix,tour,guns',
  'node tests/v4-record-game.mjs --kind=first --debug --test --key=firstInput',
  'node tests/v4-record-game.mjs --kind=first --replay=check-firstInput',
  'node tests/v4-record-game.mjs --kind=follow --debug --test --key=followInput',
  'node tests/v4-record-game.mjs --kind=follow --replay=check-followInput',
  'node tests/v4-record-revision.mjs --take=before',
  'node tests/v4-record-revision.mjs --take=after',
  'node tests/v4-record-revision.mjs --take=assemble --mode=split',
  'node tests/v4-record-audit.mjs',
  'node tests/v4-record-publish.mjs',
  'node tests/v4-record-check.mjs',
  '~~~','',
  '也可直接用成片的输入记录，在同一正式 HTML 上再次运行。以下命令只写入内部测试目录，会比较 HUD 文字采样和游戏音效事件。不同版本、浏览器、画质及设备可能影响结果。','',
  '~~~powershell',
  'node tests/v4-record-game.mjs --kind=first --test --key=inputFirst --input="D:/断层行动/V4实机验收/视频/复核数据/first-input.json"',
  'node tests/v4-record-game.mjs --kind=follow --test --key=inputFollow --input="D:/断层行动/V4实机验收/视频/复核数据/follow-input.json"',
  '~~~','');
await writeFile(join(root,'录制与复核.md'),lines.join('\n'),'utf8');
console.log('[index]',player,JSON.stringify(counts));
