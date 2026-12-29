import {background} from './background.mjs';
import {build} from 'esbuild';
import {mkdir,writeFile} from 'node:fs/promises';
import {V4_LIST} from '../src/v4/catalog.js';

const out='tests/v4-output/firstperson'+(process.argv[6]?'/'+process.argv[6]:'');await mkdir(out,{recursive:true});
const file=out+'/isolated.html';
await writeFile(file,'<!DOCTYPE html><meta charset="utf-8"><title>Viewmodel QA</title>');
const [q='3',gun='0',poses='hip,climb,look,left,inspect,slide,fists,knife,ads',who='all']=process.argv.slice(2);
const crew=who==='all'?V4_LIST:who.split(',').map(id=>V4_LIST.find(v=>v.id===id));
const built=await build({entryPoints:['tests/v4-firstperson-scene.js'],define:{TEST:'true'},bundle:true,format:'iife',write:false,
 loader:{'.webp':'dataurl','.png':'dataurl','.jpg':'dataurl','.hdr':'binary'}});
const bytes=url=>Buffer.from(url.split(',')[1],'base64');
await background(async({page,run})=>{
  await page.context().setOffline(true);
  page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,2600))});
  page.on('pageerror',e=>console.error(e.stack));
  await page.addScriptTag({content:built.outputFiles[0].text});
  const jobs=poses==='anatomy'?[
    ...['hip','run','fire','climb','guard','fists','knife','left','right','reload'].map(pose=>({quality:3,actors:crew,guns:[0],pose})),
    ...['change21','change33','change52','change69'].map(pose=>({quality:3,actors:[crew[0]],guns:[5,43,111,112,113,115,116,136,151],pose})),
    ...['step','vault','climb'].map(kind=>({quality:3,actors:crew.slice(0,3),guns:[0],pose:'ledge'+kind+'-28'}))
  ]:poses==='spot'?[
    ...['hip','climb','guard','look','slide'].map(pose=>({quality:3,actors:crew,guns:[0],pose})),
    ...['wrist','wrist15'].map(pose=>({quality:5,actors:crew.filter(k=>['OP03','OP04','OP07','OP10','OP11','OP12'].includes(k.id)),guns:[0],pose})),
    {quality:3,actors:[crew[0]],guns:[11,12,15,16,20,28,32,37,46,50,55,63,64,88,142,145,148,161],pose:'grip'},
    {quality:3,actors:[crew[0]],guns:[113,116,117],pose:'feed'},
    {quality:1,actors:crew,guns:[0],pose:'hip'},
    {quality:5,actors:crew,guns:[0],pose:'hip'}
  ]:poses.split(',').map(pose=>({quality:+q,actors:crew,guns:gun.split(',').map(Number),pose}));
  for(const {quality,actors,guns,pose} of jobs){
    const key='q'+quality+'-gun'+(guns.length===1?guns[0]:'Variants')+'-'+pose;
    await run(([n,title])=>window.sheetStart(n,title),[actors.length*guns.length,'V4 · 第一人称材质检查 / '+key+'   视角模型独立渲染']);
    let i=0;
    for(const actor of actors)for(const id of guns){
      const frame=await run(a=>window.firstPerson(...a),[actor.index,quality,id,pose,i++]);
      await writeFile(out+'/'+actor.id+'-'+key.replace('Variants',id)+'.jpg',bytes(frame));
    }
    const sheet=await run(()=>window.sheet());
    await writeFile(out+'/All-'+key+'.jpg',bytes(sheet));
    console.log(key,i,'viewmodels');
  }
  console.log(await run(()=>window.firstDone()));
},{file,width:1024,height:576});
