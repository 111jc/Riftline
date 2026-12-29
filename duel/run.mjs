import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {match} from './match.mjs';
import {train} from './practice.mjs';
import {digest} from './sandbox.mjs';
import {parseArgs} from 'node:util';
const {positionals,values}=parseArgs({allowPositionals:true,options:{
 ...Object.fromEntries(['blue','orange','map','pairs','seconds','seed','out','guns','skills','verify'].map(k=>[k,{type:'string'}])),
 practice:{type:'boolean'}
}});
if(![0,2].includes(positionals.length))throw Error('请提供两份策略文件，或不填使用示范选手');
const [fileA,fileB]=positionals;
const get=(arg,d)=>values[arg]??d;
const option=(k,d)=>Number(get(k,d));
const demo=!fileA;
const pilots=[
 {name:get('blue',demo?'猎隼':'蓝方'),code:readFileSync(demo?'duel/players/falcon.js':fileA,'utf8')},
 {name:get('orange',demo?'磐石':'橙方'),code:readFileSync(demo?'duel/players/bastion.js':fileB,'utf8')}
];
const config={map:option('map',1),pairs:option('pairs',6),seconds:option('seconds',18),seed:option('seed',36028),demo};
for(const k of ['guns','skills'])if(get(k))config[k]=get(k).split(',').map(Number);
const out=resolve(get('out','duel-output'));
mkdirSync(out,{recursive:true});
const save=(name,data)=>writeFileSync(resolve(out,name),JSON.stringify(data));
if(values.practice){
 const guns=config.guns||[43,1,0,4,5];
 for(const [i,p] of pilots.entries())save((i?'orange':'blue')+'.practice.json',{name:p.name,sha256:digest(p.code),...train(p.code,[...new Set([...guns,5])])});
 console.log('训练报告',out);
}else{
 const audit=[],start=performance.now();
 const doc=match(pilots,{...config,audit});
 const ms=performance.now()-start;
 console.log(doc.arena,doc.roster.map(x=>x.name),doc.score,doc.reason,doc.winner<0?'平局':doc.roster[doc.winner].name);
 const seconds=doc.rounds.reduce((s,r)=>s+r.ticks,0)/60;
 console.log(seconds.toFixed(2)+'s simulated in '+ms.toFixed(1)+'ms incl. practice, '+(seconds*1000/ms).toFixed(1)+'x');
 console.log('SHA-256',doc.hash);
 if(get('verify')){
  const old=JSON.parse(readFileSync(get('verify'),'utf8'));
  if(old.hash!==doc.hash||JSON.stringify(doc)!==JSON.stringify(old))throw Error('复算不一致');
  console.log('复算一致');
 }else{
  save('match.rift.json',doc);save('match.audit.json',{hash:doc.hash,audit});
  save('match.stats.json',{config:doc.config,map:doc.map,seed:doc.seed,score:doc.score,totals:doc.totals,seconds,ms,hash:doc.hash});
  console.log(out);
 }
}
