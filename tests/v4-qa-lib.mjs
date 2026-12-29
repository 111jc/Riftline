// Local, independent audit helpers. Original package and source game stay read-only.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,readdirSync,existsSync} from 'node:fs';
import {join,resolve,dirname,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {PropertyBinding} from 'three';
import {weapons} from '../src/op-weapons.js';
import {weapons as ballistics} from '../src/gun-data.js';
export {weapons,ballistics};
export const project=resolve(dirname(fileURLToPath(import.meta.url)),'..');
export const source=process.env.V4_PACKAGE||String.raw`D:\断层行动\断层行动_M01_V4_男性干员完整包\Faultline_M01_V4`;
export const wardrobe=process.env.V4_REFERENCE||String.raw`D:\断层行动\断层行动_干员着装建模参考_12套\Faultline_Operators`;
export const delivery=process.env.V4_DELIVERY||String.raw`D:\断层行动\V4实机验收`;
export const scratch=join(project,'tests/v4-output/qa');
export const options=Object.fromEntries(process.argv.slice(2).map(s=>{const i=s.indexOf('=');return i<0?[s.slice(2),true]:[s.slice(2,i),s.slice(i+1)]}));
export const output=resolve(options.out || (options.deliver?join(delivery,'质检'):scratch));
mkdirSync(output,{recursive:true});mkdirSync(scratch,{recursive:true});
export const file=(s)=>join(output,s);
export const read=(s)=>readFileSync(s,'utf8').replace(/^\uFEFF/,'');
export const json=(s)=>JSON.parse(read(s));
export const write=(s,t)=>{mkdirSync(dirname(file(s)),{recursive:true});writeFileSync(file(s),t)};
export const save=(s,o,pretty=false)=>write(s,JSON.stringify(o,null,pretty?2:0)+'\n');
export const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
export const mm=n=>Math.round(n*1e6)*.001;
export const round=(n,p=3)=>Number.isFinite(n)?+n.toFixed(p):null;
export const top=(rows,by,n=6)=>Array.from(rows).filter(r=>Number.isFinite(r[by])).sort((a,b)=>b[by]-a[by]).slice(0,n);
export function range(a){let min=Infinity,max=-Infinity;for(const x of a){if(Number.isFinite(x)){min=Math.min(min,x);max=Math.max(max,x)}}return [round(min),round(max)]}
export function describe(a){
  const ordered=Array.from(a).filter(Number.isFinite).sort((a,b)=>a-b),n=ordered.length;
  const at=p=>round(ordered[Math.min(n-1,Math.floor(n*p))]);
  return n?{n,min:at(0),median:at(.5),p95:at(.95),max:at(1)}:{n:0};
}
export function unique(a){return [...new Set(a)]}
export function select(rows,key,filter){
  if(!filter)return rows;
  const values=String(filter).split(',').map(x=>x.toLowerCase()),chosen=rows.filter(e=>values.includes(String(e[key]).toLowerCase()));
  if(chosen.length!==new Set(values).size)throw Error('Unknown '+key+': '+filter);
  return chosen;
}
export const originalIds=['M01','OP01','OP05'];
export const expectedIds=['M01','OP02','V4OP05','OP04','OP03','OP08','V4OP01','OP01','OP05','OP06','OP07','OP09','OP10','OP11','OP12'];
export const workshop=json(join(source,'Workshop','rig.json'));
export const references=json(join(wardrobe,'manifest.json'));
export const modelPath=base=>join(source,'Models','Faultline_'+base+'.glb');
export const sourceHashes=new Map(read(join(source,'SHA256SUMS.txt')).trim().split(/\r?\n/).map(s=>[s.slice(66),s.slice(0,64)]));
export const clean=name=>PropertyBinding.sanitizeNodeName(name);
export function csv(filename,rows,columns=Object.keys(rows[0]||{})){
  const cell=v=>v==null?'':'"'+String(typeof v==='object'?JSON.stringify(v):v).replaceAll('"','""')+'"';
  write(filename,'\uFEFF'+[columns.map(cell).join(','),...rows.map(row=>columns.map(k=>cell(row[k])).join(','))].join('\r\n')+'\r\n');
}
export function fingerprint(){
  const paths=['src/op-weapons.js','src/gun-data.js','src/op-arms.js','src/attachments.js','tools/v4/node-assets.mjs'];
  for(const sub of ['src/v4','assets/v4','tests']){
    if(!existsSync(join(project,sub)))continue;
    const files=readdirSync(join(project,sub),{recursive:sub!=='tests',withFileTypes:true});
    for(const f of files)if(f.isFile()&&(sub!=='tests'||f.name.startsWith('v4-qa-'))&&/\.(?:m?js|glb|bin|cpp|json|py)$/.test(f.name))paths.push(relative(project,join(f.parentPath,f.name)).replaceAll('\\','/'));
  }
  const result={};for(const f of paths.sort())if(existsSync(join(project,f)))result[f]=hash(readFileSync(join(project,f)));return result;
}
export function provenance(){
  const files=fingerprint();
  return {at:new Date().toISOString(),node:process.version,platform:process.platform,arch:process.arch,cmd:process.argv.slice(1),signature:hash(JSON.stringify(files)),files};
}
export function sourceGLB(base='M01'){
  const bytes=readFileSync(modelPath(base));
  if(bytes.toString('utf8',0,4)!=='glTF'||bytes.readUInt32LE(4)!==2||bytes.readUInt32LE(8)!==bytes.length)throw Error('Bad GLB '+base);
  const length=bytes.readUInt32LE(12),data=JSON.parse(bytes.toString('utf8',20,20+length));
  const start=bytes.byteOffset+28+length;
  const types={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
  const dims={VEC2:2,VEC3:3,VEC4:4,SCALAR:1,MAT4:16};
  const attr=index=>{
    const a=data.accessors[index],v=data.bufferViews[a.bufferView],Type=types[a.componentType],n=dims[a.type];
    if(a.sparse||!Type||!n||a.normalized||v.byteStride&&v.byteStride!==Type.BYTES_PER_ELEMENT*n)throw Error('Unsupported source accessor '+index);
    return new Type(bytes.buffer,start+(v.byteOffset||0)+(a.byteOffset||0),a.count*n);
  };
  const commands={rotation:'quaternion',translation:'position',weights:'morphTargetInfluences',scale:'scale'};
  const clips=data.animations.map(a=>{
    const tracks=a.channels.map(c=>{
      const s=a.samplers[c.sampler],node=data.nodes[c.target.node],type=commands[c.target.path];
      if(!type||s.interpolation&&s.interpolation!=='LINEAR')throw Error('Unsupported source track '+c.target.path);
      return {name:clean(node.name)+'.'+type,times:attr(s.input),values:attr(s.output)};
    });
    const duration=Math.max(...tracks.map(t=>t.times.at(-1))),frames=Math.max(...tracks.map(t=>t.times.length));
    return {name:a.name,duration,frames,tracks};
  });
  const triangles=data.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+data.accessors[p.indices].count/3,0);
  return {data,attr,clips,triangles,hash:hash(bytes),bytes:bytes.length};
}
export function ledger(){
  const errors=[],warnings=[];
  return {errors,warnings,check(ok,...why){if(!ok)errors.push(why)},warn(ok,...why){if(!ok)warnings.push(why)},finish(){
    if(errors.length){console.error('ERROR ×',errors.length,'examples',errors.slice(0,12));process.exitCode=1}
    if(warnings.length)console.warn('REVIEW ×',warnings.length,'examples',warnings.slice(0,10));
  }};
}
export const gait={
  Walk:[0,-1320,.60],Run:[0,-2310,.325],WalkBack:[0,940,.61],RunBack:[0,1540,.37],
  WalkLeft:[-730,0,.59],WalkRight:[730,0,.59],RunLeft:[-995,0,.398],RunRight:[995,0,.398]
};
export const riskIds=[0,3,5,7,12,14,22,27,28,33,38,43,47,59,60,79,87,100,110,111,112,114,115,119,122,129,133,134,149,153,161];
export const alternateKits=[[1,1,1,1,1],[2,2,2,2,2],[3,3,3,3,4]];
export function checkLists(check){
  check(weapons.length===164&&ballistics.length===164,'gun counts',weapons.length,ballistics.length);
  for(let i=0;i<weapons.length;i++)check(weapons[i]?.id===i&&ballistics[i]?.id===i&&weapons[i]?.name===ballistics[i]?.name,'gun mismatch',i);
  check(new Set(weapons.map(w=>w.name)).size===weapons.length,'duplicate weapon');
  check(references.outfits.length===12&&new Set(references.outfits.map(e=>e.character_id)).size===8,'reference IDs');
  for(const g of ['男','女'])check(references.outfits.filter(o=>o.gender===g).length===6,'reference gender',g);
  for(const o of references.outfits)for(const f of ['A','B','C'])check(existsSync(join(wardrobe,o.files[f])),'reference missing',o.id,f);
}
export async function runtime(){
  await import('../tools/v4/node-assets.mjs');
  return Object.assign({},...await Promise.all([
    import('../src/v4/actor.js'),import('../src/v4/catalog.js'),import('../src/v4/motion.js'),import('../src/v4/assets.js')
  ]));
}
export function visible(node){for(let n=node;n;n=n.parent)if(!n.visible)return false;return !!node}
export function sync(model){
  model.root.updateMatrixWorld(true);
  const skeletons=new Set();model.root.traverse(n=>{if(n.isSkinnedMesh)skeletons.add(n.skeleton)});
  for(const s of skeletons)s.update();
}
export function bodyMeshes(rig){
  const out=[];
  rig.body.traverse(n=>{if(!n.isMesh||!visible(n)||/^Carbine|^Grenade/.test(n.name))return;
    for(let p=n;p;p=p.parent)if(p===rig.gun)return;
    out.push(n)
  });return out;
}
export function poseState(action,phase,extra={}){
  return {clip:action.name,phase,armed:action.armed,melee:action.melee??-1,...extra};
}

