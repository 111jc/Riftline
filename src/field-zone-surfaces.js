import {
  MeshStandardMaterial,MeshBasicMaterial,CanvasTexture,TextureLoader,Texture,
  RepeatWrapping,SRGBColorSpace,DoubleSide,Vector2,Color,Mesh,PlaneGeometry,AdditiveBlending,RGFormat
} from 'three';
import encoded from './field-zone-textures.js';
import {randomSequence,TAU} from './field-mesh.js';

// Keep zone-specific scans out of VRAM when another location is loaded.
const sources={
  2:['snow_01','snow_05','metal_plate_03','hangar_concrete_floor'],
  3:['sandstone_blocks_05','cobblestone_pavement','sand_01'],
  4:['metal_plate_03'],
  5:['metal_plate_03','hangar_concrete_floor'],
  // The creek reuses the common gravel and cliff scans plus the optional
  // high-resolution aggregate set, avoiding two additional urban uploads.
  6:[],
  7:['hangar_concrete_floor','cobblestone_pavement','metal_plate_03']
};
function makeScans(zone,s){
  const pending=[s.ready],bank={},loader=new TextureLoader();
  for(const name of sources[zone]){
    const set=bank[name]={};
    for(const [key,url] of Object.entries(encoded[name])){
      let done;
      const t=typeof document==='undefined'?new Texture():loader.load(url,()=>done(),undefined,()=>done());
      if(typeof document!=='undefined')pending.push(new Promise(resolve=>done=resolve));
      t.name='Location / '+name+' '+key;
      t.colorSpace=key==='diff'?SRGBColorSpace:'';
      if(key==='arm')t.format=RGFormat;
      t.wrapS=t.wrapT=RepeatWrapping;t.anisotropy=key==='diff'?4:2;
      s.zoneTextures.add(t);set[key]=t;
    }
  }
  s.zoneBank=bank;s.ready=Promise.all(pending);
  return bank;
}

// Original hand-lettered wayfinding, ceramicwork, upholstery and architectural
// lattice stencils. Every panel shares an atlas and a single material batch.
function printed(zone,s){
  const size=1024,rects=s.atlas.rects,rng=randomSequence(zone*1177);
  const canvas=typeof document==='undefined'?null:document.createElement('canvas');
  if(canvas)canvas.width=canvas.height=size;
  const c=canvas?.getContext('2d');
  const warm='#efe1c5',dark='#152832',gold='#d29d44',rust='#a63d27',jade='#126568',blue='#165186';
  const fill=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
  const line=(pts,col,width=4)=>{
    c.lineWidth=width;c.strokeStyle=col;c.beginPath();c.moveTo(...pts[0]);
    for(const p of pts.slice(1))c.lineTo(...p);c.stroke();
  };
  const text=(label,x,y,font,color,width,fontname='Arial Black,Arial,Microsoft YaHei,sans-serif')=>{
    c.font='900 '+font+'px '+fontname;c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;
    c.fillText(label,x,y,width);
  };
  function panel(key,x,y,w,h,fn,wear=0){
    rects[key]=[(x+3)/size,1-(y+h-3)/size,(x+w-3)/size,1-(y+3)/size];
    if(!c)return;
    c.save();c.translate(x,y);c.beginPath();c.rect(1,1,w-2,h-2);c.clip();
    fn(w,h);
    c.globalCompositeOperation='source-atop';
    for(let k=0;k<wear;k++){
      fill(rng()*w,rng()*h,1+Math.pow(rng(),3)*20,1+rng()*2,rng()<.46?'rgba(234,225,200,.24)':'rgba(41,28,19,.24)');
    }
    c.restore();
  }
  const brand=[
    null,null,
    ['霜 脊 前 哨','F R O S T   /   3 1','NORTH   •   AIR   COMMAND','#156076','#fa6a26'],
    ['琥 珀 城','A M B E R   F O R T','ARCHIVE   •   OLD   QUARTER','#144844','#dbaa59'],
    ['零 号 船 坞','D R Y D O C K   0 0','NAVAL   REPAIR   YARD','#074f67','#fe8644'],
    ['熔 铸 工 坊','H O T   F O R G E','FOUNDRY   /   ROLLING  MILL','#653525','#ffb549'],
    ['翡 翠 雨 林','C A N O P Y','TROPICAL   •   FIELD STATION','#164a3c','#eeac3b'],
    ['日 曜 中 环','M E R I D I A N','MERIDIAN   •   TRANSIT','#00415c','#ffba46']
  ][zone];
  const nameplates=[
    ['compound',brand[0],brand[1]],
    ['serviceWay',zone===2?'机库通道':zone===3?'旧市集':zone===4?'船台通道':zone===6?'林间栈道':zone===7?'中央大道':'轧钢车间',zone===2?'HANGAR   /   02':zone===3?'MARKET   WALK':zone===4?'SLIPWAY   /   B':zone===6?'TRAIL  B':zone===7?'CENTRAL   AVE':'ROLLING   /   08'],
    ['station',zone===2?'北坡中继站':zone===3?'琥珀驿站':zone===4?'起重控制室':zone===6?'林区观测站':zone===7?'中环站':'熔炉调度台',brand[2]],
    ['restrictedZone',zone===2?'风雪封路':zone===3?'钟楼广场':zone===4?'当心坠落':zone===6?'急流险滩':zone===7?'施工绕行':'高温熔池',zone===2?'AVALANCHE   ZONE':zone===3?'THE   BELL   COURT':zone===4?'DANGER   /   FALL':zone===6?'RIVER   CROSSING':zone===7?'ROAD   CLOSED':'DANGER   /   1480 °C']
  ];
  for(let n=0;n<4;n++){
    const [key,title,sub]=nameplates[n];
    panel(key,n%2*512,(n>>1)*128,512,128,()=>{
      fill(0,0,512,128,n===3&&zone!==3?rust:brand[3]);
      fill(7,7,498,4,warm);fill(7,117,498,4,warm);
      fill(15,17,72,94,brand[4]);
      const digit=(['31','17','00','08','64','12'])[zone-2];
      text(n===0?digit:n===2?'↑':n===3?'!':'›',51,67,61,dark,65);
      text(title,292,50,56,warm,377);
      text(sub,291,96,21,warm,384,'Consolas,monospace');
    },313);
  }
  const star=(x,y,r,col,edge,points=8)=>{
    const p=[];for(let i=0;i<=2*points;i++){const a=i*Math.PI/points,rr=r*(i%2?.59:1);p.push([x+rr*Math.sin(a),y+rr*Math.cos(a)])}
    line(p,edge,6);c.fillStyle=col;c.fill();
  };
  panel('mosaic',0,256,256,256,()=>{
    fill(0,0,256,256,'#e0c38e');
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      const x=i*64+32,y=j*64+32;
      star(x,y,32,(i+j)%2?jade:blue,dark);
      star(x,y,12,warm,gold,4);
    }
  },228);
  panel('jali',256,256,256,256,()=>{
    for(let i=-5;i<=5;i++){
      line([[0,i*44],[256,i*44+256]],'#794421',7);
      line([[0,256-i*44],[256,-i*44]],'#754724',7);
    }
    for(let x=0;x<256;x+=44)for(let y=0;y<256;y+=44)star(x,y,11,'#9f7047','#503521',4);
  },140);
  for(let t=0;t<2;t++)panel(t?'rugBlue':'rugRed',512+t*256,256,256,256,()=>{
    fill(0,0,256,256,t?'#0e464d':'#8d3122');
    for(let i=0;i<5;i++){
      const pad=i*5+6;c.lineWidth=i%2?1.5:3.4;c.strokeStyle=i%2?gold:warm;c.strokeRect(pad,pad,256-pad*2,256-pad*2);
    }
    for(let i=0;i<5;i++)for(let j=0;j<5;j++)star(46+i*41,46+j*41,17,(i+j)%2?rust:jade,gold,4);
    star(128,128,89,t?jade:rust,warm,4);star(128,128,53,t?rust:jade,gold);
    star(128,128,24,warm,dark,6);
  },507);
  panel('pineCut',0,512,256,512,()=>{
    fill(124,34,8,477,'#41362f');
    const snowy=zone===2;
    for(let i=76;i>=0;i--){
      const y=16+i*5.51,w=(i/76)**.79*(76+rng()*44)+1;
      for(const a of [-1,1]){
        const l=w*(.71+rng()*.39);
        const xx=126+a*l;
        line([[126,y],[126+a*l*.65,y+18],[xx,y+41]],'#314039',4.6);
        for(let j=0;j<l;j+=2.2){
          const sx=126+a*j,sy=y+(j/l)**1.66*33+rng()*8;
          const len=(1-j/l)*12+6+rng()*14;
          line([[sx,sy-4],[sx+a*len*.41,sy+len*.63],[sx+a*len*.61,sy+len]],rng()<.58?'#1d3935':'#325348',3.53);
          if(snowy&&rng()<.7)line([[sx-1,sy],[sx+a*len*.29,sy+len*.29]],rng()<.67?'#d9eaf2':'#9db5c1',3.1+rng()*4.6);
        }
      }
    }
  });
  panel('frond',256,512,256,512,()=>{
    if(zone===2){
      line([[128,512],[124,297],[137,10]],'#323e39',8);
      for(let i=0;i<69;i++)for(const side of [-1,1]){
        const y=49+i*6.42,l=(ry=>Math.pow(Math.sin(ry*Math.PI),.52))((y+12)/561);
        const x0=128+(rng()-.5)*7,a=side*(48+rng()*61)*l,b=-(41+rng()*54);
        line([[x0,y],[x0+a,y+b]],'#213c38',3.27);
        for(let j=0;j<11;j++){
          const t=j/11,x=x0+t*a,z=y+b*t;
          const u=side*(4+rng()*17),v=9+rng()*28;
          line([[x,z],[x+u,z-v]],rng()>.47?'#214338':'#416454',3.53);
          if(rng()>.3)line([[x,z-5],[x+u*.83,z-v*.73]],rng()>.5?'#b9d2df':'#d7e6ed',2.4+rng()*5.06);
        }
      }
      return;
    }
    line([[128,512],[128,0]],'#667942',6);
    for(let j=0;j<79;j++)for(const side of [-1,1]){
      const y=22+j*6;
      if(rng()<.065)continue;
      const w=(99+rng()*25)*Math.sin(y/512*Math.PI)**.54;
      const x=128+w*side,tipY=y-w*(.57+rng()*.28);
      line([[127,y],[128+w*.44*side,y-w*.48],[x,tipY]],rng()>.4?'#799047':'#4c632f',4.1+rng()*4.3);
      line([[127,y],[128+w*.43*side,y-w*.48],[x,tipY]],rng()>.42?'#88984d':'#66723b',1.75);
    }
  });
  panel('navigation',512,512,256,256,()=>{
    fill(0,0,256,256,brand[3]);
    c.save();c.translate(128,126);
    const n=zone===2?6:8;
    for(let j=0;j<n;j++){
      c.rotate(TAU/n);line([[0,-10],[0,-94]],warm,8);
      line([[-26,-66],[0,-41],[26,-66]],warm,7);
    }
    c.restore();
    star(128,126,31,brand[4],brand[3]);
    text('F  /  R',128,236,15,warm,108);
  },210);
  panel('coilSteel',768,512,256,256,()=>{
    c.fillStyle='#373b3b';c.beginPath();c.arc(128,128,125,0,TAU);c.fill();
    for(let r=37;r<123;r+=2.6){
      const a=87+Math.floor(rng()*82);
      c.lineWidth=1.69;c.strokeStyle='rgb('+a+','+(a-4)+','+(a-9)+')';c.beginPath();c.arc(128,128,r,0,TAU);c.stroke();
    }
    c.fillStyle='#101716';c.beginPath();c.arc(128,128,35,0,TAU);c.fill();
    c.save();c.translate(128,128);
    for(let j=0;j<4;j++){c.rotate(TAU/4);fill(-3,34,6,90,'#292f2e');}
    c.restore();
  },290);
  panel('meshFloor',512,768,256,256,()=>{
    fill(0,0,256,256,'#242b2d');
    for(let i=0;i<256;i+=16){
      fill(i,0,6,256,'#788381');fill(i,0,2,256,'#a59b8a');
      fill(0,i,256,3,'#7a7d79');
    }
  },250);
  panel('heatHalo',768,768,256,256,()=>{
    const grad=c.createRadialGradient(128,128,0,128,128,127);
    grad.addColorStop(0,'rgba(255,248,186,.98)');grad.addColorStop(.15,'rgba(255,138,53,.69)');
    grad.addColorStop(.32,'rgba(250,69,24,.35)');grad.addColorStop(.72,'rgba(236,40,8,.08)');grad.addColorStop(1,'rgba(233,54,0,0)');
    fill(0,0,256,256,grad);
  });
  const t=canvas?new CanvasTexture(canvas):new Texture();
  t.colorSpace=SRGBColorSpace;t.anisotropy=4;s.zoneTextures.add(t);
  s.materials.print=new MeshStandardMaterial({map:t,vertexColors:true,roughness:.81,alphaTest:.38,side:DoubleSide,polygonOffset:true,polygonOffsetUnits:-1,polygonOffsetFactor:-1});
  s.materials.fabric=new MeshStandardMaterial({map:s.bank.concrete_wall_008.diff,color:new Color(3.23,3.51,4.21),side:DoubleSide,roughness:.958,metalness:0,vertexColors:true});
  s.materials.halo=new MeshBasicMaterial({map:t,vertexColors:true,side:DoubleSide,depthWrite:false,transparent:true,opacity:.41,blending:AdditiveBlending});
  s.materials.halo.forceSinglePass=true;
}
function frozen(s,bank) {
  const {diff,nor_gl}=bank.snow_01;
  for(const key of ['concrete','metal','paint','wood','steelDeck']){
    const material=s.materials[key];
    const prior=material.onBeforeCompile;
    material.onBeforeCompile=(shader,r)=>{
      prior.call(material,shader,r);
      shader.uniforms.frostSkin={value:diff};
      const vars='varying vec3 snowPos; varying float capUp;\n';
      shader.vertexShader=vars+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        snowPos=position;
        capUp=max(0.,normal.y);
      `);
      shader.fragmentShader='uniform sampler2D frostSkin;\n'+vars+shader.fragmentShader
        .replace('#include <color_fragment>',`
          #include <color_fragment>
          float windScour=texture2D(frostSkin,snowPos.xz*.266+snowPos.y*.18).r;
          float frostLevel=smoothstep(.44,.91,capUp)*smoothstep(.45,1.,snowPos.y+windScour*.32);
          float frost=clamp(frostLevel*(.59+windScour*.63),.0,.95);
        `).replace('#include <normal_fragment_begin>',`
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.58,.682,.763)*(.55+.74*windScour),frost);
          roughnessFactor=mix(roughnessFactor,.9,frost);metalnessFactor*=1.-frost;
          #include <normal_fragment_begin>
        `);
    };
    material.customProgramCacheKey=()=>'ice-cap/'+key+'/'+s.detail.q;
  }
  const stone=s.materials.stone,prior=stone.onBeforeCompile;
  stone.onBeforeCompile=(shader,r)=>{
    prior.call(stone,shader,r);
    shader.uniforms.frostSkin={value:diff};
    shader.fragmentShader='uniform sampler2D frostSkin;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float luma=dot(diffuseColor.rgb,vec3(.29,.56,.15));
      vec2 snowPlane=vec2(cliffPos.x+cliffPos.z*.711,cliffPos.y+cliffPos.z*.27);
      float iceWind=texture2D(frostSkin,snowPlane/16.2).g;
      float drift=smoothstep(.26,.81,cliffAxis.y+(iceWind-.52)*.73+cliffPos.y*.0033);
      vec3 crag=vec3(.39,.52,.67)*min(.94,luma*2.91);
      diffuseColor.rgb=mix(crag,vec3(.61,.722,.82)*(.52+iceWind*.8),drift);
    `);
  };
  stone.customProgramCacheKey=()=>'ice-peaks/'+s.detail.q;
}
export function siteMaterials(s,zone){
  s.zoneTextures=new Set();
  const bank=makeScans(zone,s);
  printed(zone,s);
  const pbr=(maps,c,rough=.91,metal=0,strength=.81)=>{
    const args={map:maps.diff,normalMap:maps.nor_gl,normalScale:new Vector2(strength,strength),color:new Color(...c),roughness:rough,metalness:metal,vertexColors:true};
    if(maps.arm)Object.assign(args,{roughnessMap:maps.arm,aoMap:maps.arm,aoMapIntensity:.71});
    return new MeshStandardMaterial(args);
  };
  if(bank.metal_plate_03)s.materials.steelDeck=pbr(bank.metal_plate_03,[6.2,6.8,7.2],.82,.43,.81);
  if(bank.hangar_concrete_floor)s.materials.slab=pbr(bank.hangar_concrete_floor,[10.4,10.2,9.5],.94,0,.76);
  if(zone===2){
    s.materials.snow=pbr(bank.snow_01,[1.25,1.39,1.63],.93,0,.68);
    frozen(s,bank);
  }
  if(zone===3){
    s.materials.block=pbr(bank.sandstone_blocks_05,[1.27,1.32,1.46],.99,0,1.04);
    s.materials.pavers=pbr(bank.cobblestone_pavement,[3.07,2.89,2.52],.93,0,1);
    s.materials.ochre=pbr(bank.sand_01,[1.11,1.13,1.2],.94,0,.66);
    s.materials.render=pbr(s.bank.concrete_wall_008,[2.81,3.14,4.17],.99,0,.95);
    for(const [kind,m] of [['block',s.materials.block],['render',s.materials.render]]){
      m.customProgramCacheKey=()=>'amber-wear/'+kind+'/'+Math.min(2,s.detail.q);
      s.detail.changing.push(m);
      m.onBeforeCompile=shader=>{
        const weathered=s.detail.q>=2;
        shader.uniforms.oldStone={value:s.bank.cliff_side.diff};
        shader.uniforms.oldSand={value:bank.sand_01.diff};
        shader.vertexShader='varying vec3 vMasonry;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvMasonry=position;');
        shader.fragmentShader='uniform sampler2D oldStone,oldSand;varying vec3 vMasonry;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
          #include <map_fragment>
          vec2 stoneUV=vec2(vMasonry.x+vMasonry.z*.731,vMasonry.y+vMasonry.z*.173);
          vec3 age=texture2D(oldStone,stoneUV/7.64).rgb;
          float baseGrime=1.-smoothstep(.07,1.8,vMasonry.y+age.g-.16);
          float runOff=texture2D(oldSand,stoneUV*vec2(.76,.117)).g;
          diffuseColor.rgb*=mix(vec3(.97,.97,.94),vec3(.57,.49,.42),baseGrime);
          diffuseColor.rgb*=clamp(.683+age.g*.83+runOff*.72,.676,1.13);
          ${weathered?`
            float flake=texture2D(oldSand,stoneUV*.54).g;
            float pit=1.-smoothstep(.09,.23,flake+age.g*.36);
            diffuseColor.rgb*=mix(vec3(1.),vec3(.65,.589,.497),pit);
          `:''}
        `);
      };
    }
  }
}
export function siteGround(root,s,zone,mask,extent){
  const bank=s.zoneBank;
  const a=zone===6?s.bank.sandy_gravel_02:zone===7?s.bank.asphalt_02:zone===2?bank.snow_01:zone===3?bank.sand_01:bank.hangar_concrete_floor;
  const b=zone===6?s.bank.cliff_side:zone===7?bank.cobblestone_pavement:zone===2?bank.snow_05:zone===3?bank.cobblestone_pavement:bank.metal_plate_03;
  const under=zone===6?s.bank.asphalt_02:zone===7||zone===2?bank.hangar_concrete_floor:s.bank.sandy_gravel_02;
  const material=new MeshStandardMaterial({map:a.diff,normalMap:a.nor_gl,roughness:1,metalness:.018});
  material.customProgramCacheKey=()=>'siteRoad/'+zone+'/'+s.detail.q;
  s.detail.changing.push(material);
  material.onBeforeCompile=shader=>{
    const hi=s.detail.q>=3,max=s.detail.q>=5;
    const bankGravel=zone===6&&s.detail.bank.rocks_ground_05||b;
    const grit=zone===6&&s.detail.bank.gravel_road||under;
    Object.assign(shader.uniforms,{
      districtMask:{value:mask},overprint:{value:bankGravel.diff},overNormal:{value:bankGravel.nor_gl},overARM:{value:b.arm},
      baseARM:{value:a.arm},underlay:{value:grit.diff},underNormal:{value:grit.nor_gl}
    });
    shader.fragmentShader='uniform sampler2D districtMask,overprint,overNormal,overARM,baseARM,underlay,underNormal;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec4 area=texture2D(districtMask,vMapUv);
        vec2 loc=(vMapUv-.5)*${(extent*2).toFixed(3)};
        vec2 floorUv=loc/${zone===2?'3.51':zone===3?'3.03':'4.82'};
        vec2 altUv=loc/${zone===2?'3.54':zone===3?'3.42':'2.14'};
        vec2 deckUv=loc/4.21;
        ${zone===6?`
        altUv=mat2(.8253,-.56465,.56465,.8253)*loc/3.39;
        deckUv=mat2(.9511,.3090,-.3090,.9511)*loc/2.62;
        `:''}
        vec3 baseCoat=texture2D(map,floorUv).rgb;
        vec3 topCoat=texture2D(overprint,altUv).rgb;
        vec3 underCoat=texture2D(underlay,deckUv).rgb;
        vec3 baseN=texture2D(normalMap,floorUv).rgb*2.-1.;
        vec3 topN=texture2D(overNormal,altUv).rgb*2.-1.;
        vec3 subN=texture2D(underNormal,deckUv).rgb*2.-1.;
        vec3 basePBR=texture2D(baseARM,floorUv).rgb;
        vec3 topPBR=texture2D(overARM,altUv).rgb;
        vec3 layerNormal=baseN;
        float matte=basePBR.g;
        float wet=0.;
        float metalDeck=0.;
        float indoors=1.-smoothstep(.0,.11,area.a);
        float edgeGrime=1.-smoothstep(.38,.78,area.g);
        ${zone===2?`
        float tire=1.-smoothstep(2.81,4.85,abs(loc.x)+(area.b-.5)*1.81);
        float ice=smoothstep(.35,.71,area.b+topCoat.r*.06)*tire;
        float drift=smoothstep(.19,.78,area.r*.59+area.a*.59-.16*baseCoat.g);
        float heavyTrack=clamp(tire*(.56+area.b*.62),0.,1.);
        vec3 powder=baseCoat*vec3(.971,1.11,1.23);
        vec3 ruts=topCoat*vec3(.863,.96,1.07);
        vec3 rock=underCoat*vec3(5.61,6.65,7.64);
        vec3 tread=mix(powder,ruts,heavyTrack);
        float icepack=clamp(indoors+(drift*.48+ice*.14)*smoothstep(.128,.47,area.b),0.,1.);
        diffuseColor.rgb*=mix(tread,rock,icepack)*(.82+.29*area.b)*area.g;
        layerNormal=mix(mix(baseN,topN,heavyTrack),subN,icepack);
        layerNormal.xy*=.82;
        wet=ice*.59*(1.-indoors);
        matte=mix(.91,.64,icepack);
        `:zone===3?`
        vec2 ang=mat2(.81,-.58,.58,.81)*floorUv*.44;
        vec3 dust=texture2D(map,ang).rgb;
        float paved=clamp(area.r*.74+area.b*.5+(topCoat.g-.09)*.65-.19,0.,1.);
        paved=mix(paved,1.,indoors);
        float threshold=smoothstep(.25,.75,paved);
        vec3 sand=mix(baseCoat*vec3(1.16,1.14,1.13),underCoat*vec3(1.11,1.28,1.27),.28);
        vec3 paving=topCoat*vec3(2.93,2.47,1.96)*(.79+topPBR.r*.24);
        diffuseColor.rgb*=mix(sand,paving,threshold)*(.67+area.b*.39+dust.g*.51)*area.g;
        layerNormal=mix(baseN,topN,threshold);
        matte=mix(.93,.83,threshold);
        `:zone===6?`
        float river=4.1*sin((loc.x+9.)*.061)-3.16*cos((loc.x-3.)*.145)+2.;
        float wetEdge=abs(-loc.y-river)-3.62-.68*sin(loc.x*.102);
        // The two gravel scales and coarse height field are independent;
        // damp peat creeps over the shoulders of the packed service tracks.
        vec3 mineral=texture2D(map,deckUv*2.71+vec2(.81,.42)).rgb;
        float lithic=smoothstep(.049,.279,topCoat.g);
        float swirl=texture2D(map,altUv*.29+vec2(.12,.36)).g;
        float scree=texture2D(baseARM,floorUv*2.22).g;
        float humus=clamp(.44*area.b+.28*area.a+.126*lithic+
          (swirl-.13)*1.31+(.68-scree)*.46+sin(loc.x*.59+loc.y*.64)*.114,.0,1.);
        float bankWet=1.-smoothstep(-1.16,3.84,wetEdge+humus*1.86);
        float moss=smoothstep(.239,.54,humus+baseCoat.g*.56-area.r*.41);
        vec3 gritTint=underCoat*${s.detail.q>=2?'vec3(1.41,1.31,1.09)':'vec3(2.82,2.42,2.03)'};
        vec3 wetClay=baseCoat*vec3(1.09,.915,.782);
        float wear=clamp(.29+.43*lithic-.23*area.r,.12,.64);
        vec3 loam=mix(wetClay,gritTint,wear);
        loam*=mix(vec3(1.),mix(vec3(.5,.88,.36),vec3(.27,.68,.29),humus),moss);
        float shelf=smoothstep(.32,.71,humus+topCoat.r*.59+bankWet*.38);
        vec3 stoneMix=topCoat*${hi?'vec3(.966,.923,.716)':'vec3(1.36,1.49,1.51)'};
        vec3 dirt=mix(loam,stoneMix,shelf*mix(.32,.85,bankWet));
        float slope=abs(loc.x+sin(loc.y*.116)*.71+sin(loc.y*.34)*.187);
        float rut=(1.-smoothstep(.086,.328,abs(slope-.896)+.13*(lithic-.5)))
          *area.r*(1.-bankWet)*smoothstep(16.,31.,abs(loc.y));
        float tread=.5+.5*sin(loc.y*24.1+abs(slope-.896)*21.);
        dirt*=clamp(.415+area.b*.381+min(.43,mineral.g*1.59)+lithic*.273,.49,1.47);
        dirt*=1.-rut*(.16+tread*.12);
        float pool=smoothstep(.608,.754,area.a*.44+area.b*.34+swirl*.61+rut*.16+(1.-moss)*.12);
        diffuseColor.rgb*=dirt*area.g*(1.-pool*.228);
        layerNormal=mix(mix(baseN,subN,.59),topN,shelf*.73);
        layerNormal.xy*=1.24+humus*.39;
        layerNormal.x+=sin(loc.y*24.1)*rut*.092;
        matte=clamp(.76+.196*basePBR.g-.079*lithic,.68,.96);
        wet=clamp(.117+pool*.79+bankWet*.61+edgeGrime*.093+.07*humus,.09,.91);
        `:zone===7?`
        float road=1.-smoothstep(5.21,5.38,min(abs(loc.x),abs(loc.y)));
        float seams=step(.493,max(abs(fract(loc.x/1.84)-.5),abs(fract(loc.y/1.84)-.5)));
        vec3 walk=topCoat*vec3(2.31,2.48,2.6)*(.97-.29*seams);
        vec3 tarmac=baseCoat*vec3(1.92,2.08,2.18);
        vec3 paving=mix(walk,tarmac,road);
        diffuseColor.rgb*=mix(paving,underCoat*7.15,indoors)*(.86+.29*area.b)*area.g;
        layerNormal=mix(mix(topN,baseN,road),subN,indoors);
        matte=.82;wet=.19*smoothstep(.61,.87,area.b);
        `:`
        vec2 measure=abs(fract((loc+vec2(.9,1.57))/vec2(4.32,4.69))-.5);
        float seam=smoothstep(.495,.499,max(measure.x,measure.y));
        float service=smoothstep(8.41,8.5,abs(loc.x))*(1.-smoothstep(9.44,9.53,abs(loc.x)));
        float press=smoothstep(.51,.73,area.b+baseCoat.r*.47);
        vec3 ash=baseCoat*vec3(7.69,7.47,7.22)*(.67+area.b*.48);
        vec3 lane=topCoat*vec3(4.23,4.69,5.15);
        float radial=1.-smoothstep(4.4,14.,length(loc));
        float slag=1.-smoothstep(.05,.31,underCoat.g);
        vec3 scorch=mix(vec3(.845,.75,.69),vec3(.32,.276,.23),slag*radial);
        diffuseColor.rgb*=mix(ash*scorch,lane,service)*area.g*(1.-.62*seam);
        layerNormal=mix(baseN,topN,service);
        wet=.48*press;metalDeck=.51*service;
        matte=mix(.8,.52,service);
        totalEmissiveRadiance+=vec3(.087,.012,.001)*radial*radial;
        `}
        ${hi?`
        vec3 fineN=texture2D(normalMap,floorUv*3.799).xyz*2.-1.;
        layerNormal.xy+=fineN.xy*.28;
        diffuseColor.rgb*=1.-edgeGrime*.073;
        `:''}
        ${max?`
        float scratch=texture2D(baseARM,floorUv*vec2(1.88,4.027)).g;
        layerNormal.xy+=subN.xy*.18;matte+=(scratch-.75)*.16;
        `:''}
      `)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(matte*(1.-wet*.72),.115,.985);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=.012+metalDeck;')
      .replace('#include <normal_fragment_maps>','layerNormal.xy*=1.-wet*.61;normal=normalize(tbn*normalize(layerNormal));');
  };
  const floor=new Mesh(new PlaneGeometry(extent*2,extent*2).rotateX(-Math.PI*.5),material);
  floor.receiveShadow=true;floor.name='Roadbed';root.add(floor);
}

