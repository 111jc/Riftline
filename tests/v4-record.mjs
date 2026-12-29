// node tests/v4-record.mjs --reel=mix,tour,guns,compare,armory
// node tests/v4-record.mjs --reel=people
// --test --width=960 --quality=2 --sample=7 writes only to the internal QA folder.
import {args,defaults,base,output,verify,openPage,url,hash,recorder,finalize} from './v4-record-core.mjs';
import {actors,plan,validatePlan,registerLenses} from './v4-record-shots.mjs';
import {join,resolve} from 'node:path';
import {strict as assert} from 'node:assert';

function installSlates(){
  // A static, premultiplied title layer per shot avoids any work on the game
  // mesh or lighting. Only the short playback line changes with the phase.
  const {ctx,cfg}=window.__v4Cap,scale=cfg.width/1920;
  const css='"Microsoft YaHei UI", "Microsoft YaHei", sans-serif';
  const mono='Bahnschrift, "Microsoft YaHei UI", sans-serif';
  const pearl='#f6fbfa',orange='#ffb66b';
  const logo=new Path2D('M0 42 24 2H36L12 42ZM19 42 43 2H55L31 42ZM38 42L61 4V24L50 42Z');
  function slate(shot,chapters,key,stats){
    const board=document.createElement('canvas');
    board.width=cfg.width;board.height=cfg.height;
    const keep=draw=>Object.assign(draw,{dispose:()=>{board.width=board.height=1}});
    const c=board.getContext('2d');
    c.scale(scale,scale);c.textBaseline='middle';
    function write(x,y,str,size,weight,color,font=css,right=false){
      c.textAlign=right?'right':'left';c.font=weight+' '+size+'px '+font;
      if(size<32){
        c.lineJoin='round';c.lineWidth=2.25;c.strokeStyle='rgba(4,14,23,.55)';
        c.strokeText(str,x,y);
      }
      c.fillStyle=color;c.shadowColor='#070d11a3';c.shadowBlur=4*scale;c.shadowOffsetY=1*scale;
      c.fillText(str,x,y);c.shadowBlur=c.shadowOffsetY=0;
    }
    function wash(x,y,r,strength=.82){
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,'rgba(4,14,23,'+strength+')');
      g.addColorStop(.56,'rgba(4,14,23,'+strength*.62+')');
      g.addColorStop(1,'rgba(4,14,23,0)');
      c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
    }
    const padded=n=>String(n).padStart(chapters>99?3:2,'0');
    const chapter=padded(shot.number)+'  /  '+padded(chapters);
    if(shot.compare){
      c.fillStyle='rgba(250,250,250,.55)';c.fillRect(959,0,2,1080);
      for(const [n,label,tri] of [[0,'原始高模',stats.reference.body],[1,'近景模型',stats.current.body]]){
        const x=n*960;
        const gradient=c.createLinearGradient(0,0,0,118);
        gradient.addColorStop(0,'#06151de8');gradient.addColorStop(1,'#06151d00');
        c.fillStyle=gradient;c.fillRect(x,0,960,118);
        write(x+39,43,label,29,700,pearl);
        write(x+920,43,Math.round(tri).toLocaleString('en-US')+' 三角面',27,600,n?orange:pearl,mono,true);
      }
      const gradient=c.createLinearGradient(0,959,0,1080);
      gradient.addColorStop(0,'#06151d00');gradient.addColorStop(1,'#06151dee');
      c.fillStyle=gradient;c.fillRect(0,959,1920,121);
      write(38,1037,chapter,24,600,orange,mono);
      write(166,1035,shot.title+'   ·   '+shot.detail,29,700,pearl);
      write(1880,1036,'同帧编排   /   '+shot.actor.id+'   ·   '+shot.subject,25,600,pearl,mono,true);
      return keep(progress=>{
        ctx.drawImage(board,0,0);ctx.fillStyle=orange;ctx.fillRect(0,cfg.height-4*scale,cfg.width*progress,4*scale);
      });
    }
    wash(0,1080,664);wash(0,0,458,.62);wash(1920,0,499,.69);
    c.save();c.translate(53,49);c.scale(.72,.72);c.fillStyle=orange;c.fill(logo);c.restore();
    write(113,66,'RIFTLINE',30,700,pearl,mono);
    write(260,66,'V4',26,600,orange,mono);
    c.fillStyle='rgba(239,248,248,.64)';c.fillRect(311,53,1,24);
    write(335,65,'实机编排',23,600,pearl);
    const actor=shot.actor.id+'   /   '+shot.actor.name;
    const headline=key==='tour'?shot.actor.id:actor;
    const weapon=shot.action.armed?shot.gunName:shot.action.melee===1?'战术小刀':shot.action.melee===4?'破障手斧':
      shot.action.melee===0?'徒手':shot.clip==='Grenade_Throw'?'手榴弹':'空手';
    write(1865,66,headline,27,600,pearl,mono,true);
    const roles=key==='tour'?weapon:key==='guns'||key==='armory'?shot.actor.role:shot.actor.role+'   ·   '+weapon;
    write(1864,108,roles,22,500,'#e2ebec',mono,true);
    const box=key==='guns'||key==='armory',sup=box?shot.detail:shot.sub;
    write(57,861,chapter,27,600,orange,mono);
    write(chapters>99?214:187,860,sup,24,600,pearl);
    const size=shot.title.length>=10?44:51;
    write(54,926,shot.title,size,700,pearl,box?mono:css);
    const rate=shot.speed===1?'1.0×':shot.speed.toFixed(2)+'×';
    write(57,993,box?shot.sub:shot.detail,26,500,'#e2ebec',mono);
    write(464,993,rate,24,600,'#f2f6f7',mono,true);
    c.fillStyle='rgba(239,248,248,.36)';c.fillRect(58,1031,405,3);
    return keep(progress=>{
      ctx.drawImage(board,0,0);ctx.fillStyle=orange;
      ctx.fillRect(58*scale,1031*scale,405*progress*scale,3*scale);
    });
  }
  window.__slate=slate;
}

async function renderReel({reel,cfg,source,sourceHash,test}){
  const r=window.v4Review,{ctx,push}=window.__v4Cap;
  const {width,height,fps,quality}=cfg,observations=[];
  const marker=new Set(reel.chapters.map(ch=>ch.start));
  for(const [index,s] of reel.shots.entries()){
    if(index===0||(index+1)%10===0)console.log('[capture] '+reel.key+' '+(index+1)+'/'+reel.shots.length+' '+s.actor.id+' '+s.clip);
    await r.configure({
      actor:s.actor.index,clip:s.clip,weapon:s.weapon,switchFrom:s.switchFrom,lod:'near',quality,map:s.map??reel.map,clean:true,width,height,
      compare:!!s.compare,sourceMotion:!!s.sourceMotion,skeleton:false,phase:0,stationary:false,skin:s.skin,parts:s.parts||null
    });
    if(r.state.actor!==s.actor.index||r.state.clip!==s.clip||r.state.weapon!==s.weapon||
        r.model.rig?.entry?.id!==s.actor.id||r.model.lod!=='near'){
      throw Error('Shot mismatch '+[s.actor.id,s.clip,s.weapon]+' read '+JSON.stringify(r.state));
    }
    const camera=r.g.camera,bones=r.model.rig.bones,lens=s.camera;
    const sample=r.model.root.position.clone(),ray=sample.clone();
    let draw;
    const note={index,map:r.state.map,actor:s.actor.id,clip:s.clip,requested:s.count,frames:0,shotStart:s.start,weapon:s.weapon,parts:r.state.parts,
      minMargin:1,occlusion:0,clipped:0,still:[],camera:lens};
    const checks=new Set([0,Math.round(s.count*.25),Math.floor(s.count/2),Math.floor(s.count*.75),s.count-1]);
    const inspect=(name,x,y,z)=>{
      const b=bones[name];
      if(!b)throw Error('Missing joint '+name);
      sample.setFromMatrixPosition(b.matrixWorld);
      sample.x+=x;sample.y+=y;sample.z+=z;sample.project(camera);
      if(![sample.x,sample.y,sample.z].every(Number.isFinite))throw Error('Invalid transform '+s.clip+' '+name);
      return Math.min(1-Math.abs(sample.x),1-Math.abs(sample.y))*.5;
    };
    for(let i=0;i<s.count;i++){
      const view=window.__v4Lens(s,i),{phase,cycle}=view;
      view.clock=(s.start+i)/fps;view.sourceMotion=!!s.sourceMotion;
      const canvas=r.frame(view);
      if(canvas.width!==width||canvas.height!==height)throw Error('Unexpected frame size '+canvas.width+'x'+canvas.height);
      ctx.drawImage(canvas,0,0);
      if(r.model.pose?.name!==s.clip)throw Error('Unexpected pose '+r.model.pose?.name+' in '+s.clip);
      if(s.archived&&!r.model.pose.sourceMotion)throw Error('Original track disabled for '+s.clip);
      if(!draw){
        const stats=r.stats();
        if(!(stats.current.body>5000)||s.compare&&!(stats.reference?.body>stats.current.body))throw Error('Missing geometry '+JSON.stringify(stats.current));
        note.mesh={body:stats.current.body,weapon:stats.current.weapon,original:stats.reference?.body};
        note.memory=stats.memory;
        draw=window.__slate(s,reel.chapters.length,reel.key,stats);
      }
      const margin=Math.min(inspect('Head',0,.184,0),inspect('Foot.L',0,-.073,0),
        inspect('Foot.R',0,-.073,0),inspect('Hand.L',0,0,0),inspect('Hand.R',0,0,0));
      if(!lens.crop&&margin<0)note.clipped++;
      if(margin<note.minMargin){note.minMargin=margin;note.minimumAt=i}
      const root=r.model.root.position;
      sample.setFromMatrixPosition(bones.Chest.matrixWorld);
      const d=ray.subVectors(sample,camera.position).length();
      if(d>.1&&r.g.field.ray(camera.position,ray.normalize(),d-.1))note.occlusion++;
      if(checks.has(i)){
        const metrics=r.model.metrics();
        const expected=s.switchFrom!=null&&phase<.46?s.switchFrom:s.weapon;
        if(metrics.id!==expected||metrics.actor!==s.actor.id)throw Error('Unexpected mesh '+s.clip+' @'+phase+' '+JSON.stringify(metrics));
        if(s.action.armed&&s.clip!=='Switch'&&!metrics.visible)throw Error('Invisible game gun on '+s.clip);
        note.still.push({frame:s.start+i,phase,cycle,position:root.toArray(),camera:camera.position.toArray(),margin,
          weaponId:metrics.id,weaponVisible:metrics.visible,weaponKind:metrics.kind,muzzle:metrics.muzzle});
      }
      draw((s.start+i+1-reel.chapters[s.number-1].start)/(reel.chapters[s.number-1].end-reel.chapters[s.number-1].start));
      await push(marker.has(s.start+i)||i===0);
      note.frames++;
    }
    draw.dispose();
    if(r.screen.r.getContext().isContextLost())throw Error('WebGL context lost');
    observations.push(note);
  }
  return {...reel,test,source,sourceHash,observations,config:cfg,userAgent:navigator.userAgent,gpu:r.stats().gpu};
}

const cfg={...defaults(),map:args.map},test=!!args.test;
const source=resolve(args.source||join(base,'动作验收-V4.html'));
const sourceHash=await hash(source);
const reels=(args.reel||'mix').split(',').flatMap(k=>k==='people'?actors.map(a=>a.id):[k]);
const {browser,page,errors}=await openPage(cfg);
try{
  await page.addInitScript(()=>{let s=314159;Math.random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)});
  await page.goto(url(source,{manual:1}));
  await page.waitForFunction(()=>!!window.v4Review?.ready,null,{polling:100});
  const lists=await page.evaluate(async()=>{
    const r=window.v4Review;await r.ready;
    return {actors:r.actors,actions:r.actions,weapons:r.weapons.map(w=>({id:w.id,name:w.name}))};
  });
  const record=await recorder(page,cfg);
  await page.evaluate(installSlates);
  await page.evaluate(registerLenses);
  for(const reel of reels){
    assert(reel!=='scout'||test,'Map scout is a test pass only');
    const list=plan(reel,cfg,test?args:{});
    if(!test)validatePlan(list,lists);
    const key=test?'check-'+(args.key||reel):reel;
    const raw=await record(key,()=>page.evaluate(renderReel,{cfg,reel:list,source,sourceHash,test}));
    assert.deepEqual(errors,[],'Unexpected browser fault');
    assert(raw.encode.count===list.frames&&raw.observations.every(x=>x.frames===x.requested),'Incomplete video');
    const alerts=raw.observations.filter(n=>n.clipped||n.occlusion);
    if(alerts.length)console.table(alerts.map(s=>({actor:s.actor,clip:s.clip,clipped:s.clipped,margin:s.minMargin.toFixed(3),occlusion:s.occlusion})));
    await finalize(raw,test?join(verify,key+'.mp4'):join(output,list.file));
  }
  await page.evaluate(()=>window.v4Review.dispose());
}finally{await browser.close()}
