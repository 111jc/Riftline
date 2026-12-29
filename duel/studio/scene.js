import * as T from 'three';
import {Mission} from '../../src/game.js';
import {normalize,weapons} from '../../src/data.js';
import {prepareFieldTextures} from '../../src/field.js';
import {Screen} from '../../src/renderer.js';
import {Sound} from '../../src/audio.js';
import {createProp} from '../../src/fleet.js';
import {createOperator,createArms,createLegs,setOperatorQuality} from '../../src/operators.js';
import {fieldDevice} from '../../src/operator-skills.js';
import {detailedDevice} from '../../src/fleet-aerial.js';
import {shade,Effects} from '../../src/effects.js';
import {hz,clamp,blend,cameraPlan,sampleRound} from './timeline.js';
import {framePlan,crossed,audibleCrossed,visualLifetime,recordedOrigin,visualRandom} from './replay-clock.js';
const v=a=>new T.Vector3().fromArray(a);
const up=new T.Vector3(0,1,0);
const mute={key:()=>false,tap:()=>false,axis:()=>0};
const past=(r,t,type,key,id)=>r.events.findLast(e=>e.type===type&&e[key]===id&&e.t<=t+.0001);
const decay=(e,t,k)=>e?Math.max(0,1-(t-e.t)/k):0;
const controls=['yaw','pitch','crouch','lean','sprint','slide','eye','reload','prone','climb','grounded','nearWall','fireCD','rise','drift','hp','armor','walkTime'];
export async function createScene(canvas,doc,q=1){
 await prepareFieldTextures();
 setOperatorQuality(q);
 const profile=normalize({map:doc.map,mode:4,primary:doc.rounds[0].gun,secondary:5,actor:0,quality:q,music:0,sound:67,fov:68,shake:0,autoScale:0,room:doc.config.rules});
 profile.autoScale=0;profile.resolution=100;
 const screen=new Screen(canvas,profile),audio=new Sound(profile);
 const g=new Mission(screen,profile,audio,null,{actors:[],units:[],allies:[],dispose(){}});
 await g.field.ready;
 const actors=[0,1].map((_,i)=>({
   model:null,shade:shade(g.scene,1.35,1.04,.86),pos:new T.Vector3(),id:i?'B':'A',weapon:-1,
   item:createProp('grenade'),gear:null,actor:-1
 }));
 const ring=new T.Mesh(new T.RingGeometry(3.94,4,100),new T.MeshBasicMaterial({color:0xffda78,transparent:true,opacity:.58,side:T.DoubleSide,depthWrite:false}));
 ring.rotation.x=-Math.PI/2;g.scene.add(ring);
 for(const a of actors){
  g.scene.add(a.item);
  const shell=new T.Mesh(new T.CylinderGeometry(.61,.61,1.38,24,1,true,-Math.PI*.39,Math.PI*.78),new T.MeshBasicMaterial({color:0x70d5ff,transparent:true,opacity:.14,depthWrite:false,side:T.DoubleSide}));
  g.scene.add(shell);a.shell=shell;
 }
 g.director.actors=actors;
 screen.probe(g);
 const studio={
  doc,g,screen,audio,actors,ring,mode:'auto',focus:0,trace:true,labels:true,quiet:false,terrainVisual:false,
  az:.45,el:.88,range:1,shoulder:1,flight:null,keys:new Set(),last:null,selected:null,prevGun:-1
 };
 studio.freeStart=()=>{
  const pos=g.camera.position.clone(),rot=new T.Euler().setFromQuaternion(g.camera.quaternion,'YXZ');
  studio.flight={pos,yaw:rot.y,pitch:rot.x,fov:63};
 };
 studio.camera=(mode,s,i,dt)=>{
  const {p,r}=s,cam=g.camera,who=p[i],origin=v(who.eyePos),foe=v(p[1-i].eyePos),center=origin.clone().lerp(foe,.5);
  const dir=new T.Vector3(-Math.sin(who.yaw),0,-Math.cos(who.yaw)),right=dir.clone().cross(up);
  const place=(at,offset,pad=.28)=>{
   const d=offset.length();offset.normalize();
   const wall=g.field.ray(at,offset,d+pad);cam.position.copy(at).addScaledVector(offset,wall?Math.max(.04,wall.dist-pad):d);
  };
  if(mode==='eyes')return;
  cam.fov=57;
  if(mode==='free'){
   if(!studio.flight)studio.freeStart();
   const f=studio.flight,k=studio.keys,axis=(a,b)=>Number(k.has(a))-Number(k.has(b));
   const view=new T.Vector3(-Math.sin(f.yaw),0,-Math.cos(f.yaw));
   const delta=view.clone().multiplyScalar(axis('KeyW','KeyS')).addScaledVector(view.clone().cross(up),axis('KeyD','KeyA'));
   delta.y=axis('KeyE','KeyQ');f.pos.addScaledVector(delta.normalize(),dt*(k.has('ShiftLeft')?24:7));
   f.pos.y=clamp(f.pos.y,.3,90);f.pos.x=clamp(f.pos.x,-77,77);f.pos.z=clamp(f.pos.z,-77,77);
   cam.position.copy(f.pos);cam.rotation.set(f.pitch,f.yaw,0,'YXZ');cam.fov=f.fov;
  }else if(mode==='follow'){
   const offset=dir.clone().multiplyScalar(-3.65*studio.range).addScaledVector(right,studio.shoulder*.83);
   offset.y=1.25;place(origin,offset);
   cam.lookAt(origin.clone().addScaledVector(dir,6.8).addScaledVector(up,Math.sin(who.pitch)*3-.42));
   if(cam.position.distanceTo(origin)<.76)actors[i].model.root.visible=false;
  }else{
   const trace=mode==='trace'&&r.traces.length&&s.over;
   if(trace&&studio.clip?.r===r){
    cam.position.copy(studio.clip.origin);cam.lookAt(studio.clip.midpoint);cam.fov=58;
   }else if(trace){
    const hit=r.traces[0],start=v(hit.a||hit.path[0]),end=v(hit.b||hit.path.at(-1));
    const run=end.clone().sub(start);run.y=0;
    const side=run.clone().normalize().cross(up);
    const radius=clamp(run.length()*.71,3.3,25);
    const midpoint=start.clone().lerp(end,.52),offsets=[];
    const probes=Array.from({length:11},(_,k)=>start.clone().lerp(end,k/10));
    const cast=new T.Raycaster(),hits=[];
    // Static set dressing (signs, awnings) can block the film camera even
    // when it has no physics hull. Check actual triangles once per finish.
    g.field.root.updateMatrixWorld(true);
    for(const h of [.52,.82,1.05,1.45,2.2])for(const z of [1,-1]){
     const off=side.clone().multiplyScalar(radius*z).addScaledVector(up,h*radius);
     const candidate=midpoint.clone().add(off);
     const clear=probes.every(a=>!g.field.ray(a,candidate.clone().sub(a).normalize(),candidate.distanceTo(a)-.1));
     if(clear&&!offsets.length){
      const block=probes.filter((_,k)=>k%2===0).some(p=>{
       hits.length=0;cast.set(candidate,p.clone().sub(candidate).normalize());cast.far=p.distanceTo(candidate)-.18;
       cast.intersectObject(g.field.root,true,hits);
       return hits.some(h=>h.object.visible&&h.object.isMesh&&!h.object.material?.transparent);
      });
      if(!block)offsets.push(off);
     }
    }
    cam.position.copy(midpoint).add(offsets[0]||up.clone().multiplyScalar(radius*1.65));
    studio.clip={r,origin:cam.position.clone(),midpoint};cam.lookAt(midpoint);cam.fov=58;
   }else{
    const high=mode==='tactical',dist=origin.distanceTo(foe);
    const az=high?Math.atan2(foe.z-origin.z,origin.x-foe.x):studio.az;
    const elev=high?1.04:studio.el;
    const d=Math.max(9,dist*(high?.79:1.05)+4)*studio.range;
    const offset=new T.Vector3(Math.sin(az)*Math.cos(elev),Math.sin(elev),Math.cos(az)*Math.cos(elev)).multiplyScalar(d);
    if(high)cam.position.copy(center).add(offset);
    else place(center,offset);
    cam.lookAt(center);cam.fov=high?54:57;
   }
  }
  cam.updateProjectionMatrix();cam.updateMatrixWorld();cam.getWorldDirection(g.aim);
 };
  function ensureActor(actor,q,j){
   if(!actor.model||q.actor!==actor.actor){
    if(actor.model)actor.model.dispose();
    actor.model=createOperator(g.scene,{actor:q.actor,suit:j?5:2,head:2,vest:2},q.weapon,0);
    actor.actor=q.actor;actor.weapon=q.weapon;
   }
   if(actor.weapon!==q.weapon){actor.weapon=q.weapon;actor.model.setWeapon(q.weapon,0)}
  }
  function positionActor(actor,q){
   actor.pos.fromArray(q.pos);actor.model.root.position.copy(actor.pos);actor.model.root.rotation.y=q.yaw;
  }
  const visualGround=(x,z,topY)=>g.field.floor(x,z,topY,.002);
  function poseActor(actor,q,j,s,stepDt){
   ensureActor(actor,q,j);positionActor(actor,q);
   const {r,tick,time,after}=s,t=tick+after*hz;
   actor.model.update(stepDt,{time,speed:q.speed,shoot:decay(past(r,t,'shot','by',q.id),t,7),
    hit:decay(past(r,t,'hit','to',q.id),t,9),death:q.hp<=0?clamp(after*2.1,0,1):0,
    yaw:q.yaw,aimPitch:q.pitch,crouch:q.crouch,lean:q.lean,prone:q.prone,climb:q.climb,
    strafe:q.strafe,forward:q.forward,crawlCycle:q.crawlCycle,grounded:q.grounded,terrainVisual:studio.terrainVisual===true,groundAt:visualGround,display:false});
  }
  function advanceActors(s){
   const r=s.r,steps=framePlan(studio.actorCursor,r,s.time);
   if(steps.reset)for(const actor of actors){if(actor.model)actor.model.dispose();actor.model=null;actor.actor=actor.weapon=-1}
   for(let n=steps.first;n<=steps.end;n++){
    const at=sampleRound(r,r.start+n/hz);
    at.p.forEach((q,j)=>poseActor(actors[j],q,j,at,n?1/hz:0));
   }
   studio.actorCursor=steps.cursor;
   s.p.forEach((q,j)=>{ensureActor(actors[j],q,j);positionActor(actors[j],q)});
   return steps.reset;
  }
  function setFocus(s,i,rig=false){
   const {r,p,tick,time,after}=s,who=p[i],t=tick+after*hz;
   g.time=time;g.pos.fromArray(who.pos);g.eyePos.fromArray(who.eyePos);
   for(const field of controls)g[field]=who[field]??0;
   g.walkTime=who.walk;g.netSwayPitch=who.swayPitch;g.netSwayYaw=who.swayYaw;
   g.presentClimb=who.climb>0;g.mobility.kind=who.climb?'mantle':'';
   g.scopeFov=weapons[who.weapon].zoom;g.loadout=[r.gun,5];g.slot=who.slot;
   if(rig&&studio.prevGun!==who.weapon){g.arms.set(who.weapon,0,g.gun.attachments);studio.prevGun=who.weapon}
   g.ammo.ammo=who.ammo;g.ads=who.ads;g.cursorTime=1;
   g.recoil=decay(past(r,t,'shot','by',who.id),t,7);
   Object.assign(g.state,{speed:who.speed,strafe:who.strafe,forward:who.forward,crawlCycle:who.crawlCycle,climb:who.climb,prone:who.prone});
  }
  function posePOV(s,i,dt){
   setFocus(s,i,true);const who=s.p[i];
   g.deferPose=true;g.view(0,{...mute,aim:who.ads>.5});g.deferPose=false;
   if(dt!==null){g.arms.root.visible=!g.presentClimb;g.arms.update(dt,g.state);g.legs.update(dt,g.state,studio.terrainVisual===true?{terrainVisual:true,groundAt:visualGround}:null)}
  }
  function advancePOV(s,i){
   const r=s.r,steps=framePlan(studio.povCursor,r,s.time,String(i));
   if(steps.reset){
    g.arms.dispose();g.legs.dispose();
    g.arms=createArms(g.handScene,g.profile);g.legs=createLegs(g.scene,g.profile);
    studio.prevGun=-1;g.poseElapsed=0;
   }
   for(let n=steps.first;n<=steps.end;n++)posePOV(sampleRound(r,r.start+n/hz),i,n?1/hz:0);
   studio.povCursor=steps.cursor;
   // Exact camera transform but no extra animation-state advance on redraw.
   posePOV(s,i,null);g.legs.root.position.copy(g.pos);
  }
  function emitVisual(r,e,at,plan){
   const j=e.by==='A'?0:1,me=plan.mode==='eyes'&&j===plan.focus,p=at.p;
   if(e.type==='shock')g.fx.tracer(v(p[j].eyePos),v(p[1-j].eyePos),true);
   else if(e.type==='shot'){
    const origin=recordedOrigin(e),point=v(origin??p[j].eyePos);
    if(me){g.fx.weapon(g.arms.muzzle,p[j].ads>.7,1,g.arms.boreDir);studio.lastFlash={r,e}}
    else g.fx.muzzle(point);
    if(e.b){
      const end=v(e.b),start=point.clone();
      if(me){const dir=end.clone().sub(start);if(dir.lengthSq()>.000001)start.addScaledVector(dir.normalize(),.86)}
      g.fx.tracer(start,end,!me);
    }
   }else if(e.type==='blast')g.fx.explosion(v(e.pos),5.1);
   else if(e.type==='beam')g.fx.tracer(v(e.a),v(e.b),true);
  }
  function advanceVisuals(s){
   const r=s.r,key=studio.mode==='auto'?'auto':(studio.mode==='eyes'?'eyes'+studio.focus:'world');
   const steps=framePlan(studio.fxCursor,r,s.time,key);
   if(steps.reset){
    g.fx.dispose();g.fx=new Effects(g.scene,g.handScene,g.camera,g.profile);
    studio.lastFlash=null;
   }
   for(let n=steps.first;n<=steps.end;n++){
    if(n)g.fx.update(1/hz);
    const t=r.start+n/hz,prev=(t-r.live)*hz-1,next=(t-r.live)*hz;
    if(next>=-1e-6)for(const e of crossed(r.events,n?prev:-2,next)){
      const at=sampleRound(r,r.live+e.t/hz);
      const plan=studio.mode==='auto'?cameraPlan(at):{mode:studio.mode,focus:studio.focus};
      visualRandom(r,e,r.events.indexOf(e),()=>emitVisual(r,e,at,plan));
    }
    g.fx.update(0);
   }
   studio.fxCursor=steps.cursor;
   const savedAge=g.fx.flashAge,savedTime=g.fx.flashTime;
   let expired=false;
   if(studio.lastFlash?.r===r){
    const {age,remaining}=visualLifetime(studio.lastFlash.e,s.tick+s.after*hz);
    g.fx.flashAge=age;g.fx.flashTime=remaining;expired=remaining===0;
   }
   // Evaluate the current presentation without changing the fixed-clock state.
   g.fx.update(0);
   if(expired){g.fx.flash.visible=false;g.fx.jets.visible=false;g.fx.glint.intensity=0;}
   g.fx.flashAge=savedAge;g.fx.flashTime=savedTime;
  }
  function emitAudio(r,e,at,plan){
   const j=e.by==='A'?0:1,i=plan.focus,me=plan.mode==='eyes'&&j===i,p=at.p;
   if(e.type==='shock')audio.play('scan');
   else if(e.type==='shot'){
    if(me)audio.play('gun',g.tuned[e.gun]);
    else audio.play('enemy',g.tuned[e.gun],v(e.a??p[j].eyePos),g.camera.position,g.yaw);
   }else if(e.type==='blast')audio.play('blast',0,v(e.pos),g.camera.position,g.yaw);
   else if(e.type==='hit'&&j===i)audio.play(e.kill?'finish':e.head?'crit':e.armor?'plate':'bodyHit');
   else if(e.type==='throw')audio.play('switch');
   else if(e.type==='skill')audio.play('deploy');
   else if(e.type==='cloud')audio.play('mist');
  }
  studio.draw=(s,realDt=1/60,silent=false)=>{
   const {r,p,tick,time,over,after}=s;
   const prev=studio.last,continuous=!!prev&&r===prev.r&&prev.time<=time;
   const dt=continuous?clamp(time-prev.time,0,.1):1/60;
   const plan=studio.mode==='auto'?cameraPlan(s):{mode:studio.mode,focus:studio.focus};
   const i=plan.focus,who=p[i],eyes=plan.mode==='eyes';
   studio.selected=plan;const t=tick+after*hz;
   if(advanceActors(s))screen.lastShadow=-100;
   setFocus(s,i,false);g.handScene.visible=eyes;
   if(eyes)advancePOV(s,i);else g.legs.root.visible=false;
  ring.position.fromArray(r.center);ring.position.y+=.043;
  for(let j=0;j<p.length;j++){
   const actor=actors[j],q=p[j];
    const m=actor.model;
    actor.shade.position.copy(actor.pos);actor.shade.position.y+=.037;
    actor.shade.visible=m.root.visible=!(eyes&&i===j);
   actor.shell.visible=m.root.visible&&q.actor===2&&q.active&&q.shield>0;
   if(actor.shell.visible){
    actor.shell.position.copy(actor.pos);actor.shell.position.y+=q.eye*.58;actor.shell.rotation.y=q.yaw+Math.PI;
    actor.shell.material.opacity=.085+.22*decay(past(r,t,'hit','to',q.id),t,10);
   }
   const gear=past(r,tick,r.skill===5?'drone':'skill','by',q.id);
   if(actor.gear)actor.gear.visible=false;
   if(gear&&(r.skill===5||r.skill===1)&&gear.until>tick){
    if(actor.kind!==r.skill){
     if(actor.gear)actor.gear.removeFromParent();
     actor.kind=r.skill;actor.gear=detailedDevice(fieldDevice(r.skill===5),r.skill===5?'sentry':'care');g.scene.add(actor.gear);
    }
    const device=actor.gear;device.visible=true;device.position.fromArray(gear.pos);
    device.rotation.y=q.yaw;device.userData.update?.((tick-gear.t)/hz);
   }
   const item=past(r,tick,'throw','by',q.id);actor.item.visible=false;
   if(item&&tick<(item.end??Infinity)&&item.path.length){
    const f=(tick-item.t)/3,n=Math.floor(f),a=item.path[Math.min(n,item.path.length-1)];
    actor.item.visible=true;actor.item.position.fromArray(blend(a,item.path[n+1]||a,f-n));actor.item.rotation.x=time*7;
   }
  }
  studio.camera(plan.mode,s,i,realDt);
  g.smoke.fields.length=0;
  for(const e of r.events)if(e.type==='cloud'&&e.t<=tick&&tick-e.t<13*hz)g.smoke.deploy(v(e.pos),Math.max(.0001,(tick-e.t)/hz));
  g.smoke.update(0);
  g.field.update(dt,time);
   advanceVisuals(s);
   if(continuous&&!silent&&tick>prev.tick){
    for(const e of audibleCrossed(r.events,prev,s,silent)){
     const at=sampleRound(r,r.live+e.t/hz);
     const mode=studio.mode==='auto'?cameraPlan(at):plan;
     emitAudio(r,e,at,mode);
    }
   }
   if(continuous&&!silent)for(let j=0;j<2;j++){
   const q=p[j],before=prev.p[j];
   if(!before.slide&&q.slide)audio.play('slide',0,v(q.pos),g.camera.position,g.yaw);
   if(Math.floor(q.walk/3.3)>Math.floor(before.walk/3.3)&&!q.slide&&q.grounded)audio.play('step',q.sprint>.4?1:0,v(q.pos),g.camera.position,g.yaw);
   if(!before.reload&&q.reload)audio.play('reload',g.tuned[q.weapon].reload);
  }
   screen.draw(g,dt||.001);studio.last=s;
 };
 return studio;
}
