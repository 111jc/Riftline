// User-supplied art stays in the reference pane. GIFs are decoded locally,
// never injected into the live WebGL image or recording canvas.
import {data,toggle} from './review-library.js';
const $=id=>document.getElementById(id);
const table=data.fpsArt;
const uri=key=>$(table[key].id).textContent;
const run=/^(Rifle_)?Run(Back|Left|Right)?$/;
export function suggestedGuide(state,track){
  if(/^forefoot|^boot|^feet/.test(track))return 'A04';
  if(/^(left|right|hands|elbow|wrist|forearm|shoulder)/.test(track))return /Climb|Vault/.test(state.clip)?'A06':'A05';
  if(state.clip==='Vault')return 'D02';
  if(state.clip==='Climb')return state.climbHeight<1?'D03':'D04';
  if(run.test(state.clip))return state.clip.startsWith('Rifle')?'C10':'B08';
  return '';
}
async function decodeFrames(key){
  const url=uri(key),raw=url.slice(url.indexOf(',')+1);
  const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(raw):Uint8Array.from(atob(raw),c=>c.charCodeAt(0));
  const decoder=new ImageDecoder({type:'image/gif',data:bytes});
  const frames=[];
  try{
    await decoder.tracks.ready;
    const count=decoder.tracks.selectedTrack.frameCount;
    if(count!==table[key].frames)throw Error('GIF 帧数与清单不符');
    for(let i=0;i<count;i++){
      const {image}=await decoder.decode({frameIndex:i,completeFramesOnly:true});
      try{frames.push(await createImageBitmap(image));}
      finally{image.close();}
    }
    return frames;
  }catch(error){
    for(const frame of frames)frame.close();
    throw error;
  }finally{decoder.close();}
}

export class GuidePane{
  constructor(ui){
    this.ui=ui;this.frames={};this.pending={};this.failures={};this.linked=true;
    this.offset={L02:0,L04:0};this.lastFrame=-1;
    $('guideSelect').replaceChildren(...Object.entries(table).map(([id,item])=>{
      const el=document.createElement('option');el.value=id;
      el.textContent=id+' · '+item.title;return el;
    }));
    $('guideSelect').onchange=e=>this.show(e.target.value,true);
    $('guideMatch').onclick=()=>this.match();
    $('syncLoop').onclick=()=>{this.linked=!this.linked;this.show(this.key);};
    const shift=d=>{this.offset[this.key]+=d;this.tick();};
    $('offsetBack').onclick=()=>shift(-1);$('offsetNext').onclick=()=>shift(1);
  }
  dispose(){
    this.disposed=true;
    for(const set of Object.values(this.frames))for(const item of set)item.close();
  }
  hide(){
    this.active=false;
    $('guideToolbar').hidden=true;$('artFrame').hidden=true;$('paper').hidden=false;
  }
  match(){
    const ui=this.ui,s=ui.s,key=this.key;
    let clip=s.clip,climbHeight=s.climbHeight,track='auto',azimuth;
    if(key==='L02'||key==='B08'){clip='Run';azimuth=-Math.PI/2;}
    if(key==='L04'||key==='C10'){clip='Rifle_Run';azimuth=-Math.PI/2;}
    if(key==='D02'){clip='Vault';azimuth=Math.PI/2;}
    if(key==='D04'||key==='D03'){clip='Climb';climbHeight=key==='D03'?.72:1.76;azimuth=Math.PI/2;}
    if(key==='A06'){
      if(!['Climb','Vault'].includes(clip))clip='Climb';
      track=clip==='Vault'?'left':'hands';
    }
    if(key==='A04'){if(!/Walk|Run/.test(clip))clip='Run';track='forefoot';}
    if(key==='A05'){if(!s.armed)clip='Rifle_Aim';track='wrist';}
    ui.lens(track,false);
    if(azimuth!==undefined){ui.camera.azimuth=azimuth;ui.camera.elevation=.053;}
    ui.requestedGuide=key;
    ui.select({clip,climbHeight,reference:true,tour:false,compare:false,compareMotion:false});
  }
  photo(key){
    const img=$('paper'),item=table[key];
    if(img.dataset.source!==item.id){
      img.dataset.source=item.id;img.src=uri(key);
    }
    img.alt='动作参考 · '+key+' · '+item.title+(item.frames?' · 原始 GIF':'');
    return img;
  }
  show(key,reset=false){
    if(!table[key])return;
    if(this.key!==key||reset){
      this.panel=0;
      if(key==='B08'||key==='C10')this.panel=2;
      else if(key==='A04'||key==='A05')this.panel=1;
      else if(key==='A06')this.panel=4;
    }
    this.key=key;this.active=true;this.lastFrame=-1;
    const item=table[key],loop=!!item.frames;
    $('guideToolbar').hidden=false;$('guideSelect').value=key;
    $('loopControl').hidden=!loop;$('guideTabs').hidden=loop;
    $('guideKind').textContent='动作参考 · '+(loop?'原包 GIF':'原包图纸')+' · '+key;
    $('artCaption').textContent=item.note+(loop?'。跟随进度时按单个周期等比例取帧，可微调参考相位。':'');
    const photo=this.photo(key);
    this.preview();
    if(loop){
      const ok=typeof ImageDecoder!=='undefined'&&!this.failures[key];
      $('syncLoop').disabled=!ok;toggle($('syncLoop'),ok&&this.linked);
      $('syncLoop').textContent=ok&&this.linked?'跟随进度':'原速循环';
      $('offsetBack').disabled=$('offsetNext').disabled=!ok||!this.linked;
      $('loopStep').textContent=ok&&this.linked?'解码中':'GIF';
      if(!ok||!this.linked)return;
      if(this.frames[key])return this.tick();
      if(!this.pending[key]){
        this.pending[key]=decodeFrames(key).then(frames=>{
          if(this.disposed){for(const frame of frames)frame.close();return;}
          this.frames[key]=frames;
          if(this.key===key&&this.active&&this.linked)this.tick();
        }).catch(()=>{
          this.failures[key]=true;
          if(this.key===key&&this.active)this.show(key);
        });
      }
      return;
    }
    const tabs=['全图',...item.panels.map(p=>p.label)];
    $('guideTabs').replaceChildren(...tabs.map((title,i)=>{
      const b=document.createElement('button');b.textContent=title;
      toggle(b,i===this.panel);b.onclick=()=>{this.panel=i;this.show(key);};
      return b;
    }));
    const show=()=>{
      if(this.active&&this.key===key&&this.panel&&photo.naturalWidth>0){
        this.preview(photo,item.panels[this.panel-1].xywh);
      }
    };
    if(photo.complete)show();
    else photo.decode().then(show).catch(()=>{});
  }
  preview(source,rect){
    const canvas=$('artFrame');
    canvas.hidden=!source;$('paper').hidden=!!source;
    if(!source)return;
    const [x,y,w,h]=rect||[0,0,source.width,source.height];
    if(canvas.width!==w)canvas.width=w;
    if(canvas.height!==h)canvas.height=h;
    const ctx=canvas.getContext('2d');ctx.clearRect(0,0,w,h);
    ctx.drawImage(source,x,y,w,h,0,0,w,h);
  }
  tick(){
    const key=this.key,s=this.ui.s,frames=this.frames[key];
    if(!s.reference||!this.active||!this.linked||!frames)return;
    const n=frames.length;
    const frame=((Math.floor(s.phase*n)+this.offset[key])%n+n)%n;
    if(frame===this.lastFrame)return;
    this.preview(frames[frame]);this.lastFrame=frame;
    $('loopStep').textContent=(frame+1)+' / '+n;
    $('artFrame').dataset.index=String(frame);
  }
}
