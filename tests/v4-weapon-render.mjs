// Isolated, offline WebGL inspection. Does not build or write the game's pages.
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {gzipSync} from 'node:zlib';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const dir='tests/v4-output/weapon',args=process.argv.slice(2);
const flags=Object.fromEntries(args.filter(a=>a.startsWith('--')).map(a=>a.includes('=')?a.slice(2).split('='):[a.slice(2),true]));
const inputs=args.filter(a=>/^\d+$/.test(a)).map(Number);
const ids=inputs.length?inputs:[0,5,111,114,2,43,12];
const clip=flags.clip||'Rifle_Aim',phase=Number(flags.phase||.26),kit=flags.kit||'00000';
const lod=flags.lod||'near',base=flags.base||'M01';
await mkdir(dir,{recursive:true});
const {outputFiles:[js]}=await build({
  stdin:{resolveDir:resolve('.'),contents:`
    import * as T from 'three';
    import {loadV4,cloneV4,releaseV4,registerEmbeddedV4} from './src/v4/assets.js';
    import baseClip from './assets/v4/far.glb';
    import layer from './assets/v4/${lod}.glb';
    import {bindMotion} from './src/v4/motion-sampler.js';
    import {createWeapon} from './src/v4/weapon.js';
    import {ACTION} from './src/v4/motion-actions.js';
    import {setOperatorQuality} from './src/op-quality.js';
    ${flags.full?"import {createMotion} from './src/v4/motion.js'":'const createMotion=null'}
    registerEmbeddedV4('far',baseClip);registerEmbeddedV4('${lod}',layer);
    setOperatorQuality(5);
    window.loaded=(async()=>{
      const a=await loadV4('${base}','${lod}'),body=cloneV4(a);
      const root=new T.Group(),axis=new T.Group(),bones={};
      axis.rotation.y=Math.PI;root.add(axis);axis.add(body);
      body.traverse(n=>{
        if(n.isBone)bones[n.name]=n;
        if(n.isSkinnedMesh&&n.name.startsWith('Carbine'))n.visible=false;
      });
      const rig={root,body,bones,animations:a.animations,lod:'${lod}',entry:{id:'${base}',base:'${base}',index:0}};
      const tracks=bindMotion(rig),motion=createMotion?.(rig),weapon=createWeapon(rig);
      const scene=new T.Scene(),renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
      renderer.setSize(1680,1160);renderer.outputColorSpace=T.SRGBColorSpace;
      renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.27;
      scene.background=new T.Color(0xbac6ce);
      scene.add(root,new T.HemisphereLight(0xf4fcff,0x9fa3aa,1.6));
      for(const [x,y,z,amount,color] of [[1,3,-1,2.4,0xffe9cf],[-2,2,2,1.8,0xbde3ff],[0,1,-3,1,0xddeeff]]){
        const l=new T.DirectionalLight(color,amount);l.position.set(x,y,z);scene.add(l);
      }
      const camera=new T.OrthographicCamera(-1,1,1,-1,.005,7);
      const canvas=renderer.domElement;
      document.body.appendChild(canvas);
      renderer.setScissorTest(true);
      const V=(...values)=>new T.Vector3(...values);
      window.render=({id,clip,phase,kit,skin,melee,physical,pitch,mode,wall})=>{
        weapon.restore();weapon.setWeapon(id,skin,kit.split('').map(Number));weapon.setMelee(melee);
        const low=mode==='prone'||mode==='crawl';
        const state=physical?{physical:true,aiming:true,ads:1,armed:true,time:4,lean:0,melee:-1,
          prone:low?1:0,crouch:mode==='crouch'?1:0,eye:low?.378:mode==='crouch'?1.13:1.62,
          weaponId:id,ammo:4,stock:17,travel:0,groundAt:()=>0,forward:1,speed:mode==='crawl'?.14:0,
          aimPitch:pitch*Math.PI/180,nearWall:wall}:{clip,phase,melee};
        let pose;
        if(motion)pose=motion.update(0,state);
        else{
          tracks.resetBind();
          tracks.sample(clip==='Reload'?'Rifle_Aim':clip,phase);
          pose={...ACTION[clip],phase};
        }
        weapon.update(0,state,pose);root.updateMatrixWorld(true);
        const gun=rig.tool||rig.gun,quat=gun.getWorldQuaternion(new T.Quaternion());
        const a=bones.Middle1R.getWorldPosition(V()),b=bones.Middle1L.getWorldPosition(V());
        const centre=a.clone().lerp(b,.5),head=bones.Head.getWorldPosition(V());
        const overall=head.clone().lerp(weapon.getMuzzle(),.41);overall.y-=low?.021:.123;
        function view(x,y,w,h,at,offset,span,frame=true){
          const z=frame?offset.applyQuaternion(quat):offset;
          camera.position.copy(at).add(z);
          camera.up.set(0,1,0);if(frame)camera.up.applyQuaternion(quat);
          camera.lookAt(at);
          camera.left=-span*.5;camera.right=span*.5;
          camera.top=span*.5*h/w;camera.bottom=-camera.top;
          camera.updateProjectionMatrix();
          renderer.setViewport(x,y,w,h);renderer.setScissor(x,y,w,h);renderer.render(scene,camera);
        }
        view(0,580,840,580,overall,V(2,.4,-.6),1.31,false);
        view(840,580,840,580,overall,V(-1.5,.05,-1.1),1.28,false);
        view(0,0,560,580,a,V(1.8,-.2,-.87),.325);
        view(560,0,560,580,b,V(-1.8,-.4,-.8),.312);
        view(1120,0,560,580,centre,V(.56,-2.5,-1),Math.max(.46,a.distanceTo(b)+.25));
        return {metrics:weapon.metrics(),image:canvas.toDataURL('image/jpeg',.95).split(',')[1]};
      };
      return true;
    })();
  `},
  plugins:[{name:'gun-stage',setup(ctx){ctx.onLoad({filter:/\.glb$/},async({path})=>({contents:gzipSync(await readFile(path),{level:2}),loader:'base64'}))}}],
  minify:true,bundle:true,write:false,target:'chrome112',charset:'utf8',format:'iife',define:{TEST:'true'}
});
const html=resolve(dir,'stage.html');
await writeFile(html,'<!doctype html><meta charset=utf-8><body><script>'+js.text.replace(/<\/script/gi,'<\\/script')+'</script>');
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu']});
try{
  const page=await browser.newPage({viewport:{width:1700,height:1180},offline:true});
  page.on('pageerror',e=>console.error(e.stack));
  page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,1400))});
  await page.goto(pathToFileURL(html).href,{timeout:90000});
  await page.evaluate(()=>window.loaded);
  for(const id of ids){
    const {metrics,image}=await page.evaluate(a=>window.render(a),{id,clip,phase,kit,skin:Number(flags.skin||0),melee:Number(flags.melee??-1),physical:!!flags.physical,pitch:Number(flags.pitch||0),mode:flags.mode||'stand',wall:Number(flags.wall||0)});
    const file=[base,lod,id,kit,clip,Math.round(phase*1000),flags.tag].filter(x=>x!==undefined).join('-');
    await writeFile(resolve(dir,file+'.jpg'),Buffer.from(image,'base64'));
    console.log(file,'R/L',metrics.angleR?.toFixed(1),metrics.angleL?.toFixed(1));
  }
}finally{await browser.close()}
