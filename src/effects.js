import {boreJets} from './muzzle.js';
import * as T from 'three';
import {clamp,rand} from './data.js';
import {particleMaps,BillboardStream,fragmentBatch} from './effects-batches.js';

const vec=()=>new T.Vector3(),dummy=new T.Object3D(),tint=new T.Color();
const UP=new T.Vector3(0,1,0),FORWARD=new T.Vector3(0,0,1),RIGHT=new T.Vector3(1,0,0);
const TAU=Math.PI*2,N=vec(),U=vec(),V=vec(),dirTmp=vec(),origin=vec(),velocity=vec(),tmp=vec();
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z);
const countCap=[143,162,181],sparkCap=[145,167,189],frameCap=[85,112,150],puffCap=[12,16,21];
const baseColors={wood:0x986343,glass:0x9cd6e3,dirt:0xb79975,metal:0x66696a,water:0x7daaba,smoke:0x6c6861,
  concrete:0xb7afa1,stone:0xa3917b,asphalt:0x746c64};
const HIT={
  // count, bright core, outer tint, velocity, persistence, width, flash diameter
  plate:[5,0xfff5df,0xe1ac72,4.54,.137,.012,.198],
  hit:[4,0xe3b29a,0x8f5940,2.39,.093,.009,.114],
  crit:[7,0xffebca,0xffa750,4.86,.145,.013,.196],
  down:[8,0xffd0a2,0xe4864d,4.11,.136,.012,.21],
  finish:[10,0xffead4,0xffae72,5.47,.163,.014,.242]
};
const ROCK=0,SPARK=1,PLATE=2;
const makeChip=()=>({p:vec(),v:vec(),color:new T.Color(),width:0,length:0,g:0,life:0,age:0,drag:0,spin:0,type:0,phase:0,bounced:false});
const makeSprite=()=>({visible:false,anchor:null,position:vec(),v:vec(),color:new T.Color(),size:0,age:0,life:0,opacity:0,mode:0,angle:0,spin:0,limit:0,priority:false});
function fan(a,count,bias,up=1){
  return velocity.copy(U).multiplyScalar(Math.cos(a)*count)
    .addScaledVector(V,Math.sin(a)*count*up).addScaledVector(N,bias);
}
// A shot may arrive before the simulation step that draws it. Show its leading
// edge on that frame instead of ageing past the entire flash on a slow frame.
function advance(age,dt,life){
  if(dt>.32)return age+dt;
  const next=age+dt;
  if(age<0)return Math.min(0,next);
  if(age===0)return Math.min(next,.011,life*.18);
  return age<life*.2?Math.min(next,life*.64):next;
}

export function shade(scene,w,d,opacity=.7){
 const m=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:particleMaps().shadow,transparent:true,opacity,color:0x100c0a,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
 m.rotation.x=-Math.PI/2;scene.add(m);return m;
}

export class Effects{
 constructor(scene,handScene,camera=null,profile=null){
  this.scene=scene;this.camera=camera;this.profile=profile;
  this.chips=[];this.free=Array.from({length:426},makeChip);
  this.debris=fragmentBatch(scene,181,'rock');
  this.sparks=fragmentBatch(scene,224,'spark');
  this.plates=fragmentBatch(scene,56,'plate');
  this.batches=[this.debris,this.sparks,this.plates];this.occupancy=[0,0,0];
  this.sprites=Array.from({length:54},makeSprite);
  this.clouds=new BillboardStream(scene,44,false);this.glares=new BillboardStream(scene,54,true);
  this.traces=Array.from({length:16},()=>({p:vec(),v:vec(),distance:0,age:1,life:0,enemy:false}));
  this.cracks=Array.from({length:6},()=>({p:vec(),time:-1}));
  this.lastHit=vec();this.lastHitTime=-1;this.lastKind='';
  this.lastDust=vec();this.lastDustTime=-1;this.crackCursor=0;
  this.cursor=0;this.traceCursor=0;this.pulseCursor=0;this.time=0;
  this.lightTime=0;this.lightEnergy=0;
  this.torch=new T.PointLight(0xff8d33,0,17,1.76);scene.add(this.torch);
  this.flash=new T.Sprite(new T.SpriteMaterial({map:particleMaps().glow,blending:T.AdditiveBlending,depthWrite:false,depthTest:true,transparent:true,toneMapped:false}));
  this.flash.name='Bore flash';this.flash.visible=false;
  this.jets=boreJets();this.boreAxis=vec();this.flashRoll=0;
  handScene.add(this.flash,this.jets);this.flashTime=0;this.flashPeak=0;this.flashOrigin=null;
  this.glint=new T.PointLight(0xffa65e,0,1.12);handScene.add(this.glint);
  this.scars=Array.from({length:12},()=>{const q=shade(scene,1,1,1);q.visible=false;return q;});
  this.scar=0;this._resetFrame();
 }
 _resetFrame(){
  const grade=this.profile?.quality??1;
  this.tier=grade<2?0:grade<4?1:2;
  this.fragmentsLeft=frameCap[this.tier];this.cloudsLeft=puffCap[this.tier];
  this.confirmLeft=51;this.strikesLeft=5;this.blasts=0;this.impactFlashes=0;
 }
 _basis(p,direction,shot=false){
  if(finite(direction)&&direction.x**2+direction.y**2+direction.z**2>.0001)N.copy(direction).normalize().multiplyScalar(shot?-1:1);
  else if(this.camera)N.subVectors(this.camera.position,p).normalize();
  else N.copy(FORWARD);
  if(N.lengthSq()<.001)N.copy(FORWARD);
  U.crossVectors(Math.abs(N.y)>.93?RIGHT:UP,N).normalize();V.crossVectors(N,U).normalize();
 }
 _size(p){
  if(!this.camera)return 1;
  const distance=this.camera.position.distanceTo(p);
  const lens=Math.max(1,Math.abs(this.camera.projectionMatrix?.elements[5]||1)*.74);
  return clamp(.51+distance*.044/lens,.56,2.04);
 }
 // Scale the contact response independently of the terrain, so the same
 // hit seen through a long optic does not fill the entire sight with sparks.
 _contactSize(p){
  if(!this.camera)return 1;
  const projection=Math.abs(this.camera.projectionMatrix?.elements[5]||1);
  const angular=this.camera.position.distanceTo(p)/Math.max(1,projection);
  return Math.min(this._size(p),Math.max(.075,angular*.31));
 }
 // Use a priority reserve for short confirmation flashes and sharp plate
 // fragments. A wall collapse must not starve the next direct impact.
 _cloud(pos,v,size,life,color,opacity,mode,limit,delay=0,priority=false,angle=NaN){
  if(!finite(pos)||!(life>0)||!(size>0)||(!priority&&this.cloudsLeft<=0))return;
  let s;
  if(priority)s=this.sprites[this.pulseCursor++%10];
  else{
    this.cloudsLeft--;
    // Prefer expired slots, then replace one old puff. The search is bounded.
    for(let i=0;i<5;i++){
      s=this.sprites[10+this.cursor++%44];
      if(!s.visible)break;
    }
  }
  s.anchor=null;s.visible=true;s.position.copy(pos);
  if(finite(v))s.v.copy(v);else s.v.set(0,0,0);
  s.color.setHex(color);
  if(mode===1)s.color.multiplyScalar(1.85);
  s.size=size;s.age=-delay;s.life=life;s.opacity=opacity;s.mode=mode;s.limit=limit;s.priority=priority;
  s.angle=Number.isFinite(angle)?angle:rand(0,TAU);s.spin=rand(-.73,.73);return s;
 }
 puff(pos,v,size,life,color,opacity,hot=false,flash=false){
  this._cloud(pos,v,size,life,color,opacity,flash?1:hot?2:0,flash?.14:.19);
 }
 _emit(point,v,color,width,life,type,length,g,drag=2,delay=0,confirm=false){
  if(!this.free.length||!(life>0)||!finite(point)||!finite(v))return;
  if(confirm){if(this.confirmLeft<=0)return;}
  else if(this.fragmentsLeft<=0||this.free.length<=37)return;
  if(type===ROCK&&this.occupancy[ROCK]>=countCap[this.tier])return;
  if(type===SPARK&&this.occupancy[SPARK]>=sparkCap[this.tier]-(confirm?0:20))return;
  if(type===PLATE&&this.occupancy[PLATE]>=56)return;
  if(confirm)this.confirmLeft--;else this.fragmentsLeft--;
  const e=this.free.pop();e.type=type;e.p.copy(point);e.v.copy(v);
  if(color?.isColor)e.color.copy(color);else e.color.setHex(color);
  e.width=width;e.length=length;e.g=g;e.drag=drag;e.age=-delay;e.life=life;
  e.spin=rand(-8,8);e.phase=rand(0,TAU);e.bounced=false;
  this.occupancy[type]++;this.chips.push(e);
 }
 shard(p,v,color,width,life,hot=false,length=0,g=16){
  this._emit(p,v,color,width,life,hot?SPARK:ROCK,length,g);
 }
 armorCrack(point,dir=null){
  if(!finite(point))return;
  // 'crack' and the explicit armour break callback may describe the same hit.
  for(const a of this.cracks)if(this.time-a.time<.045&&a.p.distanceToSquared(point)<.0676)return;
  const seen=this.cracks[this.crackCursor++%this.cracks.length];seen.p.copy(point);seen.time=this.time;
  this._basis(point,dir,true);
  const scale=this._contactSize(point);
  origin.copy(point).addScaledVector(N,.064*scale);
  this._cloud(origin,null,.293*scale,.061,0xe2f1fb,.58,1,.038,0,true,-.18);
  this._cloud(origin,velocity.copy(N).multiplyScalar(.31).addScaledVector(UP,.32),.46*scale,.198,0xa9aca7,.43,0,.048);
  // Ceramic plates kick out a few cold-grey splinters. They tumble and
  // slow quickly. Only the smallest fragments keep a bright leading edge.
  const count=7+this.tier,theta=rand(0,TAU);
  for(let i=0;i<count;i++){
    const a=theta+(i%2?Math.PI:0)+rand(-1.06,1.06);
    fan(a,1,rand(.25,.81),.84).addScaledVector(UP,.11).normalize();
    const len=rand(.032,.086)*scale;
    tmp.copy(origin).addScaledVector(velocity,.043*scale);
    velocity.multiplyScalar(rand(2.15,4.84)*scale);
    this._emit(tmp,velocity,i%4===0?0xbfcad1:i%3===0?0x3f5057:0x798b93,
      len*rand(.32,.68),rand(.187,.363),PLATE,len,13.8,4.7,i%3===0?.021:0,true);
  }
  for(let i=0;i<5;i++){
    const a=theta+TAU*(i+rand(.06,.83))/5;
    fan(a,1,.39,.58).normalize();
    tmp.copy(origin).addScaledVector(velocity,.064*scale);
    this._emit(tmp,velocity.multiplyScalar(rand(3.8,6.2)*scale),i%2?0xffc586:0xe7f4ff,
      .012*scale,rand(.09,.152),SPARK,rand(.049,.128)*scale,5.82,4.61,i%2*.009,true);
  }
 }
 strike(point,dir=null,kind='hit'){
  if(kind==='crack'){this.armorCrack(point,dir);return;}
  if(!finite(point))return;
  const final=kind==='down'||kind==='finish',critical=kind==='finish'||kind==='crit';
  if(!final&&(this.strikesLeft<=0||this.confirmLeft<24))return;
  if(this.lastHitTime===this.time&&kind===this.lastKind&&this.lastHit.distanceToSquared(point)<.082)return;
  this.lastHit.copy(point);this.lastHitTime=this.time;this.lastKind=kind;
  this.strikesLeft--;
  const [n,core,hue,force,life,width,size]=HIT[kind]||HIT.hit;
  const scale=this._contactSize(point),phase=rand(-.54,.54),plate=kind==='plate';
  this._basis(point,dir,true);
  origin.copy(point).addScaledVector(N,.063*scale);
  this._cloud(origin,null,size*scale,critical?.061:.052,core,kind==='hit'?.196:.48,1,final?.032:.027,0,true,phase);
  for(let i=0;i<n;i++){
    const a=phase+(i%3===0?Math.PI:0)+rand(-1.06,1.06);
    const fabric=kind==='hit'||!plate&&(i%2===1||i===2);
    fan(a,1,rand(.09,.61),critical?.87:.69).addScaledVector(UP,critical?.213:.09).normalize();
    tmp.copy(origin).addScaledVector(velocity,scale*(final?.066:.036));
    velocity.multiplyScalar(scale*force*rand(.59,1.31));
    const delay=final&&i%3===0?.026:critical&&i%3===0?.014:0;
    if(fabric)this._emit(tmp,velocity,i%2?0x534a40:0x764f43,rand(.016,.036)*scale,.199,ROCK,0,11,4.8,delay,true);
    else this._emit(tmp,velocity,i%3===0?core:hue,width*scale*rand(.79,1.23),life*rand(.78,1.32),
      SPARK,scale*rand(.037,plate?.112:critical?.151:.103),final?7:5,4.69,delay,true);
  }
  if(plate){
    for(let i=0;i<2;i++){
      fan(i*Math.PI+phase,1,.39).multiplyScalar(2.48*scale);
      this._emit(origin,velocity,0x8597a5,.022*scale,.163,PLATE,.049*scale,10,3.35,0,true);
    }
  }else if(final){
    tmp.copy(origin).addScaledVector(U,.076*scale).addScaledVector(V,.06*scale);
    this._cloud(tmp,velocity.copy(U).multiplyScalar(.51).addScaledVector(UP,.34),scale*.412,.211,0x766559,.45,0,.044);
  }else{
    this._cloud(origin,velocity.copy(N).multiplyScalar(.27).addScaledVector(UP,.31),scale*.31,.181,0x8e7d70,.415,0,.032);
  }
 }
 burst(p,n,kind='concrete',count=8){
  if(!finite(p))return;
  if(kind==='body'){this.strike(p,finite(n)?dirTmp.copy(n).negate():null,'hit');return;}
  const smoke=kind==='smoke',metal=kind==='metal',glass=kind==='glass',rock=kind==='concrete'||kind==='stone'||kind==='asphalt';
  if(!smoke&&this.fragmentsLeft<=0&&this.cloudsLeft<=0)return;
  const base=baseColors[kind]||0xb1a897;
  this._basis(p,n);
  origin.copy(p).addScaledVector(N,.046);
  if(smoke){
    this._cloud(origin,velocity.copy(N).multiplyScalar(.4).addScaledVector(UP,1.01),1.57,1.41,base,.57,0,.144);return;
  }
  const pellets=count<=3;
  const repeated=this.time-this.lastDustTime<.057&&p.distanceToSquared(this.lastDust)<.092;
  const k=Math.min(this.fragmentsLeft,17,Math.max(1,Math.ceil(count*(repeated?.55:1))));
  const scale=this._size(p);
  const hotCount=metal?Math.ceil(k*.8):rock?Math.min(k,Math.ceil(k*.29)):0;
  const phase=rand(0,TAU);
  for(let i=0;i<k;i++){
    const hot=i<hotCount;
    const a=phase+(i+.42*Math.random())*2.39996;
    fan(a,rand(.57,1.13),rand(.28,1.35)).addScaledVector(UP,.186).normalize();
    if(hot){
      const speed=metal?rand(5.8,13.5):rand(3.48,7.48);
      this._emit(origin,velocity.multiplyScalar(speed),i%3===0?0xffeeae:metal?0xffac3c:0xf3a75e,
        scale*(metal?.017:.014),rand(.14,metal?.34:.246),SPARK,rand(.076,metal?.294:.16)*scale,13.55,3.7,i%4===3?.024:0);
    }else{
      tint.setHex(base).multiplyScalar(rand(.49,1.38));
      const width=rand(.024,.065)*scale;
      this._emit(origin,velocity.multiplyScalar(rand(1.35,5.13)),tint,width,rand(.23,.71),glass?PLATE:ROCK,
        glass?width*1.94:0,16,2.1);
    }
  }
  if(!repeated&&(!pellets||this.impactFlashes<3)){
   this.lastDust.copy(p);this.lastDustTime=this.time;
   this._cloud(origin,velocity.copy(N).multiplyScalar(.48).addScaledVector(UP,.42),rand(.39,.73)*scale,
     rand(.321,.577),metal?0xa29b91:base,glass?.32:metal?.43:.62,0,.079);
   if((metal||rock)&&this.impactFlashes++<5){
    this._cloud(origin,null,(metal?.54:.293)*scale,metal?.097:.069,metal?0xffdb83:0xffc88e,metal?.88:.49,1,.073);
   }
  }
 }
 explosion(p,size){
  if(!finite(p)||!(size>0))return;
  // Consecutive barrels can detonate in one simulation step. Keep their distinct
  // light centres and scorch marks, but cap secondary smoke and flying debris.
  const batch=this.blasts++,s=clamp(size,.4,9);
  origin.copy(p);origin.y+=.23;
  if(this.lightTime<.19||batch===0){
    this.lightTime=.32;this.lightEnergy=clamp(37*s,57,237);
    this.torch.position.copy(origin);this.torch.position.y+=.59;
  }
  if(p.y<2){
    const scar=this.scars[this.scar++%this.scars.length];scar.position.set(p.x,.034,p.z);
    scar.scale.setScalar(s*1.76);scar.visible=true;
  }
  if(batch>4)return;
  this._cloud(origin,null,s*1.29,.195,0xffe0a9,.93,1,.302,0,true);
  const lobes=batch===0?5+this.tier:batch===1?3:1;
  for(let i=0;i<lobes;i++){
    const a=TAU*(i+Math.random()*.61)/lobes,r=rand(.27,.83);
    velocity.set(Math.cos(a)*r,rand(.12,1.24),Math.sin(a)*r).multiplyScalar(s);
    tmp.copy(origin).addScaledVector(velocity,.155);
    this._cloud(tmp,velocity,s*rand(.48,.883),rand(.26,.573),i%2?0xff6521:0xffaf35,.9,2,.202,i%3*.023);
    if(i%2===0){
      velocity.multiplyScalar(.47).addScaledVector(UP,1.37);
      this._cloud(tmp,velocity,s*rand(.585,.913),rand(1.32,2.84),i===0?0x6a5950:0x403c3a,.795,0,.241,.093+i*.035);
    }
    if(i<3&&batch===0){
      velocity.set(Math.cos(a)*s*1.31,.35,Math.sin(a)*s*1.31);
      this._cloud(tmp,velocity,s*.593,.97,0xb89a79,.55,0,.151,.04);
    }
  }
  const n=Math.min(this.fragmentsLeft,batch===0?68+this.tier*18:batch===1?30:8);
  for(let i=0;i<n;i++){
    const hot=i%3!==2;
    velocity.set(rand(-1,1),rand(-.13,1.43),rand(-1,1)).normalize().multiplyScalar(rand(3.17,hot?22:13));
    this._emit(origin,velocity,hot?(i%4?0xff992d:0xffed93):i%2?0x5c5042:0x302e2b,
      hot?rand(.016,.041):rand(.05,.213),hot?rand(.41,1.113):rand(.732,1.94),hot?SPARK:ROCK,
      hot?rand(.123,.479):0,16,hot?1.32:.74,i%4*.016);
  }
 }
 tracer(a,b,enemy=false,explosive=false){
  if(!finite(a)||!finite(b))return;
  const distance=a.distanceTo(b);if(distance<1.15)return;
  const e=this.traces[this.traceCursor++%this.traces.length];
  e.p.copy(a);e.v.subVectors(b,a).multiplyScalar(1/distance);
  e.distance=distance;e.age=0;e.enemy=enemy;e.explosive=explosive;
  e.life=clamp(.073+distance*.00038,.077,.148)*(explosive?1.46:enemy?1.2:1);
 }
 muzzle(point,anchor=null){
  if(!finite(point))return;
  const flare=this._cloud(point,null,anchor ? .355 : .475,.054,0xffbf61,.94,1,.067,0,true);
  if(flare)flare.anchor=anchor;
 }
 weapon(point,ads,mult=1,axis=null){
  if(!finite(point))return;
  this.flashOrigin=point;this.flashAxis=axis;
  this.flashRoll=this.flash.material.rotation=rand(0,TAU);
  this.flashSize=(ads?.096:.145)*rand(.87,1.12)*clamp(mult,.18,1.31);
  this.flashPeak=clamp(mult,.18,1.13)*(ads?.69:.9);
  this.flashTime=.057;this.flashAge=0;
 }
 _trace(e,dt){
  if(e.age>=e.life)return;
  e.age=advance(e.age,dt,e.life);if(e.age>=e.life)return;
  const k=e.age/e.life,l=e.distance;
  const front=l*clamp(.163+.98*k),span=Math.min(l*.267,e.enemy?5.2:4.16);
  const start=Math.max(.058,front-span*(1-.772*k*k));
  const w=(e.explosive?.041:e.enemy?.018:.0115)*clamp(.8+l*.009,.8,1.62)*(1-.7*k);
  const m=this.sparks;
  dummy.position.copy(e.p).addScaledVector(e.v,(start+front)*.5);
  dummy.quaternion.setFromUnitVectors(FORWARD,e.v);
  const length=front-start;
  // Faint amber halo around a thin hot core. Both end at the traced contact.
  for(let pass=0;pass<2;pass++){
    const width=w*(pass?1:2.67);
    dummy.scale.set(width,width,length*(pass?.94:1));dummy.updateMatrix();
    tint.setHex(e.explosive?(pass?0xffde91:0xf46a24):e.enemy?(pass?0xffb044:0xff5e12):(pass?0xffefb5:0xff9f39)).multiplyScalar((pass?1.97:.33)*(1-k*k));
    m.setMatrixAt(m.count,dummy.matrix);m.setColorAt(m.count++,tint);
  }
 }
 update(dt){
  if(!Number.isFinite(dt)||dt<0)return;
  this.time+=dt;
  this.lightTime=Math.max(0,this.lightTime-dt);this.torch.intensity=this.lightEnergy*(this.lightTime/.32)**2;
  if(this.flashTime>0){
    this.flashAge=advance(this.flashAge,dt,.057);this.flashTime=Math.max(0,.057-this.flashAge);
    const energy=this.flashPeak*(this.flashTime/.057)**1.57;
    const flash=this.flash,jets=this.jets,axis=this.boreAxis;
    flash.visible=jets.visible=energy>.014&&this.flashOrigin.z<-.073;
    if(finite(this.flashAxis)&&this.flashAxis.lengthSq()>.0001)axis.copy(this.flashAxis).normalize();
    else axis.set(0,0,-1);
    const radius=Math.min(-this.flashOrigin.z*.244,this.flashSize*(1+this.flashAge*3.2));
    jets.position.copy(this.flashOrigin);jets.quaternion.setFromUnitVectors(FORWARD,axis);
    jets.rotateZ(this.flashRoll);jets.scale.setScalar(radius/.161);jets.material.uniforms.power.value=energy;
    flash.position.copy(this.flashOrigin).addScaledVector(axis,radius*.215);
    flash.scale.setScalar(radius);flash.material.opacity=energy*.64;
    this.glint.position.copy(flash.position).addScaledVector(axis,-.049);
    this.glint.intensity=flash.visible?energy*.064:0;
  }
  const {debris,sparks,plates}=this;debris.count=sparks.count=plates.count=0;
  for(const e of this.traces)this._trace(e,dt);
  let fill=this.tier===0?.303:this.tier===1?.42:.48;
  const camera=this.camera;
  for(const s of this.sprites)if(s.visible){
   const waiting=s.age<0;
   s.age=advance(s.age,dt,s.life);
   if(waiting&&s.age<=0)continue;
   if(s.age>=s.life){s.anchor=null;s.visible=false;continue;}
   // The weapon continues to move between simulation and presentation.
   // Keep the short flash on its tip, including during recoil and strafes.
   if(s.anchor){
    if(!s.anchor.root?.visible){s.anchor=null;s.visible=false;continue}
    const point=s.anchor.getMuzzle(s.position);
    if(point!==s.position)s.position.copy(point);
   }
   const x=s.age/s.life;
   const step=Math.min(dt,s.age);
   s.position.addScaledVector(s.v,step);s.v.multiplyScalar(Math.exp(-step*(s.mode===2?1.91:1.04)));s.angle+=s.spin*step;
   const hot=s.mode!==0;
   const size=s.size*(s.mode===1?.79+.35*x:.481+.876*Math.sqrt(x));
   const alpha=s.opacity*(1-x*x)*(hot?1-.63*x:1);
   if(!s.priority&&camera){
     const d=Math.max(.1,camera.position.distanceTo(s.position));
     const frac=Math.min(s.limit,size*.5*Math.abs(camera.projectionMatrix.elements[5])/d);
     if(frac*frac>fill)continue;
     fill-=frac*frac;
   }
   (hot?this.glares:this.clouds).push(s,size,alpha);
  }
  this.glares.commit();this.clouds.commit();
  const list=this.chips;
  let k=0;
  for(let i=0;i<list.length;i++){
   const e=list[i],prev=e.age;
   e.age=advance(prev,dt,e.life);
   if(e.age>=e.life){this.occupancy[e.type]--;this.free.push(e);continue;}
   list[k++]=e;if(prev<0&&e.age<=0)continue;
   const step=e.age-Math.max(0,prev),ratio=e.age/e.life;
   e.v.y-=e.g*step;e.p.addScaledVector(e.v,step);e.v.multiplyScalar(Math.exp(-step*e.drag));
   if(e.p.y<.024&&e.g&&e.v.y<0){
    e.p.y=.024;e.v.y=-e.v.y*(e.bounced?.13:.31);e.v.x*=.67;e.v.z*=.67;e.bounced=true;
   }
   const m=this.batches[e.type];
   if(m.count>=m.instanceMatrix.count)continue;
   const close=camera?clamp((e.p.distanceTo(camera.position)-.135)*2.4):1;
   if(close<=0)continue;
   const size=e.width*clamp((1-ratio)*3.4)*close;
   dummy.position.copy(e.p);
   if(e.type===SPARK){
    dirTmp.copy(e.v).normalize();dummy.quaternion.setFromUnitVectors(FORWARD,dirTmp);
    dummy.scale.set(size,size,Math.max(size,e.length*(1-ratio*.94)*close));
    tint.copy(e.color).multiplyScalar((1-ratio*ratio)*(e.bounced?.87:2.07));
   }else if(e.type===PLATE){
    dirTmp.copy(e.v).normalize();dummy.quaternion.setFromUnitVectors(FORWARD,dirTmp);
    dummy.rotateZ(e.phase+e.spin*e.age*2.54);
    dummy.scale.set(size,size*.73,Math.max(size,e.length*clamp((1-ratio)*3.47)*close));
    tint.copy(e.color).multiplyScalar(.94+.23*Math.sin(e.age*31+e.phase));
   }else{
    dummy.rotation.set(e.phase+e.age*e.spin*2,e.age*6,e.spin);dummy.scale.set(size,size*.69,size*1.39);
    tint.copy(e.color);
   }
   dummy.updateMatrix();m.setMatrixAt(m.count,dummy.matrix);m.setColorAt(m.count++,tint);
  }
  list.length=k;
  for(const m of this.batches)if(m.count){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;}
  this._resetFrame();
 }
 dispose(){
  this.glares.dispose();this.clouds.dispose();
  for(const m of this.batches){m.removeFromParent();m.dispose();m.material.dispose();m.geometry.dispose();}
  this.flash.removeFromParent();this.flash.material.dispose();
  this.jets.removeFromParent();this.jets.geometry.dispose();this.jets.material.dispose();this.flashAxis=null;
  this.glint.removeFromParent();this.torch.removeFromParent();
  for(const s of this.scars){s.removeFromParent();s.material.dispose();s.geometry.dispose();}
  this.chips.length=this.free.length=this.sprites.length=0;this.flashOrigin=null;
 }
}
