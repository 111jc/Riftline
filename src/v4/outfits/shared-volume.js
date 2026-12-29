import {BufferAttribute,Quaternion,Vector3} from 'three';
import {easeShoulder} from './shared-shoulder.js';

// Arm-space frame in V4 bind millimetres. Keep the centres of the upper arm,
// elbow and wrist on the 291 + 256 mm chain, including during axial twist.
const sn=.615661475,cs=.788010754;
const ease=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const bell=(x,c,w)=>Math.exp(-(((x-c)/w)**2));
const zero6=[0,0,0,0,0,0];
const shapeNames=['SidePress_R','SidePress_L','ElbowFold_R','ElbowFold_L','TwistKeep_R','TwistKeep_L'];
const upper=/^(UpperArm|Forearm|SleeveTwist|Mount_UpperArm)/;
// Preserve depth around the elbow hinge without puffing up the outside
// of the joint. Contact-side cloth may compress more than the outer panel.
function hingeDepth(a,b,z){
  if(a<.001||b<.001)return 0;
  const f=Math.min(1,4*a*b);
  const stretch=1/Math.sqrt(1-.882*f)-1;
  return z*stretch*(z>0?.546:.638);
}

// Smooth the high-frequency oval which the source model fits in the Idle
// camera. Removing its transverse bias is especially important during twist.
// Preserve the narrow cuff and the raised stitching in the covering sleeve.
function profile(x,y,z,female,armor,out){
  const t=(x-193)*sn-(y-1461)*cs,s=(x-193)*cs+(y-1461)*sn;
  const gate=ease(148,228,x)*ease(-48,58,t)*ease(548,495,t)*ease(-135,-92,s);
  const bias=ease(175,273,t)*ease(541,384,t);
  const arm=gate*(female?.69:1),width=arm*(.062+.072*bias+.054*bell(t,447,71));
  const shift=arm*(2.7+12.6*bias+3.6*bell(t,437,82));
  const ds=-shift-width*(s-(female?15:22)*bias);
  const dz=-width*(z+2.6*bias)*1.09;
  const cap=armor?.77:1;
  out[0]=x+cap*cs*ds;out[1]=y+cap*sn*ds;out[2]=z+cap*dz;
  out[3]=t;out[4]=s+cap*ds;out[5]=gate;
}

// Compute the change of normal, not a new smoothing group. This retains the
// authored split normals, shading on the sleeve badge and the two V4 creases.
function normalDelta(g,delta){
  const p=g.attributes.position.array,idx=g.index.array;
  const result=new Float32Array(p.length),sum=new Float32Array(p.length/3);
  for(let q=0;q<idx.length;q+=3){
    const a=3*idx[q],b=3*idx[q+1],c=3*idx[q+2];
    if(!delta[a]&&!delta[a+1]&&!delta[a+2]&&!delta[b]&&!delta[b+1]&&!delta[b+2]&&!delta[c]&&!delta[c+1]&&!delta[c+2])continue;
    let x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
    let u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2];
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
    x+=delta[b]-delta[a];y+=delta[b+1]-delta[a+1];z+=delta[b+2]-delta[a+2];
    u+=delta[c]-delta[a];v+=delta[c+1]-delta[a+1];w+=delta[c+2]-delta[a+2];
    const dx=y*w-z*v,dy=z*u-x*w,dz=x*v-y*u;
    const base=Math.sqrt(nx*nx+ny*ny+nz*nz),turned=Math.sqrt(dx*dx+dy*dy+dz*dz);
    if(base<1e-11||turned<1e-11)continue;
    const k=base/turned,rx=dx*k-nx,ry=dy*k-ny,rz=dz*k-nz;
    for(let n=q;n<q+3;n++){
      const i=idx[n];sum[i]+=base;
      result[3*i]+=rx;result[3*i+1]+=ry;result[3*i+2]+=rz;
    }
  }
  for(let i=0;i<sum.length;i++)if(sum[i]){
    const k=1/sum[i],a=3*i;
    result[a]*=k;result[a+1]*=k;result[a+2]*=k;
  }
  return result;
}
function appendShape(g,delta,name){
  const a=new BufferAttribute(delta,3);a.name=name;
  g.morphTargetsRelative=true;
  (g.morphAttributes.position??=[]).push(a);
  if(g.morphAttributes.normal){
    const normal=new BufferAttribute(normalDelta(g,delta),3);
    normal.name=name;g.morphAttributes.normal.push(normal);
  }
}
function bakeCorrection(g,delta){
  const p=g.attributes.position.array,n=g.attributes.normal.array,d=normalDelta(g,delta);
  for(let i=0;i<p.length;i+=3){
    p[i]+=delta[i];p[i+1]+=delta[i+1];p[i+2]+=delta[i+2];
    const x=n[i]+d[i],y=n[i+1]+d[i+1],z=n[i+2]+d[i+2];
    const k=1/Math.max(1e-9,Math.sqrt(x*x+y*y+z*z));
    n[i]=x*k;n[i+1]=y*k;n[i+2]=z*k;
  }
  g.boundingBox=null;g.boundingSphere=null;
}

export function shapeSleeve(g,bones,entry){
  const p=g.attributes.position.array,m=g.morphAttributes;
  const female=entry.sex==='女',light=entry.id==='OP10';
  const base=new Float32Array(p.length),out=zero6.slice();
  const ji=g.attributes.skinIndex.array,sw=g.attributes.skinWeight.array;
  const twistIds=bones.map(n=>n.name.startsWith('SleeveTwist'));
  const elbowIds=bones.map(n=>n.name.startsWith('UpperArm')?1:n.name.startsWith('Forearm')?2:0);
  const fields=shapeNames.map(()=>new Float32Array(p.length));
  for(let i=0;i<p.length;i+=3){
    const sign=p[i]<0?-1:1,x=1000*Math.abs(p[i]),y=1000*p[i+1],z=p[i+2]*1000;
    if(x<91||y<975)continue;
    profile(x,y,z,female,false,out);
    const t=out[3],s=out[4],gate=out[5],arm=sign<0?0:1;
    // Short cotton sleeves terminate before the elbow. Their actual cuff and
    // the exposed anatomical arms are authored independently of the parka.
    const cloth=light?ease(157,92,t):1;
    base[i]=(out[0]-x)*sign*.001*cloth;base[i+1]=(out[1]-y)*.001*cloth;
    base[i+2]=(out[2]-z)*.001*cloth;
    const pressure=fields[arm],fold=fields[arm+2];
    const belly=ease(110,174,x)*ease(236,181,x)*ease(1157,1300,y)*ease(1480,1380,y);
    const gusset=bell(t,107,82)*ease(27,-58,s)*gate;
    // Both the inner upper arm and its opposing torso panel give under load.
    const relief=7.8*gusset,crease=Math.sin(.091*(y+.28*z))*.96*belly;
    pressure[i]=.001*sign*(relief*cs-8.1*belly+crease);
    pressure[i+1]=.001*(relief*sn+1.8*belly);
    pressure[i+2]=.001*(z*.029*gusset+Math.sign(z)*crease);
    if(!gate)continue;
    // Blending two rotations of a tube about its longitudinal axis scales
    // radius by sqrt(1 - 4w(1-w) sin²(angle/2)). Fit the inverse at 120°,
    // and drive its strength with the actual half-angle of SleeveTwist.
    const j=4*(i/3);let twist=0,armWeight=0,foreWeight=0;
    for(let c=0;c<4;c++){
      const id=ji[j+c],w=sw[j+c];
      if(twistIds[id])twist+=w;
      if(elbowIds[id]===1)armWeight+=w;
      if(elbowIds[id]===2)foreWeight+=w;
    }
    if(twist>0&&twist<1){
      const gain=1/Math.sqrt(1-3*twist*(1-twist))-1;
      const relief=fields[4+arm];
      relief[i]=sign*.001*cs*s*gain;
      relief[i+1]=.001*sn*s*gain;
      relief[i+2]=.001*out[2]*gain;
    }
    // The source has both sculpted ease and a 2-channel additive elbow
    // shape. Keep most of its fine folds and reduce the broad radial lobe.
    const inner=ease(-28,50,z),elbow=bell(t,291,83);
    const keep=1-gate*elbow*(.48+.17*inner);
    for(const a of [m.position[arm],m.normal[arm]]){
      const arr=a.array;arr[i]*=keep;arr[i+1]*=keep;arr[i+2]*=keep;
    }
    const biceps=bell(t,153,61)*ease(-8,66,z);
    const innerFold=bell(t,289+7*Math.sin(s*.054),30)*inner;
    const outside=bell(t,286,42)*ease(5,-45,z);
    const radial=(1.8*outside-4.9*innerFold+1.1*biceps)*gate*cloth;
    const dx=radial*s/66;
    fold[i]=sign*.001*cs*dx;
    fold[i+1]=.001*(sn*dx+innerFold*1.6);
    fold[i+2]=.001*(radial*z/66+2.4*biceps*gate*cloth+hingeDepth(armWeight,foreWeight,out[2]));
  }
  bakeCorrection(g,base);
  easeShoulder(g,bones);
  for(let i=0;i<fields.length;i++)appendShape(g,fields[i],shapeNames[i]);
}

// Apply the same rest profile to the elbow covers, terminal bands and seams.
// Avoid modifying the archive's backing store or unrelated loose objects.
export function conformArmGear(g,bones,entry){
  const j=g.attributes.skinIndex,w=g.attributes.skinWeight,p=g.attributes.position.array;
  const armIds=bones.map(n=>upper.test(n.name));
  const omit=new Uint8Array(p.length/3);
  for(const {name,start,count} of g.userData.parts||[]){
    if(/^(Cuff|Arm)\.|reflective-arm-bands|watch/i.test(name)){
      for(let k=start;k<start+count;k++)omit[g.index.array[k]]=1;
    }
  }
  let delta;const out=zero6.slice();
  for(let i=0;i<p.length;i+=3){
    const q=i/3;
    if(omit[q])continue;
    let amount=0;
    for(let k=0;k<4;k++)if(armIds[j.getComponent(q,k)])amount+=w.getComponent(q,k);
    if(amount<.001)continue;
    const sign=p[i]<0?-1:1,x=Math.abs(p[i])*1000,y=p[i+1]*1000,z=p[i+2]*1000;
    profile(x,y,z,entry.sex==='女',true,out);
    if(out[5]<=0)continue;
    delta??=new Float32Array(p.length);
    delta[i]=sign*(out[0]-x)*.001*amount;delta[i+1]=(out[1]-y)*.001*amount;
    delta[i+2]=(out[2]-z)*.001*amount;
  }
  if(delta){
    g.setAttribute('position',g.attributes.position.clone());
    g.setAttribute('normal',g.attributes.normal.clone());
    bakeCorrection(g,delta);
  }
}

// A shallow, connected palm contour replaces the separate rigid ovoid.
// No finger length or trigger contact is changed.
export function shapePalm(g,palm){
  const p=g.attributes.position.array,delta=new Float32Array(p.length);
  const fields=[new Float32Array(p.length),new Float32Array(p.length)];
  for(let i=0;i<p.length;i+=3){
    const sign=p[i]<0?-1:1,x=Math.abs(p[i])*1000,y=p[i+1]*1000,z=p[i+2]*1000;
    const s=(x-193)*cs+(y-1461)*sn,t=(x-193)*sn-(y-1461)*cs-547;
    const inside=ease(0,-17,s),pad=bell(t,40,23)*bell(z,24,16)*inside*palm[i/3];
    const web=bell(t,35,28)*bell(z,38,12)*inside*palm[i/3];
    const side=-(pad*3.4+web*1.07);
    delta[i]=sign*cs*side*.001;
    delta[i+1]=sn*side*.001;
    delta[i+2]=web*.0024;
    const contact=fields[sign<0?0:1];
    const seat=bell(t,1,21)*ease(10,26,-s),compression=pad*2.86+seat*1.75;
    contact[i]=sign*cs*compression*.001;
    contact[i+1]=sn*compression*.001;
    contact[i+2]=-web*.0013;
  }
  bakeCorrection(g,delta);
  appendShape(g,fields[0],'PalmGrip_R');appendShape(g,fields[1],'PalmGrip_L');
}

const origin=new Vector3(),humerus=new Vector3(),radius=new Vector3(),probe=new Vector3();
const armRotation=new Quaternion(),foreRotation=new Quaternion();
function sampleArm(rig,side,out,i){
  const b=rig.bones,clav=b['Clavicle'+side],arm=b['UpperArm'+side],fore=b['Forearm'+side];
  const hand=b['Hand'+side];
  origin.copy(arm.position).applyQuaternion(clav.quaternion).add(clav.position);
  armRotation.multiplyQuaternions(clav.quaternion,arm.quaternion);
  foreRotation.multiplyQuaternions(armRotation,fore.quaternion);
  humerus.copy(fore.position).applyQuaternion(armRotation);
  radius.copy(hand.position).applyQuaternion(foreRotation);
  const female=rig.entry.sex==='女',width=female?.164:.178;
  let press=0;
  // Work in the thorax frame. Follow the moving clavicle and three stations
  // along the upper arm rather than inferring compression from the clip name.
  for(let station=.406;station<.88;station+=.228){
    probe.copy(origin).addScaledVector(humerus,station);
    const rx=width-.018*ease(.12,-.082,probe.y);
    const rz=.143+.018*ease(.07,.184,probe.y);
    const norm=Math.hypot(probe.x/rx,probe.z/rz);
    const clear=(norm-1)*.158-(female?.052:.063);
    const overlap=ease(.034,-.022,clear)*ease(.301,.19,probe.y)*ease(-.18,-.08,probe.y);
    press=Math.max(press,overlap);
  }
  const angle=humerus.angleTo(radius);
  const mid=b['Middle1'+side],ring=b['Ring1'+side];
  const grip=ease(.06,.61,Math.max(Math.sqrt(Math.max(0,1-mid.quaternion.w**2)),
    Math.sqrt(Math.max(0,1-ring.quaternion.w**2))));
  const twist=Math.abs(b['SleeveTwist'+side].quaternion.w);
  out[i]=press;
  out[2+i]=Math.min(1,.58*(1/Math.max(.34,Math.cos(angle*.5))-1));
  out[4+i]=Math.max(0,.97*(1/Math.max(.5,twist)-1));
  out[6+i]=grip;
}
const values=new Float32Array(8);
export function driveVolume(rig,meshes){
  if(!meshes.length)return;
  sampleArm(rig,'R',values,0);
  sampleArm(rig,'L',values,1);
  for(const mesh of meshes){
    const a=mesh.morphTargetInfluences;
    if(mesh.name==='Gloves'){a[0]=values[6];a[1]=values[7];}
    else if(mesh.name.startsWith('V4Kit_')){
      const dict=mesh.morphTargetDictionary;
      for(let k=2;k<=5;k++)if(dict[shapeNames[k]]!==undefined)a[dict[shapeNames[k]]]=values[k];
    }else for(let k=0;k<6;k++)a[k+2]=values[k];
  }
}

export function shapeSoftGear(g,bones){
  const {position:p,skinWeight:w,skinIndex:j}=g.attributes;
  const twistIds=bones.map(n=>n.name.startsWith('SleeveTwist'));
  const foreIds=bones.map(n=>n.name.startsWith('Forearm'));
  const upperIds=bones.map(n=>n.name.startsWith('UpperArm'));
  let fields,hinge;
  for(let i=0;i<p.count;i++){
    let twist=0,fore=0,arm=0;
    for(let c=0;c<4;c++){
      const id=j.getComponent(i,c);
      if(twistIds[id])twist+=w.getComponent(i,c);
      if(foreIds[id])fore+=w.getComponent(i,c);
      if(upperIds[id])arm+=w.getComponent(i,c);
    }
    const side=p.getX(i)<0?-1:1;
    if(fore>.001&&arm>.001){
      hinge??=[new Float32Array(p.count*3),new Float32Array(p.count*3)];
      hinge[side<0?0:1][i*3+2]=hingeDepth(arm,fore,p.getZ(i));
    }
    if(twist<=.00001||fore<=.00001)continue;
    const s=(Math.abs(p.getX(i))-.193)*cs+(p.getY(i)-1.461)*sn;
    const gain=1/Math.sqrt(Math.max(.25,1-3*twist*fore))-1;
    fields??=[new Float32Array(p.count*3),new Float32Array(p.count*3)];
    const field=fields[side<0?0:1];
    field[i*3]=side*cs*s*gain;field[i*3+1]=sn*s*gain;field[i*3+2]=p.getZ(i)*gain;
  }
  if(hinge)for(let k=0;k<2;k++)appendShape(g,hinge[k],shapeNames[k+2]);
  if(fields)for(let k=0;k<2;k++)appendShape(g,fields[k],shapeNames[k+4]);
}
