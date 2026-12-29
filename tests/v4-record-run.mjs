// Local, serial capture helper. Requires the three already-built, matching
// offline pages. It never builds or alters those pages or the user's save.
// node tests/v4-record-run.mjs --resume
// node tests/v4-record-run.mjs --resume --only=mix,first,follow
import {spawn} from 'node:child_process';
import {createWriteStream} from 'node:fs';
import {mkdir,readFile,writeFile,access} from 'node:fs/promises';
import {join} from 'node:path';
import {strict as assert} from 'node:assert';
import {args,base,repo,output,edit,verify,hash,digestJSON,readDelivery} from './v4-record-core.mjs';
import {actors} from './v4-record-shots.mjs';

const ids=['mix','tour','guns','first','follow','revision'];
const wanted=args.only?String(args.only).split(',').flatMap(s=>s==='people'?actors.map(a=>a.id):[s]):ids;
assert(wanted.length&&wanted.every(id=>ids.includes(id)),'Unknown movie key');
await mkdir(edit,{recursive:true});
const log=createWriteStream(join(edit,'record.log'),{flags:'a'});
const note=(...items)=>{const s=new Date().toISOString()+' '+items.join(' ');console.log(s);log.write(s+'\n')};
const scene=join(base,'动作验收-V4.html'),game=join(repo,'断层行动.html'),debug=join(repo,'tests/debug.html');
const pageHashes=new Map();
async function fingerprint(key){
  const match=key==='first'||key==='follow';
  const pages=match?[game,debug]:[scene];
  const code=match?['-core.mjs','-game.mjs','-input.mjs']:['-core.mjs','.mjs','-shots.mjs'];
  const values=[];
  for(const file of pages){
    if(!pageHashes.has(file))pageHashes.set(file,await hash(file));
    values.push(pageHashes.get(file));
  }
  for(const suffix of code)values.push(await hash(join(repo,'tests/v4-record'+suffix)));
  return digestJSON(values);
}
async function run(suffix,opts=[]){
  const prog='tests/v4-record'+suffix+'.mjs';
  note('node',prog,...opts);
  const child=spawn(process.execPath,[prog,...opts],{cwd:repo,windowsHide:true,stdio:['ignore','pipe','pipe']});
  for(const stream of [child.stdout,child.stderr])stream.on('data',part=>{
    process.stdout.write(part);log.write(part);
  });
  const rc=await new Promise((resolve,reject)=>{child.on('error',reject);child.on('close',resolve)});
  if(rc!==0)throw Error('Recording step failed: '+prog+' ('+rc+')');
}
async function valid(key,signature){
  if(!args.resume)return false;
  try{
    const stored=JSON.parse(await readFile(join(edit,key,'fingerprint.json'),'utf8'));
    const raw=await readDelivery(key);
    return !raw.test&&stored.signature===signature&&stored.sha256===raw.sha256&&
      await hash(raw.file)===raw.sha256;
  }catch{return false}
}
async function checked(key,sha){
  try{
    const item=JSON.parse(await readFile(join(output,'复核数据',key+'.json'),'utf8'));
    await access(join(output,item.shotSample));await access(join(verify,key,'audit.json'));
    return item.sha256===sha&&item.frameCheck.frames===item.measured.frames;
  }catch{return false}
}

async function revision(){
  const src=process.env.RIFTLINE_V4_INITIAL||join(base,'回退','动作验收-试玩01.html');
  const versions={before:src,after:scene};
  for(const [take,file] of Object.entries(versions)){
    const digest=await hash(file);pageHashes.set(file,digest);
    const meta=await readFile(join(edit,'revision-frames',take,'frames.json'),'utf8').then(JSON.parse).catch(()=>null);
    if(args.resume&&meta?.sourceHash===digest&&meta?.test===false)note('reusing matching frame set',take);
    else await run('-revision',['--take='+take]);
  }
  await run('-revision',['--take=assemble','--mode=split']);
  await run('-audit',['--key=revision']);
}
try{
  for(const [i,key] of wanted.entries()){
    note('movie',i+1,'/',wanted.length,key);
    if(args.list)continue;
    if(key==='revision'){await revision();continue}
    const signature=await fingerprint(key),match=key==='first'||key==='follow';
    if(!await valid(key,signature)){
      if(match){
        await run('-game',['--kind='+key,'--debug','--test','--key='+key+'Input']);
        await run('-game',['--kind='+key,'--replay=check-'+key+'Input']);
      }else await run('',['--reel='+key]);
      const raw=await readDelivery(key);
      assert.equal(raw.sourceHash,pageHashes.get(match?game:scene),'The build changed. Restart with --resume');
      if(match)assert.equal(raw.replayCheck.debugSourceHash,pageHashes.get(debug),'Debug build changed');
      await writeFile(join(edit,key,'fingerprint.json'),JSON.stringify({signature,sha256:raw.sha256}),'utf8');
    }else note('verified existing video',key);
    const raw=await readDelivery(key);
    if(!args.resume||!await checked(key,raw.sha256))await run('-audit',['--key='+key]);
    const audit=JSON.parse(await readFile(join(verify,key,'audit.json'),'utf8'));
    note(key,'ready',raw.video.frames,'frames',audit.alerts.length,'framing flags,',
      audit.frameCheck.holds.length,'holds,',audit.frameCheck.rare.length,'exposure flags');
  }
  if(!args.list&&!args.only){
    for(const [file,before] of pageHashes)assert.equal(await hash(file),before,'Source changed: '+file);
    await run('-publish');await run('-check');
  }
}finally{log.end()}
