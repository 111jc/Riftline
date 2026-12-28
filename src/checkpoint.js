import {remapV300,clearLegacyPose} from './legacy-round.js';
import {FIELD_LAYOUT} from './field-layout.js';
import {weapons,modes,levels} from './data.js';
import {roomRules} from './room.js';
import {createProp} from './fleet.js';
const key='riftline.checkpoint.1';
const ints=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
const validPos=a=>Array.isArray(a)&&a.length===3&&a.every(v=>Number.isFinite(v)&&Math.abs(v)<850);
const packPos=v=>v.toArray().map(x=>+x.toFixed(4));
const finite=(x,def)=>Number.isFinite(x)?x:def;
const scalarKeys=['time','yaw','pitch','hp','armor','meds','charges','grenades','droneCD','smokes','slideCd','lastHurt','extract'];
export function saveCheckpoint(g,force=false){
 if(!g||g.end||g.mobility?.climbing||g.hp<=0||(!force&&g.time<(g.nextSave||0)))return;
 g.nextSave=g.time+4;
 try{
  const damage=g.field.saveDamage();
  const d=g.director;
  const data={schema:2,map:g.map,room:g.rules,stance:g.prone>.5,melee:g.melee.id,mode:g.mode,level:g.level,runs:g.profile.runs,trial:g.trial,stamp:Date.now(),
   stats:g.stats,pose:packPos(g.pos),driver:g.fleet.cars.indexOf(g.car),active:g.index,
   slots:g.loadout,ammo:g.inventory,scalar:Object.fromEntries(scalarKeys.map(k=>[k,g[k]])),
   sites:g.sites.map(a=>a.used),boxes:g.supplies.map(a=>a.used),fuel:g.barrels.map(a=>a.alive?a.hp:0),
   skill:g.skill.save(),echo:g.echo.charge,wallCount:g.field.boxes.length,damage,
   mine:g.mine?[packPos(g.mine.pos),g.mine.root.quaternion.toArray()]:null,
   cars:g.fleet.cars.map(c=>[packPos(c.pos),c.yaw,c.hp]),
   director:[d.defend,d.wave,d.health,d.nextWave],squad:d.team?{size:d.units.length,points:d.points,cap:d.cap,zone:d.zone,zoneIn:d.zoneIn}:null,
   campaign:g.op?.serialize(),horde:d.horde?.serialize(),clouds:g.smoke.fields.map(s=>[packPos(s.origin),s.age]),
   enemies:d.actors.map(e=>[packPos(e.pos),e.hp,e.yaw,e.alarm,e.spot,e.maxHp,e.maxArmor,e.kills||0,e.deaths||0,d.team&&e.hp<=0?Math.max(0,e.respawn-(g.time-e.died)):0])
  };
  if(g.drone){data.scalar.yaw=g.drone.yaw;data.scalar.pitch=g.drone.pitch}
  if(!validPos(data.pose)||!Number.isFinite(g.time))return;
  localStorage.setItem(key,JSON.stringify(data));return true;
 }catch{}
}
export function readCheckpoint(profile){
 try{
  const d=JSON.parse(localStorage.getItem(key));
  if(!d||!ints(d.mode,modes.length-1)||!ints(d.map,FIELD_LAYOUT.length-1)||!ints(d.level,levels.length-1)||profile.runs!==d.runs||!validPos(d.pose)||
    !Array.isArray(d.slots)||!d.slots.length||!d.slots.every(i=>ints(i,weapons.length-1))||!d.slots.includes(d.active)||
    !Number.isFinite(d.scalar?.time)||d.scalar.time<0||!Array.isArray(d.enemies)||!Array.isArray(d.damage))return null;
  d.room=roomRules(d.room);
  if(d.squad&&![4,6,8].includes(d.squad.size))return null;
  return d;
 }catch{return null}
}
export function dropCheckpoint(){try{localStorage.removeItem(key)}catch{}}
export function recoverCheckpoint(g,d){
 if(!d||d.map!==g.map||!Array.isArray(d.enemies)||(d.enemies.length!==g.director.actors.length&&!(g.mode===2&&d.enemies.length===8)))return false;
 const legacy=d.wallCount!==g.field.boxes.length;
 const damage=legacy&&!d.schema?remapV300(d.map,d.wallCount,d.damage):legacy?null:d.damage;
 if(!damage)return false;
 for(const key of scalarKeys)g[key]=finite(d.scalar[key],g[key]);
 for(const key of Object.keys(g.stats))g.stats[key]=finite(d.stats[key],0);
 g.pos.fromArray(d.pose);g.prevY=g.pos.y;
 g.field.loadDamage(damage);
 if(legacy&&!(d.driver>=0)){
  clearLegacyPose(g.field,g.pos,d.stance?.78:1.82);g.prevY=g.pos.y;
 }
 g.hp=Math.max(1,Math.min(g.maxHp,g.hp));
 if(d.stance){
  g.mobility.phase=1;g.mobility.down=true;g.prone=1;g.proneYaw=g.yaw;
  g.crouch=1;g.eye=.43;g.mobility.sync();
 }
 g.sites.forEach((s,i)=>s.used=!!d.sites[i]);
 g.supplies.forEach((s,i)=>{s.used=!!d.boxes[i];if(s.used){s.root.userData.open(1);s.opened=null}});
 g.barrels.forEach((b,i)=>{b.hp=finite(d.fuel[i],37);b.root.visible=b.shadow.visible=b.alive=b.hp>0});
 g.fleet.cars.forEach((c,i)=>{
  const saved=d.cars[i];
  if(!saved||!validPos(saved[0]))return;
  c.pos.fromArray(saved[0]);c.yaw=c.root.rotation.y=finite(saved[1],c.yaw);
  c.hp=finite(saved[2],c.hp);c.exploded=c.hp<=0;c.grounded=c.pos.y<.04;c.parked=false;
  if(d.driver===i&&!c.exploded)g.car=c;
 });
 const director=g.director;
 [director.defend,director.wave,director.health,director.nextWave]=d.director;
 if(d.squad&&director.team){
  director.points=d.squad.points;director.cap=d.squad.cap;director.zone=d.squad.zone;director.zoneIn=d.squad.zoneIn;
 }
 g.op?.restore(d.campaign);director.horde?.restore(d.horde);
 for(const [at,age] of d.clouds||[])if(validPos(at)&&Number.isFinite(age))g.smoke.deploy(g.pos.clone().fromArray(at),age);
 director.actors.forEach((e,i)=>{
  const saved=d.enemies[i];if(!validPos(saved?.[0]))return;
  const [x,y,z]=saved[0];
  e.kills=Math.max(0,finite(saved[7],0)|0);e.deaths=Math.max(0,finite(saved[8],0)|0);
  if(saved[1]<=0){
   e.hp=0;e.died=director.team?g.time:g.time-3;e.respawn=Math.min(6,Math.max(0,finite(saved[9],0)));e.death=1;e.model.root.visible=e.shade.visible=g.mode===3||director.team;
   return;
  }
  director.spawn(e,[x,z]);e.pos.y=y;
  if(legacy)clearLegacyPose(g.field,e.pos,1.79);
  if(e.zombie){e.mark=e.pos.clone();e.check=g.time+3;e.noMove=0;e.maxHp=saved[5];e.maxArmor=saved[6];e.fleshMax=e.maxHp-e.maxArmor}
  e.hp=Math.min(e.maxHp,saved[1]);e.armor=Math.max(0,e.hp-e.fleshMax);
  e.yaw=finite(saved[2],0);e.alarm=finite(saved[3],0);e.spot=finite(saved[4],0);e.fire=1.6;
 });
 if(g.mode!==3)g.loadout=d.slots;
 else g.loadout=[...new Set([d.slots[0],d.slots[0]===g.profile.secondary?g.profile.primary:g.profile.secondary,...d.slots,...weapons.map(w=>w.id)])];
 g.slot=g.loadout.indexOf(d.active);
 for(const [i,info] of g.inventory.entries()){
  const saved=d.ammo?.[i];if(!saved)continue;
  info.ammo=Math.max(0,Math.min(g.tuned[i].mag,finite(saved.ammo,info.ammo)));info.stock=finite(saved.stock,info.stock);
  info.auto=!!saved.auto;info.burst=!!saved.burst;
 }
 g.echo.charge=finite(d.echo,1);g.skill.load(d.skill);
 if(d.mine&&validPos(d.mine[0])){
  const obj=createProp('c4');obj.position.fromArray(d.mine[0]);obj.quaternion.fromArray(d.mine[1]);g.scene.add(obj);
  g.mine={root:obj,pos:obj.position,velocity:obj.position.clone().set(0,0,0),mine:true,stuck:true,life:Infinity};
  g.projectiles.push(g.mine);
 }
 g.scopeFov=g.gun.zoom;g.arms.set(g.index,g.profile.skin[g.index],g.gun.attachments);
 if(!g.car&&ints(d.melee,9))g.equipMelee(d.melee);
 g.intro=0;g.msg('已恢复最近的对局进度',2.65);
 return true;
}
