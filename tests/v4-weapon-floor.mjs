import {testRig} from './v4-weapon-rig.mjs';
import {createMotion} from '../src/v4/motion.js';
import {weapons} from '../src/op-weapons.js';
import {Vector3} from 'three';
import {writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';

const args=process.argv.slice(2),flags=Object.fromEntries(args.filter(a=>a.startsWith('--')).map(a=>a.includes('=')?a.slice(2).split('='):[a.slice(2),true]));
const ids=args.filter(a=>/^\d+$/.test(a)).map(Number),lod=flags.lod||'near';
const test=await testRig(lod),motion=createMotion(test.rig),w=test.weapon;
const axis=new Vector3(),dir=new Vector3(),last=new Vector3();
const list=ids.length?ids:weapons.map(w=>w.id),step=Number(flags.step||2);
const variants=flags.parts?['00000','11111','22222','33334']:['00000'];
const records=[],rad=Math.PI/180;
let frames=0;
for(const id of list)for(const kit of variants){
  w.setWeapon(id,0,kit.split('').map(Number));
  for(const mode of ['stand','crouch','prone','crawl']){
    const low=mode==='prone'||mode==='crawl';
    const s={physical:true,aiming:true,ads:1,armed:true,time:4,lean:0,melee:-1,
      prone:low?1:0,crouch:mode==='crouch'?1:0,eye:low?.378:mode==='crouch'?1.13:1.62,
      weaponId:id,ammo:4,stock:17,travel:0,groundAt:()=>0,forward:1,speed:mode==='crawl'?.14:0};
    const result={id,kit,mode,minY:90,above:0,firstLimit:null,maxDegrees:0,maxWrist:0,maxError:0,maxStep:0,highAim:0};
    motion.reset();
    let prevPitch=null;
    for(let a=30;a>=-87.96;a-=step){
      s.aimPitch=a*rad;
      w.restore();
      const pose=motion.update(0,s);w.update(0,s,pose);
      test.rig.root.updateMatrixWorld(true);
      const m=w.metrics(),actual=dir.fromArray(m.direction),target=axis.set(0,Math.sin(s.aimPitch),-Math.cos(s.aimPitch));
      const deviation=actual.angleTo(target)/rad,height=m.muzzle[1];frames++;
      assert(m.visible&&[height,deviation,m.angleL,m.angleR,m.errorR,m.errorL].every(Number.isFinite));
      if(height<result.minY){result.minY=height;result.minAt=a}
      if(deviation>.01&&result.firstLimit===null)result.firstLimit=a;
      if(deviation>result.maxDegrees){result.maxDegrees=deviation;result.peakAt=a}
      if(a>=0)result.highAim=Math.max(result.highAim,deviation);
      result.maxError=Math.max(result.maxError,m.errorL,m.errorR);
      result.maxWrist=Math.max(result.maxWrist,m.angleL,m.angleR);
      if(prevPitch!=null)result.maxStep=Math.max(result.maxStep,actual.angleTo(last)/rad);
      last.copy(actual);prevPitch=a;
    }
    records.push(result);
  }
}
motion.dispose();test.dispose();
const folder='tests/v4-output/weapon';mkdirSync(folder,{recursive:true});
writeFileSync(folder+'/floor-'+(flags.tag||lod)+'.json',JSON.stringify({frames,step,records},null,2));
console.log(frames,'samples');
for(const mode of ['stand','crouch','prone','crawl']){
  const rows=records.filter(r=>r.mode===mode);
  console.log(mode,'below',rows.filter(r=>r.minY<0).length,'limited',rows.filter(r=>r.firstLimit!==null).length);
  for(const k of ['minY','highAim','maxDegrees','maxError','maxWrist','maxStep']){
    rows.sort((a,b)=>k==='minY'?a[k]-b[k]:b[k]-a[k]);
    console.log(k,rows.slice(0,4).map(r=>r.id+'/'+r[k].toFixed(5)).join(' '));
  }
}
if(!flags.baseline)assert(records.every(r=>r.highAim<.01&&r.minY>=0&&r.maxError<.0001));
