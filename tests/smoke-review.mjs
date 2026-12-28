// Compare exact framebuffer pixels with and without an actor behind the same
// cloud. Keep the HUD out of the color test and count its labels separately.
import {background} from './background.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const out='tests/smoke-results',old=process.argv.includes('--before'),tag=old?'before':'after';
await mkdir(out,{recursive:true});
const rows=[];
await background(async({page,run,action})=>{
 await run(()=>{Object.assign(dev.p,{quality:0,mode:3,map:7,music:0,hints:0,sound:0,autoScale:0,showFps:0});dev.menu()});
 await action('play');await page.waitForFunction(()=>dev.g&&!dev.loading,null,{timeout:80000});
 await run(()=>{
  dev.frozen=true;
  const g=dev.g;g.time=9;g.intro=g.msgTime=0;dev.step(1);g.director.update=()=>{};
  for(const e of g.director.actors){e.model.root.visible=e.shade.visible=false;e.hp=0}
  g.arms.root.visible=false;g.legs.root.visible=false;
  const e=g.director.units[0];
  g.director.spawn(e,[0,41]);e.pos.y=0;e.model.root.rotation.y=Math.PI;e.spot=0;
  g.director.present(e,.3);
  g.camera.position.set(0,1.62,51);g.camera.rotation.set(-.067,0,0,'YXZ');g.camera.updateMatrixWorld();
  g.camera.getWorldDirection(g.aim);g.camera.fov=70;g.camera.updateProjectionMatrix();
  g.pos.set(0,0,51);
 });
 for(const quality of (old?[0,1,3,5]:[0,1,2,3,4,5])){
  await run(async q=>{
   const g=dev.g,s=dev.screen;
   dev.p.quality=q;g.smoke.fields.length=0;g.smoke.update(0);s.configure(g);await g.field.ready;
   s.draw(g,0);s.draw(g,0)
  },quality);
  const tests=[
   ['clear',0,0,70],['outside',5,2.4,70],['scoped',5,2.4,22],['inside',.1,2.4,70],
   ['back',-2,2.4,70],['behindTarget',15.7,2.4,70],['expired',5,13.4,70],['late',5,11.1,70],['edge',5,1.2,70,3.36],['distant',6.45,2.5,85],['flank',5,2.5,70,6.62]
  ];
  for(const test of tests){
   const result=await run(([label,dist,age,fov,offset=0])=>{
    const {g,screen:s,hud}=dev,cam=g.camera,e=g.director.units[0],gl=s.r.getContext();
    const w=s.width,h=s.height;cam.fov=fov;cam.updateProjectionMatrix();
    const rw=Math.floor(w*(fov<40?.24:.14)),rh=Math.floor(h*(fov<40?.79:.42)),left=(w-rw)>>1,bottom=(h-rh)>>1;
    const draw=visible=>{
     e.model.root.visible=visible;e.shade.visible=visible;
     if(s.film)s.film.values.sunVisible.value=0;
     s.draw(g,0);
     if(visible&&!e.model.root.visible)throw Error('Simulation visibility lost');
     const pixels=new Uint8Array(rw*rh*4);
     gl.readPixels(left,bottom,rw,rh,gl.RGBA,gl.UNSIGNED_BYTE,pixels);return pixels;
    };
    g.smoke.fields.length=0;
    if(age)g.smoke.deploy(g.pos.clone().set(offset,0,51-dist),age);
    g.smoke.update(0);
    draw(false);
    const no=draw(false),yes=draw(true);
    let diff=0,peak=0,px=0;
    for(let i=0;i<no.length;i+=4){
     const n=Math.max(Math.abs(no[i]-yes[i]),Math.abs(no[i+1]-yes[i+1]),Math.abs(no[i+2]-yes[i+2]));
     peak=Math.max(peak,n);diff+=n;px+=Number(n>4)
    }
    const body=e.pos.clone();body.y=1.27;
    let markers=0,seenBars=0;
    e.spot=12;e.feedbackUntil=g.time+4;g.cursor={target:e};g.echo.ttl=1;
    const bar=g.impacts.drawBar,diamond=hud.diamond;
    g.impacts.drawBar=()=>seenBars++;
    hud.diamond=()=>markers++;
    hud.markers(g,0);hud.diamond=diamond;g.impacts.drawBar=bar;e.spot=0;g.echo.ttl=0;
    const data=s.r.domElement.toDataURL('image/jpeg',.93).split(',')[1];
    return {px,peak,diff,body:g.smoke.blocks(cam.position,body),seenBars,markers,gl:gl.getError(),data};
   },test);
   const {data,...r}=result;
   await writeFile(out+'/'+tag+'-'+quality+'-'+test[0]+'.jpg',Buffer.from(data,'base64'));
   rows.push({quality,label:test[0],...r});assert.equal(r.gl,0);
  }
  console.log(quality,rows.filter(v=>v.quality===quality).map(r=>r.label+'='+r.px+'/'+r.markers).join(' '));
 }
},{file:process.env.RIFT_FILE||'tests/debug.html',width:960,height:540});
await writeFile(out+'/'+tag+'.json',JSON.stringify(rows,null,2));
if(!old){
 for(const r of rows){
  if(['clear','expired','behindTarget','flank'].includes(r.label))assert(r.px>100&&!r.body&&r.markers>0&&r.seenBars>0,'Expected visible actor '+JSON.stringify(r));
  if(['outside','scoped','inside','back','late','edge','distant'].includes(r.label))assert(r.body&&r.px===0&&r.peak===0&&!r.markers&&!r.seenBars,'Leak '+JSON.stringify(r));
 }
}
