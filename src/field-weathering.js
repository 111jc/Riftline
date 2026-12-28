import {Texture,TextureLoader,RepeatWrapping,SRGBColorSpace,RGFormat,RedFormat} from 'three';
import scans from './field-textures-hd.js';

// Higher grades only. The encoded data is part of the offline package, but
// images are decoded lazily and the WebGL textures belong to this one field.
const requirements={
  concrete_wall_007:2, road_damaged:2, gravel_road:2,
  rusty_metal_04:3, rocks_ground_05:3, peeling_painted_wall:4
};
export function detailResources(base,zone=0) {
  const bank={},cpu={};
  const road=zone===0||zone===1||zone===4;
  let closed=false;
  const fallback={concrete_wall_007:'concrete_wall_008',road_damaged:'asphalt_02',gravel_road:'sandy_gravel_02',
    rusty_metal_04:'rusty_metal_sheet',rocks_ground_05:'sandy_gravel_02',peeling_painted_wall:'concrete_wall_008'};
  const loader=new TextureLoader();
  const state={q:1,bank,ready:Promise.resolve(),changing:[]};
  state.load=q=>{
    const promises=[];
    for(const [id,min] of Object.entries(requirements)){
      // Other terrains have their own ground shader. Road colour is still
      // used for weathering paint, while relief and ARM are never sampled.
      const needed=q>=min&&(id!=='gravel_road'||q<3||road||zone===6);
      if(!needed){
        if(bank[id]) {
          const textures=bank[id];
          for(const tex of Object.values(textures))tex.dispose();
          // Permit rapid preset toggles without an extra decode, then let
          // the browser reclaim large decoded surfaces on a real downgrade.
          if(!closed&&typeof window!=='undefined'){
            const timer=setTimeout(()=>{delete cpu[id]},1450);
            cpu[id]={timer,textures};
          }
          delete bank[id];
        }
        continue;
      }
      if(!bank[id]&&cpu[id]){
        clearTimeout(cpu[id].timer);
        bank[id]=cpu[id].textures;delete cpu[id];
        for(const t of Object.values(bank[id]))if(t.image)t.needsUpdate=true;
      }
      if(!bank[id]) {
        const images=bank[id]={};
        for(const [name,url] of Object.entries(scans[id])){
          if(!road&&id==='road_damaged'&&name!=='diff')continue;
          let done;
          const wait=new Promise(resolve=>done=resolve);
          const temporary=base[fallback[id]]?.[name]?.image;
          const decoded=loaded=>{
            // A live profile change can render the local cube probe while
            // the HD WebP is decoding. A 1K placeholder and a 2K final scan
            // must never share immutable WebGL texture storage.
            if(bank[id]===images&&temporary&&(temporary.width!==loaded.image.width||temporary.height!==loaded.image.height)){
              loaded.dispose();loaded.needsUpdate=true;
            }
            done();
          };
          const t=typeof document==='undefined'?new Texture():loader.load(url,decoded,undefined,()=>done());
          if(typeof document==='undefined')done();
          // A cold live upgrade keeps sampling the 1K equivalent during the
          // asynchronous WebP decode. TextureLoader swaps in the final image.
          if(temporary&&!t.image){t.image=temporary;t.needsUpdate=true;}
          t.userData.decode=wait;t.colorSpace=name==='diff'?SRGBColorSpace:'';
          if(name==='arm')t.format=id==='rusty_metal_04'?RedFormat:RGFormat;
          t.wrapS=t.wrapT=RepeatWrapping;t.name=id+' '+name;images[name]=t;
        }
      }
      for(const t of Object.values(bank[id])) {
        const anisotropy=(q>=5?12:q>=4?8:4)/(t.colorSpace===SRGBColorSpace?1:2);
        if(t.anisotropy!==anisotropy){t.anisotropy=anisotropy;if(t.image)t.needsUpdate=true;}
        promises.push(t.userData.decode);
      }
    }
    state.ready=Promise.all(promises);
    state.q=q;
    return state.ready;
  };
  state.close=()=>{
    if(closed)return;
    closed=true;
    state.load(1);
    for(const key of Object.keys(cpu)){clearTimeout(cpu[key].timer);delete cpu[key]}
  };
  return state;
}

function sample(shader,name,tex){
  shader.uniforms[name]={value:tex};
  shader.fragmentShader='uniform sampler2D '+name+';\n'+shader.fragmentShader;
}
function vary(shader) {
  const prefix='varying vec3 fPos,fAxis;\n';
  shader.vertexShader=prefix+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    fPos=position;
    fAxis=abs(normal);
  `);
  shader.fragmentShader=prefix+shader.fragmentShader;
}
function after(shader,anchor,code) {
  shader.fragmentShader=shader.fragmentShader.replace(anchor,anchor+'\n'+code);
}
function wallShader(shader,state,id){
  const {q,bank}=state,wall=bank.concrete_wall_007,peeling=bank.peeling_painted_wall;
  vary(shader);sample(shader,'castMap',wall.diff);sample(shader,'castN',wall.nor_gl);sample(shader,'castArm',wall.arm);
  if(peeling){sample(shader,'oldPlaster',peeling.diff);sample(shader,'oldPlasterN',peeling.nor_gl);}
  // Board formwork, broken laitance, tie holes, fine plaster flakes and
  // directional grime. Both sides of a destructible panel share world UVs.
  after(shader,'#include <map_fragment>',`
    vec2 cuv=vMapUv*1.17+vec2(.319,.117);
    vec3 formSample=texture2D(castMap,cuv).rgb;
    vec3 mineral=texture2D(castArm,cuv).rgb;
    vec3 castNormal=texture2D(castN,cuv).xyz*2.-1.;
    float formLight=dot(formSample,vec3(.305,.55,.145));
    vec3 cement=formSample*vec3(3.56,3.78,4.57);
    float humidity=texture2D(castMap,cuv*vec2(.59,.37)+.41).g;
    float drips=texture2D(castMap,cuv*vec2(4.7,.21)).r;
    float chips=1.-smoothstep(.108,.237,formLight);
    float grit=1.-smoothstep(.06,1.45,fPos.y+(humidity-.21)*1.09+drips*.25);
    float streak=smoothstep(.125,.246,drips)*(1.-smoothstep(.14,.303,humidity));
    float deposit=clamp(grit*.68+chips*.42+streak*.31,0.,1.);
    diffuseColor.rgb*=mix(vec3(1.),cement,.74)*mix(1.,mineral.r,.56);
    diffuseColor.rgb*=mix(vec3(.94,.96,.97),${id?'vec3(.43,.51,.54)':'vec3(.63,.49,.365)'},deposit);
    diffuseColor.rgb*=1.-.14*chips;
    ${peeling?`
    vec2 peelUV=cuv*1.33+vec2(.575,.28);
    vec3 finish=texture2D(oldPlaster,peelUV).rgb;
    vec3 peelNormal=texture2D(oldPlasterN,peelUV).rgb*2.-1.;
    float flake=smoothstep(.46,.89,finish.g/max(finish.r,.023));
    float plaster=clamp(.22+streak*.74+grit*.23+chips*.3,.0,1.);
    vec3 revealed=vec3(.235,.213,.173)*clamp(formLight/.246,.3,1.5);
    diffuseColor.rgb=mix(diffuseColor.rgb,revealed*(.57+finish.g*3.),plaster*flake*.92);
    castNormal.xy+=peelNormal.xy*plaster*1.43;
    `:''}
    ${q>=5?`
    vec3 stonePores=texture2D(castMap,cuv*5.31).rgb;
    diffuseColor.rgb*=clamp(.74+stonePores*1.06,.62,1.3);
    castNormal.xy+=.35*(texture2D(castN,cuv*5.31).xy*2.-1.);
    `:''}
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
    vec3 fieldNormal=texture2D(normalMap,vNormalMapUv).xyz*2.-1.;
    fieldNormal.xy=fieldNormal.xy*.55+castNormal.xy*1.27;
    normal=normalize(tbn*normalize(fieldNormal));
  `);
  after(shader,'#include <roughnessmap_fragment>',`
    roughnessFactor=clamp(mix(roughnessFactor,mineral.g,.7)-${id?'.27*grit':'.03*chips'},.36,.98);
  `);
}
function metalShader(shader,state,id,key){
  const {q,bank}=state,metal=bank.rusty_metal_04;
  vary(shader);
  sample(shader,'oxideMap',metal?.diff||bank.concrete_wall_007.diff);
  if(metal){sample(shader,'oxideN',metal.nor_gl);sample(shader,'oxideArm',metal.arm);}
  after(shader,'#include <color_fragment>',`
    vec2 paintUV=fAxis.y>.7?fPos.xz:fAxis.x>.7?fPos.zy:fPos.xy;
    paintUV*=vec2(.31,.38);
    vec3 flakes=texture2D(oxideMap,paintUV).rgb;
    float soil=1.-smoothstep(.05,.97,fPos.y);
    float corrosion=0.;
    float wear=0.;
    ${metal?`
      vec3 oxidePBR=texture2D(oxideArm,paintUV).rgb;
      vec3 oxideNoise=texture2D(oxideMap,paintUV*vec2(.49,.15)+vec2(.14,.53)).rgb;
      float moisture=1.-smoothstep(.027,.139,oxideNoise.g);
      float speckle=1.-smoothstep(.018,.043,flakes.g);
      float abrasion=texture2D(oxideMap,paintUV*vec2(1.92,.38)+.451).r;
      float rake=1.-smoothstep(.019,.057,abrasion);
      corrosion=clamp(speckle*(.22+.69*moisture)*(.19+.69*rake+soil*.96),0.,1.)*${key==='paint'?'.39':'.72'};
      wear=clamp(.72+oxidePBR.r*.31+flakes.r*.31-oxideNoise.r*.19,.59,1.15);
      vec3 exposed=vec3(.128,.055,.022)*(.35+flakes.r*7.85);
      diffuseColor.rgb=mix(diffuseColor.rgb*wear,exposed,corrosion);
      ${q>=5?`
      float pin=texture2D(oxideMap,paintUV*4.9).g;
      diffuseColor.rgb*=.91+pin*.84;
      `:''}
    `:`
      diffuseColor.rgb*=clamp(.66+flakes.r*1.22,.61,1.22);
    `}
    diffuseColor.rgb*=mix(vec3(.99),${id?'vec3(.43,.48,.49)':'vec3(.65,.52,.43)'},soil*.79);
  `);
  after(shader,'#include <roughnessmap_fragment>',`
    roughnessFactor=clamp(roughnessFactor*.88+corrosion*.47+soil*.14,${id?'.235':'.33'},.97);
  `);
  after(shader,'#include <metalnessmap_fragment>','metalnessFactor*=1.-corrosion*.92;');
  if(metal&&key==='metal')after(shader,'#include <normal_fragment_maps>',`
    vec3 oxideNormal=texture2D(oxideN,paintUV).rgb*2.-1.;
    normal=normalize(normal+(tbn*vec3(oxideNormal.xy,0.))*(.32+corrosion*.96));
  `);
}
function stencilShader(shader,state,id){
  const {q,bank}=state;
  vary(shader);
  sample(shader,'flakedPaint',bank.concrete_wall_007.diff);
  sample(shader,'streetWear',bank.road_damaged.diff);
  // Stencils fork between horizontal traffic paint and vertical signs.
  // In both cases chip the actual contour, including at glyph boundaries.
  after(shader,'#include <color_fragment>',`
    vec2 local=fAxis.y>.68?fPos.xz:fAxis.x>.68?fPos.zy:fPos.xy;
    vec3 patina=texture2D(flakedPaint,local*.49+.55).rgb;
    float scratch=texture2D(flakedPaint,local*vec2(2.88,.81)).g;
    float erode=smoothstep(.081,.205,.45*patina.r+.55*scratch);
    if(fPos.y<.034){
      float pothole=texture2D(streetWear,local*.34).g;
      float strip=texture2D(streetWear,local*vec2(1.79,.175)).g;
      float trace=clamp((pothole*.81+strip*.63)*18.7,0.,1.);
      float grain=texture2D(flakedPaint,local*5.62).g;
      float remain=erode*trace*clamp(.29+grain*2.97,.0,1.);
      diffuseColor.rgb*=mix(vec3(.30,.278,.25),vec3(.87,.86,.81),remain);
      diffuseColor.a*=smoothstep(.19,.8,remain);
    }else{
      diffuseColor.rgb*=mix(.52,1.,erode)*mix(vec3(1.),patina*vec3(3.3,3.74,4.1),.28);
      diffuseColor.a*=smoothstep(.015,.31,erode);
    }
  `);
  after(shader,'#include <roughnessmap_fragment>',`
    roughnessFactor=${id?'.39':'.74'}+(scratch-.24)*.62;
  `);
}
function cliffShader(shader,state,id){
  const {q,bank}=state;
  const rock=bank.rocks_ground_05||bank.gravel_road;
  sample(shader,'terrainScree',rock.diff);sample(shader,'terrainRelief',rock.nor_gl);
  after(shader,'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(0.263,0.63,0.107))),0.20);',`
    vec2 cliffUV=vec2(cliffPos.x*(1.-w.x)+cliffPos.z*w.x,cliffPos.y*(1.-w.y)+cliffPos.z*w.y);
    vec3 eroded=texture2D(terrainScree,cliffUV/6.83).rgb;
    float sediment=texture2D(map,cliffUV/vec2(29.6,12.8)).g;
    float cove=smoothstep(.074,.244,sediment);
    float terrace=smoothstep(.02,.62,w.y);
    diffuseColor.rgb*=mix(vec3(.72,.705,.69),vec3(1.13,1.08,1.05),cove);
    diffuseColor.rgb*=mix(vec3(1.),clamp(eroded*4.7,vec3(.43),vec3(1.37)),.33+terrace*.48);
    ${id?`
    vec3 vegetation=vec3(.059,.094,.069);
    diffuseColor.rgb=mix(diffuseColor.rgb,vegetation*(.56+eroded.g*3.15),terrace*.61);
    `:''}
  `);
  after(shader,'#include <normal_fragment_maps>',`
    vec2 chip=texture2D(terrainRelief,cliffUV/5.12).rg*2.-1.;
    vec3 planeX=normalize(vec3(1.-w.x,.001,w.x));
    vec3 planeY=normalize(vec3(.001,1.-w.y,w.y));
    normal=normalize(normal+mat3(viewMatrix)*(planeX*chip.x+planeY*chip.y)*.42);
  `);
}
function glassShader(shader,state,id){
  sample(shader,'windowDust',state.bank.concrete_wall_007.diff);
  vary(shader);
  after(shader,'#include <color_fragment>',`
    vec2 uv=fAxis.x>.7?fPos.zy:fPos.xy;
    float smear=texture2D(windowDust,uv*vec2(.85,.315)).g;
    float water=texture2D(windowDust,uv*vec2(3.23,.28)).g;
    float fog=smoothstep(.127,.368,smear+(water-.25)*.66);
    diffuseColor.rgb*=mix(vec3(.68,.729,.738),vec3(1.31,1.24,1.15),fog);
    diffuseColor.a=clamp(.39+fog*.27,.32,.7);
  `);
  after(shader,'#include <roughnessmap_fragment>','roughnessFactor=clamp(.055+fog*.23,.05,.29);');
}

export function decorateMaterials(materials,state,id) {
  const list={concrete:wallShader,metal:metalShader,paint:metalShader,stone:cliffShader,decal:stencilShader,glass:glassShader};
  for(const [key,patch] of Object.entries(list)){
    const material=materials[key],base=material.onBeforeCompile;
    material.onBeforeCompile=(shader,renderer)=>{
      base.call(material,shader,renderer);
      if(state.q>=2)patch(shader,state,id,key);
    };
    material.customProgramCacheKey=()=>'terrain_'+id+'_'+key+'_'+(state.q>1?state.q:1);
    state.changing.push(material);
  }
}

export function detailGround(shader,state,id) {
  if(state.q<2)return;
  const {q,bank}=state;
  const scars=bank.road_damaged,gravel=bank.gravel_road,pebbles=bank.rocks_ground_05;
  sample(shader,'roadScars',scars.diff);sample(shader,'roadRelief',scars.nor_gl);
  sample(shader,'roadAge',scars.arm);sample(shader,'packedGrit',gravel.diff);sample(shader,'packedGritN',gravel.nor_gl);
  if(pebbles){sample(shader,'chipStone',pebbles.diff);sample(shader,'chipStoneN',pebbles.nor_gl);}
  shader.fragmentShader=shader.fragmentShader.replace(
    'diffuseColor.rgb*=mix(soil,paving,hard)*area.g*(1.0-.43*wet)*(.91+gravel.g*.54);',`
    vec2 skidUV=floorMeters/7.31+vec2(.373,.57);
    vec2 gritUV=mat2(.947,-.321,.321,.947)*floorMeters/3.17;
    vec3 damageTex=texture2D(roadScars,skidUV).rgb;
    vec3 relief=texture2D(roadRelief,skidUV).rgb*2.-1.;
    vec3 wear=texture2D(roadAge,skidUV).rgb;
    vec3 gravelFine=texture2D(packedGrit,gritUV).rgb;
    vec3 gravelNormal=texture2D(packedGritN,gritUV).rgb*2.-1.;
    float weather=texture2D(roadScars,st2*.38+.12).r;
    float patchiness=clamp((weather-.035)*8.2+area.a*.48+area.b*.31,.04,1.);
    float pock=dot(damageTex,vec3(.267,.63,.103));
    float fracture=1.-smoothstep(.012,.051,pock);
    float yard=smoothstep(.37,.73,area.b+gravelFine.g*.49);
    float mulch=smoothstep(.056,.32,gravelFine.g);
    float carriage=abs(abs(floorMeters.x)-2.82);
    float rut=1.-smoothstep(.09,.48,abs(carriage-.895+(area.b-.4)*.23));
    float fringe=smoothstep(.43,.73,area.g);
    float washed=1.-smoothstep(.23,1.,area.r);
    vec3 asphaltColor=vec3(pock)*${id?'vec3(2.62,2.86,3.06)':'vec3(3.54,3.19,2.88)'};
    vec3 albedo=mix(paving*.9,asphaltColor,.32+.49*patchiness);
    float aggregate=(.61+road.g*3.42);
    albedo*=mix(.86,1.17,area.b)*clamp(aggregate,.66,1.44)*(.61+wear.r*.41);
    albedo*=1.-rut*fringe*.16;
    vec3 dustBed=mix(soil*.88,gravelFine*${id?'vec3(.76,.89,1.05)':'vec3(1.44,1.28,1.13)'},.56);
    float loose=clamp(yard*(.31+washed*.75)+fracture*.46,.0,1.);
    ${pebbles?`
    vec2 stoneUV=gritUV*.84+.79;
    vec3 stoneBed=texture2D(chipStone,stoneUV).rgb;
    vec3 stoneNormal=texture2D(chipStoneN,stoneUV).rgb*2.-1.;
    float stones=smoothstep(.38,.76,area.b+(stoneBed.g-.21)*.52);
    dustBed=mix(dustBed,stoneBed*vec3(1.54,1.19,.877),stones*.68);
    gravelNormal=normalize(mix(gravelNormal,stoneNormal,stones*.69));
    `:''}
    ${q>=4?`
    vec3 microGravel=texture2D(packedGrit,gritUV*4.28).rgb;
    vec3 microNormal=texture2D(packedGritN,gritUV*4.28).rgb*2.-1.;
    vec3 tiny=texture2D(roadScars,st*2.64).rgb;
    albedo*=clamp(.774+tiny.g*4.78,.69,1.34);
    dustBed*=clamp(.79+microGravel.g*1.72,.78,1.32);
    gravelNormal.xy+=microNormal.xy*.38;
    `:''}
    ${q>=5?`
    vec3 bands=texture2D(roadScars,skidUV*vec2(.39,.21)+.837).rgb;
    float stain=1.-smoothstep(.007,.055,bands.g);
    float notch=texture2D(roadAge,skidUV*vec2(1.62,.28)).g;
    albedo*=mix(1.,.59,stain*clamp(.21+notch*.86,.0,1.));
    float alley=smoothstep(.61,.73,area.r+damageTex.g*1.82-stain*.29);
    fringe*=mix(.83,1.,alley);
    `:''}
    ${id?`
      wet=clamp(wet*.77+smoothstep(.47,.63,area.a+fracture*.12+weather*.31)*.29,0.,1.);
      albedo=mix(albedo,gravelFine*vec3(.66,.7,.79),loose*.21);
    `:`
      albedo=mix(albedo,dustBed,loose*.41);
      float ridge=area.r+gravelFine.g*.83+(stoneOrDust-.27)*.62;
      hard=smoothstep(.22,.79,ridge);
      hard=mix(hard,1.,smoothstep(.9,1.,area.r)*.38);
      albedo=mix(albedo,dustBed,.06+.14*yard+.14*(1.-fringe));
    `.replace('stoneOrDust',pebbles?'stoneBed.g':'gravel.g')}
    diffuseColor.rgb*=mix(dustBed,albedo,hard)*area.g*(1.0-.42*wet);
  `);
  after(shader,'roughnessFactor=mix(roughnessFactor,.11,wet);',`
    roughnessFactor=clamp(mix(roughnessFactor,wear.g,hard*(1.-wet)*.63)+fracture*.068*(1.-wet),.077,.985);
  `);
  shader.fragmentShader=shader.fragmentShader.replace('mapN.xy*=mix(.77,.085,wet);',`
    mapN.xy=mapN.xy*.53+mix(gravelNormal.xy*1.31,relief.xy*1.16,hard);
    ${q>=5?'mapN.xy+=microNormal.xy*.16*(1.-wet);':''}
    mapN.xy*=mix(1.16,.041,wet);
  `);
}

