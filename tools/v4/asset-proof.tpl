<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>同帧对照 · 断层行动 V4</title>
<style>
*{box-sizing:border-box}
:root{color-scheme:dark;--ink:#f0f3f5;--faint:#9eabb9;--line:#303e4c;--field:#141f2a;--hot:#ffb261;--cool:#87decc;--num:ui-monospace,Consolas,monospace}
body{margin:0;background:#0d151d;color:var(--ink);font:14px/1.55 'Segoe UI','Microsoft YaHei UI','Microsoft YaHei',sans-serif}
main{margin:0 auto;max-width:1650px;padding:22px clamp(16px,2.6vw,48px) 44px}
button,select,a{color:inherit;font:inherit;text-decoration:none}
button,select{background:#1a2836;border:1px solid var(--line);border-radius:6px;cursor:pointer;padding:7px 12px}
button:hover,select:hover,a:hover{color:white;border-color:var(--faint)}
button.on{background:#34302b;border-color:#bb8654;color:var(--hot)}
:focus-visible{outline:2px solid var(--hot);outline-offset:3px}
a{color:var(--cool);border-bottom:1px solid transparent}
a.action{border:1px solid #3e5a63;padding:8px 13px;border-radius:7px}
header,.row,.rail,.meta,.barhead,.links{display:flex;align-items:center;gap:12px}
header,.row,.meta,.barhead{justify-content:space-between}
header{padding:0 0 17px;border-bottom:1px solid var(--line)}
.brand{font-weight:700;letter-spacing:.14em;display:flex;align-items:center;gap:12px}
.mark{display:block;width:15px;height:22px;transform:skew(-17deg);border-left:5px solid var(--hot);border-right:5px solid var(--hot);margin-left:4px}
small,.code{font:12px var(--num);color:var(--faint);letter-spacing:.08em}
.rail{gap:5px;flex-wrap:wrap}
h1{font-size:clamp(24px,2.4vw,36px);line-height:1.25;margin:0;letter-spacing:.045em}
h2,h3,p{margin:0}h2{font-size:17px;letter-spacing:.04em}h3{font-size:14px}p,.muted{color:var(--faint);font-size:13px}
.headline{margin:19px 0 17px}
.headline p{margin-top:5px}
.work{display:grid;grid-template-columns:minmax(0,1fr) 322px;gap:16px}
.panel{background:var(--field);border:1px solid var(--line);border-radius:10px;overflow:hidden}
.stageTop{padding:12px 15px;gap:8px;flex-wrap:wrap}
#viewer{display:grid;place-items:center;height:clamp(440px,calc(100vh - 330px),895px);background:#0b1016;border-block:1px solid var(--line);overflow:hidden}
#frame{position:relative;overflow:hidden;isolation:isolate;user-select:none;max-width:100%;max-height:100%;--at:50%}
#frame.control{background:radial-gradient(ellipse at center,#f8fafb 7%,#d1dbe2 98%)}
.layer,.layer img,#blade,.legends{position:absolute;top:0;left:0;height:100%;width:100%}
.layer{overflow:hidden}
.layer img{pointer-events:none;display:block}
.scene .layer img{width:200%}
.scene .layer.after img{left:-100%}
.pair .layer{width:50%}
.pair .layer.after{left:50%}
.wipe{cursor:ew-resize;touch-action:none}
.wipe .after{clip-path:inset(0 0 0 var(--at))}
#blade{width:1px;background:#fff9;left:50%;pointer-events:none}
.wipe #blade{left:var(--at);background:white}
.wipe #blade:after{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);content:'‹  ›';width:36px;height:36px;display:grid;place-items:center;background:#15202b;border-radius:50%;white-space:pre;border:1px solid white;font:20px var(--num)}
.legends{display:flex;justify-content:space-between;align-items:flex-start;padding:12px;pointer-events:none}
.legends span{font-size:12px;color:white;padding:4px 9px;border:1px solid #ffffff30;border-radius:4px;background:#111b27dd}
.legends span:last-child{color:var(--hot)}
#slider{display:flex;align-items:center;gap:13px;padding:10px 17px 0;font-size:12px;color:var(--faint)}
#slider input{flex:1;accent-color:var(--hot)}[hidden]{display:none!important}
.meta{padding:11px 16px;font-size:12px;flex-wrap:wrap;gap:7px}
.meta a{font-size:12px}
.controls{padding:17px;display:flex;flex-direction:column;gap:12px}
.controls select{width:100%}
.controls .row{gap:5px}
.controls .row span{font-size:12px;color:var(--faint)}
hr{border:0;border-top:1px solid var(--line);width:100%;margin:2px 0}
#views{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}
#views button{padding:6px 8px;text-align:left;font-size:13px}
#views button i{font:11px var(--num);color:#97a6b68c;margin-right:6px}
#views .on i{color:var(--hot)}
#lod button{flex:1;padding:5px 8px}
#change{font:600 24px var(--num);color:var(--hot)}
#counts{font:15px var(--num);white-space:nowrap}
#extra{font-size:12px;color:var(--cool)}

.evidence{display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px;margin-top:16px}
.evidence section{padding:18px}
.evidence .row{margin-bottom:13px}
.chart{display:grid;grid-template-columns:43px 1fr 62px;gap:8px 6px;align-items:center;margin-bottom:13px}
.chart i{background:#233342;border-radius:3px;height:7px;overflow:hidden}
.chart em{display:block;height:100%;background:var(--cool)}
.chart span{font-size:12px;color:var(--faint)}
.chart b{font:14px var(--num);text-align:right}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:14px}
.grid strong{font:22px var(--num);color:var(--cool);display:block}
.grid span{font-size:12px;color:var(--faint)}
#press{width:100%;display:block;aspect-ratio:16/9;object-fit:cover;border-radius:5px;margin-bottom:8px}
footer{padding-top:20px;display:flex;gap:18px;flex-wrap:wrap;border-top:1px solid var(--line);margin-top:18px}
@media(max-width:1030px){.work{grid-template-columns:minmax(0,1fr) 271px}.evidence{grid-template-columns:1fr 1fr}.brand small{display:none}#views button{font-size:12px;padding:6px 5px}.controls{padding:12px}}
@media(max-width:780px){.work,.evidence{grid-template-columns:1fr}#viewer{height:auto;min-height:250px;padding:0}#frame{max-height:62vh}.headline{align-items:flex-start;gap:10px;flex-direction:column}.links a:first-child{display:none}header{font-size:13px}#views{grid-template-columns:repeat(3,minmax(0,1fr))}.meta{align-items:flex-start;flex-direction:column}.stageTop{padding:10px 12px}.stageTop button{padding:5px 8px}.legends{padding:6px}.legends span{font-size:11px;padding:2px 5px}#counts{font-size:18px}}
</style>
</head>
<body>
<main>
<header>
  <div class="brand"><i class="mark"></i>断层行动 <small>RIFTLINE　/　V4</small></div>
  <div class="links"><a href="资产核验.html">完整报告</a><a class="action" href="../动作验收.html">前往实机动作验收 ↗</a></div>
</header>
<div class="row headline">
  <div><h1>原模与优化模型同帧对照</h1><p>三套 V4 原装 · 同镜头、同光照与同一动作相位的无损定帧</p></div>
  <div class="rail"><button data-source="scene" class="on">零号船坞</button><button data-source="control">独立光照</button></div>
</div>
<div class="work">
  <section class="panel">
    <div class="row stageTop">
      <div class="rail"><button id="prev" aria-label="上一帧对照">←</button><button id="next" aria-label="下一帧对照">→</button>　<h2 id="title"></h2></div>
      <div class="rail"><button data-layout="pair" class="on">并排</button><button data-layout="wipe">滑动对照</button></div>
    </div>
    <div id="viewer">
      <div id="frame" class="scene pair">
        <div class="layer before"><img id="left" alt="原模定帧"></div>
        <div class="layer after"><img id="right" alt="优化模型定帧"></div>
        <i id="blade"></i>
        <div class="legends"><span>原模</span><span id="rightLabel">近景</span></div>
      </div>
    </div>
    <div id="slider" hidden><span>查看优化版</span><input id="range" type="range" min="0" max="100" value="50" aria-label="调整两帧的分界线"><span>查看原模</span></div>
    <div class="meta"><span id="caption" class="muted"></span><div class="links"><a id="openL" target="_blank" rel="noopener">打开原图 ↗</a><a id="openR" target="_blank" rel="noopener">打开优化图 ↗</a></div></div>
  </section>
  <aside class="panel controls">
    <div class="row"><h3>原装预设</h3><span id="counter"></span></div>
    <select id="actor" aria-label="选择原装预设"></select>
    <div class="rail" id="lod"><button data-level="near">近景</button><button data-level="mid">中景</button><button data-level="far">远景</button></div>
    <div id="views"></div>
    <hr>
    <div class="row"><h3>身体与服装三角面</h3><b id="change"></b></div>
    <div id="counts"></div>
    <div id="extra"></div>
    <p id="explain"></p>
  </aside>
</div>

<div class="evidence">
  <section class="panel">
    <div class="row"><h2>独立光照抽样</h2><small>NEAR</small></div>
    <div class="grid" id="summary"></div>
    <p>全身 21 组、局部 30 组。轮廓按透明度分割，亮度结构相似性只统计人物交集内向内收缩 5 像素的区域。数值只描述这批镜头。</p>
  </section>
  <section class="panel">
    <div class="row"><h2>GPU 帧耗时</h2><div class="rail"><button data-count="1">单人</button><button data-count="8" class="on">八人</button></div></div>
    <div class="chart" id="chart"></div>
    <p>零号船坞 · 超高画质 · 1280 × 720 · {{gpu}}。每轮连续渲染 {{perRound}} 帧，显示 {{rounds}} 轮平均帧耗时的中位数，单位为毫秒。</p>
  </section>
  <section class="panel">
    <div class="row"><h2>同场负载对照</h2><select id="perfLayer" aria-label="选择负载对照档位"><option value="near">近景</option><option value="mid">中景</option><option value="far">远景</option><option value="original">原模</option></select></div>
    <a id="perfLink" target="_blank" rel="noopener"><img id="press" alt="零号船坞性能测试定帧"></a>
    <p id="perfNote"></p>
  </section>
</div>
<footer><a href="资产核验.html">测试方法与复现命令</a><a href="数据/metrics.csv">逐图指标 CSV</a><a href="数据/asset-check.json">顶点与足底检查</a><a href="数据/timings.json">原始计时</a><a href="数据/lifetime.json">资源释放</a></footer>
</main>
<script>
const {gallery,suits,labels,times,sums}={{data}};
const $=id=>document.getElementById(id);
const titles={stance:'自然站立',walk:'持枪行走',run:'持枪奔跑',jump:'持枪腾空',head:'头盔与面罩',hands:'手指开合',finger:'扳机与指节',shoulder:'右侧肩线',elbow:'左肘衣褶',vest:'胸挂与肩带',rear:'背包与挂点',knee:'护膝与裤褶',boot:'鞋带与鞋眼',med:'中景行走',dist:'远景行走',front:'正面站立',side:'侧面站立',back:'背面站立',stride:'奔跑',crouch:'低蹲',prone:'俯卧',helmet:'头盔与面罩',trigger:'手指开合','open-hand':'投掷松手',chest:'前胸装备',pack:'背负',knees:'护膝与裤褶',pockets:'侧袋与缝线'};
const format=n=>n.toLocaleString('en-US');
let base='M01',source='scene',layout='pair',lod='near',current='walk',count=8;
let aspect=960/1080;
const list=()=>gallery[base][source];
const index=()=>list().findIndex(s=>s.name===current);
function fit(){
  const ratio=aspect*(layout==='pair'?2:1);
  const w=$('viewer').clientWidth;
  const height=innerWidth<=780?innerHeight*.62:$('viewer').clientHeight;
  const width=Math.min(w,height*ratio);
  $('frame').style.width=width+'px';$('frame').style.height=(width/ratio)+'px';
}
function active(selector,key,value){
  document.querySelectorAll(selector).forEach(btn=>{
    const on=btn.dataset[key]===String(value);
    btn.classList.toggle('on',on);btn.setAttribute('aria-pressed',on);
  });
}
function draw(){
  if(index()<0)current=list()[0].name;
  const i=index(),entry=list()[i],field=source==='scene';
  if(field)lod=entry.lod;
  $('actor').value=base;
  $('counter').textContent=(i+1)+' / '+list().length;
  $('title').textContent=!field&&current==='jump'?'腾空姿态':titles[current];
  $('rightLabel').textContent=labels[lod]+'优化';
  $('caption').textContent=entry.clip+'　·　相位 '+Math.round(entry.phase*100)+'%　·　'+(field?'游戏地图 '+(entry.clip.startsWith('Rifle')?entry.weapon:'空手'):'原始骨架采样');
  $('frame').className=source+' '+layout;
  $('slider').hidden=layout!=='wipe';$('lod').hidden=field;
  active('[data-source]','source',source);active('[data-layout]','layout',layout);active('[data-level]','level',lod);
  $('views').replaceChildren(...list().map((v,j)=>{
    const b=document.createElement('button');b.dataset.shot=v.name;
    b.innerHTML='<i>'+String(j+1).padStart(2,'0')+'</i>'+(!field&&v.name==='jump'?'腾空姿态':titles[v.name]);
    b.onclick=()=>{current=v.name;draw();};return b;
  }));
  active('[data-shot]','shot',current);

  const left=field?entry.path:entry.paths.original,right=field?entry.path:entry.paths[lod];
  $('left').src=$('openL').href=left;
  $('right').src=$('openR').href=right;
  $('openL').hidden=field;$('openR').textContent=field?'打开完整双幅 PNG ↗':'打开优化图 ↗';
  const from=field?entry.reference:entry.totals.original,to=field?entry.current:entry.totals[lod];
  $('change').textContent='−'+(100*(1-to/from)).toFixed(1)+'%';
  $('counts').textContent=format(from)+' → '+format(to);
  const m=entry.metrics?.find(row=>row.lod===lod);
  $('extra').textContent=field?'70 个骨骼的世界矩阵逐项一致':'轮廓 IoU '+(100*m.iou).toFixed(2)+'%　·　SSIM '+m.ssim.toFixed(4);
  $('explain').textContent=field?'场景内同帧编排，枪械另计。切到独立光照可强制比较三档网格。':'独立渲染隐藏道具，保留原始动作和衣褶。强制放大中远景可以检查减面造成的细节损失。';
  aspect=field?960/1080:entry.ratio;fit();
}
function move(step){const items=list();current=items[(index()+step+items.length)%items.length].name;draw();}
function split(value){
  $('range').value=Math.min(100,Math.max(0,value));
  $('frame').style.setProperty('--at',$('range').value+'%');
}
function slide(event){
  if(layout!=='wipe')return;
  const b=$('frame').getBoundingClientRect();split((event.clientX-b.left)*100/b.width);
}
$('frame').onpointerdown=e=>{if(layout==='wipe'){$('frame').setPointerCapture(e.pointerId);slide(e);}};
$('frame').onpointermove=e=>{if($('frame').hasPointerCapture(e.pointerId))slide(e);};
$('range').oninput=e=>split(e.target.value);
for(const [id,name] of Object.entries(suits))$('actor').add(new Option(name,id));
$('actor').onchange=e=>{base=e.target.value;draw();};
$('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1);
for(const b of document.querySelectorAll('[data-source]'))b.onclick=()=>{source=b.dataset.source;draw();};
for(const b of document.querySelectorAll('[data-layout]'))b.onclick=()=>{layout=b.dataset.layout;draw();};
for(const b of document.querySelectorAll('[data-level]'))b.onclick=()=>{lod=b.dataset.level;draw();};
window.addEventListener('keydown',e=>{
  if(e.target.matches('select,input'))return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowRight'?1:-1);}
});
window.addEventListener('resize',fit);
function chart(){
  const sample=times.filter(x=>x.count===count),peak=Math.max(...sample.map(s=>s.gpu));
  $('chart').innerHTML=sample.map(s=>'<span>'+labels[s.lod]+'</span><i><em style="width:'+(100*s.gpu/peak)+'%;background:'+(s.lod==='original'?'#7890a5':'var(--cool)')+'"></em></i><b>'+s.gpu.toFixed(2)+'</b>').join('');
  active('[data-count]','count',count);
  const lod=$('perfLayer').value;
  $('press').src=$('perfLink').href='场景/field-'+count+'-'+lod+'.png';
  $('perfNote').textContent=count+' 人固定'+labels[lod]+'，同用 M4-R，含反射及后处理。点击查看全尺寸图像。';
}
for(const b of document.querySelectorAll('[data-count]'))b.onclick=()=>{count=Number(b.dataset.count);chart();};
$('perfLayer').onchange=chart;
$('summary').innerHTML=sums.filter(x=>x.lod==='near').map(x=>{
  const kind=x.detail?'局部':'全身';
  return '<div><strong>'+(x.iou*100).toFixed(3)+'%</strong><span>'+kind+'轮廓 IoU</span></div><div><strong>'+x.ssim.toFixed(4)+'</strong><span>'+kind+'亮度 SSIM</span></div>';
}).join('');
draw();chart();
</script>
</body>
</html>

