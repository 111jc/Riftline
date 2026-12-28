import {
  Vector3, Object3D, Color, InstancedMesh, DynamicDrawUsage, CanvasTexture,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Texture,
  SRGBColorSpace, BufferGeometry, Float32BufferAttribute, Matrix4, DoubleSide
} from 'three';
import {clamp,randomSequence,TAU} from './field-mesh.js';
import {damageEngine} from './field-damage.js';
import {contains} from './field-cuts.js';
import {fractureMaterial} from './field-cut-mesh.js';

function markTexture(burn) {
  if(typeof document==='undefined')return new Texture();
  const canvas=document.createElement('canvas'),rng=randomSequence(432);
  const size=burn?256:128,r=size/2;
  canvas.width=canvas.height=size;
  const c=canvas.getContext('2d'); c.translate(r,r);
  function stain(k,alpha) {
    const grad=c.createRadialGradient(0,0,0,0,0,r*k);
    grad.addColorStop(0,'rgba(22,14,10,'+alpha+')');
    grad.addColorStop(.55,'rgba(37,24,20,'+(alpha*.64)+')');
    grad.addColorStop(1,'rgba(43,29,24,0)');
    c.fillStyle=grad;c.fillRect(-r,-r,size,size);
  }
  function spall(k,color) {
    c.beginPath();
    for(let i=0;i<19;i++){
      const a=i/19*TAU,s=r*k*(.68+rng()*.44);
      c.lineTo(Math.cos(a)*s,Math.sin(a)*s);
    }
    c.closePath();c.fillStyle=color;c.fill();
  }
  if(burn) {
    stain(.96,.86);
    for(let i=0;i<89;i++) {
      const a=rng()*TAU,d=rng()*r*.71;
      c.save();c.translate(Math.cos(a)*d,Math.sin(a)*d);stain(.1+rng()*.32,.3);c.restore();
    }
    for(let i=0;i<80;i++){
      c.save();c.rotate(rng()*TAU);
      c.fillStyle='rgba(25,19,14,.23)';c.fillRect(0,-2,10+rng()*112,1+rng()*3);c.restore();
    }
  }else{
    stain(.72,.82);
    for(let i=0;i<10;i++){
      c.save();c.rotate(TAU*rng());c.strokeStyle='rgba(28,25,24,.82)';c.lineWidth=1+rng()*2;
      c.beginPath();c.moveTo(0,0);c.lineTo(18,1);c.lineTo(21+rng()*11,rng()*10);c.lineTo(25+rng()*37,rng()*17-3);c.stroke();c.restore();
    }
    spall(.45,'rgba(76,69,59,.93)');spall(.34,'#aa9d89');spall(.275,'#494238');spall(.215,'#181614');spall(.12,'#0b0908');
    for(let j=0;j<68;j++){
      const a=rng()*TAU,l=r*(.29+rng()*.49);
      c.fillStyle=rng()<.5?'rgba(28,23,21,.8)':'rgba(174,166,151,.65)';
      c.fillRect(Math.cos(a)*l,Math.sin(a)*l,1+rng()*4,1+rng()*3);
    }
  }
  const texture=new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;return texture;
}
function marks(root,burn,rng) {
  const capacity=burn?22:210;
  const material=new MeshBasicMaterial({map:markTexture(burn),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3});
  const mesh=new InstancedMesh(new PlaneGeometry(1,1),material,capacity);
  mesh.count=0;mesh.instanceMatrix.setUsage(DynamicDrawUsage);mesh.frustumCulled=false;
  mesh.renderOrder=burn?1:2;mesh.name=burn?'Blast debris shadows':'Impact chips';root.add(mesh);
  const dummy=new Object3D(),zero=new Object3D();
  zero.scale.setScalar(0);zero.updateMatrix();
  const owners=new Array(capacity).fill(null);
  const anchors=Array.from({length:capacity},()=>new Vector3()),color=new Color();
  mesh.setColorAt(0,color);mesh.instanceColor.setUsage(DynamicDrawUsage);
  const up=new Vector3(0,0,1);
  let current=0;
  function stamp(p,normal,size,box=null,kind=null){
    const i=current++%capacity;
    owners[i]=box;anchors[i].copy(p);
    const wood=kind==='wood',metal=kind==='thinMetal'||kind==='metal';
    const angle=rng(),stretch=.88+rng()*.23;
    dummy.position.copy(p).addScaledVector(normal,burn?.009:.0036);
    dummy.quaternion.setFromUnitVectors(up,normal);dummy.rotateZ(wood?(angle-.5)*.39:angle*TAU);
    dummy.scale.set(size*(wood?1.48:1),size*stretch*(wood?.67:1),1);
    color.setHex(wood?0xd2ab7d:metal?0xccdae7:0xffffff);
    if(metal)color.multiplyScalar(1.54);
    mesh.setColorAt(i,color);mesh.instanceColor.needsUpdate=true;
    dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
    mesh.count=Math.min(capacity,current);mesh.instanceMatrix.needsUpdate=true;
  }
  function cull() {
    for(let i=0;i<mesh.count;i++)if(owners[i]?.dead||owners[i]?.cuts?.some(c=>contains(c,anchors[i]))){
      owners[i]=null;mesh.setMatrixAt(i,zero.matrix);mesh.instanceMatrix.needsUpdate=true;
    }
  }
  return {stamp,cull};
}
// A chipped three-ring wedge. Duplicating the corners preserves the flat
// break planes, varied aggregate orientation and darkness at fractured tips.
function chunkGeometry(){
  const g=new BufferGeometry(),pos=[],colors=[],uv=[];
  const random=randomSequence(3986);
  const ring=(rise,w,h,off)=>Array.from({length:6},(_,j)=>{
    const angle=(j+off+random()*.26)*TAU/6;
    return [Math.cos(angle)*w*(.76+random()*.39)+rise*.19,rise+random()*.32-.16,Math.sin(angle)*h*(.74+random()*.34)-rise*.125];
  });
  const a=ring(-.69,.71,.87,.09),b=ring(-.09,1.14,1.21,-.12),c=ring(.62,.83,.64,.08);
  function tri(v0,v1,v2,i,j){
    const tint=.48+random()*.62;
    for(const v of [v0,v1,v2]){
      pos.push(...v);uv.push(v[i]*.28+.34,v[j]*.32+.45);colors.push(tint,tint,tint);
    }
  }
  for(let i=0;i<6;i++){
    const j=(i+1)%6;
    tri(a[i],a[j],[.13,-.827,.06],0,2);tri(c[j],c[i],[-.11,.84,-.08],0,2);
    for(const [lo,hi] of [[a,b],[b,c]]){
      const u=i%3===1?0:2;
      tri(lo[i],hi[i],lo[j],u,1);tri(lo[j],hi[i],hi[j],u,1);
    }
  }
  g.setAttribute('position',new Float32BufferAttribute(pos,3));
  g.setAttribute('color',new Float32BufferAttribute(colors,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.computeVertexNormals();return g;
}
function fragments(root,physics,rng,atlas,grit) {
  const cap=200;
  const g=chunkGeometry();
  const p=g.attributes.position;
  const mesh=new InstancedMesh(g,fractureMaterial(grit),cap);
  mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.count=0;mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.name='Fracture fragments';root.add(mesh);
  const patch=new PlaneGeometry(1,1).rotateX(-Math.PI*.5);
  const uv=patch.attributes.uv,[left,low,right,high]=atlas.rects.contact;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)>0?right:left,uv.getY(i)>0?high:low);
  const shadow=new InstancedMesh(patch,new MeshBasicMaterial({map:atlas.texture,transparent:true,opacity:.69,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}),cap);
  shadow.name='Fragment contact shadows';shadow.count=0;shadow.frustumCulled=false;shadow.renderOrder=1;
  shadow.instanceMatrix.setUsage(DynamicDrawUsage);root.add(shadow);
  const shade=new Object3D(),hide=new Matrix4().makeScale(0,0,0);
  const chunks=Array.from({length:cap},()=>({o:new Object3D(),v:new Vector3(),spin:new Vector3(),age:-1}));
  const color=new Color();
  let cursor=0,lastSupport=-1;
  function spawn(b,normal,power,falling,chip=false) {
    const w=b.x1-b.x0,h=b.y1-b.y0,d=b.z1-b.z0;
    const wood=b.kind==='wood',glass=b.kind==='glass',metal=b.kind==='metal';
    const amount=chip?3:glass?6:wood?5:falling?3:6;
    for(let j=0;j<amount;j++){
      const i=cursor++%cap,c=chunks[i],o=c.o;
      c.age=0;c.rest=null;
      o.position.set(b.x0+w*(.27+rng()*.46),b.y0+h*(.25+rng()*.49),b.z0+d*(.25+rng()*.5));
      const s=chip?.096+rng()*.181:glass?.045+rng()*.07:falling?.084+rng()*.26:.046+rng()**1.8*.216;
      o.scale.set(Math.min(w*.61,.68)*s*1.7,Math.min(h*.54,.76)*s*1.9,Math.min(d*.58,.7)*s*1.75);
      if(wood){o.scale.z*=.28;o.scale.x*=1.29;}
      if(metal){o.scale.y*=.216;o.scale.z*=.81;}
      if(glass)o.scale.y*=.44;
      if(!wood&&!glass&&!metal){
        o.scale.x*=.58+rng()*.64;o.scale.y*=.52+rng()*.54;o.scale.z*=.64+rng()*.77;
        o.scale.clampScalar(chip?.0018:Math.min(s*.46,.083),.28);
      }
      o.rotation.set(rng()*TAU,rng()*TAU,rng()*TAU);
      const force=chip?clamp(power*.013,1.12,3.36):falling?.5:clamp(power*.027,1.6,6.5);
      c.v.set((rng()-.5)*force*2,falling?-.1:1+rng()*force,(rng()-.5)*force*2);
      c.v.addScaledVector(normal,force*(.36+rng()*.96));
      c.spin.set(rng()*14-7,rng()*17-8,rng()*14-7);
      color.set(wood?0xa47751:metal?0x696960:glass?0x9cb8c2:0x9d907e);
      color.multiplyScalar(.52+rng()*.68);
      mesh.setColorAt(i,color);
      o.updateMatrix();mesh.setMatrixAt(i,o.matrix);
      shadow.setMatrixAt(i,hide);
    }
    mesh.count=Math.min(cap,cursor);
    shadow.count=mesh.count;shadow.instanceMatrix.needsUpdate=true;
    mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
  }
  function update(dt,revision){
    const checkSupports=lastSupport!==revision;
    lastSupport=revision;
    let dirty=false;
    for(let i=0;i<mesh.count;i++){
      const c=chunks[i];
      const {o,v,spin}=c;
      if(c.age<0){
        if(!checkSupports||!c.rest||c.rest<.06)continue;
        const supporting=physics.floor(o.position.x,o.position.z,c.rest+.01,.015);
        if(supporting>c.rest-.029)continue;
        c.age=0;c.rest=null;v.set(0,-.15,0);
        shadow.setMatrixAt(i,hide);shadow.instanceMatrix.needsUpdate=true;
      }
      const old=o.position.y;
      c.age+=dt;v.y-=15.3*dt;
      o.position.addScaledVector(v,dt);
      o.rotation.x+=spin.x*dt;o.rotation.y+=spin.y*dt;o.rotation.z+=spin.z*dt;
      const r=Math.min(o.scale.x,o.scale.y,o.scale.z)*.76;
      const level=physics.floor(o.position.x,o.position.z,old+.01,.015);
      const y=level+r;
      if(o.position.y<=y) {
        o.position.y=y;
        if(v.y<0)v.y*=-.24;
        v.x*=.62;v.z*=.62;spin.multiplyScalar(.38);
        if(Math.abs(v.y)<.19&&v.lengthSq()<.49||c.age>3.3){
          // Rest on the widest facet. Use its actual lowest corner to avoid
          // floating slivers and paper-thin boards embedded in the floor.
          c.age=-1;c.rest=level;
          const thin=Math.min(o.scale.x,o.scale.y,o.scale.z);
          o.rotation.set(thin===o.scale.z?Math.PI*.5:0,o.rotation.y,thin===o.scale.x?Math.PI*.5:0,'YXZ');
          o.updateMatrix();
          const a=o.matrix.elements;
          let bottom=0;
          for(let k=0;k<p.count;k++)bottom=Math.min(bottom,a[1]*p.getX(k)+a[5]*p.getY(k)+a[9]*p.getZ(k));
          o.position.y=level-bottom*.94;
          shade.position.set(o.position.x,level+.012,o.position.z);
          shade.scale.setScalar(Math.max(o.scale.x,o.scale.y,o.scale.z)*3);
          shade.updateMatrix();shadow.setMatrixAt(i,shade.matrix);shadow.instanceMatrix.needsUpdate=true;
        }
      }
      o.updateMatrix();mesh.setMatrixAt(i,o.matrix);dirty=true;
    }
    if(dirty)mesh.instanceMatrix.needsUpdate=true;
  }
  function spall(p,normal,kind,radius,power){
    const r=.73*radius;
    spawn({x0:p.x-r,x1:p.x+r,y0:p.y-r,y1:p.y+r,z0:p.z-r,z1:p.z+r,kind},normal,power,false,true);
  }
  return {spawn,update,spall};
}

// Ragged spall and exposed steel along the *remaining* side of each breach.
// These are volumetric strips, not front-facing hole decals. Each instance
// is retired when its supporting panel is destroyed by a later shot.
function tornEdges(root,rng) {
  const cap=156,geo=new BufferGeometry(),pos=[],col=[];
  function tri(a,b,c,shade){
    pos.push(...a,...b,...c);
    for(let i=0;i<3;i++)col.push(shade,shade*.875,shade*.712);
  }
  function quad(a,b,c,d,shade){tri(a,b,c,shade);tri(a,c,d,shade*.94);}
  let prev;
  for(let i=0;i<=8;i++){
    const x=i/8-.5;
    const depth=.026+rng()*.076;
    const ring=[
      [x,-.045-rng()*.082,.157],[x,depth,.139],[x,depth+rng()*.072,.078-rng()*.11],
      [x,depth*.85,-.14],[x,-.052-rng()*.053,-.157]
    ];
    if(prev)for(let j=0;j<4;j++)quad(prev[j],ring[j],ring[j+1],prev[j+1],.087+rng()*.21);
    prev=ring;
  }
  for(const x of [-.317,.23]){
    const dx=rng()*.093-.05,len=.196+rng()*.083;
    quad([x-.008,0,.04],[x+.009,0,.04],[x+dx+.011,len,.07],[x+dx-.009,len,.07],.051);
    quad([x,0,.031],[x,0,.049],[x+dx,len,.079],[x+dx,len,.061],.073);
  }
  geo.setAttribute('position',new Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new Float32BufferAttribute(col,3));geo.computeVertexNormals();
  const mesh=new InstancedMesh(geo,new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.95}),cap);
  mesh.frustumCulled=false;mesh.count=0;mesh.receiveShadow=true;mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.name='Exposed masonry and rebar';root.add(mesh);
  const matrix=new Matrix4(),zero=new Matrix4().makeScale(0,0,0);
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),u=new Vector3(),v=new Vector3(),w=new Vector3();
  const owners=Array(cap);
  let cursor=0;
  function expose(piece){
    const {outside,inside,grid,i,j}=piece.fracture;
    const neighbors=[grid[j-1]?.[i],grid[j][i+1],grid[j+1]?.[i],grid[j][i-1]];
    for(let k=0;k<4;k++){
      const owner=neighbors[k];
      if(!owner||owner.dead||owner.cuts||owner.kind!=='concrete')continue;
      a.fromArray(outside[k]);b.fromArray(outside[(k+1)%4]);c.fromArray(inside[k]);
      u.subVectors(b,a);w.subVectors(a,c).normalize();v.crossVectors(w,u).normalize().multiplyScalar(.59+rng()*.63);
      matrix.makeBasis(u,v,w);
      c.add(b).multiplyScalar(.5);matrix.setPosition(c);
      const index=cursor++%cap;
      owners[index]=owner;mesh.setMatrixAt(index,matrix);
      mesh.count=Math.min(cap,cursor);mesh.instanceMatrix.needsUpdate=true;
    }
  }
  function cull(){
    for(let i=0;i<mesh.count;i++)if(owners[i]?.dead||owners[i]?.cuts){
      owners[i]=null;mesh.setMatrixAt(i,zero);mesh.instanceMatrix.needsUpdate=true;
    }
  }
  return {expose,cull};
}

export function createDestruction(root,physics,fx,atlas,grit) {
  const rng=randomSequence(66723);
  return damageEngine(root,physics,fx,{
    chips:marks(root,false,rng),burns:marks(root,true,rng),
    debris:fragments(root,physics,rng,atlas,grit),edges:tornEdges(root,rng),grit
  });
}

