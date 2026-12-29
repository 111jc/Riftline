// Binary replay of the actual game matrices (including IK), garment morphs and visible gun meshes.
// Temporary files never touch the original package. No third-party module installation.
import {readFileSync,writeFileSync,openSync,closeSync,writeSync,unlinkSync,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {join,relative} from 'node:path';
import {Matrix4,Vector3} from 'three';
import {hash,scratch,project,source,workshop,bodyMeshes,visible,options} from './v4-qa-lib.mjs';

const kinds=['','BootR','BootL','GloveR','GloveL','ForeR','ForeL','CuffR','CuffL','Torso','Head','Leg','GearBody','GearHead','GearLeg','Knee','UpperR','UpperL','','','Gun','Magazine','Optic','Moving','Grip','Stock'];
const types=Object.fromEntries(kinds.map((s,i)=>[s,i]));
export const MASK={BODY:1,CONTACT:2,GUN:4,DENSE:8,FINGERS:32};
let binary;
function compile(){
  if(binary)return binary;
  const file='tests/v4-qa-surfaces.cpp',sourceFile=join(source,'Workshop/Source/cross.cpp');
  const original=readFileSync(sourceFile),own=readFileSync(join(project,file));
  const signature=hash(Buffer.concat([original,own])).slice(0,12);
  const name=join(scratch,'surfaces-'+signature+(process.platform==='win32'?'.exe':''));
  if(!existsSync(name)){
    const folder=relative(project,scratch).replaceAll('\\','/');
    writeFileSync(join(scratch,'cross.cpp'),original);
    const compiler=process.env.CXX||'g++';
    const result=spawnSync(compiler,['-std=c++17','-O3','-march=native','-Wall','-I',folder,file,'-o',relative(project,name)],{cwd:project,encoding:'utf8',windowsHide:true});
    if(result.status!==0)throw Error(result.error?.message||result.stderr||'C++ build failed');
    if(result.stderr.trim())console.warn(result.stderr.trim());
  }
  binary=name;
  return name;
}
function int(...n){return new Int32Array(n)}
const identity=new Matrix4();
const byBone=workshop.joints.map(j=>j.name.replace('.',''));
const resting=(name)=>new Vector3(...workshop.joints.find(j=>j.name===name).rest_mm);
const limbGuide=['R','L'].map(s=>{
  const center=resting('Forearm.'+s),axis=resting('Hand.'+s).sub(center).normalize();
  return {center,axis};
});
function skinRegion(id){
  const n=byBone[id];
  if(/Head|Neck|Helmet|Mask/.test(n))return 'GearHead';
  if(/Thigh|Shin|Foot|Toe|Patella/.test(n))return 'GearLeg';
  if(/Forearm|Twist|Hand|Index|Middle|Ring|Pinky|Thumb/.test(n))return n.endsWith('R')?'CuffR':'CuffL';
  if(/UpperArm|Clavicle/.test(n))return n.endsWith('R')?'UpperR':'UpperL';
  return 'GearBody';
}
const boneKinds=byBone.map(s=>/^(Hand|Forearm|SleeveTwist)/.test(s)?1:/^(Hips|Spine|Chest|Neck)$/.test(s)?2:0);
const digits=['','Index','Thumb','Middle','Ring','Pinky'];
function planMesh(mesh,gun=false){
  const g=mesh.geometry,a=g.attributes,p=a.position,idx=g.index?.array,n=p.count;
  const faces=idx||Uint32Array.from({length:n},(_,i)=>i),chunks=g.userData.parts||[];
  const arm=['Sleeves','ArmorArms','Yoke'].includes(mesh.name),glove=mesh.name==='Gloves';
  const kit=mesh.name.startsWith('V4Kit_');
  const groups=new Map(),dominant=new Uint16Array(n),digit=new Uint8Array(n);
  const axial=new Uint8Array(n),core=new Float32Array(n),p3=new Vector3();
  let rear=-Infinity;
  const pos=new Float32Array(n*3),morph=(g.morphAttributes.position||[]).map(()=>new Float32Array(n*3));
  if(morph.length>64)throw Error('Unexpected morph count: '+mesh.name);
  const skin=!!mesh.isSkinnedMesh,bind=skin?mesh.bindMatrix:identity;
  const m=bind.elements,affine=(i,x,y,z,arr,delta=false)=>{
    const w=delta?0:1;
    arr[i*3]=(m[0]*x+m[4]*y+m[8]*z+m[12]*w)*1000;
    arr[i*3+1]=(m[1]*x+m[5]*y+m[9]*z+m[13]*w)*1000;
    arr[i*3+2]=(m[2]*x+m[6]*y+m[10]*z+m[14]*w)*1000;
  };
  const wt=new Float32Array(skin?n*8:0),joints=new Int32Array(wt.buffer);
  for(let i=0;i<n;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    affine(i,x,y,z,pos);
    for(let j=0;j<morph.length;j++){
      const ch=g.morphAttributes.position[j],u=g.morphTargetsRelative?0:1;
      affine(i,ch.getX(i)-x*u,ch.getY(i)-y*u,ch.getZ(i)-z*u,morph[j],true);
    }
    rear=Math.max(rear,z);
    if(!skin)continue;
    let best=-1,af=0,c=0;
    for(let k=0;k<4;k++){
      const bone=a.skinIndex.getComponent(i,k),weight=a.skinWeight.getComponent(i,k);
      joints[i*8+k]=bone;wt[i*8+k+4]=weight;
      if(weight>best){dominant[i]=bone;best=weight;}
      if(boneKinds[bone]===1)af+=weight;
      if(boneKinds[bone]===2)c+=weight;
    }
    if(glove){
      const name=byBone[dominant[i]];
      digit[i]=Math.max(0,digits.findIndex((d,j)=>j&&name.startsWith(d)));
    }
    if(arm){
      const side=x<0?0:1,{axis,center}=limbGuide[side];
      p3.fromArray(pos,i*3).sub(center);
      const h=p3.dot(axis),r2=p3.lengthSq()-h*h;
      if(af>.005||h>=-50&&r2<154*154)axial[i]=side+1;
      core[i]=c;
    }
  }
  const name=mesh.name;
  let partIndex=0,lastGroup,prevType='',prevPart='';
  const push=(type,part,u,v,w)=>{
    let key;
    if(type!==prevType||part!==prevPart){
      key=type+'·'+part;prevType=type;prevPart=part;
      lastGroup=groups.get(key);
      if(!lastGroup)groups.set(key,lastGroup={type,label:part,indices:[]});
    }
    lastGroup.indices.push(u,v,w);
  };
  const first=g.drawRange.start||0,last=Math.min(faces.length,first+g.drawRange.count);
  for(let i=first;i+2<last;i+=3){
    const u=faces[i],v=faces[i+1],w=faces[i+2];
    if(gun){
      let type;
      if(/mag|loader|round|cartridge|holes/i.test(name))type='Magazine';
      else if(/optic|sight|lens|glass/i.test(name))type='Optic';
      else if(/bolt|pump|slide/i.test(name))type='Moving';
      else if(rear>.125&&(pos[3*u+2]+pos[3*v+2]+pos[3*w+2])/3>rear*1000-42)type='Stock';
      else if(/fittings|grip/i.test(name))type='Grip';
      else type='Gun';
      push(type,'gun/'+name,u,v,w);continue;
    }
    if(arm){
      if(axial[u]||axial[v]||axial[w])push((axial[u]||axial[v]||axial[w])===1?'ForeR':'ForeL',name,u,v,w);
      else if(core[u]+core[v]+core[w]>1.35)push('Torso',name,u,v,w);
      else push(pos[3*u]+pos[3*v]+pos[3*w]<0?'UpperR':'UpperL',name,u,v,w);
      continue;
    }
    if(glove||name==='Boots'){
      push((glove?'Glove':'Boot')+(pos[3*u]+pos[3*v]+pos[3*w]<0?'R':'L'),name,u,v,w);
      continue;
    }
    if(kit){
      while(partIndex<chunks.length-1&&i>=chunks[partIndex].start+chunks[partIndex].count)partIndex++;
      const part=chunks[partIndex];
      const bone=dominant[u]===dominant[v]||dominant[u]===dominant[w]?dominant[u]:dominant[v];
      push(skinRegion(bone),'kit/'+(part?.name||name),u,v,w);continue;
    }
    let type='Torso';
    if(/Comms|Goggles|Helmet|Respirator|Visor|head|Face/i.test(name))type='Head';
    if(name==='Kneepads')type='Knee';
    else if(/Trousers|Pockets|Holster|LegBand|Thigh|Shin/i.test(name))type='Leg';
    push(type,name,u,v,w);
  }
  const plans=[];
  for(const {type,label,indices} of groups.values()){
    const remap=new Int32Array(n).fill(-1),keys=[],tri=new Int32Array(indices.length);
    for(let k=0;k<indices.length;k++){
      const a=indices[k];
      if(remap[a]===-1){remap[a]=keys.length;keys.push(a)}
      tri[k]=remap[a];
    }
    const pack=(a,width)=>{
      const b=new a.constructor(keys.length*width);
      for(let k=0;k<keys.length;k++)for(let j=0;j<width;j++)b[k*width+j]=a[keys[k]*width+j];
      return b;
    };
    const fields=[pack(pos,3),int(morph.length),...morph.map(a=>pack(a,3))];
    plans.push({type,label,n:keys.length,tri,fields,skin:skin?pack(wt,8):null,
      digit:glove||type==='Stock'?pack(digit,1):null});
  }
  return plans;
}
export class SurfaceProbe{
  constructor(model){
    this.binary=compile();this.model=model;
    const folder=join(scratch,'scan-'+process.pid+'-'+Math.random().toString(36).slice(2));
    this.filename=folder+'.bin';
    this.fd=openSync(this.filename,'wx');
    this.rows=[];this.parts=[];this.meshes=[];this.palettes=new Map();this.rigid=[];
    this.matrixCount=0;
    this.send(int(0x41513456));
    const meshes=bodyMeshes(model.rig);
    this.section(meshes,false);
    this.baseMeshes=this.meshes.length;this.baseParts=this.parts.length;
    this.baseRigid=this.rigid.length;this.baseMatrices=this.matrixCount;
    this.summary=this.parts.map(({label,type,triangles})=>({label,type,triangles}));
    if(!['GloveL','GloveR','BootL','BootR'].every(t=>this.parts.some(p=>p.type===t)))throw Error('missing glove or boot');
  }
  send(arr){
    const b=Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength);
    let n=0;while(n<b.length)n+=writeSync(this.fd,b,n,b.length-n);
  }
  section(meshes,gun){
    const plans=[];
    for(const m of meshes){
      const owner=this.meshes.push(m)-1;
      let rigid=0,offset=0;
      if(m.isSkinnedMesh){
        if(m.bindMode!=='attached')throw Error('Detached skinned mesh unsupported: '+m.name);
        if(!this.palettes.has(m.skeleton)){
          this.palettes.set(m.skeleton,this.matrixCount);
          this.matrixCount+=m.skeleton.bones.length;
          if(m.skeleton.bones.some((b,i)=>b.name!==byBone[i]))throw Error('source skeleton order changed');
        }
        offset=this.palettes.get(m.skeleton);
      }else{
        rigid=++this.matrixCount;this.rigid.push({m,offset:rigid-1});
      }
      for(const p of planMesh(m,gun)){
        const {type,label,tri}=p;
        if(!types[type])throw Error('unknown surface group '+type);
        if(offset&&p.skin){
          const joints=new Int32Array(p.skin.buffer);
          for(let i=0;i<p.n;i++)for(let k=0;k<4;k++)joints[8*i+k]+=offset;
        }
        this.parts.push({type,label,triangles:tri.length/3});
        plans.push({p,owner,rigid});
      }
    }
    this.morphWidth=1+Math.max(2,...this.meshes.map(m=>m.geometry.morphAttributes.position?.length||0));
    this.send(int(gun?2:1,this.matrixCount,this.meshes.length,plans.length,this.morphWidth));
    for(const {p,owner,rigid} of plans){
      this.send(int(owner,types[p.type],p.n,p.tri.length/3));
      for(const f of p.fields)this.send(f);
      this.send(int(rigid));if(p.skin)this.send(p.skin);
      this.send(p.tri);if(p.digit)this.send(p.digit);
    }
    this.staging=new Float32Array(this.matrixCount*12+this.meshes.length*this.morphWidth);
    this.labels=this.parts.slice();
  }
  gun(){
    const meshes=[];
    this.model.rig.gun?.traverse(n=>{if(n.isMesh&&n.geometry?.attributes.position)meshes.push(n)});
    this.parts.length=this.baseParts;this.meshes.length=this.baseMeshes;this.rigid.length=this.baseRigid;this.matrixCount=this.baseMatrices;
    this.section(meshes,true);
  }
  add(tag,mask,stage=null){
    const b=this.staging;
    const set=(id,m,first=0)=>{
      const j=id*12;
      for(let y=0;y<3;y++){
        const k=j+y*4;
        b[k]=m[first+y];b[k+1]=m[first+y+4];b[k+2]=m[first+y+8];b[k+3]=m[first+y+12]*1000;
      }
    };
    for(const [s,offset] of this.palettes){
      s.update();
      for(let i=0;i<s.bones.length;i++)set(offset+i,s.boneMatrices,16*i);
    }
    for(const {m,offset} of this.rigid)set(offset,m.matrixWorld.elements);
    const start=this.matrixCount*12;
    this.meshes.forEach((m,i)=>{
      const k=start+i*this.morphWidth;
      for(let z=0;z<this.morphWidth-1;z++)b[k+z]=m.morphTargetInfluences?.[z]??0;
      b[k+this.morphWidth-1]=+visible(m);
    });
    if(!b.every(Number.isFinite))throw Error('non-finite pose '+JSON.stringify(tag));
    if(stage)mask|=16;
    this.send(int(3,this.rows.length,mask));this.send(b);
    if(stage)this.send(new Float32Array([-stage.width*500,0,-(stage.ledge+stage.depth)*1000,stage.width*500,stage.height*1000,-stage.ledge*1000]));
    if(mask&MASK.FINGERS){
      const xyz=new Float32Array(90);let ptr=0;
      for(const side of ['R','L'])for(const name of ['Index','Thumb','Middle','Ring','Pinky'])for(const j of [1,2,3]){
        const e=this.model.rig.bones[name+j+side].matrixWorld.elements;
        xyz[ptr++]=1000*e[12];xyz[ptr++]=1000*e[13];xyz[ptr++]=1000*e[14];
      }
      this.send(xyz);
    }
    this.rows.push({tag,mask,labels:this.labels});
  }
  finish(callback){
    this.send(int(0));closeSync(this.fd);this.fd=null;
    const input=openSync(this.filename,'r');
    let result;
    try{
      result=spawnSync(this.binary,[],{stdio:[input,'pipe','pipe'],encoding:'utf8',maxBuffer:384*1024*1024,windowsHide:true});
    }finally{closeSync(input)}
    if(result.status!==0)throw Error(result.error?.message||result.stderr||('surface helper '+result.status));
    const lines=result.stdout.trim().split(/\r?\n/);
    if(lines.length!==this.rows.length)throw Error('surface count mismatch '+lines.length+'/'+this.rows.length);
    for(const [i,l] of lines.entries()){
      const row=JSON.parse(l),record=this.rows[i];
      if(i!==row.i)throw Error('surface frame mismatch');
      callback(record.tag,row,record.labels,record.mask);
    }
    if(!options.keep)unlinkSync(this.filename);
    this.rows.length=0;
  }
  close(){
    if(this.fd!=null){closeSync(this.fd);this.fd=null;}
    if(!options.keep&&existsSync(this.filename))unlinkSync(this.filename);
  }
}
