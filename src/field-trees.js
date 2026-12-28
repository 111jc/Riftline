// The source meshes and textures are CC0. See field-tree-data.js and the
// deterministic offline reduction in tests/field-tree-bake.py. No online loads.
import {
  BufferGeometry,BufferAttribute,Texture,TextureLoader,SRGBColorSpace,
  RepeatWrapping,InstancedMesh,MeshStandardMaterial,DoubleSide,DynamicDrawUsage,
  Matrix4,Color,RedFormat,LOD,Frustum
} from 'three';
import {plants,scans} from './field-tree-data.js';
import {TAU,randomSequence} from './field-mesh.js';

function bytes(source){
  if(typeof atob==='undefined')return Uint8Array.from(Buffer.from(source,'base64')).buffer;
  const raw=atob(source),out=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);
  return out.buffer;
}
function shape(kind){
  const source=plants[kind];
  const v=new Int16Array(bytes(source.v)),n=v.length/6;
  const pos=new Float32Array(n*3),uv=new Float32Array(n*2),col=new Float32Array(n*3);
  const index=new Uint16Array(bytes(source.i));
  for(let i=0;i<n;i++){
    const at=i*6,k=i*3;
    pos[k]=v[at]/16000;pos[k+1]=v[at+1]/16000;pos[k+2]=v[at+2]/16000;
    uv[i*2]=v[at+3]/14000;uv[i*2+1]=v[at+4]/14000;
    const shade=v[at+5]/14000;
    col[k]=shade;col[k+1]=shade;col[k+2]=shade;
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new BufferAttribute(pos,3));
  geometry.setAttribute('uv',new BufferAttribute(uv,2));
  geometry.setAttribute('color',new BufferAttribute(col,3));
  geometry.setIndex(new BufferAttribute(index,1));geometry.computeVertexNormals();
  geometry.computeBoundingSphere();geometry.computeBoundingBox();
  geometry.setDrawRange(0,source.lod[0]);
  geometry.name='Poly Haven / '+kind;
  return geometry;
}
function map(s,key){
  const bank=s.plantTextures??(s.plantTextures={});
  if(bank[key])return bank[key];
  let resolve;
  const ready=new Promise(ok=>resolve=ok);
  const t=typeof document==='undefined'?new Texture():new TextureLoader().load(scans[key],resolve,undefined,resolve);
  if(typeof document==='undefined')resolve();
  t.name='Vegetation / '+key;t.flipY=false;t.colorSpace=key.endsWith('_alpha')?'':SRGBColorSpace;
  if(key.endsWith('_alpha'))t.format=RedFormat;
  t.wrapS=t.wrapT=RepeatWrapping;t.anisotropy=4;
  (s.zoneTextures??(s.zoneTextures=new Set())).add(t);
  s.ready=Promise.all([s.ready,ready]);
  return bank[key]=t;
}
function plantMaterial(ctx,kind){
  const {surfaces:s}=ctx;
  const fir=kind==='fir'||kind==='ridge',fern=kind==='fern',arid=ctx.zone===0;
  const leaf=map(s,fir?'fir':fern?'fern':'leaf');
  const bark=fern||fir?leaf:map(s,'bark');
  const alpha=kind==='ridge'||fern?leaf:map(s,fir?'twig_alpha':'leaves_alpha');
  const material=new MeshStandardMaterial({map:leaf,side:DoubleSide,vertexColors:true,roughness:.84,metalness:0});
  const time={value:0};
  ctx.animate.push(t=>time.value=t||0);
  material.onBeforeCompile=shader=>{
    shader.uniforms.treeTime=time;
    shader.uniforms.treeBark={value:bark};
    shader.uniforms.leafMask={value:alpha};
    const shared='varying vec3 botanyPos,botanyNormal,botanyTint;\n';
    shader.vertexShader=shared+'uniform float treeTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      botanyPos=position;botanyNormal=normal;botanyTint=instanceColor;
      vec3 base=instanceMatrix[3].xyz;
      float phase=treeTime*1.28+base.x*.123+base.z*.19+position.x*5.32;
      float gust=(sin(phase)+.47*sin(1.76*phase+position.z*4.83))*smoothstep(.14,.94,position.y);
      transformed.xz+=vec2(.0078,.0049)*gust;
      if(uv.x>=0.)transformed.y+=.00286*sin(phase*1.83+position.z*14.63);
    `);
    shader.fragmentShader=shared+'uniform sampler2D treeBark,leafMask;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      if(vMapUv.x<0.){
        vec3 a=texture2D(treeBark,botanyPos.xy*vec2(5.94,3.91)).rgb;
        vec3 b=texture2D(treeBark,botanyPos.zy*vec2(5.94,3.91)).rgb;
        vec3 bark=mix(a,b,smoothstep(.36,.84,abs(botanyNormal.x)));
        bark=mix(bark,vec3(dot(bark,vec3(.26,.63,.11))),.87);
        float dark=smoothstep(.01,.18,botanyPos.y);
        diffuseColor.rgb*=bark*vec3(1.41,1.21,1.17)*(.58+dark*.47)/max(botanyTint,vec3(.05));
      }else{
        ${fir?`
          float shade=texture2D(map,vMapUv*.5+botanyPos.xz).g;
          ${kind==='fir'?'float needles=texture2D(leafMask,fract(vMapUv)).r;if(needles<.214)discard;':''}
          float snow=vMapUv.x>1.?.91:mix(.06,.83,smoothstep(.34,.72,abs(botanyNormal.y)*.45+shade*.62+botanyPos.y*.14));
          diffuseColor.rgb*=mix(vec3(.025,.085,.057)*(.78+shade*1.41),vec3(.67,.79,.88),snow);
          totalEmissiveRadiance+=diffuseColor.rgb*.066;
        `:`
          vec3 blade=texture2D(map,vMapUv).rgb;
          ${fern?'if(max(blade.g,blade.r)<.01)discard;':'if(texture2D(leafMask,vMapUv).r<.34)discard;'}
          vec3 green=blade*${fern?'vec3(1.04,1.24,.88)':arid?'vec3(1.14,.96,.83)':'vec3(.84,1.11,1.38)'};
          green=mix(green,vec3(dot(green,vec3(.26,.63,.11))),.112);
          diffuseColor.rgb*=green;
          totalEmissiveRadiance+=diffuseColor.rgb*vec3(.109,.175,.117);
        `}
      }
    `);
  };
  material.customProgramCacheKey=()=>'botany/'+kind+'/'+ctx.zone;
  return material;
}
const axis=new Matrix4(),tint=new Color();
// Three's LOD update runs after camera matrices become current and before
// instance buffers upload. Keep visible copies at the head of each batch.
// Off-camera trees are still drawn in the shadow pass, so turning the camera
// cannot cause sunlight to flicker on a nearby wall.
function visibility(ctx){
  if(ctx.localCanopy)return ctx.localCanopy;
  const stage=new LOD(),view=new Matrix4(),last=new Matrix4(),frustum=new Frustum(),batches=[];
  stage.name='Canopy visibility';
  const state=ctx.localCanopy={dirty:true,batches};
  stage.update=camera=>{
    view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(ctx.root.matrixWorld);
    if(!state.dirty&&last.equals(view))return;
    last.copy(view);state.dirty=false;
    frustum.setFromProjectionMatrix(view,camera.coordinateSystem);
    for(const select of batches)select(frustum);
  };
  ctx.root.add(stage);
  return state;
}
function swap(a,i,j,w){
  const end=i*w+w;
  for(let p=i*w,q=j*w;p<end;p++,q++){
    const t=a[p];a[p]=a[q];a[q]=t;
  }
}
function batch(ctx,kind){
  const groups=ctx.plantBatches??(ctx.plantBatches={});
  if(groups[kind])return groups[kind];
  const mesh=new InstancedMesh(shape(kind),plantMaterial(ctx,kind),kind==='scrub'?320:kind==='fern'||kind==='ridge'?256:136);
  mesh.name='Flora / '+kind;mesh.count=0;
  mesh.castShadow=kind!=='fern'&&kind!=='ridge';mesh.receiveShadow=kind!=='ridge';
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  const slots=[],state=visibility(ctx);
  let visible=0;
  function select(frustum){
    let lo=0,hi=slots.length-1,change=false;
    while(lo<=hi){
      if(frustum.intersectsSphere(slots[lo].bounds)){lo++;continue}
      if(!frustum.intersectsSphere(slots[hi].bounds)){hi--;continue}
      const a=slots[lo],b=slots[hi];
      slots[lo]=b;b.index=lo;slots[hi]=a;a.index=hi;
      swap(mesh.instanceMatrix.array,lo,hi,16);
      swap(mesh.instanceColor.array,lo,hi,3);
      change=true;lo++;hi--;
    }
    if(change)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
    visible=lo;
    mesh.count=slots.length;
  }
  state.batches.push(select);
  mesh.onBeforeRender=()=>{mesh.count=Math.min(visible,slots.length)};
  mesh.onAfterRender=mesh.onBeforeShadow=()=>{mesh.count=slots.length};
  function remove(){
    if(this.index<0)return;
    const last=slots.length-1,i=this.index;
    if(i!==last){
      mesh.getMatrixAt(last,axis);mesh.setMatrixAt(i,axis);
      mesh.getColorAt(last,tint);mesh.setColorAt(i,tint);
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
      slots[i]=slots[last];slots[i].index=i;
    }
    slots.length=mesh.count=last;this.index=-1;state.dirty=true;
  }
  function quality(q){
    mesh.geometry.setDrawRange(0,plants[kind].lod[q>=4?2:q>=2?1:0]);
  }
  ctx.root.add(mesh);
  return groups[kind]={mesh,slots,remove,quality};
}

// A slot travels with the source physics owner on instance compaction. Removing
// one tree never leaves a floating canopy or a stale matrix for the next one.
export function plant(ctx,kind,x,y,z,h,width,rotation,color,owner=null){
  if(owner?.dead)return;
  const group=batch(ctx,kind),{mesh,slots,remove}=group;
  if(mesh.count>=mesh.instanceMatrix.count)throw Error('Vegetation capacity '+kind);
  const i=mesh.count++;
  axis.makeRotationY(rotation);
  const m=axis.elements;
  m[0]*=width;m[2]*=width;m[5]=h;m[8]*=width;m[10]*=width;
  axis.setPosition(x,y,z);
  mesh.setMatrixAt(i,axis);
  if(Array.isArray(color))tint.fromArray(color);else tint.setHex(color);
  mesh.setColorAt(i,tint);
  if(!i)mesh.instanceColor.setUsage(DynamicDrawUsage);
  const bounds=mesh.geometry.boundingSphere.clone().applyMatrix4(axis);
  bounds.radius+=h*.021;
  const slot=slots[i]={index:i,remove,bounds};
  ctx.localCanopy.dirty=true;
  if(owner)owner.tree=slot;
  return slot;
}

// Approximate the measured trunk sweep of the scan, not the whole leaf canopy.
// The same rotation/height is used for collision and the instanced mesh.
export function broadleaf(ctx,owner,x,y,z,height,width,angle,color){
  plant(ctx,'broad',x,y,z,height,width,angle,color,owner);
  if(!owner)return;
  const c=Math.cos(angle),s=Math.sin(angle);
  const profile=[[0,-.004,0,.056],[.083,.003,-.001,.046],[.193,-.003,-.002,.04],
    [.286,-.011,.004,.035],[.398,-.026,-.016,.032],[.517,-.028,-.033,.023],[.612,-.036,-.014,.012]];
  const rings=profile.map(([k,dx,dz,r])=>Array.from({length:8},(_,j)=>{
    const a=TAU*j/8,u=dx+r*Math.sin(a),v=dz+r*Math.cos(a);
    return [x+(u*c+v*s)*width,y+k*height,z+(v*c-u*s)*width];
  }));
  ctx.physics.hull?.(rings,'wood',0,owner);
}
function foliage(ctx){
  if(ctx.surfaces.materials.pinnule)return;
  const material=ctx.surfaces.materials.pinnule=new MeshStandardMaterial({
    side:DoubleSide,vertexColors:true,roughness:.81,metalness:0
  });
  const time={value:0};ctx.animate.push(t=>time.value=t||0);
  material.onBeforeCompile=shader=>{
    shader.uniforms.windClock=time;
    shader.vertexShader='uniform float windClock; varying vec2 bladeUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      bladeUV=uv;
      float gust=sin(position.x*.46+position.z*.86+windClock*1.5);
      float flutter=sin(position.z*3.76+position.y*2.81+windClock*3.7);
      float intensity=.011+.066*smoothstep(1.4,12.,position.y);
      transformed.x+=intensity*gust;
      transformed.y+=intensity*flutter*.263;
    `);
    shader.fragmentShader='varying vec2 bladeUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if(bladeUV.x>=2. && bladeUV.x<=3. && bladeUV.y>=0. && bladeUV.y<=1.){
        float veins=fract(bladeUV.x*3.12+bladeUV.y*.147);
        float high=1.-smoothstep(.046,.21,fwidth(bladeUV.x));
        if(veins<.283*bladeUV.y*high)discard;
        diffuseColor.rgb*=mix(.942,.71+veins*.47,high);
      }
    `).replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*vec3(.097,.125,.064);
      #include <opaque_fragment>
    `);
  };
}
export function vine(ctx,point,h,phase){
  foliage(ctx);
  const {g}=ctx,rand=randomSequence(Math.floor(3995*phase+8321*point[0]));
  const step=Math.ceil(h/.63);
  let a=point;
  for(let j=0;j<step;j++){
    const b=[point[0]+.16*Math.sin(phase+j*1.46),point[1]-h*(j+1)/step,point[2]+.11*Math.cos(phase+j*1.07)];
    g.pipe(a,b,.021,0x48512a,'pinnule',3,false,.017);
    for(let k=0;k<3;k++){
      const u=(k+rand()*.78)/3,v=phase+2.4*(j*3+k);
      const x=a[0]+(b[0]-a[0])*u,y=a[1]+(b[1]-a[1])*u,z=a[2]+(b[2]-a[2])*u;
      const length=.21+.16*rand(),dx=Math.sin(v)*length,dz=Math.cos(v)*length;
      const start=[x,y,z],end=[x+dx,y-length*.71,z+dz];
      const mid=[x+dx*.54,y-length*.12,z+dz*.54];
      for(const s of [-1,1]){
        const side=[mid[0]+dz*.213*s,mid[1]-.061,mid[2]-dx*.213*s];
        g.face('pinnule',k%2?0x6d903d:0x577431,start,side,end,mid,null,[.53,.74,1,.94]);
      }
    }
    a=b;
  }
}

// Each pinnule is its own tapered, bent blade. All leaf geometry is solid,
// including when a player or a helicopter looks straight down the midrib.
export function palmFrond(ctx,base,a,len,rise,drop,breadth,color,count=12){
  const {g}=ctx;
  foliage(ctx);
  const rand=randomSequence(Math.floor(a*382395+base[0]*47211+base[2]*1311));
  const dx=Math.sin(a),dz=Math.cos(a),curl=(rand()-.5)*.164;
  const p=(t,w=0,y=0)=>{
    const wave=Math.sin(t*Math.PI),drift=w+curl*len*wave;
    return [base[0]+len*t*dx+dz*drift,base[1]+rise*wave+drop*t+y,base[2]+len*t*dz-dx*drift];
  };
  let prior=p(0);
  for(let j=0;j<5;j++){
    const v=(j+1)/5,q=p(v);
    g.pipe(prior,q,.009*len*(1.12-j*.16),color,'pinnule',3,false,.009*len*(.93-j*.16));
    prior=q;
  }
  for(const sign of [-1,1])for(let j=0;j<count;j++){
    const t=(j+.74+rand()*.37)/(count+1);
    const span=(.17+.83*Math.sin(t*Math.PI)**.62)*breadth*(.81+rand()*.25);
    const sag=(.21+rand()*.68)*span,taper=.064+rand()*.115;
    const s=sign*span;
    const center=p(t+.44*taper,s*.56,-sag*.19);
    const tip=p(t+taper,s,-sag);
    const edge=t+.82/count;
    const b=p(edge+.33*taper,s*.47,-sag*.26);
    const o=p(t),q=p(edge),k=.61+rand()*.56;
    g.face('pinnule',color,o,center,b,q,[[2,0],[2,.5],[3,.5],[3,0]],[.51*k,.85*k,.82*k,.66*k]);
    g.face('pinnule',color,center,tip,b,null,[[2,.5],[2.5,1],[3,.5]],[.84*k,k,.79*k]);
  }
}
