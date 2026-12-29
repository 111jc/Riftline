import * as T from 'three';
import {applyPrint} from './shared-print.js';
import {shorten} from './shared-arm.js';
import {tailorGloves,gloveFinish,gloveShell} from './shared-glove.js';
import {shapeSleeve,shapePalm,conformArmGear} from './shared-volume.js';

// Calibrated linear-light midtones of the original M01 vertex dye. Preserve its
// baked crevice shadows, stitches and wear while changing the underlying dye.
const ref={Jacket:.061,Yoke:.061,Sleeves:.060,Belt:.082,Gloves:.034,ChestRig:.229,Pack:.226,
  Straps:.194,Trousers:.092,Pockets:.096,Kneepads:.034,Boots:.067,Helmet:.05,Balaclava:.013,
  Comms:.034,Goggles:.013,GogglesLens:.004};
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=(lo,hi,x)=>{const t=clamp((x-lo)/(hi-lo));return t*t*(3-2*t);};
const flare=(at,width,v)=>Math.exp(-(((v-at)/width)**2));
const dyes=new Map();
function dye(c){let q=dyes.get(c);if(!q){q=new T.Color(c);dyes.set(c,q);}return q;}

// Same skeleton and feet. Alter only the tailoring around the joint centres.
// In particular never scale the actor, hands, eye height or collision capsule.
function fit(k,name,geo){
  if(!k.female)return;
  const top=name==='Yoke'||name==='Sleeves',torso=top||name==='Jacket'||name==='Belt';
  const leg=['Pockets','Trousers','Kneepads'].includes(name);
  if(!torso&&!leg)return;
  const p=geo.attributes.position;
  const light=['OP04','OP10','OP12'].includes(k.id);
  for(let i=0;i<p.count;i++){
    const xx=p.getX(i)*1000,y=p.getY(i)*1000,zz=p.getZ(i)*1000;
    const sign=xx<0?-1:1,x=Math.abs(xx);
    if(torso){
      const u=(x-193)*.61566-(y-1461)*.78801,r=(x-193)*.78801+(y-1461)*.61566;
      const arm=top?ease(176,256,x)*ease(-22,110,u)*ease(538,480,u):0;
      const cap=top?ease(-93,22,u)*ease(217,106,u)*ease(123,200,x):0;
      const shape=k.id==='OP10'?1.15:light?.97:.78;
      const summer=k.id==='OP10'?ease(-50,35,u)*ease(166,119,u)*ease(135,202,x):0;
      const taper=(light?.199:.139)*arm+.052*summer+.124*shape*cap;
      const waist=flare(1128,155,y);
      const jacket=(light?.109:.079)*waist*ease(225,158,x);
      const c=top?.055*flare(1345,100,y)*ease(10,82,zz)*ease(193,80,x):0;
      const dx=x*jacket+.78801*r*taper+14*cap*shape+5*summer;
      const dy=.61566*r*taper+3*cap*shape+6*summer;
      p.setXYZ(i,sign*(x-dx)*.001,(y-dy)*.001,zz*(1-jacket+c-taper)*.001);
    }else if(leg){
      const t=ease(250,410,y)*ease(1000,800,y);
      const center=y<555?143+(555-y)*.0577:143-(y-555)*.105;
      const gaiter=k.id==='OP02'?.113*ease(228,260,y)*ease(400,359,y):0;
      const change=(light?.177:.123)*t+gaiter;
      const tuck=k.id==='OP02'?(ease(845,927,y)*ease(1070,1034,y))*.132:0;
      const hip=.025*flare(931,83,y)-tuck;
      const waist=.045*ease(970,1070,y);
      const calf=(x-center)*change*ease(10,88,x);
      const offset=25*ease(104,555,y)*ease(965,555,y);
      p.setXYZ(i,sign*(x*(1+hip-waist)-calf)*.001,y*.001,((zz-offset)*(1-change+hip-waist-tuck*.54*ease(0,-115,zz))+offset)*.001);
    }
  }
}
function recolor(k,name,g){
  const shade=ref[name],d=k.colors,id=k.id;
  if(!shade||!Number.isInteger(d[name]))return;
  const {color:c,position:p}=g.attributes;
  const cloth=name==='Yoke'||name==='Sleeves',foot=name==='Boots';
  const main=dye(d[name]),sleeve=dye(d.Sleeves);
  let lens=null;
  if(foot){
    const laces={OP02:0xe17b3f,OP04:0x686765,OP06:0xeeece3,OP09:0xb59b6a,OP10:0x46aab9,OP11:0xa58d6a,OP12:0x756288};
    lens=laces[id]?dye(laces[id]):null;
  }
  for(let i=0;i<c.count;i++){
    const x=Math.abs(p.getX(i))*1000,y=p.getY(i)*1000,z=p.getZ(i)*1000;
    const r=c.getX(i),v=c.getY(i),b=c.getZ(i);
    const y0=.213*r+.715*v+.072*b;
    let gain=Math.min(2.12,Math.max(.15,y0/shade));
    let pigment=main;
    if(cloth){
      const u=(x-193)*.61566-(y-1461)*.78801;
      const s=(x-193)*.78801+(y-1461)*.61566;
      const arm=x>191&&s> -115&&u>5;
      if(arm){
        pigment=sleeve;
        if(id==='OP08'&&(s< -18||u>423))pigment=dye(d.Yoke);
        if(id==='OP01'&&Math.abs(u-296)<68&&z< -24)gain*=.61;
        if(id==='OP04'&&u>413)gain*=.62;
      }
      if(id==='OP10'&&arm)gain=.45+.55*gain;
      if(id==='OP08'&&y>1500&&x<115) pigment=dye(0x473936);
      if(id==='OP02'&&name==='Jacket')pigment=dye(d.Jacket);
      // The M01 identification patch is replaced by each mission's insignia.
      if(name==='Sleeves'&&r>v*1.7&&r>b*2.2)gain=.94;
      gain=.18+.82*gain;
    }else if(foot){
      if(y<41){
        pigment=dye(id==='OP08'?(y<13?0x694627:0xb78038):y<16?0x222127:(id==='OP04'||id==='OP10'||id==='OP11'||id==='OP12')?0xc5c0b3:0x363535);
        gain=.61+.36*Math.min(gain,1.45);
      }else if(lens&&r>b*1.51&&z>39&&Math.abs(x-169)<38){
        pigment=lens;gain=.75+.23*gain;
      }else if(id==='OP06'&&y>179)pigment=dye(d.accent);
      else if(id==='OP02'&&y>123)pigment=dye(d.Yoke);
      else if(id==='OP12'&&Math.abs(x-169)>40&&y>72&&y<144) pigment=dye(d.accent);
      else if(id==='OP08'&&z>156) pigment=dye(0x302e2a);
    }else if(name==='Trousers'){
      // Removed kit used to darken the underlying trousers. Recover the
      // illuminated folds only inside the retired attachment footprint.
      const left=p.getX(i)>0;
      const uncovered=k.visibility.Pockets===false||
          (id==='OP01'&&!left)||(left&&(id==='OP08'||id==='OP10'));
      const side=uncovered?ease(684,737,y)*ease(945,899,y)*ease(94,150,x)*ease(-75,-16,z):0;
      const rear=(k.visibility.Pockets===false||id==='OP02'||id==='OP12')?ease(855,941,y)*ease(-59,-115,z):0;
      const front=k.visibility.Kneepads===false?ease(390,485,y)*ease(705,634,y)*ease(-8,39,z):0;
      const lift=Math.max(side,rear,front);
      if(lift){
        const soft=.83+.105*Math.sin(y*.136+z*.027)+.078*Math.sin(x*.22+z*.053+y*.07);
        gain+=lift*Math.max(0,soft-gain)*.94;
      }
      if(id==='OP11')gain=(gain*.72+.19)*(1+.22*flare(569,104,y)*ease(30,103,z));
      if(id==='OP06'&&y<324)pigment=dye(0x37506f);
    }
    c.setXYZ(i,Math.min(1,pigment.r*gain),Math.min(1,pigment.g*gain),Math.min(1,pigment.b*gain));
  }
}
// Prune the unused vertices together with their bend offsets; bounds and
// CPU contact queries must describe the visible fabric after a sleeve cut.
function compact(g){
  const remap=new Int32Array(g.attributes.position.count).fill(-1);
  const ids=g.index.array;
  let count=0;
  for(let i=0;i<ids.length;i++){
    const old=ids[i];
    if(remap[old]===-1)remap[old]=count++;
    ids[i]=remap[old];
  }
  for(const a of [...Object.values(g.attributes),...Object.values(g.morphAttributes).flat()]){
    const src=a.array,n=a.itemSize,buffer=new src.constructor(count*n);
    for(let i=0;i<remap.length;i++){
      const j=remap[i];
      if(j<0)continue;
      for(let c=0;c<n;c++)buffer[n*j+c]=src[n*i+c];
    }
    a.array=buffer;a.count=count;
  }
  g.boundingBox=null;g.boundingSphere=null;
}
function trimPockets(g,side){
  const p=g.attributes.position,indices=g.index.array,out=[];
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    const rear=p.getZ(a)+p.getZ(b)+p.getZ(c)<-.24;
    if(side?(!rear&&side*p.getX(a)>0):rear)continue;
    out.push(a,b,c);
  }
  g.setIndex(out);
}
export function factoryArms(entry,body,result){
  for(const name of ['Yoke','Sleeves','Gloves','ArmorArms']){
    const mesh=body.getObjectByName(name);
    if(!mesh?.isSkinnedMesh)continue;
    const geometry=mesh.geometry.clone();
    if(name==='Gloves'){
      const palm=gloveShell(geometry,mesh,'anatomical');
      shapePalm(geometry,palm);compact(geometry);
    }else if(name==='ArmorArms')conformArmGear(geometry,mesh.skeleton.bones,entry);
    else shapeSleeve(geometry,mesh.skeleton.bones,entry);
    result.set(name,{geometry,visible:true});
  }
}
export function tailorBody(k,body){
  const result=new Map();
  for(const mesh of body.children){
    const name=mesh.name;
    if(!mesh.isSkinnedMesh||!ref[name])continue;
    const visible=k.visibility[name]??true;
    if(!visible){result.set(name,{visible:false});continue;}
    const geometry=mesh.geometry.clone();
    fit(k,name,geometry);
    const index=geometry.index;
    if(name==='Gloves'){
      const style=k.colors.fingerless?'exposed':k.id==='OP10'?'medical':'anatomical';
      const palm=gloveShell(geometry,mesh,style);
      tailorGloves(k,geometry,mesh);
      if(k.lod!=='original')shapePalm(geometry,palm);
    }else recolor(k,name,geometry);
    if(name==='Pockets'&&['OP01','OP02','OP08','OP10','OP12'].includes(k.id))trimPockets(geometry,k.id==='OP01'?-1:k.id==='OP02'||k.id==='OP12'?0:1);
    if(name==='Yoke'||name==='Sleeves')shorten(k,name,geometry);
    if(index!==geometry.index)compact(geometry);
    if(k.entry&&k.lod!=='original'&&(name==='Yoke'||name==='Sleeves'))shapeSleeve(geometry,mesh.skeleton.bones,k.entry);
    const material=name==='Gloves'?gloveFinish(k,mesh.material):applyPrint(k,name,mesh.material);
    result.set(name,{geometry,material,visible});
  }
  return result;
}
