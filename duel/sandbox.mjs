// A player is text, never a Node module. The only bridge is one string in,
// one short string out. Every entrant gets a fresh, bounded WebAssembly VM.
import variant from '@jitl/quickjs-wasmfile-release-sync';
import {newQuickJSWASMModuleFromVariant,newVariant} from 'quickjs-emscripten-core';
import {sha256} from '@noble/hashes/sha2.js';
import {bytesToHex} from '@noble/hashes/utils.js';
const encode=s=>new TextEncoder().encode(s);
const engine=await newQuickJSWASMModuleFromVariant(typeof DUEL_WASM==='undefined'?variant:newVariant(variant,{wasmLocation:'embedded.wasm',wasmBinary:Uint8Array.from(atob(DUEL_WASM),c=>c.charCodeAt(0)).buffer}));
export const digest=s=>bytesToHex(sha256(encode(s)));
export class Driver{
 constructor(code,seed=1){
  if(typeof code!=='string'||encode(code).length>65536)throw Error('策略必须是 64 KiB 以内的 JavaScript 文本');
  this.hash=digest(code);this.calls=0;
  const rt=this.rt=engine.newRuntime();
  rt.setMaxStackSize(256*1024);rt.setMemoryLimit(8*1024*1024);
  const vm=this.vm=rt.newContext({intrinsics:{BaseObjects:true,Eval:true,JSON:true,MapSet:true}});
  rt.setInterruptHandler(()=>--this.budget<0);
  try{
   this.budget=48;
   this.value(vm.evalCode(`'use strict';
    delete globalThis.Date;
    Math.random=(()=>{let n=${seed>>>0};return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)})();
   `)).dispose();
   this.action=this.value(vm.evalCode(`(function(){
     "use strict";
     const parse=JSON.parse,stringify=JSON.stringify;
     const decide=(function(){
       ${code}
       return think;
     })();
     if(typeof decide!=='function')throw Error("Missing think");
     return input=>stringify(decide(parse(input))??{});
    })()`,'player.js',{type:'global'}));
  }catch(e){this.close();throw e}
 }
 value(result){
  if(result.error){
   const err=result.error;let msg='超出计算预算或策略异常';
   // Do not evaluate custom toString/accessors after the budget expires.
   try{if(this.budget>=0&&this.vm.typeof(err)==='string')msg=this.vm.getString(err).slice(0,120)}
   finally{err.dispose()}
   throw Error(msg+' (决策 '+this.calls+')');
  }
  return result.value;
 }
 next(sense){
  if(!this.action)throw Error('策略环境已关闭');
  this.calls++;this.budget=25;
  const vm=this.vm,input=vm.newString(JSON.stringify(sense));
  let res;
  try{
   res=this.value(vm.callFunction(this.action,vm.undefined,input));
   if(vm.typeof(res)!=='string')throw Error('动作格式错误');
   const str=vm.getString(res);
   if(str.length>1024)throw Error('返回动作过长');
   const value=JSON.parse(str);
   if(!value||typeof value!=='object'||Array.isArray(value))throw Error('动作必须为对象');
   return value;
  }finally{input.dispose();res?.dispose()}
 }
 close(){this.action?.dispose();this.action=null;this.vm?.dispose();this.rt?.dispose();this.vm=this.rt=null}
}
