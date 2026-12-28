import assert from 'node:assert/strict';
import {Vector3,DirectionalLight} from 'three';
import {weapons,normalize,tunedGun} from '../src/data.js';
import {Ballistics} from '../src/ballistics.js';
import {Mission} from '../src/game.js';
const launchers=weapons.filter(w=>w.launcher);
assert.equal(launchers.length,8);
const ray=new Vector3(0,0,-1),source=new Vector3(0,60,0),normal=new Vector3(0,0,1);
let checks=0;
for(const {id} of launchers)for(const physics of ['flight','flat','instant'])for(const hz of [20,30,60,120,240]){
 const w=tunedGun(id,0,[]);assert.ok(w.blastRadius>0);assert.equal(w.auto,false);
 for(const kind of ['body','wood','concrete','barrel','none']){
  const events=[];
  const g={mode:3,rules:{physics,destruction:true,penetration:true},stats:{hits:0},
   director:{damage:()=>assert.fail('unexpected direct hit')},field:{damage:()=>assert.fail('unexpected bullet penetration')},
   fx:{tracer(a,b,enemy,blast){assert.ok(!enemy&&blast)}},
   trace(o,u,budget){
    if(kind==='none')return null;
    const d=(-36-o.z)/u.z;
    return d<=budget?{point:o.clone().addScaledVector(u,d),target:{team:0},normal,dist:d,kind}:null
   },
   explode(p,r,power){events.push({p:p.clone(),r,power})}
  };
  const b=new Ballistics(g);b.launch(source,ray,source,w,w.damage);
  for(let i=0;b.active.length&&i<hz*4;i++)b.update(1/hz);
  assert.equal(b.active.length,0);assert.equal(events.length,1);
  const e=events[0];
  if(kind!=='none'){assert.ok(Math.abs(e.p.z+35.945)<1e-4);assert.equal(b.report.travel,0)}
  assert.equal(e.r,w.blastRadius);assert.equal(e.power,w.damage);assert.equal(g.stats.hits,Number(kind==='body'));
  checks++;
 }
}
const screen={lights(g){g.sun=new DirectionalLight()},configure(){},clear(){}};
const audio={play(){},motor(){},atmosphere(){}};
const p=normalize({map:0,mode:3,quality:0,room:{physics:'instant',destruction:false}});
const g=new Mission(screen,p,audio);
try{
 const target=g.director.units[0];
 for(const e of g.director.actors)e.hp=0;
 const strikes=[];
 const explode=g.explode.bind(g);g.explode=(...args)=>{strikes.push(args[2]);explode(...args)};
 g.director.update=()=>{};g.yaw=g.pitch=0;g.aim.set(0,0,-1);
 const impact=g.field.saveDamage().length;
 for(const w of launchers){
  g.select(g.loadout.indexOf(w.id));g.fireCD=0;g.protection=0;g.ads=1;g.rise=g.drift=0;
  g.director.spawn(target,[g.pos.x,g.pos.z-6]);target.safety=0;
  g.camera.position.copy(g.pos);g.camera.position.y+=1.25;g.camera.rotation.set(0,0,0);g.aim.set(0,0,-1);
  const ammo=g.ammo.ammo,hits=g.stats.hits;
  g.fire();g.ballistics.update(.016);
  assert.equal(g.stats.hits,hits+1,w.name);assert.equal(g.ammo.ammo,ammo-1);assert.ok(target.hp<target.maxHp);
  assert.equal(strikes.at(-1),w.damage);
 }
 assert.equal(strikes.length,8);assert.equal(g.field.saveDamage().length,impact);
}finally{g.dispose()}
console.log(checks,'impacts, expiry and trajectories plus 8 live launchers, disabled destruction and one explosion per hit passed');
