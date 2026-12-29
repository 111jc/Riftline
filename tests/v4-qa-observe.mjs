// Post-IK skeleton and skin readback. All distances are millimetres, angles degrees.
import {Vector3,Matrix4} from 'three';
import {workshop,visible,round,hash,clean,gait} from './v4-qa-lib.mjs';
const d2r=180/Math.PI;
const A=new Vector3(),B=new Vector3(),C=new Vector3(),D=new Vector3(),E=new Vector3();
const inv=new Matrix4(),M=new Matrix4();
const forward=new Vector3(0,0,-1),sides=['R','L'];
const rest=Object.fromEntries(workshop.joints.map(j=>[clean(j.name),new Vector3(...j.rest_mm)]));
const angle=(v,w)=>Math.atan2(C.crossVectors(v,w).length(),v.dot(w))*d2r;
const mm3=v=>v.toArray().map(n=>round(n*1000,5));
const distance=(a,b)=>a.distanceTo(b)*1000;
const world=(v,b)=>v.setFromMatrixPosition(b.matrixWorld);
const len=(a,b)=>world(A,a).distanceTo(world(B,b))*1000;
export function skeletal(model){
  const b=model.rig.bones,rows={},d=[];
  for(const side of sides){
    const shoulder=b['UpperArm'+side],elbow=b['Forearm'+side],wrist=b['Hand'+side];
    const hip=b['Thigh'+side],knee=b['Shin'+side],ankle=b['Foot'+side];
    world(A,elbow).sub(world(D,shoulder));
    world(B,wrist).sub(world(E,elbow));
    rows['elbow'+side]=round(angle(A,B));
    A.subVectors(rest['Hand'+side],rest['Forearm'+side]).transformDirection(wrist.matrixWorld);
    rows['wrist'+side]=round(angle(A,B));
    world(A,knee).sub(world(D,hip));world(B,ankle).sub(world(E,knee));
    const flex=angle(A,B);rows['knee'+side]=round(flex);
    D.set(1,0,0).transformDirection(ankle.matrixWorld);
    rows['inverted'+side]=flex>=2&&C.dot(D)<0;
    const nodes=[shoulder,elbow,wrist,hip,knee,ankle];
    for(const i of [0,1,3,4]){
      const e=nodes[i],f=nodes[i+1];
      d.push(len(e,f)-rest[e.name].distanceTo(rest[f.name]));
    }
  }
  rows.maxLength=round(Math.max(...d.map(Math.abs)),5);
  rows.minDelta=round(Math.min(...d),4);rows.maxDelta=round(Math.max(...d),4);
  rows.hipsY=round(world(A,b.Hips).y*1000);
  return rows;
}

export function actorSnapshot(model){
  const list=[];
  model.root.traverseVisible(m=>{
    if(!m.isMesh)return;
    const g=m.geometry;
    list.push({name:m.name,triangles:(g.index?.count||g.attributes.position.count)/3,vertices:g.attributes.position.count,
      geometry:hash(g.attributes.position.array).slice(0,16),material:m.material.name,slot:m.userData.slot,kitParts:g.userData.parts?.length||0});
  });
  return list;
}
export function bindingSummary(model){
  const b=model.rig.bones,nodes=[],targets=new Map();
  const channels=model.rig.animations[0].tracks.map(t=>t.name);
  for(const name of channels){
    const [key,property]=name.split('.');
    const object=b[key]||model.rig.body.getObjectByName(key);
    const v=object?.[property];
    if(v==null)throw Error('Missing runtime channel '+name);
    targets.set(name,v);
  }
  model.root.traverse(n=>nodes.push(n));
  return {nodes,targets,channels};
}
export function validateFrame(model,bindings){
  let maxQuaternionError=0;
  for(const n of bindings.nodes){
    const q=n.quaternion,err=Math.abs(q.x*q.x+q.y*q.y+q.z*q.z+q.w*q.w-1);
    if(!Number.isFinite(err))return {bad:'quaternion '+n.name};
    maxQuaternionError=Math.max(maxQuaternionError,err);
    const a=n.matrixWorld.elements;
    for(let i=0;i<16;i++)if(!Number.isFinite(a[i]))return {bad:'matrix '+n.name};
    if(n.morphTargetInfluences&&!n.morphTargetInfluences.every(Number.isFinite))return {bad:'morph '+n.name};
  }
  return {maxQuaternionError};
}
export function checkpoint(model){
  const b=model.rig.bones,a=[];
  for(const name of ['Hips','Chest','Head','FootR','FootL','ForearmR','ForearmL','HandR','HandL','Index3R','Index3L','Thumb3R','Thumb3L','Grenade','Carbine']){
    const m=b[name].matrixWorld.elements;
    for(let i=0;i<3;i++)a.push(m[12+i]*1000);
  }
  if(visible(model.rig.gun))a.push(...mm3(model.getMuzzle(A)));
  return a;
}
export function seekError(a,b){return a.length===b.length?Math.max(...a.map((x,i)=>Math.abs(x-b[i]))):Infinity}

export function compareKeys(base,bindings,step){
  const da={leg:0,upper:0,arm:0,prop:0,hips:0,cloth:0,scale:0,translation:0};
  for(const t of base.tracks){
    const prop=bindings.targets.get(t.name),width=t.values.length/t.times.length;
    if(t.times.length!==1&&t.times.length!==base.frames)throw Error('nonuniform track '+base.name+' '+t.name);
    const k=t.times.length===1?0:step*width,x=t.values;
    if(width===4){
      const c=prop.x*x[k]+prop.y*x[k+1]+prop.z*x[k+2]+prop.w*x[k+3];
      const norm=Math.sqrt(prop.lengthSq()*(x[k]**2+x[k+1]**2+x[k+2]**2+x[k+3]**2));
      const delta=2*Math.acos(Math.min(1,Math.abs(c)/norm))*d2r;
      const group=/^(Thigh|Shin|Foot|Toe|Patella)/.test(t.name)?'leg':
        /^(Carbine|Grenade)/.test(t.name)?'prop':
        /^(Hips|Spine|Chest|Neck|Head)/.test(t.name)?'upper':'arm';
      da[group]=Math.max(da[group],delta);
    }else if(width===3){
      const scalar=t.name.endsWith('scale');
      const key=scalar?'scale':t.name==='Hips.position'?'hips':'translation';
      const d=Math.hypot(prop.x-x[k],prop.y-x[k+1],prop.z-x[k+2])*(scalar?1:1000);
      da[key]=Math.max(da[key],d);
    }else if(width===2)da.cloth=Math.max(da.cloth,Math.abs(prop[0]-x[k]),Math.abs(prop[1]-x[k+1]));
    else throw Error('unknown track width '+t.name);
  }
  return da;
}

export function inspectGun(model,{rim=false}={}){
  const {gun,gunRig:built,bones}=model.rig;
  if(!gun||!built)throw Error('No gameplay gun attached to '+model.rig.entry.id);
  const spec=built.spec,m=model.metrics(),id=spec.id;
  const observed=model.getMuzzle(new Vector3());
  const local=observed.clone().applyMatrix4(inv.copy(gun.matrixWorld).invert());
  const barrel=spec.rotary||spec.action==='breach'?built.pump:gun;
  const bore=observed.clone().applyMatrix4(M.copy(barrel.matrixWorld).invert());
  const target=A.set(0,spec.muzzleY??(spec.proto===5?2:0),spec.muzzle).multiplyScalar(.001);
  let socket=-1;
  if(spec.rotary){
    const step=Math.PI/3,cy=.001;
    socket=(Math.round(Math.atan2(bore.x,bore.y-cy)/step)+6)%6;
    target.set(.035*Math.sin(socket*step),cy+.035*Math.cos(socket*step),-.896);
  }
  const muzzleError=distance(bore,target);
  const facing=B.copy(forward).transformDirection(model.root.matrixWorld);
  const aim=D.copy(forward).transformDirection(barrel.matrixWorld);
  const aimAngle=angle(facing,aim);
  const dirError=Array.isArray(m.direction)?angle(aim,E.fromArray(m.direction)):null;
  const result={
    id,name:spec.name,mechanism:spec.action,visible:visible(gun),meshName:gun.name,
    parts:gun.userData.attachments?.join(''),muzzleError:round(muzzleError,6),aimAngle:round(aimAngle),axisError:round(dirError,5),
    port:socket,muzzleZ:round(local.z*1000),muzzleY:round(local.y*1000),muzzleX:round(local.x*1000),
    magVisible:visible(built.mag),motionL:m.contactL,motionR:m.contactR,gunMode:m.kind
  };
  if(rim){
    // Closest rendered vertex to the aperture. A hollow barrel/launcher has a nonzero rim radius.
    let d=Infinity,cap=-Infinity,depth=0,part=null;
    gun.traverseVisible(n=>{
      if(!n.isMesh||/spent|loader|hole|optic/i.test(n.name)||(!spec.loadedRound&&/mag/i.test(n.name)))return;
      const p=n.geometry.attributes.position;
      M.copy(barrel.matrixWorld).invert().multiply(n.matrixWorld);
      for(let i=0;i<p.count;i++){
        const v=A.fromBufferAttribute(p,i).applyMatrix4(M).sub(bore),ds=v.lengthSq();
        if(ds<d){d=ds;depth=v.z;part=n.name;}
        cap=Math.max(cap,-v.z);
      }
    });
    result.apertureRadius=round(Math.sqrt(d)*1000);result.apertureZ=round(depth*1000);result.tipExtension=round(cap*1000);result.aperturePart=part;
  }
  for(const side of sides){
    const hand=world(A,bones['Hand'+side]);
    const target=m['target'+side],actual=m['wrist'+side];
    result['targetError'+side]=Array.isArray(target)?round(distance(hand,B.fromArray(target)),5):null;
    result['wristReadback'+side]=Array.isArray(actual)?round(distance(hand,B.fromArray(actual)),5):null;
    const points=[];
    for(const name of ['Hand','Index3','Middle3','Ring3','Pinky3','Thumb3']){
      points.push(...mm3(world(A,bones[name+side]).applyMatrix4(inv)));
    }
    result['local'+side]=points;
  }
  result.slide=m.slide;
  return result;
}
export function jointDrift(a,b,side){
  const A=a['local'+side],B=b['local'+side];
  const gaps=[];
  for(let i=0;i<A.length;i+=3)gaps.push(Math.hypot(A[i]-B[i],A[i+1]-B[i+1],A[i+2]-B[i+2]));
  return {wrist:round(gaps[0],4),digits:round(Math.max(...gaps.slice(1)),4)};
}

function decodePoint(row,k){
  const v=row.g?.[k];
  return v&&v[1]>0?v[0]:null;
}
// Conservative intervals from the live receiver's local +Z (butt) axis.
// A long, sloped face can cross the 42 mm centroid cut used by the fast scan.
export function receiverFrame(model){
  const body=model.rig.gunRig?.body;
  if(!body||!visible(body))return null;
  const g=body.geometry;if(!g.boundingBox)g.computeBoundingBox();
  const e=M.copy(body.matrixWorld).invert().elements;
  return [g.boundingBox.max.z*1000,e[2],e[6],e[10],e[14]*1000];
}
export function intersection(row,labels,receiver=null){
  const pairs=[];
  for(const [u,v,n,len,x,y,z,sx,sy,sz] of row.h){
    const a=labels[u],b=labels[v];
    const gun=b.label.startsWith('gun/'),glove=a.type.startsWith('Glove');
    const kind=gun?(glove?b.type==='Magazine'?'mag':'hand':b.type==='Stock'?'stock':a.type.endsWith('Head')?'face':'weapon'):
      a.type.startsWith('Boot')?'boots':glove&&b.type.startsWith('Glove')?'palms':/Gear|Cuff/.test(a.type+b.type)?'equipment':'self';
    const pair={kind,a:a.type+'/'+a.label,b:b.type+'/'+b.label,tri:n,len,x,y,z,sx,sy,sz};
    if(receiver&&b.label==='gun/body'){
      const [end,zx,zy,zz,zt]=receiver;
      const depth=end-(x*zx+y*zy+z*zz+zt),extent=(sx*Math.abs(zx)+sy*Math.abs(zy)+sz*Math.abs(zz))*.5;
      pair.fromRear=round(depth);pair.lo=round(depth-extent);pair.hi=round(depth+extent);
    }
    pairs.push(pair);
  }
  return pairs;
}
export function contacts(row,hits,pistol){
  const touching=(side,mag=false)=>hits.some(t=>(mag?t.kind==='mag':['hand','mag'].includes(t.kind))&&t.a.startsWith('Glove'+side));
  const touchBoth=hits.some(h=>h.kind==='palms');
  const right=touching('R')?0:decodePoint(row,0),left=touching('L')?0:decodePoint(row,1);
  const clasp=touchBoth?0:decodePoint(row,8);
  return {
    gripR:right,gripL:pistol&&clasp!=null?Math.min(left??1e9,clasp):left,pistolClasp:pistol?clasp:null,
    sampledR:decodePoint(row,0),sampledL:decodePoint(row,1),indexR:decodePoint(row,2),indexL:decodePoint(row,3),
    thumbR:decodePoint(row,4),thumbL:decodePoint(row,5),magL:touching('L',true)?0:decodePoint(row,6),
    magR:touching('R',true)?0:decodePoint(row,7),stockBody:hits.some(h=>h.kind==='stock')?0:decodePoint(row,9),
    foreGrip:decodePoint(row,10),receiver:decodePoint(row,11),middleR:decodePoint(row,12),middleL:decodePoint(row,13),
    ringR:decodePoint(row,14),ringL:decodePoint(row,15),littleR:decodePoint(row,16),littleL:decodePoint(row,17),
    nearR:round(row.g[0][2]/row.g[0][1],4),nearL:round(row.g[1][2]/row.g[1][1],4)
  };
}
export function mergeHits(groups,tag,hits){
  const seen=new Set();
  for(const e of hits){
    const key=[tag.actor,tag.clip,tag.id,tag.parts,e.kind,e.a,e.b].join('|');
    const record=groups.get(key)||{...tag,kind:e.kind,a:e.a,b:e.b,frames:0,peak:-1,fromRear:null,lo:null,hi:null,furthestMm:null};
    if(!seen.has(key)){record.frames++;seen.add(key);}
    if(e.len>record.peak)Object.assign(record,{peak:e.len,phase:tag.phase,tri:e.tri,x:e.x,y:e.y,z:e.z,sx:e.sx,sy:e.sy,sz:e.sz});
    if(e.fromRear!=null){
      if(e.len===record.peak)Object.assign(record,{fromRear:e.fromRear,lo:e.lo,hi:e.hi});
      record.furthestMm=Math.max(record.furthestMm??-1e6,e.hi);
    }
    groups.set(key,record);
  }
}

export function footwear(model,action,{count=30,sourceMotion=false}={}){
  const params=gait[action.name.replace('Rifle_','')];if(!params)return [];
  const [dx,dz,hold]=params,boots=model.rig.body.getObjectByName('Boots');
  if(!boots?.isSkinnedMesh||!boots.visible)throw Error('Missing boots '+model.rig.entry.id);
  const p=boots.geometry.attributes.position,results=[];
  for(const s of [-1,1]){
    const lead=dx?s===-Math.sign(dx):s>0;
    const ids=[];
    for(let k=0;k<p.count;k++)if(p.getX(k)*s>0&&p.getY(k)<.051)ids.push(k);
    if(!ids.length)throw Error('Empty sole');
    let previous=new Float64Array(ids.length*2),now=new Float64Array(ids.length*2);
    let maxDelta=0,total=0,maxY=-Infinity,minY=Infinity,worstAt=0;
    for(let i=0;i<count;i++){
      const a=hold*i/(count-1),phase=(a+(lead?0:.5))%1;
      model.update(0,{clip:action.name,phase,melee:-1,armed:action.armed,sourceMotion});model.root.updateMatrixWorld(true);
      let low=Infinity,point=-1;
      for(let k=0;k<ids.length;k++){
        boots.getVertexPosition(ids[k],A).applyMatrix4(boots.matrixWorld);
        now[2*k]=A.x*1000+dx*a;now[2*k+1]=A.z*1000+dz*a;
        if(A.y<low){low=A.y;point=k*2;}
      }
      minY=Math.min(minY,low*1000);maxY=Math.max(maxY,low*1000);
      if(i){
        const delta=Math.hypot(now[point]-previous[point],now[point+1]-previous[point+1]);
        total+=delta;if(delta>maxDelta){maxDelta=delta;worstAt=phase;}
      }
      [previous,now]=[now,previous];
    }
    results.push({actor:model.rig.entry.id,clip:action.name,sourceMotion,side:s===1?'L':'R',taps:count,vertices:ids.length,
      minY:round(minY),maxY:round(maxY),drift:round(total),peakStep:round(maxDelta),phase:round(worstAt,5)});
  }
  return results;
}
