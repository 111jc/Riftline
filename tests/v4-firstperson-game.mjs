// Run against a private --test build. All gameplay mutations use Playwright's
// isolated, offline browser context. The local save never touches a real profile.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {background} from './background.mjs';
import {V4_LIST} from '../src/v4/catalog.js';

const dir='tests/v4-output/firstperson';
const [who='all',quality='3',input=dir+'/game.html']=process.argv.slice(2);
const out=dir+'/mission-q'+quality;
await mkdir(out,{recursive:true});
const crew=who==='all'?V4_LIST:who.split(',').map(id=>V4_LIST.find(e=>e.id===id));
const results={build:input,testMode:true,quality:+quality,viewport:[1280,720],map:0,mode:3,crew:[]};
await background(async({page,run})=>{
  page.on('pageerror',e=>console.error(e.stack));
  page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,1200))});
  await page.context().setOffline(true);
  await page.reload();
  await run(async()=>{
    dev.frozen=true;
    const seed=781;
    let i=seed;
    Math.random=()=>((i=Math.imul(i,1664525)+1013904223>>>0)/4294967296);
    window.testMove=(x,z,yaw=0,pitch=0)=>{
      const g=dev.g;g.pos.set(x,0,z);g.velocity.set(0,0,0);
      g.yaw=yaw;g.pitch=pitch;g.prevY=0;g.grounded=true;dev.inp.reset();dev.step(3);
    };
    window.testTap=(key,n)=>{dev.inp.once.add(key);dev.step(n)};
  });
  for(const {id,index} of crew){
    console.log('Entering',id);
    const started=await run(async({index,quality})=>{
      dev.menu();
      Object.assign(dev.p,{actor:index,map:0,mode:3,level:1,primary:0,secondary:5,
        melee:3,sound:0,music:0,hints:0,showFps:0,quality,autoScale:0,resolution:100});
      await dev.play();
      const {g,screen}=dev;
      if(!g)throw Error('Mission startup failed');
      g.intro=0;dev.step(5);
      const left=g.arms.root.children[0];
      const viewMeshes=new Set([g.legs.root.children[0]]);
      for(const hand of g.arms.root.children.slice(0,2)){
        viewMeshes.add(hand);viewMeshes.add(hand.children[0]);
      }
      for(const {hand,arm} of g.melee.hands.limbs){
        viewMeshes.add(hand);viewMeshes.add(arm);
      }
      const buffers=new Set([...viewMeshes].map(n=>n.geometry));
      const materials=new Set([...viewMeshes].map(n=>n.material));
      const released=window.viewRelease={buffers:buffers.size,materials:materials.size,freedBuffers:0,freedMaterials:0};
      for(const g of buffers){
        const onFree=()=>{released.freedBuffers++;g.removeEventListener('dispose',onFree)};
        g.addEventListener('dispose',onFree);
      }
      for(const m of materials){
        const onFree=()=>{released.freedMaterials++;m.removeEventListener('dispose',onFree)};
        m.addEventListener('dispose',onFree);
      }
      return {gpu:screen.gpu,online:navigator.onLine,actor:g.profile.actor,body:g.body.rig?.entry?.id,
        glove:left.material.userData.viewKit,
        sleeve:left.children[0].geometry.userData.kit,leg:g.legs.root.children[0].geometry.userData.kit,
        melee:g.melee.hands.limbs[0].hand.material.userData.viewKit,
        sameSleeve:g.melee.hands.limbs[0].arm.geometry===left.children[0].geometry};
    },{index,quality:+quality});
    for(const key of ['body','glove','sleeve','leg','melee'])assert.equal(started[key],id,id+' '+key);
    assert.ok(started.sameSleeve);
    assert.equal(started.online,false);
    results.gpu=started.gpu;
    const item={id,started,frames:[]};results.crew.push(item);
    async function snap(name){
      const state=await run(()=>{
        const {g,screen}=dev;
        return {weapon:g.index,shot:g.stats.shots,ads:g.ads,arms:g.arms.root.visible,
          legs:g.legs.root.children[0].visible,melee:g.melee.id,hands:g.melee.root.visible,
          slide:g.slide,prone:g.prone,climb:g.mobility.kind,phase:g.state.climb,
          reload:g.state.reload,heap:performance.memory?.usedJSHeapSize,
          geometry:screen.r.info.memory.geometries,textures:screen.r.info.memory.textures};
      });
      item.frames.push({name,...state});
      await page.screenshot({path:out+'/'+id+'-'+name+'.jpg',quality:94});
      return state;
    }

    assert.ok((await snap('01-hip')).arms);
    await run(()=>{dev.inp.aim=true;dev.step(28)});
    assert.ok((await snap('02-ads')).ads>.9);
    await run(()=>{dev.inp.reset();dev.inp.fire=true;dev.step(13);dev.inp.reset();testTap('KeyR',38)});
    const reload=await snap('03-reload');
    assert.ok(reload.reload>0&&reload.shot>0);
    await run(()=>{dev.step(170);testTap('Digit2',29)});
    assert.equal((await snap('04-pistol')).weapon,5);
    await run(()=>{testTap('KeyV',31)});
    assert.equal((await snap('05-knife')).melee,3);
    await run(()=>{testTap('Digit3',28)});
    assert.equal((await snap('06-fists')).melee,0);
    await run(()=>{testTap('Digit1',45);dev.g.pitch=-1.47;dev.step(5)});
    assert.ok((await snap('07-look')).legs);
    await run(()=>{testMove(-6.315,43.115);dev.inp.down.add('KeyW');dev.inp.down.add('ShiftLeft');testTap('Space',15)});
    const vault=await snap('08-vault');
    assert.ok(vault.climb==='vault'&&!vault.arms&&vault.hands,JSON.stringify(vault));
    await run(()=>{dev.inp.reset();dev.step(65);testMove(-5.141,42,1.571);testTap('Space',18)});
    const mantle=await snap('09-mantle');
    assert.ok(mantle.climb==='mantle'&&!mantle.arms&&mantle.hands,JSON.stringify(mantle));
    await run(()=>{
      dev.inp.reset();dev.step(65);testMove(0,57,0,-.24);
      dev.inp.down.add('KeyW');dev.inp.down.add('ShiftLeft');dev.step(10);
      dev.inp.down.add('KeyC');testTap('KeyC',18);
    });
    assert.ok((await snap('10-slide')).slide>0);
    await run(()=>{dev.inp.reset();dev.step(58);testTap('KeyZ',32)});
    assert.ok((await snap('11-prone')).prone>.9);
    item.release=await run(()=>{dev.menu();return window.viewRelease});
    assert.equal(item.release.buffers,item.release.freedBuffers,id+' retained first-person geometry');
    assert.equal(item.release.materials,item.release.freedMaterials,id+' retained first-person material');
    console.log('Checked',id,started.gpu,item.frames.length,item.release);
    await writeFile(out+'/'+id+'.json',JSON.stringify(item,null,2));
  }
  if(who==='all'){
    const labels=['腰射','瞄准','换弹','副武器','持刀','徒手','低头','翻越','攀爬','滑铲','卧倒'];
    for(const [i,{name}] of results.crew[0].frames.entries()){
      const images=await Promise.all(crew.map(async k=>{
        const image=await readFile(out+'/'+k.id+'-'+name+'.jpg');
        return {label:k.id+'   '+k.name+' · '+k.role,img:'data:image/jpeg;base64,'+image.toString('base64')};
      }));
      const sheet=await run(async({images,title})=>{
        const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
        const w=512,h=288;
        canvas.width=w*3;canvas.height=54+5*(h+38);
        ctx.fillStyle='#111c23';ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.fillStyle='#e6f0ef';ctx.font='bold 23px Microsoft YaHei, sans-serif';
        ctx.fillText(title,16,36);
        for(const [i,{label,img}] of images.entries()){
          const photo=new Image();photo.src=img;await photo.decode();
          const x=(i%3)*w,y=54+Math.floor(i/3)*(h+38);
          ctx.drawImage(photo,x,y,w-3,h-2);
          ctx.fillStyle='#d5e6e4';ctx.font='16px Microsoft YaHei, sans-serif';
          ctx.fillText(label,x+13,y+h+23);
        }
        return canvas.toDataURL('image/jpeg',.96);
      },{images,title:'断层行动    /    V4 第一人称    ·    '+labels[i]+'      |      赭岩矿区 自由训练    ·    实机截图'});
      await writeFile(out+'/All-'+name+'.jpg',Buffer.from(sheet.split(',')[1],'base64'));
    }
  }
},{file:input,width:1280,height:720});
await writeFile(out+'/'+(who==='all'?'all':'sample')+'.json',JSON.stringify(results,null,2));
console.log('Passed',crew.length,'live Mission viewmodel checks');

