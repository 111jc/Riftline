// Standalone reference rig for isolating motion from the wardrobe/build.
// Run node tests/v4-motion-surfaces.mjs [--actions=Climb,Vault] [--samples=121].
import '../tools/v4/node-assets.mjs';
import {Group,Vector3,Quaternion} from 'three';
import {mkdirSync,writeFileSync} from 'node:fs';
import {loadV4,cloneV4,releaseV4} from '../src/v4/assets.js';
import {createMotion,V4_ACTIONS,sampleTraversal} from '../src/v4/motion.js';
import {createWeapon} from '../src/v4/weapon.js';
import {relative,RAD} from '../src/v4/motion-ik.js';
import {setOperatorQuality} from '../src/op-quality.js';
import {SurfaceProbe,MASK} from './v4-qa-scan.mjs';
import {intersection,skeletal} from './v4-qa-observe.mjs';
import {options} from './v4-qa-lib.mjs';
setOperatorQuality(4);
const dir='tests/v4-output/motion/';
mkdirSync(dir,{recursive:true});
const actions=V4_ACTIONS.filter(a=>options.actions?options.actions.split(',').includes(a.name):a.kind==='added'||a.kind==='procedural');
const lod=options.lod||'near',base=options.base||'M01',gun=Number(options.gun||43);
const template=await loadV4(base,lod),body=cloneV4(template),bones={},root=new Group(),axis=new Group();
root.add(axis);axis.rotation.y=Math.PI;axis.add(body);
body.traverse(n=>{
  if(n.isBone)bones[n.name]=n;
  if(n.isSkinnedMesh&&n.name.startsWith('Carbine'))n.visible=false;
});
const rig={root,body,bones,animations:template.animations,entry:{id:base==='M01'?base:'V4'+base},lod};
const motion=createMotion(rig),weapon=createWeapon(rig);
weapon.setWeapon(gun);
const model={rig,root};
const probe=new SurfaceProbe(model);
probe.gun();
const results=new Map(),round=x=>Math.round(x*1000)/1000;
function peak(row,n,value,t,k=''){
  const old=row[n];if(!old||value>old.val)row[n]={val:round(value),t:round(t),k};
}
const v=new Vector3(),q=new Quaternion();
const keys=Object.keys(bones).filter(k=>/^(Hips|Chest|Spine|Head|Forearm|Hand|Clavicle|UpperArm|Thigh|Shin|Foot|Toe)/.test(k));
const cache=keys.map(()=>new Quaternion());

try{
  for(const a of actions){
    const row={clip:a.name,count:0,peak:{},contacts:{},props:[]};results.set(a.name,row);
    const count=options.samples?Number(options.samples)-1:Math.ceil(a.duration*120);
    const melee=Number(options.melee??a.melee);
    weapon.setMelee(melee);
    for(let i=0;i<=count;i++){
      const phase=i/count,stage=sampleTraversal(a.name,phase,{climbHeight:Number(options.height)});
      if(stage)root.position.set(stage.x,stage.y,stage.z);else root.position.set(0,0,0);
      const state={clip:a.name,phase,climbHeight:Number(options.height),armed:a.armed,melee};
      weapon.restore();
      const pose=motion.update(0,state);
      weapon.update(0,state,pose);root.updateMatrixWorld(true);
      row.count++;
      const skel=skeletal(model);
      for(const side of ['R','L']){
        peak(row.peak,'wrist',skel['wrist'+side],phase,side);
        peak(row.peak,'knee',skel['knee'+side],phase,side);
        peak(row.peak,'elbow',skel['elbow'+side],phase,side);
        const hand=bones['Hand'+side];
        if(stage){
          relative(hand,v,q);
          row.props.push([round(phase),side,round(v.x),round(v.y-stage.ledgeHeight),round(v.z-stage.grabDistance)]);
        }
      }
      for(let j=0;j<keys.length;j++){
        const key=keys[j],bone=bones[key];
        if(i)peak(row.peak,'turn',bone.quaternion.angleTo(cache[j])/RAD,phase,key);
        cache[j].copy(bone.quaternion);
      }
      if(!options.noscan)probe.add({clip:a.name,phase},MASK.BODY+(a.armed?MASK.GUN:0),stage);
    }
  }
  if(!options.noscan)probe.finish(({clip,phase},m,labels)=>{
    const row=results.get(clip);
    peak(row.peak,'sunken',-m.floor[5],phase);
    peak(row.peak,'boot',-Math.min(...m.floor.slice(0,2)),phase);
    if(m.fixture)for(const [j,inside,depth,gap,top] of m.fixture){
      const k=labels[j].type+'/'+labels[j].label;
      if(inside)peak(row.peak,'ledge',depth,phase,k);
      if(k.startsWith('Glove')||inside)row.contacts[k]??=[];
      if(k.startsWith('Glove')||inside)row.contacts[k].push([round(phase),inside,round(depth),round(gap),round(top)]);
    }
    for(const hit of intersection(m,labels)){
      if(!['hand','mag'].includes(hit.kind)){
        const k=hit.a+' '+hit.b;
        peak(row.peak,hit.kind,hit.len,phase,k);
      }
    }
  });
}finally{
  probe.close();motion.dispose();weapon.dispose();
  body.getObjectByName('Boots').skeleton.dispose();
  releaseV4(base,lod);
}
const output={base,lod,gun,results:[...results.values()]};
writeFileSync(dir+(options.tag||'surfaces')+'.json',JSON.stringify(output,null,2));
for(const row of output.results){
  console.log(row.clip,row.count,Object.entries(row.peak).map(([k,v])=>k+'='+v.val+'@'+v.t+(v.k?'('+v.k+')':'')).join(' '));
}
