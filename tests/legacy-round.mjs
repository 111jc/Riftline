import assert from 'node:assert/strict';
import {DirectionalLight} from 'three';
import {Mission} from '../src/game.js';
import {normalize} from '../src/data.js';
import {saveCheckpoint,recoverCheckpoint,readCheckpoint} from '../src/checkpoint.js';
import {remapV300} from '../src/legacy-round.js';
let item;
globalThis.localStorage={setItem:(k,v)=>item=v,getItem:()=>item};
const screen={lights(g){g.sun=new DirectionalLight()},configure(){},clear(){}};
const audio={play(){},motor(){},atmosphere(){}};
for(const [map,[count,oldId,newId]] of [[2875,0,0],[2961,2919,2979],[2718,2717,2733],[5461,5075,5087],[845,0,0],[833,0,0],[1516,1496,1599],[1624,967,983]].entries()){
 const p=normalize({map,mode:3,quality:0,primary:45,secondary:8,owned:[451,996],skin:Array.from({length:100},(_,i)=>i===99?6:i===45?1:0)});
 assert.equal(p.skin[99],6);assert.equal(p.skin[45],1);
 const g=new Mission(screen,p,audio);
 try{
  assert.ok(saveCheckpoint(g,true));
  const d=readCheckpoint(p);
  d.wallCount=count;delete d.schema;delete d.skill;
  d.slots=d.slots.filter(n=>n<100);d.ammo=d.ammo.slice(0,100);d.active=99;d.stats.kills=21;
  d.damage=[[oldId,0]];
  d.enemies=d.enemies.map(a=>a.slice(0,7));
  assert.equal(remapV300(map,count,d.damage)[0][0],newId);
  assert.ok(g.field.boxes[newId].maxHp,'old damage target '+map);
  if(map===6)d.pose=[-5.38,0,27];
  assert.ok(recoverCheckpoint(g,d));
  assert.ok(g.field.boxes[newId].dead);
  assert.equal(g.index,99);
  assert.equal(g.loadout.length,164);assert.equal(g.stats.kills,21);
  assert.equal(g.skill.ready,true);
  if(map===6)assert.notDeepEqual(g.pos.toArray(),d.pose);
  assert.ok(saveCheckpoint(g,true));assert.equal(readCheckpoint(p).schema,2);
  console.log(map,g.field.name,oldId,'=>',newId,'round migrated');
 }finally{g.dispose()}
}
delete globalThis.localStorage;
