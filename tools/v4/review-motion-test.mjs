// Short, isolated build check for the second review page. --running only
// selects gait and guide tests when traversal authoring is still in progress.
import {chromium} from 'playwright-core';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {resolve,dirname,join} from 'node:path';
import assert from 'node:assert/strict';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const running=process.argv.includes('--running'),release=process.argv.includes('--release');
const path=join(root,'tests/v4-output/review');
const file=release?join(process.env.RIFTLINE_ASSET_ROOT||'D:/断层行动','V4实机验收/动作验收.html'):join(path,process.argv.includes('--check-ui')?'candidate-ui.html':'candidate.html');
const dir=join(path,running?'checked-running':release?'checked-release':'checked-candidate');
await mkdir(dir,{recursive:true});
const report={started:new Date().toISOString(),file,sha256:createHash('sha256').update(await readFile(file)).digest('hex'),
  running,checks:[],errors:[],shots:[],runs:[],heights:[],guideKeys:[]};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu']});
const page=await browser.newPage({viewport:{width:1280,height:800},offline:true});
const test=(ok,name)=>{assert(ok,name);report.checks.push(name);};
const settle=async()=>{await page.waitForFunction(()=>!v4Review.busy);await page.evaluate(()=>new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(()=>res(1)))));};
const click=async query=>{await page.click(query,{timeout:7000});await settle();};
const select=async (query,value)=>{await page.selectOption(query,String(value));await settle();};
const patch=async opts=>{await page.evaluate(o=>v4Review.configure(o),opts);await settle();};
const shot=async id=>{await settle();await page.screenshot({path:join(dir,id+'.png')});report.shots.push(id);};
page.on('pageerror',e=>report.errors.push(e.stack));
page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,300));});
try{
  await page.goto(pathToFileURL(file).href+'?actor=OP03&clip=Rifle_Run&weapon=43&phase=0.31&track=wrist',{timeout:120000});
  await page.evaluate(()=>v4Review.ready);
  test(await page.evaluate(()=>{
    const r=v4Review;
    return !r.state.playing&&r.model.rig.entry.id==='OP03'&&r.model.pose.name==='Rifle_Run'&&r.model.pose.phase===.31&&
      document.getElementById('follow').value==='wrist';
  }),'离线链接定位干员、动作、相位与手腕机位');
  await patch({actor:0,weapon:43,clip:'Run',phase:.18,playing:false});
  report.gpu=await page.evaluate(()=>v4Review.stats().gpu);
  test(await page.evaluate(()=>v4Review.model.pose.enhancedRun&&!v4Review.state.sourceMotion),'新版跑姿为默认');
  await click('#gauge');
  test(await page.evaluate(()=>v4Review.g.gauge.visible&&v4Review.g.camera.position.x>v4Review.model.root.position.x),'侧视机位与固定地面刻度');
  await click('#compareMotion');
  test(await page.evaluate(()=>v4Review.original.rig.lod===v4Review.model.rig.lod&&v4Review.original.pose.sourceMotion&&v4Review.model.pose.enhancedRun),'同模型双跑姿对照');
  report.soles=await page.evaluate(()=>v4Review.stats().soles);
  test([...report.soles.primary,...report.soles.reference].every(Number.isFinite),'读取两套姿态的左右鞋跟和前掌离地值');
  await shot('01-run-pair');
  await click('#sourceMotion');
  test(await page.evaluate(()=>v4Review.model.pose.sourceMotion&&!v4Review.original),'关闭并排后回到原轨');
  await click('#compare');
  const delta=()=>page.evaluate(()=>{
    const r=v4Review,a=r.model.rig.bones,b=r.original.rig.bones;
    let d=0;
    for(const key of Object.keys(a)){
      const x=a[key].matrixWorld.elements,y=b[key].matrixWorld.elements;
      for(let i=0;i<16;i++)d=Math.max(d,Math.abs(x[i]-y[i]));
    }
    return d;
  });
  report.sourceDelta=await delta();
  test(report.sourceDelta<1e-5,'原轨的高模和优化版骨骼同帧');
  await click('#naturalMotion');
  report.revisedDelta=await delta();
  test(report.revisedDelta<1e-5&&await page.evaluate(()=>v4Review.original.pose.enhancedRun&&v4Review.model.pose.enhancedRun),'新跑姿的高模和优化版骨骼同帧');
  await shot('02-lod-pair');
  await click('#runReference');
  const synced=async()=>page.waitForFunction(()=>!document.getElementById('artFrame').hidden&&
    document.getElementById('artFrame').dataset.index!==undefined,null,{timeout:6000});
  await synced();
  test(await page.evaluate(()=>document.getElementById('guideSelect').value==='L02'&&!v4Review.state.compare),'空手循环参考离线解码');
  const initial=await page.locator('#artFrame').getAttribute('data-index');
  await click('#offsetNext');
  test(initial!==await page.locator('#artFrame').getAttribute('data-index'),'循环动图可调相位');
  await shot('03-L02');
  await click('#armed');await synced();
  test(await page.evaluate(()=>document.getElementById('guideSelect').value==='L04'&&v4Review.state.clip==='Rifle_Run'),'持枪循环参考与对应跑姿');
  await click('#guideMatch');await synced();await shot('04-L04');
  await click('#syncLoop');
  test(await page.evaluate(()=>!document.getElementById('paper').hidden&&document.getElementById('artFrame').hidden),'原速独立循环');
  await click('#syncLoop');await synced();
  for(const key of ['B08','C10','D02','D03','D04','A04','A05','A06']){
    await select('#guideSelect',key);
    const size=await page.evaluate(async key=>{
      const photo=document.getElementById('paper');await photo.decode();
      if(photo.dataset.source!=='ref-'+key||!photo.src.startsWith('data:image/png;'))throw Error('missing sheet '+key);
      return [key,photo.naturalWidth,photo.naturalHeight];
    },key);
    report.guideKeys.push(size);
    if(key==='C10'||key==='A04'||key==='A05'){
      await click('#guideMatch');
      await shot('plate-'+key);
    }
  }
  await click('#closeSheet');
  await select('#follow','auto');
  report.runs=await page.evaluate(async()=>{
    const r=v4Review,rows=[];
    for(const a of r.actions.filter(a=>/^(Rifle_)?Run/.test(a.name))){
      await r.configure({clip:a.name,compareMotion:true,phase:.45});
      const max=(x,y)=>Math.max(...x.elements.map((e,i)=>Math.abs(e-y.elements[i])));
      let d=0;
      for(const key of Object.keys(r.model.rig.bones)){
        d=Math.max(d,max(r.model.rig.bones[key].matrixWorld,r.original.rig.bones[key].matrixWorld));
      }
      const p=r.model.root.position,q=r.original.root.position;
      rows.push({clip:a.name,delta:d,roots:p.distanceTo(q),dx:p.x-r.g.origin.x,dz:p.z-r.g.origin.z,
        expectedX:a.dx*.45,expectedZ:a.dz*.45,enhanced:r.model.pose.enhancedRun,source:r.original.pose.sourceMotion});
    }
    return rows;
  });
  test(report.runs.length===8&&report.runs.every(r=>r.delta>1e-4&&r.enhanced&&r.source&&r.roots===0&&Math.abs(r.dx-r.expectedX)+Math.abs(r.dz-r.expectedZ)<1e-6),'空手与持枪四向跑步新旧姿势不同且共用步幅');
  if(!running){
    await patch({clip:'Climb',playing:false,phase:.42,compare:false,compareMotion:false});
    for(const h of [.72,1.42,1.76]){
      await select('#climbHeight',h);
      const obj=await page.evaluate(()=>{
        const r=v4Review,stage=r.g.fixtures.Climb,stats=stage.userData;
        r.frame({phase:1});const y=r.model.root.position.y-r.g.origin.y;
        r.frame({phase:.42});
        return {height:r.state.climbHeight,stage:stats.height,pose:r.model.pose.climbHeight,y};
      });
      report.heights.push(obj);
      test([obj.stage,obj.height,obj.pose,obj.y].every(n=>Math.abs(n-h)<1e-4),'训练道具与攀爬落点高度匹配 '+h);
    }
    await click('#climbReference');await click('#guideMatch');await shot('05-D04');
    await patch({clip:'Vault',phase:.48,playing:false});
    await click('#climbReference');await click('#guideMatch');await shot('06-D02');
    test(await page.evaluate(()=>v4Review.g.fixtures.Vault.visible&&!v4Review.g.fixtures.Climb.visible&&document.getElementById('guideSelect').value==='D02'),'翻越矮墙参考与训练道具');
  }
  await patch({clean:true,clip:'Rifle_Ready',width:800,height:512});
  test(await page.evaluate(()=>{
    const r=v4Review;
    r.frame({phase:.28,sourceMotion:true});
    const old=r.model.pose.sourceMotion;
    r.frame({phase:.28,sourceMotion:false});
    return old&&!r.model.pose.sourceMotion;
  }),'手动模式下放枪片段也可切换原轨');
  test(await page.evaluate(()=>v4Review.screen.r.getContext().getError()===0&&!localStorage.length),'无 WebGL 错误及存档写入');
  assert.equal(report.errors.length,0);report.ok=true;
}catch(error){
  report.ok=false;report.failure=error.stack;process.exitCode=1;
  await page.screenshot({path:join(dir,'failure.png'),timeout:7000}).catch(()=>{});
  console.error(error);
}finally{
  await browser.close();report.finished=new Date().toISOString();
  await writeFile(join(dir,'result.json'),JSON.stringify(report,null,2));
  console.log(report.checks.length,report.ok,report.errors,dir);
}
