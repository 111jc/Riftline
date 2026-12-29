// Offline calibration of small finger rotations in game weapon space. No in-game runtime search.
// node tests/v4-qa-fingers.mjs [--guns=65,151,156] [--grips=0,1,2,3] [--out=...]
import {spawnSync} from 'node:child_process';
import {existsSync,openSync,closeSync,readFileSync,writeFileSync,writeSync,unlinkSync} from 'node:fs';
import {join,relative} from 'node:path';
import {Vector3,Quaternion,Euler} from 'three';
import {assemble} from '../src/v4/weapon-mechanism.js';
import {fitWeapon} from '../src/v4/weapon-fit.js';
import {setOperatorQuality} from '../src/op-quality.js';
import {normalizeAttachments} from '../src/attachments.js';
import {source,project,scratch,options,file,read,save,csv,write,hash,select,provenance,weapons,workshop,round,describe,ledger} from './v4-qa-lib.mjs';
const {check,warn,errors,warnings,finish}=ledger();
const t=performance.now();
const files=['tests/v4-qa-fit.cpp','tests/v4-qa-surfaces.cpp'];
const kernel=readFileSync(join(source,'Workshop/Source/cross.cpp'));
const binary=join(scratch,'fit-'+hash(Buffer.concat([kernel,...files.map(p=>readFileSync(join(project,p)))])).slice(0,12)+(process.platform==='win32'?'.exe':''));
if(!existsSync(binary)){
  writeFileSync(join(scratch,'cross.cpp'),kernel);
  const build=spawnSync(process.env.CXX||'g++',['-std=c++17','-O3','-march=native','-I','tests/v4-output/qa',files[0],'-o',relative(project,binary)],{cwd:project,encoding:'utf8',windowsHide:true});
  if(build.status!==0)throw Error(build.error?.message||build.stderr);
}
const handNames=['Index','Middle','Ring','Pinky','Thumb'],tips=[20,21,20,17,23];
const points=Object.fromEntries(workshop.joints.map(j=>[j.name,new Vector3(...j.rest_mm)]));
function handPose(shape,base,orientation,side){
  const palm=shape.rot.clone().premultiply(orientation);
  const wrist=shape.offset.clone().applyQuaternion(orientation).add(base).multiplyScalar(1000);
  return handNames.map((name,i)=>{
    const prefix=name,initial=wrist.clone(),q=palm.clone(),local=[],world=[],positions=[],p=initial.clone();
    let last='Hand.'+side;
    for(let k=0;k<3;k++){
      const bone=prefix+(k+1)+'.'+side;
      const v=points[bone].clone().sub(points[last]);
      p.add(v.applyQuaternion(q));positions.push(p.clone());
      const a=shape.finger[i*3+k].clone();local.push(a);
      q.multiply(a);world.push(q.clone());
      last=bone;
    }
    positions.push(p.add(points[name+'3.'+side].clone().sub(points[name+'2.'+side]).setLength(tips[i]).applyQuaternion(q)));
    return {positions,world,local,palm};
  });
}

function triangles(root,hands){
  const p=new Vector3(),buf=[];
  const bounds=[hands.slice(0,5),hands.slice(5)].map(list=>{
    const low=new Vector3(Infinity,Infinity,Infinity),high=low.clone().negate();
    for(const f of list)for(const v of f.positions){low.min(v);high.max(v)}
    return [low.addScalar(-58),high.addScalar(58)];
  });
  root.updateMatrixWorld(true);
  root.traverseVisible(n=>{
    if(!n.isMesh)return;
    const attr=n.geometry.attributes.position,index=n.geometry.index?.array;
    const v=new Float32Array(attr.count*3);
    for(let i=0;i<attr.count;i++)p.fromBufferAttribute(attr,i).applyMatrix4(n.matrixWorld).multiplyScalar(1000).toArray(v,i*3);
    for(let k=0;k<(index?.length||attr.count);k+=3){
      const i=(index?.[k]??k)*3,j=(index?.[k+1]??(k+1))*3,l=(index?.[k+2]??(k+2))*3;
      const meets=b=>!(Math.min(v[i],v[j],v[l])>b[1].x||Math.max(v[i],v[j],v[l])<b[0].x||
        Math.min(v[i+1],v[j+1],v[l+1])>b[1].y||Math.max(v[i+1],v[j+1],v[l+1])<b[0].y||
        Math.min(v[i+2],v[j+2],v[l+2])>b[1].z||Math.max(v[i+2],v[j+2],v[l+2])<b[0].z);
      if(!meets(bounds[0])&&!meets(bounds[1]))continue;
      for(const a of [i,j,l])buf.push(v[a],v[a+1],v[a+2]);
    }
  });
  if(!buf.length)throw Error('No visible geometry '+root.name);
  return new Float32Array(buf);
}
function increments(finger,solved,slot){
  const dest=solved.points.map(p=>new Vector3(...p)),values=[];
  let parent=finger.palm;
  for(let i=0;i<3;i++){
    const old=finger.positions[i+1].clone().sub(finger.positions[i]).normalize();
    const dir=dest[i+1].clone().sub(dest[i]).normalize();
    const world=new Quaternion().setFromUnitVectors(old,dir).multiply(finger.world[i]);
    const local=parent.clone().invert().multiply(world);
    const change=local.multiply(finger.local[i].clone().invert()).normalize();
    const sign=change.w<0?-1:1;
    const v=[change.x,change.y,change.z].map(x=>Math.round(x*32767*sign));
    if(Math.hypot(...v)>2)values.push(slot*3+i,...v);
    parent=world;
  }
  return values;
}

// Reconstruct the pull pose on the original trigger tip. The original endpoint
// and all segment lengths are immutable. A moving index has three joints, so
// the middle point can move along the intersection circle of the last two links.
function preservePull(fit,changes){
  if(!fit.trigger||!changes.length)return [];
  const original=fit.trigger.pull;
  const shape={...original,finger:original.finger.map(q=>q.clone())};
  for(let i=0;i<changes.length;i+=4){
    const j=changes[i],x=changes[i+1]/32767,y=changes[i+2]/32767,z=changes[i+3]/32767;
    shape.finger[j].premultiply(new Quaternion(x,y,z,Math.sqrt(Math.max(0,1-x*x-y*y-z*z))));
  }
  const base=handPose(original,fit.rear,fit.rearQ,'R')[0];
  const guess=handPose(shape,fit.rear,fit.rearQ,'R')[0].positions;
  const a=base.positions[0],c=base.positions[3];
  const l=base.positions[1].distanceTo(a),u=base.positions[2].distanceTo(base.positions[1]),v=base.positions[2].distanceTo(c);
  for(let i=0;i<=40;i++){
    const b=guess[1].clone().lerp(base.positions[1],i/40).sub(a).setLength(l).add(a),axis=c.clone().sub(b),d=axis.length();
    if(d>u+v+1e-7||d<Math.abs(u-v))continue;
    axis.normalize();
    const axial=(u*u-v*v+d*d)/(2*d),radius=Math.sqrt(Math.max(0,u*u-axial*axial));
    const dir=guess[2].clone().sub(b);
    dir.addScaledVector(axis,-dir.dot(axis)).setLength(radius);
    const mid=b.clone().addScaledVector(axis,axial).add(dir);
    return increments(base,{points:[a,b,mid,c].map(p=>p.toArray())},0);
  }
  throw Error('No feasible trigger constraint');
}

const selection=select(weapons,'id',options.guns);
const grips=String(options.grips||'0,1,2,3').split(',').map(Number);
const all=[],right={},left={},offsets={},pulls={},audit={provenance:provenance(),errors,warnings},stats=[];
const ints=(...n)=>new Int32Array(n);
setOperatorQuality(3);
for(const spec of selection){
  const path=join(scratch,'fit-'+process.pid+'.bin'),fd=openSync(path,'w');
  const writeChunk=a=>{const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength);writeSync(fd,b)};
  const packet=[];
  try{
    writeChunk(ints(0x46495434));
    for(const grip of grips){
      const kit=normalizeAttachments(spec,[0,grip,0,0,0]);
      if(kit[1]!==grip)continue;
      const m=assemble(spec.id,0,kit),fit=fitWeapon(m,true,false);
      try{
        m.update(0,{clip:'Rifle_Aim'},{name:'Rifle_Aim',phase:.31,armed:true});
        const hands=[...handPose(fit.shapeR,fit.rear,fit.rearQ,'R'),...handPose(fit.shapeL,fit.hold,fit.holdQ,'L')];
        const geom=triangles(m.root,hands);
        const flags=(grip===0?3:2)|(grip===0?4:0)|(fit.support!=='pistol'&&![110,111].includes(spec.id)?8:0);
        writeChunk(ints(1,spec.id,grip,flags));
        writeChunk(new Float32Array(hands.flatMap(h=>h.positions.flatMap(v=>v.toArray()))));
        const pivot=fit.hold.clone().multiplyScalar(1000),wrist=fit.shapeL.offset.clone().applyQuaternion(fit.holdQ).multiplyScalar(1000).add(pivot);
        writeChunk(new Float32Array([...pivot.toArray(),...wrist.toArray()]));
        writeChunk(ints(geom.length/9));writeChunk(geom);
        packet.push({hands,grip,fit,wrist,triangles:geom.length/9});
      }finally{m.dispose()}
    }
    writeChunk(ints(0));
  }finally{closeSync(fd)}
  const input=openSync(path,'r');
  let result;
  try{result=spawnSync(binary,[],{encoding:'utf8',stdio:[input,'pipe','pipe'],windowsHide:true})}
  finally{closeSync(input);unlinkSync(path)}
  if(result.status!==0)throw Error(result.error?.message||result.stderr||'Native fit '+result.status);
  const lines=result.stdout.trim().split(/\r?\n/).filter(Boolean);
  if(lines.length!==packet.length)throw Error('packet count mismatch');
  for(const [idx,line] of lines.entries()){
    const {hands,grip,fit,wrist,triangles}=packet[idx];
    const row=JSON.parse(line),vr=[],vl=[];
    if(row.id!==spec.id||row.grip!==grip)throw Error('out of order result');
    if(row.delta.some(Boolean)){
      const [x,y,z,rx,ry,rz]=row.delta;
      offsets[spec.id*4+grip]=row.delta;
      const target=fit.hold.clone().add(new Vector3(x,y,z).multiplyScalar(.001));
      const q=fit.holdQ.clone().premultiply(new Quaternion().setFromEuler(new Euler(rx,ry,rz)));
      const newWrist=fit.shapeL.offset.clone().applyQuaternion(q).add(target).multiplyScalar(1000);
      check(wrist.distanceTo(newWrist)<24,'large support movement',spec.id,grip,wrist.distanceTo(newWrist));
      hands.splice(5,5,...handPose(fit.shapeL,target,q,'L'));
    }
    for(const f of row.fingers){
      if(f.i<5&&grip>0)continue;
      const adjusted=increments(hands[f.i],f,f.i%5);
      if(f.i===0)check(hands[f.i].positions[3].distanceTo(new Vector3(...f.points[3]))<.01,'trigger tip changed',spec.id,adjusted);
      if(f.i===0&&fit.trigger&&adjusted.length)pulls[spec.id]=preservePull(fit,adjusted);
      if(f.i<5)vr.push(...adjusted);else vl.push(...adjusted);
      let maximum=0;
      for(let k=0;k<adjusted.length;k+=4)maximum=Math.max(maximum,2*Math.asin(Math.hypot(...adjusted.slice(k+1,k+4))/32767)*180/Math.PI);
      const stat={id:spec.id,name:spec.name,grip,side:f.i<5?'R':'L',digit:handNames[f.i%5],move:f.move,angle:round(maximum),
        was:f.was[0],now:f.now[0],oldSpan:f.was[1],newSpan:f.now[1],oldGap:f.was[2],newGap:f.now[2],change:adjusted.length/4};
      stats.push(stat);
    }
    if(vr.length)right[spec.id]=vr;
    if(vl.length)left[spec.id*4+grip]=vl;
    all.push({id:spec.id,grip,triangles,R:vr.length/4,L:vl.length/4});
  }
  if((spec.id+1)%20===0)console.log('calibrated',spec.id+1,all.length,round((performance.now()-t)/1000)+'s');
}

audit.offsets=offsets;
audit.seconds=round((performance.now()-t)/1000);
audit.combinations=all;
audit.metrics={};
for(const side of ['R','L']){
  const subset=stats.filter(x=>x.side===side);
  audit.metrics[side]={digits:subset.length,
    changed:subset.filter(x=>x.change).length,previous:subset.filter(x=>x.was).length,after:subset.filter(x=>x.now).length,
    severeBefore:subset.filter(x=>x.oldSpan>=10).length,severeAfter:subset.filter(x=>x.newSpan>=10).length,
    move:describe(subset.map(x=>x.move)),angle:describe(subset.map(x=>x.angle))};
}
csv('fingers-fit.csv',stats);save('fit.json',audit,true);
function table(rows){return '{\n'+Object.entries(rows).map(([key,value])=>'  '+key+':['+value.join(',')+']').join(',\n')+'\n}'}
const fn=[
  '// Offline V4 glove fitting. Generated with tests/v4-qa-fingers.mjs.',
  '// Local delta rotations retain trigger tip and safety. Optional support offset in mm and XYZ radians.',
  "import {Quaternion,Euler} from 'three';",
  'const right='+table(right)+';',
  'const left='+table(left)+';',
  'const pulls='+table(pulls)+';',
  'const seats='+table(offsets)+';',
  'const tweak=new Quaternion(),angles=new Euler();',
  'function corrected(shape,rows,safe=false){',
  '  if(!shape||!rows)return shape;',
  '  const finger=shape.finger.slice();',
  '  for(let i=0;i<rows.length;i+=4){',
  '    const n=rows[i],x=rows[i+1]/32767,y=rows[i+2]/32767,z=rows[i+3]/32767;',
  '    if(safe&&n<3)continue;',
  '    tweak.set(x,y,z,Math.sqrt(Math.max(0,1-x*x-y*y-z*z)));',
  '    finger[n]=finger[n].clone().premultiply(tweak).normalize();',
  '  }',
  '  return {...shape,finger};',
  '}',
  'export function refineGrip(id,grip,shapeR,shapeL,trigger,hold,holdQ){',
  '  const delta=seats[id*4+grip];',
  '  if(delta){',
  '    const [x,y,z,rx,ry,rz]=delta;',
  '    hold.x+=x*.001;hold.y+=y*.001;hold.z+=z*.001;',
  '    holdQ.premultiply(tweak.setFromEuler(angles.set(rx,ry,rz)));',
  '  }',
  '  const r=right[id],l=left[id*4+grip];',
  '  const aim=corrected(shapeR,r);',
  '  return {shapeR:aim,shapeL:corrected(shapeL,l),',
  '    trigger:trigger&&r?{...trigger,aim,pull:corrected(corrected(trigger.pull,r,true),pulls[id]),safe:corrected(trigger.safe,r,true)}:trigger};',
  '}',''
];
write('weapon-fingers.mjs',fn.join('\n'));
console.log(all.length+' configurations in '+audit.seconds+'s',audit.metrics);finish();
