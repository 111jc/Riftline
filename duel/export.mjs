// An offline, frame-indexed render. Input cannot steal focus or move a mouse.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {writeFile,mkdir,mkdtemp,unlink,rmdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
const args=process.argv.slice(2),get=(k,d)=>args.includes('--'+k)?args[args.indexOf('--'+k)+1]:d;
const html=resolve(get('studio','duel-output/断层行动-观战台.html'));
const fps=Number(get('fps',60)),quality=Number(get('quality',3)),height=Number(get('height',1080)),width=Math.round(height*16/9);
const preview=args.includes('--preview');
if(![24,30,60].includes(fps)||![720,1080,1440,2160].includes(height)||!Number.isInteger(quality)||quality<0||quality>5)throw Error('无效导出设置');
const output=resolve(get('out','duel-output/断层行动-示范赛.mp4'));
const dir=resolve(get('proof','.duel-local/proof'));
const browser=await chromium.launch({channel:get('channel','msedge'),headless:true,args:['--disable-background-networking','--disable-renderer-backgrounding','--disable-background-timer-throttling','--mute-audio']});
let ff;
try{
 const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
 const fail=[];p.on('pageerror',e=>{fail.push(e);console.error(e.message.slice(0,350))});
 p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,320))});
 await p.addInitScript(()=>{for(const k of ['requestPointerLock','requestFullscreen','setPointerCapture'])Element.prototype[k]=()=>{throw Error('forbidden capture')}});
 await p.goto(pathToFileURL(html).href+'#export&q='+quality);
 await p.waitForFunction(()=>window.riftExport,null,{timeout:120000});
 const meta=await p.evaluate(()=>{const {total,gpu,size,rounds}=riftExport;return {total,gpu,size,rounds}});
 const count=Math.ceil(meta.total*fps);
 console.log(meta.gpu,meta.size,'→',width,height,count,'frames @',fps,'FPS');
 const frame=t=>p.evaluate(t=>{
   const image=riftExport.renderAt(t,1/60,true);
   if(![...riftExport.view.g.camera.position.toArray(),...riftExport.view.g.camera.quaternion.toArray()].every(Number.isFinite))throw Error('相机越界 '+t);
   if(!image||image.length<1000||riftExport.view.screen.r.getContext().isContextLost())throw Error('渲染失败 '+t);
   return image;
 },t).then(data=>Buffer.from(data,'base64'));
 if(preview){
  await mkdir(dir,{recursive:true});
  for(const [i,[start,live,finish]] of meta.rounds.entries()){
   for(const [k,t] of [live,live+(finish-live)*.69,finish-.066,finish+.35].entries()){
    await writeFile(join(dir,i+'-'+k+'.jpg'),await frame(t));
   }
  }
  console.log('preview',dir);
 }else{
  const temp=await mkdtemp(join(tmpdir(),'rift-render-')),pcm=join(temp,'stereo.raw');
  const sound=await p.evaluate(()=>riftExport.soundtrack());await writeFile(pcm,Buffer.from(sound,'base64'));
  console.log('stereo 48 kHz:',Buffer.from(sound,'base64').length/192000,'seconds');
  ff=spawn('ffmpeg',['-nostdin','-v','warning','-n','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0','-f','s16le','-ar','48000','-ac','2','-i',pcm,
   '-vf','scale=out_color_matrix=bt709:in_range=pc:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
   '-c:v','libx264','-preset','fast','-threads','5','-crf','16','-c:a','aac','-b:a','224k','-movflags','+faststart',output],
   {windowsHide:true,stdio:['pipe','ignore','pipe']});
  let err='';ff.stderr.on('data',b=>err=(err+b).slice(-1500));
  const done=once(ff,'close');ff.stdin.on('error',()=>{});
  const begin=performance.now();
  for(let j=0;j<count;j++){
   const data=await frame(j/fps);
   if(ff.exitCode!==null||ff.stdin.destroyed)throw Error(err);
   if(!ff.stdin.write(data))await once(ff.stdin,'drain');
   if(j%(fps*5)===0)console.log(j,count,((performance.now()-begin)/1000).toFixed(2)+'s');
  }
  ff.stdin.end();const [code]=await done;
  if(code!==0)throw Error(err);
  await unlink(pcm);await rmdir(temp);console.log('完成',output);
 }
 if(fail.length)throw fail[0];
}finally{if(ff&&!ff.stdin.destroyed)ff.stdin.end();await browser.close()}
