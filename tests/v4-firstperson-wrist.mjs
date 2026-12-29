import {Scene,Vector3} from 'three';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {V4_LIST} from '../src/v4/catalog.js';
import {createArms} from '../src/op-arms.js';
import {Melee} from '../src/melee.js';
import {weapons} from '../src/op-weapons.js';
import {setOperatorQuality} from '../src/op-quality.js';
import {traversalLook} from '../src/v4/firstperson-traversal.js';

const dir='tests/v4-output/firstperson';
await mkdir(dir,{recursive:true});
const subset=process.argv.includes('--sample');
const crew=subset?V4_LIST.slice(0,1):V4_LIST;
const result={quality:1,kits:crew.length,weapons:weapons.length,poses:0,checking:0,visible:0,maxDegrees:0,
  over:[],deformedPoints:0,wristDriftMm:0,climbStates:0,beatErrors:0,lookRad:0,perKit:[]};
const scene=new Scene(),v=new Vector3(),p=new Vector3(),z=new Vector3(0,0,1),y=new Vector3(0,1,0);
const eyeVisible=p=>p.z<-.038&&Math.abs(p.x)<-p.z*.94&&Math.abs(p.y)<-p.z*.572;
const rounded=x=>Number(x.toFixed(4));
const highRisk=new Set([0,4,5,14,27,43,55,59,60,65,82,87,91,111,112,113,114,115,116,117,119,136,137,138,151,160,163]);
const states=[...Array.from({length:81},(_,i)=>({reload:i/80,ammo:0,stock:40})),
  {ads:1},{speed:1,sprint:1},{recoil:1},{inspect:.41}];
function wrist(arm){
  const weights=arm.morphTargetInfluences;
  assert.equal(weights.length,6);
  assert.ok(weights.every(Number.isFinite));
  const y=arm.geometry.attributes.position;
  for(let i=0;i<y.count;i+=19){
    if(y.getY(i)>.029)continue;
    arm.getVertexPosition(i,v);
    p.fromBufferAttribute(y,i);
    // This cross-section interpolation is a convex combination of rigid
    // rotations. A collar must not inflate or fold into a needle shape.
    const ratio=v.length()/Math.max(1e-9,p.length());
    assert.ok(ratio>=.96&&ratio<=1.00001,arm.name+' collar radius '+ratio);
    result.deformedPoints++;
  }
}
setOperatorQuality(1);
for(const {id,index:actor} of crew){
  const a=createArms(scene,{actor}),m=new Melee(scene,{actor});
  const kit={id,gunMax:[],peak:0,climbMaxDegrees:0};
  result.perKit.push(kit);
  try{
    for(const w of weapons){
      a.set(w.id);
      let high=0,at=0;
      for(const [j,state] of states.entries()){
        a.update(.016,state);
        result.poses++;
        for(const hand of a.root.children.slice(0,2)){
          const sleeve=hand.children[0];
          const angle=z.angleTo(v.copy(y).applyQuaternion(sleeve.quaternion))*180/Math.PI;
          assert.ok(Number.isFinite(angle));
          result.checking++;
          p.copy(hand.position).applyMatrix4(a.root.matrix);
          if(eyeVisible(p)){
            result.visible++;
            if(angle>high){high=angle;at=j}
          }
          if(highRisk.has(w.id)&&j%7===0)wrist(sleeve);
        }
      }
      if(high>=90)result.over.push({id,gun:w.name,degrees:rounded(high),at});
      result.maxDegrees=Math.max(result.maxDegrees,high);
      kit.peak=Math.max(kit.peak,high);kit.gunMax.push([w.id,rounded(high),at]);
    }

    for(const [kind,height] of [['step',.84],['climb',1.66],['climb',2.6],['vault',.95]]){
      const vault=kind==='vault';
      for(const pitch of [-.41,0,.32]){
        const s={climbHeight:height,climbReach:.78,climbYaw:0,yaw:0,viewFov:72,vault:vault?1:0};
        for(let i=1;i<=100;i++){
          const t=s.climb=i*.01;
          const step=(a,b,x)=>{const k=Math.min(1,Math.max(0,(x-a)/(b-a)));return k*k*(3-2*k)};
          const level=Math.max(height+(vault?.888:1.03),1.815);
          s.grabDistance=.78-.434*step(0,.338,t)-1.04*step(.398,.808,t);
          s.grabHeight=height-1.62-(level-1.62)*step(.083,.461,t);
          s.pitch=traversalLook(s,pitch);
          result.lookRad=Math.max(result.lookRad,Math.abs(s.pitch-pitch));
          m.update(.008,s);
          const beat=m.root.userData.traversal;
          assert.equal(beat.kind,kind);
          if(kind==='step')assert.equal(beat.left+beat.right,0);
          if(kind==='vault')assert.equal(beat.right,0);
          if(i===28&&kind!=='step'){
            assert.equal(beat.left,1);
            if(!vault)assert.equal(beat.right,1);
          }
          m.root.updateMatrixWorld(true);
          for(const {hand,arm,s:sign} of m.hands.limbs){
            const expected=v.set(.019*sign,-.009,.088).applyQuaternion(hand.quaternion).add(hand.position);
            result.wristDriftMm=Math.max(result.wristDriftMm,expected.distanceTo(arm.position)*1000);
            const turn=v.copy(z).applyQuaternion(hand.quaternion).angleTo(p.copy(y).applyQuaternion(arm.quaternion))*180/Math.PI;
            if(eyeVisible(arm.position))kit.climbMaxDegrees=Math.max(kit.climbMaxDegrees,turn);
            wrist(arm);
          }
          result.climbStates++;
        }
        assert.equal(s.pitch,pitch);
        s.climb=.12;traversalLook(s,0);s.climb=.17;
        assert.equal(traversalLook(s,.37),.37,'manual input takes precedence');
      }
    }
    console.log(id,'visible wrist angle',kit.peak.toFixed(3),'traversal',kit.climbMaxDegrees.toFixed(3));
  }finally{a.dispose();m.dispose()}
}
setOperatorQuality(1);
const name=subset?'wrist-sample.json':'wrist.json';
console.log({...result,perKit:crew.length,over:result.over.slice(0,5)});
await writeFile(dir+'/'+name,JSON.stringify(result,null,2));
assert.equal(result.over.length,0);
assert.ok(result.lookRad<=.25);
assert.ok(result.wristDriftMm<.001);
assert.equal(scene.children.length,0);
