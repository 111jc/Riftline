import {readFile} from 'node:fs/promises';
import {startHost} from './host.mjs';
const [map=4,mode=4,teamSize=2]=process.argv.slice(2).map(Number);
const html=await readFile(new URL('arena.html',import.meta.url));
const host=await startHost({map,mode,teamSize,html});
console.log('本机联机测试。浏览器分别打开以下链接，每条仅可加入一次。请勿对外转发。');
for(let j=0;j<teamSize*2;j++)console.log('席位 '+(j+1)+'  '+host.origin+'/#seat='+host.issueTicket());
console.log('按 Ctrl+C 停止本机房间。');
for(const event of ['SIGINT','SIGTERM'])process.once(event,()=>host.close());
