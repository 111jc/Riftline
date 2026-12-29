// Local-only verification and play server. Serves only checked files that
// were extracted from the candidate ZIP. No desktop or browser is opened.
import {createServer} from 'node:http';
import {readFileSync,createReadStream} from 'node:fs';
import {dirname,join,resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const base=dirname(fileURLToPath(import.meta.url));
const work=join(base,'work');
export const pkg=JSON.parse(readFileSync(join(work,'package.json'))),build=JSON.parse(readFileSync(join(work,'build.json')));
const types={'.js':'text/javascript; charset=utf-8','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8',
 '.txt':'text/plain; charset=utf-8','.bin':'application/octet-stream','.mp3':'audio/mpeg','.wav':'audio/wav',
 '.flac':'audio/flac','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
const hash=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
export async function local(port=0){
 const dir=join(work,pkg.extracted);
 assert.equal(hash(join(base,'../../dist',pkg.package)),pkg.sha256);
 for(const [name,entry] of Object.entries(build.files))assert.equal(hash(join(dir,name)),entry.sha256,name);
 const seen=new Set(),missing=[];
 const mount='/toy/rl400/';
 const server=createServer((req,res)=>{
  const host='127.0.0.1:'+server.address().port;
  if(req.headers.host!==host||req.socket.remoteAddress!=='127.0.0.1'||!['GET','HEAD'].includes(req.method)){res.writeHead(403);return res.end()}
  const path=req.url.split('?')[0];
  if(path==='/favicon.ico'){res.writeHead(204);return res.end()}
  if(path==='/'){res.writeHead(302,{Location:mount+'index.html'});return res.end()}
  if(path==='/check'){
   res.writeHead(200,{'content-type':types['.html']});
   return res.end('<!doctype html><meta charset="utf-8"><style>body{margin:0}iframe{position:absolute;inset:0;width:100%;height:100%;border:0}</style><iframe sandbox="allow-scripts allow-same-origin" src="'+mount+'index.html" title="local test"></iframe>');
  }
  const name=path.startsWith(mount)?path.slice(mount.length)||'index.html':'';
  if(!Object.hasOwn(build.files,name)){missing.push(path);res.writeHead(404);return res.end()}
  const size=build.files[name].bytes;
  seen.add(name);
  const headers={'content-type':types[extname(name)],'cache-control':'no-store','x-content-type-options':'nosniff',
   'accept-ranges':'bytes','referrer-policy':'no-referrer',
   'content-security-policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' blob:; media-src 'self' blob: data:; base-uri 'none'; object-src 'none'; form-action 'none'"};
  let start=0,end=size-1,code=200;
  const slice=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
  if(slice){
   start=+slice[1];if(slice[2])end=Math.min(+slice[2],size-1);
   if(start>end){res.writeHead(416,{'content-range':'bytes */'+size});return res.end()}
   code=206;headers['content-range']='bytes '+start+'-'+end+'/'+size;
  }
  headers['content-length']=end-start+1;
  res.writeHead(code,headers);
  if(req.method==='HEAD')return res.end();
  const input=createReadStream(join(dir,name),{start,end});
  input.on('error',()=>res.destroy());res.on('close',()=>input.destroy());input.pipe(res);
 });
 server.listen(port,'127.0.0.1');await once(server,'listening');
 return {origin:'http://127.0.0.1:'+server.address().port,seen,missing,close(){server.close();server.closeAllConnections()}};
}
if(resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const srv=await local(Number(process.argv[2]||9045));console.log('Riftline static demo: '+srv.origin+'/  |  Ctrl+C to stop.');
}

