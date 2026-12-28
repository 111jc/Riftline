import * as T from 'three';
import {clamp,rand,choose} from './data.js';

const velocity=new T.Vector3(),eye=new T.Vector3(),ray=new T.Vector3(),perp=new T.Vector3();
export const zNames=['游荡者','疾行者','巨魁'];
const maxWave=8;
export class Outbreak{
 constructor(d){
  this.d=d;this.g=d.g;this.queue=[];this.spawnAt=0;this.next=2.75;this.upgrades=[0,0,0];this.picked=false;
  this.pending=0;this.active=false;this.siren=0;
  const size=[11,12,14,15,16][d.g.level];
  for(let i=0;i<size;i++)d.make(i===size-1?2:i%3===2?1:0,0,true);
  this.g.msg('感染围城  ·  共 8 波，迅速寻找掩体和补给',2.6)
 }
 begin(){
  const g=this.g,d=this.d;d.wave++;this.active=true;
  const count=4+d.wave*2+g.level*2;
  this.queue=[];this.spawnAt=g.time;
  for(let i=0;i<count;i++){
   const runner=d.wave>1&&i%(d.wave>=5?3:4)===1;
   this.queue.push(runner?1:0)
  }
  if(d.wave===4||d.wave===8)this.queue.splice(Math.floor(count*.48),0,2);
  this.pending=this.queue.length;g.audio.play('horde');g.msg('第 '+d.wave+' / 8 波  ·  '+this.pending+' 名感染者'+(d.wave%4===0?'　巨魁来袭':''),2.4);
 }
 deploy(){
  const g=this.g,d=this.d,w=d.wave;
  let k=-1,unit=null;
  for(let j=0;j<this.queue.length;j++){
   unit=d.units.find(e=>e.variant===this.queue[j]&&e.hp<=0&&g.time-e.died>1.8);
   if(unit){k=j;break}
  }
  if(!unit)return;
  this.queue.splice(k,1);
  const candidates=g.field.enemies.concat(g.field.teams[0],g.field.teams[1]);
  let best=-Infinity,spot;
  for(let pt of candidates){
   tempPoint.set(pt[0],0,pt[1]);const dist=tempPoint.distanceTo(g.pos);
   let score=rand(0,22)-Math.abs(dist-clamp(28-w,18,28));
   if(dist<9)score-=70;if(dist>57)score-=50;
   for(const e of d.units)if(e.hp>0&&e.pos.distanceToSquared(tempPoint)<14)score-=40;
   if(score>best){best=score;spot=pt}
  }
  d.spawn(unit,spot);
  const id=unit.variant;
  unit.hp=unit.maxHp=Math.round(([65,49,435][id]+w*[8,5,55][id])*(.88+g.level*.11)*g.rules.enemyHP);
  unit.armor=unit.maxArmor=id===2?Math.round(.37*unit.hp):0;
  unit.fleshMax=unit.hp-unit.armor;unit.prevHp=unit.hp;
  unit.fire=.34;unit.struck=false;unit.attack=0;unit.spot=.9;unit.noMove=0;
  unit.mark=unit.pos.clone();unit.check=g.time+3;unit.alarm=99;
  this.spawnAt=g.time+Math.max(.19,.57-w*.039);
 }
 upgrade(index){
  if(this.active||this.picked||!this.d.wave)return;
  const g=this.g;this.picked=true;this.upgrades[index]++;
  if(index===1){g.maxArmor+=28;g.armor=g.maxArmor}
  if(index===2){g.maxGrenades++;g.grenades=g.maxGrenades;g.meds++}
  g.audio.play('ping');g.msg('强化完成  ·  '+['火力 +18%','护甲上限 +28','手榴弹上限和医疗包 +1'][index],1.6)
 }
 get multiplier(){return 1+this.upgrades[0]*.18}
 intermission(){
  const g=this.g,d=this.d;
  if(d.wave===maxWave){g.finish(true,'最后一波已清除，封锁线安全');return}
  this.active=false;this.next=g.time+8;this.picked=false;
  g.hp=g.maxHp;g.armor=g.maxArmor;g.grenades=g.maxGrenades;g.charges=g.maxCharges;g.meds=g.maxMeds+this.upgrades[2];
  g.inventory.forEach((a,i)=>{a.stock=g.reserve(g.tuned[i]);a.ammo=g.tuned[i].mag});
  g.msg('第 '+d.wave+' 波完成  ·  补给已送达');g.audio.play('deploy')
 }
 update(dt){
  const g=this.g,t=g.time,d=this.d;
  if(!this.active&&t>=this.next){if(d.wave&&!this.picked)this.upgrade(0);this.begin()}
  if(this.active&&t>=this.spawnAt&&this.queue.length)this.deploy();
  const target=g.targetPos();d.grid.update(target,dt);
  let closest=Infinity;
  for(const e of d.units){
   if(!e.model.root.visible)continue;
   d.prepare(e,dt);
   if(!e.hp){
    if(t-e.died>1.76){e.model.root.visible=e.shade.visible=false;continue}
    d.present(e,dt);continue
   }
   const p=e.pos,boss=e.variant===2;
   eye.copy(p).y+=1.22;
   ray.subVectors(target,eye);const distance=ray.length();ray.normalize();
   closest=Math.min(closest,distance);
   if(e.clock<=0){
    e.los=!g.smoke.blocks(eye,target)&&!g.field.ray(eye,ray,distance-.21);e.clock=.13;
   }
   if(e.los&&g.smoke.fields.length&&g.smoke.blocks(eye,target))e.los=false;
   velocity.set(ray.x,0,ray.z).normalize();
   const reach=boss?2.55:1.65;
   if(e.attack>0){
    e.attack+=dt/(boss?1.15:.72);
    if(e.attack>.49&&!e.struck){
     e.struck=true;
     if(distance<reach+.43&&e.los){
      g.hurt([12,10,31][e.variant]*(.71+g.level*.21),p);g.audio.play('claw')
     }
    }
    velocity.multiplyScalar(e.attack<.49&&distance>reach*.69?1.38:0);
    if(e.attack>=1){e.attack=0;e.fire=boss?.9:.52}
   }else if(distance<=reach&&e.los&&e.fire<=0){
    e.attack=.001;e.struck=false;velocity.setScalar(0);
   }else{
    if(!e.los)d.grid.steer(p,velocity);
    if(e.stuck>.27)velocity.applyAxisAngle(perp.set(0,1,0),e.dir*1.21);
    const speed=([2.07,4.55,2.01][e.variant]+d.wave*.15+g.level*.23)*(distance<reach*.64?0:1);
    velocity.multiplyScalar(speed);
   }
   const yaw=e.los?Math.atan2(-ray.x,-ray.z):Math.atan2(-velocity.x,-velocity.z);
   e.yaw+=Math.atan2(Math.sin(yaw-e.yaw),Math.cos(yaw-e.yaw))*Math.min(1,dt*9);
   e.model.root.rotation.y=e.yaw;
   d.moveUnit(e,velocity,dt);
   if(e.check<=t){
    if(e.mark.distanceToSquared(p)<.42&&distance>5&&!e.los){
     e.noMove++;if(e.noMove>=2){
      this.queue.push(e.variant);e.hp=0;e.died=-10;e.model.root.visible=e.shade.visible=false;continue
     }
    }else e.noMove=0;
    e.mark.copy(p);e.check=t+3;
   }
   if(distance<14&&this.siren<t){g.audio.play('growl',boss?1:0,p,g.camera.position,g.yaw);this.siren=t+rand(1.3,2.95)}
   d.present(e,dt);
  }
  this.pending=d.alive+this.queue.length;
  if(this.active&&!this.pending)this.intermission();
 }
 serialize(){return {queue:this.queue,active:this.active,spawnAt:this.spawnAt,next:this.next,picked:this.picked,upgrades:this.upgrades}}
 restore(data){
  if(!data)return;
  Object.assign(this,data);const g=this.g;g.maxArmor+=this.upgrades[1]*28;g.maxGrenades+=this.upgrades[2];
 }
}
const tempPoint=new T.Vector3();
