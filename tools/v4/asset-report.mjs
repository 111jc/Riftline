import {documentPage} from './asset-document.mjs';
import {mkdir,copyFile,writeFile,readFile,stat} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
import {digest,outfits} from './glb.mjs';

const control=resolve(process.env.V4_FRAMES||'tests/v4-output/assets/final');
const field=resolve(process.env.V4_FIELD||'tests/v4-output/assets/field-final');
const out=resolve(process.env.V4_PROOF||'D:/断层行动/V4实机验收/模型优化');
const read=path=>readFile(path,'utf8');
const json=async(path,file)=>JSON.parse(await read(join(path,file)));
const write=(name,text)=>writeFile(join(out,name),text,'utf8');
const [manifest,frames,checks,life,profile,screen]=await Promise.all([
  json('assets/v4','manifest.json'),json(control,'frames.json'),json(control,'asset-check.json'),
  json(control,'lifetime.json'),json(field,'timings.json'),json(field,'comparisons.json')
]);
const [headers,...csv]=(await read(join(control,'metrics.csv'))).trim().split(/\r?\n/);
const keys=headers.split(',');
const rows=csv.map(line=>Object.fromEntries(line.split(',').map((x,i)=>[keys[i],i<3?x:+x])));
const layers=['original','near','mid','far'];
const labels={original:'原模',near:'近景',mid:'中景',far:'远景'};
const suits={M01:'M01 · 蓝灰基准',OP01:'OP01 · 城市突击原装',OP05:'OP05 · 重装支援原装'};
const ids={0:'M01',6:'OP01',2:'OP05'};
const f=n=>n.toLocaleString('en-US');
const mib=n=>(n/1048576).toFixed(2);
const fixed=(x,n=2)=>Number(x).toFixed(n);
const median=v=>v.toSorted((a,b)=>a-b)[Math.floor(v.length/2)];
const percentile=(v,q)=>v.toSorted((a,b)=>a-b)[Math.floor(v.length*q)];
const sum=v=>v.reduce((a,b)=>a+b,0);
const mean=v=>sum(v)/v.length;
const tiers=manifest.tiers;
const stats=(lod,id)=>tiers[lod].outfits[id];
const coverage=r=>['front','back','side','stride','jump','crouch','prone'].includes(r.part);
function statTable(lod,detail,base){
  const samples=rows.filter(r=>r.lod===lod&&coverage(r)!==detail&&(!base||r.base===base));
  const average=key=>mean(samples.map(r=>r[key]));
  return {lod,detail,samples:samples.length,iou:average('iou'),mae:average('mae'),ssim:average('ssim')};
}
function timing(count,lod){
  const a=profile.runs.filter(r=>r.count===count&&r.lod===lod);
  const delays=a.flatMap(r=>r.intervals);
  assert(a.length>=2&&a.every(r=>!r.disjoint&&r.batchGpuMs>0),'timer query unavailable');
  return {count,lod,gpu:median(a.map(r=>r.batchGpuMs)),wall:median(a.map(r=>r.batchWallMs)),
    cpu:median(a.flatMap(r=>r.cpu)),p50:median(delays),p95:percentile(delays,.95),
    gpuRange:a.map(r=>r.batchGpuMs),switchMs:a.map(r=>r.switchMs),sceneTriangles:a[0].stats.right.triangles,
    calls:a[0].stats.right.calls,frames:sum(a.map(r=>r.cpu.length))};
}

assert.equal(profile.errors.length+screen.errors.length+life.errors.length+frames.errors.length,0);
assert.equal(screen.boot.assets.layers.find(i=>i.lod==='near').glbBytes,tiers.near.bytes,'wrong scene version');
assert.equal(rows.length,153,'run asset-frames.mjs --all');
assert(screen.shots.every(s=>s.bones===70&&s.jointError<1e-5));
const sums=['near','mid','far'].flatMap(lod=>[statTable(lod,false),statTable(lod,true)]);
const times=[1,8].flatMap(count=>layers.map(lod=>timing(count,lod)));
const actual=layers.slice(1).map(lod=>tiers[lod]);
const memory=layers.slice(1).map(lod=>profile.runs.flatMap(r=>r.stats.assets.layers).find(x=>x.lod===lod&&x.ready));
const drawBytes=sum(memory.map(m=>m.arrayBytes+m.imageBytes));
const assetsTotal=sum(actual.map(t=>t.bytes)),gzipTotal=sum(actual.map(t=>t.gzipBytes)),embedTotal=sum(actual.map(t=>t.base64Bytes));
const m=stats('near','M01'),o=stats('original','M01');
const reduction=(a,b)=>(100*(1-a/b)).toFixed(2)+'%';
const compareDirectory='场景',controlDirectory='独立光照',records='数据';
for(const name of [compareDirectory,controlDirectory,records])await mkdir(join(out,name),{recursive:true});
for(const file of ['asset-check.json','frames.json','lifetime.json','metrics.csv'])await copyFile(join(control,file),join(out,records,file));
for(const file of ['timings.json','comparisons.json'])await copyFile(join(field,file),join(out,records,file));
await copyFile('assets/v4/manifest.json',join(out,records,'manifest.json'));
const photos=[],gallery={};
async function transfer(src,dst,filename){
  const contents=await readFile(join(src,filename));
  const path=dst+'/'+filename;
  photos.push({path,bytes:contents.length,sha256:digest(contents)});
  await writeFile(join(out,path),contents);
  return path;
}
for(const shot of screen.shots){
  const path=await transfer(field,compareDirectory,shot.filename);
  const base=ids[shot.actor];
  const {filename,clip,phase,lod,stats:frame}=shot;
  (gallery[base]??={scene:[],control:[]}).scene.push({
    name:filename.slice(filename.indexOf('-',6)+1,-4),clip,phase,lod,path,
    reference:frame.reference.body,current:frame.current.body,weapon:shot.weapon
  });
}
for(const entry of Object.values(frames.views)){
  const paths={};
  for(const lod of layers)paths[lod]=await transfer(control,controlDirectory,entry.layers[lod].filename);
  const d=entry.opts;
  const source=rows.filter(r=>r.base===entry.base&&r.part===entry.view);
  gallery[entry.base].control.push({name:entry.view,clip:d.clip||'Idle',phase:d.phase??.12,paths,metrics:source,
    ratio:source[0].width/source[0].height,totals:Object.fromEntries(layers.map(lod=>[lod,entry.layers[lod].triangles]))});
}
for(const count of [1,8])for(const lod of layers)await transfer(field,compareDirectory,'field-'+count+'-'+lod+'.png');
const htmlFile=await stat(profile.pagePath).catch(()=>null);
let htmlHash=profile.pageHash;
if(!htmlHash&&htmlFile&&htmlFile.mtimeMs<(await stat(join(field,'timings.json'))).mtimeMs)htmlHash=digest(await readFile(profile.pagePath));
if(profile.pageHash&&screen.pageHash)assert.equal(profile.pageHash,screen.pageHash,'field and timing page versions differ');
const key={machine:profile.machine,browser:profile.browser,gpu:profile.boot.gpu,htmlHash,profile:manifest.profile,bytes:{assetsTotal,gzipTotal,embedTotal,drawBytes},sums,times};
await write(records+'/概览.json',JSON.stringify(key,null,2));
await write(records+'/图像摘要.json',JSON.stringify(photos,null,2));

const glbTable=outfits.map(id=>'| '+suits[id]+' | '+layers.map(l=>f(stats(l,id).triangles)).join(' | ')+' | '+reduction(stats('near',id).triangles,stats('original',id).triangles)+' |').join('\n');
const bodyTable=outfits.map(id=>'| '+suits[id]+' | '+layers.map(l=>f(stats(l,id).bodyTriangles)).join(' | ')+' |').join('\n');
const cloth=['Yoke','Sleeves','Gloves','Trousers','Pockets','Kneepads','Boots','Helmet','ChestRig','Straps'];
const partTable=cloth.map(name=>'| '+name+' | '+layers.map(l=>f(stats(l,'M01').parts[name].triangles)).join(' | ')+' |').join('\n');
const frameTable=sums.map(s=>'| '+labels[s.lod]+' / '+(s.detail?'局部':'全身')+' | '+s.samples+' | '+fixed(s.iou*100,3)+'% | '+fixed(s.mae,3)+' | '+fixed(s.ssim,5)+' |').join('\n');
const speedTable=times.map(s=>'| '+s.count+' | '+labels[s.lod]+' | '+f(s.sceneTriangles)+' | '+s.calls+' | '+fixed(s.gpu)+' | '+fixed(s.wall)+' | '+fixed(s.cpu)+' | '+fixed(s.p50)+' | '+fixed(s.p95)+' |').join('\n');
const fileTable=layers.map(lod=>'| '+lod+'.glb | '+[tiers[lod].bytes,tiers[lod].gzipBytes,tiers[lod].base64Bytes].map(mib).join(' | ')+' |').join('\n');
const bootstrap=profile.boot.assets.layers;
const near=bootstrap.find(x=>x.lod==='near'),far=bootstrap.find(x=>x.lod==='far');
const hot=times.filter(x=>x.lod==='near').flatMap(x=>x.switchMs);
const template=await read('tools/v4/asset-report.md.tpl');
const bind={rounds:profile.runs.filter(r=>r.count===1&&r.lod==='near').length,perRound:profile.runs[0].cpu.length,cpu:profile.machine?.cpu??'未记录',logical:profile.machine?.logical??'未记录',os:profile.machine?.platform==='win32'?'Windows':profile.machine?.platform||'未记录',glbTable,bodyTable,partTable,frameTable,speedTable,fileTable,drawBytes:mib(drawBytes),
  profile:manifest.profile,htmlHash:htmlHash||'未记录',browser:profile.browser,gpu:profile.boot.gpu,origin:profile.boot.origin.join('，'),
  rawBytes:mib(assetsTotal),gzip:mib(gzipTotal),embed:mib(embedTotal),sourceBytes:mib(sum(Object.values(manifest.sources).map(s=>s.bytes))),
  visibleReduction:reduction(m.bodyTriangles,o.bodyTriangles),initial:fixed(profile.boot.initialMs/1e3),
  nearRead:fixed(near.readMs,1),nearParse:fixed(near.parseMs,1),farRead:fixed(far.readMs,1),farParse:fixed(far.parseMs,1),
  initialMemory:mib(profile.boot.assets.bytes),midCold:fixed(times[2].switchMs[0],1),originalCold:fixed(times[0].switchMs[0],1),
  hotRange:fixed(Math.min(...hot),1)+'–'+fixed(Math.max(...hot),1),lifetime:life.cycles.length,
  heapStart:mib(life.cycles[0].heap),heapEnd:mib(life.cycles.at(-1).heap),heapPeak:mib(Math.max(...life.cycles.map(r=>r.heap))),
  contact:checks.soles.maxContact.map(x=>fixed(x,4)).join('、'),steps:f(checks.soles.contact),samples:f(checks.soles.samples),
  bodyFrames:checks.soles.frames,shotCount:screen.shots.length,photoCount:photos.length,interior:f(sum(Object.values(m.parts).map(p=>p.interiorPass)))};
function inject(src,params){return src.replace(/\{\{(\w+)\}\}/g,(_,k)=>{assert(k in params,k);return params[k];});}
const md=inject(template,bind);
await write('资产核验.md',md);
await write('资产核验.html',documentPage(md));
const html=await read('tools/v4/asset-proof.tpl');
await write('同帧对照.html',inject(html,{rounds:bind.rounds,perRound:bind.perRound,gpu:profile.boot.gpu.includes('780M')?'Radeon 780M':profile.boot.gpu,data:JSON.stringify({gallery,suits,labels,times,sums,tiers:Object.fromEntries(layers.map(lod=>[lod,tiers[lod].outfits]))}).replaceAll('<','\\u003c')}));
console.log(out,photos.length,'PNG',mib(sum(photos.map(x=>x.bytes))),'MiB');

