import {
  Vector3, Object3D, Color, InstancedMesh, DynamicDrawUsage, CanvasTexture,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, BoxGeometry, Texture,
  SRGBColorSpace, BufferGeometry, Float32BufferAttribute, Matrix4, DoubleSide
} from 'three';
import {clamp,randomSequence,removeGeometry,TAU} from './field-mesh.js';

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
  const up=new Vector3(0,0,1);
  let current=0;
  function stamp(p,normal,size,box=null){
    const i=current++%capacity;
    owners[i]=box;
    dummy.position.copy(p).addScaledVector(normal,.006);
    dummy.quaternion.setFromUnitVectors(up,normal);dummy.rotateZ(TAU*rng());
    dummy.scale.set(size,size*(.86+rng()*.27),1);
    dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
    mesh.count=Math.min(capacity,current);mesh.instanceMatrix.needsUpdate=true;
  }
  function cull() {
    for(let i=0;i<mesh.count;i++)if(owners[i]?.dead){
      owners[i]=null;mesh.setMatrixAt(i,zero.matrix);mesh.instanceMatrix.needsUpdate=true;
    }
  }
  return {stamp,cull};
}
function fragments(root,physics,rng,atlas) {
  const cap=200;
  const g=new BoxGeometry(2,2,2);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    p.setXYZ(i,x*(.7+.20*y+.1*z),y*(.76-.16*x)+z*.22,z*(.83+x*.24-y*.17));
  }
  g.computeVertexNormals();
  const mesh=new InstancedMesh(g,new MeshStandardMaterial({roughness:.93,metalness:.055}),cap);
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
  let cursor=0;
  function spawn(b,normal,power,falling) {
    const w=b.x1-b.x0,h=b.y1-b.y0,d=b.z1-b.z0;
    const wood=b.kind==='wood',glass=b.kind==='glass',metal=b.kind==='metal';
    const amount=glass?6:wood?5:falling?2:4;
    for(let j=0;j<amount;j++){
      const i=cursor++%cap,c=chunks[i],o=c.o;
      c.age=0;
      o.position.set(b.x0+w*(.27+rng()*.46),b.y0+h*(.25+rng()*.49),b.z0+d*(.25+rng()*.5));
      const s=glass?.045+rng()*.07:falling?.26+rng()*.25:.1+rng()*.18;
      o.scale.set(Math.min(w*.61,.68)*s*1.7,Math.min(h*.54,.76)*s*1.9,Math.min(d*.58,.7)*s*1.75);
      if(wood)o.scale.z*=.32;
      if(glass)o.scale.y*=.44;
      o.rotation.set(rng()*TAU,rng()*TAU,rng()*TAU);
      const force=falling?.5:clamp(power*.027,1.6,6.5);
      c.v.set((rng()-.5)*force*2,falling?-.1:1+rng()*force,(rng()-.5)*force*2);
      c.v.addScaledVector(normal,force*(.36+rng()*.96));
      c.spin.set(rng()*14-7,rng()*17-8,rng()*14-7);
      color.set(wood?0x8c6546:metal?0x554c40:glass?0x9cb8c2:0x9d907e);
      color.multiplyScalar(.46+rng()*.78);
      mesh.setColorAt(i,color);
      o.updateMatrix();mesh.setMatrixAt(i,o.matrix);
      shadow.setMatrixAt(i,hide);
    }
    mesh.count=Math.min(cap,cursor);
    shadow.count=mesh.count;shadow.instanceMatrix.needsUpdate=true;
    mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
  }
  function update(dt){
    let dirty=false;
    for(let i=0;i<mesh.count;i++){
      const c=chunks[i];if(c.age<0)continue;
      const {o,v,spin}=c;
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
          c.age=-1;
          if(level<.05){
            shade.position.set(o.position.x,level+.013,o.position.z);
            shade.scale.setScalar(Math.max(o.scale.x,o.scale.y,o.scale.z)*3);
            shade.updateMatrix();shadow.setMatrixAt(i,shade.matrix);shadow.instanceMatrix.needsUpdate=true;
          }
        }
      }
      o.updateMatrix();mesh.setMatrixAt(i,o.matrix);dirty=true;
    }
    if(dirty)mesh.instanceMatrix.needsUpdate=true;
  }
  return {spawn,update};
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
      if(!owner||owner.dead||owner.kind!=='concrete')continue;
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
    for(let i=0;i<mesh.count;i++)if(owners[i]?.dead){
      owners[i]=null;mesh.setMatrixAt(i,zero);mesh.instanceMatrix.needsUpdate=true;
    }
  }
  return {expose,cull};
}

export function createDestruction(root,physics,fx,atlas) {
  const rng=randomSequence(66723);
  const chips=marks(root,false,rng),burns=marks(root,true,rng);
  const debris=fragments(root,physics,rng,atlas);
  const edges=tornEdges(root,rng),newGaps=[];
  const dirtyGroups=new Set(),up=new Vector3(0,1,0),down=new Vector3(0,-.3,0);
  let revision=0,total=0;
  function destroy(b,normal,power,fall=false) {
    if(!b||b.dead||!b.maxHp)return;
    b.dead=true;b.hp=0;revision++;
    removeGeometry(b);
    if(b.fracture)newGaps.push(b);
    if(total<76)debris.spawn(b,normal,power,fall);
    if(total<13)fx(new Vector3((b.x0+b.x1)*.5,(b.y0+b.y1)*.5,(b.z0+b.z1)*.5),normal,b.kind,fall?5:b.kind==='glass'?12:8);
    total++;
    if(b.group&&!fall)dirtyGroups.add(b.group);
    if(b.above)destroy(b.above,down,power,true);
  }
  function settle() {
    if(!total)return;
    // A lintel can bridge a short gap; a severed strip and the slabs tied to
    // it lose support from the bottom up. No collision or sign survives it.
    for(const group of dirtyGroups){
      for(const rows of group.walls) {
        for(let j=1;j<rows.length;j++){
          const row=rows[j],below=rows[j-1];
          for(let i=0;i<row.length;i++){
            const b=row[i];if(!b||b.dead)continue;
            let held=false;
            for(const step of [-1,1]){
              for(let k=0;k<=3;k++) {
                const q=i+k*step;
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
        for(const support of slab.supports)if(!support.dead)held++;
        if(held<(slab.minSupport||1))destroy(slab,down,42,true);
      }
    }
    dirtyGroups.clear();chips.cull();burns.cull();edges.cull();
    for(const piece of newGaps)edges.expose(piece);
    newGaps.length=0;
  }
  function damage(hit,power,dir) {
    if(!hit||power<=0)return false;
    total=0;
    const {box:b,point,normal,kind}=hit;
    if(b?.dead)return false;
    if(kind!=='water'){
      const size=clamp(.09+power*.002,.075,.32);
      chips.stamp(point,normal,size,b);
    }
    if(!b?.maxHp)return false;
    b.hp-=power;
    if(b.hp<=0) {
      const n=dir?normal.clone().addScaledVector(dir,-.4).normalize():normal;
      destroy(b,n,power);settle();return true;
    }
    return false;
  }
  function blast(point,radius,power) {
    if(!(radius>0&&power>0))return 0;
    total=0;
    const ground=physics.floor(point.x,point.z,point.y+.08,.03);
    if(point.y-ground<radius*.55&&ground<.05)burns.stamp(new Vector3(point.x,ground,point.z),up,radius*(.82+rng()*.46));
    for(const b of physics.boxes){
      if(b.dead||!b.maxHp)continue;
      const x=clamp(point.x,b.x0,b.x1)-point.x;
      if(Math.abs(x)>=radius)continue;
      const z=clamp(point.z,b.z0,b.z1)-point.z;
      const y=clamp(point.y,b.y0,b.y1)-point.y;
      const d2=x*x+y*y+z*z;
      if(d2>=radius*radius)continue;
      const dist=Math.sqrt(d2),strength=power*Math.pow(1-dist/radius,1.07)*(.93+rng()*.14);
      b.hp-=strength;
      if(b.hp<=0){
        const normal=new Vector3(x,y+.32,z).normalize();destroy(b,normal,strength);
      }
    }
    settle();return total;
  }
  return {damage,blast,update:debris.update,get revision(){return revision;}};
}

