import {rockScan} from './field-scans.js';
import {CanvasTexture,Texture,MeshStandardMaterial,MeshBasicMaterial,DoubleSide,SRGBColorSpace,Color} from 'three';
import {clamp,createMeshBuilder,randomSequence,tint,TAU} from './field-mesh.js';
import {facade} from './field-buildings.js';
import {sides,placard,panelWall,newFrame,support,helipad} from './field-zone-kit.js';
import {plant,broadleaf,palmFrond,vine} from './field-trees.js';

import {jungleLayout,jungleStream,jungleWater,jungleWidth} from './field-jungle-layout.js';
export {jungleLayout,jungleStream,jungleWater,jungleWidth};
const cedar=0xc8a973,teak=0xa78e6b,umber=0x6a5745,dark=0x373933,iron=0x565c52,ivory=0xebe0bd;
const red=0xb45234,cyan=0x348083,olive=0x717f49,gold=0xe5a838;
const sin=Math.sin,cos=Math.cos,pi=Math.PI;

// Local botanical plates, packed into one cutout map for shadows and colour.
// Leaf veins, broken lobes and gaps between pinnules survive close viewpoints.
function leafAtlas(ctx){
  const {surfaces,animate}=ctx;
  const rng=randomSequence(243113),tile=512,edge=tile*3;
  const canvas=typeof document==='undefined'?null:document.createElement('canvas');
  if(canvas)canvas.width=canvas.height=edge;
  const c=canvas?.getContext('2d');
  const plates=ctx.plates={};
  const cell=(id,j,draw)=>{
    const x=(j%3)*tile,y=Math.floor(j/3)*tile;
    plates[id]=[(x+4)/edge,1-(y+tile-4)/edge,(x+tile-4)/edge,1-(y+4)/edge];
    if(!c)return;
    c.save();c.translate(x,y);c.beginPath();c.rect(6,6,tile-12,tile-12);c.clip();
    draw();c.globalCompositeOperation='source-atop';
    // Dapple and fine discolouration belong to the silhouette, not the quad.
    for(let i=0;i<3500;i++){
      c.fillStyle=rng()<.5?'rgba(235,216,148,.14)':'rgba(7,34,23,.16)';
      c.fillRect(rng()*tile,rng()*tile,1+rng()*2.2,.63+rng()*2.46);
    }
    c.restore();
  };
  const palette=['#577230','#52642c','#719242','#749544','#687f34','#618132','#9ca94e','#67803b','#87954e'];
  const leafColor=()=>palette[Math.floor(rng()*palette.length)];
  function line(x,y,v,w,X,Y,width,color){
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(v,w,X,Y);c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function lamina(x,y,v,w,X,Y,r,tone=leafColor(),vein=true){
    const len=Math.hypot(X-x,Y-y)||1,s=(Y-y)/len*r,t=(x-X)/len*r;
    const shade=c.createLinearGradient(x,y,X,Y);
    shade.addColorStop(0,'#273d1b');shade.addColorStop(.54,tone);shade.addColorStop(1,tone);
    c.beginPath();c.moveTo(x,y);
    c.quadraticCurveTo(v+s,w+t,X,Y);
    c.quadraticCurveTo(v-s*.84,w-t*.84,x,y);
    c.fillStyle=shade;c.fill();
    if(!vein)return;
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(v+s,w+t,X,Y);c.quadraticCurveTo(v,w,x,y);
    c.fillStyle='rgba(216,227,153,.18)';c.fill();
    line(x,y,v,w,X,Y,clamp(r*.075,.46,1.6),'rgba(216,217,134,.53)');
  }
  for(const [id,index,count] of [['palm',0,51],['fern',1,32]])cell(id,index,()=>{
    const palm=!index;
    for(const dir of sides){
      for(let j=0;j<count;j++){
        const u=(j+rng()*.53)/count;
        const y=78+u*381,spine=250+sin(u*4)*13;
        const len=(palm?210:222)*(.14+.88*Math.pow(sin((u+.021)*2.88),palm?.47:.89))*(.82+rng()*.22);
        const x=spine+dir*len;
        const rise=palm?67+rng()*73:22+len*.17;
        const k=palm?11+rng()*4:18+rng()*9;
        const Y=Math.max(16+rng()*15,y-rise+len*(palm?.33:.04));
        lamina(spine,y,x-dir*len*.49,y-rise*.91,x,Y,k,j%9?leafColor():'#a8a452');
        if(!palm)for(let a=0;a<7;a++){
          const scale=.16+a*.102;
          const p=spine+len*dir*scale,q=y-rise*scale-11*sin(scale*pi);
          for(const side of sides)lamina(p,q,p+9*dir,q+side*8,p+dir*(12+rng()*9),q+side*(12+rng()*4),6,leafColor(),false);
        }
      }
    }
    line(241,506,291,261,241,26,palm?9:7,'#53622a');
    line(240,506,287,261,240,26,2.5,'#afae65');
    lamina(252,123,249,71,240,14,palm?19:34);
  });
  cell('banana',2,()=>{
    for(const a of sides){
      const tone=c.createLinearGradient(257,0,257+a*184,0);
      tone.addColorStop(0,a<0?'#304724':'#4f692e');tone.addColorStop(.7,a<0?'#547829':'#8ba854');tone.addColorStop(1,'#acac5e');
      c.fillStyle=tone;c.beginPath();c.moveTo(256,16);
      c.bezierCurveTo(256+a*255,-9,256+a*265,408,256,466);c.fill();
      for(let j=0;j<88;j++){
        const u=j/88,y=35+u*409,len=191*Math.pow(sin((u+.046)*2.98),.49);
        const x=256+a*len;
        c.save();
        if(j%13===8||rng()<.044){
          c.globalCompositeOperation='destination-out';
          c.beginPath();c.moveTo(256+len*a*rng()*.57,y-34);c.lineTo(x+a*13,y-92);c.lineTo(x+a*18,y-84);c.fill();
        }
        c.restore();
        c.save();c.globalCompositeOperation='source-atop';
        line(256,y,x-a*.35*len,y-55,x,y-97,1.4+rng()*.6,j%2?'rgba(215,215,129,.32)':'rgba(23,43,14,.18)');
        c.restore();
      }
    }
    line(261,508,251,208,256,15,6,'#abaf54');
  });
  function crown(x,y,size,phase,layers){
    for(let j=0;j<layers;j++){
      const a=phase+j*2.4+rng()*.31,r=size*(.43+rng()*.62),X=x+sin(a)*r,Y=y+cos(a)*r*.72;
      const k=13+rng()*16;
      line(x,y,X+12,(Y+y)*.5,X,Y,1.4+k*.061,'#3d3d25');
      for(let i=0;i<22;i++){
        const t=.34+i*.032,u=x+(X-x)*t,v=y+(Y-y)*t;
        const f=a+(i%2?1:-1)*(.71+rng()*.83),len=k*(.86+rng()*.84);
        const p=u+sin(f)*len,q=v+cos(f)*len;
        lamina(u,v,(u+p)*.5+3,(v+q)*.5+5,p,q,len*.55,leafColor(),false);
      }
    }
  }
  cell('bough',3,()=>{
    for(let i=0;i<13;i++){
      const x=55+rng()*399,y=69+rng()*312;
      line(243,503,273,y+113,x,y,2+rng()*5,'#423b2c');
      crown(x,y,91,rng()*6,5);
    }
  });
  cell('reeds',4,()=>{
    for(let j=0;j<161;j++){
      const x=251+(rng()-.5)*329,y=509,a=(rng()-.5)*.89;
      const h=(1-Math.abs(a))*429*(.34+rng()*.91);
      const p=x+a*h;
      lamina(x,y,p,y-h,p+a*75,y-h*.83,4+rng()*13,j%13?leafColor():'#a48542');
      if(j%17===0)lamina(p,y-h*.83,p+5,y-h*.93,p+8,y-h,5,'#cbad61');
    }
  });
  cell('vines',5,()=>{
    for(let i=0;i<27;i++){
      let x=10+rng()*481,v=2;
      const n=8+Math.floor(rng()*25),w=1.2+rng()*3.6;
      for(let j=0;j<n;j++){
        const p=x+(rng()-.5)*18,q=v+11+rng()*7;
        line(x,v,x+4,v+8,p,q,w,'#39432b');
        const d=j%2?1:-1;
        if(rng()>.27)lamina(x,v,x+21*d,v+5,x+d*(17+rng()*18),v+13+rng()*25,7+rng()*13);
        x=p;v=q;
      }
    }
  });
  cell('canopy',6,()=>{
    for(let j=0;j<17;j++){
      const a=j*2.39,r=rng()*164;
      crown(259+sin(a)*r,252+cos(a)*r,66+rng()*46,a,8);
    }
  });
  cell('litter',7,()=>{
    const colors=['#82592c','#ab8442','#6c5835','#838044','#b9823e','#b19a6b','#78522b'];
    for(let i=0;i<120;i++){
      const f=rng()*TAU,s=rng()*TAU,l=rng()**.52*222,k=rng()*51+13;
      const x=256+sin(s)*l,y=256+cos(s)*l,p=x+sin(f)*k,q=y+cos(f)*k;
      lamina(x,y,(x+p)*.5,(y+q)*.5+6,p,q,k*.43,colors[i%colors.length]);
    }
  });
  cell('taro',8,()=>{
    const grad=c.createLinearGradient(30,314,450,149);
    grad.addColorStop(0,'#97ac54');grad.addColorStop(.55,'#466327');grad.addColorStop(1,'#88a13c');c.fillStyle=grad;
    c.beginPath();c.moveTo(256,439);
    c.bezierCurveTo(191,505,-29,431,91,221);
    c.quadraticCurveTo(217,67,243,13);
    c.bezierCurveTo(281,67,499,287,447,391);
    c.quadraticCurveTo(400,497,256,439);c.fill();
    c.save();c.globalCompositeOperation='source-atop';
    for(let i=0;i<32;i++){
      const y=110+i*11;
      for(const a of sides)line(251,y,256+a*145,y-53,256+a*224,y-94,1+rng()*2.2,'rgba(186,207,114,.37)');
    }
    c.restore();line(260,504,242,357,244,21,6,'#939e4c');
  });
  const map=canvas?new CanvasTexture(canvas):new Texture();
  map.colorSpace=SRGBColorSpace;map.anisotropy=4;surfaces.zoneTextures.add(map);
  const leaves=surfaces.materials.frond=new MeshStandardMaterial({
    map,side:DoubleSide,vertexColors:true,alphaTest:.376,roughness:.82,metalness:0
  });
  const wind={value:0};
  animate.push(t=>wind.value=t);
  leaves.onBeforeCompile=shader=>{
    shader.uniforms.canopyClock=wind;
    shader.vertexShader='uniform float canopyClock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float gust=sin(position.x*.49+position.z*.71+canopyClock*1.55)+sin(position.z*1.86+position.y*.27+canopyClock*2.5)*.42;
      float lift=smoothstep(.08,.75,position.y)*.021+smoothstep(3.5,15.,position.y)*.084;
      transformed.xz+=vec2(1.,.6)*gust*lift;
      transformed.y+=gust*lift*.34;
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*vec3(.115,.145,.091);
      outgoingLight=mix(outgoingLight,vec3(dot(outgoingLight,vec3(.26,.61,.13))),.074);
      #include <opaque_fragment>
    `);
  };
  const far=surfaces.materials.distant;
  far.map=map;far.alphaTest=.27;far.roughness=.92;far.metalness=0;
  far.onBeforeCompile=shader=>{
    const v='varying float canopyLight;\n';
    shader.vertexShader=v+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      canopyLight=smoothstep(3.,21.,position.y+sin(position.z*.43+position.x*.17)*2.1);
    `);
    shader.fragmentShader=v+shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight=outgoingLight*mix(vec3(.48,.61,.86),vec3(.91,.87,.64),canopyLight)
        +vec3(.009,.019,.019)*(1.-canopyLight);
      #include <opaque_fragment>
    `);
  };
  surfaces.materials.bark=new MeshStandardMaterial({
    color:new Color(2.44,3.41,4.41),vertexColors:true,map:surfaces.bank.cliff_side.diff,
    normalMap:surfaces.bank.cliff_side.nor_gl,roughness:.96
  });
  surfaces.materials.bark.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vMapUv*=vec2(.82,.25);
      vNormalMapUv*=vec2(.82,.25);
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 bark=texture2D(map,vMapUv).rgb;
      float moss=smoothstep(.13,.28,texture2D(map,vMapUv*vec2(.32,1.01)).g);
      diffuseColor.rgb*=mix(bark,vec3(dot(bark,vec3(.29,.58,.13))),.47);
      diffuseColor.rgb*=mix(vec3(.89,.93,1.),vec3(.49,.81,.62),moss);
    `);
  };
}

// Curved, twisting midribs. Hero specimens also fold along the central vein.
function frond(ctx,id,x,y,z,a,len,width,arch,tip,col,n=3,fold=false,key='frond'){
  const {g,plates}=ctx,[l,b,r,t]=plates[id],dx=sin(a),dz=cos(a);
  const yaw=sin(1.71*x+.265*a+z)*.146;
  const point=(u,s)=>{
    const h=sin(u*pi),twist=sin(a*3.73)*.26*(u-.34);
    const q=width*.5*s;
    const drift=yaw*h*len+q;
    return [x+dx*u*len+dz*drift,
      y+arch*h+tip*u+q*twist-Math.abs(s)*width*.106*(.5+h*.5),
      z+dz*u*len-dx*drift];
  };
  const tone=u=>.68+.34*Math.sqrt(u);
  for(let j=0;j<n;j++){
    const u=j/n,v=(j+1)/n,B=b+(t-b)*u,T=b+(t-b)*v;
    const draw=(a,h)=>{
      const L=l+(r-l)*(a+1)*.5,R=l+(r-l)*(h+1)*.5;
      g.face(key,col,point(u,a),point(v,a),point(v,h),point(u,h),[[L,B],[L,T],[R,T],[R,B]],[tone(u),tone(v),tone(v),tone(u)]);
    };
    if(fold){draw(-1,0);draw(0,1)}else draw(-1,1);
  }
}
function shrub(ctx,x,z,h=1,species='fern',y=0,subtle=false){
  const {rng,g,plates}=ctx;
  const phase=rng()*TAU;
  if(species==='reeds'){
    for(let j=0;j<(subtle?2:3);j++){
      const a=phase+j*pi/3;
      g.card(plates.reeds,x,y+h*.49,z,h*1.52,h,[cos(a),0,sin(a)],(rng()-.5)*.17,tint(0xcada92,.83+rng()*.62),'frond');
    }
    return;
  }
  const n=subtle?4:7;
  for(let j=0;j<n;j++){
    const length=h*(.52+rng()*.62),a=phase+j*2.399;
    const dir=species==='banana'?.668:species==='taro'?.694:.45;
    const tintBase=species==='banana'?0x9ad78c:species==='taro'?0x9cca8e:0xd5e495;
    frond(ctx,species,x,y+.041,z,a,length,dir*length,h*(.16+rng()*.32),h*(.16+rng()*.78),
      tint(tintBase,.86+rng()*.86),subtle?2:3,false);
  }
}
function curtain(ctx,x,y,z,width,h,angle,col=0xc4d49d,key='frond'){
  ctx.g.card(ctx.plates.vines,x,y-h*.5,z,width,h,[sin(angle),0,cos(angle)],0,col,key);
}

function tree(ctx,x,z,h,r,palm=true,hero=false){
  const {rng,g,physics}=ctx;
  const bend=rng()*TAU,dx=cos(bend)*h*(palm?.147:.065),dz=sin(bend)*h*(palm?.147:.065);
  const p=t=>[x+dx*t*t,h*t,z+dz*t*t];
  const owner=physics.add(x,h*.43,z,r*1.74,h*.86,r*1.74,'wood',palm?475:850);
  owner.noCut=true;
  const wood=tint(palm?0xb29468:0x736755,.85+rng()*.42);
  ctx.trees.push({x,z,h,dx,dz,r,owner,palm,hero});
  g.own(owner,()=>{
    const segments=palm?6:5;
    const radius=t=>r*(1-t*.466+Math.max(0,.23-t)*1.12);
    // Share each ring along the bend. Separate oriented cylinders would
    // otherwise leave thin, bright gaps against a backlit sky.
    const n=hero?11:7,ring=(j,t,s=1)=>{
      const a=j*TAU/n+sin(x+z),p0=p(t);
      const rad=s*radius(t)*(1+.049*cos(5*a+t)+.28*(1-clamp(t*6))*sin(a*4));
      return [p0[0]+sin(a)*rad,p0[1],p0[2]+cos(a)*rad];
    };
    if(palm)physics.hull?.(Array.from({length:segments+1},(_,k)=>
      Array.from({length:n},(_,j)=>ring(j,k/segments))),'wood',0,owner);
    if(palm)for(let k=0;k<segments;k++){
      const a=k/segments,b=(k+1)/segments;
      for(let j=0;j<n;j++){
        const u=j*2/n,v=(j+1)*2/n,l=h*a,m=h*b;
        const shade=k?.91:.42;
        g.face('bark',wood,ring(j,a),ring(j+1,a),ring(j+1,b),ring(j,b),
          [[u,l],[v,l],[v,m],[u,m]],[shade,shade,.98,1]);
      }
    }
    const phase=rng()*TAU;
    if(palm){
      const count=hero?13:10;
      for(let j=0;j<count;j++){
        const m=j/count,u=p(1-m*.052),a=phase+j*2.399;
        const len=h*(.237+.137*sin(pi*m))*(.86+rng()*.28);
        const drop=(.253-m*.556)*h;
        const shade=j===count-1?0x958040:m<.275?0x7f993f:0x597e35;
        const width=len*(.227+rng()*.097),rise=len*(.17+rng()*.138);
        palmFrond(ctx,u,a,len,rise,drop,width,tint(shade,.81+rng()*.49),hero?12:8);
      }
      g.pipe(p(.911),p(1.024),r*.89,0x778642,'bark',7,true,r*.39);
      if(hero)for(let j=0;j<10;j++){
        const u=.081+j*.061;
        const grow=k=>u+.0019*sin(k*TAU/n*3+j*.417);
        for(let k=0;k<n;k++){
          const a=grow(k),b=grow(k+1);
          g.face('bark',0x8d7b60,ring(k,a,1.022),ring(k+1,b,1.022),ring(k+1,b+.0038,1.072),ring(k,a+.0038,1.072),
            [[k*.156,u],[k*.156+.156,u],[k*.156+.156,u+.027],[k*.156,u+.027]],[.62,.73,1,.97]);
        }
      }
    }else{
      const width=h*(.864+.11*sin(x*1.51+z*.93));
      broadleaf(ctx,owner,x,0,z,h*1.14,width,bend,tint(0xd4edc8,.95+sin(x*.61+z*.42)*.19));
      for(let j=0;j<6;j++){
        const a=phase+j*TAU/6+sin(j)*.22,dx=sin(a),dz=cos(a);
        const y=h*(.11+rng()*.149),run=r*(2.21+rng()*2.07);
        const left=[x+dz*r*.53,-.07,z-dx*r*.53],right=[x-dz*r*.53,-.07,z+dx*r*.53];
        const end=[x+dx*run,-.022,z+dz*run],head=[x+dx*r*.83,y,z+dz*r*.83];
        const shoulder=[x+dx*run*.47,.26*y,z+dz*run*.47];
        g.face('bark',wood,head,shoulder,end,left,null,[1,.76,.39,.42]);
        g.face('bark',wood,right,end,shoulder,head,null,[.37,.45,.64,1]);
        if(hero){
          const spur=[end[0]+dz*.529+dx*.68,.043,end[2]-dx*.529+dz*.68];
          g.pipe(shoulder,spur,r*.21,wood,'bark',5,false,.079);
          g.pipe(spur,[spur[0]+dx*1.38,-.041,spur[2]+dz*1.38],.079,wood,'bark',5,false,.031);
        }
      }
      for(let j=0;j<(hero?6:5);j++){
        const t=rng(),a=phase+j*2.399;
        const radial=(.072+rng()*.114)*width;
        const start=[x+sin(a)*radial,h*(.852+rng()*.128),z+cos(a)*radial];
        const drop=h*(.176+.103*rng()+.244*rng());
        if(hero||rng()<.51){
          const length=drop*(.84+rng()*.22);
          if(j<3&&t>.16)vine(ctx,start,length,a);
        }
      }
    }
    if(hero){
      for(let j=0;j<3;j++){
        const a=phase+2.2*j;
        shrub(ctx,x+sin(a)*r*1.83,z+cos(a)*r*1.83,.61+rng()*.64,j===1?'reeds':'fern',0,true);
      }
    }
  });
}

function flora(ctx){
  leafAtlas(ctx);
  const {g,rng,physics,layout,plates}=ctx;
  ctx.trees=[];
  const keep=[...layout.teams.flat(),...layout.sites,layout.exit,...layout.enemies,...layout.barrels,...layout.loot];
  const safe=(x,z,r)=>{
    if(Math.abs(z-jungleStream(x))<jungleWidth(x)+.11)return false;
    if(keep.some(p=>Math.hypot(x-p[0],z-p[1])<r+1.62))return false;
    if(layout.vehicles.some(([a,b],i)=>Math.hypot(x-a,z-b)<r+[4.5,3.2,10][i]))return false;
    if(physics.boxes.some(b=>b.y0<2.14&&x>b.x0-r-.4&&x<b.x1+r+.4&&z>b.z0-r-.4&&z<b.z1+r+.4))return false;
    for(const p of ctx.paths)if(Math.abs(x-p.start[0])<r+1.43&&Math.abs(z-p.start[2])<r+1.45)return false;
    return true;
  };
  const fixed=[
    [-8.4,58.22,11.2,1],[10.4,60.4,12.91,1],[-12.3,54.6,14.9,0],[14.3,51.5,16.8,0],
    [-5.2,48.4,12.4,1],[7.1,41.3,10.6,1],[-14.1,42.2,10.8,1],[13.6,38.3,13.6,1],
    [-1.06,32.2,15.2,1],[6.6,30.9,11.5,1],[-11.4,31.6,16.8,0],[-24.4,29.7,13.16,1],
    [-13,17.8,16.8,0],[7.8,16.8,10.3,1],[18.91,21,11.8,1],[-4.42,12.6,12.97,1],
    [4.6,8.2,11.8,1],[-10.92,8.7,13.3,0],[-17.3,7.6,11.9,1],[-29.63,7.2,14.48,1],
    [-43.6,5.7,13,0],[-53.41,9.3,9.4,1],[21.9,16.4,11.8,1],[33.4,13.06,15.91,0],
    [-6.3,-4.1,9.88,1],[-19.2,-2.84,13.77,0],[11.3,-10.4,12.85,1],[21.8,2.1,15.71,0],
    [46,-8,10.8,1],[-37,-10.6,10.83,1],[-28.2,-10.8,16.45,0],[-48,-16.6,15,1],
    [-5.9,-15.9,15.9,0],[11.3,-17.1,12.88,1],[15.5,-24.6,10.91,1],[-19.7,-22.2,12.6,1],
    [32.5,-22.7,14.92,0],[34.1,-31.1,11.14,1],[22,-36.59,12.34,1],[30.54,-41.6,11.23,1],
    [-35.2,-37.4,14.24,1],[-10.3,-43.7,14.2,0],[17.7,-47,9.6,1],[-3.1,-49,14.31,1],
    [6.93,-49,10.3,1],[-25.9,-48,13.71,0],[3,-58,12.4,1],[-10.88,-60.85,11.8,1]
  ];
  for(const [x,z,h,palm] of fixed){
    const r=(palm?.023:.044)*h;
    if(safe(x,z,r))tree(ctx,x,z,h,r,!!palm,true);
  }
  for(let i=0;i<207&&ctx.trees.length<109;i++){
    const x=(rng()-.5)*143,z=(rng()-.5)*142;
    if(Math.abs(x)<3.8&&Math.abs(z)>42||Math.max(Math.abs(x),Math.abs(z))<27||ctx.trees.some(t=>Math.hypot(t.x-x,t.z-z)<7))continue;
    const tall=rng()>.47,h=tall?13+rng()*10:8+rng()*7,r=tall?h*.046:h*.023;
    if(safe(x,z,r))tree(ctx,x,z,h,r,!tall);
  }
  // Far trees are baked into a single inexpensive, non-shadowing silhouette
  // layer. The canopy below them conceals the square edge from aerial views.
  for(let j=0;j<274;j++){
    const a=j*2.39996,u=sin(a),v=cos(a),r=(78.4+(j%3)*9+rng()*10)/Math.max(Math.abs(u),Math.abs(v));
    const x=r*u,z=r*v;
    if(x< -75&&Math.abs(z-3.7)<10)continue;
    const h=9+rng()*14+(j%3)*5,w=8+rng()*14;
    const col=tint(0x7fad7e,.65+rng()*.53);
    g.card(plates.bough,x,h*.28,z,w*.93,h*.87,[-u,0,-v],.06,col,'distant');
    g.card(plates.canopy,x,h*.76,z,w*1.39,h*.69,[-u,0,-v],rng()*.77,col,'distant');
    g.card(plates.canopy,x,h*.61,z,w*1.27,w*1.05,[-u*.718,.696,-v*.718],a,col,'distant');
    if(j%3===0){
      const setback=Math.abs(x)<28&&z>75?4.5:0;
      rocks(ctx,x,z+setback,10+rng()*16,9+rng()*12,4+rng()*10,0,false);
      g.pipe([x,-.56,z],[x+u*1.49,h*.83,z+v],.29+rng()*.52,0x68583d,'far',5,false,.13);
    }
  }
  for(const [x,z,w,d,h] of ctx.basalt){
    if(h>1.19)plant(ctx,'fern',x+w*.48,.033,z+d*.41,1.181,.81,Math.sin(x+z)*6.26,0xc4d9b3);
    for(let j=0;j<4;j++){
      const a=j*1.57+rng();
      const p=x+w*.58*sin(a),q=z+d*.58*cos(a);
      if(jungleWater(p,q))continue;
      shrub(ctx,p,q,.42+rng()*.88,['reeds','fern','taro','reeds'][j],0,true);
    }
    if(h>2)curtain(ctx,x,h*.967,z+d*.431,w*.59,h*.51,0);
  }
  for(let j=0;j<238;j++){
    const x=(rng()-.5)*146,z=(rng()-.5)*143;
    if(jungleWater(x,z)||Math.abs(x)<4&&Math.abs(z)>17)continue;
    shrub(ctx,x,z,.28+rng()*.51,'reeds',0,true);
    g.card(plates.litter,x,.012,z,2.7,2.35,'u',rng()*TAU,0xbfad88,'frond');
  }
}

// Timber approaches are drawn as open risers, with one stair collider per
// tread. They use the same automatic step and mantle limits as the other maps.
function stairs(ctx,x,z,side,height,run,width=2.36){
  const {g,physics,rng}=ctx,{p,dims}=facade(x,z,side);
  const n=Math.ceil(height/.208),rise=height/n,tread=run/n;
  for(let j=0;j<n;j++){
    const y=rise*(j+1),f=run-tread*(j+.5);
    const owner=physics.add(...p(0,y*.5,f),...dims(width,y,tread),'wood',85);
    g.own(owner,()=>{
      g.box(...p(0,y-.052,f),...dims(width,.104,tread+.024),tint(cedar,.89+rng()*.31),'wood');
      for(const a of sides){
        const u=a*(width*.5-.117);
        g.bar(p(u,y-.118,f-tread*.52),p(u,y-.118-rise,f+tread*.52),.136,teak,'wood',.186);
        g.box(...p(u,y-.084,f+tread*.5),...dims(.13,.117,.053),gold,'paint');
        if(height<1.3)continue;
        if(j%4===0||j===n-1){
          g.pipe(p(u,y-.11,f),p(u,y+.91,f),.058,teak,'wood',6);
          g.box(...p(u,y+.71,f),.127,.069,.127,ivory,'paint');
        }
        g.bar(p(u,y+.91,f-tread*.52),p(u,y+.91-rise,f+tread*.52),.075,cedar,'wood');
      }
    });
  }
  ctx.paths.push({start:p(0,0,run+.52),end:p(0,height,-.42),height});
}

// Narrow footbridges, each plank bay and its rails fail together. At the
// taller spans there is room to ford the creek beneath the deck.
function bridge(ctx,x,z,length,width,h,runner,main=false){
  const {g,physics,rng}=ctx,frame=newFrame(),anchors=[];
  const panels=[];
  ctx.district.bridges.push({x,z,length,width,h,runner,main,anchors,panels});
  const beams=Math.ceil(length/1.62),dz=length/beams;
  const stations=[-length*.5+.44,-length*.28,length*.28,length*.5-.44];
  for(const f of stations)for(const a of sides){
    const u=x+a*(width*.5-.118),v=z+f;
    const mast=main&&Math.abs(f)<length*.33,high=h+(mast?4.2:1.16);
    const b=physics.add(u,high*.5,v,.26,high,.26,'wood',126);
    b.group=frame;anchors.push({b,f,a});
    g.own(b,()=>{
      g.pipe([u,-.15,v],[u,high,v],.162,teak,'wood',8,true,.133);
      g.pipe([u,.018,v],[u,.53,v],.221,0x6a6656,'concrete',8);
      for(const y of [h-.24,h+.8,high-.216]){
        g.disc(u,y,v,.177,.136,iron,'metal',9);
        for(const q of [-1,1])g.disc(u,y+.056*q,v,.181,.019,cedar,'wood',9);
      }
      if(mast){
        g.bar([u,h+2.34,v],[u-a*1.38,high-.39,v],.137,teak,'wood');
        g.box(u-a*width*.25,high-.35,v,width*.5,.24,.203,teak,'wood');
        const target=z+Math.sign(f)*(length*.5+runner);
        g.cable([u,high-.18,v],[u,.62,target],.55,.034,iron,9);
        if(a>0){
          const s=Math.sign(f);
          g.box(x,high-.726,v,2.94,.59,.12,dark,'wood');
          placard(g,'serviceWay',x,high-.723,v+s*.07,2.86,.54,s>0?'s':'n');
        }
        if(f<0)g.cable([u,high-.23,v],[u,high-.23,z-f],1.11,.034,dark,20);
      }
    });
  }
  for(let j=0;j<beams;j++){
    const offset=dz*(j+.5)-length*.5,v=z+offset;
    const b=physics.add(x,h-.116,v,width,.232,dz,'wood',148);
    panels.push({v,dz,b});
    const near=Math.min(...stations.map(q=>Math.abs(q-offset)));
    support(frame,b,anchors.filter(t=>Math.abs(t.f-offset)<=near+.73).map(t=>t.b));
    g.own(b,()=>{
      for(let k=0;k<5;k++){
        const t=v+dz*((k+.5)/5-.5),w=width+rng()*.105;
        g.box(x,h-.063,t,w,.126,dz*.193,tint(cedar,.73+rng()*.48),'wood',(rng()-.5)*.011);
        for(const a of sides)g.box(x+a*(width*.5-.31),h+.004,t,.037,.016,.037,iron,'paint');
      }
      for(const s of sides){
        const u=x+s*(width*.5-.09);
        g.box(u,h-.203,v,.186,.276,dz,teak,'wood');
        g.box(u,h+.074,v,.104,.136,dz,teak,'wood');
        g.pipe([u,h,v],[u,h+1.01,v],.051,cedar,'wood',6);
        for(const y of [.51,.93])g.cable([u,h+y,v-dz*.5],[u,h+y,v+dz*.5],.089,.025,teak,4);
        if(j%3===0)g.box(u,h+.81,v,.128,.163,.128,main?gold:red,'metal');
      }
    });
  }
  for(const a of sides)stairs(ctx,x,z+length*.5*a,a>0?'s':'n',h,runner,width);
}

// Detached wall courses and truss bays are tied into the common support graph.
// A shot through weatherboards therefore also removes nail holes, rails and
// shutters belonging to the panel. Nothing has to be remeshed on another hut.
function cabin(ctx,x,z,w,d,h,roof,front='s',badge='station',sideExit=false){
  const {g,physics,rng}=ctx,frame=newFrame(),piers=[],deck=[];
  const rise=.894,top=h+3*rise,ledge=1.18,depth=d+ledge*2;
  const n=Math.ceil(w/2.64),span=w/n;
  for(let i=0;i<=n;i++){
    const u=x-w*.5+i*span;
    for(const s of sides){
      const v=z+(d*.5+.59)*s;
      const q=physics.add(u,h*.5,v,.301,h,.301,'wood',144);
      q.group=frame;piers.push(q);
      g.own(q,()=>{
        g.disc(u,h*.5,v,.169,h,teak,'wood',7,.142);
        g.disc(u,.175,v,.239,.35,iron,'concrete',8);
        if(h>1.24){
          g.disc(u,h-.36,v,.177,.158,0x394439,'metal',8);
          if(i!==n)g.bar([u,h-1.22,v],[u+.91,h-.19,v],.127,teak,'wood');
        }
      });
    }
  }
  for(let i=0;i<n;i++){
    const u=x-w*.5+(i+.5)*span;
    const slab=physics.add(u,h-.112,z,span,.224,depth,'wood',161);
    support(frame,slab,piers.slice(i*2,i*2+4));deck.push(slab);
    g.own(slab,()=>{
      g.box(u,h-.111,z,span,.222,depth,tint(cedar,.91+rng()*.138),'wood');
      for(const s of sides){
        const v=z+depth*.5*s;
        g.box(u,h-.207,v,span,.298,.15,teak,'wood');
        if(Math.abs(u-x)<2.13)continue;
        g.box(u,h+.48,v,.112,.96,.112,teak,'wood');
        for(const k of [.48,.94])g.box(u,h+k,v,span,.086,.084,cedar,'wood');
      }
      if(h>1.45)g.box(u,h-.246,z,.206,.295,depth,teak,'wood');
    });
  }
  const faces=[];
  for(const side of ['s','n','w','e']){
    const {nx,nz}=facade(x,z,side);
    const length=nx?d:w;
    const opening=nz!==0||sideExit;
    const wall=panelWall(ctx,{x:x+nx*w*.5,z:z+nz*d*.5,len:length,side,rows:3,rise,base:h,th:.146,unit:1,
      kind:'wood',key:'wood',color:cedar,hp:79,frame,doors:opening?[[0,2.59,3]]:[],
      course:(i,j)=>tint(j===0?teak:cedar,.81+rng()*.37),
      windows:(u,j,i)=>j===1&&(opening?Math.abs(Math.abs(u)-length*.32)<.89:Math.abs(u)<1.57),
      decorate:({i,j,u,y,p,bx,cw,pane})=>{
        if(pane){
          bx(u,y-rise*.5,.045,cw,.089,.247,teak,'wood');
          bx(u,y+rise*.551,.259,cw,.075,.586,roof,'metal');
          return;
        }
        for(const f of [-.088,.088])bx(u-cw*.5+.035,y,f,.072,rise,.077,teak,'wood');
        for(let k=0;k<2;k++)bx(u,y-rise*.5+k*rise*.5,.08,cw,.027,.047,umber,'wood');
        if(j===0)bx(u,h+.169,.089,cw,.19,.031,roof,'paint');
        if(j===2){
          bx(u,top-.115,.026,cw,.156,.234,teak,'wood');
          if(i%2===0)g.bar(p(u,top-.45,.11),p(u,top+.08,.835),.082,teak,'wood');
        }
      }});
    faces.push(wall);
    for(const b of wall.grid[0])if(b){
      const i=clamp(Math.floor(((b.x0+b.x1)*.5-x+w*.5)/span),0,n-1);
      support(frame,b,[deck[i]]);
    }
  }
  const peak=1.52+rng()*.6,over=d*.5+1.42;
  for(let i=0;i<n;i++){
    const u=x-w*.5+(i+.5)*span;
    const bearings=faces.slice(0,2).flatMap(f=>f.cap).filter(b=>b&&Math.abs((b.x0+b.x1)*.5-u)<span*.5+1.31);
    if(!i)bearings.push(...faces[2].cap.filter(Boolean));
    if(i===n-1)bearings.push(...faces[3].cap.filter(Boolean));
    const truss=physics.add(u,top+.048,z,span,.17,d+.32,'metal',172);
    support(frame,truss,bearings);
    const l=u-span*.5-(i?0:.81),r=u+span*.5+(i===n-1?.81:0);
    g.own(truss,()=>{
      for(const sign of sides){
        const p=(q,k,t=0)=>[q,top+peak*(1-k)+.197+t,z+sign*k*over];
        const col=tint(roof,.81+rng()*.37);
        const a=p(l,0),b=p(r,0),c=p(r,1),e=p(l,1);
        g.face('metal',col,...sign>0?[a,e,c,b]:[a,b,c,e]);
        g.face('metal',tint(col,.46),...sign>0?[a,b,c,e]:[a,e,c,b]);
        g.bar(e,c,.143,teak,'wood');
        for(let k=0;k<10;k++){
          const q=l+(r-l)*k/10;
          g.bar(p(q,0,.018),p(q,1,.018),.041,tint(col,.86),'metal',.061);
        }
        for(const q of [l,u])g.bar(p(q,0,-.097),p(q,1,-.097),.114,teak,'wood');
        if(!i||i===n-1){
          const q=x+(!i?-1:1)*w*.5;
          const o=!i?-1:1;
          g.face('fabric',0x989776,p(q,0,-.09),[q,top-.17,z],p(q,1,-.118));
          g.box(q,top,z+sign*d*.25,.14,.17,d*.5,teak,'wood');
          g.bar([q+o*.046,top,z],p(q+o*.046,.51),.097,teak,'wood');
          for(let j=0;j<6;j++){
            const f=over*(1-(j+1)/7);
            g.box(q+o*.046,top+.118+peak*j/7,z+sign*f*.5,.096,.049,f,umber,'wood');
          }
        }
        if(Math.abs(u-x)<span*.5+.001&&u<=x+.01){
          g.box(x,top-.119,z+sign*(d*.5+.147),2.35,.38,.098,umber,'wood');
          placard(g,badge,x,top-.118,z+sign*(d*.5+.205),2.24,.362,sign>0?'s':'n');
          g.box(x,top-.046,z+sign*(d*.5+.53),.676,.065,.086,0xffedc2,'light');
        }
      }
      g.box(u,top+peak+.191,z,r-l,.151,.192,roof,'metal');
      g.box(u,top+.087,z,.151,.17,d+.28,umber,'wood');
      for(const a of sides){
        g.bar([u,top+.11,z+a*d*.41],[u,top+peak-.014,z],.113,teak,'wood');
        g.box(u,top+.014,z+a*d*.5,span,.147,.189,teak,'wood');
      }
    });
  }
  if(h>.33){
    stairs(ctx,x,z+(front==='s'?1:-1)*depth*.5,front,h,Math.max(h*1.58,1));
    if(h<1.12)stairs(ctx,x,z+(front==='s'?-1:1)*depth*.5,front==='s'?'n':'s',h,Math.max(h*1.58,1));
  }
  ctx.woodCamps.push({x,z,w,d,h,top,deck,roof,frame,faces,sideExit,peak,over,front});
}

// Basalt shelves at alternating heights break long sight lines and provide
// vaultable approaches. The irregular lower skirt extends into the ground.
function rocks(ctx,x,z,w,d,h,base=0,solid=true){
  const {g,rng,physics}=ctx;
  const owner=solid?physics.add(x,base+h*.5,z,w*.872,h,d*.872,'concrete'):null;
  const shape=[[-.59,1],[.37,1],[.91,.75],[1,.19],[.89,-.72],[.48,-1],[-.43,-1],[-.96,-.66],[-1,.19],[-.92,.64]];
  const n=shape.length;
  const rx=(rng()-.5)*.21,rz=(rng()-.5)*.16;
  const jx=shape.map(()=>.928+rng()*.159),jz=shape.map(()=>.912+rng()*.18);
  const tiers=[[-.047,1.17],[.254,1.088],[.812,1.009],[.982,.823]];
  const shell=tiers.map(([a,b],j)=>shape.map(([s,t],k)=>{
    const r=b*(.963+rng()*.077);
    const y=base+h*(a+(j===0?-.013:(rng()-.5)*(j===3?.088:.266)));
    return [x+(s*jx[k]*r+rx*(a-.4))*w*.5,y,z+(t*jz[k]*r+rz*(a-.3))*d*.5];
  }));
  const key='gneiss',col=tint(0x989789,.84+rng()*.34);
  const apex=[x+rx*w,base+h,z+rz*d];
  if(solid&&owner){
    // Retain the deterministic sequence used by the riverbank and later cover.
    for(let i=0;i<n*4;i++)rng();
    rockScan(ctx,owner,x,base,z,w,h,d);return;
  }
  if(h>=.185)physics.hull([...shell,[apex]],'concrete',0,owner);
  for(let k=0;k<n;k++){
    const i=(k+1)%n,shade=.89+rng()*.22;
    for(let j=1;j<4;j++){
      const lo=shell[j-1],hi=shell[j],a=lo[k],b=lo[i],c=hi[i],e=hi[k];
      const mat=tint(col,shade*(.89+rng()*.23));
      const r=j===1?.48:j===2?.81:1;
      const uv=p=>[(Math.abs(a[0]-b[0])>Math.abs(a[2]-b[2])?p[0]:p[2])*.231,(p[1]+p[0]*.13-p[2]*.14)*.216];
      g.face(key,mat,a,b,c,null,[uv(a),uv(b),uv(c)],[r*.9,r,1]);
      g.face(key,mat,a,c,e,null,[uv(a),uv(c),uv(e)],[r*.91,1,.93]);
    }
    const a=shell[3][k],b=shell[3][i];
    const uv=p=>[p[0]*.21,p[2]*.219];
    g.face(key,0x798651,a,b,apex,null,[uv(a),uv(b),uv(apex)],[.89,1,.944]);
  }
}
function escarpments(ctx){
  const {surfaces}=ctx;
  const stone=surfaces.bank.cliff_side;
  surfaces.materials.stone.color.setRGB(.38,1.19,.79);
  const mat=surfaces.materials.gneiss=new MeshStandardMaterial({
    color:new Color(2.03,2.65,3.43),vertexColors:true,map:stone.diff,normalMap:stone.nor_gl,roughness:.91
  });
  mat.onBeforeCompile=shader=>{
    const v='varying vec3 cliffFacing; varying vec3 worldRock;\n';
    shader.vertexShader=v+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ncliffFacing=normal;worldRock=position;');
    shader.fragmentShader=v+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 w=cliffFacing*cliffFacing;
      w*=w;w/=max(.0001,w.x+w.y+w.z);
      vec3 col=texture2D(map,worldRock.zy*.232).rgb*w.x
        +texture2D(map,worldRock.xz*.219).rgb*w.y
        +texture2D(map,worldRock.xy*.224).rgb*w.z;
      vec3 age=texture2D(map,(worldRock.xy+worldRock.z*.78)*.114).rgb;
      float moss=smoothstep(.126,.31,age.g+cliffFacing.y*.117);
      diffuseColor.rgb*=col*mix(vec3(.81,.89,1.1),vec3(.48,.83,.54),moss);
    `);
  };
  const main=[
    [-27,52,7,5,2.83],[-12,48,4,4,1.19],[11,46,4.6,4.4,1.66],[30,38,6,9,3.31],
    [-5.38,27,9.92,6.12,3.14],[-12,25,3.4,5.8,1.26],[-3.3,31,2.72,3.41,1.36],[2,27,3,2.51,1.08],
    [11.8,20,8.7,6.14,3.08],[8.3,24,4.7,3.8,1.41],[17.2,17.3,5,4.4,1.28],
    [-32.1,33,8,5,2.86],[-47,31,7,4.44,2.39],[-8,13,5.2,3.65,1.54],[-26,6,7,4.4,2.05],
    [36,27,3.6,5,1.98],[51,26,5.4,7,3.88],[39,7,6,3.1,1.69],[24.5,14,4.4,4.21,1.23],
    [-11,-14,6.81,5.41,4.11],[-9.6,-10,3.26,3.72,1.47],[7.86,-2.52,7.4,4.92,2.69],
    [11.9,-6,3.09,3.11,1.21],[16,-.76,4.79,4.1,1.93],[-8.4,1,4.55,4.76,1.17],
    [-45,-4,5.9,4,1.14],[-21,-8,5.7,5.43,1.54],[-24,-15,4.71,4.59,2.33],
    [24.5,-5.6,6,5.2,1.78],[38,-11.4,5.56,5.46,2.53],[44,-1,4.7,4.1,1.37],
    [-33,-26,5.58,4.3,2.39],[-23,-30,8.3,5.6,2.74],[-8,-34,4.3,5.31,1.43],
    [10,-34,6.52,4.4,2.86],[16,-32,5.8,3.47,1.01],[29,-25,5.1,4.1,2.29],
    [8.1,-42,7.1,4.46,3.52],[5,-54,5.2,4.54,1.14],[-10,-54,5,4,2.22],
    [27,-46,6,5.1,1.91],[21,-52,4.52,4.51,1.09],[47,-50,8.4,4.72,2.82],
    [-40,-38,7.7,6.38,3.21],[-35,-45,4.81,4.81,1.61],[-28,-54,4.3,5.1,2.43],
    [-56,14,7.79,7.26,3.41],[-58,43,9.5,7.5,5.21],[-45,55,7,6,3.71],[58,38,6.76,6.4,4.2],
    [-55,-17,7.68,6.8,4.11],[-56,-43,6.7,7.84,3.25],[53,-19,7.65,6.43,4.5],[55,-37,6.41,7.9,2.28],
    [54,10,5.1,4.87,1.23],[-62,-2.1,7.7,5.1,2.35],[28,54,5.2,5.2,1.87]
  ];
  ctx.basalt=main;
  for(const v of main)rocks(ctx,...v);
  // Shorter obstacles and irregular secondary cover suitable for vaulting.
  for(const v of [[-4.3,41,2,1],[11.4,34,2,1,2],[-27.9,42,2,2],[14,30,1,2],[6,14,2,1],
    [-24.5,21.7,1,3,2],[-30,14,3,1],[-36.9,12,2,1],[30,22,2,1,2],[38.5,14,2,1],
    [-3.65,-14,2,1],[4.3,-12.6,2,1,2],[27,-13,2,1],[4,-37,1,2],[15,-43,2,1,2],[-17,-34,2,2],
    [-34,-35,2,2],[-34,-14,2,1],[28,-32,1,2],[34.2,-39,2,1,2],[3,-49,1,2],[18.8,-6,2,1]])ctx.stack(...v);
}

// Shallow moving water over the existing bank texture. Ground queries and
// splash raycasts use exactly the same centre, width and level.
function river(ctx){
  const {surfaces,root,rng}=ctx;
  const builder=createMeshBuilder(surfaces.atlas.rects),time={value:0};
  ctx.animate.push(t=>time.value=t);
  const water=surfaces.materials.river=new MeshStandardMaterial({
    color:0x356856,envMapIntensity:1.54,metalness:.16,roughness:.19,normalMap:surfaces.bank.sandy_gravel_02.nor_gl,
    transparent:true,depthWrite:false,side:DoubleSide
  });
  water.onBeforeCompile=shader=>{
    shader.uniforms.uRiver=time;
    shader.fragmentShader='uniform float uRiver;\n'+shader.fragmentShader
      .replace('#include <normal_fragment_maps>',`
        vec2 uv=vNormalMapUv;
        vec2 flow=vec2(-uRiver*.097,0.);
        float bank=abs(uv.y*2.-1.);
        vec3 r0=texture2D(normalMap,vec2(uv.x*.19,uv.y*1.51)+flow).xyz*2.-1.;
        vec3 r1=texture2D(normalMap,vec2(uv.x*.46,uv.y*5.58)+flow*2.41+r0.xy*.059).xyz*2.-1.;
        vec2 ripples=(r0.xy+r1.xy*.72)*.38;
        normal=normalize(mat3(viewMatrix)*vec3(ripples.x,1.,ripples.y));
        float edge=smoothstep(.59,.97,bank+r0.x*.37);
        float wet=smoothstep(.14,.58,abs(r0.g+r1.r*.57));
        float fresnel=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        diffuseColor.a=clamp(.52+fresnel*.39-edge*.52+r0.y*.27,.024,.94);
        diffuseColor.rgb*=vec3(.72,.86,1.11)*(1.25+r0.y*.42+r1.x*.21);
        float froth=smoothstep(.54,1.04,abs(r0.x+r1.g*.91))*(1.-smoothstep(-73.,-49.,uv.x));
        diffuseColor.rgb+=vec3(.57,.65,.59)*(wet*edge*.54+froth);
        totalEmissiveRadiance+=vec3(.013,.031,.038)*(1.-edge);
      `);
  };
  const point=(x,a)=>[x,.04,jungleStream(x)+a*jungleWidth(x)];
  for(let x=-88;x<90;x+=.625){
    const u=x+.625;
    builder.face('river',0xffffff,point(x,1),point(u,1),point(u,-1),point(x,-1),[[x,1],[u,1],[u,0],[x,0]]);
  }
  // Broken cliff face and a series of offset curtains, rather than a single
  // vertical sheet. The airborne mist is on the same animated material.
  const falls=surfaces.materials.cascade=new MeshBasicMaterial({map:surfaces.bank.concrete_wall_008.diff,
    vertexColors:true,transparent:true,depthWrite:false,side:DoubleSide});
  falls.onBeforeCompile=shader=>{
    shader.uniforms.uRiver=time;
    shader.fragmentShader=`
      uniform float uRiver;
      float cascadeHash(vec2 p){
        vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float cascadeNoise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(cascadeHash(i),cascadeHash(i+vec2(1.,0.)),f.x),
          mix(cascadeHash(i+vec2(0.,1.)),cascadeHash(i+vec2(1.,1.)),f.x),f.y);
      }
    `+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec2 uv=vMapUv;
        float mist=step(1.5,uv.x);
        uv.x-=mist*2.;
        vec3 stream=texture2D(map,uv*vec2(1.8,.21)+vec2(.0,-uRiver*.35)).rgb;
        vec3 cloud=texture2D(map,uv*vec2(3.7,.39)+vec2(.0,-uRiver*.53)+stream.rg*.22).rgb;
        vec2 down=vec2(uv.x*18.+stream.r*1.6,uv.y*6.9-uRiver*5.14);
        float bubble=.38*cascadeNoise(down)+.38*cascadeNoise(down*2.83+cloud.r*2.)+.24*cascadeNoise(down*6.9);
        float sprayPattern=smoothstep(.19,.71,bubble);
        float drop=smoothstep(.09,.31,uv.x)*smoothstep(.12,.48,1.-uv.x)*(.98-uv.y*.37);
        float spray=1.-smoothstep(.05,.46,length(uv-.5));
        diffuseColor.rgb*=vec3(.29,.44,.48)+sprayPattern*vec3(.59,.49,.48);
        diffuseColor.a*=mix(drop*(.21+sprayPattern*.78),spray*(.41+sprayPattern*.43),mist);
      `);
  };
  for(let i=0;i<9;i++){
    const z=3+(i-4)*2.47,h=18.1+rng()*4.1,x=-79.2-rng()*2.1;
    rocks(ctx,x,z,5.9,6.8,h,0,false);
    const a=i*2.4;
    ctx.g.card(ctx.plates.bough,x,h+.37,z,8.23,5.1,'e',a,0x95b27c,'distant');
    curtain(ctx,x+2.81,h-.45,z,3.4,5.5,pi*.5);
    if(i===0||i===8)continue;
    const w=.81+rng()*1.44;
    const top=x+2.61;
    for(let j=0;j<7;j++){
      const p=(u,t)=>[top+3.47*Math.sqrt(t),h*(1-t)+.12,z+u*w*(1+t*.39)+sin(a)*t*.78];
      const s=j/7,t=(j+1)/7;
      builder.face('cascade',0xe4f3f4,p(-1,s),p(1,s),p(1,t),p(-1,t),[[0,s],[1,s],[1,t],[0,t]]);
    }
    for(let j=0;j<3;j++){
      const s=rng()*5+4.8;
      builder.card([2,0,3,1],top+4.4+rng()*2.18,rng()*1.36,z+rng(),s,s*.83,'e',0,0xc2ded5,'cascade');
    }
  }
  for(const s of sides){
    for(let j=0;j<8;j++){
      const x=-77.3+sin(2.35*j)*1.31,z=3.2+s*(7.63+j*3.9);
      const h=20.71-j*1.79+sin(j*1.7)*1.52;
      rocks(ctx,x,z,8.7,7.93,h,0,false);
      curtain(ctx,x+3.82,h*.96,z,7.32,h*.83,pi*.5);
      ctx.g.card(ctx.plates.bough,x,h+1,z,10.2,8.2,'e',j,0x85a66c,'distant');
    }
  }
  for(const m of builder.finish(root,surfaces.materials)){
    m.castShadow=false;m.renderOrder=m.material===water?1:2;
  }
  for(let i=0;i<92;i++){
    const x=rng()*146-73;
    if(Math.abs(x)<3.2||Math.abs(x+33.4)<2.73||Math.abs(x-29.2)<2.61)continue;
    const a=i%2?-1:1,z=jungleStream(x)+a*(jungleWidth(x)+rng()*.26-.15);
    const s=.21+rng()*.91;
    rocks(ctx,x,z,s,s*.71,s*(.14+rng()*.23),0,false);
    if(i%2)shrub(ctx,x,z+a*.59,.45+rng()*.61,i%7?'reeds':'taro',0,true);
  }
}
function gate(ctx,x,z,dir=1){
  const {g,physics}=ctx,frame=newFrame(),posts=[];
  for(const s of sides){
    const u=x+s*5.05,b=physics.add(u,3.11,z,.39,6.22,.42,'wood',221);
    b.group=frame;posts.push(b);
    g.own(b,()=>{
      g.box(u,3.09,z,.391,6.18,.42,teak,'wood');
      g.box(u,.429,z,.574,.858,.614,0x75766c,'concrete');
      g.bar([u,3.17,z],[u-s*1.46,4.54,z],.15,teak,'wood');
      g.box(u,1.14,z,.427,.389,.451,gold,'metal');
      g.box(u,2.53,z,.491,.59,.496,0x46534a,'metal');
      g.card('danger',u,2.53,z+.253*dir,.4,.49,dir>0?'s':'n');
      g.pipe([u,2.91,z],[u,5.53,z],.074,iron,'metal',8);
      g.box(u,5.52,z+dir*.411,.127,.123,.961,iron,'metal');
      g.box(u,5.491,z+dir*.901,.521,.192,.371,iron,'metal');
      g.box(u,5.384,z+dir*.901,.471,.036,.316,0xffe5a2,'light');
    });
  }
  const board=physics.add(x,5.059,z,10.86,1.083,.34,'metal',171);
  ctx.district.gates.push({x,z,dir,board,posts});
  support(frame,board,posts);
  g.own(board,()=>{
    g.box(x,5.08,z,10.86,1.079,.34,0x255648,'metal');
    g.box(x,4.51,z,11.12,.135,.462,teak,'wood');
    g.box(x,5.69,z,11.15,.193,.72,0x415243,'metal');
    for(const a of sides){
      placard(g,dir>0?'compound':'station',x,5.088,z+a*.184,5.37,.948,a>0?'s':'n');
      for(const v of sides)g.card('danger',x+v*3.68,5.08,z+a*.185,1.24,.46,a>0?'s':'n');
    }
    g.cable([x-5,6.01,z],[x+5,5.94,z],1.94,.021,dark,17);
    for(const u of [-4.38,3.94])curtain(ctx,x+u,5.79,z+.347*dir,2.52,1.26,u*.06);
  });
}

// A three-legged radio repeater acts as a landmark above the canopy.
function repeater(ctx,x,z,height){
  const {physics,g}=ctx;
  const frame=newFrame();
  let base;
  const point=(a,v)=>{
    const r=1.53-1.2*v/height;
    return [x+sin(a)*r,v,z+cos(a)*r];
  };
  const n=Math.ceil(height/2.5);
  for(let i=0;i<n;i++){
    const y=height*i/n,top=height*(i+1)/n;
    const span=1.9-1.43*i/n;
    const b=physics.add(x,(y+top)*.5,z,span,top-y,span,'metal',242);
    b.noCut=true;b.group=frame;
    if(base)base.above=b;
    base=b;
    g.own(b,()=>{
      const color=i%4<2?red:ivory;
      for(let j=0;j<3;j++){
        const a=j*TAU/3,c=(j+1)*TAU/3;
        const p=point(a,y),q=point(a,top),r=point(c,top);
        g.pipe(p,q,.072,color,'metal',7);
        g.bar(q,r,.091,color,'metal');
        g.bar(p,r,.061,color,'metal');
        g.bar(q,point(c,y),.062,color,'metal');
        if(!i)g.disc(p[0],.351,p[2],.318,.702,0xaaa796,'concrete',7);
      }
      for(let k=0;k<7;k++)g.box(x,y+(top-y)*k/7,z,.41,.025,.044,iron,'metal');
      for(const q of sides)g.box(x+q*.2,(y+top)*.5,z,.031,top-y,.036,iron,'metal');
      if(i===n-1){
        g.disc(x,top+1.29,z,.077,2.8,ivory,'paint',6);
        g.disc(x,top+2.73,z,.113,.196,0xff4c2f,'light',7);
        for(const q of sides)g.box(x+q*.61,top-.112,z,.241,2.36,.17,ivory,'metal');
      }
      if(i===n-3){
        const a=[x,y+.48,z+.86],q=[x,y+.48,z+1.86];
        g.pipe(a,q,.51,ivory,'metal',16,true,1.12);
        g.pipe([x,y+.48,z+1.83],[x,y+.48,z+1.91],1.072,0x82928c,'metal',16);
        g.pipe(q,[x,y+.48,z+2.65],.138,dark,'metal',7,true,.06);
        g.box(x,y+.5,z+2.57,.21,.24,.263,ivory,'paint');
      }
    });
  }
}

function fieldCamp(ctx){
  const {g}=ctx;
  helipad(ctx,6.7);
  const [x,z]=ctx.layout.vehicles[2];
  g.disc(x,-.082,z,7.71,.179,0xa7a799,'concrete',32);
  repeater(ctx,-24.13,47.75,22.6);repeater(ctx,33.6,-50.4,25.3);
  for(const [x,z,axis,len,rows] of [
    [-14.1,48.2,0,3.86,4],[17.4,46.4,1,4.53,5],[31.3,32.1,0,4.6,5],[-32.4,25.1,0,4.6,4],
    [-42.3,8.1,0,4.1,5],[9.1,10.2,0,3.8,5],[-30.2,-6.9,1,4.5,3],[35.6,2.6,1,4.7,4],
    [-18.8,-27,0,6.43,4],[9.3,-24,1,4.62,4],[34,-34.7,1,3.01,4],[34.6,-44,0,5,5],[-3,-37,0,6.21,4],[-18,-57,0,4.7,5]
  ]){
    const {p,dims}=facade(x,z,axis?'e':'s');
    let lower=null;
    for(let k=0;k<rows;k++){
      const y=(k+.5)*.248;
      const b=ctx.physics.add(x,y,z,...dims(len,.249,.248),'wood',78);
      if(lower)lower.above=b;lower=b;
      g.own(b,()=>{
        g.pipe(p(-len*.5-.012*k,y),p(len*.5+.024*(rows-k),y),.138,0x977d57,'bark',8,true,.127);
        for(const a of sides){
          const u=a*(len*.5-.35);
          g.box(...p(u,y,.139),...dims(.119,.261,.121),teak,'wood');
          g.bar(p(u-.094,y+.071,.184),p(u+.094,y-.073,.184),.029,iron,'metal');
        }
      });
    }
  }
  const poles=[[-13.3,50.4],[-14,29.8],[-11.2,8.8],[-12.7,-8.8],[-18.4,-26.1],[-29.1,-41.4]];
  let prior;
  for(const [x,z] of poles){
    const owner=ctx.physics.add(x,3.71,z,.172,7.42,.172,'wood',249);
    g.own(owner,()=>{
      g.disc(x,3.71,z,.104,7.42,0x967351,'bark',8);
      g.box(x,6.94,z,2.73,.148,.154,teak,'wood');
      g.disc(x,1.46,z,.11,.431,gold,'metal',8);
      for(const s of [-1,0,1]){
        g.disc(x+s,7.14,z,.071,.39,iron,'metal',8);
        if(prior)g.cable([x+s,7.22,z],[prior[0]+s,7.22,prior[1]],1.04+.12*s,.021,dark,12);
      }
    });
    prior=[x,z];
  }
}

function furnish(ctx){
  const {g,physics}=ctx;
  for(const [i,room] of ctx.woodCamps.entries()){
    const {x,z,w,d,h,top,deck,frame,faces,roof,sideExit}=room;
    const sign=i%2?1:-1,xx=x+sign*(w*.5-.79),zz=z+(sideExit?-d*.28:.32);
    const bench=physics.add(xx,h+.397,zz,.949,.8,1.965,'wood',94);
    support(frame,bench,[sign>0?deck.at(-1):deck[0]]);
    g.own(bench,()=>{
      const y=h+.817;
      g.box(xx,y-.056,zz,.984,.112,1.981,0xd2bb8c,'wood');
      for(const a of sides){
        for(const b of sides)g.box(xx+a*.412,h+.36,zz+b*.93,.065,.74,.065,dark,'metal');
        g.box(xx+a*.395,h+.213,zz,.066,.056,1.91,iron,'metal');
        g.box(xx,h+.203,zz+a*.91,.853,.059,.053,iron,'metal');
      }
      const sx=xx+sign*.218;
      // Receiver, aerial and cable coil. Bare equipment is intentionally
      // low enough to keep the adjacent firing window useful.
      g.box(sx,y+.128,zz-.48,.364,.257,.582,0x545e46,'metal');
      g.box(sx-sign*.181,y+.123,zz-.48,.044,.171,.531,dark,'paint');
      g.box(sx-sign*.207,y+.146,zz-.533,.01,.082,.137,0x99d5a4,'light');
      g.pipe([sx,y+.23,zz-.69],[sx+sign*.051,y+.797,zz-.65],.009,dark,'metal',5,true,.005);
      for(let j=0;j<4;j++)g.box(sx-sign*.218,y+.109,zz-.69+j*.157,.037,.038,.042,0x95a395,'metal');
      g.cable([sx-sign*.193,y+.124,zz-.25],[xx-sign*.33,y+.067,zz-.62],.08,.012,dark,8);
      g.box(xx-.1,y+.014,zz+.413,.452,.027,.673,0xbcb095,'wood',.148);
      g.box(xx-.103,y+.036,zz+.441,.406,.014,.587,ivory,'paint',.131);
      for(let j=0;j<4;j++)g.box(xx-.21+.062*j,y+.043,zz+.381,.017,.007,.321-j*.021,0x506045,'paint',.131);
      g.disc(sx,y+.077,zz+.741,.065,.154,0xb2bc9d,'metal',9);
      g.disc(sx,y+.156,zz+.741,.051,.006,0x332d22,'paint',9);
    });
    const storage=physics.add(x-sign*(w*.5-.91),h+.319,z+d*.5-.641,1.32,.639,.73,'metal',117);
    Object.assign(room,{bench,storage});
    support(frame,storage,[sign<0?deck.at(-1):deck[0]]);
    g.own(storage,()=>{
      const u=x-sign*(w*.5-.91),v=z+d*.5-.641;
      g.box(u,h+.309,v,1.32,.618,.73,0x6d7750,'metal');
      g.box(u,h+.582,v,1.363,.084,.769,0x3f4e40,'metal');
      for(let j=0;j<4;j++)g.box(u+(j-1.5)*.338,h+.328,v-.371,.047,.498,.027,iron,'paint');
      g.card('danger',u,h+.35,v-.391,.393,.14,'n');
    });
    const lamp=frame.slabs.find(b=>b.kind==='metal'&&Math.abs(b.y1-top-.133)<.001&&x>=b.x0&&x<=b.x1);
    if(lamp)g.own(lamp,()=>{
      for(const a of sides)g.box(x+.45*a,top-.11,z,.024,.29,.021,iron,'metal');
      g.box(x,top-.221,z,1.256,.092,.244,iron,'metal');
      for(const a of sides)g.box(x,top-.275,z+a*.062,1.168,.041,.057,0xffe8bf,'light');
      g.cable([x,top-.19,z],[x,top-.073,z+d*.51],.144,.009,dark,9);
    });
    for(let k=0;k<4;k++){
      const wall=faces[k],row=wall.grid[2],side=['s','n','w','e'][k];
      const j=(k+i)%2?1:row.length-2,b=row[j];
      if(!b)continue;
      const {p,bx}=wall,span=(k<2?w:d)/row.length;
      const u=(j+.5-row.length*.5)*span;
      g.own(b,()=>{
        const y=top-.486;
        if((k+i)%3===1){
          bx(u,y,.101,.747,.528,.068,0x746549,'wood');
          placard(g,'serviceWay',...p(u,y+.032,.143),.719,.401,side);
        }else{
          bx(u,y,.171,.73,.398,.211,0x66716d,'metal');
          for(let n=0;n<5;n++)bx(u,y-.116+n*.058,.286,.581,.017,.027,dark,'paint');
          g.cable(p(u+.34,y,.212),p(u-.514,top-.157,.145),.49,.015,iron,7);
        }
        if((i+k)%2===0)curtain(ctx,...p(u,top+.18,.823),2.17,.98,k<2?k*pi:k===2?-pi/2:pi/2);
        const front=['n','s','e','w'][k];
        bx(u,y,-.118,.724,.51,.082,roof,'metal');
        placard(g,'restrictedZone',...p(u,y,-.165),.678,.46,front);
      });
    }
  }
}

function understory(ctx){
  const {trees,g,plates,rng}=ctx;
  const patch=(x,z,radius,dense)=>{
    for(let i=0;i<(dense?14:8);i++){
      const a=2.4*i+x+z,dist=radius*(.55+rng()*.69),p=x+sin(a)*dist,q=z+cos(a)*dist;
      if(jungleWater(p,q))continue;
      const h=.163+rng()*.492;
      const col=tint(i%3?0xb7cb8e:0xa2c174,.72+rng()*.86);
      g.card(plates.reeds,p,h*.47,q,h*2.3,h,[sin(a),0,cos(a)],(rng()-.5)*.19,col,'frond');
      if(i%3===0){
        const s=.99+rng()*.76;
        g.card(plates.litter,p,.009,q,s,s*.91,'u',a,0xa39274,'frond');
      }
    }
    if(dense){
      const dir=rng()*TAU;
      shrub(ctx,x+cos(dir)*radius,z+sin(dir)*radius,.9+rng()*.29,'banana',0,true);
      shrub(ctx,x-cos(dir)*radius*.83,z-sin(dir)*radius*.83,.573+rng()*.38,'taro',0,true);
    }
  };
  for(const t of trees)patch(t.x,t.z,t.r+.787,t.hero);
  for(let j=0;j<82;j++){
    const x=-72+j*1.77,z=jungleStream(x)+(j%2?1:-1)*(jungleWidth(x)+rng()*.91+.03);
    if(Math.abs(x)<2.41||Math.abs(x+33.4)<2.21||Math.abs(x-29.2)<2.03)continue;
    patch(x,z,.41+rng()*.67,j%3===0);
  }
  // Edge vegetation closes gaps under the distant canopy and softens the
  // ridge transition in helicopter and long stream-side views.
  for(let i=0;i<184;i++){
    const a=i*2.39995,s=sin(a),t=cos(a),r=(70+rng()*9)/Math.max(Math.abs(s),Math.abs(t));
    const x=s*r,z=t*r;
    if(jungleWater(x,z))continue;
    const h=2.5+rng()*6.6;
    g.card(plates.bough,x,h*.41,z,h*1.61,h,[-s,0,-t],sin(a)*.32,0x91ae71,'distant');
    g.card(plates.reeds,x,h*.12,z,h*1.72,h*.42,[-s,0,-t],0,0x879d60,'distant');
  }
}

export function jungle(ctx){
  ctx.woodCamps=[];
  ctx.district={bridges:[],gates:[]};
  bridge(ctx,0,1.31,18.8,3.81,3.21,5.31,true);
  bridge(ctx,-33.4,-4.09,14.1,3.54,.83,1.64);
  bridge(ctx,29.2,7.22,17.1,3.19,2.81,4.52);
  cabin(ctx,-20,37,10,7,.68,red,'s','station',true);
  cabin(ctx,22,36,10,7,2.58,cyan);
  cabin(ctx,-42,19,9,7,.89,olive,'s','serviceWay',true);
  cabin(ctx,-19,14,9,6,2.58,cyan,'s','restrictedZone');
  cabin(ctx,43,19,10,7,.31,red,'n','station',true);
  cabin(ctx,-40,-21,10,8,2.63,red);
  cabin(ctx,1,-23,12,8,.87,olive,'s','compound',true);
  cabin(ctx,21,-20,8,6,.32,red,'s','serviceWay',true);
  cabin(ctx,41,-36,9,7,2.57,cyan,'n');
  cabin(ctx,-18,-45,12,7,.62,olive,'n','station',true);
  escarpments(ctx);
  flora(ctx);
  gate(ctx,0,45.21);gate(ctx,0,-47.21,-1);
  fieldCamp(ctx);
  river(ctx);
  furnish(ctx);
  understory(ctx);
}

export function jungleDetails(ctx,level){
  const {g,rng,trees,plates,basalt,woodCamps}=ctx;
  if(level===2){
    for(const [x,z,w,d,h] of basalt){
      const a=rng()*TAU;
      const s=x+sin(a)*w*.61,t=z+cos(a)*d*.61;
      if(jungleWater(s,t))continue;
      if(h>1.92){
        const size=1.3+rng()*1.26;
        g.pipe([s,0,t],[s,size*.51,t],.128,0x778142,'bark',6,true,.074);
        shrub(ctx,s,t,size,'banana',size*.49);
      }else shrub(ctx,s,t,.74+rng()*.62,'taro');
      for(let i=0;i<4;i++){
        const a=i*1.57;
        g.card(plates.litter,x+w*.61*sin(a),.014,z+d*.61*cos(a),3,2.42,'u',a,tint(0xd4b46a,.71+rng()*.35),'frond');
      }
    }
    for(const {x,z,w,d,h,deck} of woodCamps){
      for(const s of sides){
        g.own(deck[s>0?deck.length-1:0],()=>{
          for(let i=0;i<3;i++){
            const u=x+s*(w*.5-.83),v=z+d*.5+.58+i*.16;
            g.box(u,h+.155,v,.22,.31,.13,i%2?olive:iron,'metal');
            g.box(u,h+.327,v,.12,.054,.098,dark,'paint');
          }
        });
        shrub(ctx,x+s*(w*.5+.91),z+.61,.64+rng()*.74,'fern');
      }
    }
  }
  if(level===3){
    for(const t of trees){
      const {x,z,h,r,palm,hero,owner}=t;
      g.own(owner,()=>{
        const phase=rng()*TAU;
        for(let k=0;k<(hero?4:2);k++){
          const a=phase+k*2.4;
          const u=x+sin(a)*(r+1.17),v=z+cos(a)*(r+1.1);
          shrub(ctx,u,v,.31+rng()*.47,k%2?'fern':'reeds',0,true);
          g.card(plates.litter,u,.013,v,2.36,1.85,'u',a,0x9d845f,'frond');
        }
        if(!palm||!hero)return;
        for(let i=0;i<5;i++){
          const u=x+t.dx+sin(phase+i*1.4)*r,v=z+t.dz+cos(phase+i*1.4)*r;
          g.disc(u,h*.907,v,.119,.249,0x8f8237,'bark',5,.093);
        }
      });
    }
  }
  if(level===4){
    for(const t of trees){
      const {x,z,h,palm,owner,dx,dz}=t;
      if(palm)continue;
      g.own(owner,()=>{
        const a=rng()*TAU,u=x+dx+sin(a)*h*.16,v=z+dz+cos(a)*h*.16;
        g.cable([x+dx*.64,h*.81,z+dz*.64],[u,h*.91,v],h*.29,.038,0x48542e,14);
        vine(ctx,[u,h*.91,v],h*.483,a);
      });
    }
    for(let j=0;j<486;j++){
      const x=(rng()-.5)*142,z=(rng()-.5)*143;
      if(jungleWater(x,z)||Math.abs(x)<3.41)continue;
      const h=.21+rng()*.52;
      shrub(ctx,x,z,h,'reeds',0,true);
    }
  }
  if(level===5){
    for(const [x,z,w,d,h] of basalt){
      const phase=rng()*TAU;
      for(let i=0;i<7;i++){
        const a=phase+i*2.4,s=.08+rng()**2*.47;
        const u=x+sin(a)*(.41+w*.54),v=z+cos(a)*(.32+d*.54);
        const col=tint(0x81806b,.56+rng()*.671);
        g.disc(u,.036,v,s*.6,s*.36,col,'gneiss',5,s*.39);
        if(i%2)shrub(ctx,u,v,.23+rng()*.41,i%3?'taro':'fern',0,true);
      }
      if(h>1.91)shrub(ctx,x+.16,z,h*.27,'fern',h-.08,true);
    }
  }
}

