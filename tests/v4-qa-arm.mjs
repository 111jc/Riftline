// Material cross-sections. Intersect the undeformed garment with 32 rays in
// each station perpendicular to the rest arm, then carry those exact triangle
// coordinates through the game's actual blend shapes and skinning. This keeps
// a flexed forearm from being mistaken for a second layer of the upper arm.
import {Scene,Vector3,Quaternion} from 'three';
import {options,select,runtime,ledger,save,csv,write,round,describe,provenance,visible,poseState} from './v4-qa-lib.mjs';
import {bindMotion} from '../src/v4/motion-sampler.js';
import {Group} from 'three';
import {gzipSync} from 'node:zlib';
const {V4_LIST,V4_ACTIONS,createV4Actor,loadV4,cloneV4,releaseV4,disposeIdleV4}=await runtime();
const {errors,warnings,check,warn,finish}=ledger();
const actors=select(V4_LIST,'id',options.actors||'M01');
const standard='Bind,Idle,Rifle_Aim,Rifle_Ready,Walk,Run,Rifle_Run,Crouch,Prone,Rifle_Prone,Rifle_Crawl,Reload,Switch,Inspect,Climb,Vault,GetUp,Rifle_GetUp';
const actions=select(V4_ACTIONS,'name',options.actions==='all'?false:options.actions||standard);
const lod=options.lod||'near',gun=Number(options.gun??43),lead=options.reference===true;
const report={provenance:provenance(),actors:actors.map(a=>a.id),lod,gun,reference:lead,summary:[],errors,warnings};
const samples=Number(options.samples||25);
const N=32,rays=Array.from({length:N},(_,i)=>[Math.cos(i*2*Math.PI/N),Math.sin(i*2*Math.PI/N)]);
const S=.615661475,C=.788010754,T=180/Math.PI;
const v=new Vector3(),w=new Vector3(),u=new Vector3(),roll=new Quaternion(),qTmp=new Quaternion();
const f=round;
const zones=[45,70,95,120,145,170,195,220,235,250,265,280,291,305,320,335,350,365,380,395,410,425,440,455,470,485,500,515];
const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x));
const blend=(a,b,t)=>{const x=clamp((t-a)/(b-a));return x*x*(3-2*x)};
const region=t=>t<100?'shoulder':t<222?'upper':t<360?'elbow':t<468?'fore':'wrist';
function surface(mesh){
  const p=mesh.geometry.attributes.position,n=p.count;
  const a=new Float64Array(n*3),xyz=new Float64Array(n*3);
  const g=mesh.geometry;
  for(let k=0;k<n;k++){
    const x=Math.abs(p.getX(k))*1000-193,y=p.getY(k)*1000-1461;
    a[k*3]=S*x-C*y;a[k*3+1]=C*x+S*y;a[k*3+2]=p.getZ(k)*1000;
  }
  const used=new Set();let ids;
  const update=()=>{
    ids??=new Uint32Array(used);
    for(const i of ids){
      mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld).multiplyScalar(1000).toArray(xyz,i*3);
    }
  };
  return {p,g,a,xyz,used,update};
}

function slices(surf,side,kind,span){
  const {p,g,used,a}=surf,idx=g.index.array,sign=side==='R'?-1:1;
  const rings=zones.map(t=>({side,t,kind,surf,ray:Array(N).fill(null)}));
  const seams=[],edges=[],seen=new Set(),hits=new Set();
  function point(i,j,t){
    const u=3*i,h=3*j,b=(t-a[u])/(a[h]-a[u]);
    return [a[u+1]*(1-b)+a[h+1]*b,a[u+2]*(1-b)+a[h+2]*b,i,j,b];
  }
  function edge(i,j){
    if(j<i)[i,j]=[j,i];
    const t=.5*(a[i*3]+a[j*3]),x=sign*(p.getX(i)+p.getX(j))*500,y=(p.getY(i)+p.getY(j))*500;
    const zone=x>86&&x<295&&y>=1220&&y<=1463?'axilla':t>=70&&t<=515&&x>160?region(t):null;
    if(!zone)return;
    const key=i*p.count+j;if(seen.has(key))return;seen.add(key);
    const length=v.fromBufferAttribute(p,i).distanceTo(w.fromBufferAttribute(p,j))*1000;
    if(length<1.5)return;
    edges.push({i,j,length,zone});used.add(i);used.add(j);
  }
  const chunks=span||[{start:0,count:idx.length}];
  for(const chunk of chunks)for(let k=chunk.start;k<chunk.start+chunk.count;k+=3){
    const i=idx[k],j=idx[k+1],l=idx[k+2];
    if(p.getX(i)*sign<.06)continue;
    if(kind==='Yoke'||kind==='Arm'){edge(i,j);edge(j,l);edge(l,i)}
    const ta=a[3*i],tb=a[3*j],tc=a[3*l],min=Math.min(ta,tb,tc),max=Math.max(ta,tb,tc);
    if(max<20||min>561)continue;
    for(const ix of [i,j,l]){
      if(hits.has(ix))continue;hits.add(ix);
      const t=a[3*ix],x=a[3*ix+1],z=a[3*ix+2];
      if(t<100||t>556||x*x+z*z>118**2)continue;
      if(t<410&&kind==='Sleeves')continue;
      seams.push({i:ix,t,bin:(Math.round(Math.atan2(z,x)*16/(2*Math.PI))+16)%16});
      used.add(ix);
    }
    if(kind!=='Yoke'&&kind!=='Arm')continue;

    for(const ring of rings){
      const t=ring.t;if(t<min||t>=max)continue;
      const pts=[];
      if((ta>t)!==(tb>t))pts.push(point(i,j,t));
      if((tb>t)!==(tc>t))pts.push(point(j,l,t));
      if((tc>t)!==(ta>t))pts.push(point(l,i,t));
      if(pts.length!==2)continue;
      const [[ax,ay,ai,aj,fa],[bx,by,bi,bj,fb]]=pts;
      const ex=bx-ax,ey=by-ay;
      for(let n=0;n<N;n++){
        const [dx,dy]=rays[n],det=dx*ey-dy*ex;
        if(Math.abs(det)<1e-7)continue;
        const r=(ax*ey-ay*ex)/det,b=(ax*dy-ay*dx)/det;
        if(b<0||b>1||r<14||r>113||r<=(ring.ray[n]?.r||0))continue;
        const ids=[ai,aj,bi,bj],weights=[(1-b)*(1-fa),(1-b)*fa,b*(1-fb),b*fb];
        ring.ray[n]={r,ids,weights};for(const index of ids)used.add(index);
      }
    }
  }
  return {rings:rings.filter(r=>r.ray.filter(Boolean).length>=26),edges,seams,surf,kind};
}
function coordinate(mesh,k){
  return mesh.children.find(n=>n.name===k);
}
function probes(rig){
  const components=[],base=rig.body;
  const baseMesh=name=>surface(coordinate(base,name));
  const core=baseMesh('Yoke'),glove=baseMesh('Gloves');
  const sleeve=coordinate(base,'Sleeves');
  const extra=base.children.find(n=>/^V4Kit_OP\d\d$/.test(n.name));
  const sleeveMesh=sleeve?.visible?surface(sleeve):null;
  const kit=extra&&surface(extra);
  const meshes=[core,sleeveMesh,glove,kit].filter(Boolean);
  for(const side of ['L','R']){
    const pieces=[slices(core,side,'Yoke'),slices(glove,side,'Gloves')];
    if(sleeveMesh)pieces.push(slices(sleeveMesh,side,'Sleeves'));
    if(kit)for(const kind of ['Arm','Cuff']){
      const chunks=kit.g.userData.parts.filter(c=>c.name===kind+'.'+side);
      if(chunks.length)pieces.push(slices(kit,side,kind,chunks));
    }

    const b=rig.bones;
    const rings=pieces.flatMap(x=>x.rings);
    check(rings.length>=12,'missing sections',rig.entry.id,side,rings.length);
    components.push({side,pieces,rings,nodes:['UpperArm','Forearm','Hand','SleeveTwist'].map(k=>b[k+side])});
  }
  return {components,update(){for(const m of meshes)m.update()}};
}
function basis(component,t){
  const [upper,fore,hand,twist]=component.nodes,sign=component.side==='L'?1:-1;
  const shoulder=upper.getWorldPosition(new Vector3()).multiplyScalar(1000);
  const elbow=fore.getWorldPosition(new Vector3()).multiplyScalar(1000);
  const wrist=hand.getWorldPosition(new Vector3()).multiplyScalar(1000);
  const center=t<=291?shoulder.lerp(elbow,t/291):elbow.lerp(wrist,(t-291)/256);
  upper.getWorldQuaternion(roll);
  fore.getWorldQuaternion(qTmp);roll.slerp(qTmp,blend(219,363,t));
  twist.getWorldQuaternion(qTmp);roll.slerp(qTmp,blend(365,510,t));
  const x=new Vector3(sign*C,S,0).applyQuaternion(roll),y=new Vector3(0,0,1).applyQuaternion(roll);
  const z=new Vector3(sign*S,-C,0).applyQuaternion(roll);
  return {x,y,z,center};
}
const quant=(xs,q)=>xs.slice().sort((a,b)=>a-b)[Math.floor(q*(xs.length-1))];
function section(c,r,tag){
  const {t,kind,surf,ray}=r,{x,y,z,center}=basis(c,t),d=surf.xyz;
  const points=[],bind=[],nx=[],ny=[],dx=[],dy=[],radius=[],ratios=[];
  for(let n=0;n<N;n++){
    const p=ray[n];if(!p)continue;
    const b0=rays[n][0]*p.r,b1=rays[n][1]*p.r;
    v.set(0,0,0);
    for(let k=0;k<4;k++)v.addScaledVector(w.fromArray(d,3*p.ids[k]),p.weights[k]);
    v.sub(center);const q=v.dot(x),r=v.dot(y);
    points.push([q,r,v.dot(z)]);bind.push([b0,b1]);
    nx.push(q);ny.push(r);dx.push(q-b0);dy.push(r-b1);
    radius.push(Math.hypot(q,r));ratios.push(radius.at(-1)/p.r);
  }

  const n=points.length;
  function metrics(a){
    let twice=0,px=0,py=0,perimeter=0;
    for(let i=0;i<n;i++){
      const [u,v]=a[i],[b,c]=a[(i+1)%n];
      twice+=u*c-v*b;perimeter+=Math.hypot(u-b,v-c);
      px+=(u+b)*(u*c-v*b);py+=(v+c)*(u*c-v*b);
    }
    const cx=px/(3*twice),cy=py/(3*twice),offset=Math.hypot(cx,cy);
    const widths=[];
    for(let i=0;i<N/2;i++){
      const [u,v]=rays[i],z=a.map(p=>p[0]*u+p[1]*v);
      widths.push(Math.max(...z)-Math.min(...z));
    }
    return {cx,cy,offset,area:Math.abs(twice)*.5,flat:Math.min(...widths)/Math.max(...widths),
      radius:Math.sqrt(Math.abs(twice)*.5/Math.PI),perimeter};
  }
  const m=metrics(points),b=r.original??=metrics(bind);
  const dev=Math.hypot(m.cx-b.cx,m.cy-b.cy);
  return {...tag,t,region:region(t),mesh:kind,samples:points.length,radius:f(m.radius),radius0:f(b.radius),offset:f(m.offset),
    centerX:f(m.cx),centerZ:f(m.cy),offset0:f(b.offset),centroidShift:f(dev),outer:f(quant(radius,.95)),
    peak:f(Math.max(...radius)),materialScale:f(quant(ratios,.95)),areaRatio:f(m.area/b.area,4),
    flatness:f(m.flat,4),flatness0:f(b.flat,4),girthRatio:f(m.perimeter/b.perimeter,4),
    maxWarp:f(Math.max(...points.map(p=>Math.abs(p[2]))))};
}
function strains(c,tag){
  const rows={};
  for(const part of c.pieces){
    const {xyz,p}=part.surf;
    for(const edge of part.edges){
      const {zone,i,j,length}=edge;
      const row=rows[zone]??={...tag,region:zone,count:0,over2:0,over4:0,max:0,longest:0,mesh:part.kind};
      const mm=v.fromArray(xyz,3*i).distanceTo(w.fromArray(xyz,3*j)),factor=mm/length;
      row.count++;if(factor>2)row.over2++;if(factor>4)row.over4++;
      row.longest=Math.max(row.longest,mm);
      if(factor>row.max){
        row.max=factor;row.i=i;row.j=j;row.len0=f(length);row.len=f(mm);row.mesh=part.kind;
        row.origin=v.fromBufferAttribute(p,i).multiplyScalar(1000).toArray().map(x=>f(x,2));
      }
    }
  }
  for(const row of Object.values(rows)){row.max=f(row.max,4);row.longest=f(row.longest)}
  return Object.values(rows);
}

function seam(c,tag){
  const byKind=Object.fromEntries(c.pieces.map(x=>[x.kind,x]));
  const pairs=byKind.Arm?[['Yoke','Cuff'],['Cuff','Arm'],['Arm','Gloves']]:[['Yoke','Sleeves'],['Sleeves','Gloves']];
  const rows=[];
  for(const [left,right] of pairs){
    const one=byKind[left],two=byKind[right];
    if(!one||!two)continue;
    const isWrist=right==='Gloves'||right==='Sleeves';
    const station=right==='Gloves'?515:right==='Sleeves'?505:quant(two.seams.map(p=>p.t),.1);
    const {z,center}=basis(c,station);
    const min=Array(16).fill(Infinity),max=Array(16).fill(-Infinity);
    for(const part of [one,two])for(const {i,t,bin} of part.seams){
      if(t<station-85||t>station+96||isWrist&&t<437)continue;
      const offset=v.fromArray(part.surf.xyz,3*i).sub(center).dot(z);
      if(part===one)max[bin]=Math.max(max[bin],offset);else min[bin]=Math.min(min[bin],offset);
    }
    const values=max.map((a,k)=>a-min[k]).filter(Number.isFinite);
    if(!values.length)continue;
    rows.push({...tag,a:left,b:right,station:f(station),bins:values.length,minOverlap:f(Math.min(...values)),
      medianOverlap:f(quant(values,.5)),possibleGaps:values.filter(v=>v<0).length});
  }
  return rows;
}
function recordPeaks(runs,keys){
  const result={};
  for(const k of keys){
    const min=k.startsWith('-'),key=min?k.slice(1):k;
    const picked=runs.reduce((best,q)=>q[key]!=null&&(!best||(min?q[key]<best[key]:q[key]>best[key]))?q:best,null);
    if(picked)result[k]={value:picked[key],clip:picked.clip,side:picked.side,t:picked.t,phase:picked.phase,mesh:picked.mesh};
  }
  return result;
}
async function reference(entry){
  const body=cloneV4(await loadV4(entry.base,'original')),axis=new Group(),root=new Group(),bones={};
  root.add(axis);axis.add(body);axis.rotation.y=Math.PI;
  body.traverse(n=>{if(n.isBone)bones[n.name]=n});
  const template=await loadV4(entry.base,'original');
  const rig={body,root,entry,bones,animations:template.animations};
  const motion=bindMotion(rig);releaseV4(entry.base,'original');
  return {rig,root,update(dt,s){motion.sample(s.clip,s.phase)},dispose(){body.getObjectByName('Boots').skeleton.dispose();releaseV4(entry.base,'original')}};
}

const summary=[],peakEdges=[],connections=[];
for(const entry of actors){
  const actor=entry.id,scene=new Scene(),model=lead?await reference(entry):createV4Actor(scene,{actor:entry.index},gun,0,null,{lod});
  await model.ready;
  const sample=probes(model.rig),sections=[],stretch=[],overlaps=[],angles=[];
  for(const action of actions){
    if(lead&&!['source','check'].includes(action.kind))continue;
    const start=sections.length,frameCount=action.name==='Bind'?1:samples;
    const baseline=new Map(),previous=new Map();
    for(let step=0;step<frameCount;step++){
      const phase=step/Math.max(1,frameCount-1);
      model.update(0,poseState(action,phase,{sourceMotion:!!options.sourceMotion,climbHeight:action.name==='Climb'?Number(options.height||1.76):undefined}));
      model.root.updateMatrixWorld(true);sample.update();
      const clip=action.name;
      for(const c of sample.components){
        const side=c.side,tag={actor,clip,side,phase:f(phase,6)};
        const rings=c.rings.map(r=>section(c,r,tag));
        for(let i=1;i<rings.length-1;i++){
          const a=rings[i-1],b=rings[i],d=rings[i+1];
          if(a.mesh!==b.mesh||d.mesh!==b.mesh||d.t-a.t>56)continue;
          const weight=(b.t-a.t)/(d.t-a.t);
          b.localPeak=f(b.outer-(a.outer*(1-weight)+d.outer*weight));
          b.localRadius=f(b.radius-(a.radius*(1-weight)+d.radius*weight));
        }
        sections.push(...rings);stretch.push(...strains(c,tag));overlaps.push(...seam(c,tag));
        const row={...tag};
        for(const key of ['Hips','Chest','Head','Clavicle'+side,'UpperArm'+side,'Forearm'+side,'Hand'+side,'SleeveTwist'+side]){
          const bone=model.rig.bones[key],name=key.replace(/[RL]$/,'');
          const q=bone.getWorldQuaternion(qTmp),index=side+key;
          if(!baseline.has(index)){baseline.set(index,q.clone());previous.set(index,q.clone())}
          row[name]=f(q.angleTo(baseline.get(index))*T);
          row[name+'Step']=f(q.angleTo(previous.get(index))*T);previous.get(index).copy(q);
          if(name==='SleeveTwist')row.twist=f(2*Math.acos(Math.min(1,Math.abs(bone.quaternion.w)))*T);
        }
        angles.push(row);
      }
    }

    for(const side of ['R','L']){
      const matches=e=>e.clip===action.name&&e.side===side;
      const grab=(a,k)=>f(Math.max(...a.map(v=>v[k]||0)));
      const joints=angles.filter(matches);
      const link={actor,clip:action.name,side};
      for(const key of ['Hips','Chest','Head','Clavicle','UpperArm','Forearm','Hand','SleeveTwist','twist','SleeveTwistStep','UpperArmStep','HandStep'])link[key]=grab(joints,key);
      connections.push(link);
      for(const zone of ['axilla','shoulder','upper','elbow','fore','wrist']){
        const ring=sections.slice(start).filter(x=>matches(x)&&x.region===zone);
        const edges=stretch.filter(x=>matches(x)&&x.region===zone);
        if(edges.length)peakEdges.push(edges.sort((a,b)=>b.max-a.max)[0]);
        if(!ring.length)continue;
        const peak=recordPeaks(ring,['areaRatio','-areaRatio','outer','radius','localPeak','centroidShift','-flatness','materialScale','maxWarp']);
        summary.push({actor,clip:action.name,side,zone,frames:frameCount,samples:ring.length,...Object.fromEntries(Object.entries(peak).flatMap(([k,v])=>[[k,v.value],[k+'At',v.phase],[k+'Station',v.t]]))});
      }
    }
  }
  const data={actor,sections,stretch,overlaps,angles};
  const row={actor,sections:sections.length,peakArea:recordPeaks(sections.filter(x=>x.t>=100),['areaRatio','-areaRatio','outer','localPeak','centroidShift','-flatness']),
    edge:recordPeaks(stretch,['max','longest']),seam:recordPeaks(overlaps,['-minOverlap','possibleGaps']),joint:recordPeaks(angles,['twist','SleeveTwistStep','HandStep'])};
  report.summary.push(row);
  console.log(actor,sections.length,row.peakArea,row.edge,row.seam,row.joint);
  write('arm-data/'+actor+'.json.gz',gzipSync(JSON.stringify(data)));
  model.dispose();
  save('arm.json',report,true);csv('arm-profiles.csv',summary);csv('arm-stretch.csv',peakEdges);csv('arm-linkage.csv',connections);
}
disposeIdleV4();finish();
