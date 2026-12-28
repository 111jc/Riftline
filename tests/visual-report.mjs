// Builds a standalone visual review from verified local captures. No network.
import {readFileSync as read,writeFileSync as write,mkdirSync,existsSync} from 'node:fs';
const rows=[];
const release=JSON.parse(read('package.json','utf8')).version;
const latest=existsSync('tests/flash-review/m134-pair.mp4')&&existsSync('tests/gait-out/before.png');
const uri=f=>'data:image/'+(f.endsWith('.webp')?'webp':f.endsWith('.png')?'png':'jpeg')+';base64,'+read(f).toString('base64');
const pair=(group,title,description,before,after)=>rows.push({group,title,description,before:uri(before),after:uri(after)});
if(latest){
 pair('M134 枪口','扫射净空','同一张地图上的两次实机扫射。左侧旧握姿遮住准星，右侧新握姿将前臂放低，火焰附着在击发的枪管上。','tests/flash-review/shoot-before.jpg','tests/flash-review/shoot-after.jpg');
 pair('M134 枪口','九种持枪姿势','青圈表示视野中心，橙圈表示枪口。由上至下对照腰射、开镜与换弹。','tests/flash-review/pose-before.jpg','tests/flash-review/pose-after.jpg');
 pair('角色步态','NPC 行走和侧移','从上到下依次是慢走、横移、后退、奔跑、感染者和远端角色。同速度对照脚部落点。','tests/gait-out/before.png','tests/gait-out/after.png');
}
const smoke=(name,title,description)=>pair('烟雾遮挡',title,description,'tests/smoke-results/before-5-'+name+'.jpg','tests/smoke-results/after-5-'+name+'.jpg');
smoke('scoped','瞄准镜内的轮廓','同一机位、同一名干员。修复后，浓烟遮住了人物以及原来穿过烟层的环境阴影。');
smoke('outside','从烟幕外观察','烟后的人物和街道统一按烟层厚度遮挡。烟外的路面和建筑保留细节。');
smoke('inside','进入烟雾','镜头进入烟团之后，正前方不再显示烟后人物。');
smoke('behindTarget','人物站在烟幕之前','这组用于检查误遮挡。人物比烟团更靠近镜头，两边都应该看得见人物。');
const yard=(key,group,title,description)=>pair(group,title,description,'tests/field-yard/before/'+key+'.webp','tests/field-yard/final/'+key+'.webp');
yard('2-5-2','霜脊前哨','雪地机库','屋脊警示灯、通风百叶、门框标识、积雪和进出车辙。');
yard('2-5-12','霜脊前哨','雷达站外沿','检查远处地标、平台边缘和护栏细节。');
yard('3-5-2','琥珀城','古城民居','观察窗台、盆栽、排水管、剥落墙皮和屋檐下的线缆。');
yard('3-5-7','琥珀城','双穹顶与拱桥','观察连廊、屋顶轮廓、遮阳布和地面细节。');
yard('4-5-4','零号船坞','桥面检修通道','补足吊钩锁片、压接缆绳、救生圈、金属板缝和防滑格栅。');
yard('4-5-7','零号船坞','吊装通道','查看高位通道和装卸作业区。');
yard('5-5-3','熔铸工坊','炉体与检修口','高温炉体增加回流管、阀门、压力表和局部油渍。');
yard('5-5-7','熔铸工坊','炉前作业区','检查厂房的中远景结构和地面痕迹。');
const city=(key,group,title,description)=>pair(group,title,description,'tests/district-proof/before-'+key+'.webp','tests/district-proof/after-'+key+'.webp');
city('6-bridge','翡翠雨林','木桥与河道','桥头路牌、桥板修补、扶手绳索与救生设施。');
city('6-room','翡翠雨林','营地木屋','查看室内地板、屋架、灯光与工作区。');
city('6-entry','翡翠雨林','雨林入口','藤蔓、路牌与营地入口的层次。');
city('7-main','日曜中环','中环主街','街道标识、盲道和人行天桥。');
city('7-hall','日曜中环','临街书店','书架、灯带与柜台补足了室内近景。');
city('7-overpass','日曜中环','过街天桥','检查双向导视、照明和面向行人的标志。');
mkdirSync('dist',{recursive:true});
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>断层行动 · ${release} 实机对比</title>
<style>
*{box-sizing:border-box}body{background:#101619;color:#e7edeb;margin:0;font:15px/1.55 "Segoe UI","Microsoft YaHei UI",sans-serif}main{max-width:1210px;width:93vw;margin:0 auto;padding:30px 0 36px}header,nav,.row,.choice{display:flex;align-items:center;gap:12px}header{padding-bottom:14px;border-bottom:1px solid #435058}header b{font:bold italic 27px/1.2 Bahnschrift,sans-serif;letter-spacing:.05em}i{color:#ff8733;font-style:normal}header small,.end{margin-left:auto;color:#b0bfc4}header span{padding:1px 8px;background:#eaf3ef;color:#19212a;font-weight:700;font-size:12px}nav{padding-top:14px;overflow-x:auto;gap:6px}button{font:inherit;border:none;color:#b4c2c6;background:none;padding:8px 13px;cursor:pointer;white-space:nowrap;font-size:14px;border-radius:3px}button.on,button:hover{color:#141d20;background:#ff994b}.choice{gap:6px;padding:12px 0;overflow-x:auto}.choice button{border:1px solid #40515a}h1{font-size:clamp(20px,2.1vw,31px);margin:0}.row{margin:10px 0}p{margin:.3em 0;color:#b9c6ca}#preview{width:100%;position:relative;background:#131c20;aspect-ratio:16/9;overflow:hidden;--split:50%;border:1px solid #354044}#preview img{width:100%;height:100%;position:absolute;inset:0;object-fit:contain;pointer-events:none}#a{clip-path:inset(0 calc(100% - var(--split)) 0 0)}#slider{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:ew-resize;touch-action:pan-y}#preview:focus-within{outline:2px solid #ffc399}.divider{pointer-events:none;position:absolute;top:0;bottom:0;left:var(--split);width:2px;background:white;box-shadow:0 0 8px #081a1d}.divider b{position:absolute;top:50%;transform:translate(-50%,-50%);background:white;color:#1a272b;padding:5px 8px;border-radius:16px;white-space:nowrap}.side{position:absolute;padding:4px 10px;top:10px;background:#091820c4;color:#fff;border-radius:2px;font-weight:650;pointer-events:none}.left{left:10px}.right{right:10px;color:#abdccc}section{width:min(100%,115vh);margin:auto}.legend{color:#adc1c7;display:flex;align-items:center;justify-content:space-between;font-size:13px;margin:8px 0}.legend button{font-size:13px;padding:5px 8px}aside{font-size:13px;color:#97abb3;border-top:1px solid #374249;margin-top:13px;padding-top:14px}details{margin-top:17px}summary{cursor:pointer;font-weight:700;color:#ffad65}details img{width:100%;height:auto;margin-top:12px}#counter{font:16px Bahnschrift,sans-serif}header small{font-size:12px}@media(max-width:640px){header small{display:none}main{padding-top:15px}button{padding:6px 8px}.legend span{max-width:49%}.row{margin:18px 0 4px}p{font-size:13px}}
</style><main><header><b><i>///</i> RIFTLINE</b><span>${release}</span> 实机前后对比 <small>八张地图　·　六档画质　·　164 款武器</small></header><nav id="tabs"></nav><section><div class="row"><h1 id="title"></h1><span id="counter" class="end"></span></div><p id="about"></p><div class="choice" id="choices"></div>
<div id="preview"><img id="b" alt="修改后"><img id="a" alt="修改前"><span class="side left">修改前</span><span class="side right">修改后</span><div class="divider"><b>‹　›</b></div><input id="slider" type="range" min="0" max="100" value="50" aria-label="左右拖动对比"></div>
<div class="legend"><span>拖动分隔线，或用左右方向键查看。</span><div><button data-at="100">看原图</button><button data-at="50">对比</button><button data-at="0">看新图</button></div></div>
<aside id="note"></aside>
${latest?'<details id="duel"><summary>播放 4.3 秒同步对照　/　左为旧版，右为修复版</summary><video controls muted loop playsinline preload="metadata" style="width:100%;display:block;margin-top:12px" src="data:video/mp4;base64,'+read('tests/flash-review/m134-pair.mp4').toString('base64')+'"></video></details><details><summary>按键设置与 Ctrl 蹲下</summary><p>大厅齿轮或对局 Esc → 系统设置 → 按键设置。按住左 Ctrl 下蹲，冲刺时按下滑铲。</p><img loading="lazy" alt="按键设置" src="'+uri('tests/v3/control32.jpg')+'"></details>':''}<details><summary>展开查看 12 款武器实机侧视图</summary><img loading="lazy" alt="武器展示" src="${uri('tests/armory-proof/gallery.jpg')}"></details></section></main>
<script>
const rows=${JSON.stringify(rows)},el=k=>document.getElementById(k),list=Array.from(new Set(rows.map(row=>row.group)));
const split=n=>{el('slider').value=n;el('preview').style.setProperty('--split',n+'%');el('preview').querySelector('.left').hidden=n<12;el('preview').querySelector('.right').hidden=n>88};
function buttons(target,items,selected,go){const itemsRoot=el(target);itemsRoot.replaceChildren();items.forEach(name=>{const b=document.createElement('button');b.textContent=name;b.className=selected===name?'on':'';b.onclick=()=>go(name);itemsRoot.append(b)})}
function show(row){
 el('title').textContent=row.title;el('about').textContent=row.description;el('counter').textContent=(rows.indexOf(row)+1)+' / '+rows.length;
 el('a').src=row.before;el('b').src=row.after;
 buttons('tabs',list,row.group,v=>show(rows.find(r=>r.group===v)));
 buttons('choices',rows.filter(r=>r.group===row.group).map(r=>r.title),row.title,v=>show(rows.find(r=>r.title===v)));
 el('note').textContent='Radeon 780M · 最高档实机画面 · 对比时隐藏 HUD 和第一人称武器。'+(row.group==='烟雾遮挡'?'固定机位切换遮挡实现，烟团位置和观察角度保持一致。':['翡翠雨林','日曜中环'].includes(row.group)?'雨林和中环的画面记录了首轮细化，成品另有地板、绳索、招牌和积水微调。':'同一机位、相同时间与画质。降雪和环境粒子会自然变化。');
 const gait=row.group==='角色步态',shot=row.group==='M134 枪口';
 if(shot||gait)el('note').textContent=gait?'步幅按实际位移推进。每行六帧取自同一组动画时间点。':'适用本地 3.2.1。实机扫射包含不同的目标和落点，九种姿势使用一致的测试场景。';
 el('preview').style.aspectRatio=gait?'1416 / 1710':'16 / 9';
 if(el('duel')){el('duel').hidden=!shot;if(!shot)el('duel').querySelector('video').pause()}
 split(50)
}
el('slider').addEventListener('input',e=>split(+e.target.value));
for(const b of document.querySelectorAll('[data-at]'))b.onclick=()=>split(+b.dataset.at);
show(rows[0]);
</script></html>`;
write('dist/实机对比.html',html);
console.log(rows.length,'comparisons,',Buffer.byteLength(html),'bytes');