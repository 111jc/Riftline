// File-only capture. Edge renders the actual game. No server, upload, microphone,
// desktop recorder or system volume change is involved.
import {chromium} from 'playwright-core';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {open,mkdir,writeFile,readFile,rename,stat} from 'node:fs/promises';
import {dirname,join,resolve,basename} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {strict as assert} from 'node:assert';

export const repo=resolve(dirname(fileURLToPath(import.meta.url)),'..');
export const base=resolve(process.env.RIFTLINE_V4_DELIVERY||'D:/断层行动/V4实机验收');
export const edit=join(repo,'tests/v4-output/record/edit');
export const verify=join(edit,'verify');
export const output=join(base,'视频');
export const args=Object.fromEntries(process.argv.slice(2).map(raw=>{
  const cut=raw.indexOf('=');
  return [raw.slice(2,cut<0?undefined:cut),cut<0?true:raw.slice(cut+1)];
}));
export const defaults=()=>{
  const width=+(args.width||1920),height=width*9/16;
  const fps=+(args.fps||30),quality=+(args.quality??3);
  assert(width>=640&&width%32===0&&width<=3840,'Use an exact 16:9 width divisible by 32');
  assert([24,25,30,50,60].includes(fps)&&Number.isInteger(quality)&&quality>=0&&quality<=5);
  return {width,height,fps,quality,bitrate:+(args.bitrate||Math.round(width*height*(fps/30)**.6*12))};
};
export const stamp=(time,ms=false)=>{
  const n=Math.round(time*1000);
  return [Math.floor(n/60000),Math.floor(n/1000)%60].map(i=>String(i).padStart(2,'0')).join(':')+
    (ms?'.'+String(n%1000).padStart(3,'0'):'');
};
export const url=(file,params={})=>{
  const u=pathToFileURL(file);
  for(const [k,v] of Object.entries(params))u.searchParams.set(k,String(v));
  return u.href;
};
export async function hash(file){
  const h=createHash('sha256');
  for await(const bytes of createReadStream(file))h.update(bytes);
  return h.digest('hex');
}
export const digestJSON=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export async function run(exe,argv,options={}){
  const child=spawn(exe,argv,{windowsHide:true,stdio:['ignore','pipe','pipe'],...options});
  let stdout='',stderr='';
  child.stdout.on('data',b=>{stdout+=b});
  child.stderr.on('data',b=>{stderr+=b});
  const rc=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',resolve)});
  if(rc)throw new Error(exe+' exited with code '+rc+'\n'+stderr.slice(-8000));
  return stdout;
}
export async function probe(file,decode=false){
  return JSON.parse(await run('ffprobe',['-v','error',...(decode?['-count_frames']:[]),'-show_format','-show_streams','-show_chapters','-of','json',file]));
}
export async function openPage(cfg){
  const browser=await chromium.launch({channel:args.browser||'msedge',headless:true,args:[
    '--enable-gpu','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'
  ]});
  const context=await browser.newContext({viewport:{width:cfg.width,height:cfg.height},
    offline:true,serviceWorkers:'block',acceptDownloads:false,deviceScaleFactor:1,locale:'zh-CN'});
  const page=await context.newPage(),errors=[];
  page.setDefaultTimeout(180000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack||e.message)});
  page.on('console',e=>{
    if(e.type()==='error'||e.text().startsWith('[capture]'))console.log(e.text().slice(0,650));
  });
  page.on('crash',()=>{errors.push('Page crashed')});
  return {browser,page,errors};
}

// EncodedVideoChunk packets travel through Playwright's local pipe. The explicit
// timestamps come from the simulation timeline, never from host render speed.
function installEncoder(cfg){
  const {width,height,fps,bitrate}=cfg,canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d',{alpha:false,desynchronized:false});
  ctx.imageSmoothingQuality='high';
  const level=(width*height>1920*1080?'34':fps>30?'2a':'28');
  const settings={codec:'avc1.6400'+level,width,height,framerate:fps,bitrate,
    avc:{format:'annexb'},hardwareAcceleration:'prefer-hardware',latencyMode:'realtime'};
  const b64=b=>{
    if(typeof b.toBase64==='function')return b.toBase64();
    let s='';for(let i=0;i<b.length;i+=16384)s+=String.fromCharCode(...b.subarray(i,i+16384));
    return btoa(s);
  };
  const micros=n=>Math.round(n*1e6/fps);
  let encoder,issue,writing,count,encoded,bytes,keyframes;
  const check=()=>{if(issue)throw issue};
  async function begin(){
    const cap=await VideoEncoder.isConfigSupported(settings);
    if(!cap.supported)throw Error('Edge does not support '+JSON.stringify(settings));
    count=encoded=bytes=0;issue=null;keyframes=[];writing=Promise.resolve();
    encoder=new VideoEncoder({
      error:e=>{issue=e},
      output(packet){
        if(packet.timestamp!==micros(encoded)){
          issue=Error('Out-of-order packet at '+encoded+': '+packet.timestamp+' != '+micros(encoded));return;
        }
        const data=new Uint8Array(packet.byteLength);packet.copyTo(data);
        if(packet.type==='key')keyframes.push(encoded);
        bytes+=data.length;encoded++;
        writing=writing.then(()=>window.__v4Write('avc',b64(data))).catch(e=>{issue=e});
      }
    });
    encoder.configure(settings);
  }
  async function push(key=false){
    check();
    const frame=new VideoFrame(canvas,{timestamp:micros(count),duration:micros(count+1)-micros(count)});
    encoder.encode(frame,{keyFrame:key||count%(fps*2)===0});frame.close();
    count++;
    // A flush forces an extra IDR on some AMD drivers. Wait for natural
    // backpressure so the requested keyframes delimit chapters accurately.
    while(encoder.encodeQueueSize>5){
      await new Promise((done,reject)=>{
        const timer=setTimeout(()=>reject(Error('VideoEncoder queue stalled')),20000);
        encoder.addEventListener('dequeue',()=>{clearTimeout(timer);done()},{once:true});
      });
      check();
    }
    if(count%15===0){await writing;check()}
  }
  async function pcm(buffer,start,length){
    const l=buffer.getChannelData(0),r=buffer.getChannelData(1);
    const clip=x=>Math.max(-32768,Math.min(32767,Math.round(x*32767)));
    let peak=0,sq=0,clipped=0;
    for(let i=0;i<length;i+=48000){
      const samples=Math.min(48000,length-i),out=new Int16Array(samples*2);
      for(let j=0;j<samples;j++){
        const a=l[start+i+j],b=r[start+i+j];
        peak=Math.max(peak,Math.abs(a),Math.abs(b));sq+=a*a+b*b;
        clipped+=+(Math.abs(a)>1||Math.abs(b)>1);
        out[j*2]=clip(a);out[j*2+1]=clip(b);
      }
      await window.__v4Write('pcm',b64(new Uint8Array(out.buffer)));
    }
    return {peak,rms:Math.sqrt(sq/length/2),clipped,samples:length,sampleRate:buffer.sampleRate};
  }
  async function end(){
    check();await encoder.flush();await writing;encoder.close();check();
    if(count!==encoded)throw Error('Dropped frames: '+count+' submitted, '+encoded+' encoded');
    return {count,bytes,keyframes,settings};
  }
  window.__v4Cap={canvas,ctx,begin,push,end,pcm,cfg};
}
export async function recorder(page,cfg){
  await mkdir(verify,{recursive:true});
  let files;
  await page.exposeFunction('__v4Write',async(key,data)=>{
    const bytes=Buffer.from(data,'base64');
    await files[key].writeFile(bytes);
  });
  await page.evaluate(installEncoder,cfg);
  return async function record(key,render,audio=false){
    if(!/^[A-Za-z0-9_-]+$/.test(key))throw Error('Invalid work key');
    const dir=join(edit,key);
    await mkdir(dir,{recursive:true});
    const avc=join(dir,'video.h264'),pcm=join(dir,'audio.s16le');
    files={avc:await open(avc,'w')};
    if(audio)files.pcm=await open(pcm,'w');
    try{
      await page.evaluate(()=>window.__v4Cap.begin());
      const start=performance.now(),details=await render();
      const encode=await page.evaluate(()=>window.__v4Cap.end());
      const elapsedMs=Math.round(performance.now()-start);
      if((await stat(avc)).size!==encode.bytes)throw Error('Incomplete AVC capture');
      if(audio)assert.equal((await stat(pcm)).size,Math.round(encode.count/cfg.fps*48000)*4,'Audio length mismatch');
      const raw={avc,pcm:audio?pcm:null,dir,encode,elapsedMs,...details};
      await writeFile(join(dir,'capture.json'),JSON.stringify(raw,null,2),'utf8');
      return raw;
    }finally{await Promise.all(Object.values(files).map(f=>f.close()));files=null}
  };
}

export function validateMedia(info,record,decode=false){
  const {encode,chapters}=record,{width,height,framerate:fps}=encode.settings;
  const v=info.streams.find(s=>s.codec_type==='video'),a=info.streams.find(s=>s.codec_type==='audio');
  assert(v&&v.codec_name==='h264'&&v.width===width&&v.height===height,'Wrong video stream');
  assert.equal(v.pix_fmt,'yuv420p','Unexpected pixel format');
  assert.equal(+v.nb_frames,encode.count,'MP4 frame count');
  if(decode)assert.equal(+v.nb_read_frames,encode.count,'Decoded frame count');
  const [n,d]=v.avg_frame_rate.split('/').map(Number);
  assert(Math.abs(n/d-fps)<.001,'Wrong MP4 frame rate');
  assert(Math.abs(+v.duration-encode.count/fps)<.003,'Video duration mismatch');
  assert(Math.abs(+info.format.duration-encode.count/fps)<.04,'MP4 duration mismatch');
  assert.equal(!!a,!!record.pcm,'Unexpected audio stream');
  if(a){
    assert.equal(+a.sample_rate,48000);assert.equal(a.channels,2);
    assert(Math.abs(+a.duration-encode.count/fps)<.024,'Audio duration mismatch');
  }
  assert.equal(info.chapters.length,chapters.length,'Chapter count');
  for(const [i,c] of chapters.entries()){
    const src=info.chapters[i];
    assert.equal(src.tags.title,c.title,'Chapter title');
    assert(Math.abs(+src.start_time-c.start/fps)<.0011&&Math.abs(+src.end_time-c.end/fps)<.0011,'Chapter time mismatch');
    assert(encode.keyframes.includes(c.start),'No keyframe on chapter start '+i);
  }
}
function metadata(raw){
  const clean=s=>String(s).replace(/[=;#\\]/g,m=>'\\'+m).replaceAll('\n',' ');
  const lines=[';FFMETADATA1','title='+clean(raw.title),'comment='+clean(raw.method),'artist=断层行动 · RIFTLINE V4'];
  const {framerate:fps}=raw.encode.settings;
  for(const ch of raw.chapters){
    lines.push('[CHAPTER]','TIMEBASE=1/'+fps,'START='+ch.start,'END='+ch.end,'title='+clean(ch.title));
  }
  return lines.join('\n')+'\n';
}
export async function finalize(raw,target,{decode=true}={}){
  const {framerate:fps}=raw.encode.settings,n=raw.encode.count,duration=n/fps;
  assert(raw.chapters[0]?.start===0&&raw.chapters.at(-1).end===n,'Incomplete chapter coverage');
  for(let i=1;i<raw.chapters.length;i++)assert.equal(raw.chapters[i-1].end,raw.chapters[i].start);
  const tags=join(raw.dir,'chapters.ffmeta');
  await writeFile(tags,metadata(raw),'utf8');
  await mkdir(dirname(target),{recursive:true});
  const temp=join(dirname(target),'.'+basename(target)+'.pending.mp4');
  const audio=raw.pcm?['-f','s16le','-ar','48000','-ac','2','-i',raw.pcm]:[];
  const amap=raw.pcm?['-map','1:a:0','-af','afade=t=in:st=0:d=0.03,afade=t=out:st='+(duration-.03)+':d=0.03',
    '-c:a','aac','-b:a','224k']:['-an'];
  // Annex B has no container timestamps. The encoder is checked for strictly
  // increasing presentation order above. At 90 kHz every supported rate has
  // an integral sample duration, even across thousands of chapter frames.
  const ticks=90000/fps;
  assert(Number.isInteger(ticks));
  const times='setts=pts=N*'+ticks+':dts=N*'+ticks+':duration='+ticks+':time_base=1/90000';
  await run('ffmpeg',['-nostdin','-y','-loglevel','error','-fflags','+genpts','-framerate',String(fps),'-f','h264','-i',raw.avc,
    ...audio,'-f','ffmetadata','-i',tags,'-map','0:v:0',...amap,'-map_metadata',raw.pcm?'2':'1',
    '-map_chapters',raw.pcm?'2':'1','-c:v','copy','-bsf:v',times,'-video_track_timescale','90000',
    '-movie_timescale','90000','-movflags','+faststart',temp]);
  const info=await probe(temp,decode);
  validateMedia(info,raw,decode);
  const digest=await hash(temp);
  await rename(temp,target);
  const record={...raw,file:target,sha256:digest,video:{duration,frames:n,fps,bytes:+info.format.size,
    width:raw.encode.settings.width,height:raw.encode.settings.height,decoded:decode}};
  info.format.filename=target;
  await writeFile(join(raw.dir,'ffprobe.json'),JSON.stringify(info,null,2),'utf8');
  await writeFile(join(raw.dir,'delivery.json'),JSON.stringify(record,null,2),'utf8');
  console.log('[capture]',basename(target),JSON.stringify(record.video),'render',Math.round(raw.elapsedMs/1000)+'s');
  return record;
}
export const readCapture=async key=>JSON.parse(await readFile(join(edit,key,'capture.json'),'utf8'));
export const readDelivery=async key=>JSON.parse(await readFile(join(edit,key,'delivery.json'),'utf8'));
