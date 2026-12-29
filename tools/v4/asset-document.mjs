// Tiny offline renderer for the fixed audit template. No external libraries.
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const inline=s=>escape(s).replace(/\[([^\]]+)\]\(([^)]+)\)/g,(_,name,path)=>{
  if(!path||path.includes(':')||path.startsWith('//'))throw Error('Expected local link');
  return '<a href="'+path+'">'+name+'</a>';
});
const row=line=>line.slice(1,-1).split('|').map(x=>x.trim());

export function documentPage(md){
  const lines=md.trim().split(/\r?\n/),body=[],index=[];
  for(let i=0;i<lines.length;i++){
    const s=lines[i];
    if(!s||s.startsWith('# '))continue;
    if(s.startsWith('## ')){
      const id='section-'+(index.length+1),title=inline(s.slice(3));
      index.push('<a href="#'+id+'">'+title+'</a>');
      body.push('<h2 id="'+id+'">'+title+'</h2>');
    }else if(s.startsWith('### '))body.push('<h3>'+inline(s.slice(4))+'</h3>');
    else if(s.startsWith('~~~')){
      const source=[];
      while(++i<lines.length&&lines[i]!=='~~~')source.push(lines[i]);
      body.push('<pre><code>'+escape(source.join('\n'))+'</code></pre>');
    }else if(s.startsWith('|')){
      const head=row(s).map(x=>'<th>'+inline(x)+'</th>').join('');
      const rows=[];
      i++;
      while(lines[i+1]?.startsWith('|')){
        const r=row(lines[++i]);
        rows.push('<tr>'+r.map(x=>'<td>'+inline(x)+'</td>').join('')+'</tr>');
      }
      body.push('<div class="scroll"><table><thead><tr>'+head+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>');
    }else if(/^(?:- |\d+\. )/.test(s)){
      const items=[s];
      while(/^(?:- |\d+\. )/.test(lines[i+1]))items.push(lines[++i]);
      const tag=s.startsWith('- ')?'ul':'ol';
      body.push('<'+tag+'>'+items.map(line=>'<li>'+inline(line.replace(/^(?:- |\d+\. )/,''))+'</li>').join('')+'</'+tag+'>');
    }else body.push('<p>'+inline(s)+'</p>');
  }
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>断层行动 · V4 模型优化核验</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f3f5f6;color:#203140;font:15px/1.78 'Segoe UI','Microsoft YaHei UI','Microsoft YaHei',sans-serif}header{background:#141f2a;color:#e9f0f6;border-top:4px solid #ffb261}header div,main,footer{max-width:1140px;margin:0 auto;padding:30px clamp(16px,4vw,48px)}header small{display:block;color:#ffb261;font:13px Consolas,monospace;letter-spacing:.2em}h1{line-height:1.2;font-size:clamp(24px,4.2vw,36px);margin:10px 0}main{background:white}nav{display:flex;gap:8px 20px;flex-wrap:wrap}nav a{color:#a4e5d7;font-size:14px;text-decoration:none}img{width:100%;border-radius:6px}figure{margin:20px 0}figcaption{font-size:13px;color:#566878;text-align:center}h2{margin:36px 0 12px;padding-top:16px;border-top:1px solid #d7e1e8;font-size:23px;scroll-margin-top:18px}h3{margin-top:26px}p,li{overflow-wrap:anywhere}li{margin-bottom:10px}ul,ol{padding-left:24px}a{color:#00636f;text-underline-offset:.2em}a:hover{color:#bc5513}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;white-space:nowrap;font-size:14px}th,td{padding:10px 13px;text-align:right;border-bottom:1px solid #dce5ea}th:first-child,td:first-child{text-align:left}th{background:#213444;color:white}tbody tr:nth-child(even){background:#f2f6f8}.scroll{overflow-x:auto;margin:18px 0}pre{overflow:auto;background:#132330;color:#c4f0e3;padding:16px;font-size:14px;border-radius:6px}footer{font-size:14px}@media print{body{font-size:11pt;background:#fff}header{color:black;background:white}nav{display:none}.scroll{overflow:visible}table{font-size:8pt;white-space:normal}th,td{padding:4px}tr,figure{break-inside:avoid}pre{white-space:pre-wrap}h2,h3{break-after:avoid}}
</style></head><body><header><div><small>RIFTLINE　/　V4</small><h1>${inline(lines[0].slice(2))}</h1><nav>${index.join('')}</nav></div></header><main>
<figure><a href="同帧对照.html"><img src="场景/actor-0-walk.png" alt="蓝灰基准套装同帧持枪行走，左原模，右近景"></a><figcaption>零号船坞 · 同步行走相位 36% · 左原模，右近景。点击图像进入滑动对照。</figcaption></figure>
${body.join('\n')}</main><footer><a href="资产核验.md">Markdown 源文档</a>　·　<a href="同帧对照.html">返回定帧对照</a>　·　<a href="../动作验收.html">前往动态实机验收</a></footer></body></html>`;
}

