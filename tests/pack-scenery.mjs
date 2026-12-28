// Run only when rebuilding the already embedded CC0 scenery. See FIELD-CREDITS.md.
// Place the Poly Haven glTF 1K archives under tests/stone/<asset>/asset.gltf with
// their original .bin and textures/. Uses ffmpeg and meshoptimizer 1.0.1 (offline).
import {MeshoptSimplifier as simplify} from './stone/node_modules/meshoptimizer/index.js';
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import {execFileSync as exec} from 'node:child_process';
import {Matrix3, Matrix4, Quaternion, Vector3, Box3} from 'three';
await simplify.ready;
const models={},maps={};
const b64=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64');
function asset(name,labels,range,budget,res,material=0){
 const dir='tests/stone/'+name+'/';
 const file=JSON.parse(read(dir+'asset.gltf'));
 const bin=read(dir+file.buffers[0].uri);
 const access=i=>{
  const a=file.accessors[i],v=file.bufferViews[a.bufferView];
  const TYPE={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
  if(!TYPE||v.byteStride)throw Error('Unsupported glTF type');
  return new TYPE(bin.buffer,bin.byteOffset+(v.byteOffset||0)+(a.byteOffset||0),a.count*({VEC3:3,VEC2:2,SCALAR:1}[a.type]));
 };
 const root=file.materials[material];
 const encode=(tex,d,q)=>'data:image/webp;base64,'+exec('ffmpeg',['-v','error','-i',dir+file.images[file.textures[tex].source].uri,'-frames:v','1','-vf','scale='+d+':'+d+':flags=lanczos','-quality',String(q),'-c:v','libwebp','-f','webp','-'],{windowsHide:true,maxBuffer:2e6}).toString('base64');
 maps[name]=[encode(root.pbrMetallicRoughness.baseColorTexture.index,res,87),encode(root.normalTexture.index,res>=896?768:448,76)];
 for(const [k,selection] of range.entries()){
  const label=labels[k],pos=[],norm=[],uv=[],idx=[];
  for(const n of selection){
   const node=file.nodes[n],t=new Matrix4().compose(new Vector3(...node.translation||[0,0,0]),new Quaternion(...node.rotation||[0,0,0,1]),new Vector3(...node.scale||[1,1,1]));
   const nm=new Matrix3().getNormalMatrix(t),v=new Vector3();
   for(const p of file.meshes[node.mesh].primitives){
    if(p.material!==material&&file.materials.length>1)continue;
    const start=pos.length/3;
    for(const i of access(p.indices))idx.push(start+i);
    const a=access(p.attributes.POSITION),b=access(p.attributes.NORMAL),c=access(p.attributes.TEXCOORD_0);
    for(let j=0;j<a.length;j+=3){
     v.fromArray(a,j).applyMatrix4(t);pos.push(v.x,v.y,v.z);
     v.fromArray(b,j).applyNormalMatrix(nm);norm.push(v.x,v.y,v.z);
     uv.push(c[2*j/3],c[2*j/3+1]);
    }
   }
  }
  const isRock=/moss|boulder/.test(name);
  const att=new Float32Array(pos.length/3*5);
  for(let j=0;j<pos.length/3;j++)att.set([norm[3*j],norm[3*j+1],norm[3*j+2],uv[2*j],uv[2*j+1]],j*5);
  const [triangles,err]=simplify.simplifyWithAttributes(Uint32Array.from(idx),Float32Array.from(pos),3,att,5,isRock?[.021,.021,.021,.38,.38]:[.064,.064,.064,.24,.24],null,3*budget,.46,['Permissive','Regularize']);
  const remap=new Map(),verts=[],box=new Box3();
  const ids=new Uint16Array(triangles.length);
  for(let j=0;j<triangles.length;j++){
   const i=triangles[j];
   if(!remap.has(i)){
    const point=new Vector3().fromArray(pos,i*3);
    box.expandByPoint(point);remap.set(i,verts.length);
    verts.push([point,...att.slice(5*i,5*i+5)]);
   }
   ids[j]=remap.get(i);
  }
  const size=box.getSize(new Vector3()),out=new Int16Array(verts.length*8);
  if(!verts.length)throw Error(name+' mesh is empty');
  let i=0;
  for(const [p,nx,ny,nz,u,v] of verts){
   p.sub(box.min).divide(size);
   const a=[(p.x-.5)*60000,p.y*30000,(p.z-.5)*60000,nx*30000,ny*30000,nz*30000,u*15000,v*15000];
   if(!a.every(k=>Number.isFinite(k)&&Math.abs(k)<32767))throw Error('out of range '+a);
   out.set(a.map(Math.round),i);i+=8;
  }
  models[label]=[name,b64(out),b64(ids),size.toArray().map(v=>+v.toFixed(4))];
  console.log(label,idx.length/3,'=>',triangles.length/3,'faces; scale',models[label][3],err.toFixed(4));
 }
}
asset('rock_moss_set_01',['mossA','mossB','mossC'],[[0],[1],[4]],274,1024);
asset('rock_moss_set_02',['mossD','mossE','mossF'],[[1],[4],[6]],272,1024);
asset('boulder_01',['aridA'],[[0]],288,896);
asset('namaqualand_boulder_03',['aridB'],[[0]],278,896);
asset('fire_hydrant',['hydrant'],[[0,1,2,3,4]],1180,640);
asset('metal_trash_can',['bin'],[[0,2,3]],716,512);
asset('trashbag',['sack'],[[0]],326,448);
asset('barrel_03',['cask'],[[0]],530,512);
asset('plastic_crate_01',['crate'],[[0]],612,512);
asset('wooden_military_crate',['ammo'],[[0,1,2]],610,768);
asset('old_military_crate',['case'],[[0,1,2,4]],610,768);
const output='// Poly Haven CC0. See FIELD-CREDITS.md and tests/pack-scenery.mjs.\nexport const models='+JSON.stringify(models)+';\nexport const maps='+JSON.stringify(maps)+';\n';
write('src/field-scan-data.js',output);
console.log(output.length+' bytes');