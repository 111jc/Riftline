// Original prop construction for the long-arm set. Geometry is baked into the
// existing operator batches, including lettering, bands, pins and sight rings.
import * as T from 'three';
import {HALF,PI,TAU,rad,surface,tone,paint,iron,trim,rubber,lit,glass} from './op-geometry.js';

export const sides=[-1,1],top=[-HALF,0,0],face=s=>[0,s*HALF,0];
export const p={
  coat:paint(0x424b4b),carbon:surface(0x171d21,.58,.34),slot:surface(0x0c1113,.77,.17),
  blued:surface(0x323a3e,.355,.66),machined:iron(0x5a6367),bright:iron(0xa9a9a4),bolt:iron(0x777d7f),
  gray:trim(0x4b5351),support:trim(0x3b4142),edge:surface(0x252b2c,.48,.33),
  rubber:rubber(0x24282a),rib:rubber(0x333b3b),wrap:rubber(0x494b3b),
  lacquer:surface(0x99512c,.438,.16),walnut:surface(0x713c25,.427,.135),
  ash:surface(0xae6e3b,.53,.15),resin:surface(0x854928,.563,.18),olive:surface(0x585b44,.74,.09,7),
  bone:surface(0xdecfb4,.621,.18),ink:surface(0xa0a497,.595,.19),oxide:surface(0x88321d,.55,.32),
  red:surface(0xbb3424,.53,.21),gold:iron(0xc49248),copper:iron(0xa9673d),
  amber:surface(0xc4933c,.59,.212),ice:glass(0x194047),ember:glass(0x472025),led:lit(0xb8e4be)
};
const pow=(x,n)=>Math.sign(x)*Math.abs(x)**n;

// Cross-sections are [z, centre height, half width, half height, blend]. Grain
// follows the length and the curved perimeter of the individual laminate. The
// same shape can describe a rolled dust cover or a carved, rounded fore-end.
export function shell(g,sections,material,shape=.58,wood=false,n=14){
  const count=wood?[18,28,34][g.tier]:n+g.tier*2;
  const rows=[];
  for(let i=0;i<sections.length-1;i++){
    const a=sections[i],b=sections[i+1];
    const samples=wood?Math.max(1,Math.ceil((b[0]-a[0])/[26,14,9][g.tier])):1;
    for(let k=0;k<samples;k++){
      const t=k/samples;
      rows.push([0,1,2,3,4].map(j=>(a[j]??1)*(1-t)+(b[j]??1)*t));
    }
  }
  rows.push(sections.at(-1));
  const positions=[],indices=[],occ=[],uv=[];
  for(let i=0;i<rows.length;i++){
    const [z,center,w,h,ao=1]=rows[i];
    for(let j=0;j<count;j++){
      const a=j*TAU/count;
      const x=w*pow(Math.cos(a),shape),y=center+h*pow(Math.sin(a),shape);
      positions.push(x,y,z);
      let shade=ao;
      if(wood){
        const grain=y*.76+x*.29+4.1*Math.sin(z*.017-.7)+1.84*Math.sin(z*.029+y*.083);
        const streak=.89+.21*Math.cos(grain*1.37)+.097*Math.cos(grain*3.12+1.6)+.043*Math.sin(z*.057);
        shade*=Math.max(.51,streak);
        uv.push(z*.00087+x*.0012,grain*.0131);
      }
      occ.push(shade);
      const k=i*count+j,q=i*count+(j+1)%count;
      if(i)indices.push(k-count,q-count,k,q-count,q,k);
    }
  }
  const last=(rows.length-1)*count;
  for(let i=1;i<count-1;i++)indices.push(0,i+1,i,last,last+i,last+i+1);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('occlusion',new T.Float32BufferAttribute(occ,1));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const offset=g.uv.length;
  g.merge(geometry,material);
  if(wood)for(let j=0;j<uv.length;j++)g.uv[offset+j]=uv[j];
}

// A milled side wall with real through-slots. The tiny interior fillets get
// normals from the extrusion so sunlight can reach the barrel through them.
export function ported(g,side,x,from,to,cy,h,ports,finish,thickness=3){
  const outline=new T.Shape();
  const z0=from,z1=to,y0=cy-h/2,y1=cy+h/2;
  outline.moveTo(z0,y0);outline.lineTo(z0,y1);outline.lineTo(z1,y1);outline.lineTo(z1,y0);outline.closePath();
  for(const [z,y,w,d] of ports){
    const r=d*.5,delta=Math.max(0,w*.5-r),cut=new T.Path();
    cut.moveTo(z-delta,y-r);cut.lineTo(z+delta,y-r);
    cut.absarc(z+delta,y,r,-HALF,HALF,false);
    cut.lineTo(z-delta,y+r);
    cut.absarc(z-delta,y,r,HALF,PI+HALF,false);cut.closePath();
    outline.holes.push(cut);
  }
  const bevel=g.tier===2?.38:0;
  const geometry=new T.ExtrudeGeometry(outline,{depth:thickness,bevelEnabled:!!bevel,
    bevelThickness:bevel,bevelSize:bevel,bevelSegments:1,curveSegments:2+g.tier});
  g.merge(geometry,finish,[side*x+thickness/2,0,0],[0,-HALF,0],[1,1,1],-1,true);
}

export function seal(g,z,y,w,h=119,angle=0){
  g.under([0,y,z],[angle,0,0],b=>{
    b.box(0,0,-7,w-1,h-2,9,p.carbon,3);
    b.box(0,0,0,w,h,12,p.rubber,4);
    const count=g.tier?18:11;
    for(let j=0;j<count;j++)b.box(0,(j/(count-1)-.5)*(h-17),6.2,w-6,2.1,1.6,p.rib);
    if(g.tier)for(const s of sides)b.cyl('z',0,s*h*.33,7,3.2,1.8,p.slot,9);
  });
}

export function sling(g,x,y,z,side=1,r=8){
  g.cyl('x',side*x,y,z,r,5,p.carbon,12);
  g.cyl('x',side*(x+2.3),y,z,r*.72,2,p.bolt,10);
  g.cyl('x',side*(x+3.3),y,z,r*.45,1,p.slot,8);
  g.hose([[side*(x+1),y-r*.53,z+3],[side*(x+3),y-r*1.64,z+9],[side*(x+4),y-r*1.93,z+3],
    [side*(x+4),y-r*1.93,z-9],[side*(x+1),y-r*.55,z-5]],1.7,p.machined,6);
}

// One forged curved body, fluted followers and a base plate perpendicular to
// the final tangent. A long support magazine has a different bend and taper.
export function curvedMagazine(g,z,light=false){
  const depth=light?69:73,w=light?35:36,angle=light?.7:.67,topY=-35;
  const len=light?210:163,r=len/angle;
  const material=light?p.resin:p.blued;
  const n=[8,11,16][g.tier];
  const line=(t,d=0)=>[z-r+(r+d)*Math.cos(t*angle),topY-(r+d)*Math.sin(t*angle)];
  const outline=[];
  for(let i=0;i<=n;i++)outline.push(line(i/n,-.5*depth));
  for(let i=n;i>=0;i--)outline.push(line(i/n,.5*depth));
  g.plate(outline,w,material,2.35);
  const band=(a,b,offset,span,width,mat,x=0)=>{
    const rect=[];
    for(let j=0;j<=5;j++)rect.push(line(a+(b-a)*j/5,offset-span*.5));
    for(let j=5;j>=0;j--)rect.push(line(a+(b-a)*j/5,offset+span*.5));
    g.plate(rect,width,mat,0,x);
  };
  band(.08,.159,0,depth+1.3,w+3,p.carbon);
  band(.951,.995,0,depth+5,w+5,p.carbon);
  band(.993,1.014,0,depth+4,w+3,p.machined);
  band(.15,.957,depth*.49,3.9,w+1,light?p.oxide:p.carbon);
  for(const s of sides){
    const x=s*w*.5;
    if(light){
      band(.26,.86,-24,5,2.8,p.walnut,x);
      band(.26,.86,24,5,2.8,p.walnut,x);
      for(const t of [.325,.68,.855])band(t,t+.015,0,58,3.4,p.walnut,x);
      for(let j=0;j<4;j++){
        const d=line(.44+j*.075,6);
        g.cyl('x',x+s*.35,d[1],d[0],2.6,1.4,p.carbon,8);
        g.cyl('x',x+s*1.11,d[1],d[0],1.54,.46,p.gold,8);
      }
    }else{
      for(let j=-2;j<=2;j++){
        const d=j*10.8;
        band(.224,.859,d,5.4,1.84,p.carbon,x);
        if(g.tier)band(.24,.86,d-.59,3.03,2.54,p.gray,x);
      }
      band(.185,.21,0,56,2.3,p.gray,x);
      band(.879,.91,0,56,2.4,p.gray,x);
    }
    const slot=line(.923);
    g.label(x+s*1.82,slot[1],slot[0],32,5,light?14:56,p.ink,[angle*.94,s*HALF,0]);
  }
}

export function boxMagazine(g,z,style,m){
  const battle=style===19,bull=style===17,tri=style===18;
  const h=battle?146:bull?185:174,w=battle?40:36,d=battle?88:68;
  const k=battle?5:bull?-8:tri?-18:-14;
  const body=battle?p.gray:bull?p.rib:tri?trim(0x524f42):p.carbon;
  const low=z+k;
  const outline=[[z-d*.5,-31],[z+d*.5,-31],[z+d*.5,-85],[low+d*.48,-h],
    [low-d*.48,-h+2],[z-d*.5,-82]];
  g.plate(outline,w,body,2.4);
  const angle=Math.atan2(-k,h-79);
  g.box(0,-h+3,low,w+4,11,d+4,p.carbon,2,[angle*.55,0,0]);
  g.box(0,-h-1,low,w+7,6,d+6,battle?p.machined:p.rib,1.3,[angle*.55,0,0]);
  for(const s of sides){
    const x=s*w*.5;
    for(let i=-2;i<=2;i++){
      const offset=i*d*.164;
      g.box(x,-76,z+offset,1.7,18,5.1,p.carbon);
      g.box(x,-(h+79)/2,z+offset+k*.5,2,h-96,6,battle?p.edge:p.rib,.68,[angle,0,0]);
      if(g.tier)g.box(x+1.18*s,-(h+79)/2,z+offset+k*.5-2,.65,h-101,.73,p.machined,0,[angle,0,0]);
    }
    if(!battle){
      for(let i=0;i<(tri?1:3);i++){
        const t=(i+1)*.24;
        g.box(x+s,-78-(h-84)*t,z+k*t,2.9,5,d*.92,bull?m:p.gray,.84,[-angle,0,0]);
      }
      g.box(x+2.52*s,-113,z+k*.36,2.3,63,11,p.slot,1.1,[angle,0,0]);
      for(let i=0;i<6;i++)g.box(x+3.7*s,-86-i*10,z+k*(.064+i*.094),1.5,6.8,7.5,i<4?p.gold:p.blued,0,[angle,0,0]);
    }
    g.label(x+s*2,-h+13,low,31,5.5,battle?8:56,p.ink,[-angle,s*HALF,0]);
  }
}

// Charging slot and bolt carrier. A moving handle is in its own draw batch,
// with the long slot and fixed stop staying on the receiver.
export function charging(g,bolt,w,y,z,length=75,side=-1,round=true){
  const s=side;
  g.box(s*(w+.7),y,z+12,2.6,12,length,p.slot,1.19);
  g.box(s*(w+1.65),y-4.6,z+12,1.78,1.5,length-3,p.bolt,.31);
  g.box(s*(w+1.3),y+6.3,z+12,2.6,2.4,length,p.gray,.77);
  bolt.box(s*(w+2.37),y,z-4,3.9,8.6,32,p.machined,1.45);
  bolt.cyl('x',s*(w+10),y,z-12,4.6,18,p.blued,12);
  if(round){
    bolt.cyl('x',s*(w+18),y,z-12,7,12,p.blued,12,6.7);
    bolt.cyl('x',s*(w+23),y,z-12,7,3,p.bolt,14);
    bolt.cyl('x',s*(w+25),y,z-12,3.7,1.2,p.slot,8);
    if(g.tier)for(let i=0;i<3;i++)bolt.cyl('x',s*(w+14+i*3),y,z-12,7.3,1.54,p.carbon,12);
  }else{
    bolt.plate([[z-20,y+5],[z-4,y+5],[z+2,y-2],[z-4,y-7],[z-20,y-7]],11,p.carbon,1.8,s*(w+18));
    for(let j=0;j<4;j++)bolt.box(s*(w+23.46),y,z-17+j*4,1.24,8,1.68,p.machined,0,[.13,0,0]);
  }
}

export function port(g,bolt,w,y,z,length=86,side=1){
  const s=side;
  g.box(s*(w+.74),y,z,3.3,26,length+9,p.blued,1.42);
  g.box(s*(w+1.92),y,z,2.38,21,length+2,p.slot,1.01);
  bolt.box(s*(w+3.04),y,z-3,1.45,16,length-7,p.machined,.62);
  bolt.box(s*(w+3.8),y+4.2,z-2,.54,1.27,length-11,p.bolt);
  bolt.box(s*(w+3.9),y-1.3,z-12,.8,10,5,p.slot);
  bolt.cyl('x',s*(w+3.89),y,z+13,4.61,.81,p.carbon,10);
  bolt.cyl('x',s*(w+4.36),y,z+13,2.75,.51,p.bolt,8);
  g.cyl('z',s*(w+2.5),y-11.3,z,2.36,length+7,p.blued,9);
  for(const t of sides)g.cyl('z',s*(w+2.5),y-11.3,z+t*(length*.5-7),2.89,17,p.gray,9);
}

export function controls(g,w,y,z,m,h,burst=false){
  for(const s of sides){
    const u=s*(w+1.21);
    g.cyl('x',u,y,z,8.1,3.2,p.slot,12);
    g.cyl('x',u+1.63*s,y,z,6.08,3.31,p.machined,10);
    g.box(u+s*3.11,y-1.1,z+8,3.2,6.18,20,p.blued,1.21,[.212,0,0]);
    g.box(u+s*4.79,y-1.3,z+10,.62,1.41,9.8,p.bone,0,[.212,0,0]);
    g.label(u,y+9,z,27,4.92,burst?44:16,p.ink,face(s));
    g.cyl('x',u,y+2,z-11.5,1.74,1.22,p.red,8);
    g.cyl('x',u,y+2,z+12,1.4,1.28,p.bone,8);
    if(burst)for(let i=0;i<3;i++)g.box(u+s*.12,y+4,z-4+i*3,.87,3.9,1.5,p.red);
    h.screw(g,s,w+1,y-1,z+32,3.25,-.52);
  }
}

export function idPlate(g,spec,id,x,y,z,h,w=60){
  // Left side receives a steel identification plate and right side a small
  // caliber mark. The engraved text is drawn through the shared atlas.
  g.box(-x-.69,y,z,2.23,19.5,w+9,p.edge,.91);
  g.box(-x-1.76,y,z,.97,16.1,w+7,p.blued,.44);
  g.label(-x-2.38,y+1.55,z-2,w-10,9.5,h.label(id),p.bone,face(-1));
  g.label(-x-2.39,y-5.32,z-3,w-12,3.96,12,p.ink,face(-1));
  for(const s of sides){
    g.cyl('x',-x-2.28,y,z+s*(w*.5+1),1.57,1.35,p.bolt,7);
    if(g.tier)g.cyl('x',-x-3.02,y,z+s*(w*.5+1),.81,.21,p.slot,6);
  }
}

export function rear(g,w,y,z,id,h,finish=p.gray){
  const half=w*.5;
  g.box(0,y,z,w,13,12,finish,1.95);
  g.box(0,y+.26,z+6.11,w-3,10.65,2,p.carbon,.83);
  g.label(0,y+.28,z+7.22,w-16,6,h.label(id),p.ink);
  for(const s of sides){
    g.cyl('z',s*(half-5.44),y,z+7.41,2.43,2,p.machined,10);
    g.cyl('z',s*(half-5.44),y,z+8.53,1.35,.31,p.slot,6);
    if(g.tier)g.box(s*(half-5.44),y,z+8.74,2.68,.5,.31,p.bolt,0,[0,0,-s*.56]);
  }
  for(let i=0;i<4;i++)g.box(0,y+6.68,z-3.18+i*2.13,w-8,.82,.87,i%2?p.machined:p.blued);
}

export function frontPost(g,z,base=12,hood=true){
  g.box(0,base+4,z,22,11,23,p.blued,1.7);
  g.plate([[z-9,base+4],[z-6,base+20],[z+4,base+24],[z+11,base+5]],11,p.carbon,1.46);
  g.cyl('z',0,base+22,z,4.36,13,p.machined,10);
  g.cyl('z',0,base+22,z+6.6,2.07,1.77,p.ink,8);
  g.box(0,base+28,z,2.92,13,4,p.blued);
  if(hood)g.ring(0,base+32,z,10.53,2.42,p.blued,20,6);
  else for(const s of sides)g.plate([[z-8,base+11],[z-4,base+31],[z+5,base+35],[z+7,base+15]],3,p.carbon,.71,s*9);
}

export function mouth(g,z,r=14,bore=7){
  g.cyl('z',0,0,z+1.7,r,3.4,p.blued,18);
  g.cyl('z',0,0,z+.07,bore+1.98,.63,p.slot,16);
  g.ring(0,0,z+.11,bore+.9,.93,p.machined,18,5);
}

export function brake(g,z,r=16,len=63,style=0){
  g.cyl('z',0,0,z+len+5,r-1,11,p.machined,16);
  g.cyl('z',0,0,z+len-1,r+.4,7,p.carbon,16);
  if(style===1){
    g.box(0,0,z+len*.5,r*2.21,r*1.93,len,p.blued,4.6);
    for(const s of sides){
      for(let j=0;j<3;j++){
        const dz=z+12+j*(len-23)/3;
        g.box(s*r*1.101,1,dz,1,19,8,p.slot,.35,[-.48,0,0]);
        g.box(s*r*.441,r*.977,dz,8,1,7,p.slot);
      }
      g.cyl('x',s*r*1.091,-5,z+len-8,3.81,1.67,p.bolt,8);
    }
  }else{
    g.cyl('z',0,0,z+len*.5,r,len,p.carbon,18);
    for(let j=0;j<(style===2?4:2);j++){
      const v=z+7+(len-14)*(j+.5)/(style===2?4:2);
      for(let i=0;i<6;i++){
        const a=i*TAU/6+(j&1)*.12;
        g.box(Math.cos(a)*r,Math.sin(a)*r,v,1.1,6.9,style===2?6.3:16,p.slot,0,[0,0,a]);
      }
    }
  }
  mouth(g,z,r+.7);
}

export function lamp(g,x,y,z){
  g.box(x*.755,y,z+7,17,26,37,p.carbon,3);
  g.cyl('z',x,y,z,11.8,97,p.blued,14);
  g.cyl('z',x,y,z-44,15,24,p.carbon,14);
  g.cyl('z',x,y,z-56,12.1,1.21,p.ice,16);
  g.cyl('z',x,y,z+47,12.52,16,p.gray,14);
  g.cyl('z',x,y,z+55,9.3,4,p.rubber,12);
  for(let j=0;j<5;j++)g.cyl('z',x,y,z-24+j*5.9,12.54,2.24,p.machined,12);
  if(g.tier)g.hose([[x,y,z+54],[x,y+8,z+66],[x*.86,y+19,z+78],[x*.68,y+25,z+85],[x*.63,y+26,z+96]],1.72,p.rubber,6);
}

export function bipod(g,z,y=-32,reach=140,backwards=false){
  const t=backwards?1:-1;
  g.box(0,y+11,z,46,19,18,p.carbon,3);
  for(const s of sides){
    g.cyl('x',22*s,y,z,10,12,p.blued,12);
    g.cyl('x',s*29,y,z,5.22,4,p.bolt,9);
    g.cyl('x',s*31.33,y,z,2.59,1.1,p.slot,6);
    g.tube([s*21,y,z],[s*22,y-8,z+t*reach*.7],6.61,p.machined,10);
    g.tube([s*22,y-8,z+t*reach*.65],[s*23,y-12,z+t*reach],5.32,p.carbon,9);
    g.tube([s*22,y+5,z-t*3],[s*22,y-5,z+t*reach*.39],2.11,p.blued,6);
    for(let j=0;j<4;j++)g.cyl('z',s*22,y-7,z+t*(reach*.6+j*4),7.73,2.32,p.carbon,10);
    g.box(s*23,y-13,z+t*reach,18,17,31,p.rubber,3);
    g.box(s*23,y-13,z+t*(reach+16),23,22,7,p.rib,2);
  }
}
