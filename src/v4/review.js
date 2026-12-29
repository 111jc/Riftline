import {ReviewStage,V4_LIST,V4_ACTIONS,weapons} from './review-stage.js';
import {lensTable} from './review-camera.js';
import {ACTION} from './motion-actions.js';
import {ReviewUI} from './review-ui.js';

const $=id=>document.getElementById(id),loading=$('loading');
const note=text=>{$('loadNote').textContent=text;};
let stage,ui,ready,session=Promise.resolve(),pending=0,workingTimer=0;
let clock=0,cycle=0,frameTick=0,lost=false,dead=false,dirty=false,raf=0;
function fatal(err){
  console.error(err);
  loading.hidden=false;loading.classList.add('failed');
  note('无法渲染。请在启用 WebGL 2 的新版 Edge 或 Chrome 中打开。'+(err.message||String(err)));
}
function request(){
  if(dead||lost||pending||stage?.state.clean||raf||document.hidden)return;
  raf=requestAnimationFrame(tick);
}
function redraw(){
  dirty=true;request();
}
function configure(opts={}){
  const operation=async()=>{
    if(dead)throw Error('页面已关闭');
    if(opts.clip!==undefined||opts.map!==undefined||opts.phase!==undefined||opts.stationary!==undefined)cycle=0;
    else if(opts.clean===true)cycle=0;
    if(!stage.state.clean&&loading.hidden){
      workingTimer=setTimeout(()=>{$('working').hidden=false;},230);
    }
    try{
      const s=await stage.configure(opts);
      ui.sync(opts);
      if(!s.clean){
        stage.screen.resize();
        dirty=true;
      }
      return s;
    }finally{
      clearTimeout(workingTimer);$('working').hidden=true;
      clock=frameTick=0;pending--;request();
    }
  };
  pending++;
  const result=session.then(operation);
  session=result.catch(()=>{});
  return result;
}
function select(opts){
  return configure(opts).catch(err=>{
    console.error(err);ui.toast(err.message||String(err),6000);
  });
}
function seek(phase,pause=true){
  const s=stage.state;s.phase=Math.min(1,Math.max(0,phase));
  if(pause)s.playing=false;
  if(s.tour&&pause)s.tour=false;
  clock=frameTick=0;ui.transport();redraw();
}
function nextClip(n,tour=false){
  const i=V4_ACTIONS.indexOf(ACTION[stage.state.clip]),count=V4_ACTIONS.length;
  const clip=V4_ACTIONS[(i+count+n)%count].name;
  return select({clip,phase:0,playing:true,tour});
}
function tick(now){
  raf=0;
  const s=stage.state;
  if(dead||lost||pending||document.hidden||s.clean)return;
  const dt=clock?Math.min(.16,(now-clock)/1000):0;
  clock=now;
  if(s.playing){
    const act=ACTION[s.clip];
    s.phase+=dt*s.speed/act.duration;
    if(s.phase>=1){
      if(s.tour){s.phase=1;nextClip(1,true);return;}
      if(s.loop){
        s.phase%=1;
        // Move for several full steps on the real ground before resetting the
        // short inspection path. The user can also lock the root in place.
        cycle=act.stride&&Math.hypot(act.dx,act.dz)*(cycle+2)<=6.5?cycle+1:0;
      }else{s.phase=1;s.playing=false;ui.transport();}
    }
  }
  if(s.spin)stage.camera.azimuth+=.56*dt;
  if(dirty||s.playing||s.spin||s.phase===1){
    dirty=false;
    try{
      stage.frame({cycle});
      ui.tick(frameTick?now-frameTick:0);
    }catch(err){fatal(err);return;}
    frameTick=now;
  }
  if(s.playing||s.spin)request();
  else clock=frameTick=0;
}

function linkedOptions(){
  const q=new URLSearchParams(location.search),o={};
  const actor=V4_LIST.find(a=>a.id===q.get('actor')||String(a.index)===q.get('actor'));
  if(actor)o.actor=actor.index;
  if(Object.hasOwn(ACTION,q.get('clip')))o.clip=q.get('clip');
  for(const [key,max] of [['weapon',weapons.length-1],['skin',7],['map',7],['quality',5]]){
    const n=Number(q.get(key));
    if(q.has(key)&&Number.isInteger(n)&&n>=0&&n<=max)o[key]=n;
  }
  for(const key of ['sourceMotion','compare','compareMotion','skeleton','gauge','stationary','reference']){
    if(q.has(key))o[key]=['1','true'].includes(q.get(key));
  }
  if(['near','mid','far','original'].includes(q.get('lod')))o.lod=q.get('lod');
  if([.72,1.42,1.76].includes(Number(q.get('climbHeight'))))o.climbHeight=Number(q.get('climbHeight'));
  if(q.has('phase')&&Number.isFinite(Number(q.get('phase')))){
    o.phase=Math.min(1,Math.max(0,Number(q.get('phase'))));o.playing=false;
  }
  if(Object.hasOwn(lensTable,q.get('track'))){
    const [track,,,azimuth,elevation]=lensTable[q.get('track')];
    Object.assign(stage.camera,{track,azimuth,elevation});
  }
  return o;
}
async function boot(){
  stage=new ReviewStage($('viewport'),note);
  const api=window.v4Review={
    actors:V4_LIST,actions:V4_ACTIONS,weapons,configure,frame:opts=>stage.frame(opts),
    get model(){return stage.model;},get original(){return stage.original;},
    get screen(){return stage.screen;},get g(){return stage.g;},
    get state(){return stage.snapshot();},
    get busy(){return Boolean(pending);},
    stats:()=>stage.stats(),dispose
  };
  const start=async()=>{
    ui=new ReviewUI(stage,{select,redraw,seek,nextClip});
    const linked=linkedOptions();
    await stage.start(linked);
    const resize=()=>{
      if(dead||lost||pending||stage.state.clean)return;
      stage.screen.resize();redraw();
    };
    const observer=new ResizeObserver(resize);
    observer.observe(stage.host);window.addEventListener('resize',resize);
    document.addEventListener('visibilitychange',()=>{clock=frameTick=0;redraw();});
    stage.canvas.addEventListener('webglcontextlost',ev=>{
      ev.preventDefault();lost=true;clock=frameTick=0;
      loading.hidden=false;note('显卡上下文已重置，正在等待驱动恢复');
    });
    stage.canvas.addEventListener('webglcontextrestored',async()=>{
      if(dead)return;
      try{
        await stage.setQuality();stage.frame();
        lost=false;loading.hidden=true;redraw();
      }catch(err){fatal(err);}
    });
    window.addEventListener('pagehide',e=>{if(!e.persisted){observer.disconnect();dispose();}});
    loading.hidden=true;ui.sync(linked);ui.tick(0);redraw();
    return true;
  };
  api.ready=ready=session=start();
  await ready;
}
function dispose(){
  if(dead)return;
  dead=true;cancelAnimationFrame(raf);clearTimeout(workingTimer);
  ui?.dispose();stage?.dispose();
}
boot().catch(fatal);
