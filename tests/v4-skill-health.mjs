// Real Mission and pickups in all rule sets, with an isolated in-memory
// checkpoint backend. No browser or player account.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {DirectionalLight} from 'three';
import {Mission} from '../src/game.js';
import {normalize,modes} from '../src/data.js';
import {saveCheckpoint,readCheckpoint,recoverCheckpoint} from '../src/checkpoint.js';
const store=new Map();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k),removeItem:k=>store.delete(k)
}});
const screen={lights(g){g.sun=new DirectionalLight()},configure(){},clear(){}};
const audio={play(){},motor(){},atmosphere(){}};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b);
const rows=[];
for(const actor of [1,12])for(let mode=0;mode<modes.length;mode++){
  const training=mode===3,count=training?0:actor===1?3:4;
  const start=()=>{
    const g=new Mission(screen,normalize({mode,quality:0,map:mode===6?0:4,teamSize:4,actor}),audio);
    g.protection=0;
    return g;
  };
  let g=start();
  try{
    assert.equal(g.skill.maxUses,count);assert.equal(g.skill.uses,count);
    g.hp=actor===12?g.maxHp:25;
    if(actor===1)g.grounded=false;
    assert.equal(g.skill.start(),false);near(g.skill.uses,count);g.grounded=true;
    const attempts=training?12:count;
    for(let n=0;n<attempts;n++){
      g.hp=25;
      assert.ok(g.skill.start(),actor+' mode '+mode+' '+g.message);
      assert.equal(g.skill.uses,training?0:count-n-1);
      assert.equal(g.skill.start(),false);
      g.skill.update(g.skill.cooldown+.1);
    }
    assert.equal(g.skill.depleted,!training);
    assert.equal(g.skill.ready,training);
    g.hp=25;
    if(!training){assert.equal(g.skill.start(),false);near(g.skill.charge,0)}
    assert.ok(saveCheckpoint(g,true));
    const saved=readCheckpoint(g.profile);g.dispose();g=start();
    assert.ok(recoverCheckpoint(g,saved));
    assert.equal(g.skill.depleted,!training);
    assert.equal(g.skill.uses,0);
    assert.equal(g.skill.resupply(),false,'reuse prior pickup after load');
    const pickup=()=>{
      for(const box of g.supplies){
        if(box.used)continue;
        for(const [dx,dz] of [[1.5,0],[0,-1.5],[-1.5,0],[0,1.5]]){
          g.pos.copy(box.pos);g.pos.x+=dx;g.pos.z+=dz;
          g.eyePos.copy(g.pos).y+=1.62;
          g.interaction();
          if(g.action?.type==='loot'&&g.action.target===box){
            const action=g.action,opened=g.stats.loot;
            g.interact();assert.ok(box.used);assert.equal(g.stats.loot,opened+1);
            g.interaction();assert.notEqual(g.action?.target,box);
            g.action=action;g.interact();assert.equal(g.stats.loot,opened+1,'stale interaction');
            assert.equal(g.skill.resupply(),false,'same loot receipt');
            return;
          }
        }
      }
      throw Error('No usable supply crate '+mode);
    };
    pickup();assert.equal(g.skill.uses,training?0:1);
    if(!training){
      g.hp=25;g.pos.fromArray(saved.pose);g.grounded=true;
      assert.ok(g.skill.start());assert.equal(g.skill.uses,0);
      const cd=g.skill.cd;pickup();
      assert.equal(g.skill.uses,1);near(g.skill.cd,cd);
      assert.equal(g.skill.start(),false,'supply cannot cancel cooldown');
      assert.ok(saveCheckpoint(g,true));const current=readCheckpoint(g.profile);
      g.dispose();g=start();assert.ok(recoverCheckpoint(g,current));
      near(g.skill.uses,1);near(g.skill.cd,cd);assert.equal(g.skill.resupply(),false);
      const restore=g.skill.save();
      g.skill.load({...restore,uses:999});near(g.skill.uses,count);
      g.skill.load({...restore,uses:-999});near(g.skill.uses,0);
      const legacy={...restore};delete legacy.uses;
      g.skill.load(legacy);near(g.skill.uses,count-1);
      g.skill.load(restore);
      if(g.squad){
        g.hurt(10000,g.pos.clone().setZ(g.pos.z-2));
        assert.ok(g.respawn>0);g.resetForSpawn();near(g.skill.uses,count);near(g.skill.cd,cd);
      }
    }
    rows.push({actor,mode,training,attempts,available:count,restored:true,respawn:g.squad});
    console.log(actor,modes[mode].name,training?'unlimited':'limited',attempts,'verified');
  }finally{g.dispose()}
}
assert.equal(rows.length,18);
await mkdir('tests/v4-output/skills',{recursive:true});
await writeFile('tests/v4-output/skills/medical.json',JSON.stringify(rows,null,2));
