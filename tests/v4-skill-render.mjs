// Controlled visual fixtures in the genuine game renderer. Starts a separate
// offline Edge profile and presses the normal X binding. The scene setup
// deliberately fixes test targets and the player position across all outfits.
// This is a development build inspection, not a scored or live player match.
import {chromium} from 'playwright-core';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFile,writeFile,mkdir,stat} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {V4_IDS} from '../src/v4/catalog.js';
import {operatorSkills} from '../src/operator-skills.js';

const quality=Number(process.argv[4]??3);
assert.ok(Number.isInteger(quality)&&quality>=0&&quality<=5);
const file=resolve(process.argv[2]||'tests/debug.html'),out=resolve('tests/v4-output/skills/render-q'+quality);
const ids=process.argv[3]&&process.argv[3]!=='all'?process.argv[3].split(',').map(Number):V4_IDS.map((_,i)=>i);
await mkdir(out,{recursive:true});
const report={build:'dev',quality,path:file,time:(await stat(file)).mtime.toISOString(),
  sha256:createHash('sha256').update(await readFile(file)).digest('hex'),width:1440,height:810,errors:[],rows:[]};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--mute-audio',
  '--disable-background-networking','--disable-background-timer-throttling']});
try{
  report.browser=browser.version();
  const context=await browser.newContext({offline:true,viewport:{width:report.width,height:report.height}});
  const page=await context.newPage();
  page.on('pageerror',e=>{report.errors.push(e.message);console.error(e.message)});
  page.on('console',e=>{
    if(e.type()==='error')report.errors.push(e.text().slice(0,260));
    if(e.type()==='error'||e.text().startsWith('SKILL:'))console.log(e.text().slice(0,260));
  });
  page.on('dialog',d=>d.dismiss().catch(()=>{}));
  page.on('request',r=>{if(/^https?:/i.test(r.url()))report.errors.push(new URL(r.url()).origin)});
  await page.addInitScript(()=>{
    window.__RIFTLINE_NO_CAPTURE__=true;
    if(location.protocol==='file:')localStorage.setItem('riftline.local.v1',JSON.stringify({sound:0,music:0,quality:1}));
    let v=37925841;
    Math.random=()=>((v=Math.imul(v,1664525)+1013904223>>>0)/4294967296);
  });
  await page.goto(pathToFileURL(file).href,{timeout:120000});
  assert.equal(await page.evaluate(()=>navigator.onLine),false);
  const limit=fn=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Visual check timed out')),150000);
    fn().then(resolve,reject).finally(()=>clearTimeout(timer));
  });
  for(const actor of ids){
    console.log('Preparing',V4_IDS[actor]);
    await limit(()=>page.evaluate(async ({actor,quality})=>{
      dev.frozen=true;dev.menu();
      Object.assign(dev.p,{map:4,mode:8,level:1,teamSize:4,primary:0,secondary:5,actor,sound:0,music:0,
        hints:1,quality,autoScale:0,resolution:100,showFps:0});
      dev.p.parts[0]=[0,0,0,0,actor===9?3:0];
      const logger=setInterval(()=>console.log('SKILL: '+document.querySelector('#loadLabel')?.textContent),8000);
      await dev.play();clearInterval(logger);console.log('SKILL: ready');
      const {g,inp}=dev;
      if(!g||dev.loading)throw Error('mission not ready');
      if(!g.body.rig)throw Error('V4 body missing');
      const d=g.director,make=(x,y,z)=>g.pos.clone().set(x,y,z);
      // Deterministic clear lane on map 4. Find it using the actual map
      // collision surface so an altered prop cannot hide a skill cue.
      const src=make(0,0,0),forward=make(0,0,-1);
      let location;
      function open(x,z){
        for(const side of [-1.1,0,1.1])for(const y of [.25,1.3,1.9]){
          src.set(x+side,y,z+6);
          if(g.cover(src,forward,23))return false;
        }
        for(const p of g.props)if(p.alive&&Math.abs(p.pos.x-x)<1.8&&p.pos.z<z+6&&p.pos.z>z-17)return false;
        return true;
      }
      for(let z=31;z>=-12&&!location;z-=2)for(let x=0;x<32&&!location;x++)for(const sign of [1,-1]){
        if(open(x*sign,z)){location=[x*sign,z];break}
      }
      if(!location)throw Error('No safe lane');
      console.log('SKILL: lane '+location);
      const [x,z]=location;
      g.pos.set(x,0,z);g.yaw=0;g.pitch=actor===1?-.64:actor===9?-.032:-.119;
      g.hp=actor===1||actor===12?35:100;g.armor=0;g.lastHurt=g.time;
      g.protection=0;g.velocity.set(0,0,0);g.intro=0;
      g.eyePos.copy(g.pos);g.eyePos.y+=1.62;
      g.duty.x=x;g.duty.z=z;
      const focus=d.units[0];
      for(const e of d.actors){e.model.root.visible=false;e.shade.visible=false;e.hp=0}
      const range=actor===9?15:actor===0?11:7;
      const placements=[[focus,actor===13?-1.1:0,range],[d.units[1],1,actor===9?14:9],[d.units[2],-1,actor===14?-5:12]];
      const units=placements.map(([e,dx,distance])=>{
        d.spawn(e,[x+dx,z-distance]);e.safety=0;e.fire=.25;e.los=true;e.yaw=e.model.root.rotation.y=Math.PI;
        e.hit=e.shoot=0;e._start=e.pos.x;return e;
      });
      d.update=dt=>{
        for(const e of units){
          d.prepare(e,dt);
          if(actor===11){
            const before=e.pos.x;
            e.pos.x=e._start+.5*Math.sin(g.time*3);
            e.gaitDistance+=Math.abs(e.pos.x-before);e.speed=Math.abs(e.pos.x-before)/dt/3.6;
          }
          d.present(e,dt);
        }
      };
      if(actor===9)inp.aim=true;
      for(let j=0;j<26;j++){g.step(1/60,inp);inp.next()}
      if(actor===6){g.ammo.ammo=0;g.startReload()}
      if(actor===0||actor===10){inp.press('KeyW');inp.press(actor===10?'ControlLeft':'ShiftLeft')}
      await Promise.all(units.map(e=>e.model.pending));
    },{actor,quality}));
    await page.keyboard.press('KeyX');
    const row=await limit(()=>page.evaluate(async actor=>{
      const {g,inp,hud,screen}=dev;
      const frames=actor===3?12:actor===4?65:actor===5?30:40;
      const d=g.director;
      for(let j=0;j<frames;j++){
        g.step(1/60,inp);inp.next();
        if(actor===1&&j===5){g.yaw=-.69;g.pitch=-.81}
        if(actor===5&&j===5)g.yaw=-.17;
        if(actor===13&&j===4){inp.press('KeyW');g.pitch=-.19}
        if(j===frames-5&&[2,8,14].includes(actor))g.hurt(15,d.units[actor===14?2:0].pos);
      }
      await Promise.all(d.actors.map(e=>e.model.pending));
      screen.draw(g,0);hud.draw(g);
      const a=g.skill,gl=screen.r.getContext();
      const result={actor:g.body.rig.entry.id,index:a.id,name:a.spec.name,ttl:a.ttl,cd:a.cd,
        detail:a.detail,message:g.message,credits:g.duty.value,phase:g.body.pose?.name,contacts:a.contacts.length,
        stock:a.uses,capacity:a.maxUses,buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],
        angular:a.azimuth,vertices:a.visual?.lines.geometry.drawRange.count||0,smoke:g.smoke.fields.length,
        position:g.pos.toArray(),v4:d.actors.filter(e=>e.model.rig).length,
        device:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER),
        lost:gl.isContextLost(),glError:gl.getError(),pointer:!!document.pointerLockElement};
      const image=document.createElement('canvas');image.width=innerWidth;image.height=innerHeight;
      const ctx=image.getContext('2d',{alpha:false,willReadFrequently:true});
      // Composite the exact game and HUD canvases without DOM debug widgets.
      ctx.drawImage(screen.canvas,0,0,image.width,image.height);
      const activePixels=ctx.getImageData(0,0,image.width,image.height).data;
      ctx.drawImage(hud.canvas,0,0,image.width,image.height);
      const jpeg=image.toDataURL('image/jpeg',.95);
      // A non-empty draw range alone says nothing about visibility. Render
      // the very same instant again with the transient cue suppressed, then
      // count pixels that actually changed before HUD composition.
      const lines=a.visual?.lines.mesh,device=a.visual?.device,smoke=g.smoke;
      const show=lines?.visible,deviceShow=device?.visible;
      const fields=smoke.fields,inside=smoke.inside,clouds=smoke.mesh.visible;
      function different(){
        screen.draw(g,0);ctx.drawImage(screen.canvas,0,0,image.width,image.height);
        const reference=ctx.getImageData(0,0,image.width,image.height).data;
        let changed=0;
        for(let i=0;i<reference.length;i+=4){
          if(Math.abs(activePixels[i]-reference[i])+Math.abs(activePixels[i+1]-reference[i+1])+
             Math.abs(activePixels[i+2]-reference[i+2])>12)changed++;
        }
        return changed;
      }
      try{
        if(lines)lines.visible=false;
        if(device)device.visible=false;
        if(actor===4){smoke.fields=[];smoke.inside=0;smoke.mesh.visible=false}
        result.effectPixels=different();
      }finally{
        if(lines)lines.visible=show;
        if(device)device.visible=deviceShow;
        if(actor===4){smoke.fields=fields;smoke.inside=inside;smoke.mesh.visible=clouds}
      }
      result.controlPixels=different();
      // Resolve delayed task events after the screenshot. In particular a
      // smoke cast alone is ineligible, and reload must actually finish.
      if(actor===4){inp.press('KeyW');inp.press('ShiftLeft')}
      if(actor===4||actor===6){
        for(let j=0;j<(actor===4?156:60);j++){g.step(1/60,inp);inp.next()}
      }
      result.afterCredits=g.duty.value;
      return {result,image:jpeg};
    },actor));
    const r=row.result;
    report.rows.push(r);
    await writeFile(resolve(out,V4_IDS[actor]+'.jpg'),Buffer.from(row.image.split(',')[1],'base64'));
    console.log(r.actor,r.name,r.ttl.toFixed(2),r.detail,'signal',r.vertices,'pixels',r.effectPixels,'credit',r.afterCredits);
    assert.equal(r.actor,V4_IDS[actor]);assert.equal(r.name,operatorSkills[actor].name);
    assert.equal(r.index,actor);assert.ok(r.ttl>0&&r.cd>0&&r.detail.length>0,r.message);
    if(actor===9)assert.equal(r.detail,'15 米','a side contact stole the range readout');
    if(actor===1||actor===12){
      assert.equal(r.capacity,operatorSkills[actor].uses);assert.equal(r.stock,r.capacity-1);
    }
    assert.ok(r.vertices>0||r.smoke>0,'no skill feedback '+r.actor);
    assert.ok(r.effectPixels-r.controlPixels>15,'no visible feedback '+r.actor);
    assert.ok(r.afterCredits>0,'no duty event '+r.actor);
    assert.equal(r.lost,false);assert.equal(r.glError,0);assert.equal(r.pointer,false);assert.equal(r.v4,7);
    assert.deepEqual(report.errors,[]);
  }
  await page.evaluate(()=>dev.menu());
}finally{
  await writeFile(resolve(out,ids.length===15?'checks.json':'sample.json'),JSON.stringify(report,null,2));
  await browser.close();
}
