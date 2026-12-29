// CH01 · 砾岩 · 雨林追踪. Left and right are the wearer's, not screen sides.
import {frame,armFrame,choose,steps,clamp,mix,lerp,profile,shade,ease,pi,tau,D,sin,cos,abs,max,min,
  tape,carrier,cushion,buckle,harness,chestWrap,fastener} from './OP09-12-parts.js';

const greens=[0x6c7136,0x56552c,0x76763c,0x464d2b,0x777336,0x5e6433,0x8d873f];
const olive=0x505135,rim=0x786f47,khaki=0xa48a60,dusk=0x39362b,web=0x746646;
function seedRandom(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
}

// Each leaf is a folded cloth patch, with two alternating notches and a
// lighter vein. The surface callback keeps its root on the scrim.
function leaf(f,c,surface,seed){
  const stepsV=choose(f,5,3,2),stepsU=f.d?2:1;
  f.patch(c,stepsU,stepsV,(u,v)=>{
    const a=u*2-1;
    const w=(.055+sin(pi*powTip(v))*.94)*(.9+.11*cos(17*v+seed+a));
    const fold=(1-abs(a))*3.5+cos(v*9+seed)*1.3;
    const p=surface(a*w,v,fold);
    return [...p,.73+.23*v+.23*(1-abs(a))+.09*a+.055*sin(16*v+a*seed)];
  },{mat:'fabric',double:true});
}
function powTip(t){return t*(1+.42*(1-t))}

function head(k,rand){
  const f=frame(k,'Head');
  k.part('net-helmet');
  const dome=(a,v,r=0)=>{
    const t=(.996-v)*pi/2,x=sin(a),z=cos(a);
    const y=1720+27*z+9*cos(2*a);
    return [x*((118+r)*sin(t)),y+(1854-y)*cos(t)+r*cos(t),6+z*(129+r)*sin(t)];
  };
  const n=choose(f,40,26,14),height=choose(f,10,7,4);
  f.patch(0x3e4029,n,height,(u,v)=>[...dome(u*tau,v),.8+.14*sin(u*72)*cos(v*14)+.13*v],{mat:'fabric',wrap:true,double:true});
  f.patch(0x353328,n,2,(u,v)=>[...dome(u*tau,v*.05-.013,3*sin(v*pi)),.65+.44*v],{wrap:true});
  if(f.d){
    // The black padded liner joins the shell to the brow and ear pad seats.
    f.patch(0x24221f,n,3,(u,v)=>[...dome(u*tau,.009+v*.05,-38*v),.46+.28*v],{wrap:true,double:true,mat:'fabric'});
  }
  if(f.d)f.tube(rim,steps(n-1,(_,i)=>dome(i/n*tau,0,1)),2.7,{closed:true,n:5});
  // Interlaced bias net. A strip instead of a round cord keeps tessellation low.
  if(f.d)for(const s of [-1,1]){
    const count=choose(f,24,16,8);
    for(let j=0;j<count;j++){
      const a0=(j+.28*rand())*tau/count;
      f.patch(j%4===0?0x857d4a:0x958a50,1,choose(f,15,9,5),(u,v)=>{
        const a=a0+s*v*1.46+sin(v*16+a0*4)*.016;
        const p=dome(a+(u-.5)*(.022+.012*v),.91*v+.028,2.5+.8*sin(v*22+j));
        return [...p,.75+.21*cos(a*11+v*14)];
      },{mat:'fabric',double:true});
    }
    for(const a of [.51,1.32,2.43]){
      f.patch(0x777043,1,3,(u,v)=>dome(s*(a+.16*(u-.5)),v*.132-.017,3.5),{mat:'fabric',double:true});
    }
  }
  k.part('helmet-leaf-tabs');
  for(const [row,count] of [[0,choose(f,19,13,7)],[1,choose(f,23,16,8)],[2,choose(f,15,8,0)]]){
    for(let i=0;i<count;i++){
      const a0=(i+rand()*.8)*tau/count,slant=(rand()-.5)*.37;
      const start=.73-row*.236+.12*rand(),len=.22+rand()*.13,w=.12+.09*rand();
      const col=greens[Math.floor(rand()*greens.length)];
      const lip=cos(a0)>.67?.047:-.15;
      leaf(f,col,(x,t,h)=>{
        if(!t&&f.d<2){
          const root=dome(tau*Math.round(a0*n/tau)/n,Math.round(start*height)/height);
          root[0]+=x*5;
          return root;
        }
        const a=a0+x*w+slant*t;
        const v=mix(start,max(lip,start-len),t);
        const p=dome(a,v,-1+ease(t/.31)*(6+h+t*(4+row*2)));
        if(row===2&&cos(a)<.67)p[1]-=t*t*14;
        return p;
      },i);
    }
  }

  // Communications earcups, chin yoke, half-mask and independent boom.
  k.part('green-vent-mask');
  const mask=(a,v,dr=0)=>{
    const x=sin(a),z=cos(a);
    const y=mix(1604+22*x*x,1681-12*abs(x)+3*cos(7*a),v);
    return [(66+11*v+dr+4.8*ease((abs(x)-.41)/.31)*sin(v*pi))*x,y,22+z*(82+25*v+dr)+(11-16*ease((abs(x)-.33)/.42))*sin(v*pi)];
  };
  const cap=1.22;
  f.patch(0x686a3e,choose(f,22,16,8),choose(f,7,4,3),(u,v)=>[...mask((u*2-1)*cap,v),.83+.15*cos(4*u)+.07*v],{mat:'fabric',double:true});
  if(f.d){
    for(const v of [0,1])f.tube(v?0x908754:0x373526,steps(18,u=>mask((u*2-1)*cap,v,1.3)),2.5,{n:5});
    for(const s of [-1,1])for(let i=0;i<3;i++)for(let j=0;j<4-i;j++){
      const a=s*(.18+i*.222),v=.26+j*.15+i*.05;
      f.rod(0x292821,mask(a,v,-1.6),mask(a,v,.6),3.4,{n:7});
    }
  }
  for(const s of [-1,1]){
    const side=f.sub([s*84,1697,-11],[0,s*pi/2,0]);
    side.ell(0x262628,[1,-2,0],[78,94,38],{n:12});
    if(f.d)side.box(0x353429,[0,40,9],[42,49,16],{r:6});
    side.box(olive,[0,1,16],[67,81,20],{r:9});
    f.rod(dusk,mask(s*cap,.63,-1.4),[s*83,1677,11],5.8,{n:6,mat:'fabric'});
    if(!f.d)continue;
    side.box(0x626045,[0,3,27],[58,61,9],{r:4});
    for(const y of [-17,-5,7])side.box(0x39372b,[0,y,32],[37,4,3],{r:0});
    const route=[[s*84,1728,36],[s*77,1685,48],[s*64,1637,40],[s*47,1615,49],[s*27,1599,63],[0,1598,66]];
    tape(f,web,route,13,[.3,0,1],{edge:0x3e3b2b});
    f.tube(0x464332,[[s*74,1666,40],[s*68,1647,34],[s*86,1672,1]],4);
  }
  f.tube(0x302f31,[[97,1677,13],[104,1665,31],[99,1652,60],[82,1642,99],[57,1636,128],[32,1635,141]],3.9,{n:7,segments:12});
  f.ell(0x2b2928,[31,1634,140],[34,24,21],{n:10,mat:'fabric'});
}

function mantle(k,rand){
  for(const s of [-1,1]){
    const tag=s>0?'.L':'.R';
    const skin=(x,y,z)=>{
      const a=abs(x),v=ease((a-109)/106);
      const w=ease(((a-193)*.65+(1461-y)*.32+47)/115);
      return {Chest:1-v,['Clavicle'+tag]:v*(1-w),['UpperArm'+tag]:w*v};
    };
    const f=frame(k,skin);
    const rows=[[0,82,1572,101,15,85],[.22,149,1567,117,14,96],[.48,223,1532,112,30,100],
      [.73,288,1483,107,43,102],[1,348,1427,104,63,82]];
    const drape=(u,v,h=0)=>{
      // The right collar is cut back from the stitched upper-sleeve patch.
      // This allows the arm to cross forward for the bandage and hook punch.
      const opening=s<0&&u>.5?.28+.72*ease((v-.23)/.37):1;
      const a=(u-.5)*3.3*opening,z=cos(a);
      const [x,y,w,rx,ry]=profile(rows,v);
      const fray=v*(4*sin(20*a+s)+3*sin(31*a+2)+1.6*sin(8*a+v*6));
      const extra=h+fray;
      const rightClearance=s<0?ease((u-.67)/.3)*ease((v-.25)/.48):0;
      return [s*(x-(1-z)*rx+extra*.51),y-(1-z)*ry+extra*z*.95,
        -10+sin(a)*(w+extra)+6*sin(pi*v)-22*rightClearance];
    };
    k.part('cape-base'+tag);
    const cols=choose(f,23,13,8),rowsV=choose(f,8,5,3);
    f.patch(0x41432b,cols,rowsV,(u,v)=>[...drape(u,v),.8+.21*sin(24*u+v*11)],{double:true,mat:'fabric'});
    k.part('cape-net'+tag);
    if(f.d===2){
      for(const u of [.01,.075,.17,.86,.915,.975]){
        const end=1.00+rand()*.13;
        for(const a of [u-.009,u+.009]){
          const warp=steps(8,t=>drape(a+.007*sin(t*9),.09+t*end,4+7*t));
          for(let j=1;j<warp.length;j++)f.rod(0x82783c,warp[j-1],warp[j],1.45,{mat:'fabric',n:4,open:true});
        }
        for(let j=1;j<=7;j++){
          const t=j/8,a=u+.007*sin(t*9);
          f.rod(0x837d45,drape(a-.009,.09+t*end,4+7*t),drape(a+.009,.09+t*end,4+7*t),1,{n:4,open:true});
        }
      }
    }
    k.part('cape-leaves'+tag);
    const count=choose(f,14,9,5);
    for(let row=0;row<(f.d?3:2);row++)for(let j=0;j<count;j++){
      const origin=(j+rand()*.6+.12)/count;
      const start=.045+.246*row+.19*rand(),len=.13+.22*rand();
      const w=.033+rand()*.037,slant=(rand()-.5)*.16;
      const col=greens[Math.floor(rand()*greens.length)];
      leaf(f,col,(x,t,h)=>{
        // Snap low-LOD roots to real scrim vertices. A coarser, flatter
        // shoulder must never leave disconnected tabs above the sleeve.
        if(!t&&f.d<2){
          const root=drape(Math.round(origin*cols)/cols,Math.round(start*rowsV)/rowsV);
          root[0]+=x*4;
          return root;
        }
        const a=origin+w*x+slant*t;
        const p=drape(a,start+len*t,-3+ease(t/.23)*(7+(2-row)*3+h*1.2+6*t));
        const lift=11*t*t;
        p[1]-=lift;p[0]+=s*lift*.57;p[2]+=(a-.5)*lift*1.6;return p;
      },j+s);
    }
  }
  const arm=armFrame(k,1);
  const patch=arm.sub([70,-183,44],[0,55*D,0]);
  k.part('CH01-double-orange-stripe');
  patch.box(0x34322a,[0,0,1],[68,54,8],{r:3,mat:'fabric'});
  for(const x of [-11,11])patch.box(0xe68433,[x,0,6],[13,48,3],{rot:[0,0,-.38],r:0,mat:'fabric'});
}

function flapBag(f,body,trim,w,h,d){
  if(!f.d){f.box(body,[0,0,0],[w,h,d]);return;}
  cushion(f,body,[w,h,d],{n:choose(f,14,10,8),fold:.5});
  const g=f.sub([0,h*.261,d*.48]);
  cushion(g,trim,[w*.99,h*.51,15],{n:choose(f,12,8,6),fold:.44,edge:shade(trim,1.4),r:1.05});
  g.box(shade(trim,.8),[0,-h*.367,9],[w*.28,h*.46,5],{mat:'fabric',r:1});
  buckle(g.sub([0,-h*.27,12]),0x97866a,w*.31,h*.12,2);
}

function loadout(k){
  const f=frame(k,'Chest');
  k.part('olive-chest-panel');
  chestWrap(k,web,khaki,[1209,1257],126);
  harness(k,web,0x998256,{clips:false,width:37});
  const {surface}=carrier(k,0x40472f,[[1151,127,140],[1191,141,133],[1298,142,126],[1348,132,137],
    [1381,123,136],[1465,98,107]],{trim:rim,curve:.00118});
  if(f.d)for(const [i,w] of [213,210,189,159].entries()){
    f.patch(0x575839,8,2,(u,v)=>surface((u-.5)*w,1323+i*29+v*23,3),{double:true,mat:'fabric'});
  }
  k.part('cross-harness');
  for(const s of [-1,1]){
    const route=[[s*132,1267,111],[s*82,1320,125],[s*31,1375,143],[0,1406,136],[-s*55,1461,116],[-s*101,1517,68]]
      .map(([x,y,z])=>[x,y,z+s*3.3]);
    tape(f,khaki,route,33,[.72,.69*s,0],{edge:0xb79e71});
    const clip=f.sub([s*30,1374,141.1+s*3.3],[0,0,s*.76]);
    buckle(clip,0x8c7656,41,32,3.4);
    if(f.d===2)clip.box(rim,[0,-26,0],[36,8,5],{mat:'fabric',r:1});
  }
  k.part('triple-sand-flaps');
  for(let i=-1;i<=1;i++){
    flapBag(f.sub([i*81,1239,144-i*i*14],[0,.16*i,-i*.018]),0x857052,0xa18a65,79,148,62);
  }
  k.part('radio-L');
  const r=f.sub([98,1408,126],[-.08,.12,-.09]);
  r.box(0x262629,[0,4,2],[49,112,34],{r:5});
  r.rod(0x2a2827,[13,53,1],[13,152,1],5,{n:8});
  r.box(0x4e4d2e,[0,-2,19],[51,77,11],{r:4,mat:'fabric'});
  if(f.d){
    r.rod(0x4b4739,[13,138,1],[13,154,1],7,{n:8});
    for(let i=-1;i<=1;i++)r.box(0x807747,[0,i*20,26],[45,8,2],{r:0,rot:[0,0,.18*cos(i*3)],mat:'fabric'});
    r.box(0x302e24,[0,-46,3],[52,9,39],{r:2});
  }
  const h=frame(k,'Hips');
  k.part('utility-belt-pouches');
  for(const s of [-1,1]){
    flapBag(h.sub([s*104,1061,116],[0,s*.56,s*.044]),olive,0x65613d,83,93,49);
    flapBag(h.sub([s*166,1067,-17],[0,s*1.68,0]),0x555135,0x68613c,87,107,52);
    if(f.d)h.box(0x49452e,[s*94,1061,-134],[73,80,56],{mat:'fabric',r:9,rot:[0,s*.23,0]});
  }
  flapBag(h.sub([0,1061,-146],[0,pi,0]),olive,0x6a6944,139,102,63);
}

function back(k){
  // Mount_Back is a child of Chest. Keep the roll and both buckles on that
  // anchor so the webbing cannot drift away during the shoulder reach.
  k.part('leaf-pack');
  const f=frame(k,'Mount_Back',[0,1322,-187],[0,pi,0]);
  cushion(f,olive,[282,361,151],{power:.43,edge:rim,fold:2});
  cushion(f.sub([0,-5,56]),0x515137,[272,245,66],{power:.42,edge:0x736b46,fold:1.4});
  cushion(f.sub([0,38,95]),0x5e5c39,[279,105,18],{edge:0x91835a,fold:1});
  k.part('pack-rain-roll');
  f.rod(0xa39f77,[-140,128,73],[140,128,73],39,{n:23,mat:'fabric'});
  cushion(f.sub([0,172,61]),0x696545,[288,75,104],{edge:0x978a61,fold:1.3});
  if(f.d===2)for(const s of [-1,1]){
    const p=steps(34,t=>[s*(141+2*t),128+(35-26*t)*sin(13*t),73+(35-26*t)*cos(13*t)]);
    f.tube(0x6f694c,p,2.7,{mat:'fabric',n:4});
  }
  k.part('pack-strap');
  for(const s of [-1,1]){
    const route=[[-165,60],[-125,81],[-60,89],[14,108],[60,108],[108,113],[144,113],[182,116],[207,102]]
      .map(([y,z])=>[s*76,y,z]);
    tape(f,0x665838,route,28,[1,0,0],{edge:0x9a8159});
    if(f.d){
      fastener(f.sub([s*76,62,112]),0x6b5940,35,44,0x9b8a66);
      buckle(f.sub([s*76,5,109]),0x988869,33,23,2.2);
      f.box(web,[s*76,-47,94],[30,77,6],{mat:'fabric',r:1});
    }
  }
  // Local +X of the rear-facing frame is the wearer's RIGHT.
  k.part('mug-R');
  const cup=f.sub([136,-89,51],[.15,.07,-.34]);
  cup.rod(0x8b8581,[0,-37,0],[0,38,0],31,{n:20,mat:'metal'});
  cup.rod(0x353234,[0,38,0],[0,40,0],29,{n:20});
  if(f.d){
    cup.tube(0xb8aea5,steps(17,(_,i)=>[31*sin(i*tau/18),39,31*cos(i*tau/18)]),2.8,{closed:true,n:5,mat:'metal'});
    cup.tube(0x969392,[[-28,-16,0],[-48,-11,0],[-49,34,0],[-30,36,0]],3.6,{mat:'metal',segments:8});
    f.tube(0x999694,[[105,15,57],[125,34,57],[149,0,57],[133,-38,57],[113,-64,60],[103,-32,62]],3.6,{closed:true,mat:'metal',segments:12});
    f.box(web,[121,9,54],[41,18,23],{mat:'fabric',r:2});
  }
}

function rope(k){
  k.part('rope-R');
  const f=frame(k,'Mount_Thigh.R',[-153,893,98],[.05,-.55,-.144]);
  const count=choose(f,5,3,2);
  for(let i=0;i<count;i++){
    const n=choose(f,24,16,12);
    const loop=steps(n-1,(_,j)=>{
      const a=j*tau/n;
      const y=(131-i*6)*cos(a);
      return [(26+4*cos(a*2)-i*2.1)*sin(a)+6*cos(3*a+i)+i*4-7,y,11+i*6+6*sin(3*a+i)];
    });
    f.tube(i%2?0x485232:0x636437,loop,6.1,{n:choose(f,7,5,4),closed:true,mat:'fabric',segments:n+5});
  }
  if(f.d)for(let j=-1;j<=1;j++){
    f.tube(0x958259,steps(11,(_,i)=>[34*sin(i*tau/12),j*7,23+23*cos(i*tau/12)]),4,{n:5,mat:'fabric',closed:true,segments:14});
  }
  f.tube(web,[[-16,112,11],[-12,142,2],[3,144,-3],[13,119,9]],6,{mat:'fabric',segments:7});
  const seam=frame(k,(x,y)=>{const h=ease((y-990)/64);return {Hips:h,'Thigh.R':1-h}});
  tape(seam,web,[f.at([0,110,11]),f.at([0,137,0]),[-133,1062,110],[-124,1088,100]],25,[.79,0,.55],{edge:khaki});
  k.part('hip-pouch-L');
  flapBag(frame(k,'Mount_Thigh.L',[174,944,72],[0,.8,.1]),olive,0x676443,93,104,48);
}

export default function build(k){
  const rand=seedRandom(914735);
  head(k,rand);mantle(k,rand);loadout(k);back(k);rope(k);
}
