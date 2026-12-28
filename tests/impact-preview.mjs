// Build an ephemeral, isolated preview of the working sources. The normal
// debug bundle and release assets are never touched by this script.
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {mkdir,readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {icons} from '../tools/silhouettes.mjs';
const out='tests/impact-preview';await mkdir(out,{recursive:true});
const src=(await build({entryPoints:['src/main.js'],write:false,bundle:true,format:'iife',target:'chrome112',charset:'utf8',
  define:{TEST:'true',GUN_ICONS:JSON.stringify(icons)},
  loader:Object.fromEntries(['.webp','.png','.jpg','.avif','.wav','.mp3','.ogg','.woff2','.hdr'].map(t=>[t,t==='.hdr'?'binary':'dataurl']))})).outputFiles[0].text;
const css=(await readFile('src/style.css','utf8'))+(await readFile('src/v2.css','utf8'));
const version=JSON.parse(await readFile('package.json','utf8')).version;
const html='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="riftline-version" content="'+version+'"><style>'+css+'</style></head><body><div id="app"></div><script>'+src.replace(/<\/script/gi,'<\\/script')+'</script></body></html>';
const browser=await chromium.launch({channel:'msedge',headless:true});
const p=await browser.newPage({viewport:{width:1440,height:810}});
const errors=[];p.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)});
p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,180));errors.push(m.text())}});
const run=fn=>p.evaluate(fn);
const shot=async name=>p.screenshot({path:out+'/'+name+'.jpg',quality:95});
try{
 await p.route('**/*',route=>route.request().isNavigationRequest()?route.fulfill({status:200,contentType:'text/html;charset=utf-8',body:html}):route.abort());
 await p.addInitScript(()=>{let seed=335532;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)});
 await p.goto('http://localhost/isolated-impact-preview',{timeout:80000});
 await run(()=>{Object.assign(dev.p,{map:0,mode:3,level:1,hints:0,showFps:0,quality:2,shake:0,sound:0,music:0});dev.menu()});
 await p.locator('[data-act=play]').first().click({timeout:20000});
 await p.waitForFunction(()=>dev.g&&!dev.loading,null,{timeout:80000});
 await run(()=>{
  dev.frozen=true;
  const g=window.g=dev.g,i=window.i=dev.inp;window.s=dev.step;window.notes=[];
  const play=g.audio.play.bind(g.audio);g.audio.play=(key,...args)=>{notes.push(key);play(key,...args)};
  window.e=g.director.units[0];
  window.resetEnemy=(d=11)=>{g.director.spawn(e,[0,57-d]);e.clock=99;e.los=true;e.fire=999;};
  window.trigger=(h=1.18)=>{
    const d=e.pos.clone().sub(g.camera.position);d.y+=h;
    g.yaw=Math.atan2(-d.x,-d.z)-g.kick.drift;g.pitch=Math.atan2(d.y,Math.hypot(d.x,d.z))-g.kick.rise;
    i.trigger=true;s(1);return [g.impacts.current?.kind,e.hp,e.armor,g.impacts.current?.amount,notes.at(-1)];
  };
  resetEnemy();i.aim=true;s(23);
 });
 let stamp=await run(()=>trigger());console.log('first',stamp);assert.equal(stamp[0],'plate');assert.equal(stamp[4],'plate');await shot('plate');
 stamp=await run(()=>{s(7);const item=trigger();s(3);return item});console.log('second',stamp);assert.equal(stamp[0],'crack');assert.equal(stamp[3],68);await shot('crack');
 stamp=await run(()=>{s(5);const item=trigger();s(4);return item});console.log('third',stamp);assert.equal(stamp[0],'down');await shot('down');
 stamp=await run(()=>{s(47);resetEnemy();s(4);const item=trigger(1.64);s(4);return item});console.log('head',stamp);assert.equal(stamp[0],'finish');await shot('head');
 const pellet=await run(()=>{i.reset();g.select(g.loadout.indexOf(3));s(38);resetEnemy(3.5);g.clearKick();notes.length=0;trigger(1.24);s(3);return [g.impacts.list.length,notes.filter(x=>['bodyHit','crack','plate','finish','crit','down'].includes(x))]});
 console.log('pellets',pellet);assert.equal(pellet[0],1);assert.equal(pellet[1].length,1);await shot('pellets');
 const result=await run(()=>{s(107);return [g.impacts.list.length,g.fx.chips.length,g.fx.free.length]});
 console.log('retired',result);assert.equal(result[0],0);assert.equal(result[1]+result[2],426);
 assert.deepEqual(errors,[]);console.log('Impact visuals and hit priorities passed.');
}finally{await browser.close()}

