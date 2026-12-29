// Offline WebGL draw audit. The callbacks and pixel readback below are
// deliberate test overhead and unsuitable for measuring gameplay FPS.
import {chromium} from 'playwright-core';
import {resolve,dirname,join} from 'node:path';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {strict as assert} from 'node:assert';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const args=process.argv.slice(2),sample=args.includes('--sample'),fast=args.includes('--fast');
const staging=args.includes('--staging');
const base=join(root,'tests/v4-output/review'),deliver=process.env.RIFTLINE_ASSET_ROOT||'D:/断层行动';
const file=fast?join(base,'preview.html'):staging?join(base,'candidate.html'):join(deliver,'V4实机验收/动作验收.html');
const dir=join(base,'matrix'+(fast?'-fast':staging?'-candidate':'')+(sample?'-sample':''));
await mkdir(dir,{recursive:true});
const summary={started:new Date().toISOString(),file,sha256:createHash('sha256').update(await readFile(file)).digest('hex'),
  sample,fast,width:768,height:512,quality:2,lod:'near',errors:[],actors:[],network:[],release:'WebGL draw verification'};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--disable-background-timer-throttling']});
const page=await browser.newPage({offline:true,viewport:{width:summary.width,height:summary.height}});
page.on('pageerror',e=>summary.errors.push(e.stack||e.message));
page.on('request',r=>{if(/^https?:/i.test(r.url()))summary.network.push(r.url().slice(0,256));});
page.on('console',m=>{if(m.type()==='error')summary.errors.push(m.text().slice(0,380));});
const save=()=>writeFile(join(dir,'matrix.json'),JSON.stringify(summary,null,2));
const common=[0,3,5,7,23,39,43,47,59,79,87,110,111,112,114,115,119,129,133,161];
try{
  await page.goto(pathToFileURL(file).href+'?manual=1',{timeout:120000});
  const manifest=await page.evaluate(async({width,height,quality,lod})=>{
    const r=v4Review;await r.ready;
    await r.configure({clean:true,width,height,quality,lod,clip:'Rifle_Aim',phase:.36,weapon:43});
    return {actors:r.actors,actions:r.actions,weapons:r.weapons.map(g=>g.id),gpu:r.stats().gpu};
  },summary);
  summary.browser=browser.version();summary.gpu=manifest.gpu;
  for(const actor of manifest.actors){
    if(sample&&![0,2,14].includes(actor.index))continue;
    console.log('WebGL',actor.id);
    const start=performance.now();
    const batch=await page.evaluate(async({actor,sample,common})=>{
      const r=v4Review,gl=r.screen.r.getContext();
      const results={actor:actor.id,issues:[],actions:[],weapons:[],variants:[]};
      await r.configure({actor:actor.id,weapon:43,skin:0,parts:null,clip:'Rifle_Aim',phase:.36,stationary:true});
      const px=new Uint8Array(16);
      function inspect(clip,phase,gun,group=''){
        const m=r.model,a=r.actions.find(a=>a.name===clip),arm=a.armed;
        const hooks=[];
        let bodyDraws=0,gunDraws=0;
        const visit=(o,held=false)=>{
          const isHeld=held||o.userData.v4Weapon===true;
          if(o.isMesh){
            const old=o.onAfterRender;
            o.onAfterRender=function(...args){
              if(args[2]===r.g.camera){
                if(isHeld)gunDraws++;else bodyDraws++;
              }
              return old?.apply(this,args);
            };
            hooks.push([o,old]);
          }
          for(const c of o.children)visit(c,isHeld);
        };
        visit(m.root);
        let canvas;
        try{canvas=r.frame({phase,clock:.42,flash:false,stationary:true});}
        finally{for(const [node,fn] of hooks)node.onAfterRender=fn;}
        gl.readPixels((canvas.width>>1)-1,(canvas.height>>1)-1,2,2,gl.RGBA,gl.UNSIGNED_BYTE,px);
        const error=gl.getError(),metrics=m.metrics();
        const record={clip,phase,gun,bodyDraws,gunDraws,body:r.stats().current.body,
          weapon:r.stats().current.weapon,pixel:((px[0]<<16)+(px[1]<<8)+px[2]).toString(16).padStart(6,'0')};
        const fail=reason=>results.issues.push({...record,group,reason});
        const bones=new Set(Object.values(m.rig.bones));
        if(bones.size!==70||[...bones].some(b=>!b.matrixWorld.elements.every(Number.isFinite)))fail('nonfinite / missing joints');
        if(!bodyDraws||!record.body)fail('no body');
        if(px[3]===0||error!==0||gl.isContextLost())fail('WebGL readback '+error);
        if(m.rig.entry.id!==actor.id||m.pose.name!==clip||Math.abs(m.pose.phase-phase)>1e-5)fail('mismatch');
        if(m.rig.gunRig.spec.id!==gun||metrics.id!==gun)fail('gun mismatch');
        if(Boolean(metrics.visible)!==arm)fail('visibility');
        if(arm){
          if(!gunDraws||!record.weapon)fail('no gun');
          const {muzzle,direction,wristL,wristR,errorL,errorR}=metrics;
          if(![...muzzle,...direction,...wristL,...wristR,errorL,errorR].every(Number.isFinite))fail('nonfinite contacts');
          if(Math.abs(Math.hypot(...direction)-1)>.001)fail('bore vector');
          record.rightMm=Number((errorR*1000).toFixed(4));record.leftMm=Number((errorL*1000).toFixed(4));
          record.muzzle=muzzle.map(n=>Number(n.toFixed(5)));
          record.bore=direction.map(n=>Number(n.toFixed(5)));
          if(group==='weapon'&&direction[2]>-.97)fail('aim bore off-axis');
        }else if(a.melee>0&&!gunDraws)fail('missing melee tool');
        return record;
      }
      for(const a of r.actions){
        if(sample&&!['Idle','Bind','Grenade_Throw','Reload','MeleeHeavy','Melee','Rifle_Aim','Rifle_Run','Climb','Rifle_Prone','Rifle_Fire','Switch'].includes(a.name))continue;
        const phases=a.name==='Grenade_Throw'?[.18,.538,.65]:a.name==='Rifle_Fire'?[.135,.28,.69]:[.07,.46,.83];
        await r.configure({clip:a.name,phase:phases[0],weapon:43});
        for(const phase of phases)results.actions.push(inspect(a.name,phase,43,'action'));
      }
      for(const {id,name} of r.weapons){
        if(sample&&![0,3,7,43,111,114,119].includes(id))continue;
        await r.configure({clip:'Rifle_Aim',phase:.41,weapon:id,skin:0,parts:null});
        results.weapons.push({...inspect('Rifle_Aim',.41,id,'weapon'),name});
      }
      for(const id of (sample?[3,111]:common)){
        const parts=(id%2)?[2,1,1,2,2]:[3,2,2,1,3];
        const phase=.52;
        await r.configure({clip:'Reload',phase,weapon:id,skin:3,parts});
        results.variants.push({...inspect('Reload',phase,id,'variant'),parts:r.state.parts});
        await r.configure({clip:'Rifle_Run',phase:.29});
        results.variants.push({...inspect('Rifle_Run',.29,id,'variant'),parts:r.state.parts});
      }
      results.memory=r.stats().memory;
      return results;
    },{actor,sample,common});
    await writeFile(join(dir,actor.id+'.json'),JSON.stringify(batch));
    const actionSet=new Set(batch.actions.map(x=>x.clip)),gunSet=new Set(batch.weapons.map(x=>x.gun));
    const peak=key=>Math.max(...batch.weapons.map(w=>w[key]??0));
    const row={actor:actor.id,actions:actionSet.size,guns:gunSet.size,variants:batch.variants.length,
      frames:batch.actions.length+batch.weapons.length+batch.variants.length,issues:batch.issues.length,
      memory:batch.memory,maxAimRightMm:peak('rightMm'),maxAimLeftMm:peak('leftMm'),elapsed:(performance.now()-start)/1000};
    summary.actors.push(row);
    if(row.issues)summary.errors.push(...batch.issues.slice(0,12));
    console.log(row);
    await save();
    if(!sample){assert.equal(row.actions,manifest.actions.length);assert.equal(row.guns,manifest.weapons.length);}
  }
  if(!sample)assert.equal(summary.actors.length,manifest.actors.length);
  for(const k of ['actions','guns','variants','frames','issues'])summary[k]=summary.actors.reduce((a,b)=>a+b[k],0);
  assert.equal(summary.network.length,0);
  assert.equal(summary.errors.length,0);
  summary.ok=true;
}catch(e){
  summary.errors.push(String(e.stack||e));summary.ok=false;process.exitCode=1;
  console.error(e);
}finally{
  summary.finished=new Date().toISOString();
  await save();await browser.close();
  console.log('Saved',join(dir,'matrix.json'));
}
