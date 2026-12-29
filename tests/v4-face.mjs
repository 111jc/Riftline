// Offline V4 head diagnostics. The tests exercise the actual game actor.
// node tests/v4-face.mjs                 7 phases of every move and LOD
// node tests/v4-face.mjs --full          all authored and generated samples
// node tests/v4-face.mjs --full-braid    dense pack/hood check on OP02 and OP10
// node tests/v4-face.mjs --portraits     fixed-camera studio renders (offline Edge)
// node tests/v4-face.mjs --bake-lod      explicitly regenerate shared indices
import * as T from 'three';
import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

// Only the explicit index bake requires meshoptimizer in tools/v4.
if(process.argv.includes('--bake-lod')){
  const {MeshoptSimplifier:q}=await import('../tools/v4/node_modules/meshoptimizer/meshopt_simplifier.js');
  const {shapes,triangles}=await import('../src/op-actor-face-data.js');
  await q.ready;
  const raw=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;
  const temp=new T.BufferGeometry();
  const a=new Int16Array(raw(shapes[0])),ix=new Uint16Array(raw(triangles)),p=new Float32Array(a.length-3),eyes=new Uint8Array(p.length/3);
  for(let i=0,j=3;i<p.length;i+=3,j+=3){
    p[i]=a[j]*.01;p[i+1]=(a[j+1]-a[1])*.01;p[i+2]=(a[j+2]-a[2])*.01;
    const x=Math.abs(p[i]),y=p[i+1],z=p[i+2];
    eyes[i/3]=+(x>14&&x<47&&Math.abs(y)<5.5&&z>8||x<20&&Math.abs(y+67)<1.5&&z>28);
  }
  temp.setAttribute('position',new T.BufferAttribute(p,3));
  temp.setIndex(new T.BufferAttribute(ix,1));
  temp.computeVertexNormals();
  const attr=temp.attributes.normal.array;
  const packed=[];
  for(const count of [470,2260]){
    const lines=count>500;
    const [idx,error]=q.simplifyWithAttributes(ix,p,3,attr,3,[.32,.32,.32],lines?eyes:null,count*3,1,['RegularizeLight']);
    console.log(count,idx.length/3,new Set(idx).size,error);
    packed.push(Buffer.from(new Uint16Array(idx).buffer).toString('base64'));
  }
  writeFileSync(new URL('../src/v4/outfits/face-lod.js',import.meta.url),'// CC0 MakeHuman hm08. Two shared index buffers, far and mid.\n// Generated with node tests/v4-face.mjs --bake-lod from op-actor-face-data.js.\nexport const faceLOD='+JSON.stringify(packed,null,2)+';\n');
  process.exit(0);
}
await import('../tools/v4/node-assets.mjs');
const {createV4Actor}=await import('../src/v4/actor.js');
const {V4_LIST}=await import('../src/v4/catalog.js');
const {V4_ACTIONS}=await import('../src/v4/motion-actions.js');
const {faceStats,disposeIdleFaces}=await import('../src/v4/outfits/face.js');
const {disposeIdleWardrobe}=await import('../src/v4/wardrobe.js');
const {disposeIdleV4}=await import('../src/v4/assets.js');
const scene=new T.Scene();
const V=T.Vector3;
const phases=[0,.12,.33,.54,.68,.83,1];
const dense=process.argv.includes('--full-braid'),full=process.argv.includes('--full');
const set=V4_LIST.filter(e=>!e.original&&(!dense||e.ch==='CH02'));
const tiers=dense?['near']:['near','mid','far'];
const refs=new Map(),results=[];
const round=x=>Math.round(x*1000)/1000;
const path=fileURLToPath(new URL('./v4-output/face/',import.meta.url));
mkdirSync(path,{recursive:true});
if(process.argv.includes('--portraits')){await portraits();process.exit(0)}
const distance=p=>p.reduce((n,v,i)=>i?n+p[i-1].distanceTo(v):0,0);
// Each active prefab should have the same base coordinates as every other kit of the same CH.
function prepare(face,rig){
 const {position,faceCoord,skinWeight,skinIndex,normal}=face.geometry.attributes;
 assert(face.geometry.index.array.every(i=>i<position.count));
 assert(skinIndex.array.every(i=>i<face.skeleton.bones.length));
 const head=face.skeleton.bones.indexOf(rig.bones.Head);
 const primary=[],iris=[],braid=new Map(),rigid=[];
 for(let i=0;i<position.count;i++){
    const w=skinWeight.getX(i)+skinWeight.getY(i)+skinWeight.getZ(i)+skinWeight.getW(i);
    assert(Math.abs(w-1)<.00001);
    assert(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))>.9,rig.entry.id+' normal '+i);
    const type=faceCoord.getZ(i);
    if(type>900&&faceCoord.getX(i)===0&&faceCoord.getY(i)===0)iris.push(i);
    if(type> -900&&type<900)primary.push(position.getX(i),position.getY(i),position.getZ(i));
    if(i%73===0&&skinIndex.getX(i)===head&&skinWeight.getX(i)===1)rigid.push(i);
    if(!face.geometry.userData.plait||i<face.geometry.userData.plait.start||i>=face.geometry.userData.plait.end)continue;
    const bin=Math.floor((position.getY(i)*1e3-1500)/16);
    if(!braid.has(bin))braid.set(bin,[]);
    braid.get(bin).push(i);
 }
 assert.equal(iris.length,2);
 rigid.push(...iris);
 const key=rig.lod+rig.entry.ch;
 const buffer=Buffer.from(new Float32Array(primary).buffer);
 if(refs.has(key))assert(refs.get(key).equals(buffer),key+' mismatch');else refs.set(key,buffer);
 const centres=[...braid.entries()].sort(([a],[b])=>b-a).map(([,ids])=>ids);
 const sample=(posed=false)=>centres.map(ids=>{
   const out=new V(),v=new V();
   for(const i of ids)out.add(posed?face.getVertexPosition(i,v):v.fromBufferAttribute(position,i));
   return out.multiplyScalar(1/ids.length);
 });
 const rest=sample();
 return {position,iris,rigid,sample,rest};
}
function kitName(mesh,index){
 const parts=mesh.geometry.userData.parts;
 return parts.find(p=>index*3>=p.start&&index*3<p.start+p.count)?.name;
}
function clearEyes(face,iris,rig){
 const kit=rig.body.children.filter(n=>n.name.startsWith('V4Kit_')&&n.visible);
 const inv=rig.bones.Head.matrixWorld;
 const dir=new V(0,0,1).transformDirection(inv);
 const hits=[];
 for(const i of iris){
   const flat=face.getVertexPosition(i,new V()).applyMatrix4(face.matrixWorld);
   const p=flat.clone().addScaledVector(dir,.2);
   const ray=new T.Raycaster(p,dir.clone().negate(),0,.2);
   const names=ray.intersectObjects(kit,false).map(h=>kitName(h.object,h.faceIndex)).filter(Boolean);
   hits.push([...new Set(names)]);
 }
 return hits;
}
// Test the plait centreline against selected moving rear surfaces.
// Individual strands touching the cloth require a separate visual review.
function selectPart(rig){
 const m=rig.body.children.find(n=>n.name.startsWith('V4Kit_'));
 const g=m.geometry;
 const pick=rig.entry.id==='OP02'?['StormHood','TraumaPack','CranialShell','Headset','AlpineGoggles']:['open-shirt-collar','roll-top-pack','pack-centre-strap','baseball-cap'];
 const parts=g.userData.parts.filter(p=>pick.includes(p.name));
 assert(parts.length>0,rig.entry.id+' contact regions unavailable');
 const verts=new Map();
 const tris=[];
 for(const part of parts){
   for(let i=part.start;i<part.start+part.count;i+=3){
      const ids=[0,1,2].map(j=>g.index.getX(i+j));
      if(ids.every(k=>g.attributes.position.getY(k)<1.4)||ids.every(k=>g.attributes.position.getZ(k)>0))continue;
      for(const id of ids)if(!verts.has(id))verts.set(id,new V());
      tris.push({name:part.name,p:ids.map(k=>verts.get(k))});
   }
 }
 const ray=new T.Ray(),p=new V();
 return centres=>{
   const hits=new Set();
   for(const [id,v] of verts)m.getVertexPosition(id,v);
   for(let j=0;j+1<centres.length;j++){
     const a=centres[j],b=centres[j+1];
     ray.origin.copy(a);ray.direction.subVectors(b,a).normalize();
     const length=a.distanceToSquared(b);
     const low=Math.min(a.y,b.y),high=Math.max(a.y,b.y);
     for(const tri of tris){
        if(hits.has(tri.name))continue;
        const [v0,v1,v2]=tri.p;
        if(v0.y<low&&v1.y<low&&v2.y<low||v0.y>high&&v1.y>high&&v2.y>high)continue;
        if(ray.intersectTriangle(v0,v1,v2,false,p)&&a.distanceToSquared(p)<length)hits.add(tri.name);
     }
   }
   return hits;
 };
}
for(const lod of tiers){
 for(const entry of set){
   const actor=createV4Actor(scene,{actor:entry.index},0,0,null,{lod});
   await actor.ready;
   const {rig}=actor;
   assert.equal(new Set(Object.values(rig.bones)).size,70);
   assert.equal(rig.animations.length,39);
   const face=rig.body.children.find(n=>n.geometry?.attributes?.faceCoord);
   assert(face?.isSkinnedMesh,entry.id);
   actor.update(0,{clip:'Bind',phase:.5});actor.root.updateMatrixWorld(true);
   const info=prepare(face,rig);
   for(const [key,a] of Object.entries(face.geometry.attributes))assert(a.array.every(Number.isFinite),entry.id+' '+key);
   const report={id:entry.id,ch:entry.ch,lod,anchors:info.rigid.length,triangles:face.geometry.index.count/3,vertices:face.geometry.attributes.position.count,
    frames:0,maxRigidErrorMM:0,braid:null};
   const restLen=distance(info.rest);
   const contacts=restLen&&lod==='near'?selectPart(rig):null;
   if(restLen)report.braid={testedContacts:!!contacts,restMM:round(restLen*1e3),low:100,high:0,contacts:{}};
   const p=new V(),base=new V(),toHead=new T.Matrix4();
   for(const {name:clip,armed,frames} of V4_ACTIONS)for(const phase of (dense||full?Array.from({length:frames},(_,i)=>i/(frames-1)):phases)){
      actor.update(0,{clip,phase,armed});
      actor.root.updateMatrixWorld(true);
      report.frames++;
      toHead.copy(rig.bones.Head.matrixWorld).invert().multiply(face.matrixWorld);
      for(const i of info.rigid){
        face.getVertexPosition(i,p).applyMatrix4(toHead);
        base.fromBufferAttribute(info.position,i);
        p.y+=1.614;p.z+=.008;
        const d=p.distanceTo(base)*1e3;
        assert(Number.isFinite(d),entry.id+' '+clip+' '+phase+' vertex '+i);
        report.maxRigidErrorMM=Math.max(report.maxRigidErrorMM,d);
      }
      if(clip==='Idle'&&phase===(dense||full?0:.12)){
        report.eyeCoverage=clearEyes(face,info.iris,rig);
      }
      if(restLen){
        const pts=info.sample(true);
        const length=distance(pts)/restLen;
        const b=report.braid;
        if(length<b.low){b.low=length;b.lowAt=[clip,phase]}
        if(length>b.high){b.high=length;b.highAt=[clip,phase]}
        assert(Number.isFinite(length));
        if(contacts)for(const name of contacts(pts)){
          b.contacts[name]??={frames:0,example:[clip,phase]};b.contacts[name].frames++;
        }
      }
   }
   assert(report.maxRigidErrorMM<.06,entry.id+' '+lod+' rigid deviation '+report.maxRigidErrorMM);
   if(report.braid){report.braid.low=round(report.braid.low);report.braid.high=round(report.braid.high)}
   report.maxRigidErrorMM=Number(report.maxRigidErrorMM.toPrecision(4));
   results.push(report);
   if(lod==='near')console.log(JSON.stringify(report));
   actor.dispose();assert.equal(faceStats().heads,0);
 }
}
// Simultaneous rescue operators must not overwrite one another's moving
// strands, even though the body skeleton profile and braid design are shared.
const twins=await Promise.all(['OP02','OP10'].map(async id=>{
  const actor=createV4Actor(scene,{actor:V4_LIST.find(e=>e.id===id).index},0,0,null,{lod:'near'});
  await actor.ready;
  actor.update(0,{clip:'Idle',phase:.12});
  const mesh=actor.rig.body.children.find(n=>n.geometry?.attributes?.faceCoord);
  return {actor,mesh};
}));
const [first,second]=twins;
assert.notStrictEqual(first.mesh.geometry.attributes.position.array,second.mesh.geometry.attributes.position.array);
const original=first.mesh.geometry.attributes.position.array.slice();
second.actor.update(0,{clip:'Rifle_Crawl',phase:.75});
assert.deepEqual(first.mesh.geometry.attributes.position.array,original);
for(const item of twins)item.actor.dispose();
const before=faceStats();disposeIdleFaces();disposeIdleWardrobe();disposeIdleV4();
const after=faceStats();
assert.equal(after.geometries,0);assert.equal(scene.children.length,0);
const summary={outfits:set.length,clips:V4_ACTIONS.length,phases:dense||full?'all supplied frames and generated 60 Hz samples':phases,samples:results.reduce((n,r)=>n+r.frames,0),identitiesPerTier:refs.size/tiers.length,before,after};
writeFileSync(path+(dense?'braid-final.json':full?'verification-full.json':'verification.json'),JSON.stringify({summary,results},null,2));
console.log(JSON.stringify(summary));
assert.equal(summary.identitiesPerTier,dense?1:8);
assert.equal(summary.outfits,dense?2:12);
assert.equal(after.materials,0);
assert.equal(after.bytes,0);
for(const row of results){
  assert(row.eyeCoverage?.length===2);
  for(const part of row.eyeCoverage.flat())assert(/visor|shield|lens/i.test(part),row.id+' blocked by '+part);
  if(row.braid){
    assert(row.braid.low>.87&&row.braid.high<1.13,row.id+' abnormal braid length');
    if(row.braid.testedContacts)assert.deepEqual(row.braid.contacts,{},row.id+' braid centreline contact');
  }
}


// Optional local offline WebGL evidence. The actor, apparel and skin shaders are
// the production modules. A fixed diagnostic light rig isolates the faces.
async function portraits(){
  const {build}=await import('esbuild');
  const {chromium}=await import('playwright-core');
  const {readFile}=await import('node:fs/promises');
  const directory=fileURLToPath(new URL('../',import.meta.url));
  const contents=[
    "import * as THREE from 'three';",
    "import {createV4Actor} from './src/v4/actor.js';",
    "import {registerV4,disposeIdleV4} from './src/v4/assets.js';",
    "import {disposeIdleWardrobe} from './src/v4/wardrobe.js';",
    "import {V4_LIST} from './src/v4/catalog.js';",
    '('+startStudio.toString()+')(THREE,createV4Actor,registerV4,disposeIdleV4,disposeIdleWardrobe,V4_LIST);'
  ].join('\n');
  const {outputFiles:[js]}=await build({stdin:{contents,resolveDir:directory},bundle:true,write:false,target:'chrome112',format:'iife'});
  const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--disable-background-networking']});
  const errors=[];
  try{
    const page=await browser.newPage({offline:true});
    page.on('pageerror',e=>errors.push(e.stack));
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
    await page.addScriptTag({content:js.text});
    for(const lod of ['far','near']){
      const glb=await readFile(new URL('../assets/v4/'+lod+'.glb',import.meta.url));
      await page.evaluate(([lod,b64])=>window.feed(lod,b64),[lod,glb.toString('base64')]);
    }
    for(const [tag,caption,yaw,clip,phase] of [
      ['front','正面',0,'Idle',.12],
      ['oblique','侧前方',-48,'Idle',.12],
      ['rear','侧后方',150,'Idle',.12],
      ['aim','持枪瞄准',11,'Rifle_Aim',.48]
    ]){
      const data=await page.evaluate(settings=>window.capture(settings),{caption,yaw,clip,phase});
      assert.equal(errors.length,0,errors.join('\n'));
      const target=path+'portrait-'+tag+'.png';
      writeFileSync(target,Buffer.from(data,'base64'));
      console.log(target);
    }
    await page.evaluate(()=>window.finish());
  }finally{await browser.close()}
}
function startStudio(T,createActor,register,clearAssets,clearGear,entries){
  window.feed=(lod,b64)=>{
    const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(b64):Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    register(lod,async()=>bytes.buffer);
  };
  const render=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  render.outputColorSpace=T.SRGBColorSpace;render.toneMapping=T.ACESFilmicToneMapping;render.toneMappingExposure=1.05;
  const scene=new T.Scene();
  scene.background=new T.Color(0x82929e);
  scene.add(new T.HemisphereLight(0xe7f1ff,0xa78a70,1.67));
  for(const [color,power,x,y,z] of [[0xffe9d1,2.65,.7,1,.81],[0xe5edff,.81,-1,.4,.8],[0xacc8ff,1.94,.56,.49,-1.62]]){
    const sun=new T.DirectionalLight(color,power);
    sun.position.set(x,y,z);scene.add(sun);
  }
  const page=document.createElement('canvas'),c=page.getContext('2d');
  const W=456,H=383,gap=16,bar=55,left=36,top=104;
  page.width=left*2+W*4+gap*3;page.height=top+(bar+H)*3+gap*2+36;
  render.setSize(W*2,H*2);
  const list=entries.filter(e=>!e.original).sort((a,b)=>a.id.localeCompare(b.id));
  function label(text,x,y,size,color='#f1f4f6',weight=500,end=false){
    c.fillStyle=color;c.font=weight+' '+size+'px "Microsoft YaHei UI",sans-serif';
    c.textAlign=end?'right':'left';c.fillText(text,x,y);
  }
  window.capture=async({caption,yaw,clip,phase})=>{
    c.fillStyle='#121a22';c.fillRect(0,0,page.width,page.height);
    c.fillStyle='#f49059';c.fillRect(left,31,7,43);
    label('断层行动',left+24,66,31,'#f3f5f8',700);
    label('V4   /   任务装头部验收',left+187,65,23,'#adb9c5',500);
    label(caption+'    ·    '+clip+'  '+Math.round(phase*100)+'%    ·    近景    ·    标准检查光',page.width-left,66,21,'#b9c7d1',500,true);
    const shot=clip==='Rifle_Aim',span=shot?.57:.468;
    const camera=new T.OrthographicCamera(-span*W/H*.5,span*W/H*.5,span*.5,-span*.5,.01,20);
    const angle=yaw*Math.PI/180;
    for(let i=0;i<list.length;i++){
      const e=list[i],actor=createActor(scene,{actor:e.index},0,0,null,{lod:'near'});
      try{
        await actor.ready;
        actor.root.rotation.y=Math.PI;
        actor.update(0,{clip,phase});
        actor.root.updateMatrixWorld(true);
        const point=actor.rig.bones.Head.localToWorld(new T.Vector3(0,shot?.039:.079,shot?.045:0));
        camera.position.set(Math.sin(angle)*3,0,Math.cos(angle)*3).add(point);
        camera.lookAt(point);
        render.render(scene,camera);
        const x=left+i%4*(W+gap),y=top+Math.floor(i/4)*(H+bar+gap);
        c.drawImage(render.domElement,x,y,W,H);
        c.fillStyle='#263340';c.fillRect(x,y+H,W,bar);
        label(e.id,x+17,y+H+35,18,'#ed995e',700);
        label(e.name,x+99,y+H+35,21,'#f1f4f6',650);
        label(e.role,x+168,y+H+35,19,'#c7d0d8');
        label(e.ch,x+W-20,y+H+35,17,'#93a6b7',500,true);
      }finally{actor.dispose()}
    }
    return page.toDataURL('image/png').split(',')[1];
  };
  window.finish=()=>{clearGear();clearAssets();render.dispose()};
}

