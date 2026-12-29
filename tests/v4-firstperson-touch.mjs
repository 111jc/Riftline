// Measure distances to the visible imported gun triangles, not the nominal
// offsets in a spec. The sample points are the 1,669 actual posed vertices
// of the shared hand surface. Raised decorative scutes are excluded.
import {Scene,Triangle,Matrix4,Vector3} from 'three';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createArms} from '../src/op-arms.js';
import {weapons} from '../src/op-weapons.js';
import {rest,skin,tri} from '../src/op-glove-data.js';
import {setOperatorQuality} from '../src/op-quality.js';
import {getV4} from '../src/v4/catalog.js';

const out='tests/v4-output/firstperson';
await mkdir(out,{recursive:true});
const scene=new Scene();
const labels=['palm','thumb','index','middle','ring','little'];
const count=rest.length/3;
const region=i=>skin[8*i]<5?0:Math.floor((skin[8*i]-5)/3)+1;
const width=.014,near=.002,cell=v=>Math.floor(v/width);
const key=(x,y,z)=>x+512*(y+512*z);
const triA=new Vector3(),triB=new Vector3(),triC=new Vector3(),closest=new Vector3();
const shape=new Triangle(triA,triB,triC);
const points=Array.from({length:count},(_,i)=>({v:new Vector3(),region:region(i),min:Infinity,part:''}));

function measure(hand,target,margin=.004,glove=false){
  const cells=new Map(),inv=new Matrix4().copy(hand.parent.matrixWorld).invert();
  let lowX=Infinity,highX=-Infinity,lowY=Infinity,highY=-Infinity,lowZ=Infinity,highZ=-Infinity;
  for(let i=0;i<count;i++){
    const item=points[i],p=item.v;
    item.min=Infinity;item.part='';
    hand.getVertexPosition(i,p).applyMatrix4(hand.matrix);
    const x=cell(p.x),y=cell(p.y),z=cell(p.z),k=key(x,y,z);
    if(cells.has(k))cells.get(k).push(item);else cells.set(k,[item]);
    lowX=Math.min(x,lowX);lowY=Math.min(y,lowY);lowZ=Math.min(z,lowZ);
    highX=Math.max(x,highX);highY=Math.max(y,highY);highZ=Math.max(z,highZ);
  }
  let scans=0;
  target.traverseVisible(n=>{
    if(!n.isMesh||glove&&n!==target)return;
    const g=n.geometry,ids=g.index?.array,a=g.attributes.position,gear=g.attributes.gear;
    if(!ids||!gear)return;
    const transform=new Matrix4().multiplyMatrices(inv,n.matrixWorld);
    const vertices=Array.from({length:glove?count:a.count},(_,i)=>
      (glove?n.getVertexPosition(i,new Vector3()):new Vector3().fromBufferAttribute(a,i)).applyMatrix4(transform));
    for(let i=0,total=glove?tri.length:ids.length;i<total;i+=3){
      const flag=gear.getZ(ids[i]);
      if(flag===3||flag===10)continue;
      const A=vertices[ids[i]],B=vertices[ids[i+1]],C=vertices[ids[i+2]];
      const x0=Math.max(lowX,cell(Math.min(A.x,B.x,C.x)-margin)),x1=Math.min(highX,cell(Math.max(A.x,B.x,C.x)+margin));
      if(x1<x0)continue;
      const y0=Math.max(lowY,cell(Math.min(A.y,B.y,C.y)-margin)),y1=Math.min(highY,cell(Math.max(A.y,B.y,C.y)+margin));
      if(y1<y0)continue;
      const z0=Math.max(lowZ,cell(Math.min(A.z,B.z,C.z)-margin)),z1=Math.min(highZ,cell(Math.max(A.z,B.z,C.z)+margin));
      if(z1<z0)continue;
      shape.set(A,B,C);
      for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++){
        const group=cells.get(key(x,y,z));
        if(!group)continue;
        for(const p of group){
          scans++;
          shape.closestPointToPoint(p.v,closest);
          const d=closest.distanceToSquared(p.v);
          if(d<p.min){p.min=d;p.part=n.name}
        }
      }
    }
  });
  let best=Infinity,closestPart='',contacts=0;
  const groups=[Infinity,Infinity,Infinity,Infinity,Infinity,Infinity];
  for(const p of points){
    if(p.min<best){best=p.min;closestPart=p.part}
    if(p.min<near*near)contacts++;
    groups[p.region]=Math.min(groups[p.region],p.min);
  }
  if(best>margin*margin&&margin<.032)return measure(hand,target,Math.min(.032,margin*2),glove);
  const mm=d=>d>margin*margin?null:+(1000*Math.sqrt(d)).toFixed(3);
  return {mm:mm(best),contacts,closestPart,searchMm:margin*1000,
    regionMm:Object.fromEntries(groups.map((d,i)=>[labels[i],mm(d)])),scans};
}

const sample=process.argv.includes('--sample');
const ids=sample?[0,3,5,7,14,28,43,47,59,65,84,87,105,110,111,112,114,115,117,119,133,146,161]:weapons.map(w=>w.id);
const opt=k=>process.argv.find(s=>s.startsWith('--'+k+'='))?.split('=')[1];
const parts=opt('parts')?Array.from(opt('parts'),Number):process.argv.includes('--custom')?[1,2,2,2,1]:[0,0,0,0,0];
const actor=getV4(opt('actor')||0),quality=+(opt('quality')||1);
const report={kit:actor.id,quality,hip:true,reload:.53,requestedParts:parts,sampledHands:0,verticesPerHand:count,
  units:'mm',threshold:near*1000,rows:[],alerts:[]};
setOperatorQuality(quality);
const arm=createArms(scene,{actor:actor.index});
const start=performance.now();
try{
  for(const id of ids){
    const w=weapons[id];
    arm.set(id,0,parts);
    const [left,right,gun]=arm.root.children;
    arm.update(.02,{time:.91,ammo:12,stock:30});
    arm.root.updateMatrixWorld(true);
    const trigger=measure(right,gun);
    const support=w.proto===5?measure(left,right,.004,true):measure(left,gun);
    report.sampledHands+=2;
    arm.update(.02,{time:1.12,ammo:0,stock:30,reload:report.reload});
    arm.root.updateMatrixWorld(true);
    const feed=gun.getObjectByName(w.action==='revolver'?'loader':'mag');
    // At 53% of the cycle some shells have already entered the tube.
    // Sample an earlier carriage frame and record both visibility and time.
    const visibleAt53=!!feed?.visible;
    const tubular=w.action==='pump'||w.action==='tubeLoad'||w.action==='launcher';
    const reloadAt=!visibleAt53&&tubular?.37:report.reload;
    if(reloadAt!==report.reload){
      arm.update(0,{time:1.09,ammo:0,stock:30,reload:reloadAt});
      arm.root.updateMatrixWorld(true);
    }
    const exchange=feed?.visible?measure(left,feed):null;
    if(exchange)report.sampledHands++;
    const row={id,name:w.name,action:w.action,parts:gun.userData.attachments,visibleAt53,reloadAt,
      supportTarget:w.proto===5?'trigger hand':'gun',trigger,support,exchange};
    report.rows.push(row);
    for(const label of ['trigger','support','exchange']){
      const e=row[label];
      if(!e||e.mm===null||e.mm>2)report.alerts.push({id,name:w.name,label,mm:e?.mm,visible:!!e});
    }
  }
}finally{arm.dispose()}
report.seconds=(performance.now()-start)/1000;
const file=out+'/touch'+(sample?'-sample':'')+(opt('actor')?'-'+actor.id:'')+(opt('quality')?'-q'+quality:'')+
  (opt('parts')?'-'+parts.join(''):parts[1]?'-custom':'')+'.json';
await writeFile(file,JSON.stringify(report,null,2));
console.log(file,report.rows.length,'guns',report.sampledHands,'posed surfaces',report.seconds.toFixed(1),'s');
console.table(report.alerts.slice(0,50));
console.log(report.alerts.length,'of',report.rows.length*3,'checks need review');
assert.equal(scene.children.length,0);
assert.deepEqual(report.alerts,[]);
