// Decode, count and inspect every delivered frame. Generate contact sheets from
// the MP4 files (not the render canvas), then use the embedded chapter timeline.
import {join,relative} from 'node:path';
import {readFile,writeFile,mkdir,stat,unlink} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {args,output,verify,probe,hash,run,readDelivery,validateMedia,digestJSON} from './v4-record-core.mjs';
import {actors} from './v4-record-shots.mjs';

const phases={Climb:[.29,.49,.71],Vault:[.34,.54,.76],Jump:[.535],Rifle_Jump:[.399],
  Rifle_Crouch:[.54],Rifle_Slide:[.65],Rifle_Prone:[.87],Grenade_Throw:[.49,.538,.60],
  Rifle_Fire:[.14,.38,.78],Reload:[.37,.75],Rifle_Crawl:[.28,.76],Glove:[.35]};
const mustSee=['Rifle_Run','Rifle_Jump','Climb','Vault','Rifle_Slide','Rifle_Prone','Grenade_Throw','Rifle_Fire','Reload'];
const unique=arr=>[...new Set(arr)].sort((a,b)=>a-b);
const at=(s,t)=>s.start+Math.round((s.count-1)*t);
function picks(r){
  const n=r.encode.count;
  const core=[0,Math.floor(n/2),n-1],all=[...core];
  const shots=r.shots||r.chapters.map(c=>({...c,count:c.end-c.start}));
  for(const s of shots){
    all.push(s.start,at(s,.5),at(s,1));
    for(const p of phases[s.clip]||[])all.push(at(s,p));
  }
  if(r.key==='mix'||r.fixed){
    for(const name of mustSee){
      const s=shots.find(x=>x.clip===name);if(s)core.push(at(s,phases[name]?.[0]??.45));
    }
  }else if(r.kind==='follow'){
    for(const t of [3.44,6.83,9.2,11.24,12.7,15.32,17.77,19.42,25.14]){
      const frame=Math.round(t*r.video.fps);if(frame<n)core.push(frame);
    }
  }else if(r.kind==='first'){
    for(const t of [1.93,3.7,5.73,8.99,10.42,13.85,16.53,17.93,22.4]){
      const frame=Math.round(t*r.video.fps);if(frame<n)core.push(frame);
    }
  }
  const key=unique(core);
  for(let k=1;key.length<Math.min(n,12);k++){
    const j=Math.floor((n-1)*k/12)%(n-1);
    if(!key.includes(j))key.push(j);
    if(k>24){for(let f=0;f<n&&key.length<12;f++)if(!key.includes(f))key.push(f);break}
  }
  return {summary:unique(key),all:unique([...all,...key])};
}
const pick=frames=>"select='"+frames.map(n=>'eq(n,'+n+')').join('+')+"'";
async function decodedFrames(r,key,folder,summary){
  const {summary:short,all}=picks(r),gray=join(folder,'frames.gray'),scale=96*54;
  const review=join(folder,'samples-%03d.jpg');
  const previewWidth=Math.round(135*r.video.width/r.video.height)*2;
  const filters=['[0:v]split=2[main][small]',
    '[main]scale='+previewWidth+':270:flags=lanczos,split=2[a][b]',
    '[a]'+pick(short)+',tile=3x4:nb_frames='+short.length+'[contact]',
    '[b]'+pick(all)+',tile=4x4[review]',
    '[small]scale=96:54:flags=area,format=gray[light]'].join(';');
  await run('ffmpeg',['-hide_banner','-nostdin','-loglevel','error','-xerror','-y','-threads','3','-filter_complex_threads','2','-i',r.file,
    '-filter_complex',filters,
    '-map','[contact]','-q:v','2','-frames:v','1','-fps_mode','passthrough',summary,
    '-map','[review]','-q:v','2','-fps_mode','passthrough',review,
    '-map','[light]','-pix_fmt','gray','-fps_mode','passthrough','-f','rawvideo',gray]);
  const data=await readFile(gray);
  assert.equal(data.length,scale*r.encode.count,'Wrong full-decode size');
  await unlink(gray);
  const rare=[],holds=[];
  let seen=0,longest=0,minMean=255,maxMean=0,minContrast=255,sumDelta=0;
  for(let frame=0;frame<r.encode.count;frame++){
    let sum=0,sq=0,delta=0;
    const start=frame*scale;
    for(let j=start;j<start+scale;j++){
      const a=data[j];sum+=a;sq+=a*a;
      if(frame>0)delta+=Math.abs(a-data[j-scale]);
    }
    const mean=sum/scale,stdev=Math.sqrt(Math.max(0,sq/scale-mean**2));
    minMean=Math.min(minMean,mean);maxMean=Math.max(maxMean,mean);minContrast=Math.min(minContrast,stdev);
    if(mean<7||mean>249||stdev<4)rare.push({frame,mean,stdev});
    if(frame&&delta/scale<.12){seen++;longest=Math.max(longest,seen)}
    else{
      if(seen>=r.video.fps*.44)holds.push([frame-seen,frame-1]);seen=0;
    }
    sumDelta+=delta/scale;
  }
  if(seen>=r.video.fps*.44)holds.push([r.encode.count-seen,r.encode.count-1]);
  assert((await stat(summary)).size>1000);
  const pageCount=Math.ceil(all.length/16);
  const pageSamples=[];
  for(let i=0;i<pageCount;i++){
    const name=review.replace('%03d',String(i+1).padStart(3,'0'));
    assert((await stat(name)).size>1000);
    pageSamples.push({page:i+1,frames:all.slice(i*16,(i+1)*16)});
  }
  await writeFile(join(folder,'frames.json'),JSON.stringify({key,summary:short,pages:pageSamples},null,2),'utf8');
  return {frames:data.length/scale,grid:'96×54',minMean,maxMean,minContrast,longestNearStatic:longest,
    meanFrameChange:sumDelta/(r.encode.count-1),rare,holds,sampleCount:all.length,pageCount,summary:short};
}
async function decodedAudio(r,folder){
  if(!r.pcm)return null;
  const file=join(folder,'aac.s16le');
  await run('ffmpeg',['-hide_banner','-nostdin','-loglevel','error','-xerror','-y','-i',r.file,
    '-map','0:a:0','-ac','2','-ar','48000','-f','s16le',file]);
  const bytes=await readFile(file);await unlink(file);
  const buf=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.length/2);
  let peak=0,sq=0,clipped=0;
  for(const sample of buf){
    const a=Math.abs(sample)/32768;peak=Math.max(peak,a);sq+=a*a;
    if(Math.abs(sample)>=32767)clipped++;
  }
  const rms=Math.sqrt(sq/buf.length),duration=buf.length/96000;
  assert(Math.abs(duration-r.video.duration)<.025&&rms>.0002,'Silent or desynchronized audio');
  return {sampleRate:48000,channels:2,duration,peak,rms,clipped,events:r.sounds.length};
}

async function audit(key){
  const r=await readDelivery(key),test=!!r.test;
  const folder=join(verify,key),root=test?folder:output;
  const shortDir=join(root,'抽帧'),dataDir=join(root,'复核数据');
  for(const d of [folder,shortDir,dataDir])await mkdir(d,{recursive:true});
  if(!test)assert(!r.debug,'Production files must not come from debug pages');
  const sha=await hash(r.file);
  assert.equal(sha,r.sha256,'Output changed since encoding');
  const info=await probe(r.file,false);
  validateMedia(info,r,false);
  const stream=info.streams.find(s=>s.codec_type==='video');
  const keyframeJSON=await run('ffprobe',['-v','error','-select_streams','v:0','-skip_frame','nokey',
    '-show_entries','frame=best_effort_timestamp_time','-of','json',r.file]);
  const keys=new Set(JSON.parse(keyframeJSON).frames.map(f=>Math.round(+f.best_effort_timestamp_time*r.video.fps)));
  for(const c of r.chapters)assert(keys.has(c.start),'Missing random access frame at '+c.start);
  const sheet=join(shortDir,key+'.jpg');
  const frameCheck=await decodedFrames(r,key,folder,sheet);
  const audio=await decodedAudio(r,folder);
  const alerts=(r.observations||[]).filter(n=>n.clipped||n.occlusion).map(n=>({
    actor:n.actor,clip:n.clip,clipped:n.clipped,minimumAt:n.minimumAt,occlusion:n.occlusion,margin:n.minMargin
  }));
  const shots=(r.shots||[]).map((s,i)=>({
    actor:s.actor.id,clip:s.clip,kind:s.action.kind,variant:s.adjusted||s.archived?s.sub:undefined,
    sourceMotion:!!s.sourceMotion,from:s.start,frames:s.count,
    weapon:s.action.armed?s.gunName:null,skin:s.skin,parts:r.observations[i].parts,melee:s.action.melee,
    cycles:s.cycles,speed:s.speed,compare:!!s.compare,bodyTriangles:r.observations[i].mesh.body
  }));
  const file=relative(root,r.file).replaceAll('\\','/');
  const record={key,title:r.title,method:r.method,file,sha256:sha,sourceSHA256:r.sourceHash,
    gpu:r.gpu,browser:r.userAgent,quality:r.config?.quality??r.profile?.quality,
    measured:{...r.video,codec:stream.codec_name,profile:stream.profile,pixelFormat:stream.pix_fmt,
      frameRate:stream.avg_frame_rate,keyframes:keys.size,chapters:info.chapters.length,
      streamDuration:+stream.duration,containerDuration:+info.format.duration},
    audio,frameCheck,alerts,shots,chapters:r.chapters,trace:r.replayCheck,
    comparison:r.revision,sources:r.sourceVersions,
    shotSample:relative(root,sheet).replaceAll('\\','/'),seed:r.seed,profile:r.profile};
  if(r.kind&&r.trace){
    record.input='复核数据/'+key+'-input.json';
    const stream={kind:r.kind,profile:r.profile,seed:r.seed,sourceHash:r.sourceHash,video:r.video,
      trace:r.trace,hudSHA256:digestJSON(r.hudSamples),sfxSHA256:digestJSON(r.sounds)};
    await writeFile(join(dataDir,key+'-input.json'),JSON.stringify(stream,null,2),'utf8');
  }
  await writeFile(join(dataDir,key+'.json'),JSON.stringify(record,null,2),'utf8');
  await writeFile(join(folder,'audit.json'),JSON.stringify(record,null,2),'utf8');
  const summary={key,frames:frameCheck.frames,samples:frameCheck.sampleCount,
    chapters:info.chapters.length,holds:frameCheck.holds.length,uniform:frameCheck.rare.length,alerts:alerts.length,
    audio:audio?Math.round(Math.log10(audio.rms)*20)+' dBFS':'silent'};
  console.log('[audit]',JSON.stringify(summary));
  if(frameCheck.rare.length||frameCheck.holds.length||alerts.length)console.log('[audit] inspect',folder);
}
const ids=(args.key||'mix,tour,guns,first,follow,revision').split(',');
for(const key of ids)await audit(key);
