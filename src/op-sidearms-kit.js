// Detail kit for compact receivers. All engraving IDs reference the common
// operator atlas, so the moving parts stay one draw batch apiece.
import {HALF,PI,TAU,rad,surface,tone,paint,iron,trim,rubber,lit,glass} from './op-geometry.js';

export const M={
  void:surface(0x090d10,.71,.07), carbon:surface(0x191f22,.64,.17),
  polymer:surface(0x303638,.57,.19), pad:rubber(0x232727), knurl:rubber(0x353b3d),
  iron:surface(0x343a40,.32,.71), hard:surface(0x505758,.34,.76),
  honed:surface(0x959d9e,.29,.85), bright:surface(0xc7c9c0,.25,.76),
  blackened:surface(0x1e2428,.35,.69), soot:surface(0x161918,.88,.15),
  burnt:surface(0x805030,.57,.61), oxide:surface(0x4b362c,.59,.53),
  gold:iron(0xc39753), copper:iron(0xa85c36), brass:iron(0xb0874b),
  wood:surface(0x754224,.42,.03), walnut:surface(0x4b2a1b,.45,.04),
  chalk:surface(0xc4c6b7,.62,.14), etch:surface(0x929a93,.47,.22),
  warning:surface(0xf0af47,.51,.18), stop:surface(0xda4b37,.49,.16),
  ruby:lit(0xf14725), lime:lit(0xbbfb91), blue:glass(0x255467),
  trim:trim(0x4a5150),rim:trim(0x6c7173),tan:trim(0x917951),
};
export const sides=[-1,1];
export const face=s=>[0,s*HALF,0];
export const top=[-HALF,0,0];
export const sideLabel=(g,s,x,y,z,w,h,id,m=M.etch)=>g.label(s*x,y,z,w,h,id,m,face(s));

// Each ring follows the weapon axis, with independently sculpted height,
// width and corner radius. Supports both slab sides and curved stampings.
export function barrelLoft(g,rows,m,n=16,shape=.44){
  g.under([0,0,0],[HALF,0,0],part=>part.loft(rows.map(([z,y,w,h,ao=1])=>[z,0,-y,w,h,ao]),m,n,shape));
}
export function stud(g,s,x,y,z,r=2.5,cap=M.hard){
  g.cyl('x',s*x,y,z,r+.51,1.47,M.void,10);
  g.cyl('x',s*(x+.73),y,z,r,1.22,cap,10);
  g.cyl('x',s*(x+1.38),y,z,r*.48,.32,M.void,6);
  if(g.tier===2&&r>2.3){
    g.box(s*(x+1.6),y+.58*r,z,.24,.39,r*.66,M.honed,0,[.28,0,0]);
  }
}
export function backStud(g,x,y,z,r=1.9,m=M.hard){
  g.cyl('z',x,y,z,r+.32,1.32,M.void,10);
  g.cyl('z',x,y,z+.61,r,1.23,m,12);
  g.cyl('z',x,y,z+1.28,r*.49,.26,M.void,6);
}
export function scuff(g,x,y,z,len,m=M.honed,slope=.055) {
  if(!g.tier)return;
  const side=x<0?-1:1;
  for(let i=0;i<(g.tier===2?9:4);i++) {
    const t=Math.sin(i*276.11+z*.779);
    const n=Math.sin(i*17.39+y*.253);
    const light=tone(m,.41+.23*Math.abs(n));
    g.box(x+side*.01,y+t*.44,z+(n*.44)*len,.13,.135+.13*Math.abs(t),(.034+.046*Math.abs(n))*len,
      light,0,[slope*t,0,0]);
  }
}
export function rail(g,z0,z1,y,w=21,m=M.iron){
  const mid=(z0+z1)*.5,len=z1-z0;
  g.box(0,y-4,mid,w-3,6,len,M.blackened,1.1);
  const n=Math.max(1,Math.floor(len/10.2)),step=len/n;
  for(let k=0;k<n;k++) {
    const z=z0+(k+.5)*step;
    g.box(0,y-1.85,z,w,4.01,step*.61,m);
    if(k%4===1)g.box(0,y+.199,z,4,.26,.85,M.etch);
    if(g.tier&&k%4===3)g.box(0,y+.19,z,2.2,.21,2.2,M.blackened);
  }
  for(const s of sides)g.box(s*(w*.5-2),y-4.1,mid,3.42,2.18,len,M.hard,.46,[0,0,s*.55]);
}
// Tangential cylindrical fluting. Every group gets a break in the pattern
// and a chamfer band, avoiding the flat stamped look of a single tube.
export function flute(g,x,y,z,r,len,n,m,angle=0,skip=0) {
  for(let k=0;k<n;k++){
    if(skip&&k%skip===0)continue;
    const t=k*TAU/n+angle;
    g.box(x+Math.cos(t)*r,y+Math.sin(t)*r,z,.91,Math.min(3.8,r*3.51/n),len,m,0,[0,0,t]);
  }
}
export function front(g,z,y,r,opening=6,m=M.hard) {
  g.cyl('z',0,y,z+1.19,r,2.42,m,20);
  g.cyl('z',0,y,z-.059,r*.86,.49,M.blackened,20);
  g.cyl('z',0,y,z-.35,opening,.34,M.void,18);
  if(g.tier)g.ring(0,y,z-.57,opening+.63,.41,M.honed,18,5);
}
export function suppressor(g,z0,z1,y,r,material,sd=false){
  const length=z0-z1,mid=(z0+z1)/2;
  g.cyl('z',0,y,mid,r-.88,length-3,M.blackened,24);
  g.cyl('z',0,y,z1+11,r,19,material,24);
  g.cyl('z',0,y,z0-13,r+.19,23,M.iron,20);
  g.cyl('z',0,y,mid-1,r+.05,length-51,material,24);
  for(const z of [z1+5,z1+18,z1+25,z0-30,z0-24,z0-5]){
    g.cyl('z',0,y,z,r+.38,1.54,M.carbon,20);
    if(g.tier===2)g.ring(0,y,z+.8,r+.19,.394,M.hard,24,4);
  }
  flute(g,0,y,z0-14,r+.04,16,24,M.carbon);
  if(sd) {
    g.cyl('z',0,y,mid+7,r+.79,length*.51,M.pad,24);
    for(let i=0;i<7;i++)g.cyl('z',0,y,mid-25+i*10.7,r+1.35,2.53,M.knurl,20);
    for(let j=0;j<4;j++){
      const t=TAU*j/4+.46;
      g.box((r+1.2)*Math.cos(t),y+(r+1.2)*Math.sin(t),mid+7,1.7,5,length*.52,M.pad,0,[0,0,t]);
    }
  }else{
    flute(g,0,y,mid-.69,r+.18,length-69,18,M.blackened,0,3);
    for(const s of sides){
      g.box(s*r,y,mid,.79,8,length*.41,M.iron,.39);
      sideLabel(g,s,r+.53,y,mid,length*.325,5.67,12,M.etch);
    }
  }
  g.label(0,y+r+.74,z1+12,15.4,5,20,M.warning,top);
  front(g,z1,y,r,6.4,M.hard);
}
export function lightUnit(g,z,y,scale=1,flash=true) {
  g.under([0,y,z],null,b=>{
    b.box(0,5,0,33,16,58,M.polymer,3.3);
    b.box(0,0,3,34,23,46,M.blackened,4.1);
    b.cyl('z',0,-2,-21,13.7,31,M.iron,14);
    b.cyl('z',0,-2,-34,14.22,11,M.blackened,16);
    b.cyl('z',0,-2,-39.89,11.01,1.34,flash?M.blue:M.ruby,16);
    b.cyl('z',0,-2,-40.61,4.15,.39,flash?M.honed:M.stop,12);
    if(g.tier)flute(b,0,-2,-34,14.27,7.4,16,M.hard);
    for(const s of sides){
      b.box(s*17,-.36,3,2.54,10,33,M.polymer,1);
      sideLabel(b,s,18.39,-.2,2,22.1,5.7,42,M.chalk);
      b.box(s*15,-1,26,5.32,9,13.3,M.pad,1.7);
      stud(b,s,16.72,8,12,2.22);
    }
  },[scale,scale,scale]);
}
function crown(g,origin,r,h,m,rotation=null){
  g.under(origin,rotation,b=>{
    b.cyl('y',0,0,0,r,h,M.blackened,16);
    b.cyl('y',0,h*.5,0,r-.69,1.64,m,18);
    for(let k=0;k<16;k++) {
      const t=k*TAU/16;
      b.box(Math.cos(t)*r,0,Math.sin(t)*r,.87,h*.67,1.13,M.hard,0,[0,-t,0]);
    }
    b.box(.4,h*.5+.93,0,r*1.28,.56,1.42,M.void);
    b.box(-r*.68,h*.5+1,-.32,r*.26,.45,1.12,M.warning);
    if(g.tier)b.label(0,h*.5+1.12,3.1,r*1.02,3.34,27,M.chalk,top);
  });
}
function housingTube(g,id,spec,m) {
  const {sight:y,lens:z,radius:r}=spec;
  const len=({7:36,10:58,11:53,14:72})[id],mid=z-len*.5;
  const outer=id===7?3.73:id===14?5.39:4.57;
  const hood=id===7?M.iron:id===14?M.trim:M.blackened;
  const skirt=id===10?M.gold:id===7?M.honed:id===11?M.hard:M.trim;
  g.cyl('z',0,y,mid,r+outer,len,hood,30,r+outer,true);
  // Inward-facing bore. The separate collimator draws the clear optical film.
  g.under([0,0,0],[HALF,0,0],b=>b.loft([[z,0,-y,r,r],[z-len,0,-y,r,r]],M.void,32,1,0,0,false));
  for(const s of sides){
    const at=mid+s*len*.5;
    g.ring(0,y,at,r+outer*.51,outer*.53,hood,32,6);
    g.cyl('z',0,y,at-s*5.4,r+outer+1.22,7.6,M.iron,28,r+outer+1.22,true);
    g.ring(0,y,at-s*9.4,r+outer+.22,.89,skirt,30,5);
  }
  g.ring(0,y,z+.33,r+.48,.73,M.hard,32,5);
  g.ring(0,y,z+1.07,r+1.67,.55,skirt,32,5);
  g.ring(0,y,z+1.51,r+2.73,.83,M.carbon,32,5);
  const n=id===7?24:32;
  flute(g,0,y,z-4.92,r+outer+1.16,6.21,n,M.blackened);
  for(let j=0;j<n;j+=4){
    const a=j*TAU/n,R=r+outer+.27;
    g.box(R*Math.cos(a),y+R*Math.sin(a),z+1.84,1.37,.65,.56,j===n/4?M.warning:M.etch,0,[0,0,a]);
  }
  if(id!==14){
    const a=id===7?7.21:9.17;
    crown(g,[0,y+r+outer+3.36,mid],a,8.32,M.iron);
    crown(g,[-r-outer-3.33,y,mid],a,8.43,M.iron,[0,0,HALF]);
    if(id!==7)crown(g,[r+outer+3.25,y,mid],a*.89,7.47,M.trim,[0,0,-HALF]);
    if(id===10||id===11){
      g.box(-(r+outer+1),y-11.53,mid,3,10,26,M.blackened,1);
      sideLabel(g,-1,r+outer+2.71,y-11.68,mid,23.5,5.4,20,M.warning);
    }
  }else{
    g.box(0,y+r+4.32,mid,11.48,5.2,len+14,M.carbon,1.65);
    g.box(0,y+r+7.61,mid,4.33,2.11,len-7,M.iron,.91);
    g.box(0,y+r+9.11,z-len+2,3.08,5,5.3,M.lime,.53);
    for(const s of sides)g.box(s*4.87,y+r+8.76,z-1.86,3.26,4.18,6.47,M.blackened,.64);
  }
}
function housingOpen(g,id,spec,m) {
  const {sight:y,lens:z,radius:r}=spec;
  const pistol=id<11||id>=40,w=pistol?3.22:4.88;
  const len=({6:12,8:18,9:16,12:31,13:23,40:15,41:20})[id],mid=z-len*.5;
  const corner=id===9||id===12||id===41?8.33:id===6?3.40:5.42;
  const hood=id===8?M.iron:id===9?M.trim:id===13?M.blackened:M.carbon;
  for(const s of sides){
    g.box(s*(r+w*.5),y-2.51,mid,w,2*r+2.08-corner*.59,len,hood,1.09);
    g.box(s*(r+w*.5-.37*corner),y+r-.392*corner,mid,w,corner*1.72,len,hood,1.13,[0,0,s*.773]);
    g.box(s*(r+w-.08),y-r*.45,mid,1.57,r*1.29,len-3,M.hard,.68);
    g.box(s*(r+.88),y-2.41,z+.28,1.22,r*1.74,1.76,M.void);
    g.box(s*(r+w-1),y-r*.35,z+.71,.52,r*1.08,.37,M.honed);
    const armX=s*(r+1.99);
    backStud(g,armX,y-r+.85,z+.69,pistol?1.12:1.93);
    if(!pistol||id===8){
      const h=pistol?2.41:4.17;
      g.cyl('x',s*(r+w+1.64),y-r*.62,mid,h+1.38,5.27,M.iron,14);
      stud(g,s,r+w+4.12,y-r*.62,mid,h);
      if(!pistol)sideLabel(g,s,r+w+.98,y+2,mid,17.27,5.3,24,M.chalk);
    }
  }
  g.box(0,y+r+w*.5,mid,2*r+w-1.1*corner,w,len,hood,1.19);
  g.box(0,y+r+1.09,z+.59,2*r-.91*corner,1.28,1.46,M.void);
  g.box(0,y+r+w-.39,mid,2*r-1.37*corner,1.04,len-3,M.hard,.48);
  if(id===12||id===9||id===41){
    // Sculpted outer cowl and a raised witness mark.
    for(const s of sides)g.box(s*(r+w+.97),y,mid-1.46,1.92,r*1.49,len-2.7,m,.89);
    g.box(0,y+r+w+.51,mid-.73,r*.93,1.81,len-4.5,m,.66);
    g.box(0,y+r+w+.88,z-2.21,2.1,1.72,4.89,M.warning,.51);
  }
  if(id===8){
    // Open side braces in front of the scalloped hood.
    for(const s of sides)g.tube([s*(r+1.8),y+r*.64,z-len+2],[s*(r+1.8),y-r-1,z-len-13.43],1.51,M.hard,7);
  }
  if(id===13){
    for(const s of sides){
      g.plate([[z-31,y+r-3],[z-47,y-14],[z-47,y-r-2],[z-17,y-r-2],[z-17,y+.77*r]],2.73,m,.64,s*(r+w+.91));
    }
  }
}
export function sight(g,id,spec,m){
  if(spec.skipOptic)return;
  const {sight:y,lens:z,radius:r,railY:base,scope}=spec;
  const tube=scope==='tube',pistol=id<11||id>=40;
  const halfW=pistol?r+4.02:r+5.83;
  const length=({6:39,7:49,8:51,9:45,10:62,11:71,12:79,13:68,14:84,40:43,41:46})[id];
  const mid=z-length*.5+3.38,rim=y-r-1.93,delta=rim-base;
  g.box(0,base+2.61,mid,halfW*2,5.93,length,M.blackened,1.82);
  g.box(0,base+delta*.5+1.66,mid,halfW*2-4,delta+1.78,length-4.53,M.iron,1.7);
  for(const s of sides) {
    g.box(s*(halfW-2.28),base+3.64,mid,6.02,7.93,length-5.61,M.trim,1.37);
    for(let k of [-1,1])stud(g,s,halfW+.68,base+3.77,mid+k*length*.292,pistol?1.76:2.47);
  }
  if(tube)housingTube(g,id,spec,m);
  else housingOpen(g,id,spec,m);
  const plateY=base+delta*.46;
  g.box(0,plateY,z+3,halfW*1.78,Math.max(7,delta*.77),3.5,M.carbon,1.13);
  g.label(0,plateY,z+4.84,pistol?16.87:22.2,pistol?4.62:5.88,id>=40?86+id:64+id,M.etch);
  g.box(0,y-r-1.45,z-.6,2*r+4,4.11,10.6,M.blackened,.77);
  if(!tube){
    g.box(0,y-r+.57,z-.66,8.1,1.04,5.87,M.void,.37);
    g.box(0,y-r+1.16,z-.29,3.99,.46,1.79,glass(0x782c17));
  }
  for(const s of sides) {
    const x=s*halfW*.67;
    if(!pistol){
      g.box(x,base+3.88,z+4.63,9.43,7.56,3.35,M.pad,1.34);
      g.box(x,base+3.91,z+6.41,4.72,.78,.44,M.chalk);
      if(s>0)g.box(x,base+3.91,z+6.46,.78,4.26,.44,M.chalk);
    }else if(id===6||id===9){
      g.cyl('z',x,plateY,z+5.13,1.07,1.06,id===6?M.lime:M.warning,10);
    }else backStud(g,x,plateY,z+4.12,1.32);
  }
}

