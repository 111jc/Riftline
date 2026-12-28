// Build-time only. Uses Node's standard library and the MakeHuman CC0 assets.
// For a clean rebuild, place base.obj and the five *.target files identified
// below in tests/actor-out. Keep the local target names without "-young".
// The tools for the game build do not run this script or download anything.
import {readFileSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const tests=dirname(fileURLToPath(import.meta.url));
const read=f=>readFileSync(resolve(tests,'actor-out',f),'utf8').split(/\r?\n/);
const verts=[],faces=[],eyes=[];
let group;
for(const line of read('base.obj')){
  if(line.startsWith('v '))verts.push(line.trim().split(/\s+/).slice(1).map(Number));
  if(line.startsWith('g '))group=line.slice(2).trim();
  if(!line.startsWith('f '))continue;
  const face=line.slice(2).trim().split(/\s+/).map(p=>Number(p.split('/')[0])-1);
  if(group==='joint-l-eye'||group==='joint-r-eye')eyes.push(...face);
  if(group!=='body'||face.some(i=>verts[i][1]<5.81))continue;
  for(let i=2;i<face.length;i++)faces.push(face[0],face[i-1],face[i]);
}
const keep=[...new Set(faces)],lookup=new Map(keep.map((id,i)=>[id,i]));
const types=['asian-male','asian-female','african-male','caucasian-male','caucasian-female'];
const shape=[null,...types.map(name=>{
  const map=new Map();
  for(const row of read(name+'.target')){
    if(!/^\d/.test(row))continue;
    const [id,...xyz]=row.trim().split(/\s+/).map(Number);map.set(id,xyz);
  }
  return map;
})];
const positions=[];
for(let n=0;n<shape.length;n++){
  const v=i=>verts[i].map((value,k)=>value+(shape[n]?.get(i)?.[k]||0));
  const mean=k=>eyes.reduce((sum,i)=>sum+Math.abs(v(i)[k])/eyes.length,0);
  const eye=[mean(0),mean(1),mean(2)];
  console.log(n,eye,'top',Math.max(...keep.map(i=>v(i)[1]))-eye[1]);
  // Record the reference eye positions first. All dimensions are in 0.01 mm.
  const d=new Int16Array(3+3*keep.length);
  d.set(eye.map((x,i)=>Math.round((x-[0,7,1][i])*10000)));
  keep.forEach((i,j)=>d.set(v(i).map((x,k)=>Math.round((x-[0,7,1][k])*10000)),3+j*3));
  positions.push(Buffer.from(d.buffer).toString('base64'));
}
const triangles=new Uint16Array(faces.map(i=>lookup.get(i)));
const base='https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/';
const urls=[base+'3dobjs/base.obj',...types.map(n=>base+'targets/macrodetails/'+n+'-young.target')];
const header=['CC0 1.0 — MakeHuman hm08 geometry and macro targets, released September 2020.',
  'https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md',
  'Data Collection AB, Joel Palmius, Jonas Hauquier, Manuel Bastioni.',
  'Head and neck only. Cropped, triangulated and quantised by tests/actor-pack-head.mjs.',
  ...urls].map(x=>'// '+x).join('\n');
const packed=Buffer.from(triangles.buffer).toString('base64');
writeFileSync(resolve(tests,'../src/op-actor-face-data.js'),header+'\nexport const triangles="'+packed+'";\nexport const shapes='+JSON.stringify(positions)+';\n');
console.log(keep.length,triangles.length/3);
