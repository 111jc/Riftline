// Compiled into the same static script as the game. The byte bank contains
// its interleaved scene/model/HDR payload, never executable code.
import {inflateSync} from 'three/addons/libs/fflate.module.js';
const pieces=__TOY_PIECES__;
const bytes=new Uint8Array(__TOY_SIZE__);
const message=document.querySelector('#boot-status');
const progress=document.querySelector('#boot-progress');
function binary(start,size){return bytes.subarray(start,start+size)}
function encoded(start,size){
 const chunk=binary(start,size);
 let text='';
 for(let i=0;i<chunk.byteLength;i+=8192)text+=String.fromCharCode(...chunk.subarray(i,i+8192));
 return btoa(text);
}
async function loadBytes(url){
 const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer'});
 if(!response.ok)throw Error('Local file missing: '+url);
 return response.arrayBuffer();
}
async function sound(ctx,url){return ctx.decodeAudioData(await loadBytes(url))}
function enter(__toyBinary,__toyEncoded,__toySound){
 /* GAME_BODY */
}
async function load(){
 if(location.protocol==='file:')throw Error('请通过本地 HTTP 静态服务器或支持 WebGL 的游戏平台打开此目录。');
 const gl=document.createElement('canvas').getContext('webgl2');
 if(!gl)throw Error('这个环境无法使用 WebGL 2。请在桌面浏览器中启用硬件加速后重试。');
 gl.getExtension('WEBGL_lose_context')?.loseContext();
 const total=pieces.reduce((n,p)=>n+p[3],0);
 let loaded=0,next=0;
 async function take(){
  while(next<pieces.length){
   const [file,offset,length,n]=pieces[next++];
   const zipped=new Uint8Array(await loadBytes(file));
   if(zipped.byteLength!==n)throw Error('Incomplete game file: '+file);
   const unpacked=inflateSync(zipped,{out:binary(offset,length)});
   if(unpacked.length!==length)throw Error('Incorrect game file: '+file);
   loaded+=n;
   progress.value=loaded/total;
   message.textContent='正在载入场景与装备　'+Math.floor(100*loaded/total)+'%';
  }
 }
 await Promise.all([take(),take(),take()]);
 message.textContent='正在准备大厅';
 enter(binary,encoded,sound);
}
load().catch(err=>{
 console.error('Riftline load error',err);
 const note=err.message.startsWith('请')||err.message.startsWith('这个')?err.message:'资源加载失败。请确认全部游戏文件均已解压且可访问。';
 const target=document.querySelector('#boot-status');
 if(target)target.textContent=note;else document.getElementById('app').textContent=note;
 const button=document.getElementById('retry');if(button){button.hidden=false;button.onclick=()=>location.reload()}
});

