import {Vector3,Quaternion,DynamicDrawUsage} from 'three';

const V=Vector3,Q=Quaternion;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function ramp(a,b,x){const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
const links=14;
const sequence=()=>Array.from({length:links+1},()=>new V());

// The plait shares the face draw and original 70-node skeleton. Its root
// follows Head. The strands are expressed in Chest space, with a transported
// frame along the centreline so a prone operator does not crush the links.
// Both uniforms use the same woven mesh. In the parka, the end is tucked
// up at the top of the high collar instead of hanging over the pack.
export function createPlait(source){
  const range=source.userData.plait;
  if(!range)return null;
  const {start,end}=range;
  const mesh=source.clone(),p=mesh.attributes.position,n=mesh.attributes.normal;
  p.setUsage(DynamicDrawUsage);n.setUsage(DynamicDrawUsage);
  const relative=new Float32Array((end-start)*3);
  for(let i=start,k=0;i<end;i++,k+=3){
    const drop=1671-p.getY(i)*1000,u=clamp(drop/133,0,1);
    relative[k]=clamp(drop/166,0,.99999)*links;
    relative[k+1]=p.getX(i)*1000+6*u;
    relative[k+2]=p.getZ(i)*1000+81+36*u**.67+Math.max(0,drop-133)*.22;
  }
  const a=sequence(),x=sequence(),y=sequence(),z=sequence();
  const joint=new Q(),align=new Q(),forward=new V(),d=new V(),last=new V(),lastQ=new Q(0,0,0,0);
  const off=new V(),orig=source.attributes.normal.array;
  let alpine;
  function update({bones:b,entry}){
    if(!b.Head||!b.Neck)return;
    const high=entry.id==='OP02';
    const L=high?109:174,ground=high?1552:1527;
    joint.multiplyQuaternions(b.Neck.quaternion,b.Head.quaternion);
    off.copy(b.Head.position).applyQuaternion(b.Neck.quaternion).add(b.Neck.position).multiplyScalar(1000);
    if(high===alpine&&off.distanceToSquared(last)<1e-8&&joint.equals(lastQ))return;
    last.copy(off);lastQ.copy(joint);alpine=high;
    a[0].set(0,high?62:80,high?-93:-101).applyQuaternion(joint).add(off);a[0].y+=1220;
    x[0].set(1,0,0).applyQuaternion(joint);
    forward.set(0,-.77,-.64).normalize().applyQuaternion(joint);
    for(let j=0;j<links;j++){
      const h=a[j],side=Math.abs(h.x);
      // Keep behind the neck, then drape toward the right shoulder if the
      // chest tips forward or the pack is close to the nape.
      const roll=ramp(ground+(high?41:37),ground+3,h.y);
      const target=high?-112+29*ramp(34,98,side):-163+42*ramp(61,148,side);
      const retreat=clamp((target-h.z)/(high?44:28),-1.9,.69);
      d.set(-.048-1.28*roll,-1+1.24*roll,retreat-.058);
      const root=.3*(1-ramp(0,4,j))*(1-roll);
      d.lerp(forward,root);
      if(high){
        const fold=ramp(33,74,side)*ramp(ground+77,ground+21,h.y);
        d.y+=.44*fold;
        d.x+=.29*fold;
        d.z+=.36*fold;
      }else{
        const fold=ramp(93,127,side)*ramp(ground+61,ground+16,h.y);
        d.y+=.95*fold;
        d.z-=.24*fold;
      }
      // Limit slope changes at the lip of the collar.
      if(j)d.normalize().lerp(off.subVectors(h,a[j-1]).normalize(),.24);
      a[j+1].copy(h).addScaledVector(d.normalize(),L/links);
    }
    for(let j=0;j<=links;j++){
      y[j].subVectors(a[Math.min(links,j+1)],a[Math.max(0,j-1)]).normalize();
      if(j)x[j].copy(x[j-1]);
      else x[0].applyQuaternion(align.setFromUnitVectors(forward,y[0]));
      x[j].addScaledVector(y[j],-x[j].dot(y[j]));
      if(x[j].lengthSq()<.04)x[j].set(0,0,1).cross(y[j]);
      x[j].normalize();
      z[j].crossVectors(y[j],x[j]);
    }
    for(let i=start,k=0;i<end;i++,k+=3){
      const q=relative[k],j=q|0,t=q-j,u=relative[k+1],v=relative[k+2];
      const o=i*3;
      d.copy(a[j]).addScaledVector(x[j],u).addScaledVector(z[j],v);
      off.copy(a[j+1]).addScaledVector(x[j+1],u).addScaledVector(z[j+1],v);
      d.lerp(off,t);
      p.setXYZ(i,d.x*.001,d.y*.001,d.z*.001);
      d.copy(x[j]).multiplyScalar(orig[o]).addScaledVector(y[j],-orig[o+1]).addScaledVector(z[j],orig[o+2]);
      n.setXYZ(i,d.x,d.y,d.z);
    }
    // One contiguous upload. Unrendered instances cannot accumulate ranges.
    for(const attribute of [p,n]){
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(start*3,(end-start)*3);
      attribute.needsUpdate=true;
    }
  }
  return {mesh,update};
}
