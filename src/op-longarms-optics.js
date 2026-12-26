import {TAU,HALF,rad,paint,trim,tone} from './op-geometry.js';
import {p,sides,face,top} from './op-longarms-parts.js';

// Collimators share the optical origin with the hand rig. Nothing in a housing
// crosses the sight axis. Pitched shoulders, a lip and sight screws are real
// geometry so their highlights move when shouldering or inspecting the rifle.
function shoe(g,id,spec,h,depth,finish){
  const {sight:y,radius:r,lens:z,railY:rail}=spec;
  const bottom=y-r-4,span=id===26?43:id===28?72:depth+17;
  const center=z-depth*.5+2,side=id===26?17:id===28?25:22;
  g.box(0,rail+2.54,center,side*2-3,8.81,span,p.carbon,1.52);
  g.box(0,(bottom+rail+4)/2,center,side*2-8,bottom-rail+2,span-5,finish,2.19);
  for(const a of sides){
    g.box(a*(side-3),rail+2.39,center,9.46,10.7,span-4,p.blued,1.659);
    for(const t of sides){
      const at=center+t*(span*.5-12);
      h.screw(g,a,side+2,rail+3.06,at,2.76);
    }
  }
  g.cyl('x',0,rail+4,center-5,3.9,side*2+11,p.machined,9);
  g.box(-side-8,rail+1.98,center+4,4.68,9.2,29,p.carbon,1.46,[-.106,0,0]);
  g.box(-side-10.36,rail+1.51,center+11,1.14,3.14,8,p.ink,.4);
  return {center,span,side,bottom};
}

function enclosed(g,id,s,h,m){
  const {sight:y,radius:r,lens:z}=s;
  const depth={16:47,18:66,19:98,28:81,30:63,32:84,33:49,39:71}[id];
  const body=id===16?p.blued:id===18?trim(0x464b41):id===19?trim(0x63543e):p.gray;
  const {center,span,bottom}=shoe(g,id,s,h,depth,body);
  const yoke=id===28?7.3:5.93;
  h.tunnel(g,0,y,z-depth/2,r,yoke,depth,body,26);
  for(const t of [z-5.2,z-depth+6.27]){
    h.tunnel(g,0,y,t,r+.53,yoke+1.34,9.33,p.carbon,24);
    g.ring(0,y,t+4.17,r+yoke+1,.89,p.machined,26,5);
  }
  g.ring(0,y,z,r+.76,1.044,p.bolt,30,5);
  if(id===19||id===28){
    // A forward extension shades the objective, with a graduated rear bezel.
    const extra=id===19?29:14;
    h.tunnel(g,0,y,z-depth-extra/2,r+.84,yoke-.7,extra,p.blued,22);
    g.box(0,bottom-2,z+1,31,11,14,p.carbon,2);
    g.label(0,bottom-2,z+8.25,22,4.9,id===28?46:26,p.ink);
    g.box(-r-8,y-6,center-2,7,14,39,p.blued,1.3);
    g.label(-r-11.64,y-5.8,center-2,31,7,20,p.amber,face(-1));
    for(let j=0;j<6;j++)g.box(0,y+r+yoke,center-23+j*4.5,8,1.61,2.3,p.carbon);
  }
  if(id===16){
    g.box(r+5,y-7,center,13,22,depth-15,m,2.7);
    g.cyl('z',r+8,y-6,z-16,8.24,31,p.blued,15);
    g.cyl('z',r+8,y-6,z-.3,7.24,2.53,p.machined,14);
    g.cyl('z',r+8,y-6,z+1,3.8,.32,p.slot,8);
    g.box(r+8,y-6,z+1.34,6.7,1.02,.45,p.bolt,0,[0,0,.75]);
  }
  const dy=id===18?8:id===28?12:10;
  h.dial(g,0,y+r+yoke+3,center-1,dy,10.7,p.blued);
  h.dial(g,-r-yoke-3,y+1,center+3,dy,11,p.machined,[0,0,HALF]);
  g.box(r+yoke,y,center+4,3,11,29,p.blued,1);
  g.label(r+yoke+1.64,y,center+4,23,6,24,p.bone,face(1));
  if(id===30||id===32||id===39){
    const shell=id===30?trim(0x56666b):id===32?trim(0x73735a):trim(0x454e39);
    const side=id===32?1:-1;
    const x=side*(r+yoke+1);
    g.box(x,y-12,z-14,14,24,28,shell,2.7);
    g.cyl('z',x,y-10,z-12,8.14,28,p.blued,12);
    g.cyl('z',x,y-10,z+2.35,7.72,2.11,p.machined,12);
    g.cyl('z',x,y-10,z+3.38,5.9,1.46,p.carbon,10);
    g.box(x,y-10,z+4.22,9.26,1.44,.81,p.bolt,.32,[0,0,-.53]);
    g.cyl('z',x,y-20,z+.96,1.48,2.56,id===30?p.led:p.amber,7);
    if(g.tier){
      g.box(0,bottom-4,z+.69,32,12,9.8,shell,1.56);
      g.box(0,bottom-4,z+6.16,28,8.28,1.68,p.carbon,.58);
      g.label(0,bottom-4,z+7.13,23,5.26,id===39?46:26,p.bone);
    }
  }
  const ribs=g.tier?[36,48,56][g.tier]:24;
  for(let j=0;j<ribs;j++){
    const a=TAU*j/ribs,x=Math.cos(a),u=Math.sin(a);
    const rim=r+yoke+1.39;
    g.box(x*rim,y+u*rim,z-4.87,1.37,1.72,8.11,j%4?p.carbon:p.blued,0,[0,0,a]);
    if(j%4===0)g.box(x*(r+yoke*.68),y+u*(r+yoke*.68),z+1.19,j%8?2.31:3.65,.68,1,p.ink,0,[0,0,a]);
    if(g.tier===2)g.box(x*(rim-.58),y+u*(rim-.58),z-depth+5,1.66,1.3,8,p.blued,0,[0,0,a]);
  }
  if(g.tier){
    g.ring(0,y,z+1.04,r+2.73,.72,p.carbon,34,5);
    g.ring(0,y,z+1.41,r+4.63,.51,p.bolt,34,5);
    g.box(0,y+r+5.11,z+1.34,1.31,5.8,.923,p.amber);
    g.label(0,y+r+yoke+.38,center-18,16,5,26,p.ink,top);
  }
}

function hood(g,id,s,h,m){
  const {sight:y,radius:r,lens:z}=s;
  const tactical=id===17||id===27||id===31||id===37,compact=id===26||id===38;
  const depth=compact?15:id===15?20:tactical?29:22;
  const body=id===17?trim(0x485340):id===27?trim(0x615e4d):p.blued;
  const {center,span,bottom}=shoe(g,id,s,h,depth,body);
  const width=compact?3.41:tactical?5.72:4.65;
  const a=compact?4.5:tactical?8.9:6.19;
  const xx=r+width*.5,v=z-depth*.5,hTop=y+r+width*.5;
  for(const side of sides){
    g.box(side*xx,y-a*.5-1,v,width,2*r-a+6,depth,p.carbon,1.47);
    g.box(side*(xx-a*.5),hTop-a*.5,v,width,a*1.55,depth,p.carbon,1.45,[0,0,side*.785]);
    g.box(side*(r+width+.39),y-a*.56-2,v,1.86,1.64*r,depth-4,body,.63);
    g.box(side*(xx+.17),y-r+1,z-2,width+1,6.21,8,p.blued,1);
    g.cyl('z',side*xx,y-r+1,z+1.76,1.9,1.41,p.machined,9);
    g.cyl('z',side*xx,y-r+1,z+2.52,1.05,.52,p.slot,6);
    if(!compact){
      g.cyl('x',side*(r+width+1),y-r+6,v,6.34,6,p.blued,12);
      h.screw(g,side,r+width+4,y-r+6,v,4.02,.6);
    }
    if(tactical){
      // Side hood that guards the window when the carbine is set down.
      g.plate([[z-49,y-r+3],[z-depth+2,y+r-5],[z-6,y+r-1],[z+2,y-r-5]],3.45,m,.64,side*(r+width+2.6));
      g.label(side*(r+width+4.47),y+4,v-5,16,5,24,p.ink,face(side));
      g.box(side*(r+width+1),y+7,v,2.1,16,10,p.carbon,.86);
    }
    if(g.tier){
      g.hose([[side*(r+.59),y+r-a-3,z+.54],[side*(r-1.4),y+r-a+1,z+.58],[side*(r-a+.51),y+r+.68,z+.61]],.81,p.machined,5);
      g.box(side*(r+.66),y-a*.55-1,z+.14,1.1,2*r-a-5,1.33,p.slot);
    }
  }
  g.box(0,hTop,v,2*r-a,width,depth,p.carbon,1.57);
  g.box(0,hTop+.43*width,v,2*r-a-2,1.29,depth-4,body,.63);
  g.box(0,bottom,v,2*r+2*width+3,9,depth+7,body,1.66);
  g.box(0,bottom+.81,z+2.13,2*r-2,5.16,7.4,p.carbon,1.14);
  g.box(0,bottom+3.24,z+2.13,10.21,1.74,4.51,p.ember,.68);
  const plate=bottom-5.68,rear=center+span/2;
  g.box(0,plate,rear,2*r+6,13,6.41,p.blued,1.45);
  g.box(0,plate,rear+3.4,2*r+1,9.72,1.13,p.carbon,.56);
  g.label(0,plate,rear+4.11,2*r-11,5.61,id===27?23:id===17?43:24,p.ink);
  for(const side of sides){
    const x=side*(r-1.66);
    g.cyl('z',x,plate,rear+4.18,2.71,1.5,p.machined,10);
    g.cyl('z',x,plate,rear+5,1.31,.46,p.slot,6);
    if(g.tier)g.box(x,plate,rear+5.21,2.36,.59,.51,p.bolt,0,[0,0,side*.64]);
    if(tactical){
      g.box(x*.5,plate-6.72,rear+1.12,11,6.91,6,p.rubber,1);
      g.box(x*.5,plate-6.72,rear+4.32,5.74,1,.72,p.bone);
      if(side===1)g.box(x*.5,plate-6.72,rear+4.32,1,5.2,.73,p.bone);
    }
  }
  if(tactical)g.label(0,hTop+.51*width+.81,v,23,7,20,p.amber,top);
  if(id===31||id===37){
    for(const k of sides){
      g.box(k*(r+2.1),y-r+4,z+2.14,4.17,10.61,2,p.edge,.81);
      g.cyl('z',k*(r+2.1),y-r+5.66,z+3.58,1.36,1.52,id===37?p.amber:p.red,9);
    }
    if(id===37){
      g.cyl('z',r+9,y-5,v,8.3,depth,p.blued,13);
      g.cyl('z',r+9,y-5,z+1,7.2,3.1,p.carbon,12);
      g.cyl('z',r+9,y-5,z+2.71,4.19,1.36,p.bolt,8);
      g.box(r+9,y-5,z+3.45,6.63,1.08,.91,p.slot,0,[0,0,.48]);
    }
  }
  if(id===29){
    g.cyl('z',-r-6,y-6,z-18,7.39,33,p.machined,12);
    g.cyl('z',-r-6,y-6,z-1.62,7.8,4.31,p.carbon,12);
    g.cyl('z',-r-6,y-6,z+.86,3.33,.72,p.bolt,8);
  }
}
export function opticFrame(g,id,s,h,m){
  if(s.scope==='tube')enclosed(g,id,s,h,m);
  else hood(g,id,s,h,m);
}
