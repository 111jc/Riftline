// Capture a normal match through physical key codes and pointer events.
// A debug run can record a stream of inputs. Replay it on the offline retail
// build, which has no window.dev. AI, damage, grenades and ammo are unmodified.
import {args,defaults,output,repo,openPage,url,hash,recorder,finalize,verify,readDelivery,digestJSON} from './v4-record-core.mjs';
import {join,resolve} from 'node:path';
import {readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {V4_LIST} from '../src/v4/catalog.js';
import {FIELD_LAYOUT} from '../src/field-layout.js';
import {weapons} from '../src/gun-data.js';
import {scheduleInputs} from './v4-record-input.mjs';

const kind=args.kind||'first',debug=!!args.debug,test=!!args.test;
assert(['first','follow'].includes(kind));
const key=(test?'check-':'')+(args.key||kind),cfg=defaults();
const stored=args.input?JSON.parse(await readFile(resolve(args.input),'utf8')):null;
if(stored){
  assert(test&&!args.debug&&!args.replay,'Packaged inputs are for --test on a retail build');
  assert(stored.kind===kind&&stored.profile?.music===0&&stored.trace?.length===stored.video.frames&&stored.video.frames<=7200);
  for(const m of stored.trace){
    assert(Array.isArray(m.keys)&&m.keys.every(k=>/^(Key[A-Z]|Digit[1-6]|ShiftLeft|ControlLeft|Mouse[02]|Backquote|Space|Tab)$/.test(k)));
    assert([m.dx,m.dy].every(n=>Number.isInteger(n)&&Math.abs(n)<500));
  }
}
const replay=stored||(args.replay?await readDelivery(args.replay):null);
const follow=kind==='follow',duration=+(args.duration||replay?.video.duration||(follow?40:23));
const frames=Math.round(duration*cfg.fps);
const profile=replay?.profile||{
  map:+(args.map??4),mode:follow?3:4,teamSize:+(args.team||6),level:+(args.level??(follow?0:1)),teamGoal:40,
  actor:+(args.actor??(follow?1:5)),primary:+(args.primary??43),secondary:93,room:follow?{bots:6}:undefined,
  music:0,sound:58,showFps:0,hints:0,quality:cfg.quality,limit:4,fov:72,autoScale:0,resolution:100
};
if(replay)assert(replay.video.fps===cfg.fps&&replay.video.frames>=frames&&cfg.quality===profile.quality);
const seed=+(args.seed||replay?.seed||9017);
const source=resolve(args.source||join(repo,debug?'tests/debug.html':'断层行动.html'));
const target=join(test?verify:output,test?key+'.mp4':follow?'05-训练场跟拍.mp4':'04-第一人称实战.mp4');
const title=follow?'自由训练 · 第三人称跟拍':'团队竞技 · 第一人称实战';
const method=(debug?'调试构建':'正式构建')+' · '+FIELD_LAYOUT[profile.map].name+' · '+(follow?'训练跟拍':'本机人机对战')+' · 自动键鼠输入 · 固定时钟采集 · 游戏原声音效';
const info={title,method,seed,source,profile,kind,debug,test,sourceHash:await hash(source),actor:V4_LIST[profile.actor],weapon:weapons[profile.primary].name};

// The menu and shader warm-up use browser frames. The first visible gameplay
// frame switches to a reproducible clock. Game events schedule their own SFX
// onto an OfflineAudioContext at the very same clock times, with music disabled.
function installTimeline({cfg,profile,frames,seed}){
  localStorage.setItem('riftline.local.v1',JSON.stringify(profile));
  const {fps}=cfg;
  let rng=seed>>>0;
  Math.random=()=>((rng=Math.imul(rng,1664525)+1013904223>>>0)/4294967296);
  const queue=new Map(),audioLead=4,sampleRate=48000;
  const oldRAF=window.requestAnimationFrame.bind(window),oldCancel=window.cancelAnimationFrame.bind(window);
  const r=window.__matchCapture={audioLead,frames,now:0,sampleRate,ready:false,labels:[],sounds:[]};
  const gameSamples=Math.round(frames/fps*sampleRate);
  window.AudioContext=class extends OfflineAudioContext{
    constructor(){
      super(2,gameSamples+(audioLead+1)*sampleRate,sampleRate);
      r.audio=this;
    }
    get currentTime(){return r.now}
    resume(){return Promise.resolve()}
  };
  // Log visible HUD strings only. This also provides independently readable
  // state on production builds without adding debug hooks to the game.
  const fill=CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText=function(s,...a){
    if(this.canvas.id==='hud'&&r.ready)r.labels.push(String(s));
    return fill.call(this,s,...a);
  };
  const sound=AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(...a){
    if(r.ready&&this.buffer&&this.buffer.length!==sampleRate*2){
      r.sounds.push({t:+(r.now-audioLead).toFixed(4),samples:this.buffer.length,rate:+this.playbackRate.value.toFixed(4)});
    }
    return sound.apply(this,a);
  };
  let id=0,epoch=0,clock=0;
  const live=()=>document.getElementById('screen')?.hidden&&document.getElementById('world')?.hidden===false&&document.getElementById('hud')?.hidden===false;
  const realNow=performance.now.bind(performance);
  Object.defineProperty(performance,'now',{configurable:true,value:()=>{
    if(!epoch&&live())clock=epoch=realNow();
    return epoch?clock:realNow();
  }});
  window.requestAnimationFrame=cb=>{
    if(!r.ready&&live()){
      r.ready=true;epoch=performance.now();
    }
    if(!r.ready)return oldRAF(cb);
    queue.set(--id,cb);return id;
  };
  window.cancelAnimationFrame=n=>{if(n<0)queue.delete(n);else oldCancel(n)};
  const keys=new Set();
  r.tick=(frame,move)=>{
    const world=document.getElementById('world'),hud=document.getElementById('hud');
    if(!queue.size||!r.ready||world.hidden)throw Error('Gameplay stopped on frame '+frame+' '+document.getElementById('dialog')?.innerText);
    const current=new Set(move.keys);
    clock=epoch+1000*(frame+1)/fps;r.now=audioLead+frame/fps;
    function key(code,down){
      const common={bubbles:true,cancelable:true};
      if(code.startsWith('Mouse')){
        const button=+code.slice(5);
        world.dispatchEvent(new MouseEvent(down?'mousedown':'mouseup',{...common,button,buttons:down?(button===2?2:1):0}));
      }else{
        document.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{...common,code,key:code,repeat:false}));
      }
    }
    for(const k of keys)if(!current.has(k)){key(k,false);keys.delete(k)}
    for(const k of current)if(!keys.has(k)){key(k,true);keys.add(k)}
    if(move.dx||move.dy){
      const pointer=new PointerEvent('pointermove',{pointerType:'mouse',isPrimary:true,
        pointerId:1,movementX:move.dx,movementY:move.dy,bubbles:true,cancelable:true});
      Object.defineProperty(pointer,'timeStamp',{value:clock});
      world.dispatchEvent(pointer);
    }
    // Seed the game's own PRNG at frame boundaries so optional diagnostics
    // cannot consume an extra random number and change later AI decisions.
    rng=(seed+Math.imul(frame,16807))>>>0;
    r.labels=[];
    const callbacks=[...queue.values()];queue.clear();
    for(const next of callbacks)next(clock);
    return {world,hud};
  };
  r.finishAudio=async()=>{
    if(!r.audio)throw Error('Game AudioContext was not initialized');
    const buffer=await r.audio.startRendering();
    return window.__v4Cap.pcm(buffer,sampleRate*audioLead,gameSamples);
  };
}

async function captureMatch({cfg,frames,replay,info}){
  const {ctx,push}=window.__v4Cap,r=window.__matchCapture;
  const {width,height,fps}=cfg,{kind}=info,follow=kind==='follow';
  const trace=[],samples=[],hudSamples=[],clips=new Set(),labels=new Set(),events=[];
  let previous='',wasHeld=false,wasDrone=false,wasSkill=false,lastKills=0;
  const debug=!!window.dev,g=window.dev?.g;
  if(info.debug!==debug)throw Error('Unexpected build type');
  if(g?.body?.ready)await g.body.ready;
  if(g?.director)await Promise.all(g.director.actors.map(a=>a.model.ready));
  if(g?.audio?.feedback?.loading)await Promise.all(g.audio.feedback.loading.values());
  const markers=(follow?
    [[0,'训练跟拍'],[.85,'冲刺与滑铲'],[2.8,'攀上木箱'],[5.96,'翻越路障'],[8.37,'登上栈桥'],[10.72,'跳跃'],[11.96,'蹲行'],[13.81,'卧倒与匍匐'],[16.22,'起身与射击'],[18.58,'换弹'],[21.33,'切枪与探身'],[24.15,'投掷'],[27.88,'近战'],[30.42,'徒手'],[32.14,'检视武器'],[35.35,'无人机观察'],[38.55,'收回无人机']]:
    [[0,'团队竞技'],[1.45,'冲刺与滑铲'],[5.45,'干员技能'],[8.61,'换弹'],[13.5,'副武器'],[16.1,'主武器'],[17.45,'手雷投掷'],[21.72,'战绩']]);
  const chapters=markers.map(([s,title])=>({start:Math.round(s*fps),title})).filter(ch=>ch.start<frames);
  chapters.forEach((ch,i)=>{ch.end=chapters[i+1]?.start??frames});
  const cuts=new Set(chapters.map(ch=>ch.start));
  const worldCanvas=document.getElementById('world'),gl=worldCanvas.getContext('webgl2');
  const ext=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'WebGL2';
  await new Promise(ok=>setTimeout(ok,145));
  for(let frame=0;frame<frames;frame++){
    const move=replay?.[frame]||window.__routeInput(frame,fps,follow,g);
    trace.push(move);
    const {world,hud}=r.tick(frame,move);
    if(gl.isContextLost())throw Error('Render context lost at '+frame);
    ctx.drawImage(world,0,0,width,height);
    if(!hud.hidden)ctx.drawImage(hud,0,0,width,height);
    if(frame%Math.max(1,Math.floor(fps/4))===0||cuts.has(frame)){
      const values=[...new Set(r.labels)];
      hudSamples.push({frame,values});
      for(const s of values)if(/[\u4E00-\u9FA5]/.test(s))labels.add(s);
    }
    if(g){
      if(g.body.pose?.name)clips.add(g.body.pose.name);
      const mark=(type,details={})=>events.push({frame,t:+g.time.toFixed(5),type,...details});
      if(g.body.pose?.name!==previous&&follow){
        previous=g.body.pose?.name;
        mark('pose',{clip:previous,visible:g.body.root.visible,pos:g.pos.toArray().map(n=>+n.toFixed(3))});
      }
      if(!!g.drone!==wasDrone){wasDrone=!!g.drone;mark('drone',{active:wasDrone})}
      if(g.toss&&!g.toss.released&&!wasHeld){wasHeld=true;mark('throw',{typeId:g.toss.type})}
      if(g.toss?.released&&wasHeld){
        wasHeld=false;mark('release',{after:+(g.time-g.toss.at).toFixed(5),
          localProjectiles:g.projectiles.filter(q=>!q.enemy).length});
      }
      if(!!g.skill?.ttl!==wasSkill){wasSkill=!!g.skill.ttl;mark('skill',{active:wasSkill,name:g.skill.spec.name})}
      if(lastKills!==g.stats.kills){lastKills=g.stats.kills;mark('kill',{count:lastKills,heldWeapon:g.gun.name})}
      if(frame%Math.round(fps/5)===0||cuts.has(frame)){
        const v=n=>+n.toFixed(3);
        samples.push({frame,t:v(g.time),pos:g.pos.toArray().map(v),yaw:v(g.yaw),pitch:v(g.pitch),
          hp:Math.ceil(g.hp),armor:Math.ceil(g.armor),gun:g.gun.name,ammo:g.ammo.ammo,
          follow:g.followMode,body:g.body.root.visible,pose:g.body.pose?.name,climb:g.mobility.plan?.kind||undefined,skill:g.skill?.ttl>0,
          ads:v(g.ads),reload:v(g.reload),...g.stats});
      }
    }
    if(frame%(fps*5)===0){
      console.log('[capture] '+frame+'/'+frames+' '+JSON.stringify(samples.at(-1)||r.labels.slice(0,9)));
    }
    // Brief caption below the radar. Leave the rest of the match untouched.
    if(frame<fps*3.6){
      const a=Math.min(1,(3.6-frame/fps)/.52);
      ctx.save();ctx.scale(width/1920,height/1080);ctx.globalAlpha=a*a*(3-2*a);
      ctx.fillStyle='rgba(7,18,25,.82)';ctx.fillRect(36,238,343,96);
      ctx.fillStyle='#ffb66b';ctx.fillRect(36,238,5,96);
      ctx.textBaseline='middle';ctx.font='600 26px Bahnschrift, "Microsoft YaHei UI"';
      ctx.fillStyle='#f6fbff';ctx.fillText(follow?'V4   /   训练跟拍':'V4   /   第一人称实战',58,267);
      ctx.font='500 21px "Microsoft YaHei UI"';ctx.fillStyle='#dfe9ee';
      ctx.fillText(info.actor.name+' · '+info.actor.role+'   /   自动键鼠',58,305);
      ctx.restore();
    }
    await push(cuts.has(frame));
  }
  const audio=await r.finishAudio();
  return {...info,chapters,trace,samples,events,hudSamples,labels:[...labels],clips:[...clips],audio,sounds:r.sounds,
    gpu,userAgent:navigator.userAgent,world:[worldCanvas.width,worldCanvas.height],stats:g?{...g.stats}:null,
    v4Actor:g?.body?.rig?.entry?.id};
}

const {page,browser,errors}=await openPage(cfg);
try{
  await page.addInitScript(installTimeline,{cfg,profile,frames,seed});
  await page.goto(url(source));
  await page.locator('[data-act="play"]').first().click();
  await page.waitForFunction(()=>window.__matchCapture?.ready||!document.getElementById('dialog')?.hidden,null,{polling:100});
  const ready=await page.evaluate(()=>window.__matchCapture.ready||document.getElementById('dialog').innerText);
  assert.equal(ready,true);
  const record=await recorder(page,cfg);
  await page.evaluate(scheduleInputs);
  const raw=await record(key,()=>page.evaluate(captureMatch,{cfg,frames,replay:replay?.trace,info}),true);
  assert.deepEqual(errors,[],'Unexpected game faults');
  assert(raw.audio.peak>.002&&raw.audio.rms>1e-5&&raw.audio.clipped===0,'Inspect original sound levels: '+JSON.stringify(raw.audio));
  assert(raw.hudSamples.some(s=>s.values.length>5),'No HUD captured');
  if(replay){
    const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>JSON.stringify(v)===JSON.stringify(b[i]));
    raw.replayCheck={
      input:equal(raw.trace,replay.trace),
      hud:stored?digestJSON(raw.hudSamples)===stored.hudSHA256:equal(raw.hudSamples,replay.hudSamples),
      sfx:stored?digestJSON(raw.sounds)===stored.sfxSHA256:equal(raw.sounds,replay.sounds),
      debugSourceHash:replay.sourceHash,debugActor:replay.v4Actor,debugStats:replay.stats,
      debugClips:replay.clips,debugFrames:replay.video.frames,debugEvents:replay.events
    };
    console.log('[capture] replay',{...raw.replayCheck,debugEvents:replay.events?.length});
    if(stored)assert(raw.replayCheck.hud&&raw.replayCheck.sfx,'Packaged input replay differs from the recorded match');
  }
  if(!test){
    assert(!debug,'Final match must be a retail capture');
    assert(replay?.debug&&replay?.v4Actor===info.actor.id,'Record a V4 debug input stream first');
    const {input,hud,sfx}=raw.replayCheck;
    assert(input&&hud&&sfx,'Check gameplay replay divergence');
    if(follow){
      for(const name of ['Climb','Vault','Rifle_Slide','Rifle_Jump','Rifle_Crawl','Reload','Grenade_Throw']){
        assert(replay.clips.includes(name),'Training route missing '+name);
      }
      assert(raw.labels.some(s=>s.includes('跟拍')),'No follow camera HUD');
      assert(replay.events.some(e=>e.type==='release'&&Math.abs(e.after-1.076)<.034&&e.localProjectiles===1),'Check grenade release');
    }else{
      assert(replay.stats.hits>0&&replay.stats.kills>0&&raw.sounds.length>5,'No combat result');
      assert(raw.labels.some(s=>s.includes('换弹中'))&&raw.labels.some(s=>s.includes('实时战况')),'No reload or scoreboard');
    }
  }
  await finalize(raw,target);
  console.log('[capture]',raw.stats,raw.clips,raw.gpu,raw.audio,'events',raw.sounds.length);
}finally{await browser.close()}
