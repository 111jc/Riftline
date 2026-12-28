// Isolated, pointer-free regression. Reuse the local debug game's dev API
// without generating a package or touching the shared test HTML.
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
const tests=dirname(fileURLToPath(import.meta.url)),base=resolve(tests,'..');
const out=resolve(tests,'hud-out'),shell=process.env.RIFT_HEADLESS_SHELL||'';
await mkdir(out,{recursive:true});
const pageFile=resolve(tests,'debug.html'),html=await readFile(pageFile,'utf8');
const sources=[...new Set([...html.matchAll(/data:image\/png;base64,iVBORw0KGgoAAAANSUhEUgAAASwAAABo[A-Za-z0-9+/=]+/g)].map(x=>x[0]))];
console.log('Available HUD silhouettes',sources.length);
const test=await build({entryPoints:[resolve(base,'src/hud.js')],bundle:true,write:false,format:'iife',
  globalName:'testHUD',define:{TEST:'true',GUN_ICONS:JSON.stringify(sources)}});
const errors=[];
const browser=await chromium.launch({headless:true,...(existsSync(shell)?{executablePath:shell}:{channel:'msedge'}),
  args:['--mute-audio','--disable-background-networking','--disable-extensions','--no-first-run']});
try{
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  await page.addInitScript(()=>{
    window.__RIFTLINE_NO_CAPTURE__=true;
    window.deniedCalls=0;
    const blocked=()=>{window.deniedCalls++;return undefined};
    for(const [owner,key] of [[Element.prototype,'requestPointerLock'],[Element.prototype,'setPointerCapture'],
      [Element.prototype,'releasePointerCapture'],[Element.prototype,'requestFullscreen'],
      [HTMLElement.prototype,'focus'],[window,'focus']]){
      Object.defineProperty(owner,key,{value:blocked,configurable:false,writable:false});
    }
  });
  page.on('pageerror',x=>{errors.push(String(x));console.log(String(x).slice(0,350))});
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,400))}});
  await page.goto(pathToFileURL(pageFile).href);
  await page.waitForFunction(()=>window.dev);
  await page.addScriptTag({content:test.outputFiles[0].text});
  await page.evaluate(async()=>{
    const d=window.dev;
    d.frozen=true;
    Object.assign(d.p,{map:0,mode:0,quality:1,autoScale:0,hints:1,showFps:1,sound:0,music:0,primary:0,secondary:2});
    await d.play();
    if(!d.g)throw new Error('Simulation was not initialized');
    const game=d.g;
    const overlay=document.createElement('canvas'),composition=document.createElement('canvas');
    const h=new testHUD.HUD(overlay);
    const raw=document.getElementById('world');
    const text=[],ctx=h.c;
    const draw=ctx.fillText.bind(ctx);
    ctx.fillText=(s,x,y,...rest)=>{
      if(!(Number.isFinite(x)&&Number.isFinite(y))||/NaN|undefined|Infinity/.test(String(s)))throw Error('Invalid HUD label '+s);
      text.push(String(s));draw(s,x,y,...rest);
    };
    const frame=()=>{
      composition.width=innerWidth;composition.height=innerHeight;
      const c=composition.getContext('2d');
      d.screen.draw(game,.017);c.drawImage(raw,0,0,innerWidth,innerHeight);
    };
    frame();
    const image=()=>{
      const x=document.createElement('canvas');x.width=innerWidth;x.height=innerHeight;
      const c=x.getContext('2d');c.drawImage(composition,0,0);c.drawImage(overlay,0,0,x.width,x.height);
      return x.toDataURL('image/jpeg',.926);
    };
    const fixture=(name)=>{
      const g=Object.create(game);
      const set=(k,v)=>Object.defineProperty(g,k,{value:v,writable:true,configurable:true});
      set('screen',{fps:60,quality:3,grade:{name:'超高'},width:1600,height:900});
      set('director',Object.create(game.director));
      set('rules',{...game.rules});
      set('profile',{...game.profile});
      set('ammo',{...game.ammo});
      set('state',{...game.state});
      set('gun',{...game.gun});
      set('stats',{...game.stats});
      set('melee',{active:false});
      set('mobility',{canClimb:false,climbing:false,kind:''});
      Object.assign(g,{time:13.5,intro:0,prone:0,climb:0,msgTime:0,mapOpen:false,scoreboard:false,ads:0,car:null,drone:null,squad:false});
      if(name==='intro'){g.time=1.6;g.intro=4.4;}
      if(name==='training'){g.mode=3;g.duration=0;g.intro=2.6;}
      if(name==='action')g.action={text:'截取数据  A'};
      if(name==='reload'){g.reload=.73;g.ammo.ammo=2;g.hp=42;g.armor=0;}
      if(name==='hurt'){g.hp=18;g.hurtTime=.22;g.armor=0;g.hurtDir=.4;}
      if(name==='melee'||name==='hands'){
        g.melee={active:true,id:name==='melee'?3:0,busy:false,progress:0,spec:{name:name==='melee'?'蝴蝶刀':'徒手格斗'}};
      }
      if(name==='climb'){g.mobility.canClimb=true;g.mobility.kind='vault'}
      if(name==='vault'){g.mobility.climbing=true;g.mobility.kind='mantle';g.climb=.57;}
      if(name==='prone'){g.prone=1;g.crouch=1;}
      if(name==='zoom'){g.gun.magnified=true;g.ads=1;g.scopeFov=12;g.steady=true;g.breath=.72;}
      if(name==='clean'){g.profile.hints=0;g.profile.showFps=0;g.rules.radar=false;}
      if(name==='drone')g.drone={pos:g.pos,life:15,duration:20,bomb:1};
      if(name==='car')g.car=g.fleet.cars[0];
      if(name==='custom'||name==='rules'||name==='respawn'){
        Object.assign(g.rules,{armor:0,health:200,physics:'instant',friendly:.35,destruction:false,supplies:0,radar:false,respawn:6});
        Object.assign(g,{maxHp:200,hp:150,maxArmor:0,armor:0,duration:0,scoreboard:name==='rules',respawn:name==='respawn'?4.1:0});
      }
      if(name==='score')g.scoreboard=true;
      if(name==='map')g.mapOpen=true;
      if(name==='squad'||name==='hotspot'||name==='teamscore'){
        g.squad=true;g.mode=name==='hotspot'?8:4;g.scoreboard=name==='teamscore';
        Object.assign(g.director,{zone:0,points:[17,24],cap:40,zoneTeam:1,contested:false,zoneIn:14.4});
      }
      if(name==='outbreak'||name==='interval'){
        g.mode=5;g.director.wave=4;g.director.horde={next:g.time+5.4,active:name==='outbreak',pending:13,upgrades:[1,2,0]};
      }
      if(name==='campaign'){g.mode=6;g.op={target:0,voice:3.1,story:{title:'最后的封条',call:'凌川'},line:'货单被改过。查一下 B 区称重站的原始数据。',instruction:()=> 'A   调取行车记录'};}
      if(name==='bomb'){g.mode=7;g.op={armed:1,fuse:14.4,defuse:1.74,instruction:()=> '守住 B 点   15 s'};}
      return g;
    };
    h.draw(game);
    window.sample=name=>{
      text.length=0;
      let g=fixture(name);
      if(name==='liveScope'||name==='liveMelee'||name==='liveProne'){
        // Change only the private simulation input structure. No input is
        // dispatched to the browser, the OS or any user-facing surface.
        if(name==='liveScope'){game.select(1);d.inp.aim=true;d.step(34);}
        if(name==='liveMelee'){d.inp.aim=false;game.equipMelee(3);d.step(33);}
        if(name==='liveProne'){game.mobility.toggleProne();d.step(29);}
        g=game;frame();
      }
      h.draw(g);
      const sample=ctx.getImageData(0,0,overlay.width,overlay.height).data;
      let opaque=0,mean=0;
      for(let i=3;i<sample.length;i+=4){mean+=sample[i];if(sample[i]>163)opaque++}
      return {url:image(),labels:text.slice(),opaque:opaque*4/sample.length,alpha:mean*4/(255*sample.length)};
    };
    window.overlayResize=()=>{h.resize();frame()};
  });
  const modes=process.argv.slice(2);
  for(const mode of modes.length?modes:['intro','normal','training','reload','custom','clean','melee','climb','prone','zoom','hotspot','interval','bomb','campaign','drone','car','map','rules','score','respawn']){
    const [name,view]=mode.split('@');
    if(view){
      const [width,height]=view.split('x').map(Number);
      await page.setViewportSize({width,height});
      await page.evaluate(()=>window.overlayResize());
    }
    const result=await page.evaluate(mode=>window.sample(mode),name);
    const words=result.labels.join(' ');
    console.log(mode,'opaque',Math.round(1000*result.opaque)/10+'%, mean alpha',Math.round(result.alpha*1000)/10+'%',words.slice(-110));
    if(name==='custom')assert.match(words,/∞/);
    if(name==='zoom')assert.match(words,/U/);
    if(name==='melee')assert.match(words,/蝴蝶刀/);
    if(name==='normal')assert.ok(result.opaque<.054);
    if(name==='training')assert.match(words,/训练武器库/);
    if(name==='rules')assert.match(words,/房间|本局规则/);
    await writeFile(resolve(out,mode+'.jpg'),Buffer.from(result.url.split(',')[1],'base64'));
  }
  assert.equal(await page.evaluate(()=>document.pointerLockElement===null),true);
  console.log('Suppressed host requests',await page.evaluate(()=>window.deniedCalls));
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
