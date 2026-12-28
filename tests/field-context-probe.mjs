import {background} from './background.mjs';
await background(async({run})=>{
 console.log(await run(async()=>{
  const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2');
  const ext=gl.getExtension('WEBGL_lose_context');
  const create=()=>{
    const texture=gl.createTexture(),buffer=gl.createBuffer(),framebuffer=gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D,texture);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
    return {Texture:texture,Buffer:buffer,Framebuffer:framebuffer,Program:gl.createProgram(),Shader:gl.createShader(gl.FRAGMENT_SHADER),VertexArray:gl.createVertexArray()};
  };
  const old=create(),report={};
  await new Promise(resolve=>{
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();setTimeout(()=>ext.restoreContext(),64)},{once:true});
    canvas.addEventListener('webglcontextrestored',resolve,{once:true});
    ext.loseContext();
  });
  report.fresh=gl.getError();
  const current=create();
  for(const [type,value] of Object.entries(old)){
    const valid=gl['is'+type](value),code=gl.getError();
    const alive=gl['is'+type](current[type]),today=gl.getError();
    report[type]={valid,code,alive,today};
  }
  return report;
 }));
},{file:'tests/field-hand-scene.html',width:320,height:180});

