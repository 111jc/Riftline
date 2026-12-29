// Fixed initial conditions in nine actual Mission rule sets with the V4
// actor factory installed. The test checks activation, status, first tick,
// checkpoint mapping and release, not whether a human can win these modes.
import '../tools/v4/node-assets.mjs';
import {installOperators} from '../src/v4/bridge.js';
import {createV4Actor} from '../src/v4/actor.js';
import {disposeIdleV4,v4Stats} from '../src/v4/assets.js';
import {disposeIdleWardrobe,wardrobeStats} from '../src/v4/wardrobe.js';
import {V4_IDS} from '../src/v4/catalog.js';
import {operatorSkills} from '../src/operator-skills.js';
import {Mission} from '../src/game.js';
import {Controls} from '../src/input.js';
import {normalize,modes} from '../src/data.js';
import {saveCheckpoint,readCheckpoint} from '../src/checkpoint.js';
import {DirectionalLight} from 'three';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const screen={lights(g){g.sun=new DirectionalLight()},configure(){},clear(){}};
const audio={play(){},motor(){},atmosphere(){}};
const storage=new Map();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)
}});
installOperators(createV4Actor);
const results=[];
const out='tests/v4-output/skills/modes.json';
await mkdir('tests/v4-output/skills',{recursive:true});
for(let mode=0;mode<modes.length;mode++){
  for(const [actor,id] of V4_IDS.entries()){
    const p=normalize({actor,mode,quality:0,map:0,teamSize:4,level:0,sound:0,music:0,room:{bots:6}});
    const g=new Mission(screen,p,audio),d=g.director,models=[g.body,...d.actors.map(e=>e.model)];
    try{
      await Promise.all(models.map(model=>model.ready));
      assert.equal(g.body.rig.entry.id,id);
      assert.equal(g.skill.id,actor);assert.equal(g.mode,mode);
      assert.equal(g.duty.enabled,mode!==3);
      g.hp=33;g.armor=0;g.pitch=-.032;g.yaw=0;g.lastHurt=g.time;g.grounded=true;
      const e=d.units[0];
      d.spawn(e,[g.pos.x,g.pos.z-(actor===9?14:6)]);e.safety=0;e.los=true;e.fire=.6;e.speed=.5;
      if(e.zombie){e.mark=e.pos.clone();e.check=3;e.noMove=0}
      const input=new Controls();
      if(actor===0||actor===10){input.press('KeyW');input.press(actor===0?'ShiftLeft':'ControlLeft')}
      if(actor===6){g.ammo.ammo=0;g.startReload()}
      if(actor===9){g.ads=1;input.aim=true}
      input.press('KeyX');g.simulate(.02,input);input.next();input.release('KeyX');
      await Promise.all(models.map(model=>model.pending));
      assert.ok(g.skill.ttl>0&&g.skill.cd>0&&g.skill.detail.length,mode+' '+id+' '+g.message);
      assert.equal(g.skill.cooldown,mode===3?operatorSkills[actor].duration+3:operatorSkills[actor].cooldown);
      assert.equal(g.skill.ready,false);assert.equal(g.protection,0);
      assert.ok(saveCheckpoint(g,true));
      const saved=readCheckpoint(g.profile);
      assert.equal(saved.actor,actor);assert.equal(saved.skill.id,actor);assert.equal(saved.skill.ttl,g.skill.ttl);
      assert.equal(saved.skill.uses,g.skill.uses);assert.equal(!!saved.duty,mode!==3);
      const row={actor,id,mode,skill:g.skill.spec.name,ttl:g.skill.ttl,cd:g.skill.cd,
        uses:g.skill.uses,detail:g.skill.detail,task:g.duty.enabled,opponents:d.units.length,infected:!!e.zombie};
      g.remote=true;g.skill.load(saved.skill);assert.equal(g.skill.ttl,0);
      assert.equal(g.skill.start(),false);assert.equal(g.skill.ready,false);
      results.push(row);
    }finally{
      g.dispose();storage.clear();
      assert.equal(v4Stats().refs,0);assert.equal(wardrobeStats().refs,0);
    }
  }
  console.log(modes[mode].name,results.length);
  await writeFile(out,JSON.stringify(results,null,2));
}
assert.equal(results.length,135);
disposeIdleWardrobe();disposeIdleV4();
assert.equal(v4Stats().bytes,0);
