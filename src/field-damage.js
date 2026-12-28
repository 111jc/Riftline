import {Vector3} from 'three';
import {removeGeometry} from './field-mesh.js';
import {
  classify,cuttable,clampN,component,minKey,maxKey,majorAxis,wallAxis,planeAxes,
  inset,prepareCut,contains,lossRatio
} from './field-cuts.js';
import {makeCutMesh} from './field-cut-mesh.js';

// Gameplay units. A centred hit adds impulse at its contact, not to the
// entire building. Frame strength is intentionally separate from puncture.
const values={
  //             local     radius  spread   structural   blast    recoil
  wood:     {pierce:42,    rim:.011,near:.082,bulk:378,    blast:54,  chip:.052},
  thinMetal:{pierce:91,    rim:.009,near:.066,bulk:1470,   blast:89,  chip:.041},
  concrete: {pierce:595,   rim:.028,near:.102,bulk:3570,   blast:136, chip:.079},
  metal:    {pierce:889,   rim:.018,near:.072,bulk:4880,   blast:186, chip:.039},
  glass:    {pierce:7,     rim:.035,near:.119,bulk:11,     blast:13,  chip:.061},
};
const finitePoint=p=>p&&Number.isFinite(p.x+p.y+p.z);
const quant=x=>Math.round(x*1e5)/1e5;
const up=new Vector3(0,1,0),down=new Vector3(0,-.31,0);
const center=(b,i)=>(b[minKey[i]]+b[maxKey[i]])*.5;
const depth=(b,i)=>b[maxKey[i]]-b[minKey[i]];
function axisNormal(i,sign) {
  const p=new Vector3();p[component[i]]=sign;return p;
}
function anchor(b,c){
  const p=new Vector3(),[u,v]=planeAxes(c.axis);
  p[component[u]]=c.cu;p[component[v]]=c.cv;
  p[component[c.axis]]=b[c.sign>0?maxKey[c.axis]:minKey[c.axis]]-c.sign*inset(b,c.axis,c.cv);
  return p;
}
function forceFactor(b,axis) {
  if(classify(b)!=='concrete')return 1;
  return clampN(Math.sqrt(depth(b,axis)/.30),.81,1.49);
}
// A six-metre cargo shell is a single owner, but a hole in its corner
// cannot erase the opposite end. This affects load capacity only. A round
// still has to pierce the same local thickness irrespective of surface area.
function panelScale(b){
  const x=b.x1-b.x0,y=b.y1-b.y0,z=b.z1-b.z0;
  return clampN(Math.sqrt(Math.max(x*y,x*z,y*z)/2.4),1,3.75);
}
function siteBudget(b){
  return Math.min(18,Math.round(9*panelScale(b)));
}
function addSite(b,c){
  const sites=b.sites||(b.sites=[]);
  if(sites.length>=siteBudget(b)){
    // Sacrifice only a superficial mark. A distant shot is never silently
    // converted into a larger, unrelated hole and an old breach never heals.
    let weak=-1;
    for(let i=0;i<sites.length;i++){
      if(sites[i].planes)continue;
      if(weak<0||sites[i].energy<sites[weak].energy)weak=i;
    }
    if(weak<0)return false;
    sites.splice(weak,1);
  }
  sites.push(c);return true;
}
function nearest(b,axis,sign,u,v,reach,blast=false){
  let best=null,distance=Infinity;
  for(const c of b.sites||[]){
    if(c.axis!==axis||c.sign!==sign||c.ghost||!!c.blast!==blast)continue;
    const d=Math.hypot(c.cu-u,c.cv-v);
    // Nearby blasts overlap physically. Do not silently move a new charge
    // to a large, older opening a metre away.
    const r=blast?reach:Math.max(reach,c.radius*1.39);
    if(d>r||d>=distance)continue;
    best=c;distance=d;
  }
  return best;
}
function serialize(c){
  const flags=(c.open?1:0)|(c.blast?2:0)|(c.ghost?4:0)|(c.heavy?8:0);
  return [c.axis+(c.sign<0?3:0),quant(c.cu),quant(c.cv),quant(c.du),quant(c.dv),
    quant(c.energy),quant(c.radius),quant(c.depth),c.seed>>>0,flags,c.hits|0];
}
function unpack(b,a) {
  if(!Array.isArray(a)||a.length!==11||!a.every(Number.isFinite))return null;
  const [normal,cu,cv,du,dv,energy,radius,d,seed,flags,hits]=a;
  if(!Number.isInteger(normal)||normal<0||normal>5||!Number.isInteger(flags)||flags<0||flags>15||
    Math.abs(du)>4||Math.abs(dv)>4||energy<0||energy>2e6||radius<0||radius>18||d<0||d>25||
    hits<0||hits>100000||!Number.isInteger(hits))return null;
  const axis=normal%3,[u,v]=planeAxes(axis),pad=radius*1.9+depth(b,axis)*3+.55;
  if(cu<b[minKey[u]]-pad||cu>b[maxKey[u]]+pad||cv<b[minKey[v]]-pad||cv>b[maxKey[v]]+pad)return null;
  const c={axis,sign:normal<3?1:-1,cu,cv,du,dv,energy,radius,depth:d,seed:seed>>>0,
    open:!!(flags&1),blast:!!(flags&2),ghost:!!(flags&4),heavy:!!(flags&8),hits};
  if(radius>.001&&cuttable(b))prepareCut(c,b);
  return c;
}

export function damageEngine(root,physics,fx,{chips,burns,debris,edges,grit}) {
  const mesh=makeCutMesh(root,grit),dirty=new Set(),supports=new Set(),gaps=[];
  const touched=new Set(),blastCandidates=[];
  let revision=0,closed=false,enabled=true,durability=1,serial=0,total=0;
  let lastSaved=null,saveVersion=-1,edit=0;
  function setDestruction(on=true,scale=1){
    if(on&&typeof on==='object'){scale=on.durability??1;on=on.destruction??on.enabled??true;}
    enabled=on!==false&&on!==0;
    durability=Number.isFinite(+scale)?clampN(+scale,.1,20):1;
  }
  function changed(b){
    touched.add(b);edit++;
  }
  function updateShape(b) {
    const active=b.sites?.filter(c=>!!c.planes)||[];
    b.cuts=active.length?active:null;
    dirty.add(b);
    revision++;
  }
  // Fold multiple impacts in the same simulation step into a single remesh.
  function flush() {
    if(!dirty.size||closed)return;
    for(const b of dirty)mesh.refresh(b);
    dirty.clear();mesh.flush();
    chips.cull();burns.cull();edges.cull();
  }
  function destroy(b,normal,power,collapse=false,silent=false){
    if(!b||b.dead||!b.maxHp)return;
    if(b.cuts)dirty.add(b);
    b.cuts=null;b.sites=null;
    b.dead=true;b.hp=0;revision++;changed(b);
    removeGeometry(b);
    if(b.fracture)gaps.push(b);
    if(!silent&&total<62)debris.spawn(b,normal,power,collapse);
    if(!silent&&total<12)fx(new Vector3(center(b,0),center(b,1),center(b,2)),normal,b.kind,collapse?4:b.kind==='glass'?10:7);
    total++;
    if(b.group&&!collapse&&!silent)supports.add(b.group);
    if(!silent&&b.above)destroy(b.above,down,power,true);
  }
  function settle(){
    if(!total)return;
    // An intact lintel can bridge a modest width. Remove severed strips
    // bottom-up, then their roof loads and rooftop accessories.
    for(const group of supports){
      // A raised deck can carry a wall which in turn carries a roof.
      // Recheck only groups that shed a load in the previous iteration.
      let previous;
      do {
        previous=total;
        checkFrame(group);
      }while(total!==previous);
    }
    supports.clear();chips.cull();burns.cull();edges.cull();
    for(const b of gaps)edges.expose(b);
    gaps.length=0;
  }
  function checkFrame(group){
      for(const rows of group.walls){
        for(let j=1;j<rows.length;j++){
          const row=rows[j],below=rows[j-1];
          for(let i=0;i<row.length;i++){
            const b=row[i];if(!b||b.dead)continue;
            let held=false;
            for(let step=-1;step<=1;step+=2) {
              for(let k=0;k<=3;k++){
                const q=i+step*k;
                if(!row[q]||row[q].dead)break;
                if(below[q]&&!below[q].dead){held=true;break;}
              }
              if(held)break;
            }
            if(!held)destroy(b,down,30,true);
          }
        }
      }
      for(const slab of group.slabs){
        if(slab.dead||!slab.supports.length)continue;
        let held=0;
        for(const s of slab.supports)if(!s.dead)held++;
        if(held<(slab.minSupport||1))destroy(slab,down,45,true);
      }
  }
  function chip(point,n,material,power,b){
    if(material==='water')return;
    const spec=values[material]||values.concrete;
    const size=spec.chip*clampN(.54+Math.sqrt(power)*.102,.68,2.24);
    chips.stamp(point,n,size,b,material);
  }
  function stampNeighbour(b,c) {
    if(!b.fracture||c.axis!==wallAxis(b))return;
    const {grid,i,j}=b.fracture;
    const size=c.radius*1.54+.164+Math.max(Math.abs(c.du),Math.abs(c.dv))*c.depth;
    const extent=Math.min(3,Math.ceil(size));
    for(let y=j-extent;y<=j+extent;y++)for(let x=i-extent;x<=i+extent;x++){
      const other=grid[y]?.[x];
      if(!other||other===b||other.dead||!other.fracture||classify(other)!==classify(b))continue;
      const u=c.u,v=c.v;
      if(c.cu+size<other[minKey[u]]||c.cu-size>other[maxKey[u]]||
         c.cv+size<other[minKey[v]]||c.cv-size>other[maxKey[v]])continue;
      let shadow=other.sites?.find(q=>q.ghost&&q.seed===c.seed);
      if(!shadow){shadow={};if(!addSite(other,shadow))continue;}
      Object.assign(shadow,c,{ghost:true});prepareCut(shadow,other);
      changed(other);updateShape(other);
      if(c.open&&c.radius>.31&&lossRatio(other,shadow)>.88)destroy(other,axisNormal(c.axis,c.sign),90);
    }
  }
  function perforate(b,c,point,n,power,heavy=false){
    const material=classify(b),rule=values[material]||values.concrete;
    const wasOpen=!!c.open,old=c.radius;
    const threshold=rule.pierce*forceFactor(b,c.axis);
    const fraction=c.energy/threshold;
    if(fraction<1&&(fraction<.19||c.hits===1&&!heavy))return false;
    c.open=fraction>=1||wasOpen;
    c.heavy=!!heavy||c.heavy;
    const progress=Math.min(1,fraction);
    let r=rule.rim*(.52+.86*progress)+Math.sqrt(Math.max(0,fraction-1))*.0082;
    if(heavy){
      const impulse=clampN((power/threshold)**.59,.12,1.26);
      r+=impulse*(wasOpen?.159:.076)*(.59+progress);
      if(wasOpen)r=Math.max(r,old+.051+impulse*.087);
    }else if(wasOpen)r=Math.max(r,old+Math.min(.012,power*.00021));
    c.radius=Math.max(old,clampN(r,.007,heavy?.82:.168));
    c.depth=Math.min(depth(b,c.axis)*.75,
      (material==='thinMetal'?.028:material==='wood'?.058:.124)*progress**1.46+.006);
    prepareCut(c,b);updateShape(b);stampNeighbour(b,c);
    if(!wasOpen&&c.open||heavy&&c.radius-old>.039) {
      debris.spall(point,n,b.kind,clampN(c.radius,.015,.27),power);
      fx(point,n,b.kind,heavy?6:3);
    }
    return c.open&&(c.radius>.22&&lossRatio(b,c)>.874);
  }
  function damage(hit,power,dir,options={}){
    if(closed||!hit||!finitePoint(hit.point)||!finitePoint(hit.normal)||!Number.isFinite(power)||power<=0)return false;
    hit.opened=false;
    if(!enabled)return false;
    const b=hit.box;
    if(b?.dead){hit.opened=true;return false;}
    total=0;
    if(!b?.maxHp){chip(hit.point,hit.normal,hit.kind,power,b);return false;}
    const material=classify(b),rule=values[material]||values.concrete;
    const heavy=options===true||!!options?.heavy;
    const force=Math.min(1e5,power/durability);
    const heading=finitePoint(dir)&&dir.lengthSq()>.001?dir:null;
    const n=heading?hit.normal.clone().addScaledVector(heading,-.34).normalize():hit.normal.clone();
    if(!cuttable(b)){
      chip(hit.point,hit.normal,material,power,b);
      const prop=material==='glass'?1:material==='wood'?.51:material==='metal'?.083:.102;
      const delta=force*(heavy?Math.max(.552,prop):prop);
      b.hp=Math.max(0,b.hp-delta);changed(b);
      if(b.hp<=0){destroy(b,n,power);settle();hit.opened=true;return true;}
      return false;
    }
    const axis=b.fracture&&(!heading||Math.abs(heading[component[wallAxis(b)]])>.15)?wallAxis(b):majorAxis(hit.normal);
    const [u,v]=planeAxes(axis),axisKey=component[axis];
    const dz=heading?.[axisKey]||0;
    const sign=Math.abs(dz)>.0001?(dz<0?1:-1):(hit.normal[axisKey]>=0?1:-1);
    const du=Math.abs(dz)>.001?clampN(heading[component[u]]/dz,-3,3):0;
    const dv=Math.abs(dz)>.001?clampN(heading[component[v]]/dz,-3,3):0;
    const front=b[sign>0?maxKey[axis]:minKey[axis]]-sign*inset(b,axis,hit.point[component[v]]);
    const cu=hit.point[component[u]]+du*(front-hit.point[axisKey]);
    const cv=hit.point[component[v]]+dv*(front-hit.point[axisKey]);
    let site=nearest(b,axis,sign,cu,cv,rule.near);
    if(site?.open&&contains(site,hit.point)&&hit.exit&&contains(site,hit.exit)){
      hit.opened=true;return false;
    }
    const effective=force*(heavy?1.89:1);
    if(!site){
      const next={axis,sign,cu,cv,du,dv,energy:0,radius:0,depth:0,seed:(Math.imul(++serial,2654435761)^b.id)>>>0,hits:0};
      if(addSite(b,next))site=next;
    }
    const chipNormal=axisNormal(axis,sign);
    const stain=site?anchor(b,{axis,sign,cu,cv}):hit.point;
    chip(stain,chipNormal,material,power,b);
    const structure=panelScale(b)*rule.bulk;
    const loss=force/structure*(heavy?4.87:.88);
    const lower=material==='wood'?0:.31;
    b.hp=Math.min(b.hp,Math.max(heavy?0:lower*b.maxHp,b.hp-loss*b.maxHp));
    changed(b);
    let failed=b.hp<=0;
    if(site&&!failed){
      const offset=Math.hypot(cu-site.cu,cv-site.cv);
      const focus=1-.54*clampN(offset/Math.max(rule.near,site.radius*1.5),0,1)**2;
      site.energy=Math.min(1e6,site.energy+effective*focus);site.hits++;
      failed=perforate(b,site,stain,chipNormal,force,heavy);
    }
    if(failed){destroy(b,n,power);settle();hit.opened=true;return true;}
    if(site?.open){
      const exit=hit.exit;
      hit.opened=contains(site,hit.point)&&(!exit||contains(site,exit));
    }
    return false;
  }
  function blast(point,radius,power){
    if(!enabled||closed||!finitePoint(point)||!(radius>0&&power>0)||!Number.isFinite(radius+power))return 0;
    total=0;
    const force=Math.min(1e5,power/durability),seed=Math.imul(++serial,2654435761)>>>0;
    const ground=physics.floor(point.x,point.z,point.y+.08,.03);
    if(point.y-ground<radius*.55&&ground<.05)burns.stamp(new Vector3(point.x,ground,point.z),up,radius*1.09);
    const affected=physics.queryXZ&&radius<22?physics.queryXZ(point.x,point.z,radius,blastCandidates,true):physics.boxes;
    for(const b of affected){
      if(b.dead||!b.maxHp)continue;
      const x=clampN(point.x,b.x0,b.x1)-point.x;
      if(Math.abs(x)>=radius)continue;
      const z=clampN(point.z,b.z0,b.z1)-point.z;
      const y=clampN(point.y,b.y0,b.y1)-point.y;
      const d2=x*x+y*y+z*z;
      if(d2>=radius*radius)continue;
      const strength=force*(1-Math.sqrt(d2)/radius)**1.38;
      if(strength<1)continue;
      const material=classify(b),rule=values[material]||values.concrete;
      const normal=new Vector3(x,y+.23,z).normalize();
      changed(b);
      if(!cuttable(b)){
        b.hp-=strength*(material==='metal'?.89:1.03);
        if(b.hp<=0)destroy(b,normal,strength);
        continue;
      }
      const axis=wallAxis(b),[u,v]=planeAxes(axis),centerAxis=point[component[axis]];
      const sign=centerAxis>=center(b,axis)?1:-1,cu=point[component[u]],cv=point[component[v]];
      const approach=Math.abs(centerAxis-clampN(centerAxis,b[minKey[axis]],b[maxKey[axis]]));
      const weakness=clampN(1-b.hp/b.maxHp,0,.89);
      const cutoff=rule.blast*(1-weakness*.43)*forceFactor(b,axis);
      const extent=radius*(1-(cutoff/force)**.73);
      const shell=Math.max(.64,b.maxHp/106)*panelScale(b);
      const debt=(strength/rule.blast)**1.68*.31/shell;
      b.hp-=debt*b.maxHp;
      if(b.hp<=0){destroy(b,normal,strength);continue;}
      const tangent=Math.hypot(cu-clampN(cu,b[minKey[u]],b[maxKey[u]]),cv-clampN(cv,b[minKey[v]],b[maxKey[v]]));
      const opening=extent>approach?Math.min(16,Math.sqrt(extent*extent-approach*approach)):0;
      if(opening<=.012||tangent>opening*1.18+.13){
        if(strength>cutoff*.36&&tangent<.26){
          const contact=new Vector3(point.x+x,point.y+y,point.z+z);
          burns.stamp(contact,axisNormal(axis,sign),clampN(strength/cutoff,.11,1.01),b);
        }
        continue;
      }
      let site=nearest(b,axis,sign,cu,cv,.24,true);
      if(!site){
        const c={axis,sign,cu,cv,du:0,dv:0,seed,radius:0,energy:0,depth:0,hits:0,blast:true,open:true};
        if(!addSite(b,c))continue;site=c;
      }
      site.hits++;site.energy+=strength;site.radius=Math.max(site.radius,opening);
      prepareCut(site,b);updateShape(b);
      const fraction=lossRatio(b,site);
      if(fraction>.867)destroy(b,normal,strength);
      else b.hp=Math.min(b.hp,b.maxHp*(1-fraction*.79));
    }
    settle();return total;
  }
  function saveDamage(){
    if(saveVersion===edit&&lastSaved)return lastSaved;
    const output=[];
    for(const b of touched){
      if(b.dead)output.push([b.id,0]);
      else if(b.sites?.length)output.push([b.id,b.hp,b.sites.map(serialize)]);
      else output.push([b.id,b.hp]);
    }
    output.sort((a,b)=>a[0]-b[0]);
    saveVersion=edit;lastSaved=output;return output;
  }
  function loadDamage(rows){
    if(closed||!Array.isArray(rows))return false;
    total=0;
    for(const row of rows.slice(0,physics.boxes.length)){
      if(!Array.isArray(row))continue;
      const [index,hp,wounds]=row;
      if(!Number.isInteger(index)||!Number.isFinite(hp))continue;
      const b=physics.boxes[index];
      if(!b?.maxHp||b.dead)continue;
      if(hp<=0){destroy(b,down,0,false,true);continue;}
      b.hp=Math.min(hp,b.maxHp);changed(b);
      if(!Array.isArray(wounds)||!cuttable(b))continue;
      b.sites=[];
      for(const entry of wounds.slice(0,siteBudget(b))){
        const c=unpack(b,entry);if(!c)continue;
        b.sites.push(c);serial++;
        if(!c.planes&&!c.ghost)chip(anchor(b,c),axisNormal(c.axis,c.sign),classify(b),c.energy/Math.max(1,c.hits),b);
      }
      if(b.sites.length)updateShape(b);
    }
    settle();flush();return true;
  }
  return {damage,blast,saveDamage,loadDamage,setDestruction,flush,
    refresh(){flush();mesh.rebuild()},
    update(dt){flush();debris.update(dt,revision)},
    dispose(){closed=true;dirty.clear();touched.clear();mesh.dispose();lastSaved=null;},
    get revision(){return revision;},
    get config(){return {destruction:enabled,durability};}
  };
}

