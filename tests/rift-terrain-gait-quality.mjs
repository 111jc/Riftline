import {createHash} from 'node:crypto';
import {Scene,Vector3} from 'three';
import {createField} from '../src/field.js';
import {createEnemy,createOperator,setOperatorQuality} from '../src/operators.js';
import {Gait} from '../src/op-gait.js';
const meta=new WeakMap(),originalSample=Gait.prototype.sample,originalTarget=Gait.prototype.target;
Gait.prototype.sample=function(...args){const ok=originalSample.apply(this,args);meta.set(this.root,{ok,f:[]});return ok};
Gait.prototype.target=function(s,f,...args){const v=originalTarget.call(this,s,f,...args),u=(this.phase+(s<0?.5:0))%1;
 meta.get(this.root).f[s<0?0:1]={u,duty:this.duty,grounded:u<this.duty,stable:u/this.duty>=.1&&u/this.duty<=.9&&args[2]*this.weight>.8&&!this.preview,locked:f.locked,phase:this.phase,
  height:f.height,lift:f.lift,desiredY:this.root.position.y+(.112+(f.height??f.lift))*this.scale.y,
  x:this.x+f.dx*this.scale.x*this.cs-f.forward*this.scale.z*this.sn,
  z:this.z-f.dx*this.scale.x*this.sn-f.forward*this.scale.z*this.cs,
  pitch:f.toe+(f.groundPitch||0),roll:f.groundRoll};
 return v};
const {argv}=process;
const v=new Vector3(),b=new Vector3();
const cases=[
 {id:2,name:'snow',start:[-23,0,-38],end:[-15,0,-38],speed:1.1},
 {id:7,name:'stairs-up',start:[-24.26,0,0],end:[-15.49,4.63,0],speed:1.28},
 {id:7,name:'stairs-down',start:[-15.49,4.63,0],end:[-24.26,0,0],speed:1.28}
];
const q=(a,p)=>a.length?[...a].sort((a,b)=>a-b)[Math.round(p*(a.length-1))]:null;
const enabled=argv.includes('--no-terrain')?false:true;
const rev=!argv.includes('--no-revision');
let failed=0;
const qualities=argv.includes('--lod-matrix')?[0,5]:[1];
for(const quality of qualities)for(const c of cases){
 setOperatorQuality(quality);
 if(argv.includes('--stairs')&&c.id!==7)continue;
 const scene=new Scene(),field=createField(scene,c.id,()=>{},0);
 for(const [kind,make] of [...Array.from({length:3},(_,i)=>['npc'+i,s=>createEnemy(s,i,0)]),...Array.from({length:6},(_,i)=>['operator'+i,s=>createOperator(s,{actor:i,suit:i,head:2})])]){
 const m=make(scene),root=m.root,mesh=root.children.find(x=>x.isSkinnedMesh),g=mesh.geometry,P=g.getAttribute('position'),I=g.getAttribute('skinIndex'),W=g.getAttribute('skinWeight');
 const names=mesh.skeleton.bones.map(b=>b.name),sole=['bootL','bootR'].map(name=>{const id=names.indexOf(name);return Array.from({length:P.count},(_,i)=>i).filter(i=>I.getX(i)===id&&W.getX(i)>.8&&P.getY(i)<.025)});
 const p=new Vector3(...c.start);p.y=field.floor(p.x,p.z,p.y+.4,.3);root.position.copy(p);root.rotation.y=c.end[0]>c.start[0]?-Math.PI/2:Math.PI/2;m.resetGait?.();
 let queryCount=0;const groundAt=(x,z,top)=>{queryCount++;return field.floor(x,z,top,.002)};
 let prev=null,prevMeta=null,prevRootY=p.y,pen=[],hover=[],coverage=[],vertical=[],allVertical=[],allFlexDelta=[],horizontal=[],stableSlip=[],flexes=[],flexDelta=[],events=[],frameCount=0;let prevFlex=null,hoverRun=[0,0],maxHoverRun=0,penRun=[0,0],maxPenRun=0;const poseDigest=createHash('sha256');const dt=1/60,sign=Math.sign(c.end[0]-c.start[0]),count=Math.ceil(Math.abs(c.end[0]-c.start[0])/c.speed/dt);
 for(let i=0;i<count;i++){
  const x=p.x,z=p.z,oldY=p.y;field.move(p,sign*Math.min(c.speed*dt,Math.abs(c.end[0]-p.x)),0,.305,1.79,.44);
  p.y=Math.max(field.floor(p.x,p.z,p.y+.04,.3),p.y-dt*7);
  const traveled=Math.hypot(p.x-x,p.z-z);root.position.copy(p);
  m.update(dt,{time:i*dt,speed:Math.min(1,traveled/(dt*3.6)),travel:traveled,display:false,lean:0,terrainVisual:enabled,terrainRevision:rev?field.revision??0:undefined,groundAt});
  root.updateMatrixWorld(true);
  const md=meta.get(root),feet=['bootL','bootR'].map(name=>root.getObjectByName(name).getWorldPosition(new Vector3()).toArray());
  const flex=['L','R'].map((k,j)=>{const hip=root.getObjectByName('leg'+k).getWorldPosition(new Vector3()),knee=root.getObjectByName('shin'+k).getWorldPosition(new Vector3()),ankle=new Vector3(...feet[j]);return 180-hip.sub(knee).angleTo(ankle.sub(knee))*180/Math.PI});
  poseDigest.update(JSON.stringify([p.toArray(),feet,flex].flat(3).map(n=>Math.round(n*1e8)))+"\n");
  if(prev){allVertical.push(...feet.map((f,k)=>Math.abs(f[1]-prev[k][1])));allFlexDelta.push(...flex.map((f,k)=>Math.abs(f-prevFlex[k])))}
  if(i>=30&&traveled>.001){frameCount++;
   for(let k=0;k<2;k++){
    let low=Infinity,close=0;
    for(const idx of sole[k]){mesh.getVertexPosition(idx,v).applyMatrix4(mesh.matrixWorld);const d=v.y-field.floor(v.x,v.z,p.y+.45,.001);low=Math.min(low,d);if(Math.abs(d)<=.012)close++}
    if(low<0)pen.push(-low);
    penRun[k]=low<-.015?penRun[k]+1:0;maxPenRun=Math.max(maxPenRun,penRun[k]);
    if(md?.ok&&md.f[k]?.stable){
      hover.push(Math.max(0,low));coverage.push(close/sole[k].length);
      hoverRun[k]=low>.012?hoverRun[k]+1:0;
      if(prev&&prevMeta?.f[k]?.stable)stableSlip.push(Math.hypot(feet[k][0]-prev[k][0],feet[k][2]-prev[k][2]));
    }else hoverRun[k]=0;
    maxHoverRun=Math.max(maxHoverRun,hoverRun[k]);
    flexes.push(flex[k]);if(prevFlex)flexDelta.push(Math.abs(flex[k]-prevFlex[k]));
    if(prev){
      horizontal.push(Math.hypot(feet[k][0]-prev[k][0],feet[k][2]-prev[k][2]));
      const delta=feet[k][1]-prev[k][1];vertical.push(Math.abs(delta));
      if(Math.abs(delta)>.025)events.push({frame:i,t:i*dt,k,delta,root:[p.x,p.y,p.z],rootDelta:p.y-prevRootY,
      boot:feet[k],prevBoot:prev[k],current:md?.f[k],previous:prevMeta?.f[k],gap:low});
    }
   }
  }
  prev=feet;prevMeta=md;prevRootY=p.y;prevFlex=flex;
 }
 events.sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta));
 const row={case:c.name,kind,quality,enabled,revision:rev,end:p.toArray(),count,frameCount,queryCount,queryPerFrame:queryCount/count,penMax:q(pen,1),hoverP95:q(hover,.95),coverageMedian:q(coverage,.5),
 verticalP95:q(vertical,.95),verticalMax:q(vertical,1),allVerticalMax:q(allVertical,1),horizontalP95:q(horizontal,.95),horizontalMax:q(horizontal,1),stableSlipMax:q(stableSlip,1),hoverMax:q(hover,1),maxHoverRun,maxPenRun,flexMin:q(flexes,0),flexP95:q(flexes,.95),flexMax:q(flexes,1),flexDeltaMax:q(flexDelta,1),allFlexDeltaMax:q(allFlexDelta,1),poseDigest:poseDigest.digest('hex'),eventCount:events.length,events:events.slice(0,2)};
 const violations=[];
 if(enabled){
   if((row.penMax??0)>.015)violations.push("sole penetration >15mm");
   if(row.hoverMax>.012)violations.push("stable support hover >12mm");
   if(row.allVerticalMax>.055)violations.push("ankle vertical pop >55mm/60Hz");
   if(row.allFlexDeltaMax>20.000001)violations.push("knee flex jump >20deg/60Hz");
   if(row.stableSlipMax>.003)violations.push("stable ankle slip >3mm/frame");
   if(Math.abs(p.x-c.end[0])>1e-7||Math.abs(p.z-c.end[2])>1e-7)violations.push("authoritative end mismatch");
 }
 row.violations=violations;failed+=violations.length;
 console.log(JSON.stringify(row));
 m.dispose();
 }
 field.dispose();
}
if(failed)process.exitCode=1;

