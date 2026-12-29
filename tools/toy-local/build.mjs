// Read the current source tree. Compact assets are selected in memory.

import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
import {resolve,join,basename,extname,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gzipSync,deflateRawSync,inflateRawSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {build,transform} from 'esbuild';

const base=dirname(fileURLToPath(import.meta.url)),work=join(base,'work'),src=resolve(base,'../..'),dir=join(work,'static');
function archive(action){execFileSync('python',['-X','utf8',join(base,'archive.py'),action],{stdio:'inherit',windowsHide:true})}
mkdirSync(work,{recursive:true});
const {icons}=await import(pathToFileURL(join(src,'tools/silhouettes.mjs')));
const srcText=f=>readFileSync(join(src,f),'utf8').replaceAll('\r\n','\n');
const local=f=>readFileSync(join(base,f),'utf8');
const files={};
const digest=b=>createHash('sha256').update(b).digest('hex');
function emit(name,value){
 const buf=Buffer.from(value),path=join(dir,name);
 assert(!Object.hasOwn(files,name),name);
 mkdirSync(dirname(path),{recursive:true});
 writeFileSync(path,buf);
 files[name]={bytes:buf.length,sha256:digest(buf)};
 return './'+name;
}
function replace(s,a,b){
 assert(s.includes(a),'No matching release input: '+a.slice(0,100));
 return s.replaceAll(a,b);
}
function block(s,start,until,alt=''){
 const j=s.indexOf(start),k=s.indexOf(until,j+1);
 assert(j>=0&&k>j,'Unknown release markers: '+start);
 return s.slice(0,j)+alt+s.slice(k);
}
function client(js){
 js=replace(js,'const nativeGame=!!window.chrome?.webview;','const nativeGame=false;');
 js=block(js,'let updateStatus=', 'const lookFilter=', 'let pendingImport;\n');
 js=replace(js,'!nativeGame&&!exiting&&(load||game&&!game.end)','load||game&&!game.end');
 js=replace(js,'function hostState(value){if(nativeGame)window.chrome.webview.postMessage(value)}','function hostState(){}');
 js=block(js," if(overlay==='quit'){"," if(overlay==='fault')");
 js=block(js,"  case 'updates':","  case 'saveLeave':",`  case 'credits':{
   show('credits',UI.box('版本与署名　/　4.0.0','<pre id="toyLegal">正在读取本地许可与署名…</pre><div class="actions"><button class="primary" data-act="close">完成</button></div>','toyCredits'));
   const target=el('toyLegal');
   fetch('./credits.txt',{credentials:'omit'}).then(r=>{if(!r.ok)throw Error();return r.text()}).then(v=>target.textContent=v).catch(()=>target.textContent='请查看游戏包内的 credits.txt');
   break;
  }
`);
 js=block(js,"  case 'fullscreen':","  case 'resume':",`  case 'fullscreen':
   if(simulation)break;
   if(!document.fullscreenEnabled||!document.documentElement.requestFullscreen){notify('所在页面未授权全屏，请使用外层播放器的全屏功能');break}
   (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>notify('当前页面未允许全屏'));break;
`);
 js=replace(js,"world.hidden=false;lock();main.innerHTML","world.hidden=false;resetPointer();main.innerHTML");
 js=replace(js,"hide();inp.reset();lock();last=","hide();inp.reset();resetPointer();last=");
 js=replace(js,"notify('点击画面锁定鼠标')","notify('点击战场锁定视角，若未授权可按住 '+keyName(p,'Mouse2')+' 拖动')");
 js=replace(js,"notify('已模拟充值  +'","notify('已领取  +'");
 return js;
}
function menu(js){
 js=replace(js,"${btn('quit',icon(Power),'sys power','','退出游戏')}",'');
 js=replace(js,"btn('quit',icon(Power)+'退出游戏','outline')+",'');
 js=replace(js,"btn('updates','V'+document.querySelector('meta[name=riftline-version]').content+'　检查更新','updateLink')","btn('credits','V4.0.0　版本与署名','updateLink')");
 js=block(js,'export function quit(active,native){','export function abort()');
 js=replace(js,'模拟充值仅供本机试玩，不会产生真实交易。','行动币在本局游戏中免费领取。');
 js=replace(js,'本地演示账户，仅增加游戏内余额。无真实扣款，余额与物品均保存在当前浏览器。','请选择要领取的行动币数量，无需支付。行动币和物品仅保存在本机。');
 js=replace(js,"'<span>模拟 ¥'+n+'</span>'","'<span>免费领取</span>'");
 js=replace(js,'按 ¥${n} 档位模拟充值，仅向本地账户增加 ${n*100} 行动币。本次不会扣款。','向本机档案增加对应数量的行动币，无需支付。');
 js=js.replaceAll('确认模拟充值','确认领取').replaceAll('模拟充值','免费补给').replaceAll('确认模拟','确认领取');
 return js;
}
function adapt(name,text){
 if(name==='field-textures-hd.js')return "import t from './field-textures.js'; export default {concrete_wall_007:t.concrete_wall_008,road_damaged:t.asphalt_02,gravel_road:t.sandy_gravel_02,rusty_metal_04:t.rusty_metal_sheet,rocks_ground_05:t.sandy_gravel_02,peeling_painted_wall:t.concrete_wall_008}";

 if(name==='main.js')return client(text);
 if(name==='ui.js')return menu(text);
 if(name==='market.js')return replace(text,"log(p,'模拟充值 · ¥'+n,n*100)","log(p,'免费补给',n*100)");
 if(name==='audio.js')return replace(text,"c.decodeAudioData(Uint8Array.from(atob(url.split(',')[1]),ch=>ch.charCodeAt(0)).buffer)","__toySound(c,url)");
 if(name==='feedback-audio.js')return replace(text,'this.a.ctx.decodeAudioData(bytes(pcm[id]).buffer)','__toySound(this.a.ctx,pcm[id])');
 return text;
}
const packed=[],plain={},media=new Map(),typeCount={};
let used=0;
function storeBinary(bytes,source,asText){
 const result=(asText?'__toyEncoded':'__toyBinary')+'('+used+','+bytes.length+')';
 packed.push(bytes);used+=bytes.length;
 plain[source]=(plain[source]||0)+bytes.length;
 return result;
}
function asset(bytes,extension,preferred=''){
 const hash=digest(bytes);
 if(media.has(hash))return media.get(hash);
 const audio=['wav','mp3','flac'].includes(extension);
 const path=(audio?'sound':'images')+'/'+(preferred||hash.slice(0,16)+'.'+extension);
 const emitted=emit(path,bytes);
 media.set(hash,emitted);typeCount[extension]=(typeCount[extension]||0)+1;
 return emitted;
}
// Iterate the very large constants directly. The JS regexp engine cannot
// safely match the entire encoded texture or geometry bank in one capture.
const alphabet=new Uint8Array(65536);
for(const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=')alphabet[ch.charCodeAt(0)]=1;
function separate(name,s){
 let k=0,last=0,text='';
 for(let i=0;i<=s.length;i++){
  if(alphabet[s.charCodeAt(i)])continue;
  if(i-k>=280){
   const encoded=s.slice(k,i);
   const mime=s.slice(Math.max(0,k-35),k).match(/data:image\/(webp|jpeg|png);base64,$/);
   const start=k-1-(mime?.[0].length||0);
   assert((s[start]==='"'||s[start]==="'")&&s[start]===s[i]&&encoded.length%4===0,'Unrecognised constant '+name+': '+s.slice(k-36,k));
   const raw=Buffer.from(encoded,'base64');
   assert(raw.toString('base64')===encoded);
   const ext=mime?mime[1]==='jpeg'?'jpg':mime[1]:raw.toString('ascii',0,4)==='fLaC'?'flac':'';
   const next=ext?JSON.stringify(asset(raw,ext)):storeBinary(raw,name,true);
   text+=s.slice(last,start)+next;last=i+1;
  }
  k=i+1;
 }
 return text+s.slice(last);
}
const input=new Map();
for(const name of readdirSync(join(src,'src')).filter(n=>n.endsWith('.js')).sort()){
 const content=adapt(name,srcText('src/'+name));
 input.set(resolve(src,'src',name),separate(name,content));
}
assert.equal(icons.length,164);
const thumbnails=icons.map((uri,i)=>asset(Buffer.from(uri.slice(uri.indexOf(',')+1),'base64'),'png','w'+String(i).padStart(3,'0')+'.png'));
const hdr=new Map();
for(const name of ['evening_road_01_puresky.hdr','kloppenheim_01_puresky.hdr']){
 const data=readFileSync(join(src,'assets',name));
 hdr.set(name,storeBinary(data,name,false));
}
const plug={name:'local-asset-split',setup(api){
 const models=new Map();
 api.onLoad({filter:/\.glb$/},args=>{
  const file=basename(args.path)==='near.glb'?'mid.glb':basename(args.path);
  if(!models.has(file))models.set(file,storeBinary(gzipSync(readFileSync(join(src,'assets/v4',file))),file,true));
  return {contents:'export default '+models.get(file),loader:'js'};
 });
 api.onLoad({filter:/\.js$/},args=>{
  const contents=input.get(args.path);
  if(contents!==undefined)return {contents,loader:'js',resolveDir:dirname(args.path)};
 });
 api.onLoad({filter:/\.(hdr|webp|jpg|png|wav|mp3)$/},args=>{
  const name=basename(args.path),ext=extname(name).slice(1);
  const code=ext==='hdr'?hdr.get(name):JSON.stringify(asset(readFileSync(args.path),ext,name));
  assert(code);
  return {contents:'export default '+code,loader:'js'};
 });
}};
const options={bundle:true,write:false,target:'chrome112',format:'iife',minify:true,charset:'utf8',legalComments:'none'};
const built=await build({...options,entryPoints:[join(src,'src/main.js')],plugins:[plug],
 define:{TEST:'false',GUN_ICONS:JSON.stringify(thumbnails)}});
const engine=built.outputFiles[0].text;
for(const unwanted of ['window.close(','chrome.webview','checkChannel','GitHub.txt','模拟充值','模拟 ¥','<script','new WebSocket('])
 assert(!engine.includes(unwanted),'Unexpected platform path: '+unwanted);
const bank=Buffer.concat(packed);
assert.equal(bank.length,used);
const pieces=[];
const stride=2_430_000;
for(let k=0;k<bank.length;k+=stride){
 const bytes=bank.subarray(k,k+stride),compressed=deflateRawSync(bytes,{level:9});
 assert(inflateRawSync(compressed).equals(bytes));
 const path=emit('data/field-'+pieces.length+'.bin',compressed);
 pieces.push([path,k,bytes.length,compressed.length]);
}
const wrapper=local('bootstrap.js').replace('__TOY_PIECES__',JSON.stringify(pieces))
 .replace('__TOY_SIZE__',String(used)).replace('/* GAME_BODY */',()=>engine);
const final=await build({...options,stdin:{contents:wrapper,resolveDir:base,sourcefile:'toy-bootstrap.js'}});
const script=final.outputFiles[0].contents;
assert(script.byteLength<3500000,'Unexpected inline assets');
emit('game.js',script);
const style=await transform(['style.css','v2.css','v3.css','v4/crew.css'].map(f=>srcText('src/'+f)).join('\n')+'\n'+local('toy.css'),{loader:'css',minify:true});
emit('screen.css',style.code);
emit('index.html',local('index.html'));
const notice=['断层行动　/　RIFTLINE 4.0.0','本地静态候选。图像与音频按原始字节拆分，场景和角色数据随游戏编译，无单独可用的模型库。','紧凑版本只含单机玩法。授权记录中提及的桌面及服务器运行库未随此包分发。','',
 ...['LICENSE','THIRD_PARTY.md','third-party/three.txt','third-party/lucide.txt','third-party/retrofleshed.txt','FIELD-CREDITS.md','WEAPON-CREDITS.md'].map(f=>f+'\n\n'+srcText(f)+'\n'),
 'Sky: Poly Haven, Evening Road 01 (Pure Sky), Kloofendal 48d Partly Cloudy Pure Sky and Kloppenheim 01 (Pure Sky), CC0.'];
emit('credits.txt',notice.join('\n'));
const stats={typeCount,bankInputs:plain,bankBytes:used,compressedBytes:pieces.reduce((n,x)=>n+x[3],0),js:script.length,entries:Object.keys(files).length,
 total:Object.values(files).reduce((n,x)=>n+x.bytes,0)};
console.log(stats);
writeFileSync(join(work,'build.json'),JSON.stringify({...stats,files},null,2));
archive('pack');

