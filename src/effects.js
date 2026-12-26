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
  plate:[6,0xe8fbff,0x60dbff,3.83,.151,.018,.29],
  hit:[4,0xffedd2,0xd09b71,2.47,.121,.015,.174],
  crit:[10,0xfffee8,0xffb02f,5.39,.197,.022,.362],
  down:[12,0xffd3a1,0xff592d,5.31,.22,.024,.396],
  finish:[16,0xffefb2,0xff8b22,6.38,.253,.026,.487]
};
const ROCK=0,SPARK=1,PLATE=2;
const makeChip=()=>({p:vec(),v:vec(),color:new T.Color(),width:0,length:0,g:0,life:0,age:0,drag:0,spin:0,type:0,phase:0,bounced:false});
const makeSprite=()=>({visible:false,position:vec(),v:vec(),color:new T.Color(),size:0,age:0,life:0,opacity:0,mode:0,angle:0,spin:0,limit:0,priority:false});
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
  this.flash=new T.Sprite(new T.SpriteMaterial({map:particleMaps().glow,blending:T.AdditiveBlending,depthWrite:false,depthTest:false,transparent:true,toneMapped:false}));
  this.flash.name='Bore flash';this.flash.visible=false;
  handScene.add(this.flash);this.flashTime=0;this.flashPeak=0;this.flashOrigin=null;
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
  s.visible=true;s.position.copy(pos);
  if(finite(v))s.v.copy(v);else s.v.set(0,0,0);
  s.color.setHex(color);
  if(mode===1)s.color.multiplyScalar(1.85);
  s.size=size;s.age=-delay;s.life=life;s.opacity=opacity;s.mode=mode;s.limit=limit;s.priority=priority;
  s.angle=Number.isFinite(angle)?angle:rand(0,TAU);s.spin=rand(-.73,.73);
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
  const scale=this._size(point);
  origin.copy(point).addScaledVector(N,.092*scale);
  this._cloud(origin,null,.543*scale,.086,0x90eaff,.84,1,.064,0,true,.06);
  // Strong sideways impulses, a few slower falling facets, then a second
  // white glint well clear of the centre of the reticle.
  const count=10+this.tier*2,theta=rand(0,TAU);
  for(let i=0;i<count;i++){
    const a=theta+TAU*(i+rand(-.225,.225))/count;
    fan(a,1,rand(.18,.64),.77).addScaledVector(UP,.15).normalize();
    const len=rand(.058,.146)*scale;
    tmp.copy(origin).addScaledVector(velocity,.066*scale);
    velocity.multiplyScalar(rand(2.43,5.11)*scale);
    this._emit(tmp,velocity,i%4===0?0xeaffff:i%3===0?0x2089da:0x56dfff,
      len*rand(.39,.76),rand(.236,.446),PLATE,len,10.6,3.91,i%3===0?.029:0,true);
  }
  for(let i=0;i<7;i++){
    const a=theta+TAU*(i+.48)/7;
    fan(a,1,.39,.58).normalize();
    tmp.copy(origin).addScaledVector(velocity,.113*scale);
    if(i===3)this._cloud(tmp,null,.33*scale,.074,0xb3edff,.67,1,.04,.054,true,-.19);
    this._emit(tmp,velocity.multiplyScalar(rand(4.7,7.2)*scale),i%2?0x76dcff:0xdafeff,
      .017*scale,rand(.126,.207),SPARK,rand(.119,.225)*scale,3,4.48,i%2*.014,true);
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
  const scale=this._size(point),phase=rand(-.26,.26),plate=kind==='plate';
  this._basis(point,dir,true);
  origin.copy(point).addScaledVector(N,.063*scale);
  this._cloud(origin,null,size*scale,critical?.082:.067,core,kind==='hit'?.36:.66,1,final?.054:.038,0,true,phase);
  for(let i=0;i<n;i++){
    const a=final?(i%2?Math.PI:0)+phase+rand(-.8,.8):phase+(i+rand(-.28,.28))*TAU/n;
    const fabric=kind==='hit'&&i>0;
    fan(a,1,rand(.12,.52),critical?1:.74).addScaledVector(UP,critical?.27:.07).normalize();
    tmp.copy(origin).addScaledVector(velocity,scale*(final?.092:.047));
    velocity.multiplyScalar(scale*force*rand(.59,1.31));
    const delay=final&&i%3===0?.048:critical&&i%3===0?.018:0;
    if(fabric)this._emit(tmp,velocity,i%2?0x634539:0x72695c,.045*scale,.258,ROCK,0,9,4,0,true);
    else this._emit(tmp,velocity,i%3===0?core:hue,width*scale*rand(.79,1.23),life*rand(.78,1.32),
      SPARK,scale*rand(.061,plate?.125:critical?.214:.158),final?5:3,4.32,delay,true);
  }
  if(plate){
    for(let i=0;i<2;i++){
      fan(i*Math.PI+phase,1,.39).multiplyScalar(2.48*scale);
      this._emit(origin,velocity,0x5ddfff,.035*scale,.186,PLATE,.067*scale,8,3.35,0,true);
    }
  }else if(final){
    for(const side of [-1,1]){
      tmp.copy(origin).addScaledVector(U,.14*scale*side).addScaledVector(V,.073*scale);
      this._cloud(tmp,null,scale*(critical?.38:.27),.093,hue,.62,1,.041,.052,true,side*.146);
    }
  }else if(!critical){
    this._cloud(origin,velocity.copy(N).multiplyScalar(.27).addScaledVector(UP,.31),scale*.31,.215,0xb3937b,.359,0,.038);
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
 tracer(a,b,enemy=false){
  if(!finite(a)||!finite(b))return;
  const distance=a.distanceTo(b);if(distance<1.15)return;
  const e=this.traces[this.traceCursor++%this.traces.length];
  e.p.copy(a);e.v.subVectors(b,a).multiplyScalar(1/distance);
  e.distance=distance;e.age=0;e.enemy=enemy;
  e.life=clamp(.073+distance*.00038,.077,.148)*(enemy?1.2:1);
 }
 muzzle(point){
  if(finite(point))this._cloud(point,null,.791,.089,0xffbd56,.94,1,.089,0,true);
 }
 weapon(point,ads,mult=1){
  if(!finite(point))return;
  this.flashOrigin=point;this.flash.position.copy(point);
  this.flash.material.rotation=rand(0,TAU);
  this.flashSize=(ads?.116:.238)*rand(.87,1.12)*clamp(mult,.18,1.56);
  this.flashPeak=clamp(mult,.18,1.26)*(ads?.67:.87);
  this.flashTime=.076;this.flashAge=0;
 }
 _trace(e,dt){
  if(e.age>=e.life)return;
  e.age=advance(e.age,dt,e.life);if(e.age>=e.life)return;
  const k=e.age/e.life,l=e.distance;
  const front=l*clamp(.163+.98*k),span=Math.min(l*.267,e.enemy?5.2:4.16);
  const start=Math.max(.058,front-span*(1-.772*k*k));
  const w=(e.enemy?.018:.0115)*clamp(.8+l*.009,.8,1.62)*(1-.7*k);
  const m=this.sparks;
  dummy.position.copy(e.p).addScaledVector(e.v,(start+front)*.5);
  dummy.quaternion.setFromUnitVectors(FORWARD,e.v);
  const length=front-start;
  // Faint amber halo around a thin hot core. Both end at the traced contact.
  for(let pass=0;pass<2;pass++){
    const width=w*(pass?1:2.67);
    dummy.scale.set(width,width,length*(pass?.94:1));dummy.updateMatrix();
    tint.setHex(e.enemy?(pass?0xffb044:0xff5e12):(pass?0xffefb5:0xff9f39)).multiplyScalar((pass?1.97:.33)*(1-k*k));
    m.setMatrixAt(m.count,dummy.matrix);m.setColorAt(m.count++,tint);
  }
 }
 update(dt){
  if(!Number.isFinite(dt)||dt<0)return;
  this.time+=dt;
  this.lightTime=Math.max(0,this.lightTime-dt);this.torch.intensity=this.lightEnergy*(this.lightTime/.32)**2;
  if(this.flashTime>0){
    this.flashAge=advance(this.flashAge,dt,.076);this.flashTime=Math.max(0,.076-this.flashAge);
    const energy=this.flashPeak*(this.flashTime/.076)**1.77;
    this.flash.visible=energy>.018&&this.flashOrigin.z<-.073;
    this.flash.position.copy(this.flashOrigin);
    this.flash.scale.setScalar(Math.min(-this.flashOrigin.z*.315,this.flashSize*(1+this.flashAge*3.6)));
    this.flash.material.opacity=energy;
    this.glint.position.copy(this.flash.position);this.glint.position.z+=.09;
    this.glint.intensity=energy*.129;
  }
  const {debris,sparks,plates}=this;debris.count=sparks.count=plates.count=0;
  for(const e of this.traces)this._trace(e,dt);
  let fill=this.tier===0?.303:this.tier===1?.42:.48;
  const camera=this.camera;
  for(const s of this.sprites)if(s.visible){
   const waiting=s.age<0;
   s.age=advance(s.age,dt,s.life);
   if(waiting&&s.age<=0)continue;
   if(s.age>=s.life){s.visible=false;continue;}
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
  this.glint.removeFromParent();this.torch.removeFromParent();
  for(const s of this.scars){s.removeFromParent();s.material.dispose();s.geometry.dispose();}
  this.chips.length=this.free.length=this.sprites.length=0;this.flashOrigin=null;
 }
}
