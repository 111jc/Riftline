// Offline captures. A diagnostic neutral floor and the real field use the
// same actor, cadence, gun rig and world-space movement as the game.
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gzipSync} from 'node:zlib';
import {icons} from '../tools/silhouettes.mjs';

const options=Object.fromEntries(process.argv.slice(2).map(s=>[...s.replace(/^--/,'').split('='),true].slice(0,2)));
const directory=resolve(options.out||'tests/v4-output/run');
await mkdir(directory,{recursive:true});
const html=join(directory,'sample.html');
const browserCode=`
  import * as T from 'three';
  import {createV4Actor} from './src/v4/actor.js';
  import {runningCycle} from './src/v4/motion-running.js';
  import {setOperatorQuality} from './src/operators.js';
  import './src/v4/embedded.js';
  ${options.field?"import {ReviewStage} from './src/v4/review-stage.js';":''}
  window.sceneReady=(async()=>{
    const field=${!!options.field};
    let stage,camera,scene,renderer,origin;
    if(field){
      stage=new ReviewStage(document.getElementById('work'),()=>{});
      await stage.start();
      scene=stage.g.scene;camera=stage.g.camera;renderer=stage.screen.r;
      origin=stage.g.origin.clone();origin.z+=1.8;
    }else{
      scene=new T.Scene();
      renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
      renderer.outputColorSpace=T.SRGBColorSpace;
      renderer.toneMapping=T.ACESFilmicToneMapping;
      renderer.toneMappingExposure=1.17;
      scene.background=new T.Color(0xf1f3f5);
      origin=new T.Vector3();
      scene.add(new T.GridHelper(20,100,0xbfbfbf,0xd3dade),new T.HemisphereLight(0xddeaff,0xa7a19d,1.6));
      for(const [x,y,z,power] of [[2,3,-1,3.13],[-2,2,-1,2.95],[-1,4,3,1.73]]){
        const light=new T.DirectionalLight(0xffecdd,power);
        light.position.set(x,y,z);scene.add(light);
      }
      setOperatorQuality(4);
    }
    window.sheet=async options=>{
      const w=Number(options.w||404),h=Number(options.h||356),columns=Number(options.cols||4),n=Number(options.n||12),actor=Number(options.actor||0),weapon=Number(options.weapon||43);
      const sheet=document.createElement('canvas');sheet.width=w*columns;sheet.height=(h+21)*Math.ceil(n/columns);
      const ctx=sheet.getContext('2d');
      const {clip,speed,raw}=options;
      const armed=clip==='Rifle_Run',physical=speed>0;
      const {stride,support}=physical?runningCycle(speed):{stride:2.31,support:.325};
      const seconds=physical?stride/speed:armed?.76:.72;
      let model;
      if(field){
        await stage.configure({clean:true,width:w,height:h,quality:3,clip,actor,weapon,lod:'near'});
        stage.model.root.visible=false;model=await stage.createModel('near');
      }else{
        model=createV4Actor(scene,{actor},weapon,0,null,{lod:'near'});
        renderer.setSize(w,h,false);
        const span=Number(options.span||2.145);
        camera=new T.OrthographicCamera(-span*.5*w/h,span*.5*w/h,span*.5,-span*.5,.01,20);
      }
      await model.ready;model.setWeapon(weapon);
      const eye=new T.Vector3(),target=new T.Vector3();
      const steps=n*10,travel=stride/steps,dt=seconds/steps;
      const az=Number(options.angle||-90)*Math.PI/180,el=Number(options.alt||2)*Math.PI/180;
      const dir=new T.Vector3(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el));
      const groundAt=field?(x,z,y)=>stage.g.field.floor(x,z,y,.15):()=>0;
      model.root.position.copy(origin);
      model.resetGait();
      for(let i=physical?-steps:0;i<steps;i++){
        if(!physical&&i%10)continue;
        const s={armed,melee:-1,physical,groundAt,eye:1.62,forward:1,travel,locomotionSpeed:speed,sprinting:speed>6,sourceMotion:raw,time:(i+steps)*dt};

        if(!physical){s.clip=clip;s.phase=i/steps;}
        model.root.position.z=origin.z-(i-(physical?1:0))*travel;
        model.update(physical?dt:0,s);
        if(i<0||i%10)continue;
        model.root.updateMatrixWorld(true);
        target.copy(model.root.position);target.y+=Number(options.focus||.909);
        camera.position.copy(target).addScaledVector(dir,Number(options.distance||3.45));
        camera.lookAt(target);camera.updateMatrixWorld();
        if(field){
          stage.g.time=s.time;stage.g.field.update(0,stage.g.time);
          stage.g.shadow.position.copy(model.root.position);stage.g.shadow.position.y+=.017;
          stage.drawPass(model,0,false);
          if(!model.root.visible){model.root.visible=true;stage.screen.draw(stage.g,0);}
        }else renderer.render(scene,camera);
        const j=i/10,x=(j%columns)*w,y=Math.floor(j/columns)*(h+21);
        ctx.drawImage(renderer.domElement,x,y,w,h);
        ctx.fillStyle='#192632';ctx.fillRect(x,y+h,w,21);ctx.fillStyle='#fff';
        ctx.font='13px Consolas,monospace';
        ctx.fillText(clip+'  '+(speed||Number((stride/seconds).toFixed(2)))+' m/s   '+(100*(i/steps)).toFixed(1)+'%  '+(model.pose.basePhase<support?'L':model.pose.basePhase<.5?'↑':model.pose.basePhase<.5+support?'R':'↑'),x+10,y+h+15);
      }
      model.dispose();
      return sheet.toDataURL('image/png');
    };
  })();`;
const {outputFiles:[bundle]}=await build({stdin:{resolveDir:resolve('.'),contents:browserCode},
  target:'chrome112',bundle:true,format:'iife',minify:true,write:false,legalComments:'none',
  define:{TEST:'false',GUN_ICONS:JSON.stringify(icons)},
  loader:Object.fromEntries([...['.webp','.png','.jpg','.avif','.wav','.mp3','.ogg','.woff2'].map(x=>[x,'dataurl']),['.hdr','binary']]),
  plugins:[{name:'embedded',setup(c){c.onLoad({filter:/\.glb$/},async({path})=>({contents:gzipSync(await readFile(path),{level:1}),loader:'base64'}));}}]
});
await writeFile(html,'<!doctype html><meta charset="utf-8"><div id="work"></div><script>'+bundle.text.replace(/<\/script/gi,'<\\/script')+'</script>');
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu']});
try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}});
  page.on('pageerror',e=>console.error(e.message));
  await page.goto(pathToFileURL(html).href+'?manual=1');
  await page.evaluate(()=>window.sceneReady);
  for(const clip of options.clip?[options.clip]:['Run','Rifle_Run'])for(const speed of (options.speed||'0,4.94,7.9').split(',').map(Number)){
    const raw=!!options.raw;
    const img=await page.evaluate(x=>window.sheet(x),{...options,clip,speed,raw});
    const name=(options.tag||'frame')+'-'+clip+'-'+speed+'.png';
    await writeFile(join(directory,name),Buffer.from(img.split(',')[1],'base64'));
    console.log(name);
  }
}finally{await browser.close();}

