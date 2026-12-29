import {cpus,platform} from 'node:os';
import {digest} from './glb.mjs';
import {chromium} from 'playwright-core';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const directory=resolve(process.env.V4_FIELD||'tests/v4-output/assets/field-final');
await mkdir(directory,{recursive:true});
const pagePath=process.env.V4_REVIEW||'D:/断层行动/V4实机验收/动作验收.html';
const manifest=JSON.parse(await readFile('assets/v4/manifest.json','utf8'));
const shots=[
  ['stance','Idle',.12,'auto',.29,.067,3.32],
  ['walk','Rifle_Walk',.36,'auto',.91,.11,3.54],
  ['run','Rifle_Run',.69,'auto',-1.12,.12,3.46],
  ['jump','Rifle_Jump',.43,'auto',1.06,.14,4.05],
  ['head','Rifle_Aim',.17,'head',.71,.11,1.00],
  ['hands','Glove',.42,'right',1.61,.19,.65],
  ['finger','Rifle_Aim',.4,'right',1.31,.065,.55],
  ['shoulder','Rifle_Walk',.5,'shoulder',1.95,.25,.94],
  ['elbow','Rifle_Run',.24,'elbow',-1.43,.10,.99],
  ['vest','Idle',.25,'body',.71,.2,1.21],
  ['rear','WalkLeft',.41,'rear',-2.75,.21,1.44],
  ['knee','Rifle_Crouch',.49,'knees',.16,.24,1.54],
  ['boot','Walk',.37,'boot',.78,.32,.73],
  ['med','Rifle_Walk',.25,'auto',.42,.14,7.64],
  ['dist','Rifle_Walk',.25,'auto',.42,.15,14.6]
];
const pageHash=digest(await readFile(pagePath)),machine={platform:platform(),cpu:cpus()[0].model,logical:cpus().length};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--disable-background-timer-throttling']});
try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,300));});
  await page.goto(pathToFileURL(resolve(pagePath)).href+'?manual=1');
  await page.evaluate(()=>window.v4Review.ready);
  const boot=await page.evaluate(()=>v4Review.stats());
  assert.equal(boot.assets.layers.find(x=>x.lod==='near')?.glbBytes,manifest.tiers.near.bytes);
  const report={pagePath,pageHash,machine,browser:browser.version(),boot,errors,shots:[]};
  for(const actor of [0,6,2])for(const [name,clip,phase,track,azimuth,elevation,distance] of shots){
    if(actor!==0&&!['head','vest','rear','walk','knee'].includes(name))continue;
    const lod=name==='dist'?'far':name==='med'?'mid':'near';
    const opt={actor,clip,phase,lod,track,azimuth,elevation,distance};
    const {image,...data}=await page.evaluate(async args=>{
      const r=window.v4Review;
      const {actor,clip,lod,phase,...opts}=args;
      await r.configure({actor,weapon:43,skin:0,parts:null,clean:true,compare:true,map:4,quality:3,width:1920,height:1080,lod,clip,phase,stationary:true});
      const frame=r.frame({phase,...opts});
      const image=frame.toDataURL('image/png');
      const model=r.model,reference=r.original;
      const bones=new Set(Object.values(model.rig.bones));
      let error=0;
      for(const b of bones){
        const a=b.matrixWorld.elements,c=reference.rig.bones[b.name].matrixWorld.elements;
        for(let i=0;i<16;i++)error=Math.max(error,Math.abs(a[i]-c[i]));
      }
      return {image,stats:r.stats(),jointError:error,bones:bones.size,weapon:r.weapons[43].name};
    },opt);
    const filename='actor-'+actor+'-'+name+'.png';
    console.log(filename,data.stats.current.body,data.stats.reference.body,data.jointError);
    assert(data.jointError<1e-5&&data.bones===70);
    assert(data.stats.reference.weapon===data.stats.current.weapon);
    await writeFile(join(directory,filename),Buffer.from(image.split(',')[1],'base64'));
    report.shots.push({...opt,filename,...data});
  }
  await writeFile(join(directory,'comparisons.json'),JSON.stringify(report,null,2));
  if(errors.length)throw Error(errors.join(','));
}finally{await browser.close()}

