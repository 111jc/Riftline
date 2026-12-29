import {match} from '../match.mjs';
import {load} from './field.js';
self.onmessage=async({data})=>{
 try{
  const {players,config,field}=data;
  const compressed=Uint8Array.from(atob(field),c=>c.charCodeAt(0));
  const input=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
  load(await new Response(input).json());
  const audit=[];
  const doc=match(players,{...config,audit});
  self.postMessage({doc,audit});
 }catch(error){self.postMessage({error:String(error.message||error).slice(0,300)})}
};
