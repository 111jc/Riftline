// The FPS camera keeps the original gun-specific morph poses. Only its sewn
// panels, cuffs and boot/leg loadout are changed to match the world operator.
import {Color,Vector4} from 'three';
import {bind,rest,skin,tri} from '../op-glove-data.js';
import {getV4} from './catalog.js';
import {palette} from './outfits/shared-palette.js';
import {fitGuard} from './firstperson-guards.js';

const kits={
  M01:    {pad:0x514f56,lace:0x827660},
  V4OP01: {pad:0x575660,lace:0x878270,holster:true},
  V4OP05: {pad:0x87694c,lace:0xd9ab6e,bracer:0x7b765c},
  OP01:   {pad:0x414246,lace:0x575356,holster:true,shirt:10},
  OP02:   {soft:true,pad:0x363d4f,lace:0xe17b3f,gaiter:0xdfdace,shirt:5},
  OP03:   {soft:true,watch:'field',trousers:4,lace:0xd6ba8a},
  OP04:   {pad:0x424346,lace:0x686765,terminal:0xd6e949},
  OP05:   {pad:0x4a4946,lace:0xaf8464,bracer:0x686651,guard:'plates'},
  OP06:   {soft:true,palm:0x36485e,trousers:3,lace:0xeeece3,gaiter:0x325475},
  OP07:   {soft:true,watch:'dive',lace:0x42444a},
  OP08:   {pad:0x514339,palm:0x43372d,lace:0x674832,shirt:9},
  OP09:   {soft:true,palm:0x44492e,trousers:1,shirt:1,lace:0xb59b6a},
  OP10:   {soft:true,watch:'rescue',lace:0x46aab9},
  OP11:   {soft:true,watch:'civil',trousers:8,shirt:2,lace:0xa58d6a},
  OP12:   {terminal:0xb59ace,pad:0xd9d4cc,lace:0x756288,guard:'ceramic',shirt:6}
};
export function viewKit(appearance){
  if(appearance?.actor==null)return null;
  const entry=getV4(appearance.actor),id=entry.id;
  const k={...entry,...palette(id),...kits[id]};
  if(entry.original)k.guard='plates';
  k.cut=k.guard||(k.soft?'soft':'guard');
  return k;
}

// The gun and the gloves have independent materials. A weapon finish or an
// inherited pre-V4 suit index cannot tint bare forearms or turn the gloves gold.
export function equipView(mat,k,legs=false){
  if(!k)return;
  const u=mat.userData.gear;
  mat.defines.RIFT_VIEW_KIT=1;
  mat.userData.viewKit=k.id;
  const fingerStyle=k.fingerless?1:k.touch?2:k.id==='OP08'?3:k.id==='OP09'?4:k.id==='OP12'?5:0;
  const fabric=k.id==='OP10'?2:k.id==='OP07'?3:k.id==='OP06'||k.id==='OP02'?4:k.fingerless?1:0;
  const glove=new Color(k.Gloves),palm=k.palm?new Color(k.palm):glove.clone().multiplyScalar(.71);
  const panel=k.pad?new Color(k.pad):glove.clone().multiplyScalar(1.19);
  const print=legs?k.trousers:k.shirt;
  u.printKind={value:print||0};
  u.viewKit={value:new Vector4(print||0,fingerStyle,fabric,legs?1:0)};
  u.viewSkin={value:new Color(k.skin)};
  u.viewGlove={value:glove};
  u.viewPalm={value:palm};
  u.viewPad={value:panel};
  u.viewPanel={value:new Color(k.Yoke)};
  u.viewClock=u.gearWrist;
  u.viewDialInk={value:new Color(k.watch==='dive'?0x22252a:k.watch==='rescue'?0x9bb9cb:0xf5ead4)};
  u.viewTip={value:new Color(k.touch||(k.id==='OP09'?k.accent:k.palm)||k.accent)};
  mat.needsUpdate=true;
}

// Preserve the same wrist, joints and palm topology on all 164 grips. The
// smooth models use just the contiguous hand mesh, without rigid armour on
// nitrile, insulating, leather and rubber gloves. All morphs use the same cut.
export function tailorGlove(g,side,k){
  if(!k)return;
  g.indices.length=tri.length;
  g.p.length=g.c.length=g.n.length=rest.length;
  g.a.length=rest.length/3*4;
  g.uv.length=rest.length/3*2;
  if(!k.soft)fitGuard(g,side,k.cut);
}

// Rest-space coordinates, not posed XYZ. The cut at the proximal phalanx,
// touch tips and nail beds must continue to track the individual fingers
// even when the thumb crosses the palm while a new magazine is seated.
export function gloveChannels(g){
  const {gear,color}=g.attributes;
  const point=rest.length/3;
  for(let i=0;i<point;i++){
    const finger=Math.floor((skin[8*i]-5)/3);
    if(finger<0){color.setXYZ(i,0,0,0);continue}
    const a=bind[5+finger*3][0],b=bind[7+finger*3][1];
    const x=rest[3*i]*.01-a[0],y=rest[3*i+1]*.01-a[1],z=rest[3*i+2]*.01-a[2];
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
    const t=Math.max(0,(x*dx+y*dy+z*dz)/(dx*dx+dy*dy+dz*dz));
    const side=(x*dz-z*dx)/Math.hypot(dx,dz);
    color.setXYZ(i,t,side,finger===0?1:0);
  }
  for(let i=point;i<gear.count;i++){
    // The raised plates and their black piping share the rubber flag.
    // Keep a separate sign for the high spots; positive edge wear is intact.
    if(gear.getZ(i)===5)gear.setW(i,gear.getX(i)<.7?-.2:-.1);
  }
  return g;
}

const wearing=new Map();
export function viewGeometryStats(){
  return Array.from(wearing,([key,v])=>({key,users:v.users,
    triangles:v.geometry.reduce((n,g)=>n+g.index.count/3,0)}));
}

// The gun and climb views both lease the same pair of sleeves. Free their
// GPU buffers as soon as the last user changes tier or the mission ends.
export function viewGeometry(owner,key,build){
  let active=null;
  function release(){
    if(!active)return;
    if(!--active.users){
      wearing.delete(active.key);
      for(const g of active.geometry)g.dispose();
    }
    active=null;
  }
  const close=()=>{release();owner.removeEventListener('dispose',close)};
  owner.addEventListener('dispose',close);
  return tier=>{
    const id=key+'/'+tier;
    if(active?.key===id)return active.value;
    let next=wearing.get(id);
    if(!next){
      const value=build(tier);
      next={key:id,value,geometry:Array.isArray(value)?value:[value.geometry],users:0};
      wearing.set(id,next);
    }
    next.users++;
    release();active=next;
    return next.value;
  };
}
