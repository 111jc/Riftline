import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,basename,extname,join} from 'node:path';
import {parseArgs} from 'node:util';
import {match} from './match.mjs';
import {schedule,standing} from './league.js';
import {digest} from './sandbox.mjs';
const {positionals,values}=parseArgs({allowPositionals:true,options:Object.fromEntries(['map','pairs','seconds','seed','out'].map(k=>[k,{type:'string'}]))});
const config={map:Number(values.map??1),pairs:Number(values.pairs??6),seconds:Number(values.seconds??18),seed:Number(values.seed??36028)};
const pilots=positionals.map(f=>({name:basename(f,extname(f)),code:readFileSync(f,'utf8')}));
const pairs=schedule(pilots),played=[];
const out=resolve(values.out||'duel-output/league-'+Date.now());
if(existsSync(out))throw Error('请指定一个新的赛程输出目录');
mkdirSync(out,{recursive:true});
const save=(path,data)=>writeFileSync(join(out,path),JSON.stringify(data));
save('entrants.json',{config,players:pilots.map(p=>({name:p.name,hash:digest(p.code)})),pairs});
for(const pair of pairs){
 const audit=[],key=String(played.length+1).padStart(2,'0');
 const doc=match(pair.map(i=>pilots[i]),{...config,audit});
 save(key+'.rift.json',doc);save(key+'.audit.json',{hash:doc.hash,audit});
 console.log(key,doc.roster.map(p=>p.name),doc.score,doc.reason);
 played.push({pair,doc:{roster:doc.roster.map(p=>({name:p.name,sha256:p.sha256})),score:doc.score,totals:doc.totals,winner:doc.winner,hash:doc.hash}});
 save('standing.json',{config,played,rows:standing(pilots,played)});
}
console.table(standing(pilots,played));console.log(out);
