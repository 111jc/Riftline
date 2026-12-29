// Each pairing is a complete mirrored match. Seeds are common to all pairs,
// randomized sides or entrant order must never break a tie.
export function schedule(pilots){
 if(!Array.isArray(pilots)||pilots.length<3||pilots.length>8)throw Error('循环赛需要 3 至 8 名选手');
 const ids=new Set();
 for(const {name} of pilots){
  if(!name||name.length>24||ids.has(name))throw Error('文件名需不同，去掉后缀后不超过 24 字');
  ids.add(name);
 }
 return pilots.flatMap((_,i)=>pilots.slice(i+1).map((_,j)=>[i,i+1+j]));
}
export function standing(pilots,played){
 const rows=pilots.map(({name},id)=>({id,name,played:0,points:0,win:0,draw:0,loss:0,diff:0,damage:0}));
 for(const {pair,doc} of played){
  for(let side=0;side<2;side++){
   const row=rows[pair[side]],draw=doc.winner<0,won=doc.winner===side;
   if(row.name!==doc.roster[side].name)throw Error('选手记录不匹配');
   row.played++;row[draw?'draw':won?'win':'loss']++;row.points+=draw?1:won?3:0;
   row.diff+=doc.score[side]-doc.score[1-side];
   row.damage+=Math.round(doc.totals[side].damage*1000);
  }
 }
 const rank=(a,b)=>b.points-a.points||b.diff-a.diff||b.damage-a.damage;
 rows.sort(rank);
 for(let i=0;i<rows.length;i++)rows[i].rank=!i||rank(rows[i-1],rows[i])?i+1:rows[i-1].rank;
 for(const row of rows)row.damage/=1000;
 return rows;
}
