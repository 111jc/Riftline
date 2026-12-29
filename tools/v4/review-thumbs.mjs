// Generate navigation tiles from real rendered frames. The viewport always
// draws the live game scene; no tile participates in the 3D rendering.
import {chromium} from 'playwright-core';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {writeFile,mkdir} from 'node:fs/promises';
import {strict as assert} from 'node:assert';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const dir=join(root,'tests/v4-output/review');
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu']});
try{
  const page=await browser.newPage({viewport:{width:640,height:480},offline:true});
  page.on('pageerror',e=>console.error(e.stack));
  await page.goto(pathToFileURL(join(dir,'preview.html')).href+'?manual=1',{timeout:120000});
  const thumbs=await page.evaluate(async()=>{
    const r=window.v4Review;await r.ready;
    const tiles={};
    await r.configure({width:172,height:244,quality:2,clip:'Idle',clean:true,weapon:43});
    for(const actor of r.actors){
      await r.configure({actor:actor.index});
      const canvas=r.frame({phase:.12,track:'head',azimuth:.31,elevation:.028,distance:.985,target:[0,-.125,0],fov:42});
      tiles[actor.id]=canvas.toDataURL('image/webp',.92);
    }
    const moments={
      Idle:.12,Down:.82,Bind:0,Glove:.3,Grenade_Throw:.478,Jump:.48,Slide:.55,Prone:.82,
      Rifle_Fire:.138,Rifle_Jump:.43,Rifle_Slide:.54,Rifle_Ready:.25,Rifle_Pitch:.28,
      Rifle_PivotL:.75,Rifle_PivotR:.77,Climb:.43,Vault:.47,Rifle_Prone:.88,
      Crawl:.4,Rifle_Crawl:.4,GetUp:.54,Rifle_GetUp:.57,Reload:.5,Switch:.31,Hit:.35,
      Inspect:.49,Melee:.37,MeleeHeavy:.49,Punch:.39,Heal:.55
    };
    await r.configure({actor:0,width:110,height:164});
    for(const a of r.actions){
      await r.configure({clip:a.name});
      const low=/Down|Prone|Crawl|Slide|GetUp/.test(a.name);
      const azimuth=a.name.includes('Left')?.2:a.name.includes('Right')?-.2:
        /Walk|Run|Vault|Climb/.test(a.name)?-1.26:/Idle|Bind/.test(a.name)?.04:.74;
      const canvas=r.frame({phase:moments[a.name]??.52,azimuth,
        elevation:low?.72:.115,track:a.name==='Glove'?'hands':'auto'});
      tiles[a.name]=canvas.toDataURL('image/webp',.9);
    }
    return tiles;
  });
  for(const url of Object.values(thumbs))assert(url.startsWith('data:image/webp;base64,')&&url.length>1000);
  await writeFile(join(dir,'thumbnails.json'),JSON.stringify(thumbs));
  console.log('Rendered',Object.keys(thumbs).length,'library tiles');
}finally{await browser.close()}
