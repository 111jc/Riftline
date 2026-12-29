// Select original boot vertices which support the sole during rolling,
// dorsiflexion, sidesteps and authored poses. A fresh, independent sweep
// matches the gameplay contact hull, with a denser sweep around pitch 0.
// Works from unmodified V4 source accessors, not the gameplay lookup table.
const deg=Math.PI/180;
const masks=new WeakMap();

export function soleIndices(src){
  if(masks.has(src))return masks.get(src);
  const mesh=src.doc.meshes.find(m=>m.name==='Boots'),attrs=mesh.primitives[0].attributes;
  const p=src.read(attrs.POSITION),weights=src.read(attrs.WEIGHTS_0),joints=src.read(attrs.JOINTS_0);
  const names=src.doc.skins[0].joints.map(i=>src.doc.nodes[i].name);
  const anchors=new Set();
  for(const side of [-1,1]){
    const points=[];
    for(let i=0;i<p.length/3;i++){
      const x=p[i*3],y=p[i*3+1],z=p[i*3+2];
      if(x*side<0||y>.138)continue;
      let flex=0,calf=0,sum=0;
      for(let j=4*i;j<4*i+4;j++){
        const name=names[joints[j]],w=weights[j];
        if(name.startsWith('Toe'))flex+=w;
        if(name.startsWith('Shin'))calf+=w;
        sum+=w;
      }
      if(calf>.08)continue;
      flex=Math.fround(flex/sum);
      const ty=(y-.037)*flex,tz=(z-.112)*flex;
      points.push([x-side*.169,y-.104-ty,z+.004-tz,ty,tz,i]);
    }
    const v=Float64Array.from(points.flat());
    for(let pitch=-85;pitch<=145;pitch+=2.5)for(let roll=-25;roll<=25;roll+=5){
      for(const k of [0,.4,.84,1]){
        const bend=Math.max(0,Math.min(44,pitch*k));
        const x=Math.sin(roll*deg),yz=Math.cos(roll*deg);
        const fy=yz*Math.cos(pitch*deg),fz=-yz*Math.sin(pitch*deg);
        const ty=yz*Math.cos((pitch-bend)*deg),tz=-yz*Math.sin((pitch-bend)*deg);
        let best=-1,min=Infinity;
        for(let j=0;j<v.length;j+=6){
          const y=x*v[j]+fy*v[j+1]+fz*v[j+2]+ty*v[j+3]+tz*v[j+4];
          if(y<min){best=v[j+5];min=y;}
        }
        anchors.add(best);
      }
    }
  }
  masks.set(src,anchors);
  return anchors;
}

