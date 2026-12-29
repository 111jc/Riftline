import {Batch,PI,TAU,cloth,tone,surface,rubber,iron,lit} from '../op-geometry.js';
import {BufferGeometry,Float32BufferAttribute,CircleGeometry} from 'three';
import {viewGeometry} from './firstperson.js';
import {wristShapes} from './firstperson-wrist.js';

const sides=[-1,1];
const black=rubber(0x1b1d20),gasket=rubber(0x24282b),steel=iron(0x9a9ca0),dark=iron(0x4b5054);
const canvas=color=>({...cloth(color),f:12});
const arc=(y,xr,zr,span=1)=>Array.from({length:15},(_,i)=>{
  const a=(i/7-1)*span;
  return [Math.sin(a)*xr,y,Math.cos(a)*zr];
});

function band(g,y,h,rx,rz,m,bump=1.6){
  g.loft([[y-h*.5,0,0,rx-2.3,rz-2.3,.56],[y-h*.5+bump,0,0,rx,rz],
    [y+h*.5-bump,0,0,rx+.5,rz+.45],[y+h*.5,0,0,rx-1.6,rz-1.6,.67]],m,23,.93);
}

// A cuff or strap compresses the cloth below it. Work on the actual loft
// rings, including the additional wrinkles inserted at ultra quality. This
// also lets a seam follow a garment edge instead of cutting through the arm.
function tailored(g,rows,m,n,fold,belts=[]){
  const first=g.p.length,stride=3*Math.ceil(n*(1+g.tier*.29));
  g.loft(rows,m,n,.93,fold);
  const last=g.p.length;
  for(let i=first;i<last;i+=3){
    const x=g.p[i]*1000,y=g.p[i+1]*1000,z=g.p[i+2]*1000;
    for(const [cy,h,rx,rz] of belts){
      const dist=Math.abs(y-cy)-h*.5;
      if(dist>15)continue;
      const factor=Math.max(1,Math.hypot(x/(rx-3.8),z/(rz-3.8)));
      const scale=1+(1/factor-1)*(1-Math.min(1,Math.max(0,dist-4)/11));
      g.p[i]*=scale;g.p[i+2]*=scale;
    }
  }
  return (angle,min,max,width,base,thread)=>{
    const at=3*Math.round((.25-angle/TAU)*stride/3);
    const curve=[];
    const flush=()=>{
      if(curve.length>1){
        g.hose(curve,width,base,6);
        if(thread&&g.tier)g.seam(curve.map(([x,y,z])=>[x+Math.sin(angle)*width*.85,y,z+Math.cos(angle)*width*.85]),thread,.47,4.23);
      }
      curve.length=0;
    };
    for(let i=first+at;i<last;i+=stride){
      const y=g.p[i+1]*1000;
      if(y<min||y>max||belts.some(([cy,h])=>Math.abs(y-cy)<h*.51+2)){flush();continue}
      if(curve.length&&belts.some(([cy])=>curve.at(-1)[1]<cy&&y>cy))flush();
      curve.push([g.p[i]*1000+Math.sin(angle)*.31,y,g.p[i+2]*1000+Math.cos(angle)*.31]);
    }
    flush();
  };
}

function termBands(k){
  const night=k.id==='OP12',length=night?93:109,cy=night?129:146;
  return sides.map(s=>[cy+length*.31*s,night?16:23,s<0?55:62,s<0?50:56]);
}

function analog(g,k){
  const dive=k.watch==='dive',civil=k.watch==='civil',rescue=k.watch==='rescue',field=k.watch==='field';
  const r=dive?33:rescue?21.5:24,mid=dive?44:46;
  const rim=dive||rescue?gasket:iron(field?0xc1b8a9:0xc1bdab);
  const strap=dive||rescue?black:cloth(field?0x493632:0x2e2725);
  const face=surface(dive?0xe5e3d8:field?0x272525:rescue?0x29323c:0x19181a,.29,.31);
  const mark=surface(dive?0x22252a:rescue?0x9bb9cb:0xf5ead4,.42,.28);
  const thread=cloth(field?0xb99c72:civil?0x928575:0x67696b);
  const rx=dive?43:rescue?34.6:38,rz=dive?39:rescue?30.4:33.5;
  band(g,mid,dive?35:24,rx,rz,strap);
  if(g.tier)for(const s of sides)g.seam(arc(mid+(dive?13:9)*s,rx+1,rz+1,1.55),thread,.43,3.6);
  g.under([0,mid,rz-.35],[.057,-.075,PI],w=>{
    // Side lugs, knurled bezel, graduated dial and stem. The dive watch
    // matches the black frame, pale dial and 10:09 hands on OP07's sheet.
    for(const s of sides){
      w.cyl('y',s*(r-2),0,-.7,2.9,r*1.05,rim,10);
      for(const t of sides)w.box(s*(r-3.5),t*r*.48,-.1,5.5,r*.29,7,rim,1.8);
    }
    w.cyl('z',0,0,1,r,9,rim,36);
    w.cyl('z',0,0,5.7,r-.8,2.7,dive?dark:rim,38);
    w.cyl('z',0,0,7,r-2,1.2,black,36);
    w.cyl('z',0,0,7.8,r-3.2,1.25,face,36);
    w.ring(0,0,8.39,r-3.5,.72,rim,35,6);
    w.cyl('x',r+1.7,0,3,3.15,4.9,dive?black:dark,12);
    for(let i=0;i<60;i++){
      const a=i*TAU/60,major=i%5===0;
      if(!major&&!w.tier)continue;
      const h=major?r*.14:r*.059,d=r-5.2-h*.48;
      w.box(d*Math.sin(a),d*Math.cos(a),8.65,major?1.35:.53,h,.49,mark,0,[0,0,-a]);
      if(dive&&w.tier)w.box((r-.35)*Math.sin(a),(r-.35)*Math.cos(a),4.5,1.3,1.1,3.6,gasket,0,[0,0,-a]);
    }
    if(civil&&w.tier)for(const x of sides){
      w.ring(x*8,-2,8.57,4,.35,dark,16,4);
      w.cyl('z',x*8,-2,8.77,.65,.33,mark,7);
    }
    // The central cap receives the clock-driven hands. Keep the bezel,
    // embossed ticks, pin and crown physical, all in the sleeve batch.
    const dial=new CircleGeometry(r-6.75,w.tier?42:30);
    const first=w.uv.length;
    w.merge(dial,{...face,f:18},[0,0,8.57]);
    const coords=dial.attributes.uv.array;
    for(let i=0;i<coords.length;i++)w.uv[first+i]=coords[i];
    w.cyl('z',0,0,9.02,1.71,1.3,steel,11);
    if(dive)w.box(0,r-1.6,8.4,3.1,1.95,.8,cloth(0xeb672f),.2);
  });
}

function terminal(g,k){
  const night=k.id==='OP12',end=surface(k.terminal,.5,.26),bezel=iron(night?0x484756:0x474447);
  const width=night?54:65,length=night?93:109,cy=night?129:146;
  for(const [y,h,rx,rz] of termBands(k)){
    band(g,y,h,rx,rz,black);
    g.under([rx*.867,y,rz*.54],[0,.994,0],b=>{
      b.box(0,0,1,23,19,6,gasket,1.52);
      b.box(0,0,4,14,11,2.65,bezel,.95);
      b.box(0,0,6,7,5,1.5,black);
    });
  }
  g.under([0,cy,49],[.098,0,PI],w=>{
    w.box(0,0,-3,width,length,18,gasket,6.4);
    w.box(0,0,3,width-2,length-2,11,bezel,4.5);
    w.box(0,0,8,width-7,length-13,6,black,2.8);
    w.box(0,0,10.4,width-11,length-18,2.8,surface(0x132132,.23,.28),1.1);
    for(const s of sides){
      w.box(0,s*(length*.5-5.3),8,width-13,8,6,bezel,1.86);
      w.box(0,s*(length*.5-3.2),9,night?18:29,6,4.5,end,1.6);
      w.box(0,s*(length*.5-2.3),11.3,night?11:17,2,1.3,gasket,.37);
      w.box(s*(width*.5-1),9,3,4.2,16,6.3,bezel,1.33);
      w.box(s*(width*.5-1),-8,3,4.2,11,6.3,end,1.32);
      for(const t of sides)w.cyl('z',s*(width*.5-7),t*(length*.5-7),10.5,1.71,1.35,steel,8);
    }
    if(w.tier){
      w.screen(0,9,12,width-14,(width-14)*.81,surface(0x0e1720,.23,.11,9));
    }else{
      w.label(0,12,12.07,width*.67,13,28,lit(night?0x958cca:0xb7cd63));
      w.label(0,-3,12.08,width*.56,8,29,cloth(0x9ba9b2));
    }
    for(let i=0;i<8;i++)w.box((i-3.5)*4.8,-length*.278,12.1,3.21,3.5,.52,i<5?end:gasket,.18);
  });
}

function bracer(g,k){
  const original=k.original,n=original?1:3;
  const plate=surface(k.bracer,.55,.26),edge=tone(plate,1.49);
  for(const y of [91,188])band(g,y,21,y===91?54:62,y===91?50:57,gasket);
  g.under([0,141,51.9],[.096,0,0],w=>{
    w.wrap(61,p=>{
      p.patch(0,0,-1,123,155,11,black);
      p.patch(0,0,4,118,153,5,gasket);
      for(let i=0;i<n;i++){
        const cy=original?0:-45+i*45,h=original?147:56,z=original?8:6+i*2;
        p.patch(0,cy,z,original?121:104+i*6,h,9.5,plate);
        p.patch(0,cy-h*.5+1,z+4.8,original?112:98+i*6,2.86,2.4,edge);
        for(const s of sides){
          p.patch(s*(original?57:49+i*3),cy,z+4.8,2.43,h-5,1.61,edge);
          if(p.tier)p.cyl('z',s*(original?50:42+i*3),cy-h*.25,z+5.1,2.9,2.4,dark,8);
        }
      }
      if(original){
        for(const y of [-48,48])p.patch(0,y,14,121,18,7,cloth(0x494638));
      }else{
        for(const x of [-9,9])p.patch(x,-39,11.6,6,20,1.2,cloth(0xcca536));
      }
    });
  });
}

function cuff(g,k){
  const neoprene=k.id==='OP07',medical=k.id==='OP10',long=k.id==='OP02'||neoprene;
  const glove=medical?rubber(k.Gloves):cloth(k.Gloves);
  const web=tone(glove,.67),welt=tone(glove,1.41);
  const h=medical?25:long?67:k.sleeve==='rolled'?19:32;
  g.loft([[-23,0,0,19,15,.57],[-17,0,0,24,18,.76],[-11,0,0,27,21],
    [-6,0,0,30,23],[0,0,0,32,25],[6,0,0,33,27],[h*.55,0,0,35,29,.89],
    [h-4,0,0,36,31],[h,0,0,34,30,.7]],glove,24,.91,medical?.37:.71);
  if(medical){
    for(const y of [11,17,23])band(g,y,3.1,38,33,glove,.7);
    return;
  }
  if(long){
    g.loft([[2,0,0,36,31],[15,0,0,38,34],[23,0,0,38.3,34.4],[34,0,0,40,36],[56,0,0,41,36.5],[63,0,0,41.5,37]],glove,18,.91,1.31);
  }
  const y=long?48:11,rx=long?44:36.6,rz=long?40:31.4;
  band(g,y,long?29:17,rx,rz,web);
  if(!neoprene){
    g.under([0,y,rz-.7],[0,.04,0],w=>w.wrap(rx,p=>{
      p.patch(0,0,0,55,long?25:15,2.8,glove);
      p.patch(-5,0,1.9,38,long?20:12,1.7,tone(web,1.15));
      for(const s of sides)p.seam([[-22,s*(long?9:5),3.1],[17,s*(long?9:5),3.1]],welt,.41,3.8);
    }));
  }else{
    for(const a of [18,23,28,33,62,66])band(g,a,3.2,a<34?41.5:43,a<34?37:39,gasket,.7);
  }
}

function bareArm(g,k,side,until){
  const female=k.sex==='女',f=female?.89:1;
  const skin=surface(k.skin,.61,.05,17);
  const rows=[[0,0,0,34,29,.51],[18,0,0,35,29.5,.86],[26,0,0,35.6,30.3],
    [46,-side,0,36.1,31],[72,-side,0,37,32],[98,-side*2,0,39,34.3],[130,-side*3,1,43,38],
    [166,-side*4,2,47,42],[203,-side*4,3,49,44],[224,-side*2,1,47,43],
    [249,0,0,44,42],[274,side,-2,42,41,.87],[300,side*2,-1,45,43],[328,side,0,50,46],
    [363,0,0,52,49],[397,0,0,52,49]];
  // In a short sleeve the camera sees nearly the whole forearm. Shape the
  // two extensor masses, distal tendons, wrist bones and elbow pit rather
  // than merely interpolating the circumferences at the two cuffs.
  const n=[24,36,48][g.tier],count=Math.ceil((until+14)/[11,7,5][g.tier]);
  const points=[],shade=[],indices=[];
  const relief=(v,centre,radius)=>Math.exp(-(((v-centre)/radius)**2));
  for(let i=0,j=0;i<=count;i++){
    const y=(until+14)*i/count;
    while(j<rows.length-2&&rows[j+1][0]<y)j++;
    const a=rows[j],b=rows[j+1],t=(y-a[0])/(b[0]-a[0]);
    const lerp=(index,base=0)=>(a[index]??base)*(1-t)+(b[index]??base)*t;
    // The covered end is narrower than the inner glove. This prevents a
    // crescent of skin showing through the closure during a bent wrist.
    const inside=Math.min(1,.76+.24*Math.max(0,(y-10)/15));
    const rx=lerp(3)*f*inside,rz=lerp(4)*f*inside;
    const watch=k.watch&&side<0?relief(y,46,24):0;
    const wrist=relief(y,35,19),elbow=relief(y,257,17);
    for(let r=0;r<n;r++){
      const q=TAU*r/n,c=Math.cos(q),s=Math.sin(q),x=c*side,d=Math.max(0,s);
      const ridge=relief(x,.58-.0021*y,.32)*relief(y,146,76);
      const flex=relief(x,-.46-.0011*y,.37)*relief(y,187,68);
      const tendon=(relief(x,-.32+.0017*y,.097)+relief(x,.18-.0008*y,.11))*relief(y,94,52)*d;
      const edge=(.78*Math.sin(q*3+.013*y)+.49*Math.sin(q*5-.017*y))*relief(y,151,114);
      const swell=f*(2.86*ridge+2.11*flex+1.04*tendon+edge+
        1.05*wrist*Math.abs(x)**4-1.94*elbow*d-.52*watch);
      points.push(lerp(1)+(rx+swell)*c,y,lerp(2)+(rz+swell)*s);
      const occlusion=lerp(5,1)*(.874+.053*s+.061*ridge+.027*tendon-.075*elbow*d-
        .17*watch-.077*relief(y,until,15)+.021*Math.cos(q*6+y*.04));
      shade.push(occlusion);
      if(i){
        const v=(i-1)*n+r,w=(i-1)*n+(r+1)%n;
        indices.push(v,v+n,w,v+n,w+n,w);
      }
    }
  }
  const arm=new BufferGeometry();
  arm.setAttribute('position',new Float32BufferAttribute(points,3));
  arm.setAttribute('occlusion',new Float32BufferAttribute(shade,1));
  arm.setIndex(indices);arm.computeVertexNormals();g.merge(arm,skin);
}

function flightCuff(g,k,h){
  const rib=tone(cloth(k.Sleeves),.57);
  g.loft([[h,0,0,36,31,.62],[h+2,0,0,39,34],[h+9,0,0,41,36],
    [h+35,0,0,43,38],[h+41,0,0,44,39,.63]],rib,27,.98,.57);
  for(let i=0;i<(g.tier?44:24);i++){
    const a=TAU*i/(g.tier?44:24),x=Math.cos(a),z=Math.sin(a);
    g.hose([[x*39,h+3,z*34],[x*41,h+12,z*36],[x*43,h+35,z*38],[x*44,h+40,z*39]],.82,tone(rib,1.32),4);
  }
}

function fabric(g,k,side){
  const marine=k.id==='OP07',snow=k.id==='OP06',medic=k.id==='OP02',night=k.id==='OP12';
  const mechanic=k.id==='OP08',flight=k.id==='OP04',short=k.sleeve==='short',rolled=k.sleeve==='rolled';
  const outer=canvas(k.Sleeves),binding=tone(outer,.68),thread=tone(outer,1.72),skin=rolled||short||flight;
  const h=rolled?210:short?373:flight?83:medic||marine?62:k.original?39:32;
  if(skin)bareArm(g,k,side,h);
  else if(!medic&&!marine){
    g.loft([[7,0,0,35,30],[14,0,0,37,32],[25,0,0,38,33],[44,0,0,39,34],[57,0,0,39,35]],gasket,19,.92,.56);
    for(let i=0;i<4;i++)band(g,16+6*i,2.75,38+i*.58,33+i*.55,tone(cloth(k.Gloves),1.31),.68);
  }
  if(rolled||short){
    const scrunch=rolled?48:21;
    tailored(g,[[h,0,0,50,46,.53],[h+4,0,0,57,51,.92],[h+14,0,1,60,54],
      [h+23,0,0,57,51,.66],[h+30,0,0,62,55],[h+scrunch+15,0,0,63,57],[h+scrunch+37,0,0,59,55,.78],
      [h+scrunch+65,0,0,66,59],[Math.max(480,h+scrunch+90),0,0,68,62]],outer,21,2.87,
      rolled?[[h+11,19,61,56],[h+31,19,64,57]]:[[h+18,14,62,56]]);
    if(rolled){
      band(g,h+11,19,61,56,outer);
      band(g,h+31,19,64,57,outer);
      for(const y of [6,17,36])g.seam(arc(h+y,y>20?65:62,y>20?58:57,1.5),thread,.49,4.31);
      g.box(side*42,h+32,43,19,48,5,binding,1.78,[0,side*.71,0]);
    }else{
      band(g,h+18,14,62,56,surface(0xd4d6ca,.32,.28));
      g.seam(arc(h+6,60,54,1.42),binding,.69,4);
    }
    return;
  }
  if(flight)flightCuff(g,k,h);
  const start=flight?h+37:h;
  const shape=[[start,0,0,40,36,.52],[start+5,0,0,46,41,.95],[start+20,0,0,48,43],
    [start+28,0,0,46,42,.65],[start+37,0,0,50,45],[start+47,0,0,54,47],
    [118,1,0,54,48,.86],[137,-1,0,53,46,.76],[149,-1,0,57,50],[170,0,0,60,54],
    [184,-1,0,56,49,.76],[194,0,0,61,53],[210,1,1,63,57],[229,0,2,57,52,.64],
    [245,0,1,63,59],[253,0,0,61,57,.77],[263,side*2,0,65,61],[276,0,1,59,55,.67],
    [289,0,0,69,62],[324,side*2,0,68,62,.89],[352,side*4,-4,71,66],[381,0,-7,70,64],[446,0,-11,65,62]];
  const rows=shape.filter((row,i)=>i<6||row[0]>start+52);
  const belts=[];
  if(!marine&&!flight)belts.push([h+14,23,49,44]);
  if(side<0&&k.terminal)belts.push(...termBands(k));
  if(k.bracer)belts.push([91,21,54,50],[188,21,62,57]);
  const stitch=tailored(g,rows,outer,22,marine?1.37:flight?3.6:2.71,belts);
  if(!marine&&!flight){
    const wrap=mechanic?cloth(k.Yoke):binding;
    band(g,h+14,23,49,44,wrap);
    g.under([0,h+15,43],[0,.04,0],w=>w.wrap(49,p=>{
      p.patch(0,0,0,56,20,3.8,wrap);
      p.patch(side*16,0,2.27,18,17,1.8,snow?gasket:tone(wrap,.76));
      for(const s of sides)p.seam([[-24,s*8,2.4],[23,s*8,2.4]],thread,.54,4.4);
      if(mechanic)p.cyl('z',side*16,0,4,3.4,1.6,iron(0x977147),10);
      if(side<0&&k.id==='OP01')for(const x of [5,11])p.box(x,0,2.47,2.6,10,1,cloth(k.accent),.25,[0,0,-.4]);
    }));
  }
  if(mechanic||night||marine||medic){
    const edge=mechanic?cloth(k.Yoke):night?cloth(0x967e9f):marine?gasket:tone(outer,.72);
    for(const s of sides)stitch(s*(mechanic?.56:.8),h+19,medic?225:307,night?1.41:marine?2.4:1.92,edge,thread);
  }
  if(k.original||k.id==='OP01'||k.id==='OP09'||snow){
    stitch(.58*side,h+21,306,1.41,tone(outer,.74),thread);
  }
}

function arm(k,side,tier){
  const g=new Batch(false,tier,true);
  cuff(g,k);
  fabric(g,k,side);
  if(side<0&&k.watch)analog(g,k);
  if(side<0&&k.terminal)terminal(g,k);
  if(k.bracer)bracer(g,k);
  const geometry=g.bake();
  geometry.name=k.id+(side<0?' | L':' | R')+' sleeve';
  geometry.userData={kit:k.id,side,watch:side<0?k.watch:null,terminal:side<0?k.terminal:null,bracer:k.bracer};
  // Keep all equipment at its real wrist distance. Only the continuation
  // beyond the elbow is stretched to avoid a cut-off arm near a wider lens.
  const p=geometry.attributes.position,tail=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++)tail[3*i+1]=Math.max(0,p.getY(i)-.23);
  return wristShapes(geometry,tail);
}

export function leaseSleeves(mat,k){
  return viewGeometry(mat,'sleeves/'+k.id,tier=>sides.map(s=>arm(k,s,tier)));
}
