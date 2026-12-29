// Static, local proof sheets. The linked interactive viewer is the full real-time app.
import {relative,join,resolve} from 'node:path';
import {existsSync,readFileSync} from 'node:fs';
import {V4_LIST} from '../src/v4/catalog.js';
import {output,source,wardrobe,delivery,references,json,file,write,hash} from './v4-qa-lib.mjs';
const pathFor=p=>relative(output,p).replaceAll('\\','/');
const report=json(file('views.json'));
if(report.errors.length)throw Error('Unresolved capture errors');
const rows=[];
for(const entry of V4_LIST){
  const views=report.views.filter(v=>v.id===entry.id);
  if(!views.length)continue;
  const e=references.outfits.find(x=>x.id===(entry.original?entry.base:entry.id));
  const reference=e?Object.fromEntries(Object.entries(e.files).map(([k,f])=>[k,pathFor(join(wardrobe,f))])):
    {A:pathFor(join(source,'Reference/A02.png'))};
  for(const f of Object.values(reference))if(!existsSync(file(f)))throw Error('Missing local reference '+f);
  const sheets={};
  for(const key of ['A','B']){
    const v=views.find(x=>x.file.endsWith('-'+key+'.jpg'));
    if(!v||v.panels.length!==3||v.sha256!==hash(readFileSync(file(v.file))))throw Error('Bad proof sheet '+entry.id+' '+key);
    sheets[key]={file:v.file,weapon:v.gun,clip:v.pose,phase:v.phase,px:v.dimensions.join(' × '),body:v.panels[0].body,gun:v.panels[0].weapon};
  }
  rows.push({...entry,reference,sheets,notes:e?.notes||'蓝灰基准装采用 M01 原版。参考图为原包 A02 三视图。'});
}
const data=JSON.stringify({rows,live:pathFor(join(delivery,'动作验收-V4.html')),quality:report.quality}).replaceAll('<','\\u003c');
write('三视图.html',`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>干员三视图 · 断层行动 V4</title>
<style>
:root{color-scheme:dark;--bg:#0c1217;--fg:#eff5f5;--muted:#9baeb8;--rule:#2a3941;--warm:#ffa06a;--accent:#f7834e}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.55 "Microsoft YaHei UI","Microsoft YaHei",Arial,sans-serif}
a,button{font:inherit;color:inherit;text-decoration:none}
button{cursor:pointer;background:none;border:none}
:focus-visible{outline:2px solid var(--warm);outline-offset:3px}
header{display:flex;align-items:center;gap:16px;padding:14px 24px;border-bottom:1px solid var(--rule)}
h1,h2,p,figure{margin:0}
h1{font-size:23px;font-weight:650;line-height:1.2}
mark{background:none;color:var(--warm);font:700 15px Consolas,monospace;letter-spacing:1.5px}
mark:before{content:"";display:inline-block;vertical-align:middle;position:relative;top:-1px;width:10px;height:20px;background:var(--accent);transform:skew(-19deg);margin-right:16px}
small{font-size:13px;color:var(--muted)}
header a{margin-left:auto;border:1px solid #52616a;padding:6px 15px;font-size:14px}
header a:hover{background:#2b3b45}
main{display:grid;grid-template-columns:236px minmax(0,1fr);max-width:2160px;margin:auto}
nav{padding:10px 0;border-right:1px solid var(--rule);height:calc(100dvh - 66px);overflow:auto;position:sticky;top:0;scrollbar-width:thin}
nav button{width:100%;display:grid;grid-template-columns:54px 46px 1fr;align-items:center;text-align:left;gap:5px;padding:0 10px 0 18px;min-height:clamp(37px,5.5vh,53px);border-left:3px solid transparent}
nav button small{font:13px Consolas,monospace;color:#88a3b0}
nav span{font-size:13px;color:var(--muted)}
nav button:hover{background:#152027}
nav [aria-current=true]{border-left-color:var(--warm);background:#28292a}
nav [aria-current=true] small,nav [aria-current=true] span{color:var(--warm)}

section{min-width:0;padding:18px clamp(16px,2.2vw,36px) 24px}
#toolbar,.actions,figcaption,#bar{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
#toolbar{justify-content:space-between;margin-bottom:15px}
h2{font-size:21px}h2+small{display:block;margin-top:2px}
.actions{gap:6px}.actions button,.actions a{border:1px solid var(--rule);padding:7px 15px;color:#c8d6dc;white-space:nowrap;font-size:14px}
.actions button:hover,.actions a:hover{border-color:#63737c}
.actions button[aria-pressed=true]{background:var(--warm);border-color:var(--warm);color:#1a1716;font-weight:600}
figure{background:#131b21;overflow:hidden}
figure img{width:100%;max-height:calc(100dvh - 243px);min-height:190px;object-fit:contain;display:block}
figure a{cursor:zoom-in}
figcaption{justify-content:space-between;padding:8px 14px;border-top:1px solid var(--rule);font-size:13px;color:var(--muted)}
#bar{justify-content:space-between;color:var(--muted);font-size:13px;margin:12px 0}
#bar a{text-decoration:underline;text-decoration-color:#556674;text-underline-offset:3px;color:#b3c8d3}
#bar a:hover{color:var(--warm)}
#bar p{max-width:800px}
#comparison{margin-top:14px}
#comparison img{max-height:none;background:#12181c}
[hidden]{display:none!important}
#help{font-size:12px;color:#78909c}
@media(max-width:1020px){
  main{grid-template-columns:188px minmax(0,1fr)}
  nav button{grid-template-columns:45px 34px 1fr;gap:3px;padding-left:7px}
  nav button small{font-size:12px}
  .actions button,.actions a{padding:6px 9px;font-size:13px}
  header{gap:10px}h1{font-size:19px}
}
@media(max-width:780px){
  header{padding:12px 13px}header small{display:none}header a{font-size:12px;padding:5px 8px}
  mark{font-size:12px;letter-spacing:.6px}mark:before{width:8px;margin-right:9px}
  main{display:block}
  nav{display:flex;position:static;height:auto;gap:5px;overflow-x:auto;padding:7px;border-right:0;border-bottom:1px solid var(--rule)}
  nav button{display:flex;padding:6px 10px;gap:6px;white-space:nowrap;min-height:0}
  section{padding:10px}
  #toolbar{margin-bottom:10px}h2{font-size:18px}
  .actions{gap:4px}.actions button,.actions a{padding:6px 8px}
  figure img{min-height:0}#help{display:none}
}
</style></head><body>
<header><mark>RIFTLINE  /  V4</mark><h1>干员三视图</h1><small id="count"></small><a id="live" target="_blank" rel="noopener">动作验收 ↗</a></header>
<main><nav id="roster" aria-label="干员列表"></nav><section>
<div id="toolbar"><div><h2 id="title"></h2><small id="meta"></small></div>
<div class="actions"><button id="a">A　空手</button><button id="b">B　持枪</button><button id="compare">原画对照</button><a id="open" target="_blank" rel="noopener">查看大图 ↗</a></div></div>
<figure><a id="preview" target="_blank" rel="noopener"><img id="image" alt=""></a><figcaption><span id="legend"></span><span id="dims"></span></figcaption></figure>
<div id="bar"><p id="note"></p><a id="pieces" target="_blank" rel="noopener">查看装备拆件 ↗</a></div>
<figure id="comparison" hidden><figcaption><span id="refLabel"></span><span>参考原画</span></figcaption><a id="refLink" target="_blank" rel="noopener"><img id="ref" alt=""></a></figure>
<p id="help">← → 切换干员　·　A / B 切换持枪状态　·　C 查看参考　·　点图放大</p>
</section></main><script>
const {rows,live,quality}=__DATA__;
const $=id=>document.getElementById(id);
$('live').href=live;
$('count').textContent=rows.length+' 套外观　/　'+rows.length*6+' 个实机视角';
let current=0,mode='A',compare=false;

const buttons=rows.map((row,i)=>{
  const b=document.createElement('button');
  for(const [tag,text] of [['small',row.id],['b',row.name],['span',row.role]]){
    const e=document.createElement(tag);e.textContent=text;b.append(e);
  }
  b.onclick=()=>choose(i,mode);
  $('roster').append(b);return b;
});
function render(){
  const row=rows[current],sheet=row.sheets[mode],ref=row.reference[mode]||row.reference.A;
  for(const [i,b] of buttons.entries())b.setAttribute('aria-current',i===current);
  buttons[current].scrollIntoView({block:'nearest',inline:'nearest'});
  $('a').setAttribute('aria-pressed',mode==='A');$('b').setAttribute('aria-pressed',mode==='B');
  $('compare').setAttribute('aria-pressed',compare);
  $('title').textContent=row.name+'  ·  '+row.role;
  $('meta').textContent=row.id+'　/　'+(row.original?'V4 原装':'任务装 · '+row.ch)+'　/　'+(mode==='A'?'空手':sheet.weapon);
  $('image').src=sheet.file;
  $('image').alt=row.name+' '+row.role+' '+(mode==='A'?'空手':'持枪')+'正侧背三视图';
  $('open').href=$('preview').href=sheet.file;
  $('legend').textContent='零号船坞　·　'+sheet.clip+'　·　'+Math.round(100*sheet.phase)+'%　·　人物 '+sheet.body.toLocaleString('zh-CN')+' 面'+(sheet.gun?'　·　枪械 '+sheet.gun.toLocaleString('zh-CN')+' 面':'');
  $('dims').textContent=sheet.px+' px';
  $('note').textContent=row.notes;
  $('pieces').hidden=!row.reference.C;
  if(row.reference.C)$('pieces').href=row.reference.C;
  $('comparison').hidden=!compare;
  if(compare){
    $('ref').src=ref;$('ref').alt=row.name+'设计参考';$('refLink').href=ref;
    $('refLabel').textContent=row.id==='M01'?'M01 · A02 基准造型':(row.original?row.base+' 同主题任务装参考':row.id+' 着装概念图');
  }
}
function choose(index,key){
  current=(index+rows.length)%rows.length;mode=key;
  history.replaceState(null,'','#'+rows[current].id+'-'+mode);render();
}
function toggle(){
  compare=!compare;render();
  if(compare)$('comparison').scrollIntoView({behavior:'smooth',block:'nearest'});
}
$('a').onclick=()=>choose(current,'A');$('b').onclick=()=>choose(current,'B');$('compare').onclick=toggle;
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  const k=e.key.toLowerCase();
  if(k==='arrowleft'||k==='arrowright')choose(current+(k==='arrowleft'?-1:1),mode);
  else if(k==='a'||k==='b')choose(current,k.toUpperCase());
  else if(k==='c')toggle();
  else return;
  e.preventDefault();
});
const [id,state]=location.hash.slice(1).split('-');
current=Math.max(0,rows.findIndex(e=>e.id===id));mode=state==='B'?'B':'A';render();
</script></body></html>`.replace('__DATA__',data));
console.log(rows.length+' actors and '+rows.length*6+' views verified');
