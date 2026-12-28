import {distanceFactor,projectileRange} from './combat-rules.js';
import {Vector3} from 'three';
import {clamp} from './data.js';

// Game-space material costs, independent of the structural damage system.
// Material thickness is measured along the actual ray so glancing hits lose more.
export function through(hit,energy){
 if(!hit.box||!Number.isFinite(hit.thickness)||hit.thickness<0||!hit.exit)return 0;
 const t=hit.thickness,m=hit.material||hit.kind;
 if(hit.opened||hit.box.dead)return .82;
 if(t>2.4)return 0;
 const cost=m==='glass'?.03+t*.09:m==='wood'?.095+.31*t:
   m==='thinMetal'?.245+.66*t:m==='metal'?.53+1.78*t:
   m==='concrete'?.61+1.45*t:Infinity;
 if(energy<=cost)return 0;
 return clamp(.89-.63*cost/energy,.18,.87);
}
const maxDistance=projectileRange,gravity=9.81;
const v=()=>new Vector3();
const direction=v(),end=v();
export class Ballistics{
 constructor(game){
  this.g=game;this.active=[];this.free=[];this.peak=0;this.dropped=0;this.report={};
 }
 launch(origin,unit,start,gun,damage,pellet=0,mounted=false,author=null){
  if(this.active.length>=192){
   // Reserve priority for the player if a very large wave saturates the pool.
   if(author){this.dropped++;return}
   const ai=this.active.findIndex(s=>s.author);
   if(ai>=0)this.recycle(ai);
   else {this.dropped++;return}
  }
  const b=this.free.pop()||{p:v(),velocity:v(),tail:v()};
  b.p.copy(origin);b.tail.copy(start);b.velocity.copy(unit).multiplyScalar(mounted?935:gun.velocity);
  b.gun=gun;b.damage=damage;b.originPower=damage;b.seconds=0;b.pellet=pellet;b.mounted=mounted;b.author=author;
  b.energy=mounted?.94:gun.penetration;b.distance=0;b.pass=0;b.inside=0;
  b.length=maxDistance;b.show=pellet===0||pellet===4;
  this.active.push(b);this.peak=Math.max(this.peak,this.active.length);
 }
 recycle(index){
  const b=this.active[index],last=this.active.pop();
  if(last!==b)this.active[index]=last;
  b.gun=null;b.author=null;this.free.push(b);
 }
 clear(){while(this.active.length)this.recycle(this.active.length-1)}
 update(dt){
  const g=this.g,physics=g.rules.physics,flight=physics==='flight';
  // A swept line for a whole frame, not many short spatial steps.
  for(let i=this.active.length-1;i>=0;i--){
   const b=this.active[i],ai=!!b.author,explosive=!ai&&!b.mounted&&!!b.gun.launcher;
   direction.copy(b.velocity);
   if(flight){direction.y-=gravity*dt*.5;b.velocity.y-=gravity*dt}
   const speed=direction.length();
   direction.multiplyScalar(1/speed);
   let budget=Math.min(b.length-b.distance,physics==='instant'?b.length:speed*dt);
   let done=false;
   while(budget>.000001&&!done){
    if(b.inside>0){
     const skip=Math.min(b.inside,budget);b.p.addScaledVector(direction,skip);
     budget-=skip;b.inside-=skip;b.distance+=skip;b.seconds+=skip/speed;
     if(budget<.000001)break;
    }
    const hit=g.trace(b.p,direction,budget,b.author);
    const spent=hit?hit.dist:budget;
    if(hit)end.copy(hit.point);else end.copy(b.p).addScaledVector(direction,spent);
    b.distance+=spent;budget-=spent;b.seconds+=spent/speed;
    if(b.show&&(hit||b.tail.distanceToSquared(end)>(explosive?12:225)||b.distance>=maxDistance-.01)){
     g.fx.tracer(b.tail,end,ai,explosive);b.tail.copy(end);
    }
    b.p.copy(end);
    if(!hit)break;
    const {point,normal,target,kind,head}=hit;
    const w=b.gun,heavy=b.mounted;
    let power=b.damage*(heavy||explosive?1:distanceFactor(b.distance,w.range));
    done=true;
    if(g.mode===3&&!ai&&!b.pellet){
     const r=this.report;
     r.distance=b.distance;r.seconds=physics==='instant'?0:b.seconds;
     r.drop=flight?.5*gravity*b.seconds*b.seconds:0;
     r.travel=b.pass;r.power=power/b.originPower;r.kind=hit.material||kind;
    }
    // Detonation handles the entire damage event, including friendly fire,
    // cover and structural damage. Never apply direct bullet damage as well.
    if(explosive){
     if(kind==='body'&&!target.team)g.stats.hits++;
     if(normal)b.p.addScaledVector(normal,.055);
     g.explode(b.p,w.blastRadius,power);
     break;
    }
    if(kind==='body'){
     if(!ai&&!target.team)this.g.stats.hits++;
     if(!ai&&target.variant===1&&g.has(3))power*=1.2;
     g.director.damage(target,power*(ai?1.96:head?2.74:1),!ai&&head,point,direction,b.author);
    }else if(kind==='player'){
     g.hurt(power*(b.author.team?g.rules.friendly:1),b.author.pos,false,b.author.team===1,b.author);
    }else if(kind==='objective'){
     g.director.health=Math.max(0,g.director.health-1.66*(power/b.damage));
    }else{
     const mat=target?(kind==='supply'?'wood':'metal'):kind;
     g.fx.burst(point,normal,mat,ai||w.pellets?3:heavy||w.heavy?7:4);
     if(!ai&&b.pellet<2)g.audio.play(mat,0,point,g.camera.position,g.yaw);
     if(kind==='barrel'){target.hp-=power;if(target.hp<=0)g.blowBarrel(target,b.author||false)}
     if(kind==='car')target.hp=Math.max(0,target.hp-power*(!ai&&g.has(3)?1.2:1)*(w.heavy&&!heavy?1.7:1));
     if(hit.box){
      if(g.rules.destruction)g.field.damage(hit,power*(w.breach||1),direction,{heavy:heavy||!!w.heavy||!!w.slug});
      const retain=g.rules.penetration&&b.pass<3?through(hit,b.energy):0;
      if(retain&&b.damage*retain>1){
       b.damage*=retain;b.energy*=retain;b.pass++;
       b.inside=hit.thickness+.003;
       if(b.show)g.fx.burst(hit.exit,direction,mat,3);
       done=false;
      }
     }
    }
   }
   const expired=b.distance>=b.length-.000001||b.p.y<-.1;
   if(!done&&explosive&&expired&&Number.isFinite(b.distance))g.explode(b.p,b.gun.blastRadius,b.damage);
   if(done||expired||!Number.isFinite(b.distance))this.recycle(i);
  }
 }
}

