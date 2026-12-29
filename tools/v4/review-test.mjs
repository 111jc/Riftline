// End-to-end offline Chromium checks. No game save is read or modified.
// --fast selects the local preview. --full renders every weapon and clip,
// exercises the public tour control, and checks all 8 live game fields.
import {chromium} from 'playwright-core';
import {readFile,writeFile,stat,mkdir} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {weapons} from '../../src/gun-data.js';
import {V4_ACTIONS} from '../../src/v4/motion-actions.js';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const fast=process.argv.includes('--fast'),full=process.argv.includes('--full'),staging=process.argv.includes('--staging');
const assetRoot=process.env.RIFTLINE_ASSET_ROOT||'D:/断层行动';
const temp=join(root,'tests/v4-output/review');
const file=fast?join(temp,'preview.html'):staging?join(temp,'candidate.html'):join(assetRoot,'V4实机验收/动作验收.html');
const dir=join(temp,fast?'preview-test':staging?'candidate-test':full?'full-test':'release-test');
await mkdir(dir,{recursive:true});
const report={file,bytes:(await stat(file)).size,sha256:createHash('sha256').update(await readFile(file)).digest('hex'),
  started:new Date().toISOString(),fast,full,errors:[],network:[],checks:[],shots:[],viewports:[],warnings:[]};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--disable-background-timer-throttling']});
report.browser=browser.version();
const page=await browser.newPage({viewport:{width:1440,height:900},offline:true});
const ev=fn=>page.evaluate(fn);
const settle=async()=>{await page.waitForFunction(()=>!window.v4Review.busy);await ev(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));};
const shot=async name=>{
  await settle();
  await page.screenshot({path:join(dir,name+'.png'),timeout:30000});
  report.shots.push(name+'.png');
};
const check=(test,description)=>{
  assert(test,description);
  report.checks.push(description);
  console.log('✓',description);
};
const click=async selector=>{await page.click(selector);await settle();};
const press=async key=>{await page.keyboard.press(key);await settle();};
const select=async (id,value)=>{await page.selectOption('#'+id,String(value));await settle();};
const state=()=>ev(()=>v4Review.state);
const configure=async opts=>{await page.evaluate(o=>v4Review.configure(o),opts);await settle();};
page.on('pageerror',e=>report.errors.push(e.stack||e.message));
page.on('request',request=>{const url=request.url();if(/^https?:/i.test(url))report.network.push(url.slice(0,240));});
page.on('console',m=>{
  const msg=m.text().slice(0,420);
  if(m.type()==='error'){console.log('console',msg);report.errors.push(msg);}
  if(m.type()==='warning'&&!msg.includes('ReadPixels')&&report.warnings.length<18)report.warnings.push(msg);
});
try{
  await page.goto(pathToFileURL(file).href,{timeout:120000});
  await ev(()=>window.v4Review.ready);
  await settle();
  report.start=await ev(()=>v4Review.stats());
  check(report.start.current.body>50000&&report.start.current.weapon>100,'离线网页载入近景角色和游戏枪械');
  check(await ev(()=>v4Review.g.field.root.children.length>8&&v4Review.g.scene.children.includes(v4Review.g.field.root)),'实际游戏场景与地图网格存在');
  report.totals=await ev(()=>({
    outfits:document.querySelectorAll('[data-actor]').length,actions:document.querySelectorAll('[data-clip]').length,
    source:v4Review.model.rig.animations.map(a=>a.name),guns:document.querySelectorAll('[data-gun]').length,
    art:document.querySelectorAll('script[id^="ref-"]').length
  }));
  check(report.totals.outfits===15&&report.totals.actions===V4_ACTIONS.length&&report.totals.guns===weapons.length,'实际按钮覆盖 15 套外观、所有动作和全部远程武器');
  const expected=V4_ACTIONS.filter(a=>a.kind==='source'||a.kind==='check').map(a=>a.name).sort();
  assert.deepEqual(report.totals.source.slice().sort(),expected);
  check(expected.length===39,'原始 39 段名称与 GLB 精确相符，包含检查姿势');
  await page.waitForTimeout(1150);
  await click('#play');
  check(!(await state()).playing,'播放和暂停');
  await shot('01-entry');
  await configure({clip:'Walk',phase:.5,playing:false});
  await press('ArrowRight');
  check(Math.abs((await state()).phase-63/124)<1e-8,'按 Walk 原始 125 帧采样点向后步进');
  await press('ArrowLeft');
  check(Math.abs((await state()).phase-.5)<1e-8,'反向步进回原相位');
  await select('speed','.5');
  check((await state()).speed===.5,'半速播放');
  await click('#loop');check(!(await state()).loop,'关闭单段循环');
  await click('#loop');await select('speed','1');
  await page.locator('#seek').evaluate(el=>{el.value='.28';el.dispatchEvent(new Event('input',{bubbles:true}));});
  await settle();
  check(Math.abs((await state()).phase-.28)<1e-6,'拖动时间轴保持暂停');
  await click('#armed');
  check((await state()).clip==='Rifle_Walk'&&Math.abs((await state()).phase-.28)<1e-6,'空手与持枪对应动作保留当前相位');
  await click('#bare');await click('#walk');await click('#viewport');
  for(const [letter,dir] of [['w',''],['a','Left'],['s','Back'],['d','Right']]){
    await press(letter);
    check((await state()).clip==='Walk'+dir,'空手四向 '+letter.toUpperCase());
  }
  await click('#armed');await click('#run');
  for(const [letter,dir] of [['w',''],['a','Left'],['s','Back'],['d','Right']]){
    await press(letter);
    check((await state()).clip==='Rifle_Run'+dir,'持枪四向 '+letter.toUpperCase());
  }
  await configure({clip:'Rifle_Run',phase:.61,playing:false});
  await press('2');await press('v');
  report.compare=await ev(()=>{
    const stage=v4Review,g=stage.g,canvas=stage.frame({phase:.61});
    const ctx=canvas.getContext('2d'),w=canvas.width/2,h=canvas.height;
    const a=ctx.getImageData(0,0,w,h).data,b=ctx.getImageData(w,0,w,h).data;
    let diff=0,changed=0,max=0;
    for(let i=0;i<a.length;i+=4){
      const d=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
      diff+=d;if(d>3)changed++;max=Math.max(max,d);
    }
    const one=stage.original.pose,two=stage.model.pose;
    return {width:w,height:h,changed,channelMean:diff/(w*h*3),max,
      phases:[one.phase,two.phase],clips:[one.name,two.name],fov:g.camera.fov,stats:stage.stats()};
  });
  const cmp=report.compare;
  check(cmp.stats.reference.body>cmp.stats.current.body&&cmp.changed>5&&cmp.phases.every(p=>Math.abs(p-.61)<1e-8)&&cmp.clips.every(n=>n==='Rifle_Run'),'同相位双画面与独立几何计数');
  await shot('02-pair');
  await select('lod','mid');report.mid=await ev(()=>v4Review.stats().current.body);
  await select('lod','far');report.far=await ev(()=>v4Review.stats().current.body);
  check(report.mid<cmp.stats.current.body&&report.far<report.mid,'切到中景和远景确实替换几何');
  await select('lod','near');await click('#viewport');await press('b');
  check((await state()).skeleton,'骨架叠加');
  await shot('03-rig');await press('b');await press('v');
  await click('[data-tab="actors"]');await click('[data-actor="1"]');
  check((await state()).actor===1&&Math.abs((await state()).phase-.61)<1e-8,'换装保持暂停相位');
  check(await ev(()=>document.getElementById('brief').textContent.includes('专属任务')&&document.getElementById('brief').textContent.includes('冷却')),'技能、冷却与任务说明');
  await configure({clip:'Idle',phase:.12});
  await press('1');await press('c');
  await ev(()=>document.getElementById('paper').decode());
  await shot('04-reference');
  await click('#enlarge');await click('#artZoom');
  check(await ev(()=>document.getElementById('fullArt').open&&document.getElementById('artArea').classList.contains('enlarged')),'放大参考图');
  await press('Escape');await click('#closeSheet');
  await click('[data-tab="guns"]');await page.fill('#findGun','加特林');await click('[data-gun="111"]');
  check((await state()).weapon===111&&await ev(()=>v4Review.model.metrics().visible),'中文别名搜索并装备 M134');
  await click('[data-skin="3"]');await click('#fittings summary');
  await page.selectOption('[data-slot="4"]','2');await settle();
  check(await ev(()=>v4Review.state.skin===3&&v4Review.state.parts[4]===2&&document.querySelector('[data-slot="0"] option[value="1"]').disabled),'涂装、瞄具与不兼容配件禁用');
  await select('follow','hands');
  await shot('05-grip');
  await click('[data-factory]');await click('#fittings summary');
  await page.fill('#findGun','DE50');await click('[data-gun="42"]');
  check((await state()).weapon===42,'忽略型号分隔符搜索 DE-50');
  await page.fill('#findGun','');await select('family',9);await click('[data-gun="4"]');
  await click('#punchAlt');check((await state()).clip==='MeleeHeavy','近战装备与重击');
  await click('#reset');await click('[data-tab="actions"]');
  await page.fill('#findAction','攀爬');await click('[data-clip="Climb"]');
  await configure({phase:.44,playing:false});
  check(await ev(()=>v4Review.g.fixtures.Climb.visible&&v4Review.model.root.position.y>1),'攀爬用训练障碍与角色路径');
  await shot('06-climb');
  await page.fill('#findAction','');await click('[data-clip="Vault"]');
  await configure({phase:.53,playing:false});
  check(await ev(()=>v4Review.g.fixtures.Vault.visible&&!v4Review.g.fixtures.Climb.visible),'翻越训练障碍切换');
  await shot('07-vault');
  await configure({clip:'Grenade_Throw',playing:false,phase:.22});
  await click('#marks button');
  check(Math.abs((await state()).phase-.538)<1e-7,'直接跳到 1.076 秒投掷离手点');
  await click('#focusMode');
  check(await ev(()=>document.body.classList.contains('focusMode')),'沉浸查看模式');
  await press('Escape');await click('#stats');
  check(await ev(()=>document.getElementById('detailContent').textContent.includes('渲染设备')),'实机帧间隔与资源统计窗口');
  await press('Escape');await click('#help');await click('[data-preset="0"]');
  check(await ev(()=>v4Review.state.clip==='Rifle_Fire'&&document.getElementById('follow').value==='right'),'从说明直达食指检查');
  await shot('08-finger');
  await configure({actor:0,clip:'Rifle_Aim',weapon:43,playing:false,phase:.45});
  await click('#reset');
  const bounds=await page.locator('#viewport').boundingBox();
  const before=await ev(()=>v4Review.g.camera.position.toArray());
  const x=bounds.x+bounds.width*.5,y=bounds.y+bounds.height*.5;
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+100,y-20,{steps:4});await page.mouse.up();
  await page.mouse.wheel(0,-165);await settle();
  const after=await ev(()=>v4Review.g.camera.position.toArray());
  check(before.some((v,i)=>Math.abs(v-after[i])>.37),'拖动旋转与滚轮缩放改变真实机位');
  await click('#reset');
  for(const [width,height] of [[1366,768],[1024,640],[900,600],[768,1024],[390,844]]){
    await page.setViewportSize({width,height});await settle();
    const audit=await ev(()=>{
      const box=id=>document.getElementById(id).getBoundingClientRect();
      const pane=box('viewport'),rail=box('library');
      const outside=[...document.querySelectorAll('#shell button,#shell select')].filter(e=>{
        const r=e.getBoundingClientRect();return r.width>0&&(r.left<-.5||r.right>innerWidth+.5);
      }).map(n=>n.id||n.textContent.slice(0,12));
      return {width:innerWidth,height:innerHeight,viewWidth:pane.width,viewHeight:pane.height,
        railWidth:rail.width,listHeight:box('actionsList').height,outside};
    });
    report.viewports.push(audit);await shot('layout-'+width);
  }
  check(report.viewports.every(v=>v.viewWidth>240&&v.viewHeight>165&&!v.outside.length&&v.listHeight>70),'桌面、平板和窄屏下关键控件未越出窗口');
  await page.setViewportSize({width:1280,height:800});await settle();
  report.art=await ev(async()=>{
    const files=[...document.querySelectorAll('script[id^="ref-"]')];
    const stats=[];
    for(const node of files){
      const img=new Image();
      img.src=node.textContent;await img.decode();
      stats.push({key:node.id,embedded:img.src.startsWith('data:image/'),width:img.naturalWidth,height:img.naturalHeight});
      img.removeAttribute('src');
    }
    return stats;
  });
  check(report.art.length>=57&&report.art.every(a=>a.width>250&&a.height>250&&(fast||a.embedded)),'所有原画、动作参考和三视图实际解码成功');
  await configure({actor:'OP12',clip:'Rifle_Ready',phase:.46,playing:false});
  await click('[data-tab="actors"]');await shot('09-operator');
  await configure({actor:0,weapon:0,clip:'Idle',phase:0,playing:false,skin:0,parts:null});
  await click('[data-tab="actions"]');
  if(full){
    console.log('Running full visible tour...');
    await select('speed','2');
    await ev(()=>{
      window.visited=[];
      const tick=()=>{
        const state=v4Review.state;
        if(state.tour&&state.clip!==visited.at(-1))visited.push(state.clip);
        if(visited.length<=v4Review.actions.length)requestAnimationFrame(tick);
      };
      tick();
    });
    await click('#tour');
    await page.waitForFunction(()=>visited.length>v4Review.actions.length,null,{timeout:240000});
    report.tour=await ev(()=>visited);
    await click('#tour');
    assert.deepEqual(report.tour.slice(0,-1),V4_ACTIONS.map(a=>a.name));
    check(report.tour.at(-1)===report.tour[0],'以页面 2× 倍速真实巡览全部动作并无遗漏地返回首段');
  }
  await configure({clean:true,quality:2,clip:'Rifle_Aim',phase:.42,width:800,height:600,weapon:43,actor:0});
  report.operators=await ev(async()=>{
    const r=v4Review,items=[];
    for(const a of r.actors){
      await r.configure({actor:a.id});
      const c=r.frame({phase:.42,azimuth:-.85,elevation:.12});
      const m=r.model.metrics();
      items.push({id:a.id,model:m.actor,weapon:m.id,shown:m.visible,width:c.width,height:c.height,
        mesh:r.stats().current,mmR:m.errorR*1000,mmL:m.errorL*1000});
    }
    return items;
  });
  check(report.operators.length===15&&report.operators.every(a=>a.id===a.model&&a.shown&&a.weapon===43&&a.width===800&&a.height===600),
    '逐一加载 15 套真实手持 M4-R 的模型并提交 WebGL 绘制');
  report.clips=await ev(async()=>{
    const r=v4Review,items=[];
    await r.configure({actor:0,weapon:43,quality:2});
    for(const action of r.actions){
      await r.configure({clip:action.name});
      let errorMax=0;
      for(const phase of [0,.37,.78,1]){
        r.frame({phase});
        const pose=r.model.pose,gun=r.model.rig.gun;
        if(pose.name!==action.name||Math.abs(pose.phase-phase)>1e-5)throw Error('Wrong clip '+action.name+'/'+phase);
        if(!!gun.visible!==action.armed)throw Error('Gun visibility '+action.name+'/'+phase);
        const bones=new Set(Object.values(r.model.rig.bones));
        if(bones.size!==70||[...bones].some(b=>!b.matrixWorld.elements.every(Number.isFinite)))throw Error('Bad matrix '+action.name);
        const m=r.model.metrics();
        if(m.visible)errorMax=Math.max(errorMax,m.errorR);
      }
      items.push({clip:action.name,kind:action.kind,phases:4,rightWristMaxMm:errorMax*1000});
    }
    return items;
  });
  check(report.clips.length===V4_ACTIONS.length,'逐动作验证首帧、37%、78% 和尾帧、70 个关节矩阵及持枪显隐');
  if(full){
    report.weapons=await ev(async()=>{
      const r=v4Review,items=[];
      await r.configure({clip:'Rifle_Aim',phase:.52,parts:null,skin:0});
      for(const w of r.weapons){
        await r.configure({weapon:w.id});
        const m=r.model.metrics(),s=r.stats();
        items.push({id:w.id,name:w.name,shown:m.visible,model:m.id,
          muzzle:m.muzzle,direction:m.direction,mesh:s.current.weapon,draws:s.right.calls,
          wristR:m.errorR*1000,wristL:m.errorL*1000,ms:s.switchMs});
      }
      return items;
    });
    check(report.weapons.length===weapons.length&&report.weapons.every(row=>row.model===row.id&&row.shown&&row.mesh>0&&
      [...row.muzzle,...row.direction,row.wristR,row.wristL].every(Number.isFinite)),'基准角色逐个绘制原始 164 支枪械并读取枪口、方向和握持误差');
    report.maps=[];
    for(const map of [0,1,2,3,5,6,7,4]){
      console.log('Field',map);
      await configure({map,actor:0,clip:'Rifle_Aim',phase:.5,weapon:43});
      const sample=await ev(()=>{
        const r=v4Review;
        const data=r.frame({phase:.5}).toDataURL('image/jpeg',.93);
        const s=r.stats();
        return {map:r.g.field.name,origin:s.origin,calls:s.right.calls,bytes:data.length,memory:s.memory,data};
      });
      await writeFile(join(dir,'field-'+map+'.jpg'),Buffer.from(sample.data.split(',')[1],'base64'));
      delete sample.data;
      report.maps.push(sample);
    }
    check(report.maps.length===8&&report.maps.every(a=>a.bytes>5000&&a.calls>35),'全部八张实际游戏地图可切换并输出非空画面');
  }
  report.final=await ev(()=>v4Review.stats());
  check(await ev(()=>localStorage.length===0),'隔离浏览器未写入游戏存档或验收设置');
  check(!report.network.length,'整个页面没有网络请求');
  check(!report.errors.length,'无控制台报错及未捕获异常');
  check(await ev(()=>v4Review.screen.r.getContext().getError()===0),'WebGL 错误状态为 0');
  report.ok=true;
}catch(error){
  report.ok=false;
  report.failure=error.stack;
  await page.screenshot({path:join(dir,'failure.png'),timeout:15000}).catch(()=>{});
  console.error(error);
  process.exitCode=1;
}finally{
  report.finished=new Date().toISOString();
  await writeFile(join(dir,'verification.json'),JSON.stringify(report,null,2));
  await browser.close();
  console.log('Saved',join(dir,'verification.json'));
}
