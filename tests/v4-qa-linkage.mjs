// Focused moving mesh contact scans for lowering, carrying, switching and reloading.
import {Scene,Vector3} from 'three';
import {gzipSync} from 'node:zlib';
import {options,select,ledger,provenance,runtime,save,csv,write,round,weapons,poseState} from './v4-qa-lib.mjs';
import {intersection,receiverFrame,mergeHits,skeletal} from './v4-qa-observe.mjs';
import {SurfaceProbe,MASK} from './v4-qa-scan.mjs';
import {normalizeAttachments} from '../src/attachments.js';
import {setOperatorQuality} from '../src/op-quality.js';
const {check,errors,warnings,finish}=ledger();
const {V4_LIST,V4_ACTIONS,createV4Actor,disposeIdleV4}=await runtime();
const actors=select(V4_LIST,'id',options.actors||'M01,V4OP05,OP05,OP06,OP07,OP03');
const guns=select(weapons,'id',options.guns||'5,43,60,79,89,110,111,112,115,151');
const spans={Rifle_Ready:[.72,.98],Reload:[.14,.80],Switch:[.30,.64],Inspect:[0,1],Rifle_Prone:[.16,.91],Rifle_Crawl:[0,1]};
const actions=select(V4_ACTIONS,'name',options.actions||'Rifle_Ready,Reload,Switch');
const steps=Number(options.samples||19),kits=String(options.kits||'00000').split(',');
const scene=new Scene(),samples=[],records=[];
const report={provenance:provenance(),actors:actors.map(e=>e.id),guns:guns.map(g=>g.id),steps,kits,spans,errors,warnings};
setOperatorQuality(3);
function location(node,m){return new Vector3().setFromMatrixPosition(node.matrixWorld).sub(m.root.position).multiplyScalar(1000)}

for(const e of actors){
  const actor=e.id,m=createV4Actor(scene,{actor:e.index},43,0,null,{lod:'near'});
  await m.ready;
  const probe=new SurfaceProbe(m),groups=new Map(),rows=[];
  try{
    for(const spec of guns){
      const seen=new Set();
      for(const kit of kits){
        const parts=normalizeAttachments(spec,kit.split('').map(Number)).join('');
        if(seen.has(parts))continue;seen.add(parts);
        m.setWeapon(spec.id,0,parts.split('').map(Number));
        probe.gun();
        for(const a of actions){
          const clip=a.name,[start,end]=options.full?[0,1]:spans[clip]||[0,1];
          let first=null;
          for(let k=0;k<steps;k++){
            const phase=start+(end-start)*k/(steps-1);
            m.update(0,poseState(a,phase,{sourceMotion:!!options.sourceMotion}));
            m.root.updateMatrixWorld(true);
            const bones=m.rig.bones,hm=location(bones.Head,m),cm=location(bones.Chest,m);
            const axis=new Vector3(0,0,1).transformDirection(bones.Head.matrixWorld);
            const target=location(bones.HandR,m).lerp(location(bones.HandL,m),.5).sub(hm);
            const eye=Math.acos(Math.min(1,Math.max(-1,target.normalize().dot(axis))))*180/Math.PI;
            const receiver=receiverFrame(m),s=skeletal(m);
            const tag={actor,id:spec.id,parts,clip,phase:round(phase,6)};
            if(!first)first={hm,cm,axis};
            rows.push({...tag,headTravel:round(hm.distanceTo(first.hm)),chestTravel:round(cm.distanceTo(first.cm)),
              headTurn:round(axis.angleTo(first.axis)*180/Math.PI),toHands:round(eye),wrist:Math.max(s.wristL,s.wristR),receiver});
            probe.add(rows.length-1,MASK.BODY|MASK.GUN);
          }
        }
      }
    }

    probe.finish((index,result,labels)=>{
      const r=rows[index],{actor,id,parts,clip,phase}=r;
      const hits=intersection(result,labels,r.receiver);
      mergeHits(groups,{actor,id,parts,clip,phase},hits);
      for(const key of ['self','equipment','face','weapon','stock','palms']){
        r[key]=round(hits.reduce((n,h)=>n+(h.kind===key?h.len:0),0));
      }
      r.headContact=round(hits.reduce((n,h)=>n+(h.a.includes('Head/')&&h.b.includes('/gun/')?h.len:0),0));
      r.bodyForward=round(hits.reduce((n,h)=>n+(h.kind==='weapon'&&((h.fromRear??99)>50||h.hi>75)?h.len:0),0));
      r.hits=hits;
      const {receiver,hits:dropped,...compact}=r;samples.push(compact);
      check(Number.isFinite(r.toHands)&&r.wrist<140,'invalid posture',actor,id,clip,phase);
    });
    records.push(...groups.values());
    write('linkage/'+actor+'.json.gz',gzipSync(JSON.stringify(rows)));
    console.log(actor,rows.length,'head contacts',rows.filter(r=>r.headContact>0).length,'hardware',rows.filter(r=>r.bodyForward>0).length);
    csv('linkage.csv',samples);csv('linkage-hits.csv',records);
  }finally{probe.close();m.dispose()}
}
disposeIdleV4();save('linkage.json',report,true);finish();

