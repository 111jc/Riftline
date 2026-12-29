// Optional CPU-only framing pass. It samples the live skinned operator and
// arms, without loading a second browser or editing any game data.
import '../tools/v4/node-assets.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import * as T from 'three';
import {args,defaults,verify} from './v4-record-core.mjs';
import {actors,plan,registerLenses} from './v4-record-shots.mjs';
import {createV4Actor} from '../src/v4/actor.js';
import {placeCamera} from '../src/v4/review-camera.js';
import {sampleTraversal} from '../src/v4/motion-traversal.js';
import {setOperatorQuality} from '../src/op-quality.js';
registerLenses();
const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,16/9,.023,510);
const v=new T.Vector3(),w=new T.Vector3();
const cfg=defaults(),limit=+(args.steps||11);
setOperatorQuality(cfg.quality);
const reports=[];
const angles=(s,target,i)=>{
  const lens=globalThis.__v4Lens(s,i),{phase,cycle,offset}=lens,a=s.action;
  const weaponId=s.switchFrom!=null&&phase<.46?s.switchFrom:s.weapon;
  if(s.switchFrom!=null)target.setWeapon(weaponId);
  const tr=sampleTraversal(s.clip,phase),slide=s.clip.endsWith('Slide')?3.48*(1-(1-phase)**2.18):0;
  target.root.position.fromArray(offset);
  target.root.position.x+=tr?tr.x:a.dx*(cycle+phase);
  target.root.position.y+=tr?tr.y:0;
  target.root.position.z+=tr?tr.z:a.dz*(cycle+phase)-slide;
  target.root.updateMatrixWorld(true);
  target.update(0,{clip:s.clip,phase,sourceMotion:!!s.sourceMotion,armed:a.armed,melee:a.melee,meleeHeavy:s.clip==='MeleeHeavy',
    weaponId,time:phase*a.duration,physical:false});
  target.root.updateMatrixWorld(true);
  const distance=placeCamera(camera,target,a,phase,a.armed,lens);
  return {phase,cycle,distance};
};
for(const key of (args.reel||'mix,tour,guns,compare,armory').split(',').flatMap(k=>k==='people'?actors.map(a=>a.id):[k])){
  const reel=plan(key,cfg,args);
  let avatar,lastActor;
  for(const [idx,s] of reel.shots.entries()){
    if(s.actor.id!==lastActor){
      avatar?.dispose();
      avatar=createV4Actor(scene,{actor:s.actor.index},s.weapon,0,s.parts||null,{lod:'near'});
      await avatar.ready;lastActor=s.actor.id;
    }
    camera.aspect=s.compare?8/9:16/9;
    avatar.setWeapon(s.weapon,s.skin,s.parts||null);avatar.setMelee(s.action.melee);
    const lens=s.camera,track=lens.track||'auto',b=avatar.rig.bones;
    const margin={overall:1,head:1,foot:1,wrist:1,muzzle:1,tool:1,weapon:1,focus:1,garment:1};
    const hit={};let culprit='',suggested=0;
    const n=Math.min(s.count,limit);
    for(let j=0;j<n;j++){
      const i=Math.round(j*(s.count-1)/(n-1)),{distance,phase}=angles(s,avatar,i);
      const consider=(category,point,required=true,threshold=.037)=>{
        v.copy(point).applyMatrix4(camera.matrixWorldInverse);
        const z=-v.z;
        v.applyMatrix4(camera.projectionMatrix);
        const m=(1-Math.max(Math.abs(v.x),Math.abs(v.y)))/2;
        if(!Number.isFinite(m)||z<=0)throw Error('Invalid projection '+[key,s.clip,track,category,z].join(' '));
        if(m<margin[category]){
          margin[category]=m;hit[category]={i,phase,x:v.x,y:v.y};
        }
        if(required){
          if(m<margin.overall){margin.overall=m;culprit=category}
          const add=z*((1-2*m)/(1-2*threshold)-1);
          suggested=Math.max(suggested,add/distance);
        }
      };
      const bone=(name,cat,dy,use=true,threshold)=>{
        w.setFromMatrixPosition(b[name].matrixWorld);w.y+=dy;consider(cat,w,use,threshold);
      };
      bone('Head','head',.218,track==='auto'||track==='body'||(track==='gun'&&!['guns','armory'].includes(key)));
      for(const side of ['L','R']){
        bone('Foot.'+side,'foot',-.086,track==='auto');
        bone('Toe.'+side,'foot',-.037,track==='auto');
        const hands=track==='auto'||track==='hands'||track==='body'&&key!=='compare'||track==='gun';
        bone('Hand.'+side,'wrist',-.02,hands);
        bone('Middle2.'+side,'wrist',-.025,hands);
      }
      const guides={
        right:['Hand.R','Index1.R','Index2.R','Middle2.R'],
        left:['Hand.L','Index2.L','Middle2.L'],
        shoulder:['UpperArm.R','Neck'],
        elbow:['Forearm.L'],
        knees:['Shin.L','Shin.R'],
        boot:['Foot.R','Toe.R']
      }[track];
      if(guides)for(const name of guides){
        const radius=track==='knees'||track==='boot'?.07:.035;
        bone(name,'focus',radius,true,.07);bone(name,'focus',-radius,true,.07);
      }
      if(args.body&&(track==='auto'||track==='body'||track==='gun'&&!['guns','armory'].includes(key))){
        // Helmet, braid and cloth hems can extend beyond the projected joint.
        // The grenade leaves the frame intentionally after release.
        const top=w.setFromMatrixPosition(b.Head.matrixWorld).y;
        const checkCloth=node=>{
          if(!node.visible||node.userData.v4Weapon||node.name.startsWith('Grenade'))return;
          if(node.isMesh&&node.geometry?.attributes?.position){
            const count=node.geometry.attributes.position.count;
            const step=Math.max(1,Math.floor(count/64));
            for(let k=(i*13)%step;k<count;k+=step){
              node.getVertexPosition(k,w).applyMatrix4(node.matrixWorld);
              if(!lens.crop||w.y>top)consider('garment',w,true,.023);
            }
          }
          for(const child of node.children)checkCloth(child);
        };
        checkCloth(avatar.rig.body);
      }
      if(s.action.armed){
        const important=track==='auto'||track==='gun'||track==='body'&&s.clip==='Rifle_Aim';
        consider('muzzle',avatar.getMuzzle(w),important||track==='muzzle');
        if(args.geometry&&important){
          avatar.rig.gun.traverseVisible(node=>{
            if(!node.isMesh||!node.geometry?.attributes?.position)return;
            const pos=node.geometry.attributes.position;
            const step=Math.max(1,Math.round(pos.count/140));
            for(let k=0;k<pos.count;k+=step){
              w.fromBufferAttribute(pos,k).applyMatrix4(node.matrixWorld);
              consider('weapon',w,true,.027);
            }
          });
        }
      }else if(s.action.melee>0&&avatar.rig.tool?.visible){
        avatar.rig.tool.traverseVisible(node=>{
          if(!node.isMesh)return;
          const pos=node.geometry.attributes.position;
          for(let k=0;k<pos.count;k+=Math.max(1,Math.floor(pos.count/40))){
            consider('tool',w.fromBufferAttribute(pos,k).applyMatrix4(node.matrixWorld));
          }
        });
      }
    }
    reports.push({key,index:idx,actor:s.actor.id,clip:s.clip,weapon:s.gunName,track,margin,culprit,hit,suggested});
  }
  avatar?.dispose();
}
await mkdir(verify,{recursive:true});
await writeFile(join(verify,'composition.json'),JSON.stringify(reports,null,2),'utf8');
const alerts=reports.filter(r=>r.suggested>.001).sort((a,b)=>b.suggested-a.suggested);
console.log('shots',reports.length,'tight',alerts.length);
for(const r of alerts.slice(0,+(args.show||60)))console.log([r.key,r.actor,r.clip,r.weapon,r.track,r.culprit,'margin '+r.margin.overall.toFixed(3),'zoom out '+(100*r.suggested).toFixed(1)+'%'].join(' '));
