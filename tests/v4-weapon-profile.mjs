// Offline grip profile calibration against the rendered game meshes.
// Probe the receiver and fore-end with lines in weapon coordinates, in mm.
import {weapons,gunGeometry} from '../src/op-weapons.js';
import {gripFrame} from '../src/op-arms.js';
import {writeFileSync,mkdirSync} from 'node:fs';
import {outfittedSpec} from '../src/op-accessories.js';
import {normalizeAttachments} from '../src/attachments.js';
import {fileURLToPath} from 'node:url';

export function section(shape,axis,a,b,filter=()=>true){
  const hits=[];
  a/=1000;b/=1000;
  const X=axis===0?1:0,Y=axis===2?1:2;
  for(const [key,g] of Object.entries(shape)){
    if(!filter(key))continue;
    const p=g.attributes.position.array,idx=g.index.array;
    for(let i=0;i<idx.length;i+=3){
      const e=idx[i]*3,f=idx[i+1]*3,h=idx[i+2]*3;
      const ex=p[e+X],fx=p[f+X],hx=p[h+X];
      if(a<Math.min(ex,fx,hx)||a>Math.max(ex,fx,hx))continue;
      const ey=p[e+Y],fy=p[f+Y],hy=p[h+Y];
      if(b<Math.min(ey,fy,hy)||b>Math.max(ey,fy,hy))continue;
      const ux=fx-ex,vx=hx-ex,uy=fy-ey,vy=hy-ey,det=ux*vy-uy*vx;
      if(Math.abs(det)<1e-13)continue;
      const u=((a-ex)*vy-(b-ey)*vx)/det,v=((b-ey)*ux-(a-ex)*uy)/det;
      if(u>=0&&v>=0&&u+v<=1)hits.push(Math.round(1000*(p[e+axis]*(1-u-v)+p[f+axis]*u+p[h+axis]*v)));
    }
  }
  return [...new Set(hits.sort((a,b)=>a-b))];
}
export function measure(id,kit=null){
  const parts=normalizeAttachments(weapons[id],kit);
  const spec=outfittedSpec(weapons[id],parts);
  const g=gunGeometry(id,0,parts),frame=gripFrame(spec,{mag:{geometry:g.mag},body:{geometry:g.body},pump:g.pump&&{geometry:g.pump}},id);
  const Y=Math.round(frame.hold.y*1000),Z=Math.round(frame.hold.z*1000);
  const solid=k=>['body','pump','frameFittings','pumpFittings'].includes(k)||k==='mag'&&(spec.action==='helix'||spec.proto===5||spec.heelFeed);
  const main=[];
  for(const y of [-50,-62,-75,-90,-106,-125,-140]){
    const z=section(g,2,1.63,y,solid).filter(v=>v>-68&&v<148);
    main.push(z);
  }
  const guard=[];
  for(const z of [Z-24,Z,Z+25,Z+55,Z+85,Z+115]){
    const y=section(g,1,1.56,z,solid);
    const x=section(g,0,Math.min(Y,y[0]+12),z,solid);
    guard.push([y[0]??null,x[0]??null,x.at(-1)??null]);
  }
  const maxZ=Math.round(Math.max(g.body.boundingBox.max.z,g.frameFittings?.boundingBox.max.z||0)*1000);
  g.dispose?.();
  return {id,name:spec.name,style:frame.support,hand:Z,height:Y,maxZ,main,guard};
}
// Derive compact neutral contact hints. V4 has shorter wrists than the
// previous rig, so choose an inboard support point on long bare guards.
// Compact stocks, levers and historical pieces are corrected separately.
const right={
  0:[-84,29],2:[-70,45,64],3:[-67,43,59],5:[-82,34],7:[-86,20],10:[-83,19],
  12:[-67,-13],14:[-87,33],21:[-72,53,61],22:[-84,32],23:[-87,20],29:[-71,36],
  38:[-75,44],39:[-74,51,47],44:[-91,46],53:[-80,47],59:[-73,18],
  64:[-86,56],67:[-75,65,21],69:[-75,45,57],73:[-76,53,49],74:[-81,50],76:[-77,48],
  77:[-83,46],79:[-91,39],80:[-75,48,50],81:[-86,54],85:[-70,46,55],
  94:[-79,22],97:[-79,19],98:[-82,40],100:[-82,50],104:[-81,13],107:[-78,11],
  109:[-79,15],120:[-84,7],122:[-87,18],123:[-82,20],125:[-80,10],
  134:[-83,50,58],139:[-84,44,58],141:[-87,47],143:[-82,44],150:[-74,40,54],
  152:[-85,56,54],160:[-76,46,54],162:[-90,51,56]
};
const support={
  3:[-68,21,-259],4:[-34,21,-302],27:[-43,24,-308],28:[-18,21,-296],38:[-52,31,-282],
  39:[-57,27,-313],80:[-65,22,-266],82:[-41,30,-279],87:[-56,29,-289],89:[-57,26,-301],
  90:[-39,23,-318],91:[-44,24,-278],113:[-114,24,-264],139:[-68,21,-267],
  1:[-23,19],12:[-59,-16,-210],13:[-63,-15,-249],22:[-44,24],23:[-31,24],
  28:[-17,21],33:[-89,27],37:[-28,21,-236],43:[-31,24],55:[-31,23],
  58:[-82,29],60:[-92,-16,-93],71:[-30,23],78:[-27,19,-268],84:[-53,28],85:[-62,21],
  88:[-32,24],92:[-31,21],100:[-94,32,-159],115:[-101,38,-158,-78],
  119:[-30,24,-151],123:[-76,-16,-129],124:[-98,-17,-103],125:[-90,-16,-127],
  135:[-51,23,-187,-10],137:[-124,-18,-225],142:[-23,15],149:[-42,22],
  157:[-111,-17,-86],159:[-95,-18,-141],160:[-47,21,-285],161:[-24,21,-248]
};
function suggest(r){
  const {id,style}=r,s=weapons[id];
  const ends=r.main[3].filter(n=>n>=-12&&n<100);
  const z=ends.length>1?Math.round((ends[0]+ends.at(-1))*.5)-4:28;
  const [yR,zR,aR=0]=right[id]||[-84,Math.max(14,Math.min(42,z))];
  const held=style==='pistol'||style==='vertical'||s.action==='pump'||s.action==='launcher';
  const slide=held?0:Math.max(0,Math.min(103,-r.hand-228));
  const sample=r.guard[slide>92?5:slide>70?4:slide>40?3:slide>12?2:1];
  const width=Math.max(15,Math.min(36,Math.max(Math.abs(sample[1]||0),sample[2]||0)));
  if(style==='pistol')return [yR,zR,aR,0,0,0,0];
  const [yL,w,zL=r.hand+slide,xL=s.handX||0]=support[id]||
    (style==='vertical'?[r.height,-16]:[sample[0]??r.height-26,width]);
  return [yR,zR,aR,xL,yL,zL,w];
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const list=process.argv.slice(2).filter(a=>a!=='--write').map(Number),rows=(list.length?list:weapons.map(s=>s.id)).map(id=>measure(id));
  mkdirSync('tests/v4-output/weapon',{recursive:true});
  writeFileSync('tests/v4-output/weapon/profiles.json',JSON.stringify(rows,null,2));
  if(process.argv.includes('--write')){
    if(list.length)throw Error('Cannot publish a partial grip table');
    const table=['// Calibrated with node tests/v4-weapon-profile.mjs --write',
      '// mm: trigger Y/Z, wrist pitch degrees, support X/Y/Z and guard half width.',
      '// Negative width denotes a vertical handgrip. Zero denotes a pistol clasp.',
      'export const gripTable=[',...rows.map(r=>'  ['+suggest(r).join(',')+'], // '+r.id+' '+r.name),'];',''];
    writeFileSync('src/v4/weapon-profile.js',table.join('\n'));
  }else for(const r of rows)console.log(r.id,r.name,r.style,'H',r.hand,'Y',r.height,r.main.map(x=>x.join(',')).join(' / '),'guard',r.guard.map(x=>x.join(',')).join(' '));
}
