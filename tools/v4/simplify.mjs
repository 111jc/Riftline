// QEM with normal, tint, UV, anatomically aligned skin weights and cloth deltas.
// Only original vertices are selected, so no synthetic influences or UV seams.
import {MeshoptSimplifier as S,MeshoptEncoder as E} from 'meshoptimizer';
import assert from 'node:assert/strict';
import {exposed} from './occlusion.mjs';
import {classify} from './islands.mjs';

await Promise.all([S.ready,E.ready]);
const targets={
  Yoke:[.625,.182,.054],Trousers:[.605,.16,.051],Sleeves:[.535,.12,.045],
  Gloves:[.66,.128,.026],Boots:[.51,.107,.023],Kneepads:[.418,.081,.026],
  Goggles:[.69,.25,.09],GogglesLens:[.9,.33,.148],Balaclava:[.21,.076,.024],
  Comms:[.64,.16,.05],Helmet:[.54,.135,.049],Respirator:[.62,.186,.061],
  ChestRig:[.5,.14,.056],Straps:[.52,.174,.054],Pockets:[.412,.082,.03],
  Belt:[.62,.22,.09],Pack:[.42,.144,.058],Jacket:[.46,.125,.046],
  GrenadeProp:[.28,.105,.039],Carbine:[.07,.03,.015],CarbineLens:[.18,.12,.10],
};
const tier={near:0,mid:1,far:2};
function canonicalBone(j){return j>=29&&j<=51?j-23:j===54?53:j===59?55:j;}
function attributes(source,pr,t){
  const at=pr.attributes;
  const weights=source.read(at.WEIGHTS_0),joints=source.read(at.JOINTS_0);
  const colors=source.read(at.COLOR_0),uv=source.read(at.TEXCOORD_0),normal=source.read(at.NORMAL);
  const morph=pr.targets?.map(m=>[source.read(m.POSITION),source.read(m.NORMAL)]);
  // Interpolate skin influence in joint space. Opposite limbs are disconnected,
  // so L and R use the same feature channel, with no numeric bone IDs as weights.
  const boneSlots=new Map();
  for(let k=0;k<weights.length;k++)if(weights[k]>0){
    const joint=canonicalBone(joints[k]);
    if(!boneSlots.has(joint))boneSlots.set(joint,boneSlots.size);
  }
  const u=[.54,.05,.015][t],nrm=[.74,.25,.13][t],tone=[1.36,.51,.26][t];
  const importance=[nrm,nrm,nrm,tone,tone,tone,u,u];
  if(boneSlots.size>1)importance.push(...Array(boneSlots.size).fill([1.49,1.12,.64][t]));
  if(morph)importance.push(...Array(3).fill([48,18,12][t]),...Array(3).fill([.39,.16,.07][t]));
  assert(importance.length<=32,'meshoptimizer feature budget exceeded');
  const stride=importance.length,n=colors.length/4;
  const features=new Float32Array(stride*n);
  for(let i=0;i<n;i++){
    const a=stride*i;
    for(let j=0;j<3;j++){
      features[a+j]=normal[3*i+j];
      features[a+3+j]=Math.sqrt(colors[4*i+j]/65535);
    }
    features[a+6]=uv[i*2];features[a+7]=uv[i*2+1];
    if(boneSlots.size>1)for(let j=0;j<4;j++){
      const k=4*i+j;
      if(weights[k])features[a+8+boneSlots.get(canonicalBone(joints[k]))]+=weights[k];
    }
    if(morph)for(const [position,deltaNormal] of morph)for(let j=0;j<3;j++){
      features[a+stride-6+j]+=position[3*i+j];
      features[a+stride-3+j]+=deltaNormal[3*i+j];
    }
  }
  return {features,importance,stride};
}
export function simplify(source,mesh,lod){
  if(lod==='original')return {};
  const pr=mesh.primitives[0],t=tier[lod],name=mesh.name;
  const index=Uint32Array.from(source.read(pr.indices)),points=source.read(pr.attributes.POSITION);
  const ratio=(targets[name]||[.342,.114,.041])[t];
  const {features,importance,stride}=attributes(source,pr,t);
  let {selected,fixed,lock}=classify(index,points,name,t,source);
  const before=selected.length;
  const available=t===2?Math.max(selected.length,Math.round(index.length*.8)):selected.length;
  if(selected.length>1800&&!name.startsWith('Carbine')){
    const {seen}=exposed(mesh,points,index,Math.max(192,Math.min(640,Math.round(points.length**.5*2))));
    const surface=Uint8Array.from(seen,(x,i)=>+(x>0||!!lock[i]));
    const fade=importance.map(w=>w*.106);
    [selected]=S.simplifyWithAttributes(selected,points,3,features,stride,fade,surface,24,t===0?.00135:.0038,['ErrorAbsolute','RegularizeLight','PreserveFolds']);
  }
  const interior=(before-selected.length)/3;
  const flags=['ErrorAbsolute','RegularizeLight'];
  if(t===0)flags.push('PreserveFolds');else if(name!=='Boots')flags.push('Prune');
  const target=Math.min(selected.length,Math.max(24,Math.round((t===0?(.42*available+.58*selected.length):available)/3*ratio)*3));
  const [reduced,error]=selected.length?S.simplifyWithAttributes(selected,points,3,features,stride,importance,lock,target,1,flags):[selected,0];
  let triangles=new Uint32Array(reduced.length+fixed.length);
  triangles.set(reduced);triangles.set(fixed,reduced.length);
  // Some authored polygon fans have a collinear final edge. Only discard
  // zero-area triangles with constant skinning and no corrective shape.
  if(!pr.targets){
    const joints=source.read(pr.attributes.JOINTS_0),weights=source.read(pr.attributes.WEIGHTS_0);
    let out=0;
    for(let i=0;i<triangles.length;i+=3){
      const a=triangles[i],b=triangles[i+1],c=triangles[i+2];
      const x=points[b*3]-points[a*3],y=points[b*3+1]-points[a*3+1],z=points[b*3+2]-points[a*3+2];
      const u=points[c*3]-points[a*3],v=points[c*3+1]-points[a*3+1],w=points[c*3+2]-points[a*3+2];
      if((y*w-z*v)**2+(z*u-x*w)**2+(x*v-y*u)**2<1e-28){
        if([0,1,2,3].every(k=>joints[4*a+k]===joints[4*b+k]&&joints[4*b+k]===joints[4*c+k]&&
          weights[4*a+k]===weights[4*b+k]&&weights[4*b+k]===weights[4*c+k]))continue;
      }
      triangles[out++]=a;triangles[out++]=b;triangles[out++]=c;
    }
    triangles=triangles.subarray(0,out);
  }
  assert(triangles.length>0,name+' vanished');
  const [remap,count]=E.reorderMesh(triangles,true,false);
  const vertices=new Uint32Array(count);
  for(let i=0;i<remap.length;i++)if(remap[i]!==0xffffffff)vertices[remap[i]]=i;
  return {triangles,vertices,error,interior};
}

