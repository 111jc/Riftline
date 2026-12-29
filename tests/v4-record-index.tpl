<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>断层行动 · V4 实机影像</title>
<style>
:root{
 color-scheme:dark;--page:#10181d;--deep:#0b1217;--rule:#2d3a40;--soft:#9eb3bd;
 --accent:#ffba74;--paper:#f2f6f6;--green:#7ae3ca;--compact:Bahnschrift,"Microsoft YaHei UI",sans-serif;
 font-family:"Microsoft YaHei UI","Microsoft YaHei",sans-serif;background:var(--page);color:var(--paper)
}
*{box-sizing:border-box}body,h1,h2,p{margin:0}
body{background:radial-gradient(ellipse at 63% -10%,#203037 0,transparent 55%),var(--page);min-height:100vh}
a,button,input,select{font:inherit;font-size:14px;color:inherit}a{text-decoration:none}
button,input,select{border:0;background:transparent}button,select{cursor:pointer}
button:disabled{cursor:default;opacity:.33}button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
a:hover{color:var(--accent)}button{line-height:1.5;text-align:left}small{color:var(--soft)}
header{display:flex;align-items:center;gap:17px;padding:0 3vw;height:78px;border-bottom:1px solid var(--rule)}
header svg{width:35px;fill:var(--accent)}.brand{font:bold 20px var(--compact);letter-spacing:2px}
.version{font:600 16px var(--compact);color:var(--accent)}header i{width:1px;height:22px;background:var(--rule)}
header a{color:#d9e3e6;font-size:14px}.push{margin-left:auto}
main{width:100%;max-width:2350px;margin:auto;display:grid;grid-template-columns:minmax(220px,17%) 1fr minmax(250px,19%);grid-template-areas:"library stage list";gap:1.7vw;padding:28px 2.9vw 20px}
section,aside{min-width:0}.library{grid-area:library}.list{grid-area:list}.stage{grid-area:stage}
aside{height:calc(100vh - 138px);position:sticky;top:22px;display:flex;flex-direction:column}
.paneltitle{display:flex;align-items:center;justify-content:space-between;width:100%;height:44px;border-bottom:1px solid var(--rule);margin-bottom:8px;flex:none}
h2{font-size:16px;letter-spacing:.04em}h2 small{font:14px var(--compact);margin-left:12px}
.scroller{overflow-y:auto;min-height:0;flex:1;scrollbar-width:thin;scrollbar-color:#42545c transparent;scrollbar-gutter:stable}
.tabTitle{font-size:12px;letter-spacing:.13em;color:var(--soft);margin:22px 0 12px 10px}.tabTitle:first-child{margin-top:12px}
.entry,.chapter{display:grid;width:100%;align-items:center;gap:10px;position:relative;padding:11px 8px 11px 12px;min-height:48px;border-left:3px solid transparent}
.entry{grid-template-columns:1fr auto}.chapter{grid-template-columns:minmax(40px,auto) 1fr;min-height:50px;padding-right:7px}
.entry b,.chapter b{font-size:14px;font-weight:500;display:block;overflow-wrap:anywhere}.entry small,.chapter small{font:12px/1.5 var(--compact);display:block;margin-top:3px;overflow-wrap:anywhere}
.entry time,.chapter time{font:14px var(--compact);color:var(--soft)}
.entry:hover,.chapter:hover{background:#243239}
.entry[aria-current=true],.chapter[aria-current=true]{border-color:var(--accent);background:#26363e}
[aria-current=true] b,[aria-current=true] time{color:var(--accent)}
.eyebrow{color:var(--accent);display:flex;align-items:center;height:25px;font:14px var(--compact);letter-spacing:.08em;gap:10px}
.eyebrow i{height:2px;width:26px;background:var(--accent)}
h1{font-size:clamp(25px,2.15vw,41px);font-weight:650;letter-spacing:.03em;line-height:1.5;margin:5px 0 8px}
#summary{font-size:14px;line-height:1.85;color:#bcd0d8;min-height:26px;margin-bottom:17px}
.player{position:relative;background:#03090c;box-shadow:0 13px 34px #0004}
video{display:block;aspect-ratio:16/9;width:100%;height:auto;max-height:72vh;object-fit:contain}
#failure{position:absolute;inset:23% 8%;padding:24px;background:#10181dea;color:var(--accent);line-height:1.75}
.timeline{position:relative;display:flex;gap:2px;margin-top:8px;min-height:8px;width:100%}
.timeline button{position:relative;flex-basis:0;height:9px;padding:0;min-width:0;background:#39484f}
.timeline button.on{background:var(--accent)}.timeline button:hover{background:var(--green)}
.controls{display:flex;align-items:center;gap:12px;padding:18px 0 17px;border-bottom:1px solid var(--rule);flex-wrap:wrap}
.controls button,.controls select{display:inline-flex;align-items:center;justify-content:center;height:35px;padding:0 11px;border:1px solid #425159;color:#e6eff2;border-radius:4px}
.controls select{background:var(--page)}
.controls button:not(:disabled):hover,.controls button[aria-pressed=true]{color:var(--accent);border-color:var(--accent)}
#counter{font:15px var(--compact);color:#bad1d8}
.current{display:grid;grid-template-columns:auto 1fr;align-items:center;gap:15px;margin:20px 0 17px}
.current .no{font:600 35px var(--compact);color:var(--accent)}
.current strong{font-weight:600;font-size:19px;line-height:1.55}
.current p{font-size:13px;color:var(--soft);margin-top:5px;line-height:1.65}
.links{display:flex;align-items:center;gap:18px;padding:15px 0;border-top:1px solid var(--rule);flex-wrap:wrap}
.links a{font-size:13px;color:#b7cbd4}.links a:hover{color:var(--accent)}
.links a:first-child{color:var(--green)}
.note{line-height:1.8;font-size:13px;color:#91a7b1}
#search{background:var(--deep);border:1px solid var(--rule);padding:11px 12px;width:100%;border-radius:4px;margin:7px 0 12px}
#empty{font-size:13px;color:var(--soft);padding:14px 0}
[hidden]{display:none!important}
@media(max-width:1360px){
  main{padding:20px 1.7vw 14px;gap:1.25vw;grid-template-columns:minmax(198px,17%) 1fr minmax(220px,20%)}
  header{height:64px}aside{height:calc(100vh - 102px)}.entry,.chapter{padding-left:8px;gap:7px}
  .controls{gap:7px;padding:13px 0}.controls button,.controls select{height:33px;padding:0 9px}
}
@media(max-width:1080px){
  main{grid-template-areas:"stage list" "library library";grid-template-columns:1fr 245px;gap:20px;padding:18px}
  .library,.list{position:static;height:auto}.library .scroller{overflow:visible;display:grid;grid-template-columns:repeat(auto-fill,minmax(213px,1fr));gap:4px}.tabTitle{grid-column:1/-1}
  .list{height:min(85vh,800px)}#counter{flex-basis:100%;margin:0 0 4px}.links{gap:14px}
}
@media(max-width:730px){
  header{gap:10px;height:58px;padding:0 16px}.brand{font-size:16px}.version{font-size:14px}header svg{width:26px}
  header i,header>small{display:none}header a{font-size:13px}main{display:flex;flex-direction:column;padding:16px;gap:20px}
  .stage{order:-2}.list{order:-1;height:min(62vh,560px)}.eyebrow{font-size:12px}h1{font-size:25px}.links{gap:12px}
  .controls .push{margin-left:0}.controls button,.controls select{font-size:13px;padding:0 7px}.note{font-size:12px}
}
</style></head>
<body>
<header>
<svg viewBox="0 0 64 44" aria-hidden="true"><path d="M0 42 24 2H36L12 42ZM19 42 43 2H55L31 42ZM38 42L61 4V24L50 42Z"/></svg>
<span class="brand">RIFTLINE</span><span class="version">V4</span><i></i><small>断层行动　/　实机影像</small>
<a class="push" href="#library" id="toLibrary">选片</a><a href="../动作验收-V4.html" id="toStage">动作验收 ↗</a>
</header>
<main>
<aside class="library" id="library"><div class="paneltitle"><h2>影像目录<small id="libraryCount"></small></h2></div><nav class="scroller" id="items" aria-label="影像目录"></nav></aside>
<section class="stage">
<div class="eyebrow"><i></i><span id="mode"></span></div>
<h1 id="title"></h1><p id="summary"></p>
<div class="player"><video id="screen" controls playsinline preload="metadata"></video><p id="failure" hidden>当前文件无法播放。请保留本页和 MP4 文件的相对位置，也可选择下方的「直接打开 MP4」。</p></div>
<div id="bar" class="timeline" aria-label="章节时间轴"></div>
<div class="controls">
<span id="counter"></span>
<button class="push" id="prev" title="上一章，左方向键">上一章</button>
<button id="next" title="下一章，右方向键">下一章</button>
<button id="repeat" aria-pressed="false">单章循环</button>
<select id="speed" aria-label="播放倍速"><option value="0.25">0.25×</option><option value="0.5">0.5×</option><option value="0.75">0.75×</option><option value="1" selected>1.0×</option><option value="1.5">1.5×</option><option value="2">2.0×</option></select>
</div>
<div class="current"><span id="index" class="no"></span><div><strong id="chapterTitle"></strong><p id="chapterInfo"></p></div></div>
<div class="links"><a id="mp4">直接打开 MP4 ↗</a><a id="samples">查看抽帧 ↗</a><a id="json">复核数据 ↗</a><a href="章节索引.csv" download>章节索引 CSV</a><a href="录制与复核.md" id="readme">录制说明 ↗</a></div>
<p class="note">空格播放或暂停，左右方向键切换章节，逗号和句号逐帧查看。视频帧率按录制时间轴设定，游戏帧率需在实际对局中测量。</p>
</section>
<aside class="list">
<div class="paneltitle"><h2>章节<small id="chapterCount"></small></h2></div>
<input type="search" id="search" placeholder="搜索章节、动作或装备" aria-label="搜索当前影片章节">
<p hidden id="empty">没有匹配的章节。</p><nav id="chapters" class="scroller" aria-label="当前影片章节"></nav>
</aside>
</main>
<script type="application/json" id="bundle">__V4_VIDEO_DATA__</script>
<script>
'use strict';
const $=id=>document.getElementById(id),video=$('screen'),data=JSON.parse($('bundle').textContent);
const pad=n=>String(n).padStart(2,'0'),fmt=t=>pad(Math.floor(t/60))+':'+pad(Math.floor(t%60));
const text=(id,t)=>{$(id).textContent=t};
const make=(tag,parent,value='',cls='')=>{
  const el=document.createElement(tag);if(cls)el.className=cls;el.textContent=value;parent.append(el);return el;
};
let entry,chapter=-1,loop=false;
const films=new Map();
text('libraryCount',data.length+' 部');
for(const v of data){
  if(!films.size||data[data.indexOf(v)-1]?.group!==v.group)make('div',$('items'),v.group,'tabTitle');
  const button=make('button',$('items'),'','entry'),desc=make('div',button);
  make('b',desc,v.shortTitle);make('small',desc,v.caption);make('time',button,fmt(v.duration));
  films.set(v.key,button);
  button.onclick=()=>{
    const same=entry?.linked&&entry.linked===v.linked&&entry.key!==v.key&&entry.duration===v.duration;
    select(v,same?chapter:0,same?!video.paused:true,same?video.currentTime:0);
    if(innerWidth<=1080)$('title').scrollIntoView({block:'start'});
  };
}
function search(){
  const q=$('search').value.trim().toLowerCase();let count=0;
  for(const button of $('chapters').children){
    button.hidden=!!q&&!button.dataset.search.includes(q);
    count+=!button.hidden;
  }
  text('chapterCount',q?count+' / '+entry.chapters.length:entry.chapters.length);$('empty').hidden=!!count;
}
function play(){video.play().catch(e=>{if(e.name==='NotSupportedError')$('failure').hidden=false})}
function seek(i,run=false){
  if(!entry.chapters[i])return;
  chapter=-1;
  const t=entry.chapters[i].start/entry.fps;
  video.currentTime=t;show(i);
  if(run)play();
}
function show(i){
  if(i<0||!entry.chapters[i]||i===chapter)return;
  chapter=i;
  const ch=entry.chapters[i];
  text('index',pad(i+1));text('chapterTitle',ch.name);text('chapterInfo',ch.info);
  $('prev').disabled=i<1;$('next').disabled=i+1>=entry.chapters.length;
  for(const [index,row] of Array.from($('chapters').children).entries()){
    row.setAttribute('aria-current',index===i?'true':'false');$('bar').children[index].classList.toggle('on',index===i);
  }
  const list=$('chapters'),row=list.children[i];
  if(!row.hidden&&!list.matches(':hover')&&!$('search').value){
    const rel=row.getBoundingClientRect().top-list.getBoundingClientRect().top;
    if(rel<0||rel+row.clientHeight>list.clientHeight)list.scrollTop+=rel-list.clientHeight*.29;
  }
  const tag='#'+entry.key+'/'+(i+1);
  if(location.hash!==tag)try{history.replaceState(null,'',tag)}catch{}
}
function select(v,start=0,run=false,resume=0){
  video.pause();entry=v;chapter=-1;
  $('failure').hidden=true;
  for(const [key,button] of films)button.setAttribute('aria-current',String(key===entry.key));
  text('mode',v.tag);text('title',v.title);text('summary',v.summary);
  document.title=v.title+' · 断层行动 V4';
  $('mp4').href=v.file;$('samples').href=v.sheet;$('json').href=v.json;
  $('chapters').replaceChildren();$('bar').replaceChildren();
  $('bar').style.gap=v.chapters.length>85?'0':'2px';
  $('search').value='';
  for(const [i,ch] of v.chapters.entries()){
    const button=make('button',$('chapters'),'','chapter');
    make('time',button,fmt(ch.start/v.fps));
    const desc=make('div',button);
    make('b',desc,ch.name);if(ch.short)make('small',desc,ch.short);
    button.dataset.search=(ch.name+' '+ch.info+' '+ch.short).toLowerCase();button.onclick=()=>seek(i,true);
    const b=make('button',$('bar'));
    b.style.flexGrow=ch.end-ch.start;
    b.title=fmt(ch.start/v.fps)+' '+ch.name;b.setAttribute('aria-label',b.title);
    b.onclick=button.onclick;b.tabIndex=-1;
  }
  $('chapters').scrollTop=0;search();
  video.poster=start||resume?'':v.poster||'';video.src=v.file;
  video.defaultPlaybackRate=video.playbackRate=Number($('speed').value);
  if(resume>0){video.currentTime=Math.min(v.duration-1/v.fps,resume);show(start);if(run)play()}
  else if(start>0)seek(start,run);
  else{show(0);if(run)play()}
  tick();
}
function tick(){
  const t=video.currentTime||0;
  text('counter',fmt(t)+'  /  '+fmt(entry.duration));
  const ch=entry.chapters[chapter];
  if(!video.paused&&loop&&ch&&t>=ch.end/entry.fps-.001&&!video.seeking){
    video.currentTime=ch.start/entry.fps;return;
  }
  if(!video.seeking)show(entry.chapters.findLastIndex(c=>c.start/entry.fps<=t+.0001));
}
function openLocation(){
  const [name,n]=location.hash.slice(1).split('/'),v=data.find(x=>x.key===name)||data[0];
  select(v,v.chapters[+n-1]?+n-1:0);
}
$('search').oninput=search;
$('repeat').onclick=()=>{$('repeat').setAttribute('aria-pressed',String(loop=!loop))};
$('speed').onchange=()=>{video.defaultPlaybackRate=video.playbackRate=Number($('speed').value)};
$('prev').onclick=()=>seek(chapter-1,!video.paused);
$('next').onclick=()=>seek(chapter+1,!video.paused);
$('toLibrary').onclick=e=>{e.preventDefault();$('library').scrollIntoView({block:'start'});films.get(entry.key).focus()};
let raf=0;
function update(){tick();raf=video.paused?0:requestAnimationFrame(update)}
video.addEventListener('play',()=>{if(!raf)raf=requestAnimationFrame(update)});
video.addEventListener('pause',tick);video.addEventListener('seeked',tick);
video.addEventListener('loadedmetadata',tick);
video.addEventListener('error',()=>{$('failure').hidden=false});
video.addEventListener('ended',()=>{if(loop)seek(chapter,true)});
window.addEventListener('hashchange',openLocation);
window.addEventListener('keydown',e=>{
  if(e.target.matches('input,select,textarea')||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.code==='Space'&&e.target.matches('button'))return;
  if(!['Space','ArrowLeft','ArrowRight','Comma','Period'].includes(e.code))return;
  e.preventDefault();
  if(e.code==='Space')return video.paused?play():video.pause();
  if(e.code.startsWith('Arrow'))return seek(chapter+(e.code==='ArrowLeft'?-1:1),!video.paused);
  video.pause();
  const frame=Math.round(video.currentTime*entry.fps)+(e.code==='Comma'?-1:1);
  video.currentTime=Math.min(entry.duration-1/entry.fps,Math.max(0,frame/entry.fps));
});
openLocation();
</script></body></html>
