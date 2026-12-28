import {Points,BufferGeometry,Float32BufferAttribute,ShaderMaterial,PointLight,AdditiveBlending,MeshBasicMaterial,DoubleSide,Color} from 'three';
import {tint,TAU,clamp} from './field-mesh.js';
import {steel,navy,black,orange,teal,rust,ivory,silver,yellow,facade} from './field-buildings.js';
import {rail,chimney,truss} from './field-machinery.js';
import {sides,walkway,newFrame,support,placard,strip,floorBox,helipad,panelWall} from './field-zone-kit.js';

import {yardPart,dressYard,hoistHook} from './field-yard-details.js';
const oxide=0x9f4023,iron=0x393d3d,hot=0xff702e,flame=0xffcf78,copper=0xba6636,slate=0x334649;
function glowingMetal(ctx) {
  const clock={value:0};
  const m=new MeshBasicMaterial({color:0xffffff,vertexColors:true,side:DoubleSide});
  m.onBeforeCompile=shader=>{
    shader.uniforms.bathClock=clock;
    shader.vertexShader='varying vec3 vHeat;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       vHeat=position;
    `);
    shader.fragmentShader='varying vec3 vHeat;uniform float bathClock;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
       #include <color_fragment>
       vec2 stream=vec2(vHeat.z+vHeat.x*.747,vHeat.y*1.6+vHeat.x*.13);
       float molten=.53+.19*sin(stream.y*7.2+stream.x*2.13+bathClock*3.17);
       molten+=.123*sin(stream.x*14.+cos(stream.y*6.1)+bathClock*.71);
       molten+=.124*cos(stream.x*6.7+stream.y*12.4+bathClock*3.75);
       diffuseColor.rgb*=mix(vec3(2.7,.94,.31),vec3(8.1,4.1,1.83),molten);
    `);
  };
  ctx.surfaces.materials.molten=m;
  ctx.animate.push(t=>clock.value=t);
}
function glow(g,x,y,z,w,h,side){
  g.card('heatHalo',x,y,z,w,h,side,0,0xffc893,'halo');
}

function sparks(ctx,body,x,z,count){
  const {root,rng}=ctx,geo=new BufferGeometry();
  const pos=[],params=[];
  for(let i=0;i<count;i++){
    const a=rng()*TAU,r=.24+1.32*rng();
    pos.push(x+r*Math.sin(a),.62+rng()*.55,z+r*Math.cos(a));
    params.push(rng(),rng()*.4+.6,rng()*1.52+.41);
  }
  geo.setAttribute('position',new Float32BufferAttribute(pos,3));
  geo.setAttribute('plume',new Float32BufferAttribute(params,3));
  const mat=new ShaderMaterial({
    uniforms:{clock:{value:0}},transparent:true,depthWrite:false,blending:AdditiveBlending,
    vertexShader:`
      uniform float clock; attribute vec3 plume;varying float ember;
      void main(){
        float a=fract(plume.x+clock*plume.y*.36);
        float f=sin(a*3.14159);
        vec3 center=position;
        center.y+=a*(2.31+3.48*plume.y);
        center.x+=a*(sin(plume.z*9.1+clock*.49)*1.21+sin(a*7.8+plume.x*64.)*.51);
        center.z+=a*(cos(plume.x*44.17+clock*.41)*1.41);
        vec4 mv=modelViewMatrix*vec4(center,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((1.63+plume.z*1.39)*12./max(.51,-mv.z),.67,5.);
        ember=f*(.65+.35*sin(clock*13.+plume.y*37.));
      }
    `,
    fragmentShader:`
      varying float ember;
      void main(){
        float a=1.-smoothstep(.09,.52,length(gl_PointCoord-.5));
        gl_FragColor=vec4(2.2,.43,.038,a*ember);
      }
    `
  });
  const mesh=new Points(geo,mat);mesh.frustumCulled=false;mesh.name='Foundry cinders';root.add(mesh);
  ctx.animate.push(time=>{mesh.visible=!body.dead;mat.uniforms.clock.value=time;});
}

function furnace(ctx) {
  const {g,physics,root}=ctx;
  glowingMetal(ctx);
  const frame=newFrame(),supports=[];
  for(const a of sides)for(const b of sides){
    const x=3.17*a,z=3.17*b;
    const p=physics.add(x,4.95,z,.98,9.9,.98,'metal',207);
    p.group=frame;supports.push(p);
    g.own(p,()=>{
      g.box(x,.354,z,1.43,.71,1.39,0x6c6861,'concrete');
      g.box(x,5.11,z,.842,9.58,.842,oxide);
      for(const sign of sides)g.box(x+sign*.41,5.16,z,.133,9.68,1.041,iron);
      for(const h of [1.9,4.6,7.3])g.box(x,h,z,1.09,.166,1.27,steel);
      for(const s of sides)g.card('danger',x,1.277,z+.467*s,1.11,.718,s>0?'s':'n',Math.PI*.5);
      g.box(x,8.1,z,1.55,.429,1.55,navy);
    });
  }
  // Lower refractory drum, pressure rings and the conical uptake tower.
  const shell=physics.add(0,6.85,0,6.33,13.7,6.33,'metal',844);
  physics.lathe(shell,0,0,[[0,3.96],[.88,3.96],[.88,3.36],[1.485,3.36],
    [1.485,3.53],[5.695,3.92],[6.055,4.05],[9.78,4.05],[12.45,1.92],[17.465,1.92]],24);
  ctx.detailInfo.furnace=shell;
  support(frame,shell,supports,2);
  g.own(shell,()=>{
    g.disc(0,.44,0,3.96,.88,0x5a5248,'concrete',20);
    g.disc(0,1.26,0,3.28,1.07,tint(hot,1.8),'molten',24);
    g.disc(0,3.59,0,3.53,4.21,0x64584c,'metal',24,3.92);
    for(const y of [1.68,2.12,4.71,5.5]){
      g.disc(0,y,0,3.75+y*.053,.216,iron,'metal',24);
      g.disc(0,y+.113,0,3.75+y*.053,.046,copper,'paint',24);
    }
    g.disc(0,5.88,0,3.82,.452,hot,'molten',24);
    g.disc(0,7.84,0,4.05,3.57,oxide,'metal',24);
    g.disc(0,9.57,0,4.21,.42,iron,'metal',24);
    g.disc(0,11.03,0,4.01,2.84,0x827668,'metal',24,1.92);
    g.disc(0,14.72,0,1.89,4.91,iron,'metal',20);
    g.disc(0,17.27,0,2.17,.39,copper,'metal',20);
    for(let j=0;j<20;j++){
      const a=j*TAU/20,b=(j+1)*TAU/20;
      const p=(r,y,t=a)=>[Math.sin(t)*r,y,Math.cos(t)*r];
      g.bar(p(3.54,1.48),p(3.96,5.5),.094,iron);
      g.bar(p(3.34,.73),p(3.34,1.82),.192,black);
      g.box(...p(4.03,7.86),.136,3.28,.249,iron,'paint',a);
      g.bar(p(4.13,9.75),p(1.97,12.48),.141,steel);
      g.bar(p(4.47,6.06),p(4.47,6.06,b),.668,iron,'steelDeck',.145);
      g.bar(p(4.76,6.04),p(4.76,7.06),.072,yellow,'paint');
      for(const y of [6.6,7.041])g.bar(p(4.76,y),p(4.76,y,b),.068,yellow,'paint');
      if(j%2===0)g.pipe(p(2.11,12.94),p(2.11,17.15),.113,copper,'metal',8);
      if(j%5===0){
        const dir=['s','e','n','w'][j/5];
        g.card('mark08',...p(4.154,8.28),2.24,1.65,dir);
        placard(g,'restrictedZone',...p(4.061,3.49),2.58,.71,dir);
        glow(g,...p(3.93,1.09),7.23,4.98,dir);
        glow(g,...p(4.17,5.85),7.14,3.05,dir);
      }
    }
    for(const s of sides){
      g.pipe([s*1.71,13.92,0],[s*8.73,13.92,0],.817,copper,'metal',16);
      g.pipe([s*8.73,13.92,0],[s*10.92,12.36,0],.817,copper,'metal',14);
      g.pipe([s*10.92,12.36,0],[s*21.31,12.36,0],.817,iron,'metal',14);
      for(let k=0;k<6;k++)g.pipe([s*(11.46+k*1.79),12.36,0],[s*(11.67+k*1.79),12.36,0],.953,0x805941,'metal',13,false);
      g.box(0,.196,s*4.014,2.16,.392,2.17,0x3c3a35,'metal');
      g.box(0,.416,s*4.014,1.51,.044,2.14,flame,'molten');
      g.box(0,1.036,s*3.436,.78,1.25,.24,flame,'molten');
      for(const a of sides)g.box(a*.87,.499,s*4.146,.093,.232,2.37,black);
      glow(g,0,.73,s*4.72,7.9,5.29,s>0?'s':'n');
      // Slag chute and the refractory brick beneath the tapping port.
      for(const a of sides){
        g.box(a*.878,.526,s*4.546,.241,.46,1.371,0x6b3b24,'slab');
        g.box(a*1.042,.824,s*4.216,.102,.183,1.31,yellow,'paint');
        g.bar([a*1.09,1.83,s*3.515],[a*1.17,.941,s*4.364],.171,iron,'metal');
        g.box(a*1.365,1.233,s*3.436,.383,.65,.223,oxide);
      }
      g.box(0,1.741,s*3.493,2.827,.247,.616,iron);
      for(let i=0;i<5;i++){
        g.box((i-2)*.435,.468,s*5.02,.068,.112,.123,0x544139,'paint');
      }
    }
  });
  for(const s of sides) {
    const light=new PointLight(0xff7627,20.7,12.7,1.67);
    light.name='Furnace light';light.position.set(0,1.91,s*4.88);root.add(light);
    ctx.animate.push(t=>{
      // Keep the shader's light count stable even after the drum collapses.
      light.intensity=shell.dead?0:20.8+Math.sin(15.12*t)*1.53+Math.sin(t*21.3)*1.18;
    });
    sparks(ctx,shell,0,s*4.26,69);
  }
}

function steelHall(ctx){
  const {g,physics}=ctx;
  const sideSpan=38.6;
  // Open clerestory sheds feed direct daylight into both return routes. The
  // south-west apron is left open from ground to sky for the helicopter.
  for(const a of sides){
    for(let j=-3;j<=3;j++){
      const z=j*8.28;
      const x=a*sideSpan,h=12.54;
      const post=physics.add(x,h*.5,z,.7,h,.711,'metal',311);
      g.own(post,()=>{
        g.box(x,h*.5,z,.62,h,.67,oxide);
        g.box(x,.438,z,1.05,.878,1.01,0x615c54,'concrete');
        for(const side of sides)g.box(x,h*.5,z+side*.341,.922,h,.086,iron);
        g.bar([x,8.9,z],[x-a*3.44,12.53,z],.31,iron);
        g.box(x,8.64,z,1.13,.349,1.13,0xc48532);
      });
      const archY=12.16;
      const end=a*7.6;
      truss(g,[x,archY,z],[end,archY+1.88,z],1.36,1.02,14,0x63352a,.121);
      if(j===3)continue;
      const zz=z+4.14;
      // Sheet bays are high enough for the playable galleries and do
      // participate in air collision, fire and blast response.
      for(let k=0;k<4;k++){
        if((j===-3||j===2)&&k>1)continue;
        if(j===1&&a<0&&k===1||j===-2&&a>0&&k===1)continue;
        const cx=x-a*(k+.5)*7.77,cy=archY+1.51+(k+.5)*.471;
        const panel=physics.add(cx,cy,zz,7.77,.28,8.28,'metal',188);
        g.own(panel,()=>{
          g.bar([cx-a*3.91,cy+.232,zz],[cx+a*3.91,cy-.232,zz],8.29,0x6f7173,'metal',.19);
          for(let t=0;t<3;t++){
            const b=zz+(t-1)*2.76;
            g.bar([cx-a*3.9,cy+.061,b],[cx+a*3.9,cy-.403,b],.073,iron,'paint',.167);
          }
          if(k===2){
            g.box(cx,cy-.77,zz,.112,1.49,.116,navy,'paint');
            g.box(cx,cy-1.57,zz,3.38,.26,.71,0x42473f);
            g.box(cx,cy-1.73,zz,3.21,.082,.607,tint(0xffd385,2.7),'light');
          }
        });
      }
    }
    for(let j=-4;j<=4;j++) {
      const z=j*8.83,x=a*40.458;
      g.box(x,4.77,z,.7,9.54,8.79,0x6c6660,'concrete');
      g.box(x,10.91,z,.414,3.07,8.72,0x253a43,'paint');
      for(let i=0;i<8;i++)g.box(x-a*.16,10.88,z+(i-3.5)*1.084,.22,3.15,.093,iron);
      g.box(x,12.63,z,.957,.331,8.84,oxide);
      g.box(x-a*.387,6.66,z,.178,1.56,8.81,oxide);
      g.box(x-a*.428,6.04,z,.24,.103,8.83,yellow,'paint');
    }
    for(const s of sides){
      const z=s*40.47;
      g.box(a*21.16,5.81,z,38.38,11.62,.747,0x656968,'metal');
      g.box(a*21.14,6.67,z-s*.461,38.4,1.67,.266,oxide);
      g.box(a*21.16,11.77,z,38.53,.441,.933,0x454842,'paint');
      for(let i=0;i<13;i++){
        const x=a*(i*2.89+3.59);
        g.box(x,4.74,z-s*.419,.191,9.52,.42,iron);
        g.box(x,9.57,z-s*.413,2.68,2.34,.181,0x2d4249,'paint');
        g.box(x,9.57,z-s*.509,.097,2.34,.174,iron);
        g.box(x,9.57,z-s*.574,2.71,.161,.091,iron);
      }
      g.card('mark0'+(s===1?'1':'2'),a*11.52,6.76,z-s*.627,2.34,1.39,s>0?'n':'s');
      for(let j=0;j<6;j++){
        const x=a*(4.77+j*5.978),f=z-s*.523;
        const dir=s>0?'n':'s';
        g.box(x,4.39,f,.214,8.91,.463,iron);
        g.box(x,1.122,z-s*.781,.413,2.24,.261,oxide);
        g.card('danger',x,1.132,z-s*.925,1.872,.363,dir,Math.PI*.5);
        g.bar([x,6.94,f],[x,9.41,z-s*2.97],.147,steel);
        g.box(x,9.49,z-s*2.893,.113,.32,.43,iron);
        if(j%2===0){
          const u=x+2.89*a;
          g.box(u,3.36,f,4.647,2.583,.387,black,'paint');
          g.card('vent',u,3.38,z-s*.756,4.44,2.45,dir,0,0x998a78);
          g.box(u,5.186,z-s*.912,2.183,.191,.676,iron);
          g.box(u,5.038,z-s*1.13,1.964,.087,.232,0xffdeaa,'light');
        }
      }
      for(let j=0;j<2;j++){
        const y=8.63+j*.61;
        g.pipe([a*1.96,y,z-s*2.41],[a*36.76,y,z-s*2.41],.232+j*.05,j?steel:oxide,'metal',9);
        for(let n=1;n<=6;n++){
          const x=a*(n*5.481);
          g.pipe([x,y,z-s*2.41],[x+a*.182,y,z-s*2.41],.311+j*.05,black,'metal',8,false);
        }
      }
      chimney(ctx,a*27.26,z+s*17.11,24.44+a*4.11);
    }
    g.box(0,5.477,a*40.52,4.34,11.24,.684,0x363c40,'metal');
    g.box(0,2.71,a*40.09,3.74,5.42,.217,0x413f39,'metal');
    for(let j=0;j<14;j++)g.box(0,.27+j*.35,a*39.98,3.68,.069,.061,steel,'paint');
    placard(g,'compound',0,6.59,a*39.93,5.83,1.32,a===1?'n':'s');
    truss(g,[-36.66,15.1,16.46*a],[36.66,15.1,16.46*a],1.77,1.94,24,0x80553b,.19);
    const x=a*6.62;
    g.box(x,15.1,16.46*a,3.16,.69,2.69,yellow);
    for(let j of sides)g.bar([x+j*.91,15,16.46*a],[x+j*.38,8.07,16.46*a],.065,iron);
    g.box(x,7.91,16.46*a,1.55,.79,1.09,orange);
    g.card('danger',x,7.91,17.014*a,1.443,.65,a===1?'s':'n');
    hoistHook(g,x,7.58,16.46*a,1.43);
  }
  // Decorative roofline above the foundry walls.
  for(let i=-4;i<=4;i++){
    const x=i*15.67;
    g.box(x,4.3,-59.77,14.79,14.32,26,0x695a51,'distant');
    g.disc(x,15.61,-59.82,1.547,11.416,iron,'distant',10,.949);
    g.disc(x,19.96,-59.82,1.151,.793,oxide,'distant',10);
  }
}
function coil(ctx,x,z,axis,h=0,r=1.21) {
  const {g,physics}=ctx;
  const [ax,az]=axis?[1,0]:[0,1];
  const center=h+r+.103;
  const b=physics.add(x,center,z,axis?2.2:1.86*r,1.91*r,axis?1.86*r:2.2,'metal',159);
  yardPart(ctx,'coil',{b,x,z,axis,r,center});
  g.own(b,()=>{
    g.pipe([x-ax*1.08,center,z-az*1.08],[x+ax*1.08,center,z+az*1.08],r,0x757679,'metal',22);
    for(const s of sides) {
      placard(g,'coilSteel',x+ax*s*1.097,center,z+az*s*1.097,2*r,2*r,axis?s>0?'e':'w':s>0?'s':'n');
      const dx=s*.668;
      g.pipe([x+ax*dx,center,z+az*dx],[x+ax*(dx+.073),center,z+az*(dx+.073)],r+.032,0x2e3030,'paint',22,false);
      g.box(x+az*s*.83,h+.198,z+ax*s*.83,axis?2.32:.243,.395,axis?.243:2.32,0xb6772f);
    }
  });
  return b;
}
function press(ctx,x,z,side=1) {
  const {g,physics}=ctx;
  const b=physics.add(x,1.07,z,3.51,2.14,2.63,'metal',175);
  yardPart(ctx,'press',{x,z,b,side});
  g.own(b,()=>{
    g.box(x,.46,z,3.624,.917,2.756,iron);
    g.box(x,1.357,z,3.51,.95,2.63,slate);
    for(let j=0;j<7;j++){
      const u=x+(j-3)*.451;
      g.pipe([u,1.84,z-1.21],[u,1.84,z+1.21],.207,0xa79d86,'metal',9);
    }
    for(const s of sides){
      g.box(x,1.62,z+s*1.266,3.63,.5,.15,oxide);
      g.card('danger',x,1.64,z+s*1.35,3.59,.385,s>0?'s':'n');
      g.card('vent',x+s*1.778,1.128,z,1.82,.396,s>0?'e':'w');
    }
    g.box(x+side*1.62,2.066,z,.31,.62,.48,steel);
    g.disc(x+side*1.62,2.537,z,.133,.29,hot,'light',7);
  });
}
export function forge(ctx){
  const {g,building}=ctx;
  steelHall(ctx);furnace(ctx);
  for(const s of sides) {
    const compressor=ctx.physics.add(5*s,1.26,0,1.12,2.52,1.12,'metal',113);
    g.own(compressor,()=>{
      g.disc(s*5,.192,0,.79,.384,iron,'metal',10);
      g.disc(s*5,1.349,0,.63,2.02,oxide,'metal',12);
      g.disc(s*5,2.395,0,.62,.281,iron,'paint',12,.31);
      g.disc(s*5,2.574,0,.128,.32,steel,'paint',7);
      g.disc(s*5,1.961,0,.646,.236,yellow,'paint',12);
      for(const a of sides) {
        g.card('hazard',s*5,1.23,a*.64,.62,.62,a===1?'s':'n');
        g.pipe([s*4.69,.32,.69*a],[s*4.69,2.02,.69*a],.072,iron,'metal',7);
      }
    });
    const post=ctx.solid(7.55*s,6.65,0,1.03,13.3,1.11,oxide,'metal',241);
    g.own(post,()=>{
      g.box(7.55*s,.37,0,1.41,.74,1.47,iron);
      for(const d of sides){
        g.box(7.55*s,6.52,.56*d,1.18,13.04,.143,iron);
        g.card('danger',7.55*s,1.4,.646*d,1.164,.974,d>0?'s':'n',Math.PI*.5);
      }
    });
    const deck=walkway(ctx,{x:s*17,z:0,axis:true,length:20,width:3.62,level:4.38,steps:[[-1,7.72],[1,7.72]],
      legs:[-9,-5.65,2.43,9],color:s>0?oxide:teal,breaks:[[5*s,5,-s]]});
    const bridge=walkway(ctx,{x:21.8*s,z:5*s,length:7.03,width:3.43,level:4.38,color:rust,legs:[0]});
    yardPart(ctx,'cat',{path:deck,length:20,width:3.62,level:4.38,axis:true});
    yardPart(ctx,'cat',{path:bridge,length:7.03,width:3.43,level:4.38,axis:false});
    const hut=building({x:30*s,z:0,w:10,d:20,rows:4,doors:{n:[[0,4]],s:[[0,4]],[s>0?'w':'e']:[[0,4]]},num:s>0?'02':'01',sign:'station',stair:null,accent:s>0?oxide:teal});
    g.own(deck.pieceAt(0),()=>{
      g.box(17*s,4.3,-1.146,5.2,1.12,.159,navy);
      placard(g,'station',17*s,4.32,-1.031,4.92,.991);
    });
    for(const a of sides) {
      const x=17*s,z=9.56*a;
      g.own(deck.pieceAt(z),()=>{
        g.disc(x,4.542,z,.107,.42,0xba5824,'metal',7);
        g.disc(x,4.89,z,.123,.268,hot,'light',7);
      });
    }
    const wall=panelWall(ctx,{x:0,z:22.41*s,len:8,rows:5,rise:.978,th:.63,color:0x897862,doors:[[0,4,4]],hp:126,
      decorate:({i,j,u,y,bx})=>{
        if(i===0||i===7)bx(u,y,0,.39,.98,.87,oxide,'metal');
        if(j===4)bx(u,y+.442,0,1,.24,.83,iron,'metal');
        if(j<4&&(i===1||i===6)){
          bx(u,y,0,.96,.973,.764,iron,'metal');
          for(const a of sides){
            const face=a>0?'s':'n';
            if(j===1||j===0)g.card('danger',u,y,.395*a,.971,.65,face,Math.PI*.5);
            if(j===2)g.card('mark0'+(s===1?'1':'2'),u,y,.396*a,.83,.609,face);
            if(j===3)bx(u,y,.471*a,.15,.611,.114,tint(0xffa14e,2.74),'light');
          }
        }
      }});
    yardPart(ctx,'portal',{wall,z:22.41*s,side:s});
    for(const sign of sides)g.own(wall.get(0,4.37),()=>{
      g.box(0,4.37,s*22.41+.346*sign,4.76,1.199,.321,iron,'paint');
      placard(g,'compound',0,4.37,s*22.41+.515*sign,4.49,1.067,sign>0?'s':'n');
      g.box(0,3.76,s*22.41+.351*sign,3.25,.114,.32,tint(0xffde9f,2.71),'light');
    });
    for(const a of sides){
      g.own(wall.get(a*3.61,4.31),()=>{
        g.box(a*3.67,5.107,s*22.41,.41,.271,.57,steel);
        g.disc(a*3.67,5.393,s*22.41,.13,.331,0xff6335,'light',8);
      });
      for(let j=0;j<4;j++){
        g.own(wall.get(a*3.5,j+.318),()=>{
          g.box(a*3.556,(j+.5)*.978,s*22.887,.571,.974,.085,0x735647);
          g.card('vent',a*3.556,(j+.5)*.978,s*22.941,.427,.768,s===1?'s':'n',0,0x897768);
        });
      }
    }
    for(const [x,z,axis,r] of [[12.21,23.74,0,1.17],[14.82,23.74,0,1.17],[-13.61,23.26,1,.99],
      [26.11,19.71,1,1.19],[26.11,17.11,1,1.18],[-23.12,9.48,0,1.08],[-11.31,6.89,0,1.04],[7.34,11.67,1,.986]])
      coil(ctx,x*s,z*s,axis,0,r);
    press(ctx,s*8.3,s*19.3,s);press(ctx,s*-20,s*14.1,-s);press(ctx,s*22.14,s*-8.42,s);
    for(const [x,z,w,d,h] of [[20.74,23.6,2,1,2],[29.83,14.21,2,1,1],[33,4.9,1,1,2],[5.61,7,1,2,2],[-6,15,2,1,1],[12,-4.61,2,1,1],[22.72,2,2,1,2],[-34.61,22,1,2,2],[-10,31.61,1,1,1]])
      ctx.stack(s*x,s*z,w,d,h);
    for(const [x,z,axis] of [[-11.87,15.29,0],[11.13,13.27,1],[5.2,2.93,1],[19.7,-6.39,1],[29.53,20.73,0],[5.46,27.06,1],[12.36,-2.12,0]])ctx.barrier(s*x,s*z,axis,2.76,1.056);
    strip(ctx,s*5.43,0,69,1,'line',.204,4.71);
    strip(ctx,s*12.95,0,42,1,'white',.154,4.5);
    strip(ctx,s*19.26,0,44,1,'line',.16);
    strip(ctx,0,s*25.93,41,0,'line',.16);
    for(let i=0;i<7;i++){
      const z=(i-3)*6.44;
      placard(g,'meshFloor',8.949*s,.015,z,.624,2.11,'u');
      g.card('line',s*6.45,.012,s*(17.1+i*.633),1.41,.213,'u',-.77);
    }
    g.card('arrow',s*6.93,.019,s*32.31,1.25,2.94,'u',s>0?0:Math.PI);
  }
  helipad(ctx,6.54);
  dressYard(ctx,1);
}
export function forgeDetails(ctx,q){
  dressYard(ctx,q);
  const {g,rng}=ctx;
  if(q===2)g.own(ctx.detailInfo.furnace,()=>{
    for(let j=0;j<12;j++){
      const a=TAU*j/12,dx=Math.cos(a),dz=Math.sin(a);
      const p=(r,y)=>[dx*r,y,dz*r];
      g.pipe(p(4.192,6.193),p(4.192,9.461),.108,iron,'metal',7);
      g.pipe(p(4.285,6.177),p(4.285,9.452),.054,copper,'metal',6);
      for(let k=0;k<3;k++)g.disc(...p(4.192,6.61+k*1.13),.163,.086,yellow,'paint',7);
      if(j%2===0){
        g.pipe(p(1.917,14.4),p(2.13,14.6),.294,copper,'metal',9);
        g.pipe(p(2.151,14.563),p(2.199,16.44),.162,iron,'metal',8);
      }
    }
  });
  if(q===3)g.own(ctx.detailInfo.furnace,()=>{
    for(const side of sides) {
      g.pipe([side*1.993,3.264,3.144],[side*2.37,3.264,3.51],.106,iron,'metal',9);
      const point=a=>[side*2.352+Math.cos(a)*.352,3.271+Math.sin(a)*.352,3.521];
      for(let i=0;i<13;i++){
        const a=TAU*i/13,b=TAU*(i+1)/13;
        g.bar(point(a),point(b),.043,orange,'paint');
        if(i%4===0)g.bar(point(a),[side*2.352,3.271,3.521],.029,orange,'paint');
      }
    }
  });
  if(q===3)for(let i=0;i<91;i++) {
    const x=rng()*72-36,z=rng()*72-36;
    g.card(i%3?'oil':'cracks',x,.018,z,1.45+rng()*3.52,1.61+rng()*2.41,'u',rng()*TAU,0x594639,'grime');
  }
  if(q===5)for(const s of sides)for(let j=0;j<12;j++) {
    const z=-21.6+j*3.93,x=s*36.56;
    g.pipe([x,8.25,z],[x,8.25,z+3.94],.271,steel,'metal',9,false);
    g.pipe([x,8.25,z],[x,8.25,z+.231],.362,copper,'metal',9,false);
    g.pipe([x-s*.52,8.25,z],[x-s*.52,8.25,z+3.94],.183,oxide,'metal',9,false);
    g.box(x,7.91,z,.76,.18,.143,iron);
    g.cable([x,7.81,z],[x,7.81,z+3.93],.53,.041,black,7);
  }
}

