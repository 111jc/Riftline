// Capture the same in-map review canvas as the interactive app.
// node tests/v4-qa-capture.mjs --deliver [--page=.../动作验收.html] [--actors=M01]
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {readFileSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {options,select,delivery,save,write,ledger,provenance,hash,csv,weapons,round} from './v4-qa-lib.mjs';
import {V4_LIST} from '../src/v4/catalog.js';
const {check,warn,errors,warnings,finish}=ledger();
const file=resolve(options.page||join(delivery,'动作验收-V4.html'));
if(!existsSync(file))throw Error('Offline acceptance build is missing: '+file);
const actors=select(V4_LIST,'id',options.actors);
const weaponsById={
  M01:43,V4OP01:16,V4OP05:87,OP01:43,OP02:60,OP03:67,OP04:57,OP05:87,OP06:44,OP07:47,
  OP08:84,OP09:116,OP10:11,OP11:95,OP12:55
};
const width=Number(options.width||896),height=Number(options.height||1152);
const quality=Number(options.quality||4),map=4;
const report={provenance:provenance(),file,htmlHash:hash(readFileSync(file)),quality,map,width,height,views:[],errors,warnings};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--disable-background-timer-throttling','--disable-background-networking','--disable-component-update']});
const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,offline:true,acceptDownloads:false});
const page=await context.newPage();
page.on('pageerror',e=>errors.push(['browser',String(e.stack||e).slice(0,500)]));
page.on('console',m=>{if(m.type()==='error')errors.push(['console',m.text().slice(0,260)])});
page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(['external request',r.url().slice(0,160)])});
const shots=[];

try{
  await page.addInitScript(()=>{let seed=279388;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)});
  await page.goto(pathToFileURL(file).href+'?manual=1',{waitUntil:'load',timeout:120000});
  await page.waitForFunction(()=>Boolean(window.v4Review?.ready),null,{timeout:90000});
  const info=await page.evaluate(async()=>{
    const api=window.v4Review;await api.ready;
    return {ua:navigator.userAgent,actors:api.actors.map(a=>a.id),actions:api.actions.length,guns:api.weapons.length,stats:api.stats()};
  });
  report.host=info;console.log(info.ua,info.stats.gpu);
  check(info.actors.join()===V4_LIST.map(a=>a.id).join()&&info.actions>=56&&info.guns===164,'review coverage');
  for(const actor of actors)for(const group of ['A','B']){
    const gun=weaponsById[actor.id],armed=group==='B',clip=armed?'Rifle_Ready':'Idle',phase=armed?.08:.12;
    const args={actor,group,gun,armed,clip,phase,width,height,quality,map,weapon:weapons[gun].name};
    const result=await page.evaluate(async({actor,group,gun,armed,clip,phase,width,height,quality,map,weapon})=>{
      const r=window.v4Review;
      await r.configure({actor:actor.id,clean:true,quality,lod:'near',clip,phase,armed,melee:-1,weapon:gun,parts:null,skin:0,
        width,height,compare:false,map,stationary:true,skeleton:false});
      const ca=document.createElement('canvas'),ctx=ca.getContext('2d',{alpha:false,willReadFrequently:true});
      const top=124,bottom=88,sep=8;
      ca.width=width*3+sep*2;ca.height=top+height+bottom;
      ctx.fillStyle='#131B21';ctx.fillRect(0,0,ca.width,ca.height);
      ctx.textBaseline='middle';
      const label=(str,x,y,size,color='#ECF2F2',weight=500,align='left',family='"Microsoft YaHei UI","Microsoft YaHei",sans-serif')=>{
        ctx.font=weight+' '+size+'px '+family;ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(str,x,y);
      };
      ctx.fillStyle='#F88C56';ctx.fillRect(34,31,8,62);
      label(actor.id,68,62,44,'#F6A774',700,'left','Consolas,monospace');
      label(actor.name+'  /  '+actor.role,255,60,43,'#F4F6F7',700);
      label(armed?'B    持枪     ·     '+weapon:'A    空手',ca.width-36,48,34,'#F4F6F7',700,'right');
      label('零号船坞   /   近景模型   /   '+clip+'    '+Math.round(phase*100)+'%',ca.width-36,89,22,'#B1C3CD',500,'right');
      const panels=[];

      for(const [index,azimuth] of [0,-Math.PI/2,Math.PI].entries()){
        const target=[0,.95,index===1&&armed?-.34:0],name=['正面','左侧','背面'][index];
        let distance=4.35,canvas,bounds;
        const fov=29,elevation=.012;
        for(let attempt=0;attempt<4;attempt++){
          canvas=r.frame({clip,phase,azimuth,elevation,distance,target,fov,stationary:true,clock:.432,flash:false});
          const camera=r.g.camera,v=camera.position.clone();
          let x0=1,y0=1,x1=-1,y1=-1,count=0,off=0;
          r.model.root.traverseVisible(m=>{
            if(!m.isMesh)return;
            const n=m.geometry.attributes.position.count;
            for(let i=0;i<n;i++){
              m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld).project(camera);
              x0=Math.min(x0,v.x);x1=Math.max(x1,v.x);y0=Math.min(y0,v.y);y1=Math.max(y1,v.y);
              if(Math.abs(v.x)>1||Math.abs(v.y)>1||Math.abs(v.z)>1)off++;
              count++;
            }
          });
          const outer=Math.max(-x0,x1,-y0,y1);
          bounds={x0,y0,x1,y1,pixelHeight:Math.round((y1-y0)*height/2),count,off,outer,attempt};
          if(outer<.966||attempt===3)break;
          if(armed&&index===1&&Math.abs(x0+x1)>.04&&attempt===0){
            target[2]+=(x0+x1)*.5*Math.tan(fov*Math.PI/360)*distance*width/height;
          }else distance*=outer/.932;
        }
        if(canvas.width!==width||canvas.height!==height)throw Error('unexpected canvas dimensions');
        const x=index*(width+sep),y=top;
        // The real game pixels are copied 1:1. All labels are outside the frames.
        ctx.drawImage(canvas,x,y);
        label('0'+(index+1),x+32,ca.height-46,30,'#F6A774',700,'left','Consolas,monospace');
        label(name,x+94,ca.height-46,30,'#F4F6F7',600);
        label(['FRONT','LEFT','BACK'][index],x+width-36,ca.height-44,23,'#A9BBC8',600,'right','Consolas,monospace');
        const pc=ctx.getImageData(x,y,width,height).data;
        let total=0,sum=0,sum2=0;
        for(let j=0;j<pc.length;j+=4*163){
          const l=pc[j]*.213+pc[j+1]*.715+pc[j+2]*.072;
          sum+=l;sum2+=l*l;total++;
        }
        const luma=sum/total,contrast=Math.sqrt(sum2/total-luma*luma);
        const st=r.stats();
        panels.push({name,azimuth,elevation,distance,target,fov,bounds,luma,contrast,triangles:st.current?.total,
          body:st.current?.body,weapon:st.current?.weapon,geometries:st.memory?.geometries,textures:st.memory?.textures,programs:st.memory?.programs,
          switchMs:st.switchMs,drawMs:st.ms,root:r.model.root.position.toArray(),camera:r.g.camera.position.toArray()});
      }

      return {url:ca.toDataURL('image/jpeg',.97),panels,dimensions:[ca.width,ca.height],state:r.state,id:r.model.rig.entry.id,
        pose:r.model.pose.name,phase:r.model.pose.phase,gun:r.model.rig.gun.name,visible:r.model.rig.gun.visible};
    },args);
    const {url,...metadata}=result,bytes=Buffer.from(url.split(',')[1],'base64');
    const out='三视图/'+actor.id+'-'+group+'.jpg';
    check(metadata.id===actor.id&&metadata.pose===clip&&metadata.phase===phase&&metadata.visible===armed&&metadata.gun===args.weapon,'accepted state',out);
    check(bytes.length>70000&&bytes[0]===255&&bytes[1]===216,'JPEG payload',out);
    for(const p of metadata.panels){
      check(!p.bounds.off&&p.bounds.count>10000&&p.bounds.outer<.995&&p.contrast>6&&p.body>10000,'framing or black image',out,p);
      warn(p.bounds.pixelHeight>height*.72,'subject small',out,p.name,p.bounds.pixelHeight);
      shots.push({actor:actor.id,group,clip,phase,gun:armed?args.weapon:'',file:out,view:p.name,
        height:p.bounds.pixelHeight,offFrame:p.bounds.off,verts:p.bounds.count,body:p.body,weapon:p.weapon,
        distance:round(p.distance),fov:p.fov,contrast:round(p.contrast),luma:round(p.luma)});
    }
    write(out,bytes);
    report.views.push({file:out,sha256:hash(bytes),bytes:bytes.length,...metadata});
    save('views.json',report,true);csv('views.csv',shots);
    console.log(out,metadata.panels.map(p=>p.bounds.pixelHeight).join('/'),bytes.length,errors.length+' errors');
  }
  check(report.views.length===actors.length*2&&new Set(report.views.map(v=>v.sha256)).size===report.views.length,'coverage/duplicate screenshot');
  await page.evaluate(()=>window.v4Review.dispose());
}finally{
  await context.close();await browser.close();save('views.json',report,true);
}
finish();
