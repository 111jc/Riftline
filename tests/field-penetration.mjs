// Scalar damage tests independent of weapon accuracy, AI and WebGL.
// Test rendered triangles (not only coarse colliders) from both sides.
import assert from 'node:assert/strict';
import {Scene,Vector3,Raycaster} from 'three';
import {createField} from '../src/field.js';
import {buildPhysics} from '../src/field-physics.js';
import {prepareCut,passable} from '../src/field-cuts.js';

const v=(...a)=>new Vector3(...a),forward=v(0,0,-1);
const fresh=(quality=1)=>createField(new Scene(),0,undefined,quality);
function visual(f,o,d,max){
  f.flushDamage();f.root.updateMatrixWorld(true);
  const objects=[];
  f.root.traverseVisible(m=>{
    if(!m.isMesh||m.isInstancedMesh)return;
    objects.push(m);
  });
  const parts=new Raycaster(o,d,.001,max).intersectObjects(objects,false);
  return parts[0];
}
function verifyBore(f,o,d,end){
  const far=o.clone().addScaledVector(d,end);
  const reverse=d.clone().negate();
  const tests=[[o,d],[far,reverse]];
  for(const [p,dir] of tests){
    const physical=f.ray(p,dir,end-.012);
    assert(!physical,'projectile path closed by box '+physical?.box?.id+' from '+p.toArray());
    const draw=visual(f,p,dir,end-.012);
    assert(!draw,'visible membrane at '+draw?.distance+' in '+draw?.object.name+' from '+p.toArray());
  }
}
function drill(f,o,d=forward,power=34,heavy=false) {
  const first=f.ray(o,d,9);
  assert(first?.box?.maxHp);
  let n=0,last=null;
  for(;n<80;n++){
    const h=f.ray(o,d,first.exitDist+.04);
    if(!h||h.box!==first.box)break;
    last=h;
    f.damage(h,power,d,{heavy});
    f.update(.016,n*.016);
  }
  assert(n<80,'no opening in '+first.material);
  assert(!first.box.dead,'a bore erased its entire owner');
  assert(last?.opened,'missing exit signal on the opening shot');
  return {n,first};
}
const probes=[
  ['wood',v(-6.3,.65,46),2],['thinMetal',v(-27,1.41,41),3],
  ['concrete',v(-18.5,1.51,46),18],['concrete',v(-18,1.51,46),18]
];
const f=fresh();
const snapshots=[];
for(const [material,p,expected] of probes) {
  const start=f.ray(p,forward,9);
  assert.equal(start.material,material);assert(start.exitDist>start.dist);
  assert(Math.abs(start.exitDist-start.dist-start.thickness)<1e-9);
  assert(start.exit.distanceTo(p.clone().addScaledVector(forward,start.exitDist))<1e-9);
  const {n,first}=drill(f,p);
  assert.equal(n,expected);
  const end=first.exitDist+.27;
  verifyBore(f,p,forward,end);snapshots.push([p,forward,end]);
  const edge=p.clone();edge.x+=.211;
  assert(f.ray(edge,forward,end),'uncut material at shoulder must still block');
  assert(visual(f,edge,forward,end),'adjacent faces went missing');
  console.log(material,'shots',n,'remaining support',Math.round(first.box.hp/first.box.maxHp*100)+'%');
}
const person=v(-18.5,0,44);
f.move(person,0,-3,.31,1.81,.42);
assert(person.z>42.4,'a bullet aperture admitted a person');
const side=v(-20.46,1.49,42.74),sideDir=v(.92,.008,-1).normalize();
const angledStart=v(-18.4,1.43,42.15).addScaledVector(sideDir,-.81);
const {first:angled}=drill(f,angledStart,sideDir);
verifyBore(f,angledStart,sideDir,angled.exitDist+.04);
snapshots.push([angledStart,sideDir,angled.exitDist+.04]);
const diagonal=v(-18.5,1.51,42.15),oblique=v(.78,0,-1).normalize();
const obliqueOrigin=diagonal.clone().addScaledVector(oblique,-.72);
const tunnelWall=f.ray(obliqueOrigin,oblique,1.35);
assert(tunnelWall&&tunnelWall.dist>.721&&tunnelWall.dist<1.12,'glancing ray should hit exposed interior');
assert(tunnelWall.normal.dot(oblique)<0,'backwards cavity normal');

const pressure=new Vector3(-17.58,1.61,46);
const blind=f.ray(pressure,forward,6);
for(let j=0;j<7;j++)f.damage(f.ray(pressure,forward,6),34,forward);
const now=f.ray(pressure,forward,6);
assert(now&&now.dist>blind.dist&&now.dist<blind.exitDist,'a blind crater must retain material behind it');
const history=JSON.stringify(f.saveDamage());
const other=fresh(5);assert(other.loadDamage(JSON.parse(history)));
assert.equal(JSON.stringify(other.saveDamage()),history,'damage round-trip');
for(const grade of [5,1,4,2,0,3,5]){
  await other.setQuality(grade);
  for(const [p,d,len] of snapshots)verifyBore(other,p,d,len);
}
const continued=drill(other,pressure);
assert.equal(continued.n,11,'stored partial accumulation must survive recovery');
for(const g of [f,other])g.dispose();

const safe=fresh();
const contact=v(-18.51,1.58,46);
safe.setDestruction(false,2);
const shield=safe.ray(contact,forward,9);
for(let i=0;i<50;i++)safe.damage(shield,240,forward,{heavy:true});
safe.blast(shield.point,11,899);safe.update(.016,1);
assert.equal(shield.box.hp,shield.box.maxHp);assert.deepEqual(safe.saveDamage(),[]);
safe.setDestruction(true,2);
assert.equal(drill(safe,contact).n,35,'double wall strength');
safe.dispose();

const dispersed=fresh();
for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<2;k++){
  const p=v(-18.84+.224*i,1.18+.219*j,45);
  const h=dispersed.ray(p,forward,6);
  assert(h);dispersed.damage(h,34,forward);
}
assert(dispersed.ray(contact,forward,6),'unrelated hits must not add up to a central bore');
assert(dispersed.boxes.every(b=>!b.dead&&!b.cuts?.some(c=>c.open)));
dispersed.dispose();
const heavy=fresh();
const concentrated=drill(heavy,contact,forward,54,true);
assert(concentrated.n<12);
for(let j=0;j<18&&!concentrated.first.box.dead;j++){
  const p=v(-18.89+((j*7)%9)*.094,1.16+((j*17)%8)*.1,45);
  const h=heavy.ray(p,forward,4);
  if(h)heavy.damage(h,106,forward,{heavy:true});
}
assert(concentrated.first.box.dead,'persistent heavy fire must remove the support');
heavy.dispose();

const radius=[];
for(const power of [168,216,274]) {
  const world=fresh(),point=v(-17.08,1.54,42.174);
  world.blast(point,5.36,power);world.update(.016,1);
  let clear=0;
  for(let j=-55;j<=55;j++){
    const p=v(point.x+j*.05,1.51,43.39);
    if(!world.ray(p,forward,2.14))clear++;
  }
  radius.push(clear);
  if(power>200){
    const body=v(point.x,0,44);
    world.move(body,0,-3,.31,1.81,.42);
    assert(body.z<41.9,'charge did not open a passable route');
    verifyBore(world,v(point.x,1.54,43.28),forward,2.31);
  }
  const copy=fresh();
  copy.loadDamage(JSON.parse(JSON.stringify(world.saveDamage())));
  for(let i=-50;i<=50;i++){
    const p=v(point.x+i*.051,1.44,43.24);
    assert.equal(!!copy.ray(p,forward,2.14),!!world.ray(p,forward,2.14));
  }
  assert.equal(copy.boxes.filter(b=>b.dead).length,world.boxes.filter(b=>b.dead).length);
  world.dispose();copy.dispose();
}
assert(radius[0]<radius[1]&&radius[1]<radius[2],'blast energy must scale the hole');
// Once inside a large breach, remaining material on that same owner must
// continue to stop lateral movement in either direction.
const cavern=buildPhysics(9,()=> 'dirt');
const wall=cavern.add(0,1.5,0,4.1,3,.28,'concrete',87);
const gap={axis:2,sign:1,cu:0,cv:1.41,du:0,dv:0,radius:1.2,depth:.28,seed:451,open:true};
prepareCut(gap,wall);wall.cuts=[gap];
for(const sign of [-1,1]){
  const pos=v(0,.91,0);
  cavern.move(pos,sign*1.89,0,.17,1.07,0);
  assert(Math.abs(pos.x)>.49&&Math.abs(pos.x)<1.38);
  assert(passable(wall,pos.x,pos.z,.17,pos.y,pos.y+1.07));
}
// One broad steel owner must preserve distant hits. A charge near the end
// tears away that corner without erasing the opposite half of the shell.
const steel=fresh(),sheet=steel.ray(v(-30.6,1.33,37),forward,2).box;
for(let j=0;j<17;j++){
  const p=v(-30.6+j*.29,1.33,37);
  for(let i=0;i<3;i++){
    const hit=steel.ray(p,forward,2);
    assert(hit?.box===sheet);
    steel.damage(hit,34,forward);
  }
  assert(!steel.ray(p,forward,3.56));
}
const corner=v(-25.47,1.15,36.34);
steel.blast(corner,4.86,189);steel.update(.016,1);
assert(!sheet.dead&&sheet.cuts?.length===18);
assert(steel.ray(v(-29,1.57,37),forward,2)?.box===sheet);
verifyBore(steel,corner,forward,2.85);
const recovered=fresh();
recovered.loadDamage(JSON.parse(JSON.stringify(steel.saveDamage())));
assert.equal(recovered.boxes[sheet.id].cuts?.length,18);
verifyBore(recovered,v(-30.6,1.33,37),forward,3.59);
steel.dispose();recovered.dispose();
console.log('Continuous blast widths',radius.map(x=>(x*.05).toFixed(2)+' m'));
console.log('Material, sidewall, dispersion, load path, LOD and save checks passed.');

