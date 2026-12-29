import {testRig} from './v4-weapon-rig.mjs';
import {surface} from './v4-weapon-surface.mjs';
import {weapons} from '../src/op-weapons.js';
import {Vector3,Matrix4} from 'three';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const args=process.argv.slice(2),flags=Object.fromEntries(args.filter(a=>a.startsWith('--')).map(a=>a.includes('=')?a.slice(2).split('='):[a.slice(2),true]));
const ids=args.filter(a=>/^\d+$/.test(a)).map(Number),lod=flags.lod||'near';
const test=await testRig(lod,!!flags.full),rig=test.rig;
const glove=rig.body.getObjectByName('Gloves'),skin=glove.geometry.attributes;
const v=new Vector3(),u=new Vector3(),matrix=new Matrix4();
const hint={point:new Vector3()},groups=new Map();
const picks=Math.max(1,Math.floor(Number(flags.step||6)));
for(let i=0;i<skin.position.count;i++){
  let max=0,name='';
  for(let j=0;j<4;j++){
    const weight=skin.skinWeight.getComponent(i,j);
    if(weight>max){max=weight;name=glove.skeleton.bones[skin.skinIndex.getComponent(i,j)].name}
  }
  if(!/^(Index|Middle|Ring|Pinky|Thumb|Hand)/.test(name))continue;
  if(!groups.has(name))groups.set(name,[]);
  groups.get(name).push(i);
}
const mm=x=>Number((x*1000).toFixed(3));
const point=v=>v.toArray().map(mm);
function samples(shape,key){
  const bucket={min:1000,touch:0,n:0,worst:0,inward:0};
  for(const [name,indices] of groups){
    if(!key.test(name))continue;
    for(let j=0;j<indices.length;j+=picks){
      glove.getVertexPosition(indices[j],v).applyMatrix4(matrix);
      const d=shape.closest(v,hint);
      if(d<bucket.min){
        bucket.min=d;bucket.loc=point(v);bucket.part=hint.mesh;
      }
      bucket.n++;
      if(d<=.003)bucket.touch++;
      // Nearest oriented normal is only a warning. Non-watertight meshes
      // cannot prove signed penetration from local normals.
      if(hint.side<0&&d>.006){bucket.inward++;bucket.worst=Math.max(bucket.worst,d)}
    }
  }
  bucket.min=mm(bucket.min);bucket.worst=mm(bucket.worst);
  return bucket;
}
const list=ids.length?ids:weapons.map(s=>s.id),rows=[];
const sets=flags.parts?['00000','11111','22222','33333']:[flags.kit||'00000'];
const clip=flags.clip||'Rifle_Aim',time=Number(flags.phase||.26);
for(const id of list)for(const kit of sets){
  test.weapon.setWeapon(id,0,kit.split('').map(Number));
  const m=test.sample(clip,time);
  const {gun}=rig,nodes=[];
  gun.traverseVisible(n=>{if(n.isMesh)nodes.push(n)});
  const shape=surface(nodes,gun);
  matrix.copy(gun.matrixWorld).invert().multiply(glove.matrixWorld);
  const R=samples(shape,/R$/),L=samples(shape,/L$/),idx=samples(shape,/Index3R/);
  const holdR=samples(shape,/^(Middle|Ring|Pinky)\dR$/),holdL=samples(shape,/^(Middle|Ring|Pinky)\dL$/);
  const end=shape.closest(u.fromArray(m.muzzleLocal),hint);
  const output={id,kit,name:weapons[id].name,style:m.kind,R,L,idx,holdR,holdL,muzzleSkin:mm(end),
    angleR:+m.angleR.toFixed(2),angleL:+m.angleL.toFixed(2),stockGap:mm(m.stockGap)};
  if(m.kind==='pistol'){
    const right=surface([glove],gun,(_,a,b,c,i,j,k)=>skin.position.getX(i)<0&&skin.position.getX(j)<0&&skin.position.getX(k)<0);
    output.clasp=samples(right,/^(Middle|Ring|Pinky)\dL$/);
  }
  rows.push(output);
  if(flags.verbose||ids.length)console.log(id,output.name,m.kind,[R,L,idx,holdR,holdL].map(r=>r.min+'('+r.touch+')').join(' '),'muzzle',output.muzzleSkin);
}
test.dispose();
const output='tests/v4-output/weapon';mkdirSync(output,{recursive:true});
const tag=(ids.length?'-select':'')+'-'+clip+'-'+Math.round(time*1000)+'-'+lod+(sets.length>1?'-parts':'-'+sets[0]);
writeFileSync(output+'/surface'+tag+'.json',JSON.stringify({picks,clip,time,lod,sets,rows},null,2));
for(const k of ['R','L','idx','holdR','holdL']){
  const sorted=rows.slice().sort((a,b)=>b[k].min-a[k].min);
  console.log(k,'within 3mm',sorted.filter(r=>r[k].min<=3).length,'/',rows.length,
    'largest gaps mm:',sorted.slice(0,12).map(r=>r.id+'/'+r[k].min).join(' '));
}
console.log('Muzzle >15mm',rows.filter(r=>r.muzzleSkin>15).map(r=>r.id+'/'+r.muzzleSkin));
assert(rows.every(r=>r.R.n&&r.L.n&&r.idx.n&&r.holdL.n&&r.holdR.n));

