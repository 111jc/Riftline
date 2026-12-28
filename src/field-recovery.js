// On context restoration Three recreates its internal GL state. Shared
// materials, textures and geometries may still have disposal listeners from
// the previous generation. Calling gl.delete* on those stale names raises
// INVALID_OPERATION, even when the corresponding new resource is healthy.
//
// Install only on the game's context, and only after the first real loss.
// No render-loop hooks, global prototype changes, error clearing or fallback
// rendering. New but not-yet-bound names also need deletion: isVertexArray,
// isTexture, etc. can return false until their first bind.
const installed=new WeakSet();
export function installContextCleanup(renderer){
  const canvas=renderer.domElement;
  if(installed.has(canvas))return;
  installed.add(canvas);
  let patched=false,current;
  canvas.addEventListener('webglcontextlost',()=>{
    current=new WeakSet();
    if(patched)return;
    patched=true;
    const gl=renderer.getContext();
    for(const kind of ['Texture','Framebuffer','Renderbuffer','Buffer','VertexArray','Program',
      'Shader','Sampler','TransformFeedback','Query','Sync']){
      const create=kind==='Sync'?'fenceSync':'create'+kind;
      const destroy='delete'+kind;
      const make=gl[create],remove=gl[destroy],valid=gl['is'+kind];
      if(!make||!remove||!valid)continue;
      gl[create]=function(...args){
        const name=make.apply(this,args);
        if(this===gl&&name)current.add(name);
        return name;
      };
      gl[destroy]=function(name){
        if(this===gl&&name!=null&&!current.has(name)&&!valid.call(gl,name))return;
        return remove.apply(this,arguments);
      };
    }
  },true);
}
