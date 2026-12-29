// Capture the December 29 14:48 inspection build and its successor through
// identical world-space cameras, then join the lossless PNGs side by side.
// --take=before --probe  /  --take=before  /  --take=after  /  --take=assemble
import {readFile,writeFile,mkdir,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {strict as assert} from 'node:assert';
import {args,base,edit,verify,output,openPage,url,hash,digestJSON,run,finalize} from './v4-record-core.mjs';

const take=String(args.take||'before'),test=!!args.probe;
assert(['before','after','assemble','plan'].includes(take));
const backup=join(base,'回退','动作验收-试玩01.html');
const sourceFirst=process.env.RIFTLINE_V4_INITIAL||((await stat(backup).catch(()=>null))?backup:join(edit,'v4-first-review-1448.html'));
const firstSHA='7f581270645ddcca1a2b8f51f9d2879f96da596e04a514065a1acef280362b06';
const source=take==='before'?sourceFirst:resolve(args.source||join(base,'动作验收-V4.html'));
const folder=join(edit,test?'revision-probe':'revision-frames');
const fps=30,width=960,height=1080,quality=4;
const cfg={fps,width,height,quality};
const actor={id:'M01',name:'凌川',role:'蓝灰突击',index:0};
const moves={
  Run:['空手奔跑',.72,false],Rifle_Run:['持枪奔跑',.76,true],
  Vault:['翻越矮栏',1.06,false],Climb:['攀上木箱',1.32,false],
  Rifle_Ready:['举枪与回收',3.2,true],Reload:['换弹',2.35,true],Switch:['切枪',.76,true]
};
const target=(azimuth,elevation,distance,x,y,z)=>({azimuth,elevation,distance,target:[x,y,z]});
const right=target(90,3,4.47,0,.94,-.04);
const oblique=target(-44,4,4.41,0,.94,-.1);
const close=target(90,3.5,1.91,.12,.255,-.224);
const arm=target(-79,7,2.26,0,1.31,-.215);
const leftSide=target(-88,4,4.44,0,.94,-.08);
const rows=[
  ['Run','右侧全身',right,1,0,3],
  ['Run','斜前全身',oblique,.75,0,2],
  ['Run','摆臂与袖口',target(73,6,2.46,.06,1.25,-.052),.45,0,2],
  ['Run','右靴落地',close,.15,.33,.88,'sole'],
  ['Run','高速状态',right,.4,0,.86,'physical'],
  ['Rifle_Run','左侧全身',leftSide,1,0,3],
  ['Rifle_Run','斜前全身',oblique,.75,0,2],
  ['Rifle_Run','支撑臂特写',arm,.48,0,2],
  ['Rifle_Run','右靴落地',close,.15,.33,.88,'sole'],
  ['Rifle_Run','高速状态',leftSide,.4,0,.86,'physical'],
  ['Vault','侧面跨越',target(-99,6,5.53,0,1.25,-.83),.55,0,1,'static'],
  ['Vault','斜前跨越',target(54,14,5.9,0,1.24,-.83),.55,0,1,'static'],
  ['Vault','落地慢镜',target(-82,5,3.56,0,.81,-1.43),.19,.53,1,'static'],
  ['Climb','侧后撑台',target(105,9,6.77,0,1.64,-.7),.56,0,1,'static'],
  ['Climb','斜前登台',target(-56,21,6.91,0,1.67,-.79),.56,0,1,'static'],
  ['Climb','踏上箱沿',target(94,7,3.88,0,1.75,-.81),.2,.31,.87,'static'],
  ['Rifle_Ready','全身联动',target(-63,4,4.39,0,.94,-.15),1,0,1,'upper'],
  ['Rifle_Ready','头颈与锁骨',target(47,8,2.46,.04,1.26,-.19),.56,.49,1,'upper'],
  ['Reload','肩背至髋部',target(-66,7,2.68,.03,1.21,-.20),.8,0,1,'upper'],
  ['Switch','手枪至步枪',target(-49,6,2.72,.04,1.19,-.22),.42,0,1,'upper'],
  ['Switch','步枪至手枪',target(61,5,4.28,.02,.97,-.21),.42,0,1,'upper']
];
let cursor=0;
const cuts=rows.map(([clip,view,camera,speed,from,to,mode='tracking'],i)=>{
  const [label,original,armed]=moves[clip];
  const seconds=(to-from)*(mode==='physical'?1:original)/speed;
  const count=test?+(args.sample||7):Math.round(fps*seconds);
  const start=cursor;cursor+=count;
  const weapon=view==='步枪至手枪'?93:43;
  const switchFrom=clip==='Switch'?(weapon===43?93:43):-1;
  return {id:i+1,clip,label,view,title:label+' · '+view,mode,camera,speed,from,to,original,armed,start,count,weapon,switchFrom};
});
const signature=digestJSON({cfg,cuts});
const pad=n=>String(n).padStart(5,'0');
const png=(dir,index)=>join(dir,pad(index)+'.png');
const load=async version=>JSON.parse(await readFile(join(folder,version,'frames.json'),'utf8'));

async function sampleVersion({cfg,cuts,take,reference,until}){
  const r=window.v4Review;
  await r.ready;
  const {fps,width,height,quality}=cfg;
  const writing=[];
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const c=canvas.getContext('2d',{alpha:false});
  const frames=[],old=take==='before';
  const rad=x=>x*Math.PI/180,arr=v=>v.toArray().map(x=>+x.toFixed(7));
  let heel=[],fore=[],boot,v;
  function prepareSoles(){
    boot=r.model.rig.body.getObjectByName('Boots');
    if(!boot?.isSkinnedMesh)throw Error('No animated Boots surface');
    v=r.model.root.position.clone();heel=[];fore=[];
    const pos=boot.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      // Rest coordinates are in V4 metres. Negative X is the right boot,
      // with toe pointing toward positive Z. Never infer a contact from a
      // joint height or re-use the original LOD vertex indices.
      if(pos.getX(i)>=0||pos.getY(i)>.025)continue;
      if(pos.getZ(i)<-.027)heel.push(i);
      if(pos.getZ(i)>.1)fore.push(i);
    }
    if(Math.min(heel.length,fore.length)<10)throw Error('Insufficient sole samples');
  }
  function sole(group){
    let distance=Infinity;
    for(const k of group){
      boot.getVertexPosition(k,v).applyMatrix4(boot.matrixWorld);
      distance=Math.min(distance,v.y-r.g.origin.y);
    }
    return +(distance*1000).toFixed(2);
  }
  const accent=old?'#b9d3de':'#ffbc79';
  const font='Bahnschrift, "Microsoft YaHei UI", sans-serif';
  const print=(x,y,content,size,weight=600,color='#f8fbff',align='left')=>{
    c.fillStyle=color;c.font=weight+' '+size+'px '+font;c.textAlign=align;c.textBaseline='middle';
    c.fillText(content,x,y);
  };
  function mark(s,meta,t){
    const {phase}=meta;
    c.fillStyle='#0b1720';c.fillRect(0,0,width,82);c.fillRect(0,996,width,84);
    c.fillStyle=accent;c.fillRect(0,0,width,4);
    c.fillStyle='#30404a';c.fillRect(width-1,0,1,height);
    print(37,45,old?'试玩版 01':'动作修正版',30,700,accent);
    print(width-39,45,s.title,28,600,'#f5f9fb','right');
    const slow=s.mode==='sole';
    const label=s.mode==='physical'?'高速状态  7.9 m/s':slow?'右靴底  /  '+s.speed.toFixed(2)+'×':s.clip==='Climb'?'木箱  1.42 m':
      s.clip==='Vault'?'路障  0.91 m':!s.armed?'M01  /  空手':meta.weaponId===93?'M01  /  G17-F':'M01  /  M4-R';
    const val=n=>(n>=-.049&&n<.05?'0.0':n.toFixed(1))+' mm';
    const middle=slow?'后跟  '+val(meta.heel)+'     前掌  '+val(meta.fore):'实机编排    /    '+s.speed.toFixed(2)+'×';
    print(36,1038,label,23,500,'#d9e7eb');
    print(width/2,1039,middle,25,600,'#f7fafb','center');
    print(width-38,1039,(s.mode==='physical'?'时间  '+meta.elapsed.toFixed(3)+' s':'相位  '+(phase*100).toFixed(1)+'%'),24,600,accent,'right');
    c.fillStyle=accent;c.fillRect(0,993,width*t,3);
  }
  for(const s of cuts){
    await r.configure({actor:0,weapon:s.weapon,switchFrom:s.switchFrom,parts:null,skin:0,lod:'near',clip:s.clip,armed:s.armed,
      sourceMotion:false,climbHeight:1.42,clean:true,compare:false,skeleton:false,stationary:false,
      width,height,quality,map:4,phase:0});
    if(!boot)prepareSoles();
    const selected=r.actions.find(a=>a.name===s.clip);
    if(!selected)throw Error('Missing recording action '+s.clip);
    const physical=s.mode==='physical',staticFocus=s.mode==='static'||s.mode==='sole';
    const root=r.model.root;
    const originalUpdate=r.model.update;
    let drive;
    if(physical){
      r.model.resetGait();
      // Drive the very same actor.update as the follower. This is a controlled
      // velocity pass on the inspection field, not live input or a game score.
      r.model.update=()=>originalUpdate(drive.dt,drive.state);
    }
    console.log('[capture] '+take+' '+s.id+'/'+cuts.length+' '+s.title);
    try{
      for(let i=0;i<s.count;i++){
        if(until&&Date.now()>=until)throw Error('Allocated GPU window ended. Resume with --resume.');
        const t=i/(s.count-1),portion=s.from+(s.to-s.from)*t,index=s.start+i;
        let cycle=Math.floor(portion),phase=portion-cycle;
        if(phase===0&&i===s.count-1){cycle--;phase=1}
        const elapsed=physical?portion:(portion-s.from)*s.original;
        const speed=7.9,dt=physical?(s.to-s.from)/(s.count-1):0;
        const route=physical?[0,0,(.5-t)*(s.to-s.from)*speed]:[0,0,s.mode==='tracking'?s.to*1.155:s.mode==='sole'?1.155:0];
        if(physical)drive={dt,state:{time:elapsed,armed:s.armed,melee:-1,weaponId:43,physical:true,airborne:false,
          speed:1,sprinting:true,sprint:1,travel:speed*dt,forward:1,strafe:0,yaw:0,aimPitch:0,groundAt:(x,z,y)=>r.g.field.floor(x,z,y,.002)}};
        const lens=s.camera;
        const opt={azimuth:rad(lens.azimuth),elevation:rad(lens.elevation),distance:lens.distance,fov:36,
          phase,cycle,offset:route,clock:index/fps,stationary:physical,track:'auto',target:[...lens.target],
          sourceMotion:false,climbHeight:1.42};
        let field=r.frame(opt);
        const origin=r.g.origin;
        const center=staticFocus?lens.target.map((x,j)=>x+origin.getComponent(j)):
          lens.target.map((x,j)=>x+root.position.getComponent(j));
        const look=reference?.[index]?.center||center;
        const local=look.map((x,j)=>x-root.position.getComponent(j));
        if(local.some((x,j)=>Math.abs(x-opt.target[j])>.000001)){
          if(physical)throw Error('Inconsistent world origin for physical run');
          opt.target=local;field=r.frame(opt);
        }
        if(field.width!==width||field.height!==height)throw Error('Unexpected pixel size');
        c.drawImage(field,0,0);
        const camera=r.g.camera,b=r.model.rig.bones,pose=r.model.pose;
        const bank=key=>arr(b[key].getWorldPosition(v).sub(root.position));
        const plant=!!(s.mode==='sole'||physical);
        const np=sample=>sample.map(x=>+x.toFixed(7));
        const item={frame:index,clip:pose.name,phase:+pose.phase.toFixed(7),elapsed,mode:s.mode,
          center:np(look),origin:arr(origin),root:arr(root.position),camera:arr(camera.position),q:arr(camera.quaternion),
          heel:plant?sole(heel):null,fore:plant?sole(fore):null,boot:bank('Foot.R'),toe:bank('Toe.R'),
          hips:bank('Hips'),chest:bank('Chest'),neck:bank('Neck'),clavicle:bank('Clavicle.L'),head:bank('Head'),
          elbow:bank('Forearm.L'),wrist:bank('Hand.L'),weapon:!!r.model.rig.gun?.visible,weaponId:r.model.root.userData.weapon};
        if(s.mode==='upper'){
          item.rotations=Object.fromEntries(['Hips','Spine','Chest','Neck','Head','Clavicle.R','Clavicle.L','UpperArm.L','Forearm.L'].map(k=>[k,arr(b[k].quaternion)]));
        }
        const oldFrame=reference?.[index];
        if(!physical&&Math.abs(item.phase-phase)>.00001)throw Error('Phase drift '+index);
        if(item.weapon!==s.armed||!pose.name.endsWith(s.clip))throw Error('Wrong state '+JSON.stringify(item));
        if(s.clip==='Switch'&&item.weaponId!==(phase<.46?s.switchFrom:s.weapon))throw Error('Wrong switch at '+index);
        if(oldFrame){
          const error=(a,b)=>Math.max(...a.map((x,j)=>Math.abs(x-b[j])));
          item.cameraError=Math.max(error(item.camera,oldFrame.camera),error(item.q,oldFrame.q));
          item.timingError=physical?Math.abs(item.elapsed-oldFrame.elapsed):Math.abs(item.phase-oldFrame.phase);
          if(item.cameraError>.00001||item.timingError>.00001||error(item.origin,oldFrame.origin)>.00001){
            throw Error('Camera or timing no longer matches at '+index+' '+JSON.stringify(item));
          }
        }
        mark(s,item,t);
        frames.push(item);
        const png=canvas.toDataURL('image/png');
        if(png.length<4096)throw Error('Missing rendered pixels');
        writing.push(window.__writeMatchedPNG(index,png.slice(png.indexOf(',')+1)));
        if(writing.length>=3)await writing.shift();
      }
      await Promise.all(writing.splice(0));
      await window.__matchedShot(s.id,frames.slice(-s.count));
    }finally{r.model.update=originalUpdate}
  }
  await Promise.all(writing);
  return {frames,heelSamples:heel.length,foreSamples:fore.length,gpu:r.stats().gpu,
    origin:arr(r.g.origin),userAgent:navigator.userAgent};
}

async function capture(){
  const sourceHash=await hash(source);
  if(take==='before')assert.equal(sourceHash,firstSHA,'The 14:48 reference build has changed');
  else assert.notEqual(sourceHash,firstSHA,'Wait for a revised page');
  const ref=take==='after'?await load('before'):null;
  if(ref)assert(ref.sourceHash===firstSHA&&ref.signature===signature,'Re-record the reference with matching cameras');
  const dir=join(folder,take);await mkdir(dir,{recursive:true});
  const partialPath=join(dir,'partial.json');
  const previous=args.resume?await readFile(partialPath,'utf8').then(JSON.parse).catch(()=>null):null;
  if(previous)assert(previous.signature===signature&&previous.sourceHash===sourceHash,'Stale capture checkpoint');
  const digests=previous?.digests||[],finished=previous?.frames||[];
  const requested=finished.length===cursor?cuts:cuts.filter(c=>c.start>=finished.length);
  if(finished.length===cursor){finished.length=0;digests.length=0}
  assert.equal(requested[0].start,finished.length);
  const until=args.until?Date.parse(args.until):0;
  if(args.until)assert(Number.isFinite(until)&&until>Date.now(),'The recording window has already ended');
  const {page,browser,errors}=await openPage(cfg);
  const start=performance.now();
  try{
    await page.addInitScript(()=>{let s=13579;Math.random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)});
    await page.exposeFunction('__matchedShot',async(id,batch)=>{
      assert.equal(batch[0].frame,finished.length);
      finished.push(...batch);
      assert.equal(finished.length,digests.length);
      await writeFile(partialPath,JSON.stringify({id,sourceHash,signature,digests,frames:finished}),'utf8');
      console.log('[frames]',finished.length+'/'+cursor,Math.round((performance.now()-start)/1000)+'s');
    });
    await page.exposeFunction('__writeMatchedPNG',async(index,b64)=>{
      assert.equal(index,digests.length);
      const file=png(dir,index),data=Buffer.from(b64,'base64');
      digests.push(createHash('sha256').update(data).digest('hex'));
      await writeFile(file,data);
    });
    await page.goto(url(source,{manual:1}));
    await page.waitForFunction(()=>!!window.v4Review?.ready,null,{polling:100});
    const data=await page.evaluate(sampleVersion,{cfg,cuts:requested,take,reference:ref?.frames,until});
    assert.deepEqual(errors,[]);
    assert.equal(cursor,finished.length);
    data.frames=finished;
    assert.equal(cursor,digests.length);
    const out={source,sourceHash,take,signature,test,elapsedMs:Math.round(performance.now()-start),
      ...data,cfg,cuts,digests};
    await writeFile(join(dir,'frames.json'),JSON.stringify(out,null,2),'utf8');
    console.log('[capture]',take,cursor,'frames',out.elapsedMs,'ms',out.gpu,'boot',out.heelSamples,out.foreSamples);
  }finally{await browser.close()}
}
if(take==='plan')console.log(JSON.stringify({cfg,cuts,signature,cursor},null,2));
else if(take!=='assemble')await capture();

async function confirmSource(raw){
  assert.equal(raw.signature,signature,'The camera plan changed. Capture both versions with one plan.');
  assert.equal(raw.frames.length,cursor);
  assert.equal(raw.digests.length,cursor);
  for(const [index,expected] of raw.digests.entries()){
    assert.equal(await hash(png(join(folder,raw.take),index)),expected,'Frame changed at '+index);
  }
}
const files={
  before:['revision-first','试玩版 01 · 动作实拍','动作修正/试玩版01-动作实拍.mp4'],
  after:['revision-new','修正版 · 动作实拍','动作修正/修正版-动作实拍.mp4'],
  split:['revision','跑步、攀跨与持枪 · 修正前后','06-动作修正前后对照.mp4']
};
async function packageMovie(mode,one,two){
  const [key,title,name]=files[mode],id=test?'check-'+key:key;
  const dir=join(edit,id);
  const split=mode==='split',versions=split?[one,two]:mode==='before'?[one]:[two];
  const ref=versions.at(-1);
  await mkdir(dir,{recursive:true});
  const clip=join(dir,'video.h264');
  const meta=cuts.map(c=>({title:c.title,start:c.start,end:c.start+c.count,actor:actor.id,weapon:c.armed?c.weapon:null,clip:c.clip}));
  const layers=versions.flatMap(r=>['-framerate',String(fps),'-start_number','0','-threads','2','-i',join(folder,r.take,'%05d.png')]);
  const csp='scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p';
  const filter=split?['-filter_complex_threads','2','-filter_complex','[0:v][1:v]hstack=inputs=2:shortest=1,'+csp+'[pair]','-map','[pair]']:
    ['-filter_threads','2','-vf',csp];
  const start=performance.now();
  await run('ffmpeg',['-nostdin','-loglevel','error','-xerror','-y',...layers,...filter,
    '-frames:v',String(cursor),'-an','-c:v','libx264','-preset','medium','-crf','14','-bf','0',
    '-threads','3','-profile:v','high','-colorspace','bt709','-color_primaries','bt709',
    '-color_trc','iec61966-2-1','-g','60','-force_key_frames','expr:'+cuts.map(s=>'eq(n,'+s.start+')').join('+'),
    '-f','h264',clip]);
  const flags=await run('ffprobe',['-v','error','-select_streams','v:0','-show_entries','packet=flags','-of','csv=p=0',clip]);
  const packets=flags.trim().split(/\r?\n/);
  assert.equal(packets.length,cursor);
  const keyframes=packets.flatMap((row,i)=>row.includes('K')?[i]:[]);
  const encode={count:cursor,bytes:(await stat(clip)).size,keyframes,settings:{codec:'H.264 High',framerate:fps,width:width*versions.length,height}};

  const shots=cuts.map(c=>({...c,actor,number:c.id,
    gunName:c.clip==='Switch'?(c.weapon===43?'G17-F → M4-R':'M4-R → G17-F'):'M4-R',skin:0,
    action:{name:c.clip,label:c.title,armed:c.armed,melee:-1,kind:c.mode==='physical'?'driven':
      ['Climb','Vault'].includes(c.clip)?'added':['Switch','Reload'].includes(c.clip)?'procedural':'source'},
    cycles:c.mode==='physical'?null:c.to-c.from}));
  const observations=cuts.map(c=>({index:c.id-1,actor:actor.id,clip:c.clip,requested:c.count,frames:c.count,
    shotStart:c.start,weapon:c.weapon,parts:[0,0,0,0,0],mesh:{}}));
  const a={avc:clip,pcm:null,dir,encode,elapsedMs:Math.round(performance.now()-start)+versions.reduce((s,x)=>s+x.elapsedMs,0),
    key,title,test,revision:mode,method:'验收页实机编排 · 零号船坞 · 同相位及高速状态对比 · 无声',
    chapters:meta,shots,observations,source:ref.source,sourceHash:ref.sourceHash,
    sourceVersions:versions.map(r=>({name:r.take,sha256:r.sourceHash,frameSet:digestJSON(r.digests)})),
    config:cfg,gpu:ref.gpu,userAgent:ref.userAgent};
  await writeFile(join(dir,'capture.json'),JSON.stringify(a,null,2),'utf8');
  return finalize(a,test?join(verify,id+'.mp4'):join(output,name));
}
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
function reportVersion(raw){
  const summaries=[];
  for(const c of cuts){
    const samples=raw.frames.slice(c.start,c.start+c.count);
    const foot=samples.filter(f=>f.heel!=null&&f.fore!=null);
    const report={id:c.id,action:c.clip,title:c.title,start:c.start,end:c.start+c.count,frames:c.count};
    if(foot.length){
      const plant=foot.find(f=>Math.min(f.heel,f.fore)<=2);
      report.firstSampleWithin2mm=plant?{frame:plant.frame,phase:plant.phase,heel:plant.heel,fore:plant.fore}:null;
      report.minHeel=Math.min(...foot.map(f=>f.heel));
      report.minFore=Math.min(...foot.map(f=>f.fore));
    }
    if(c.mode==='upper'){
      const joints=Object.keys(samples[0].rotations);
      report.joints=Object.fromEntries(joints.map(name=>{
        const initial=samples[0].rotations[name];
        const angles=samples.map(f=>{
          const q=f.rotations[name],dot=initial.reduce((sum,x,i)=>sum+x*q[i],0);
          return 360/Math.PI*Math.acos(Math.min(1,Math.abs(dot)));
        });
        return [name,{maxLocalTurnDegrees:+Math.max(...angles).toFixed(3)}];
      }));
      for(const key of ['head','neck','clavicle','chest','hips']){
        report.joints[key]={maxShiftMM:+(1000*Math.max(...samples.map(f=>distance(f[key],samples[0][key])))).toFixed(2)};
      }
    }
    summaries.push(report);
  }
  return {take:raw.take,sourceSHA256:raw.sourceHash,heelVertices:raw.heelSamples,forefootVertices:raw.foreSamples,
    recordedSHA256:digestJSON(raw.digests),summaries};
}

async function reportPair(one,two){
  const dest=test?join(verify,'revision-data'):join(output,'动作修正');
  await mkdir(dest,{recursive:true});
  const matched={
    dimensions:[width*2,height],fov:36,fps,quality,frames:cursor,
    maxCameraError:Math.max(...two.frames.map(f=>f.cameraError)),
    maxTimingError:Math.max(...two.frames.map(f=>f.timingError)),
    first:reportVersion(one),second:reportVersion(two)
  };
  matched.deltas=cuts.map(c=>{
    const joints=['boot','toe','hips','chest','neck','head','elbow','wrist'];
    const result={id:c.id,title:c.title,largestJointShiftMM:0,joints:{}};
    for(const name of joints){
      let maximum=0,squared=0;
      for(let i=c.start;i<c.start+c.count;i++){
        const d=1000*distance(one.frames[i][name],two.frames[i][name]);
        maximum=Math.max(maximum,d);squared+=d*d;
      }
      result.joints[name]={peakMM:+maximum.toFixed(2),rmsMM:+Math.sqrt(squared/c.count).toFixed(2)};
      result.largestJointShiftMM=Math.max(result.largestJointShiftMM,result.joints[name].peakMM);
    }
    return result;
  });
  await writeFile(join(dest,'测量摘要.json'),JSON.stringify(matched,null,2),'utf8');
  const csv=[['自零起帧号','章节','动作','镜头','时刻秒','旧相位','新相位','旧后跟mm','旧前掌mm','新后跟mm','新前掌mm','相机位置及四元数最大分量误差']];
  const body=[['自零起帧号','版本','动作','章节','归一相位','头部X','头部Y','头部Z','颈部X','颈部Y','颈部Z','左锁骨X','左锁骨Y','左锁骨Z',
    '胸部X','胸部Y','胸部Z','髋部X','髋部Y','髋部Z','左肘X','左肘Y','左肘Z']];
  for(const c of cuts){
    for(let i=c.start;i<c.start+c.count;i++){
      const left=one.frames[i],right=two.frames[i];
      csv.push([i,c.id,c.clip,c.view,(i/fps).toFixed(5),left.phase,right.phase,left.heel??'',left.fore??'',right.heel??'',right.fore??'',right.cameraError]);
      if(c.mode==='upper')for(const [version,f] of [['试玩版01',left],['修正版',right]]){
        body.push([i,version,c.clip,c.id,f.phase,...f.head,...f.neck,...f.clavicle,...f.chest,...f.hips,...f.elbow]);
      }
    }
  }
  const write=(filename,rows)=>writeFile(join(dest,filename),'\ufeff'+rows.map(r=>r.join(',')).join('\r\n')+'\r\n','utf8');
  await write('逐帧相位与靴底.csv',csv);await write('头颈肩髋轨迹.csv',body);
  const lines=[
    '# 动作修正对照',
    '',
    '[同屏播放](../06-动作修正前后对照.mp4)',
    '',
    '## 取景和时间',
    '',
    '使用两版离线验收页的实机编排模式。左侧取自 2026 年 12 月 29 日 14 时 48 分保存的首轮验收构建，右侧取自修正后的验收构建。两侧均为 M01 原装、同一零号船坞位置、近景模型、极致画质。相机垂直视角 36 度，单侧 960 × 1080 像素。两组画面先以无损 PNG 采集，再分别压制独立片和并排片。',
    '',
    '共 '+cuts.length+' 章，'+cursor+' 帧。常规片段按相同归一相位比较。标有「高速状态」的片段直接传递 7.9 m/s 的前向移动状态及实际步长，按经过时间比较，允许两版步频不同。两者均由脚本指定相机，不计作实际玩家对战样本。木箱高度固定为 1.42 m，路障固定为 0.91 m。',
    '',
    '在记录精度内，相机位置与旋转四元数各分量最大差值为 '+matched.maxCameraError+'。同步相位或经过时间最大差值为 '+matched.maxTimingError+'。两版源页面及原始帧组 SHA256 摘要见[测量摘要](测量摘要.json)。',
    '',
    '## 量测方式',
    '',
    '- [逐帧相位与靴底](逐帧相位与靴底.csv) 记录同一右靴的两组实际蒙皮表面顶点。以绑定姿态下 X 小于 0、Y 不高于 25 mm 的靴底为范围，取 Z 小于 −27 mm 的后跟区和 Z 大于 100 mm 的前掌区。每帧计算各区顶点相对地面的最小高度，单位为毫米。空白表示该镜头未测足底。',
    '- [头颈肩髋轨迹](头颈肩髋轨迹.csv) 中，坐标相对角色根节点，单位为米。测量摘要中的位移为各关节相对片段起点的最大位置变化，转角为局部旋转相对起点的最大夹角。',
    '- 测量摘要的 deltas 比较两版在对应帧中脚踝、脚趾、髋、胸、颈、头、左肘、左腕相对角色原点的位置。peakMM 为最大距离，rmsMM 为全段距离的均方根，单位均为毫米。差值大小不能作为动作质量评分。',
    '- 小间隙和关节变化只能描述动作的部分特征。量测不推断真人姿态是否自然，也不能排除未采样区域的服装穿插。',
    '',
    '## 章节',
    '',
    '|编号|开始时间（秒）|动作|观察角度|播放倍率|',
    '|---:|---:|---|---|---:|',
    ...cuts.map(c=>'|'+c.id+'|'+(c.start/fps).toFixed(3)+'|'+c.label+'|'+c.view+'|'+c.speed+'×|'),''
  ];
  await writeFile(join(dest,'说明.md'),lines.join('\n'),'utf8');
}
async function assemble(){
  const mode=args.mode||'all';
  assert(['all','before','after','split'].includes(mode));
  const one=await load('before'),two=mode==='before'?null:await load('after');
  await confirmSource(one);if(two)await confirmSource(two);
  if(mode==='before'||mode==='all')await packageMovie('before',one,two);
  if(mode==='after'||mode==='all')await packageMovie('after',one,two);
  if(mode==='split'||mode==='all'){
    await packageMovie('split',one,two);await reportPair(one,two);
  }
}
if(take==='assemble')await assemble();
