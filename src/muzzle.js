import * as T from 'three';

// The foreground lens is independent of the world lens. Match their two
// projected pixels without ever moving the ray used by the damage simulation.
export function muzzleInWorld(out,local,handCamera,camera){
 const hp=handCamera?.projectionMatrix?.elements,wp=camera?.projectionMatrix?.elements;
 if(!local?.isVector3||!hp||!wp||!(local.z<-.025))
  return out.set(.16,-.13,-.45).applyQuaternion(camera.quaternion).add(camera.position);
 return out.set(local.x*(hp[0]/wp[0]),local.y*(hp[5]/wp[5]),local.z)
  .applyQuaternion(camera.quaternion).add(camera.position);
}

// Tapered jets are built once in bore space. All strips share a single draw
// call. The weapon's depth buffer hides the flame behind the barrel and sight.
export function boreJets(){
 const coords=[],uv=[],weights=[];
 function ribbon(a,x,y,z,w,gain){
  const v=Math.cos(a)*w,h=Math.sin(a)*w;
  const vertex=(u,t)=>{
   const radius=(.12+1.88*Math.sqrt(t)*(1-t))*u;
   coords.push(t*x+v*radius,t*y+h*radius,.006+t*z);
   uv.push(u,t);weights.push(gain)
  };
  for(let i=0;i<5;i++){
   let lo=i/5,hi=(i+1)/5;
   vertex(-1,lo);vertex(1,lo);vertex(1,hi);
   vertex(-1,lo);vertex(1,hi);vertex(-1,hi);
  }
 }
 ribbon(0,0,0,.285,.043,.93);ribbon(Math.PI/2,0,0,.248,.038,.72);
 for(let i=0;i<6;i++){
  const a=i*Math.PI/3+(i%2)*.163,reach=[.074,.048,.058,.072,.047,.064][i];
  ribbon(a+Math.PI*.5,Math.cos(a)*reach,Math.sin(a)*reach,.066+(i%3)*.029,.009+(i%3)*.003,.64);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geo.setAttribute('energy',new T.Float32BufferAttribute(weights,1));
 const mat=new T.ShaderMaterial({
  blending:T.AdditiveBlending,depthTest:true,depthWrite:false,transparent:true,
  side:T.DoubleSide,forceSinglePass:true,toneMapped:false,uniforms:{power:{value:0}},
  vertexShader:`attribute float energy; varying vec2 mark; varying float gain;
   void main(){mark=uv;gain=energy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 mark;varying float gain;uniform float power;
   void main(){
    float root=1.-mark.y,edge=1.-smoothstep(.01,1.,abs(mark.x));
    float f=gain*edge*root;
    vec3 color=mix(vec3(1.,.17,.018),vec3(1.,.94,.69),smoothstep(.15,.62,f));
    gl_FragColor=vec4(color,min(.99,2.45*f*power));
    #include <colorspace_fragment>
   }`
 });
 const m=new T.Mesh(geo,mat);m.name='Muzzle / vented gas';m.visible=false;m.frustumCulled=false;
 return m;
}
