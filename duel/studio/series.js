import {schedule,standing} from '../league.js';
export function setupSeries({el,settings,simulate,load,show,save,escape,notice}){
 const info=el('leagueInfo'),table=el('standings'),start=el('tournament');
 const button=el('saveLeague');
 let result=null,files=[];
 const render=()=>{
  if(!result)return;
  const {rows,played}=result;
  table.innerHTML='<table><tr><th>名次</th><th>选手</th><th>积分</th><th>胜 / 平 / 负</th><th>净胜局</th><th>总伤害</th></tr>'+
   rows.map(p=>'<tr><td>'+p.rank+'</td><td>'+escape(p.name)+'</td><td>'+p.points+'</td><td>'+[p.win,p.draw,p.loss].join(' / ')+'</td><td>'+p.diff+'</td><td>'+Math.round(p.damage)+'</td></tr>').join('')+
   '</table><p>点任意场次回看，可在回放面板保存该场录像与裁判记录。离开网页或重新开赛前请保存需要的场次。</p>'+
   '<table>'+played.map(({doc:d},i)=>'<tr data-r="'+i+'"><td>'+(i+1)+'</td><td>'+escape(d.roster[0].name)+'</td><td>'+d.score.join(' : ')+'</td><td>'+escape(d.roster[1].name)+'</td><td>'+(d.winner===-1?'平局':escape(d.roster[d.winner].name)+' 胜')+'</td><td>▶ 回看</td></tr>').join('')+'</table>';
  for(const row of table.querySelectorAll('tr[data-r]'))row.onclick=async()=>{
   if(start.disabled)return;
   try{
    const body=files[+row.dataset.r].stream().pipeThrough(new DecompressionStream('gzip'));
    const {doc,audit}=await new Response(body).json();
    await load(doc,audit);
   }catch(e){notice(e.message)}
  };
 };
 el('board').onclick=el('league').onclick=()=>show('series','多选手循环赛');
 el('leagueConfig').onclick=()=>show('setup','新建程序对抗赛');
 button.onclick=()=>save(result,'Riftline-'+result.config.seed+'.league.json');
 start.onclick=async()=>{
  start.disabled=button.disabled=el('go').disabled=true;
  try{
   const selected=Array.from(el('pool').files);
   if(selected.length<3||selected.length>8)throw Error('请选择 3 至 8 份不同的程序文件');
   if(selected.some(f=>f.size>65536))throw Error('策略文件不能超过 64 KiB');
   const players=await Promise.all(selected.map(async f=>({name:f.name.replace(/\.[^.]+$/,'').trim(),code:await f.text()})));
   const config=settings(),plan=schedule(players),played=[],next=[];
   for(const pair of plan){
    const entrants=pair.map(i=>players[i]);
    info.textContent='正在对战  '+(played.length+1)+' / '+plan.length+'　'+entrants.map(p=>p.name).join(' vs ');
    const data=await simulate(entrants,config),{doc}=data;
    next.push(await new Response(new Blob([JSON.stringify(data)]).stream().pipeThrough(new CompressionStream('gzip'))).blob());
    const {score,totals,winner,hash,reason}=doc;
    played.push({pair,doc:{roster:doc.roster.map(({name,sha256})=>({name,sha256})),score,totals,winner,hash,reason}});
   }
   result={config,played,rows:standing(players,played)};files=next;
   el('board').hidden=false;info.textContent='已完成 '+plan.length+' 场比赛';render();
  }catch(e){info.textContent+=' · 未完成 · '+e.message}
  finally{start.disabled=el('go').disabled=false;button.disabled=!result}
 };
}
