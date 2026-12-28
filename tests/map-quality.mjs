// Production gameplay scene at every preset. Detect a black, white or
// non-finite HDR result even when WebGL reports no API errors.
import assert from 'node:assert/strict';
import {background} from './background.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
const out='tests/scenes31';
const ids=process.argv.length>2?process.argv.slice(2).map(Number):[0,1,2,3,4,5,6,7];
const report=[];
await mkdir(out,{recursive:true});
await background(async({page,run,action})=>{
 const warnings=[];
 page.on('console',m=>{if(/INVALID_OPERATION|INVALID_VALUE|out of memory|shader error/i.test(m.text()))warnings.push(m.text().slice(0,180))});
 for(const map of ids){
  await run(map=>{
   dev.frozen=false;dev.menu();
   Object.assign(dev.p,{map,mode:3,level:2,primary:43,secondary:42,actor:2,quality:1,music:0,sound:0,hints:0,showFps:0,autoScale:0});
   dev.menu()
  },map);
  await action('play');await page.waitForFunction(()=>dev.g&&!dev.loading,null,{timeout:75000});
  await run(()=>{dev.frozen=true;dev.g.intro=dev.g.msgTime=0;dev.step(2)});
  const totals=[];
  for(const q of [1,3,5,0,2,4,1]){
   const row=await run(async q=>{
    const s=dev.screen,g=dev.g,r=s.r,gl=r.getContext();
    if(q!==s.quality){dev.p.quality=q;s.configure(g);await g.field.ready}
    dev.step(2);s.draw(g,0);
    const w=s.width,h=s.height;
    const px=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);
    const stats=(x0,x1,y0,y1)=>{
     let n=0,sum=0,sq=0,white=0,black=0;
     for(let y=Math.floor(y0*h);y<y1*h;y+=6)for(let x=Math.floor(x0*w);x<x1*w;x+=6){
      const off=4*(w*y+x),v=px[off]*.2126+px[off+1]*.7152+px[off+2]*.0722;
      sum+=v;sq+=v*v;n++;white+=Number(v>245);black+=Number(v<5);
     }
     return {mean:+(sum/n).toFixed(2),contrast:+Math.sqrt(Math.max(0,sq/n-(sum/n)**2)).toFixed(2),white:white/n,black:black/n}
    };
    return {map:g.map,quality:q,gl:gl.getError(),lost:gl.isContextLost(),width:w,height:h,center:stats(.22,.76,.34,.73),
     visible:stats(.02,.98,.03,.96),calls:s.calls,solids:g.field.boxes.length,meshes:g.field.root.children.length,
     data:q===5||q===1?r.domElement.toDataURL('image/webp',.931).split(',')[1]:null}
   },q);
   const {data,...meta}=row;
   if(data)await writeFile(out+'/game-'+map+'-'+q+'.webp',Buffer.from(data,'base64'));
   assert.equal(row.gl,0);assert.equal(row.lost,false);
   assert(row.visible.mean>12&&row.visible.mean<237&&row.visible.contrast>11,JSON.stringify(meta));
   assert(row.center.contrast>5&&row.center.white<.86&&row.center.black<.86,JSON.stringify(meta));
   totals.push(row.meshes);report.push(meta);
  }
  assert.equal(totals[0],totals.at(-1),'quality cycle did not release old detail meshes');
  assert.equal(new Set(report.filter(r=>r.map===map).map(r=>r.solids)).size,1);
  await writeFile(out+'/presets.json',JSON.stringify(report,null,2));
  console.log('Field',map,'mean luma, contrast on each quality',report.slice(-7).map(r=>[Math.round(r.visible.mean),Math.round(r.visible.contrast)]));
 }
 assert.deepEqual(warnings,[]);
},{width:1280,height:720});
