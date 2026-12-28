import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {createField} from '../src/field.js';

for(const id of [0,1]) {
  const scene=new Scene();
  let count=0;
  const f=createField(scene,id,()=>count++);
  console.log('\n'+f.name,'solids',f.boxes.length,'geometry',f.root.children.reduce((s,x)=>s+(x.geometry?.index?.count||x.geometry?.attributes?.position?.count||0)/3,0));
  const issues=[];
  const free=(x,z,r=.4,h=2)=>!f.boxes.some(b=>!b.dead&&b.y0<h&&b.y1>.3&&Math.hypot(Math.max(0,x-b.x1,b.x0-x),Math.max(0,z-b.z1,b.z0-z))<r);
  const points=[['spawn',[f.spawn],1],['exit',[f.exit],2],['sites',f.sites,1.25],['enemies',f.enemies,.53],['barrels',f.barrels,.54],['loot',f.loot,.57]];
  for(let i=0;i<f.vehicles.length;i++) {
    const [x,z]=f.vehicles[i];
    if(!free(x,z,[3,2,6.6][i],[2.7,2,8][i]))issues.push(['vehicle',i,x,z]);
  }
  for(const [label,locations,clearance] of points)for(const [x,z] of locations){
    if(!free(x,z,clearance))issues.push([label,x,z]);
  }
  const w=2*f.bound+1;
  const pathGrid=new Uint8Array(w*w);
  for(const b of f.boxes){
    if(b.y0>1.75||b.y1<=.32)continue;
    for(let x=Math.ceil(b.x0-.39);x<=b.x1+.39;x++)for(let z=Math.ceil(b.z0-.39);z<=b.z1+.39;z++){
      if(Math.abs(x)<f.bound&&Math.abs(z)<f.bound)pathGrid[(z+f.bound)*w+x+f.bound]=1;
    }
  }
  const queue=[f.spawn];
  for(let i=0;i<queue.length;i++){
    const [a,b]=queue[i];
    for(const [x,z] of [[a+1,b],[a-1,b],[a,b+1],[a,b-1]]){
      if(Math.max(Math.abs(x),Math.abs(z))>=f.bound)continue;
      const p=(z+f.bound)*w+x+f.bound;
      if(!pathGrid[p]){pathGrid[p]=2;queue.push([x,z]);}
    }
  }
  for(const [label,locations] of points)for(const [x,z] of locations)
    if(pathGrid[(z+f.bound)*w+x+f.bound]!==2)issues.push(['unreachable',label,x,z]);
  const down=new Vector3(0,-1,0);
  const origin=new Vector3(f.spawn[0],1.66,f.spawn[1]);
  const ground=f.ray(origin,down,3);
  assert(ground&&Math.abs(ground.dist-1.66)<.001);
  const stairs=id?[-33.5,14,1,0,12]:[-36,6,1,0,11];
  const p=new Vector3(stairs[0],0,stairs[1]);
  for(let j=0;j<stairs[4]*10;j++)f.move(p,0,.1,.32,1.78,.42);
  if(p.y<4)issues.push(['stairs',p.toArray()]);
  const wall=id?[13.5,1.51,43]:[-18,1.51,46];
  const aim=new Vector3(0,0,-1);
  const hit=f.ray(new Vector3(...wall),aim,10);
  assert(hit?.box?.maxHp>0);
  const initial=hit.dist;
  // Ordinary rounds must not erase the whole architectural panel. Repeated
  // strikes at the same spot eventually make a narrow, line-of-sight bore.
  for(let i=0;i<6;i++)f.damage(f.ray(new Vector3(...wall),aim,10),30,aim);
  assert(!hit.box.dead);
  assert.equal(f.ray(new Vector3(...wall),aim,10).box,hit.box);
  for(let i=0;i<24;i++){
    const nextHit=f.ray(new Vector3(...wall),aim,10);
    if(!nextHit||nextHit.box!==hit.box)break;
    f.damage(nextHit,30,aim);
  }
  f.flushDamage();assert(!hit.box.dead&&hit.box.cuts.some(c=>c.open));
  const next=f.ray(new Vector3(...wall),aim,10);
  assert(!next||next.dist>hit.exitDist);
  const shoulder=new Vector3(...wall);shoulder.x+=.19;
  assert(f.ray(shoulder,aim,10)?.dist<=initial+.01);
  const destroyed=f.blast(new Vector3(...wall).addScaledVector(aim,initial),6,240);
  assert(destroyed>=5&&count>0);
  const cross=new Vector3(...wall);cross.y=0;
  for(let j=0;j<65;j++)f.move(cross,0,-.12,.33,1.74,.42);
  if(cross.z>=wall[2]-initial)issues.push(['breach',cross.toArray()]);
  for(let i=0;i<200;i++)f.update(.016,i*.016);
  assert(Number.isFinite(f.revision)&&f.revision>0);
  console.log('Reachable m²',queue.length,'broken pieces',f.revision,'stair Y',p.y.toFixed(2),'issues',issues);
  f.dispose();
  assert.equal(scene.children.length,0);
  if(issues.length)process.exitCode=1;
}

