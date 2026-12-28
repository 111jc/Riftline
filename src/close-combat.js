import {Vector3} from 'three';
const relative=new Vector3(),direction=new Vector3(),contact=new Vector3();
export function contactStrike(g,attack){
 const origin=g.camera.position,forward=g.aim;
 const enemies=g.rules.friendly?g.director.actors:g.director.units;
 const candidates=[];
 for(const e of enemies){
  if(e.hp<=0||e.safety>0)continue;
  const size=e.zombie?[.97,.89,1.24][e.variant]:1;
  relative.subVectors(e.pos,origin);
  const projection=relative.dot(forward);
  const shoulder=Math.max(.32*size,Math.min(1.56*size,-relative.y+forward.y*Math.max(.24,projection)));
  relative.y+=shoulder;
  const d=relative.length();
  if(d>attack.range+.19||d<.01)continue;
  direction.copy(relative).divideScalar(d);
  const alignment=direction.dot(forward);
  // Test against the near edge of the torso, not a single point at its centre.
  const extra=Math.asin(Math.min(.52,.24*size/d));
  if(alignment<Math.cos(attack.arc+extra)||g.cover(origin,direction,d-.065))continue;
  candidates.push({e,d,shoulder,weight:alignment*3-d});
 }
 if(candidates.length){
  candidates.sort((a,b)=>b.weight-a.weight);
  for(let j=0;j<Math.min(attack.targets,candidates.length);j++){
   const {e,shoulder}=candidates[j];contact.copy(e.pos);contact.y+=shoulder;
   direction.subVectors(contact,origin).normalize();
   const damage=attack.damage*(j ? .77 : 1)*(g.director.horde?.multiplier||1);
   g.director.damage(e,damage,false,contact,direction);
  }
  g.shake=Math.max(g.shake,attack.heavy?.011:.005);
  return;
 }
 const hit=g.trace(origin,forward,attack.range);
 if(!hit||hit.kind==='body')return;
 const {kind,point,target,normal}=hit;
 const power=attack.damage*((attack.id===4||attack.id===9) ? .69 : .17)*attack.force;
 g.audio.play(target?'metal':kind,0,point,origin,g.yaw);
 g.fx.burst(point,normal,target?'metal':kind,attack.heavy?5:3);
 if(attack.id===0)return;
 if(hit.box&&g.rules.destruction)g.field.damage(hit,power,forward,{melee:true,heavy:attack.heavy&&attack.id===4});
 if(kind==='barrel'&&(target.hp-=power)<=0)g.blowBarrel(target);
 if(kind==='car')target.hp=Math.max(0,target.hp-power*.4);
}

