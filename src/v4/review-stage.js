// Inspection stage uses the same WebGL renderer, field builders, light probe,
// atmospheric post-processing, effects, operator runtime and weapon library as play.
import * as T from 'three';
import {Screen} from '../renderer.js';
import {createField,prepareFieldTextures,FIELD_LAYOUT} from '../field.js';
import {createMeshBuilder} from '../field-mesh.js';
import {Effects,shade} from '../effects.js';
import {weapons as specs} from '../op-weapons.js';
import {weapons,defaults,clamp,skins} from '../data.js';
import {normalizeAttachments} from '../attachments.js';
import {meleeWeapons} from '../melee-data.js';
import './embedded.js';
import './originals.js';
import {v4Stats} from './assets.js';
import {soleDistances} from './review-feet.js';
import {wardrobeStats} from './wardrobe.js';
import {V4_LIST,getV4} from './catalog.js';
import {createV4Actor} from './actor.js';
import {ACTION,V4_ACTIONS,V4_FIRE_PHASES} from './motion-actions.js';
import {sampleTraversal} from './motion-traversal.js';
import {placeCamera,initialCamera,overlayBones,buildEnvelope} from './review-camera.js';

const tiers=['near','mid','far','original'],zero=[0,0,0],v=new T.Vector3();
const isRun=name=>/^(Rifle_)?Run(Back|Left|Right)?$/.test(name);
const inspectionHeights=[.72,1.42,1.76];
const isManual=new URLSearchParams(location.search).has('manual');
const integer=(n,limit)=>Number.isInteger(n)&&n>=0&&n<limit;
const number=(val,min,max)=>Number.isFinite(val)&&val>=min&&val<=max;
export function initialState(){
  return {
    actor:0,weapon:43,switchFrom:-1,skin:0,parts:[0,0,0,0,0],melee:-1,clip:'Rifle_Aim',armed:true,
    phase:0,speed:1,playing:!isManual,loop:true,tour:false,spin:false,fast:false,
    quality:3,map:4,lod:'near',compare:false,skeleton:false,stationary:false,
    clean:isManual,width:innerWidth,height:innerHeight,reference:false,
    sourceMotion:false,compareMotion:false,climbHeight:1.76,gauge:false
  };
}

// Screen.resize normally sizes the whole game window. The training viewport
// occupies only the left part. Render split views at identical pixel sizes.
class InspectionScreen extends Screen{
  resize(){
    if(!this.g||!this.view)return;
    const {state:s,host,composite}=this.view,q=this.grade;
    const split=s.compare||s.compareMotion?2:1,draw=split===2||s.skeleton;
    const w=s.clean?s.width:Math.max(2,host.clientWidth);
    const h=s.clean?s.height:Math.max(2,host.clientHeight);
    const scale=s.clean?1:Math.min(devicePixelRatio*q.ratio,q.height/h,Math.sqrt(q.height*q.height*1.78/(w*h)));
    const rh=Math.max(2,Math.round(h*scale)),rw=Math.max(2,Math.round(w*scale/split));
    if(this.canvas.width!==rw||this.canvas.height!==rh)this.r.setSize(rw,rh,false);
    if(draw&&(composite.width!==rw*split||composite.height!==rh)){
      composite.width=rw*split;composite.height=rh;
    }
    this.canvas.hidden=draw;composite.hidden=!draw;
    for(const c of [this.g.camera,this.g.handCamera]){
      c.aspect=rw/rh;c.updateProjectionMatrix();
    }
    this.width=rw;this.height=rh;this.film?.size(rw,rh);this.mirror?.size(rw,rh);
  }
}

// Select an open area of the unmodified collision map; the inspection rig faces
// north (-Z). Reserve space for a full stride, a slide, and an orbiting camera.
function pickOrigin(field,map){
  const [sx,sz]=map===4?[0,-31.6]:field.spawn;
  let best=-Infinity,point;
  for(let d=0;d<14;d+=1){
    const z=sz-Math.sign(sz)*d;
    for(const x of [sx,sx-3,sx+3,sx-6,sx+6,sx-10,sx+10]){
      if(field.floor(x,z,2,.52)>.04||field.ceiling(x,z,.05,.57)<4.4)continue;
      let r=Math.min(field.bound-Math.abs(x),field.bound-Math.abs(z),9);
      for(const b of field.boxes){
        if(b.dead||b.y1<.05||b.y0>4.6)continue;
        const dx=Math.max(0,b.x0-x,x-b.x1),dz=Math.max(0,b.z0-z,z-b.z1);
        r=Math.min(r,Math.hypot(dx,dz));
        if(r<3)break;
      }
      const score=r-.18*d-.055*Math.abs(sx-x);
      if(score>best){point=[x,z];best=score;}
      if(score>6.3||map===4&&score>4.5)return [x,z];
    }
  }
  return point||field.spawn;
}

// Only these two training fixtures are added to the field. Their dimensions
// are sampled from the motion path, and they borrow the live map materials.
function fixture(g,name,climbHeight=1.76){
  const {height:h,depth:d,width:w,ledge}=sampleTraversal(name,0,name==='Climb'?{climbHeight}:{});
  const base=new T.Group(),m=createMeshBuilder({}),{box,bar,pipe}=m;
  const grey=0x545a5b,edge=0xcc9138;
  if(name==='Vault'){
    box(0,h/2,0,w,h,d,0xb5b3a8,'concrete');
    box(0,.095,0,w+.022,.19,d+.22,0xada99f,'concrete');
    for(const side of [-1,1]){
      const z=side*(d/2+.002);
      box(0,h*.65,z,w-.035,.207,.004,0x393e3f,'paint');
      for(let i=-4;i<=4;i++){
        const x=i*.208;
        bar([x-.06,h*.65-.071,z*1.019],[x+.06,h*.65+.071,z*1.019],.088,edge,'paint',.007);
      }
      for(const sign of [-1,1]){
        const x=sign*(w*.5-.07);
        pipe([x,h*.65,z],[x,h*.65,z+side*.01],.024,grey,'metal',8);
      }
    }
  }else if(h>1.6){
    const inset=.025;
    box(0,h/2,0,w,h-.002,d,0xb0b4b3,'concrete');
    for(const side of [-1,1]){
      box(0,h-.028,side*(d*.5+.002),w,.056,.004,0xdb862a,'paint');
      box(side*(w*.5+.002),h-.028,0,.004,.056,d,0xdb862a,'paint');
      for(const y of [.3,h*.5,h-.22])for(const i of [-1,1]){
        pipe([i*w*.38,y,side*d*.5],[i*w*.38,y,side*(d*.5+.004)],inset,grey,'metal',10);
      }
    }
  }else{
    box(0,h/2,0,w-.1,h-.035,d-.098,0xd8c8a8,'wood');
    for(const s of [-1,1]){
      for(const k of [-1,1]){
        const x=s*(w/2-.054),z=k*(d/2-.055);
        box(x,h/2,z,.108,h,.109,0xcab797,'wood');
        box(x,h/2,k*(d/2-.015),.096,h,.032,grey,'paint');
        box(x,h/2,k*(d/2-.032),.077,h,.065,0x626761,'metal');
        box(0,h/2+s*(h/2-.068),z,w,.125,.11,0xe3d2ac,'wood');
        box(x,h/2+k*(h/2-.068),0,.108,.125,d-.218,0xe4d2a5,'wood');
        for(const y of [.071,h*.5,h-.075]){
          pipe([x,y,k*(d/2)],[x,y,k*(d/2+.012)],.016,grey,'metal',8);
        }
      }
      const z=s*(d/2-.026);
      for(const r of [-1,1])bar([-.84,h*.5+r*Math.min(.523,h*.29),z],[.84,h*.5-r*Math.min(.523,h*.29),z],.102,0xb5a889,'wood',.045);
      box(s*(w*.5-.04),h/2,0,.032,h-.11,.087,grey,'metal');
      box(w*.32*s,h/2,0,.054,h,d+.002,grey,'paint');
      box(0,h-.021,s*d*.385,w-.21,.043,.082,edge,'paint');
    }
    for(let i=-4;i<=4;i++)box(i*.202,h-.015,0,.199,.029,d-.224,0xd8c7a4,'wood');
  }
  const materials={};
  for(const key of ['wood','metal','paint','concrete']){
    materials[key]=g.field.root.getObjectByName('Terrain · '+key)?.material||
      g.field.root.getObjectByName('Terrain · metal')?.material;
  }
  m.finish(base,materials);
  base.name='Inspection / '+name;base.visible=false;
  base.userData={height:h,depth:d,width:w,ledge};
  base.position.copy(g.origin);base.position.z-=ledge+d/2;
  g.scene.add(base);return base;
}

function disposeFixture(mesh){
  mesh.removeFromParent();
  mesh.traverse(n=>n.geometry?.dispose());
}
// Fixed in the world: a planted boot must remain over the same ticks as the
// body moves. The long/short ticks repeat at half-metre/decimetre spacing.
function makeGauge(g){
  const ruler=new T.Group(),m=createMeshBuilder({}),{box}=m;
  for(const side of [-1,1]){
    box(side*.52,.017,0,.010,.003,18.01,0xdce3e4,'paint');
    for(let i=-90;i<=90;i++){
      const major=i%5===0,len=major?.17:.081;
      box(side*(.52-len*.5),.017,i*.1,len,.003,major?.017:.009,
        major?0xff9b4b:0xdbe9e7,'paint');
    }
  }
  m.finish(ruler,{paint:g.field.root.getObjectByName('Terrain · paint')?.material||
    g.field.root.getObjectByName('Terrain · metal').material});
  ruler.traverse(mesh=>{mesh.castShadow=false;});
  ruler.name='Inspection / 10 cm ground ruler';ruler.visible=false;
  g.scene.add(ruler);return ruler;
}

function countVisible(root){
  const out={body:0,weapon:0,meshes:0,total:0};
  function scan(n,isWeapon=false){
    if(!n.visible)return;
    const carried=isWeapon||n.userData.v4Weapon===true;
    if(n.isMesh){
      const geo=n.geometry,count=geo.index?.count??geo.attributes.position.count;
      const drawn=Math.max(0,Math.min(count-geo.drawRange.start,geo.drawRange.count));
      const tris=drawn/3*(n.isInstancedMesh?n.count:1);
      out[carried?'weapon':'body']+=tris;out.total+=tris;out.meshes++;
    }
    for(const child of n.children)scan(child,carried);
  }
  scan(root);return out;
}

export class ReviewStage{
  constructor(host,progress){
    if(weapons.length!==specs.length||weapons.some((w,i)=>w.name!==specs[i].name||i!==w.id))throw Error('枪械数据与模型清单不一致');
    const canvas=document.createElement('canvas'),composite=document.createElement('canvas');
    this.host=host;this.progress=progress;
    this.canvas=canvas;this.composite=composite;this.state=initialState();this.camera=initialCamera();
    canvas.id='gameCanvas';composite.id='composite';
    host.prepend(canvas,composite);
    this.ctx=composite.getContext('2d',{alpha:false});
    this.profile={...defaults,quality:this.state.quality,autoScale:0,resolution:100,limit:4};
    const screen=this.screen=new InspectionScreen(canvas,this.profile);
    screen.view=this;this.switchMs=0;this.frameMs=0;this.lastFrame=null;
    this.loadTime=performance.now();
  }
  async start(options={}){
    this.progress('正在解码游戏地图材质');
    await prepareFieldTextures();
    this.progress('正在构建战区与光照');
    await this.configure(options);
    await this.screen.r.compileAsync(this.g.scene,this.g.camera);
    this.frame();
    this.initialMs=performance.now()-this.loadTime;
  }
  closeMap(){
    this.model?.dispose();this.original?.dispose();this.original=this.model=null;
    const g=this.g;if(!g)return;
    this.screen.clear();
    for(const o of Object.values(g.fixtures))disposeFixture(o);
    disposeFixture(g.gauge);
    g.fx.dispose();g.shadow.material.dispose();g.shadow.geometry.dispose();
    g.sun.shadow.dispose();
    g.field.dispose();g.scene.clear();g.handScene.clear();this.g=null;
  }
  async openMap(){
    this.closeMap();
    const screen=this.screen,{map,quality}=this.state;
    const g=this.g={map,scene:new T.Scene(),handScene:new T.Scene(),
      camera:new T.PerspectiveCamera(36,1,.023,510),
      handCamera:new T.PerspectiveCamera(60,1,.012,5),time:0,yaw:0,
      // Inspection uses the game's external view path, with no viewmodel.
      legs:{root:new T.Group()},drone:true,profile:this.profile};
    g.legs.root.visible=false;
    g.field=createField(g.scene,map,()=>{},quality);
    g.snow=g.field.theme==='snow';g.cold=g.snow||g.field.theme==='port';
    const [x,z]=pickOrigin(g.field,map);
    g.origin=new T.Vector3(x,g.field.floor(x,z,.1,.17),z);
    g.camera.position.copy(g.origin).add(v.set(0,1.3,-3.5));
    g.camera.lookAt(x,.94,z);
    g.fx=new Effects(g.scene,g.handScene,g.camera,this.profile);
    g.shadow=shade(g.scene,1.04,.87,.72);g.shadow.visible=false;
    g.fixtures={Climb:fixture(g,'Climb',this.state.climbHeight),Vault:fixture(g,'Vault')};
    g.gauge=makeGauge(g);
    screen.lights(g);screen.configure(g);
    await g.field.ready;
    screen.probe(g);
    this.progress('正在加载干员、装备与动作');
  }
  async setQuality(){
    const {screen,g}=this;
    for(const m of [this.model,this.original])if(m)m.root.visible=false;
    for(const obj of Object.values(g.fixtures))obj.visible=false;
    g.gauge.visible=false;
    g.shadow.visible=false;
    await g.field.setQuality(this.state.quality);
    screen.configure(g);
  }
  async createModel(lod){
    const {actor,weapon,skin,parts}=this.state;
    const model=createV4Actor(this.g.scene,{actor},weapon,skin,parts,
      {lod,camera:this.g.camera,autoLOD:false});
    try{
      await model.ready;
      if(!model.rig)throw Error('干员骨架未就绪');
      model.root.visible=true;
      return model;
    }catch(error){model.dispose();throw error;}
  }
  normalize(opts){
    const old=this.state,s={...old};
    for(const [key,count] of [['weapon',weapons.length],['skin',skins.length],['map',FIELD_LAYOUT.length],['quality',6]]){
      if(opts[key]===undefined)continue;
      if(!integer(opts[key],count))throw RangeError('无效选项 '+key+' '+opts[key]);
      s[key]=opts[key];
    }
    if(opts.actor!==undefined){
      const a=getV4(opts.actor);
      if(a.index!==opts.actor&&a.id!==opts.actor)throw RangeError('未知干员 '+opts.actor);
      s.actor=a.index;
    }
    if(opts.lod!==undefined){
      if(!tiers.includes(opts.lod))throw RangeError('未知层级 '+opts.lod);
      s.lod=opts.lod;
    }
    if(opts.clip!==undefined){
      const act=ACTION[opts.clip];if(!act?.name)throw RangeError('未知动作 '+opts.clip);
      s.clip=act.name;s.armed=act.armed;s.melee=act.melee;
    }
    if(opts.melee!==undefined){
      if(opts.melee!==-1&&!integer(opts.melee,meleeWeapons.length))throw RangeError('未知近战 '+opts.melee);
      s.melee=opts.melee;
    }
    for(const key of ['compare','skeleton','clean','armed','loop','playing','stationary','reference','fast','tour','spin','sourceMotion','compareMotion','gauge']){
      if(opts[key]!==undefined)s[key]=Boolean(opts[key]);
    }
    for(const [key,min,max] of [['width',2,8192],['height',2,8192],['phase',0,1],['speed',.01,8]]){
      if(opts[key]===undefined)continue;
      if(!number(opts[key],min,max))throw RangeError('无效选项 '+key+' '+opts[key]);
      s[key]=opts[key];
    }
    if(s.clean){s.playing=false;s.spin=false;s.tour=false;s.reference=false;}
    if(s.clip!=='Switch')s.switchFrom=-1;
    else if(opts.switchFrom!==undefined){
      if(!integer(opts.switchFrom,weapons.length)&&opts.switchFrom!==-1)throw RangeError('无效的起始枪械');
      s.switchFrom=opts.switchFrom;
    }else if(s.clean&&(opts.clip!==undefined||opts.clean!==undefined))s.switchFrom=-1;
    else if(!s.clean&&(old.clip!==s.clip||old.weapon!==s.weapon||s.switchFrom<0)){
      s.switchFrom=old.weapon!==s.weapon?old.weapon:weapons[s.weapon].base===5?43:93;
    }
    if(opts.climbHeight!==undefined){
      if(!inspectionHeights.includes(opts.climbHeight))throw RangeError('请选择 0.72、1.42 或 1.76 米');
      s.climbHeight=opts.climbHeight;
    }
    if(!isRun(s.clip)||opts.compare||opts.reference||opts.sourceMotion!==undefined)s.compareMotion=false;
    if(opts.compareMotion&&isRun(s.clip)){
      s.compareMotion=true;s.compare=false;s.sourceMotion=false;s.reference=false;
    }
    if(opts.reference)s.compare=false;
    if(opts.compare)s.reference=false;
    if(s.compare&&s.lod==='original')s.lod='near';
    if(!ACTION[s.clip].stride)s.gauge=false;
    if(s.gauge)s.stationary=false;
    s.parts=normalizeAttachments(weapons[s.weapon],opts.parts===undefined?s.parts:opts.parts);
    return s;
  }
  async configure(opts={}){
    const started=performance.now(),prev={...this.state},s=this.normalize(opts);
    const map=!this.g||s.map!==prev.map,actor=map||s.actor!==prev.actor;
    const weapon=actor||s.weapon!==prev.weapon||s.skin!==prev.skin||String(s.parts)!==String(prev.parts);
    Object.assign(this.state,s);
    this.profile.actor=s.actor;this.profile.quality=s.quality;this.profile.map=s.map;
    if(map)await this.openMap();
    else if(s.quality!==prev.quality)await this.setQuality();
    if(actor||!this.model){
      const old=this.model;this.model=await this.createModel(s.lod);old?.dispose();
    }else if(s.lod!==prev.lod)await this.model.setLOD(s.lod);
    const leftLod=s.compare?'original':s.compareMotion?s.lod:null;
    if(leftLod&&(actor||!this.original)){
      const old=this.original;this.original=await this.createModel(leftLod);old?.dispose();
    }else if(leftLod&&this.original.lod!==leftLod){
      await this.original.setLOD(leftLod);
    }else if(!leftLod&&this.original){
      this.original.dispose();this.original=null;
    }
    for(const m of [this.model,this.original]){
      if(!m)continue;
      if(weapon)m.setWeapon(s.weapon,s.skin,s.parts);
      m.setMelee(s.melee);
    }
    if(weapon||prev.clip!==s.clip||prev.armed!==s.armed||prev.melee!==s.melee||prev.lod!==s.lod||
      prev.compareMotion!==s.compareMotion||prev.sourceMotion!==s.sourceMotion||prev.climbHeight!==s.climbHeight)this.envelope=null;
    this.screen.resize();
    this.frame();
    this.switchMs=performance.now()-started;
    return this.snapshot();
  }
  snapshot(){return {...this.state,parts:[...this.state.parts]};}
  position(act,phase,opt){
    const g=this.g,state=this.state;
    const {cycle=0,stationary=state.stationary,offset=zero}=opt;
    const climbHeight=opt.climbHeight??state.climbHeight;
    const p=sampleTraversal(act.name,phase,act.name==='Climb'?{climbHeight}:{});
    if(p&&Math.abs(g.fixtures[act.name].userData.height-p.height)>1e-6){
      disposeFixture(g.fixtures[act.name]);
      g.fixtures[act.name]=fixture(g,act.name,climbHeight);
    }
    g.gauge.visible=Boolean((opt.gauge??state.gauge)&&act.stride>0&&!stationary);
    if(g.gauge.visible){
      g.gauge.position.copy(g.origin).add(v.fromArray(offset));
      g.gauge.rotation.y=Math.atan2(-act.dx,-act.dz);
    }
    const travel=stationary?0:cycle+phase;
    const slide=!stationary&&act.name.endsWith('Slide')?3.48*(1-(1-phase)**2.18):0;
    for(const [key,obj] of Object.entries(g.fixtures)){
      obj.visible=act.name===key;
      if(obj.visible)obj.position.copy(g.origin).add(v.fromArray(offset)).z-=p.ledge+p.depth/2;
    }
    const pos=v.fromArray(offset).add(g.origin);
    pos.x+=p?p.x:act.dx*travel;
    // Glove's supplied inspection stance has its soles 12–16 mm below
    // the bind plane. Shift both entire roots equally; leave all keys intact.
    pos.y+=p?p.y:act.name==='Glove'?.016:0;pos.z+=p?p.z:act.dz*travel-slide;
    for(const model of [this.model,this.original])if(model){
      model.root.visible=true;
      model.root.position.copy(pos);
      model.root.updateMatrixWorld(true);
    }
    g.shadow.visible=true;
    g.shadow.position.copy(pos);g.shadow.position.y=g.origin.y+offset[1]+.017;
    if(p&&-p.z>p.ledge&&-p.z<p.ledge+p.depth)g.shadow.position.y+=p.height;
    g.shadow.material.opacity=.67*clamp(1-1.3*(pos.y-g.shadow.position.y));
    if(act.name.includes('Jump')){
      const flight=clamp((phase-.15)/.67);
      g.shadow.material.opacity*=1-.82*Math.sin(flight*Math.PI);
    }
    g.shadow.scale.z=/Prone|Crawl/.test(act.name)?1.97:1;
    return p;
  }
  muzzle(act,phase,opt){
    const fx=this.g.fx;
    if(this.flared){fx.update(.6);this.flared=false;}
    if(act.name!=='Rifle_Fire'||!this.state.armed||opt.flash===false)return;
    const shot=V4_FIRE_PHASES.find(t=>phase>=t&&(phase-t)*act.duration<.054);
    if(shot===undefined)return;
    fx.muzzle(this.model.getMuzzle(v),this.model);
    // Seek the game's short-lived particle instead of integrating from the
    // previous frame. Left and right views share one flash and one light state.
    for(const particle of fx.sprites)if(particle.visible){
      particle.age=(phase-shot)*act.duration;particle.angle=shot*8.04;particle.spin=0;
    }
    fx.update(0);this.flared=true;
  }
  drawPass(model,x,overlay){
    const {g,screen,state:s}=this;
    this.model.root.visible=model===this.model;
    if(this.original)this.original.root.visible=model===this.original;
    // An exposure buffer and a reflection cannot leak from a previous model
    // when comparing, pausing or scrubbing the clock backwards.
    if(screen.film)screen.film.values.sunVisible.value=g.field.ray(g.camera.position,screen.lightDir,170)?0:1;
    if(screen.mirror)screen.mirror.last=-1;
    if(screen.weather)screen.weather.last=-1;
    if(s.compare||s.compareMotion||s.clean||!s.playing||screen.lastShadow>g.time)screen.r.shadowMap.needsUpdate=true;
    screen.draw(g,0);
    if(overlay){
      const {ctx,canvas}=this;
      ctx.save();ctx.translate(x,0);ctx.drawImage(canvas,0,0);
      if(s.skeleton)overlayBones(ctx,g.camera,model,canvas.width,canvas.height);
      ctx.restore();
    }
    return {calls:screen.calls,triangles:screen.tris};
  }
  frame(opts={}){
    if(!this.model||!this.g)throw Error('请先等待 v4Review.ready');
    const now=performance.now(),{state:s,g,model,original}=this;
    const act=ACTION[s.clip],phase=clamp(opts.phase??s.phase);
    if(!Number.isFinite(phase))throw RangeError('动作相位无效');
    s.phase=phase;this.lastCycle=opts.cycle||0;
    g.time=opts.clock??((opts.cycle||0)+phase)*act.duration;
    g.field.update(0,g.time);
    const path=this.position(act,phase,opts);
    const armed=s.armed&&act.armed&&s.melee<0;
    // Use the previous game weapon on the descent. The selected gun and
    // its finish and attachments enter at the low point of the authored arc.
    const from=s.clip==='Switch'&&s.switchFrom>=0&&phase<.46;
    const weaponId=from?s.switchFrom:s.weapon;
    const input={clip:s.clip,phase,armed,melee:s.melee,meleeHeavy:s.clip==='MeleeHeavy',
      weaponId,time:phase*act.duration,physical:false,
      sourceMotion:!s.compareMotion&&(s.clean||isRun(s.clip))&&Boolean(opts.sourceMotion??s.sourceMotion),
      climbHeight:path?.height};
    if(!s.clean&&!this.envelope){
      this.envelope=buildEnvelope(model,act,input);
      if(s.compareMotion)this.envelope.push(...buildEnvelope(original,act,{...input,sourceMotion:true}));
    }
    for(const m of [model,original]){
      if(!m)continue;
      if(m.root.userData.weapon!==weaponId)m.setWeapon(weaponId,from?0:s.skin,from?null:s.parts);
      m.update(0,s.compareMotion&&m===original?{...input,sourceMotion:true}:input);
      m.root.updateMatrixWorld(true);
    }
    this.distance=placeCamera(g.camera,model,act,phase,armed,
      {envelope:s.clean?null:this.envelope,...this.camera,...opts});
    this.muzzle(act,phase,opts);
    const overlay=Boolean(original)||s.skeleton;
    const floorY=g.origin.y+(opts.offset?.[1]||0);
    const soles=g.gauge.visible?{primary:soleDistances(model,floorY),
      reference:original?soleDistances(original,floorY):null}:null;
    const reference=original?countVisible(original.root):null;
    const current=countVisible(model.root);
    const left=original?this.drawPass(original,0,overlay):null;
    const right=this.drawPass(model,original?this.canvas.width:0,overlay);
    if(original)original.root.visible=false;
    this.frameMs=performance.now()-now;
    this.lastFrame={current,reference,soles,right,left,ms:this.frameMs,phase,clip:s.clip,
      sourceMotion:input.sourceMotion,compareMotion:s.compareMotion,climbHeight:path?.height,groundGauge:g.gauge.visible};
    return overlay?this.composite:this.canvas;
  }
  stats(){
    const {screen,state:s}=this,info=screen.r.info;
    return {...this.lastFrame,initialMs:this.initialMs,switchMs:this.switchMs,
      width:screen.width*(s.compare||s.compareMotion?2:1),height:screen.height,quality:s.quality,
      gpu:screen.gpu,gl:screen.r.capabilities.isWebGL2?'WebGL2':'WebGL',
      hdr:!!screen.film,assets:v4Stats(),wardrobe:wardrobeStats(),memory:{...info.memory,programs:info.programs?.length},
      heap:performance.memory?.usedJSHeapSize,origin:this.g?.origin.toArray()};
  }
  dispose(){
    this.closeMap();
    this.screen.r.dispose();
    this.canvas.remove();this.composite.remove();
  }
}
export {V4_LIST,V4_ACTIONS,weapons};
