// Run under Node 22.15+ to exercise Screen's real probe and warm-up methods
// with a renderer that deliberately fails on each cube face. Only image I/O
// is stubbed. The Three.js cube camera and render-target objects are real.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import * as T from 'three';

const hooks=registerHooks({
  load(url,context,nextLoad){
    if(/\.(?:hdr|webp)$/.test(url))return {format:'module',shortCircuit:true,source:'export default null'};
    return nextLoad(url,context);
  }
});
const original=T.TextureLoader.prototype.load;
let Screen;
try{
  T.TextureLoader.prototype.load=()=>new T.Texture({width:128,height:64});
  ({Screen}=await import('../src/renderer.js'));
}finally{
  T.TextureLoader.prototype.load=original;
  hooks.deregister();
}

const game={
  camera:new T.PerspectiveCamera(65,16/9,.012,300),scene:new T.Scene(),handScene:new T.Scene(),
  aim:new T.Vector3(0,0,-1),field:{spawn:[0,57],root:new T.Group()},
  fx:{burst(){},muzzle(){},weapon(){},update(){}},arms:{muzzle:new T.Vector3()}
};
let releases=0;
for(let fail=1;fail<=6;fail++){
  const initial=new T.WebGLRenderTarget(8,8);
  let target=initial,face=3,mip=2,calls=0,observed=false;
  const r={
    xr:{enabled:true},coordinateSystem:T.WebGLCoordinateSystem,autoClear:false,
    getRenderTarget:()=>target,getActiveCubeFace:()=>face,getActiveMipmapLevel:()=>mip,
    setRenderTarget(next,where=0,level=0){
      if(next?.isWebGLCubeRenderTarget&&!observed){
        observed=true;next.addEventListener('dispose',()=>releases++);
      }
      target=next;face=where;mip=level;
    },
    render(){if(++calls===fail)throw Error('interrupted cube')},
  };
  const screen=Object.assign(Object.create(Screen.prototype),{r,quality:4,canHDR:true});
  assert.throws(()=>screen.probe(game),/interrupted cube/);
  assert.equal(releases,fail,'cube render target not released');
  assert.equal(target,initial);assert.equal(face,3);assert.equal(mip,2);
  assert.equal(r.autoClear,false);assert.equal(r.xr.enabled,true);
  initial.dispose();
}
const r={
  compileAsync:async()=>{},setViewport(...args){this.viewport=args},
  clear(){},render(){throw Error('interrupted warmup')}
};
const screen=Object.assign(Object.create(Screen.prototype),{r,draw(){},width:1920,height:1080});
await assert.rejects(screen.warmup(game),/interrupted warmup/);
assert.deepEqual(r.viewport,[0,0,1920,1080]);
console.log('All six interrupted cube passes and interrupted warm-up restored render state.');

