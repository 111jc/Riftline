import {chromium} from 'playwright-core';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {build} from 'esbuild';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const dir='tests/v4-output/motion';
await mkdir(dir,{recursive:true});
const argv=process.argv.slice(2);
const flags=Object.fromEntries(argv.filter(s=>s.startsWith('--')).map(s=>s.slice(2).split('=')));
const clips=argv.filter(s=>!s.startsWith('--'));
if(!clips.length)clips.push('Climb','Vault','Rifle_Prone','Crawl','Rifle_Crawl','CrouchWalk','Rifle_CrouchWalk','Melee','MeleeHeavy','Punch','Heal');
const {outputFiles:[bundle]}=await build({
  stdin:{resolveDir:resolve('.'),contents:`
    import * as T from 'three';
    import {cloneV4,loadV4,registerEmbeddedV4} from './src/v4/assets.js';
    import {createMotion,sampleTraversal} from './src/v4/motion.js';
    import {createWeapon} from './src/v4/weapon.js';
    import {ACTION} from './src/v4/motion-actions.js';
    import {getV4} from './src/v4/catalog.js';
    import {dressV4} from './src/v4/wardrobe.js';
    import {setOperatorQuality} from './src/op-quality.js';
    import far from './assets/v4/far.glb';
    import near from './assets/v4/near.glb';
    registerEmbeddedV4('far',far);registerEmbeddedV4('near',near);
    setOperatorQuality(5);
    const flags=${JSON.stringify(flags)};
    window.ready=(async()=>{
      const scene=new T.Scene(),renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
      const camera=new T.OrthographicCamera(-1,1,1,-1,.005,18);
      const w=Number(flags.w||440),h=Number(flags.h||364),columns=Number(flags.cols||4),rows=Number(flags.rows||3);
      const sheet=document.createElement('canvas');
      sheet.width=w*columns;sheet.height=h*rows;
      const ctx=sheet.getContext('2d');
      renderer.setSize(w,h);renderer.outputColorSpace=T.SRGBColorSpace;
      renderer.toneMapping=T.ACESFilmicToneMapping;
      renderer.toneMappingExposure=1.3;
      scene.background=new T.Color(0xcad5df);
      const axis=new T.Group(),root=new T.Group();axis.rotation.y=Math.PI;root.add(axis);scene.add(root);
      const entry=getV4(flags.actor||'M01');
      const tpl=await loadV4(flags.base||entry.base,'near'),body=cloneV4(tpl),bones={};
      axis.add(body);
      body.traverse(node=>{
        if(node.isBone)bones[node.name]=node;
        if(node.isSkinnedMesh){node.visible=!node.name.startsWith('Carbine');node.frustumCulled=false;}
      });
      const rig={entry,body,root,bones,animations:tpl.animations,lod:'near'};
      body.traverse(n=>{if(n.isBone&&/[a-z0-9][LR]$/.test(n.name))bones[n.name.slice(0,-1)+'.'+n.name.at(-1)]=n});
      const wardrobe=dressV4(rig);
      const motion=createMotion(rig),weapon=createWeapon(rig);
      weapon.setWeapon(Number(flags.gun??43));
      const grid=new T.GridHelper(14,70,0x56718d,0x9aaabb);
      const floor=new T.Mesh(new T.PlaneGeometry(14,14),new T.MeshStandardMaterial({color:0xc9d0d4}));
      floor.rotation.x=-Math.PI/2;floor.position.y=-.004;
      scene.add(grid,floor,new T.HemisphereLight(0xf1f8ff,0x9aa2a8,1.66));
      const block=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({color:0x987459,transparent:true,opacity:Number(flags.opacity||.67)}));
      scene.add(block);
      const outline=new T.LineSegments(new T.EdgesGeometry(block.geometry),new T.LineBasicMaterial({color:0x3c3735}));
      block.add(outline);
      for(const [x,y,z,k,color] of [[2,3,1,2.24,0xffedbf],[-2,2,-1,1.68,0xc4e1ff],[-1,2,4,1.26,0xddeeff]]){
        const l=new T.DirectionalLight(color,k);l.position.set(x,y,z);scene.add(l);
      }

      window.render=name=>{
        const action=ACTION[name],count=rows*columns;
        const angle=Number(flags.angle??90)*Math.PI/180,alt=Number(flags.alt??7)*Math.PI/180;
        const starts=flags.phases?.split(',').map(Number);
        const useLow=name.includes('Crawl'),close=flags.focus==='hands';
        let output=[];
        for(let i=0;i<count;i++){
          const t=starts?.[i]??(i/(count-1));
          const route=sampleTraversal(name,t,{climbHeight:Number(flags.height)});
          block.visible=!!route;
          if(route){
            block.scale.set(route.width,route.height,route.depth);
            block.position.set(0,route.height/2,-route.ledge-route.depth/2);
            root.position.set(route.x,route.y,route.z);
          }else root.position.set(0,0,0);
          let state={clip:name,phase:t,climbHeight:Number(flags.height),armed:action.armed,melee:Number(flags.melee??action.melee)};
          if(flags.physical){
            motion.reset();
            const crouch=name.includes('Crouch')?1:0,prone=name.includes('Prone')?1:0;
            const lean=name.endsWith('Right')?1:name.endsWith('Left')?-1:0;
            const aimPitch=(t-.5)*2*Number(flags.pitch||.78);
            state={physical:true,armed:action.armed,aiming:true,crouch,prone,lean,aimPitch,
              eye:prone?.426:crouch?1.01:1.62,time:1,travel:0,groundAt:()=>0,melee:-1};
            if(action.stride){
              state.travel=action.stride/60;state.forward=-action.dz/action.stride;state.strafe=action.dx/action.stride;state.lean=0;
              for(let k=0;k<60*t;k++)motion.update(1/60,state);
              state.locomotionSpeed=action.stride;
            }
          }
          weapon.restore();weapon.setMelee(state.melee);
          const pose=motion.update(0,state);
          weapon.update(0,state,pose);
          root.updateMatrixWorld(true);
          const center=new T.Vector3();
          if(route)center.set(0,name==='Climb'?1.64:1.18,name==='Climb'?-.83:-.94);
          else center.set(0,useLow?.43:.948,0);
          if(close){
            center.copy(bones.HandL.getWorldPosition(new T.Vector3())).lerp(bones.HandR.getWorldPosition(new T.Vector3()),.5);
          }
          const span=Number(flags.span||(close?1:route?name==='Climb'?3.6:2.85:2.17));
          camera.top=.5*span;camera.bottom=-camera.top;camera.right=camera.top*w/h;camera.left=-camera.right;
          camera.position.set(Math.sin(angle)*Math.cos(alt),Math.sin(alt),-Math.cos(angle)*Math.cos(alt)).multiplyScalar(7).add(center);
          camera.lookAt(center);camera.updateProjectionMatrix();
          renderer.render(scene,camera);
          const x=(i%columns)*w,y=Math.floor(i/columns)*h;
          ctx.drawImage(renderer.domElement,x,y);
          ctx.fillStyle='#0c2338';ctx.font='bold 15px sans-serif';
          ctx.fillText(name+'  '+t.toFixed(3),x+10,y+23);
          ctx.strokeStyle='#506278';ctx.strokeRect(x,y,w,h);
        }
        return sheet.toDataURL('image/jpeg',.94).split(',')[1];
      };
    })();
  `},
  plugins:[{name:'motion',setup(c){
    c.onLoad({filter:/\.glb$/},async({path})=>({contents:gzipSync(await readFile(path),{level:1}),loader:'base64'}));
  }}],
  bundle:true,minify:true,write:false,format:'iife',charset:'utf8',define:{TEST:'true'},target:'chrome112'
});
const html=resolve(dir,'pose-preview.html');
await writeFile(html,'<!doctype html><meta charset="utf-8"><body><script>'+bundle.text.replace(/<\/script/gi,'<\\/script')+'</script>');
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu']});
try{
  const page=await browser.newPage({offline:true,viewport:{width:960,height:720}});
  page.on('pageerror',e=>console.error(e.stack));
  await page.goto(pathToFileURL(html).href,{timeout:120000});await page.evaluate(()=>window.ready);
  for(const name of clips){
    const data=await page.evaluate(name=>window.render(name),name);
    const file=resolve(dir,(flags.tag||'stage')+'-'+name+'.jpg');
    await writeFile(file,Buffer.from(data,'base64'));console.log(file);
  }
}finally{await browser.close()}
