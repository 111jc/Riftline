import {Scene,Vector3,Raycaster} from 'three';
import {createLegs} from '../src/op-rig.js';
import {V4_LIST} from '../src/v4/catalog.js';
import {setOperatorQuality} from '../src/op-quality.js';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const dst='tests/v4-output/firstperson';
await mkdir(dst,{recursive:true});
setOperatorQuality(3);
const world=new Scene(),ray=new Raycaster(new Vector3(),new Vector3(),.038,1.92),v=new Vector3();
const phases={
  stand:t=>({pitch:-1.47}),
  walk:t=>({pitch:-1.47,speed:.63,forward:1}),
  back:t=>({pitch:-1.47,speed:.43,forward:-1}),
  sprint:t=>({pitch:-1.47,speed:1,sprint:1,forward:1}),
  diagonal:t=>({pitch:-1.47,speed:1,sprint:1,forward:1,strafe:t<.5?-1:1}),
  strafe:t=>({pitch:-1.47,speed:.68,strafe:t<.5?-1:1}),
  crouch:t=>({pitch:-1.47,crouch:t}),
  lowWalk:t=>({pitch:-1.47,crouch:1,speed:.32,forward:1}),
  slide:t=>({pitch:-.24,slide:1,crouch:1}),
  prone:t=>({pitch:-1.47,crouch:t,prone:t,speed:.21,crawlCycle:t*Math.PI*2}),
  crawl:t=>({pitch:-1.47,crouch:1,prone:1,speed:.23,crawlCycle:t*Math.PI*2})
};
const sample=process.argv.includes('--sample');
const crew=sample?V4_LIST.filter(o=>['M01','OP12','OP05','OP10'].includes(o.id)):V4_LIST;
const report={quality:3,suits:crew.length,states:0,rays:0,regimes:{},obstructions:[],perKit:[]};
for(const {id,index} of crew){
  const legs=createLegs(world,{actor:index}),mesh=legs.root.children[0];
  const g=mesh.geometry;
  const soles=g.userData.softSkinRegions.filter(r=>r.name.startsWith('v4Boot')).map(r=>{
    const list=[];
    for(let i=r.first;i<r.first+r.count;i++)if(g.attributes.position.getY(i)<.036)list.push(i);
    return list;
  });
  const run={id,states:0,standing:null,worst:{}};
  report.perKit.push(run);
  for(const [name,state] of Object.entries(phases)){
    const stats=report.regimes[name]??={minY:Infinity,maxY:-Infinity,samples:0};
    const count=['stand','slide'].includes(name)?1:36;
    let low=Infinity;
    for(let i=0;i<=count;i++){
      const t=i/count,s=state(t);
      legs.update(1/36,s);
      legs.root.updateMatrixWorld(true);
      const eye=s.prone?1.62-(1.62-.426)*s.prone-(name==='prone'?.071*Math.sin(t*Math.PI):0):1.62-.61*(s.crouch||0)-.21*(s.slide||0);
      ray.ray.origin.set(0,eye,0);
      ray.ray.direction.set(0,Math.sin(s.pitch),-Math.cos(s.pitch));
      if(i%4===0){
        report.rays++;
        const hits=ray.intersectObject(mesh,false);
        if(hits.length)report.obstructions.push({id,name,t,distance:hits[0].distance});
      }
      let floor=Infinity;
      for(const shoe of soles)for(const j of shoe){
        mesh.getVertexPosition(j,v);floor=Math.min(floor,v.y);
      }
      assert.ok(Number.isFinite(floor));
      low=Math.min(low,floor);
      stats.minY=Math.min(stats.minY,floor);stats.maxY=Math.max(stats.maxY,floor);
      stats.samples++;report.states++;run.states++;
      if(name==='stand')run.standing=floor;
    }
    run.worst[name]=low;
  }
  legs.dispose();assert.equal(world.children.length,0);
}
setOperatorQuality(1);
console.table(report.regimes);
console.log(report.states,'states, centre ray contacts',report.obstructions.length,report.obstructions.slice(0,4));
await writeFile(dst+'/'+(sample?'legs-sample':'legs')+'.json',JSON.stringify(report,null,2));
assert.ok(Math.abs(report.regimes.stand.minY)<.008,'resting soles');
for(const [name,{minY,maxY}] of Object.entries(report.regimes)){
  assert.ok(minY>=-.003,name+' feet below ground '+minY);
  if(name!=='prone')assert.ok(maxY<.012,name+' unsupported feet '+maxY);
}
assert.deepEqual(report.obstructions,[]);
