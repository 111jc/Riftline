// Standalone local result viewer. All data comes from the recorded cohorts.
// The JPGs are optional drill-downs; the table and plot work without them.
export function dashboard(payload){
  const source=JSON.stringify(payload).replaceAll('<','\\u003c');
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' file:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>断层行动 · 技能平衡对照</title>
<style>
*{box-sizing:border-box}html{color-scheme:dark}body{margin:0;background:#101719;color:#f1f6f4;font:14px/1.55 "Microsoft YaHei UI","Microsoft YaHei",system-ui,sans-serif;font-variant-numeric:tabular-nums}
main{max-width:1580px;margin:auto;padding:25px clamp(15px,3.2vw,60px) 36px}a{color:#83e3ca;text-underline-offset:4px}button,select{font:inherit;color:inherit}button,select,a{outline-offset:4px}button{cursor:pointer}h1,h2,p,figure{margin:0}h1{font-size:clamp(26px,2.3vw,35px);font-weight:650;letter-spacing:.04em}h2{font-size:21px;line-height:1.45}
header,.bar,.tops,.sub,.links{display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap}
header{padding-bottom:16px;border-bottom:1px solid #344346}
.kicker,small,figcaption,.muted,footer{color:#adc0c2}.kicker{font:600 12px/1.6 Consolas,monospace;letter-spacing:.19em;color:#82e8d1}
.links{gap:1.1rem;font-size:13px}.bar{padding:16px 0}.bar .row{display:flex;flex-wrap:wrap;gap:10px}label{display:flex;align-items:center;gap:9px;color:#abbdbf;font-size:13px}
select{padding:8px 32px 8px 12px;background:#1a2529;border:1px solid #405255;color:#f1f8f8;border-radius:5px}
.grid{display:grid;grid-template-columns:minmax(540px,1.24fr) minmax(345px,1fr);gap:20px;align-items:start}
section,aside{border:1px solid #314043;background:#152024;border-radius:8px;overflow:hidden}section{padding:16px 18px 13px}
.legend{display:flex;align-items:center;gap:.55rem;color:#dfebe9;font-size:12px}.legend i{display:inline-block;background:#ffc477;height:15px;width:2px}
.stats{margin-top:12px}.stat{width:100%;background:none;color:#d2dedf;display:grid;grid-template-columns:minmax(155px,175px) minmax(94px,1fr) 65px 65px;align-items:center;padding:6px 8px;gap:9px;text-align:left;border:1px solid transparent;border-radius:4px}
.stat span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.stat strong{font-size:13px;font-weight:540;color:#f2f8f9}.stat b{text-align:right;font:600 14px/1.35 Consolas,monospace}.stat em{text-align:right;font:13px/1.4 Consolas,monospace;color:#b7c6c8}.stat .num{font-size:11.5px;color:#9dafb1}
.stat:hover{background:#1e3033}.stat[aria-pressed="true"]{border-color:#4d9186;background:#1a3436}.stat[aria-pressed="true"] strong{color:#9cf5d8}.control{border-color:#3f4e51;margin-bottom:5px}
.track{position:relative;height:11px;background:#24363a;border-radius:2px}.track i{position:absolute;left:0;top:0;height:100%;background:#71cab9;border-radius:2px}.control .track i{background:#caa76d}.track u{position:absolute;top:-3px;height:17px;border-left:2px solid #ffc477}
.cols{margin-top:12px;color:#a6b9ba;font-size:12px;padding:0 8px}.cols span:last-child{grid-column:3/5;text-align:right}.note{font-size:12px;color:#a8bdbe;margin-top:13px;padding-top:12px;border-top:1px solid #304244}
aside .copy{padding:15px 18px 17px}.role{display:inline-block;border-left:3px solid #83e3ca;padding-left:9px;font-size:12px;color:#c5dcd9;margin-bottom:6px}
aside h2{font-size:23px}aside small{font-size:13px}aside p{margin-top:6px;color:#d4dfe0;font-size:13px}
.thumb{display:block;cursor:zoom-in;width:100%;border:0;background:#111a1d;color:#a1b5b7;padding:0;aspect-ratio:16/9}img{display:block;width:100%;height:auto}figcaption{padding:5px 18px 7px;font-size:11.5px}
dl{display:grid;grid-template-columns:repeat(3,1fr);gap:0;margin:0;border-top:1px solid #304244}dl div{padding:10px 17px;border-right:1px solid #304244;border-bottom:1px solid #27373a}
dt{color:#a8bdbf;font-size:12px}dd{margin:0;font:600 19px/1.6 Consolas,monospace;color:#f2fcfb}
.details{padding:10px 18px 15px}details{margin-top:16px;padding:14px 18px;background:#152024;border:1px solid #314043;border-radius:8px}summary{cursor:pointer;font-size:15px;color:#cce7e3;font-weight:600}
table{border-collapse:collapse;width:100%;margin:12px 0 0;white-space:nowrap}th,td{padding:8px 10px;border-bottom:1px solid #314043;text-align:right}th:first-child,td:first-child{text-align:left}th{font-weight:500;color:#a4b9ba}td{font-size:13px}tr:last-child td{border:none}.scroll{overflow-x:auto}
footer{font-size:12px;margin-top:18px;line-height:1.9}
dialog{background:#101719;border:1px solid #4f6c6e;border-radius:8px;color:inherit;max-width:94vw;padding:7px}
dialog img{max-height:86vh;object-fit:contain}dialog::backdrop{background:#000d}dialog button{display:block;background:#293a3e;margin:5px 0 0 auto;border:1px solid #56767a;border-radius:5px;padding:5px 20px}
@media(max-width:1030px){.grid{grid-template-columns:1fr}.stats{margin-top:8px}.stat{padding:7px 6px}.role{font-size:13px}aside{max-width:none}}
@media(max-width:620px){main{padding:16px 10px}.bar .row{gap:9px}label{font-size:12px}select{padding:6px}.grid{gap:13px}section{padding:13px 9px}.stat{grid-template-columns:115px minmax(36px,1fr) 52px 51px;gap:5px}.stat strong{font-size:12px}.stat .num{display:none}.stat b,.stat em{font-size:12px}.cols span:last-child{font-size:11px}dl div{padding:9px 12px}dd{font-size:16px}.legend{font-size:11px}h2{font-size:17px}}
</style></head><body><main>
<header><div><div class="kicker">RIFTLINE ／ V4</div><h1>干员技能对照</h1></div>
<nav class="links"><a href="技能平衡与复测.md">阅读报告</a><a href="分组统计.csv" download>下载统计表</a><a href="原始记录/${payload.dataset}.jsonl" download>逐局记录</a></nav></header>
<div class="bar"><div class="row">
<label>战区 <select id="map" aria-label="战区"></select></label><label>难度 <select id="level" aria-label="难度"></select></label>
<label>指标 <select id="metric" aria-label="指标"></select></label></div><span id="context" class="muted"></span></div>
<div class="grid"><section>
<div class="tops"><h2 id="heading">团队胜率</h2><span class="legend"><i></i> 同条件禁用技能</span></div>
<div class="cols stat"><span>干员 · 技能</span><span>组均值</span><span id="delta">相对基准</span></div>
<div class="stats" id="stats"></div><div class="note" id="foot"></div>
</section>
<aside aria-live="polite">
<div class="copy"><div class="role" id="role"></div><div class="tops"><h2 id="title"></h2><small id="timer"></small></div><p id="desc"></p></div>
<figure><button class="thumb" id="large" aria-label="放大技能截图"><img id="shot" alt="技能实机检查"></button>
<figcaption id="caption"></figcaption></figure>
<dl id="summary"></dl><div class="details"><strong id="mission"></strong><p id="goal"></p></div>
</aside></div>
<details><summary>冷却调整前后的独立对照</summary><div class="scroll">
<table><thead><tr><th>技能</th><th>冷却（秒）</th><th>生效计时占比</th><th>每局释放</th><th>每局减伤</th><th>蓝队净分</th><th>胜率</th></tr></thead><tbody id="changes"></tbody></table>
</div><p class="note">原游戏无画面模拟，使用相同版本、相同种子复测，调参前后每组各 48 场。与上方 V4 留出组分开统计，不受筛选项影响。</p></details>
<footer id="caveat"></footer></main>
<dialog id="lightbox"><img alt="放大实机条件截图"><button autofocus>关闭</button></dialog>
<script>const data=${source};(${setup.toString()})(data);</script></body></html>`;
}
function setup(data){
  const el=id=>document.getElementById(id);
  const addOptions=(name,items)=>{
    const s=el(name);
    for(const [value,label] of items){
      const option=document.createElement('option');option.value=value;option.textContent=label;s.appendChild(option);
    }
  };
  const metrics={
    win:['团队胜率','%',1,'按 4v4 热点规则结算，平局不计胜场。差值单位为百分点。'],
    objective:['参与占点','秒',1,'蓝队得分且玩家在点内的秒数。与队友共同占领也计入。'],
    effectiveDamage:['有效伤害','点',0,'按实际扣除的敌方耐久累计，排除过量伤害，包含哨机等技能伤害。'],
    deaths:['阵亡次数','次',2,'每局玩家阵亡次数。数值越低，玩家在场时间越长。'],
    healed:['有效治疗','点',1,'来自干员技能的有效生命恢复量，包含队友，排除溢出和普通医疗包。'],
    blocked:['技能减伤','点',1,'技能实际吸收的伤害，不含常规护甲抵消。'],
    coverage:['计时覆盖率','%',1,'技能计时器有效时长占对局时长的比例。阵亡后余留在场的烟幕单独消散。'],
    casts:['释放次数','次',2,'只统计成功启动的次数，每场 135 秒或提前达到分数上限。'],
    near:['近距伤害','点',0,'命中时玩家至敌人不足 12 米的有效伤害。'],
    mid:['中距伤害','点',0,'命中时玩家至敌人相距 12 至不足 25 米的有效伤害。'],
    far:['远距伤害','点',0,'命中时玩家至敌人相距至少 25 米的有效伤害。']
  };
  addOptions('map',[['*','全部战区'],...data.maps]);
  addOptions('level',[['*','两档等权'],...data.levels]);
  addOptions('metric',Object.entries(metrics).map(([k,[name]])=>[k,name]));
  const signed=(n,decimals=1)=>(n>0?'+':'')+n.toFixed(decimals);
  let selected=data.roster[0].index;
  const table=()=>data.groups[el('map').value+'/'+el('level').value];
  function choose(id){
    selected=id;
    const person=data.roster.find(v=>v.index===id);
    const {skill,mission}=person;
    const row=table().find(r=>r.actor===id);
    el('role').textContent=person.id+'  ·  '+person.name+'  ／  '+person.role;
    el('role').style.borderColor=skill.color;
    el('title').textContent=skill.name;
    el('timer').textContent='持续 '+skill.duration+' 秒  ·  冷却 '+skill.cooldown+' 秒';
    el('desc').textContent=skill.desc;
    el('caption').textContent=data.visual?'离线 Edge · 受控实机检查，点击可放大。截图场景与模拟分组独立。':'技能截图待复核';
    el('large').hidden=!data.visual;
    if(data.visual){
      el('shot').src='技能实测/'+person.id+'.jpg';el('shot').alt=person.name+'使用'+skill.name;
    }
    const fields=row?[['团队胜率',row.win.toFixed(1)+'%'],['差值 · 百分点',signed(row.dWin)],['有效伤害',Math.round(row.effectiveDamage)],
      ['参与占点 · 秒',row.objective.toFixed(1)],['有效治疗',row.healed.toFixed(1)],['技能减伤',row.blocked.toFixed(1)]]:[['V4 对照','未汇总']];
    el('summary').innerHTML=fields.map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join('');
    el('mission').textContent='专属任务 · '+mission.name;
    el('goal').textContent=mission.desc;
    document.querySelectorAll('button.stat').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.actor)===id)));
  }
  function repaint(){
    const k=el('metric').value,[label,unit,digits,description]=metrics[k];
    const [reference,...rows]=table();
    const max=Math.max(1,reference[k],...rows.map(row=>row[k]))*1.05;
    const percent=x=>Math.max(0,100*x/max).toFixed(3)+'%';
    const text=x=>x.toFixed(digits)+(unit==='%'?'%':'');
    const lines=el('stats');lines.replaceChildren();
    const count=rows.length;
    el('context').textContent=(data.preview?'开发中 · ':'')+count+' 套干员 + 禁技能组　／　每组 '+reference.n+' 场';
    el('heading').textContent=label+'（'+unit+'）';
    el('delta').textContent=unit==='%'?'差值（百分点）':'相对基准';
    el('foot').textContent=description+' 点击干员行查看装备与任务。';
    for(const row of [reference,...rows.sort((a,b)=>b[k]-a[k]||a.actor-b.actor)]){
      const control=row.actor===-1;
      const item=document.createElement(control?'div':'button');
      item.className='stat'+(control?' control':'');item.dataset.actor=String(row.actor);
      const person=data.roster.find(p=>p.index===row.actor);
      if(!control)item.addEventListener('click',()=>choose(row.actor));
      const info=control?'禁用技能':person.name+' · '+person.skill.name;
      item.title=info+' '+text(row[k])+'，每组 '+row.n+' 场';
      item.innerHTML='<span><strong>'+info+'</strong> <span class="num">'+(control?'':person.id)+'</span></span>'+
        '<span class="track" aria-hidden="true"><i style="width:'+percent(row[k])+'"></i><u style="left:'+percent(reference[k])+'"></u></span>'+
        '<b>'+text(row[k])+'</b><em>'+(control?'基准':signed(row[k]-reference[k],digits))+'</em>';
      lines.appendChild(item);
    }
    for(const person of data.roster)if(!rows.some(r=>r.actor===person.index)){
      const item=document.createElement('button');
      item.className='stat';item.dataset.actor=String(person.index);
      item.innerHTML='<strong>'+person.name+' · '+person.skill.name+'</strong><span>仅显示技能实测</span>';
      item.addEventListener('click',()=>choose(person.index));
      lines.appendChild(item);
    }
    choose(selected);
  }
  el('changes').innerHTML=data.changes.map(row=>'<tr>'+row.map(cell=>'<td>'+cell+'</td>').join('')+'</tr>').join('');
  el('caveat').textContent='阶段对照在医疗库存和控制修补前固定。相同 3× AR-31、队伍配置与脚本输入策略。每套使用相同种子，技能触发条件随装备变化。技能数据来自无画面游戏模拟。脚本无法代表真人操作水平，筛选后每组仅 16 至 96 场，结果不能证明绝对平衡。';
  for(const id of ['metric','map','level'])el(id).addEventListener('change',repaint);
  el('large').addEventListener('click',()=>{
    if(!data.visual)return;
    el('lightbox').querySelector('img').src=el('shot').src;el('lightbox').showModal();
  });
  el('lightbox').querySelector('button').addEventListener('click',()=>el('lightbox').close());
  repaint();
}
