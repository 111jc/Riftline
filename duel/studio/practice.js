import {weapons} from '../../src/gun-data.js';
import {operatorSkills} from '../../src/operator-skill-data.js';
const meter=p=>Math.round(100*p);
function plot(title,points,count,col,step){
 const box=document.createElement('article'),canvas=document.createElement('canvas');
 canvas.width=canvas.height=420;canvas.style.width='100%';
 const info=document.createElement('div'),label=document.createElement('h3');
 label.textContent=title;label.style.color=col;
 const avg=points.length?meter(points.reduce((a,[x,y])=>a+Math.hypot(x,y),0)/points.length)+' cm':'—';
 info.textContent='上靶 '+points.length+' / '+count+'　均偏 '+avg;
 box.append(label,canvas,info);const g=canvas.getContext('2d');
 g.translate(210,210);g.fillStyle='#0b151d';g.fillRect(-210,-210,420,420);
 for(let i=1;i<=5;i++){
  g.lineWidth=2;g.strokeStyle=i===1?'#af8263':'#2d4253';
  g.beginPath();g.arc(0,0,i*40,0,Math.PI*2);g.stroke();
 }
 g.strokeStyle='#496375';g.beginPath();g.moveTo(-210,0);g.lineTo(210,0);g.moveTo(0,-210);g.lineTo(0,210);g.stroke();
 g.fillStyle=col;g.globalAlpha=.73;
 for(const [x,y] of points){g.beginPath();g.arc(x*40/step,-y*40/step,5,0,Math.PI*2);g.fill()}
 return box;
}
export function renderDrills(doc,el,sel){
 const gun=+sel.value,first=doc.roster[0].training;
 const paper=first.paper.find(x=>x.gun===gun);
 if(!paper)return;
 el.replaceChildren();
 const grid=document.createElement('div');
 grid.className='targets';
 const raw=paper.holes.map(([,x,y])=>[-22*Math.tan(x*Math.PI/180),22*Math.tan(y*Math.PI/180)]);
 const trials=doc.roster.map(p=>p.training.trials.find(t=>t.gun===gun));
 const dist=Math.max(.50,...raw.concat(...trials.map(t=>t.holes.map(row=>row.slice(1)))).map(([x,y])=>Math.max(Math.abs(x),Math.abs(y))));
 const step=Math.ceil(dist*2)/10;
 grid.append(plot('不压枪 · '+weapons[gun].name,raw,paper.samples.at(-1)[3],'#d3dfeb',step));
 doc.roster.forEach(({name,training},j)=>{
  const trial=training.trials.find(t=>t.gun===gun);
  grid.append(plot(name,trial.holes.map(h=>h.slice(1)),trial.shots,j?'#ffac65':'#62e8ff',step));
 });
 const title=document.createElement('p');title.textContent='每圈 '+Math.round(step*100)+' 厘米 · 每方 '+first.seconds+' 秒模拟时间，'+first.calls+' 次策略调用，6 项技能练习。数值为对练靶造成的有效伤害。';
 const table=document.createElement('table');
 const row=table.insertRow();row.insertCell().textContent='技能试用';
 for(const p of doc.roster)row.insertCell().textContent=p.name;
 for(const skill of operatorSkills){
  const r=table.insertRow();r.insertCell().textContent=skill.name;
  for(const {training} of doc.roster){
   const a=training.skills[skill.id];
   r.insertCell().textContent=(a.used?'已使用':'未使用')+' · '+Math.round(a.damage);
  }
 }
 el.append(grid,title,table);
}
