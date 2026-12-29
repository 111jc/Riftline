// Re-run one or more cohorts from a frozen skill comparison without replacing
// the original rows. Example: node tests/v4-skill-replay.mjs holdout -1,0 1
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const root=resolve('tests/v4-output/skills'),label=process.argv[2]||'holdout';
assert.ok(/^[a-z0-9_-]+$/i.test(label));
const read=(suffix)=>readFile(resolve(root,label+suffix),'utf8');
const jsonl=text=>text.trim().split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line));
const source=JSON.parse(await read('.sources.json')),settings=JSON.parse(await read('.settings.json'));
const ids=process.argv[3]?process.argv[3].split(',').map(Number):settings.ids;
const n=Number(process.argv[4]||settings.repeats);
assert.ok(ids.every(id=>settings.ids.includes(id))&&new Set(ids).size===ids.length);
assert.ok(Number.isInteger(n)&&n>0&&n<=settings.repeats);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
assert.ok(/^[a-f0-9]{64}$/.test(source.runtime));
const entry=resolve(root,'run-'+source.runtime.slice(0,16)+'.mjs');
assert.equal(hash(await readFile(entry)),source.runtime,'The frozen runtime has changed');
if(settings.useV4){
  assert.ok(/^[a-f0-9]{16}$/.test(source.assetHash));
  process.env.RIFTLINE_SKILL_LOD=resolve(root,'assets-'+source.assetHash);
  for(const k of ['far','mid','near']){
    const file=k+'.glb';
    assert.equal(hash(await readFile(resolve(process.env.RIFTLINE_SKILL_LOD,file))),source.inputs['assets/v4/'+file]);
  }
}
const out='replay-'+label+'-'+Date.now(),args=source.options.filter(s=>!/^--(name|actors|repeats|workers)=/.test(s));
args.push('--name='+out,'--actors='+ids.join(','),'--repeats='+n);
const reference=jsonl(await read('.jsonl'));
const rowsPerActor=n*settings.maps.length*(settings.levels?.length||1);
const rows=ids.flatMap(id=>reference.filter(r=>r.actor===id).slice(0,rowsPerActor));
assert.equal(rows.length,ids.length*rowsPerActor,'Cohort incomplete');
await new Promise((ok,fail)=>{
  const child=spawn(process.execPath,[entry,...args],{stdio:'inherit',windowsHide:true});
  child.on('error',fail);child.on('exit',code=>code===0?ok():fail(Error('replay exit '+code)));
});
const repeated=jsonl(await readFile(resolve(root,out+'.jsonl'),'utf8'));
assert.deepEqual(repeated,rows,'Replay diverged');
const verified={label,ids,repeats:n,rows:rows.length,runtime:source.runtime,rowsDigest:hash(JSON.stringify(rows)),exact:true};
await writeFile(resolve(root,out+'.verified.json'),JSON.stringify(verified,null,2));
console.log('Identical rows:',rows.length,'|',verified.rowsDigest);
