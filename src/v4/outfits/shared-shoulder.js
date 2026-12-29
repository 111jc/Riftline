// The original welded armpit moves from chest to upper-arm influence over
// just a few millimetres. A forward reach on a supported weapon can stretch
// those triangles by an order of magnitude. Spread this transition along
// the gusset, keeping existing clavicle, spine and sleeve-twist weights.
const ease=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
export function easeShoulder(geometry,bones){
  const chest=bones.findIndex(b=>b.name==='Chest');
  const left=bones.findIndex(b=>b.name.replace('.','')==='UpperArmL');
  const right=bones.findIndex(b=>b.name.replace('.','')==='UpperArmR');
  const {position:p,skinIndex:j,skinWeight:w}=geometry.attributes;
  for(let i=0;i<p.count;i++){
    const xx=p.getX(i),x=Math.abs(xx),y=p.getY(i);
    if(x<.073||x>.302||y<1.224||y>1.463)continue;
    const arm=xx<0?right:left;
    const blend=ease(.073,.131,x)*ease(.302,.232,x)*ease(1.224,1.304,y)*ease(1.463,1.383,y);
    const centre=.184-.304*(y-1.334);
    const influence=ease(centre-.084,centre+.084,x);
    let c=-1,a=-1,spare=-1;
    for(let k=0;k<4;k++){
      const n=j.getComponent(i,k);
      if(n===chest)c=k;
      else if(n===arm)a=k;
      else if(w.getComponent(i,k)===0)spare=k;
    }
    if((a===-1&&c===-1)||((a===-1||c===-1)&&spare===-1))continue;
    if(a===-1){a=spare;j.setComponent(i,a,arm);}
    if(c===-1){c=spare;j.setComponent(i,c,chest);}
    const total=w.getComponent(i,a)+w.getComponent(i,c);
    const next=w.getComponent(i,a)*(1-blend)+total*influence*blend;
    w.setComponent(i,a,Math.min(1,Math.max(0,next)));
    w.setComponent(i,c,Math.min(1,Math.max(0,total-next)));
  }
}
