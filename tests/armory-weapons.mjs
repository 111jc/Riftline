// No game, input, desktop or persistent browser state. Reuse the background
// harness, which stubs pointer, fullscreen and focus requests before startup.
import {build} from 'esbuild';
import {background} from './background.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const entries=process.argv.slice(2).map(Number).filter(Number.isInteger);
const ids=entries.length?entries:[43,42,44,0];
const src=`
import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createGun,weapons} from './src/op-weapons.js';
import {createArms} from './src/op-arms.js';
import {setOperatorQuality} from './src/op-quality.js';
const gl=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
gl.toneMapping=T.ACESFilmicToneMapping;
gl.setSize(1024,502);
const pmrem=new T.PMREMGenerator(gl);
const atlas=pmrem.fromScene(new RoomEnvironment(),.026);
const scene=new T.Scene(),sun=new T.DirectionalLight(0xffedd1,3.72),fill=new T.DirectionalLight(0xc1dffe,1.89);
sun.position.set(.64,.79,.44);fill.position.set(-.81,.41,-.62);
scene.add(sun,fill,new T.HemisphereLight(0xe7f2fa,0x857160,1.58));
scene.environment=atlas.texture;scene.environmentIntensity=.86;
const cam=new T.PerspectiveCamera(33,1024/502,.01,10);
setOperatorQuality(5);
const rig=createArms(scene);
const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function place(g,right){
 const box=new T.Box3().setFromObject(g),extent=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
 const eye=new T.Vector3(right?1:-1,right?.238:.091,right?.35:.035).normalize();
 const X=new T.Vector3(0,1,0).cross(eye).normalize(),Y=eye.clone().cross(X);
 let range=0;
 const tan=Math.tan(24*Math.PI/360);
 for(let k=0;k<8;k++){
  const p=new T.Vector3((k&1?.5:-.5)*extent.x,(k&2?.5:-.5)*extent.y,(k&4?.5:-.5)*extent.z);
  range=Math.max(range,p.dot(eye)+Math.max(Math.abs(p.dot(X))/cam.aspect,Math.abs(p.dot(Y)))/tan);
 }
 cam.fov=24;cam.position.copy(center).addScaledVector(eye,range*1.043);cam.lookAt(center);
}
window.draw=async({id:initial,quality=5,columns=2,views,sheet=false})=>{
 setOperatorQuality(quality);
 const sw=sheet?512:1024,sh=sheet?251:502;
 canvas.width=columns*sw;canvas.height=Math.ceil(views.length/columns)*sh;
 for(let j=0;j<views.length;j++){
  const [mode,kit=[0,0,0,0,0],skin=0,id=initial]=views[j];
  let model,mat;
  if(mode==='stock'||mode==='right'){
   rig.update(0,{time:0,ads:0});rig.root.visible=false;
   model=createGun(id,skin,kit);scene.add(model);mat=model.children[0].material;
   scene.background=new T.Color(0x62727b);place(model,mode==='right');
  }else{
   cam.position.set(0,0,0);cam.rotation.set(0,0,0);cam.fov=60;
   scene.background=new T.Color(0xb9c9ce);
   rig.set(id,skin,kit);
   rig.update(1/60,{time:1.67,inspect:mode==='inspect'?.45:0,ammo:mode==='hip'||mode==='ads'?weapons[id].capacity:0,stock:120,
     ads:mode==='ads'?1:0,reload:mode==='reload'?.31:mode==='charge'?.779:0});
   mat=rig.root.getObjectByName(weapons[id].name).getObjectByName('body').material;
  }
  const elapsed=performance.now();
  while((quality>=2&&!mat.userData.gear.gearScansReady.value||
    mat.userData.imported&&(!mat.userData.imported.pigmentReady.value||
      quality>=2&&!mat.userData.imported.reliefReady.value))&&performance.now()-elapsed<3800)await sleep(18);
  if(mat.userData.imported&&(!mat.userData.imported.pigmentReady.value||
     quality>=2&&!mat.userData.imported.reliefReady.value))throw Error('PBR maps did not decode');
  cam.updateProjectionMatrix();gl.render(scene,cam);
  const x=j%columns*sw,y=(j/columns|0)*sh;
  ctx.drawImage(gl.domElement,x,y,sw,sh);
  ctx.fillStyle='#172834';ctx.fillRect(x,y,207,25);ctx.fillStyle='#ffefda';ctx.font='bold 14px monospace';
  ctx.fillText(id+' '+weapons[id].name+'  '+mode+'  '+kit.join(''),x+8,y+17);
  if(model)model.userData.dispose();
 }
 if(gl.getContext().isContextLost())throw Error('Lost GL context');
 return canvas.toDataURL('image/jpeg',.955);
};
window.gallery=async()=>{
 const picks=[
  [43,'卡宾枪'],[45,'突击步枪'],[48,'战斗步枪'],
  [42,'重型手枪'],[59,'个人防卫武器'],[47,'无托步枪'],
  [44,'栓动狙击步枪'],[67,'精确射手步枪'],[74,'重型狙击步枪'],
  [87,'弹链机枪'],[111,'旋转机枪'],[119,'发射器']
 ];
 const W=2160,H=1450;
 canvas.width=W;canvas.height=H;
 ctx.fillStyle='#0e191f';ctx.fillRect(0,0,W,H);
 const font='"Microsoft YaHei",Arial,sans-serif';
 const text=(str,x,y,style,col,align='left')=>{
   ctx.font=style;ctx.textAlign=align;ctx.fillStyle=col;ctx.fillText(str,x,y);
 };
 const rule=(x,y,w,h,ink)=>{ctx.fillStyle=ink;ctx.fillRect(x,y,w,h)};
 const orange='#ff964a',white='#f0f1ea';
 for(let k=0;k<3;k++){
   const x=54+k*18;
   ctx.fillStyle=orange;ctx.beginPath();ctx.moveTo(x,91);ctx.lineTo(x+20,51);ctx.lineTo(x+31,51);
   ctx.lineTo(x+11,91);ctx.closePath();ctx.fill();
 }
 text('RIFTLINE',131,91,'italic 900 51px Arial',white);
 const divider=Math.ceil(162+ctx.measureText('RIFTLINE').width);
 rule(divider,54,2,37,'#52676c');
 text('断层行动',divider+32,88,'bold 35px '+font,white);
 text('军械库',divider+206,88,'bold 35px '+font,orange);
 text('12 / 164',W-51,78,'bold 37px Consolas, monospace',white,'right');
 text('武器外观选览',W-51,109,'19px '+font,'#a5b9bf','right');
 const margin=48,cw=678,rh=303,dx=693,dy=319;
 gl.setSize(1280,514);gl.setClearColor(0x000000,0);gl.toneMappingExposure=1.25;
 cam.aspect=1280/514;
 scene.background=null;rig.root.visible=false;
 const gradient=ctx.createLinearGradient(0,104,0,1440);
 gradient.addColorStop(0,'#243942');gradient.addColorStop(1,'#15272f');
 for(const [n,[id,group]] of picks.entries()){
   const x=margin+n%3*dx,y=141+Math.floor(n/3)*dy;
   ctx.save();
   ctx.beginPath();ctx.rect(x,y,cw,rh);ctx.clip();
   ctx.fillStyle=gradient;ctx.fillRect(x,y,cw,rh);
   const glow=ctx.createRadialGradient(x+cw*.53,y+rh*.53,0,x+cw*.53,y+rh*.53,395);
   glow.addColorStop(0,'rgba(160,197,208,.31)');glow.addColorStop(1,'rgba(54,85,94,.02)');
   ctx.fillStyle=glow;ctx.fillRect(x,y,cw,rh);
   for(let k=0;k<18;k++)rule(x+k*41,y,1,rh,'rgba(184,215,216,.039)');
   for(let k=0;k<8;k++)rule(x,y+k*41,cw,1,'rgba(184,215,216,.039)');
   rule(x,y,cw,1,'#46606a');rule(x,y,61,3,orange);
   text(weapons[id].name,x+20,y+40,'bold 28px '+font,white);
   text(group,x+cw-19,y+37,'bold 18px '+font,'#bcd1d4','right');
   const gun=createGun(id,0);scene.add(gun);place(gun,false);
   const material=gun.children[0].material,until=performance.now()+4200;
   while((!material.userData.gear.gearScansReady.value||material.userData.imported&&
     (!material.userData.imported.pigmentReady.value||!material.userData.imported.reliefReady.value))
     &&performance.now()<until)await sleep(18);
   cam.updateProjectionMatrix();gl.render(scene,cam);
   ctx.shadowColor='rgba(0,0,0,.44)';ctx.shadowBlur=11;ctx.shadowOffsetY=7;
   const width=[42,111].includes(id)?573:cw-22,height=width/cam.aspect;
   ctx.drawImage(gl.domElement,x+(cw-width)*.5,y+(rh-height)*.5+18,width,height);
   ctx.restore();gun.userData.dispose();
 }
 if(gl.getContext().isContextLost())throw Error('GL context lost during gallery generation');
 return canvas.toDataURL('image/jpeg',.971);
};
window.closeRig=()=>{rig.dispose();atlas.dispose();pmrem.dispose();gl.dispose();};
`;
const js=(await build({stdin:{contents:src,resolveDir:process.cwd()},bundle:true,write:false,format:'iife'})).outputFiles[0].text;
mkdirSync('tests/armory-proof',{recursive:true});
writeFileSync('tests/armory-proof/empty.html','<!doctype html><meta charset="utf-8"><title>Offline model verification</title>');
await background(async({page,run})=>{
  await page.addScriptTag({content:js});
  if(process.argv.includes('--sheet')){
    const mode=process.argv.includes('--right')?'right':process.argv.includes('--ads')?'ads':'stock';
    for(let page=0;page<7;page++){
      const views=Array.from({length:Math.min(24,164-24*page)},(_,k)=>[mode,undefined,0,k+24*page]);
      const image=await run(cfg=>window.draw(cfg),{columns:4,views,sheet:true,quality:4});
      writeFileSync('tests/armory-proof/'+mode+'-'+page+'.jpg',Buffer.from(image.split(',')[1],'base64'));
      console.log(mode,page);
    }
  }else if(process.argv.includes('--hero')){
    const views=[43,42,44,0].flatMap(id=>[['right',undefined,0,id],['hip',undefined,0,id]]);
    const image=await run(cfg=>window.draw(cfg),{columns:2,views,quality:5});
    writeFileSync('tests/armory-proof/featured.jpg',Buffer.from(image.split(',')[1],'base64'));
    console.log('Featured models',views.length,'angles');
    if(process.argv.includes('--gallery')){
      const panel=await run(()=>window.gallery());
      writeFileSync('tests/armory-proof/gallery.jpg',Buffer.from(panel.split(',')[1],'base64'));
      console.log('Gallery ready');
    }
  }else for(const id of ids){
    const views=[['stock'],['right'],['hip'],['reload'],['right',[1,1,1,1,3]],['right',[2,2,3,2,2],1]];
    if(id===43||id===42)views.push(['ads'],['charge']);
    const image=await run(cfg=>window.draw(cfg),{id,views});
    assert.ok(image.length>44000);
    writeFileSync('tests/armory-proof/model-'+id+'.jpg',Buffer.from(image.split(',')[1],'base64'));
    console.log('Verified',id,views.length,'views');
  }
  await run(()=>window.closeRig());
},{file:'tests/armory-proof/empty.html',width:96,height:96});
