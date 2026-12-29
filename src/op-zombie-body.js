import {Tailor} from './op-rig.js';
import {TAU,PI,HALF,cloth,rubber,iron,surface,lit,tone,smooth} from './op-geometry.js';

const sides=[-1,1],front=[0,PI,0];
const flesh=hex=>surface(hex,.73,.015,19),shell=hex=>surface(hex,.53,.11,20);
const skin=[0x868775,0x58676b,0x6f6957].map(flesh);
const bark=[0x59422b,0x323944,0x443d35].map(shell);
const sore=[0xc97a32,0x269987,0xae472e].map(shell);
const light=[0xd98218,0x3fcc99,0xed5e2f].map(lit);
const fouled=hex=>surface(hex,.88,.015,21);
const cloths=[0x986439,0x354755,0x5d4139].map(fouled);
const trousers=[0x4d5348,0x31383f,0x383b37].map(fouled);
const dark=surface(0x181a1d,.93,.06),mouth=surface(0x261a1d,.7,.02);
const ivory=surface(0xbbaa82,.65,.04),rust=iron(0x574c3f),soot=flesh(0x41443e);
const web=cloth(0x343935),rub=rubber(0x25292a),pocket=cloth(0x585748),metal=iron(0x5d6160);
const yellow=fouled(0xb29958),reflective=surface(0xbcb8a3,.39,.32,21);

// A spore has a dark keratin socket, a separate surface and a hot central spot.
// Sockets are selectively retained in the long-distance silhouette.
function node(g,v,x,y,z,r,dir=[0,0,-1]){
  const [a,b,c]=dir;
  if(g.detail>1)g.ball(x,y,z,r*1.29,r*1.25,r*1.06,bark[v],10,6);
  g.ball(x+r*a*.36,y+r*b*.36,z+r*c*.36,r,r*.92,r,sore[v],9,6);
  g.ball(x+r*a*1.05,y+r*b*1.05,z+r*c*1.05,r*.47,r*.41,r*.47,light[v],8,5);
  if(g.detail>1&&r>=21){
    for(let j=0;j<3;j++){
      const t=j*2.1+x*.143,k=r*(.19+j*.04);
      g.ball(x+r*(Math.sin(t)*.9+a*.53),y+r*(Math.cos(t)*.81+b*.58),z+r*(c*.74+.18*Math.sin(t)),
        k,k*.97,k*1.2,j===1?bark[v]:sore[v],6,4);
    }
  }
}
function horn(g,v,from,to,size){
  const mid=from.map((x,i)=>x+(to[i]-x)*.63);
  if(g.detail<2)g.tube(from,to,size,bark[v],6,1.2);
  else{
    mid[1]+=size*.47;mid[2]+=size*.31;
    g.tube(from,mid,size,bark[v],7,size*.5);
    g.tube(mid,to,size*.55,tone(bark[v],1.25),6,1.18);
    if(g.detail>2)g.hose([from,[mid[0],mid[1],mid[2]-size*.37],to],[size*.22,size*.155,.5],sore[v],5);
  }
}
function fray(g,x,y,z,width,drop,m){
  if(!g.detail)return;
  for(let j=0;j<6;j++){
    const z1=z+Math.sin(j*1.74)*7;
    const xc=x+width*(j/5-.5),len=drop*(.44+.59*Math.abs(Math.sin(j*1.13)));
    g.hose([[xc,y+12,z1+7],[xc+3,y-len*.38,z1],[xc+Math.cos(j*2.16)*9,y-len,z1+5]],
      [width*.121,width*.094,width*.018],j%3===1?tone(m,.73):m,6);
  }
}
function infectedLegWeights(j,y){
  if(y>.923)return [j,0,.86*smooth((y-.923)/.099)];
  if(y<.22)return [j+1,j+2,1-smooth((y-.12)/.10)];
  return [j,j+1,1-smooth((y-.465)/.162)];
}
function thigh(g,v,s){
  const bulk=v===2,slim=v===1,c=trousers[v],r=bulk?92:slim?75:85;
  // One continuous under-shell through the knee; hard accessories keep their original bones.
  const j=g.joint,calf=bulk?77:slim?58:65;
  g.skinRegion('infectedLeg'+(s<0?'L':'R'),(x,y,z)=>infectedLegWeights(j,y),soft=>soft.loft([
    [-842,0,0,calf*.61,calf*.65],[-801,0,2,calf*.74,calf*.79],[-778,0,0,calf*.78,calf*.82],
    [-723,0,10,calf*.76,calf*.87],[-651,0,12,calf*.94,calf*1.14],[-586,0,9,calf*1.02,calf*1.13],
    [-520,0,6,calf*.94,calf*1.05],[-487,0,0,calf,calf],[-461,0,0,calf*.99,calf*.98],
    [-445,0,0,Math.max(calf*.96,r*.77),Math.max(calf*.96,r*.80)],[-429,0,0,r*.78,r*.87],
    [-368,0,5,r*.88,r*.95],[-302,0,5,r*.9,r*1.08,.86],[-263,0,3,r*.85,r*1.01,.71],
    [-228,0,7,r*.94,r*1.1],[-149,0,4,r*1.05,r*1.24],[-63,0,0,r*1.13,r*1.35],[28,0,3,r*1.08,r*1.21]
  ],c,g.detail>1?14:10,.91,2.7));
  if(!g.detail)return;
  if(!slim){
    g.box(s*(r-7),-189,2,45,145,123,bulk?web:pocket,0,[.19,s*.05,s*.08]);
    g.box(s*(r+14),-147,11,17,56,132,c,0,[.19,s*.05,s*.08]);
    g.box(s*(r+22),-166,0,8,29,17,rub);
  }
  if(s===-1||slim){
    g.ball(0,-346,-r*.84,55,58,17,skin[v],8,5,[0,0,s*.24]);
    for(let j=0;j<3;j++){
      const p=-367+j*27;
      g.tube([-52,p,-r*.91],[46,p+20,-r*.94],7,c,5,3);
    }
    node(g,v,s*42,-326,-r*.79,15);
  }
  if(g.detail>1){
    g.hose([[s*r,-53,-62],[s*(r*.85),-176,-62],[s*(r*.77),-254,-61],[s*(r*.7),-366,-56]],3.4,web,5);
    g.seam([[s*(r*.65),-124,-78],[s*(r*.68),-365,-62]],pocket,.9,7);
    if(bulk)g.loft([[-337,1,3,88,97],[-328,1,3,93,99],[-283,1,3,91,101],[-272,1,3,83,94]],rub,10,.92);
  }
}
function shank(g,v,s){
  const bulk=v===2,runner=v===1,r=bulk?77:runner?58:65,exposed=runner||(!bulk&&s<0);
  const m=exposed?skin[v]:trousers[v];
  // Exposed infected tissue is a thin colour/material overlay on the continuous leg.
  if(exposed)g.skinRegion('infectedCalfSurface'+(s<0?'L':'R'),(x,y,z)=>infectedLegWeights(g.joint-1,y),soft=>soft.loft([
    [-397,0,0,r*.61+3,r*.65+3],[-356,0,2,r*.74+3,r*.79+3],[-333,0,0,r*.78+3,r*.82+3,.71],
    [-278,0,10,r*.76+3,r*.87+3],[-206,0,12,r*.94+3,r*1.14+3],[-141,0,9,r*1.02+3,r*1.13+3],
    [-75,0,6,r*.94+3,r*1.05+3],[-13,0,0,r*1.04+3,r*1.01+3],[20,0,0,r*.96+3,r*.91+3]
  ],m,10,.91,2));
  g.ball(0,-9,-46,r*.86,r*1.06,r*.45,bulk?bark[v]:m,8,5);
  if(!g.detail)return;
  if(exposed){
    g.loft([[-112,0,4,r+1,r+4],[-81,0,3,r+6,r+7],[-21,0,5,r+7,r+15],[26,0,5,r+5,r+10]],trousers[v],10,.9,7);
    fray(g,0,-84,-r*.93,87,69,trousers[v]);
    g.hose([[s*21,-85,-57],[s*31,-181,-51],[s*18,-299,-36],[0,-369,-28]],4.9,bark[v],5);
    g.hose([[s*48,-128,-32],[s*57,-209,-19],[s*31,-251,-21]],5,soot,5);
    node(g,v,s*45,-179,-43,12);
  }else if(bulk){
    g.box(0,-68,-72,111,179,32,bark[v],6,[.17,.06,s*.09]);
    for(let j=0;j<3;j++)g.box(0,-56-j*29,-92,95-j*8,17,12,rub,0,[.1,.02,s*.13]);
    horn(g,v,[s*41,-49,-66],[s*109,-14,-119],22);
  }else{
    for(let k=0;k<2;k++)g.cyl('y',0,-273+35*k,9,63,19,k?reflective:yellow,10);
  }
}
function foot(g,v,s){
  const runner=v===1,bulk=v===2;
  const w=bulk?71:runner?52:58;
  const m=runner?skin[v]:rub;
  g.loft([
    [-111,s*4,-49,w*.95,124,.52],[-95,s*4,-57,w,135],[-83,s*4,-57,w,137],
    [-65,s*4,-55,w,135],[-43,s*2,-51,w*.97,117],[-16,0,-17,w*.85,84],
    [36,0,4,w*.92,65],[78,0,4,w*.98,67],[106,0,5,w*.9,63]
  ],m,g.detail>1?12:8,.72,2.55);
  if(!g.detail)return;
  if(runner){
    for(let j=-2;j<=2;j++){
      const x=j*20,sz=12-j*s*1.15;
      g.ball(x,-87,-181,sz,18,29,skin[v],7,5);
      g.tube([x,-73,-190],[x*1.2,-97,-219+Math.abs(j)*5],sz*.86,bark[v],5,1);
      g.hose([[x*.55,9,-64],[x*.87,-27,-104],[x,-47,-156],[x,-72,-185]],[4,4.5,4,3],soot,5);
    }
  }else{
    g.loft([[-111,0,-52,w,137],[-96,0,-52,w+3,141],[-78,0,-52,w+2,135]],dark,10,.61);
    g.ball(0,-64,-129,w*.98,37,66,bulk?rust:pocket,8,5);
    if(g.detail>1)for(let j=0;j<4;j++){
      g.tube([-37,-23+j*22,-90+j*9],[37,-9+j*22,-90+j*9],3,web,4);
      g.tube([37,-23+j*22,-90+j*9],[-37,-9+j*22,-90+j*9],3,web,4);
    }
  }
}
function pelvis(g,v){
  const n=v===2?1.1:v===1?.91:1;
  g.loft([[-142,0,8,97*n,82],[-119,0,7,155*n,108],[-64,0,4,173*n,119],[-8,0,0,167*n,117],[52,0,0,155*n,99]],
    trousers[v],10,.74,4);
  if(g.detail){
    g.loft([[-5,0,5,173*n,126],[4,0,3,179*n,128],[49,0,4,169*n,119]],web,11,.83);
    g.box(0,21,-126,63,39,14,rust,0,[0,0,.14]);
    g.box(-148*n,-16,-28,57,127,95,web,0,[.07,.12,.19]);
    if(v===2)for(const s of sides)g.box(s*91,-3,-121,65,104,49,cloths[v],0,[.07,s*.23,.08]);
  }
}
function spine(g,v){
  const big=v===2,runner=v===1,worker=v===0;
  const chest=big?232:runner?174:185,waist=big?183:runner?121:137;
  const body=worker?cloths[v]:skin[v];
  // Lower rings reach into the existing pelvis; those rings use the same hip weight.
  // The single connected surface then fades across the articulated waist.
  const j=g.joint,pelvisScale=big?1.1:runner?.91:1;
  g.skinRegion('infectedTorso',(x,y,z)=>[0,j,smooth((y-.995)/.225)],soft=>soft.loft([
    [-146,0,8,122*pelvisScale,85,.62],[-113,0,5,157*pelvisScale,105],[-78,0,3,155*pelvisScale,103],
    [-36,0,-1,waist+10,109,.64],[12,0,4,waist+15,111],[86,0,4,waist-2,104],
    [141,0,7,waist,106],[219,0,10,chest-31,125],[274,0,13,chest-11,big?158:137],
    [336,0,14,chest,big?166:141],[394,0,14,chest+13,big?164:136],[432,0,14,chest+8,114],
    [458,0,10,chest-26,103],[488,0,0,104,81],[518,0,-23,70,69]
  ],body,g.detail>1?15:10,.87,3.3));
  g.loft([[424,0,11,90,79],[471,0,-14,82,81],[517,0,-35,63,69],[576,0,-57,55,66]],
    skin[v],10,.97,2);
  if(worker){
    // Torn high-visibility jacket, remnants of a respirator and a radio cable.
    for(const s of sides){
      g.hose([[s*83,112,-94],[s*91,216,-110],[s*106,325,-116],[s*120,424,-80],[s*123,453,17],[s*91,364,122]],
        19,yellow,6);
      if(g.detail)g.hose([[s*83,112,-111],[s*92,216,-126],[s*109,328,-134],[s*120,426,-96],[s*121,467,21],[s*93,377,137]],
        8,reflective,5);
    }
    g.hose([[0,28,-103],[18,144,-112],[-19,242,-124],[-13,349,-130],[5,456,-88]],12,web,6);
    if(g.detail){
      g.box(89,283,-126,103,83,42,cloths[v],4,[.1,-.28,.04]);
      g.box(88,306,-149,76,31,7,web,0,[.1,-.28,.04]);
      g.label(88,306,-155,57,17,37,reflective,[0,PI-.28,.04]);
      g.hose([[114,428,54],[168,395,8],[172,289,-87],[104,202,-116],[83,134,-137]],6,dark,5);
      g.box(85,128,-147,45,67,29,web,3,[.22,.09,.33]);
      fray(g,-44,78,-113,115,96,cloths[v]);
      fray(g,111,68,-89,97,67,cloths[v]);
      g.loft([[403,0,-15,123,113,.66],[445,0,-24,125,123],[461,0,-29,109,106],[476,0,-22,88,94]],
        web,13,.83,4.5);
      g.loft([[71,0,2,145,116],[86,0,2,154,125],[101,0,2,150,126]],yellow,12,.85,2.7);
      g.hose([[20,432,-139],[56,405,-117],[119,409,-98],[158,441,-42]],5,web,6);
      g.box(-66,216,-103,89,55,34,web,3,[.12,.32,.043]);
      g.box(-66,228,-122,85,24,15,pocket,3,[.12,.32,.043]);
      g.box(-66,218,-130,17,20,8,dark);
      for(let j=0;j<4;j++)g.box(4+j*3,276-j*47,-135+j*4,14,11,7,rust,0,[0,0,.18]);
    }
    node(g,v,-88,341,-107,43);
    if(g.detail){
      node(g,v,-53,369,-107,34);node(g,v,-51,310,-125,21);
      node(g,v,-121,366,-88,26);
    }
  }else{
    for(const s of sides){
      g.ball(s*chest*.44,352,big?-93:-78,chest*.52,87,big?85:69,skin[v],10,6,[0,-s*.18,s*.11]);
      if(g.detail){
        for(let i=0;i<(big?3:5);i++){
          const y=282-i*34;
          g.hose([[s*22,y,-117],[s*71,y+6,-109],[s*125,y+24,-84],[s*(chest-24),y+53,-33]],
            [8,12,13,7],bark[v],6);
        }
        g.hose([[s*147,425,-64],[s*118,406,-103],[s*72,393,-131],[s*26,354,-141],[0,296,-141]],
          [5,9,6,8,5],sore[v],6);
      }
    }
    const magnitude=big?1.34:1;
    g.hose([[0,149,-106],[-13,238,-111],[11,319,-147],[0,375,-129],[14,443,-97]],
      12,bark[v],7);
    node(g,v,0,308,big?-158:-132,29*magnitude);
    node(g,v,-28,357,big?-157:-130,17*magnitude);
  }
  if(big){
    for(const s of sides){
      g.under([s*123,312,-125],[.1,-s*.3,s*.16],p=>{
        p.box(0,0,0,136,177,55,bark[v],g.detail?8:0);
        for(let j=0;j<4;j++)p.box(0,63-j*39,-28,129-j*6,22,24,j===1?cloths[v]:rust,0,[.21,0,-s*.08]);
        if(g.detail)p.box(0,43,-41,73,5,6,light[v]);
      });
    }
    g.box(0,253,138,293,337,90,web,g.detail?10:0);
    if(g.detail){
      for(const s of sides){
        g.hose([[s*125,216,-150],[s*139,341,-167],[s*142,447,-121],[s*138,483,-23],[s*145,451,108],[s*138,315,165]],
          22,web,8);
        g.box(s*145,392,-153,53,76,35,rub,5,[.11,-s*.24,s*.11]);
        g.box(s*145,389,-171,35,44,11,rust,3);
        g.box(s*145,389,-179,23,21,8,metal);
        g.box(s*122,96,-111,121,83,54,bark[v],6,[.16,-s*.43,0]);
        g.box(s*122,88,-142,70,19,15,web,2);
      }
      g.box(0,233,-158,143,31,22,rub,3);
      g.box(0,236,-171,54,28,15,rust,3);
      g.box(0,238,-183,27,13,7,metal);
    }
    for(let j=-2;j<=2;j++){
      const y=421-Math.abs(j)*22;
      horn(g,v,[j*62,y,133],[j*99,y+130-Math.abs(j)*18,217],43);
    }
    if(g.detail>1){
      g.loft([[72,0,9,183,128],[102,0,7,192,137],[157,0,7,193,145],[172,0,6,187,134]],cloths[v],13,.79);
      fray(g,-93,95,-118,143,89,cloths[v]);
      for(let i=-1;i<=1;i++)node(g,v,64*i,343-Math.abs(i)*52,185,21);
    }
  }else if(runner){
    g.hose([[-151,410,-56],[-112,446,-83],[-39,458,-96],[35,439,-98],[121,361,-117],[147,253,-61]],24,cloths[v],7);
    if(g.detail){
      g.ball(-46,417,-76,99,61,58,cloths[v],10,6,[.39,.21,.17]);
      g.hose([[-148,434,-80],[-178,419,-24],[-123,393,96],[-22,386,140],[85,294,113]],19,cloths[v],6);
      fray(g,-69,413,-123,135,124,cloths[v]);
      for(let j=0;j<3;j++)g.box(-61+j*12,427,-132,6,31,7,web,0,[.14,0,.16]);
    }
    for(let i=0;i<5;i++){
      const y=452-i*47;
      horn(g,v,[0,y,112],[0,y+79-i*5,247-i*13],24);
      if(g.detail)for(const s of sides)node(g,v,s*53,y-7,127,17,[s*.28,.11,1]);
    }
    if(g.detail>1)for(const s of sides)g.hose([[s*31,478,-72],[s*68,414,-102],[s*75,307,-138],[s*33,263,-122]],3.1,light[v],5);
  }
}

function shoulder(g,v,s,bodyJoint){
  const big=v===2,runner=v===1,r=big?92:runner?57:68;
  const j=g.joint,len=runner?361:big?323:298,lower=big?86:runner?51:56;
  const weights=(x,y,z)=>{
    if(y>1.385)return [j,bodyJoint,.76*smooth((y-1.385)/.112)];
    const wrist=(1132-len)/1000;
    if(y<wrist+.082)return [j+1,j+2,1-smooth((y-wrist+.018)/.10)];
    return [j,j+1,1-smooth((y-1.055)/.154)];
  };
  g.skinRegion('infectedArm'+(s<0?'L':'R'),weights,soft=>soft.loft([
    [-308-len-11,0,0,lower*.69,lower*.69],[-308-len+31,0,0,lower*.73,lower*.73],
    [-308-len*.61,0,5,lower*.86,lower*.88],[-308-len*.44,0,8,lower*1.06,lower],
    [-382,0,6,lower*1.11,lower*1.1],[-331,0,0,lower,lower],[-308,0,0,lower*.88,lower*.93],
    [-285,0,0,r*.74,r*.69],[-221,0,3,r*.84,r*.98],[-159,0,0,r*.95,r],[-84,0,0,r,r],
    [-21,0,0,r*1.13,r*1.11],[26,0,0,r*1.06,r],[56,0,0,r*.61,r*.6]
  ],skin[v],g.detail>1?14:10,.93,2.4));
  // Keep the worker's worn textile upper sleeve on the same smoothly weighted shell.
  if(v===0)g.skinRegion('infectedSleeve'+(s<0?'L':'R'),weights,soft=>soft.loft([
    [-294,0,0,r*.74+3,r*.69+3],[-221,0,3,r*.84+3,r*.98+3],[-159,0,0,r*.95+3,r+3],
    [-84,0,0,r+3,r+3],[-21,0,0,r*1.13+3,r*1.11+3],[26,0,0,r*1.06+3,r+3],[56,0,0,r*.61+3,r*.6+3]
  ],cloths[v],10,.93,2.3));
  if(big){
    const outer=s<0?138:103;
    g.ball(s*23,-15,2,outer,outer,outer,bark[v],9,6);
    for(let i=-1;i<=1;i++){
      const q=i*.76;
      horn(g,v,[s*(outer*.7+14),i*46,-22],[s*(outer*(1.4+.12*i)+45),i*103+43,-57+q*62],outer*.34);
    }
    node(g,v,s*78,-47,-outer*.82,32);
    if(g.detail){
      node(g,v,s*42,38,-outer*.84,22);
      g.loft([[-254,0,0,84,94],[-213,0,0,94,100],[-156,0,0,101,104]],cloths[v],10,.86,5);
    }
  }else if(runner){
    node(g,v,s*58,-51,-34,24,[s*.68,0,-.66]);
    horn(g,v,[s*41,2,24],[s*154,82,96],29);
    if(g.detail){
      horn(g,v,[s*51,-91,28],[s*139,-39,110],24);
      g.hose([[s*41,-32,-23],[s*26,-120,-54],[s*42,-193,-33],[s*38,-275,-18]],5,sore[v],6);
    }
  }else{
    g.cyl('y',0,-157,0,r+2,34,reflective,9);
    g.cyl('y',0,-182,0,r+1,16,yellow,9);
    if(g.detail){
      g.box(s*57,-86,-32,27,76,61,web,0,[.11,-s*.27,-s*.18]);
      fray(g,0,-271,-53,80,96,cloths[v]);
      node(g,v,s*17,-284,-54,18);
    }
  }
}
function forearm(g,v,s){
  const big=v===2,runner=v===1,len=runner?361:big?323:298,r=big?86:runner?51:56;
  // Base forearm is generated in shoulder() as one connected, weighted surface.
  if(big){
    g.loft([[-297,0,0,81,80],[-269,0,0,92,94],[-181,0,0,111,115],[-77,0,0,118,113],
      [-41,0,0,95,85]],bark[v],10,.75,8);
    for(let i=0;i<(g.detail?4:2);i++){
      const y=-72-i*48;
      horn(g,v,[s*73,y,42],[s*(144-i*6),y+76,94],36-i*2);
    }
    if(g.detail)g.hose([[s*61,-66,-83],[s*29,-134,-109],[s*56,-195,-85],[s*39,-274,-73]],8,sore[v],6);
  }else if(g.detail){
    g.hose([[s*21,-24,-42],[s*33,-83,-43],[s*22,-143,-48],[s*19,-210,-32],[s*21,-len,-24]],6,bark[v],6);
    node(g,v,s*38,-124,-26,runner?18:25);
    if(runner){
      horn(g,v,[s*29,-61,31],[s*88,31,107],21);
      g.hose([[s*43,-39,27],[s*51,-159,5],[s*28,-303,-22]],4,light[v],5);
    }else{
      g.cyl('y',0,-217,0,48,42,rub,11);
      g.cyl('y',0,-201,0,51,11,metal,10);
    }
  }
}
function claw(g,v,s){
  const big=v===2,runner=v===1,r=big?69:44,length=big?116:runner?124:85;
  g.loft([[-82,0,-11,r*.88,r*.57],[-64,0,-6,r,r*.67],[-29,0,2,r*.95,r*.64],[1,0,0,r*.77,r*.75],[23,0,0,r*.67,r*.58]],
    big?bark[v]:skin[v],9,.81,2.6);
  if(!g.detail){
    for(let i=-1;i<=1;i++)g.tube([i*r*.64,-67,-9],[i*r*.91,-58-length,-43],big?21:14,bark[v],5,3);
    return;
  }
  for(let i=0;i<4;i++){
    const x=(i-1.5)*r*.495,t=length*(1-Math.abs(i-1.3)*.13),w=big?16:11;
    const tip=[x*1.44,-70-t*.84,-48];
    g.hose([[x,-59,-5],[x*1.22,-85,-6],[x*1.36,-68-t*.55,-16],[x*1.42,-65-t*.74,-31],tip],
      [w+2,w,w*.85,w*.71,w*.57],skin[v],g.detail>1?7:5);
    g.tube(tip,[x*1.34,-70-t*.91,-48-(runner?49:29)],w*.76,big?ivory:bark[v],6,1);
    if(g.detail>1)g.ball(x,-76,-4,w+2,w+1,w,bark[v],7,5);
  }
  g.hose([[-s*r*.52,-44,-7],[-s*r,-57,-19],[-s*r*1.28,-90,-39],[-s*r,-103,-63]],
    [18,17,12,7],skin[v],7);
  if(runner||big)node(g,v,0,-47,-39,big?21:12);
}
function cranium(g,v){
  const runner=v===1,big=v===2,r=big?99:runner?77:85;
  g.loft([
    [18,0,19,r*.62,59,.69],[64,0,12,r*.85,81],[86,0,0,r*.88,95],
    [113,0,0,r,103],[142,0,5,r*1.06,111],[178,0,10,r*1.03,105],[208,0,16,r*.87,91],
    [227,0,15,r*.68,76],[242,0,11,r*.39,47]
  ],skin[v],g.detail>1?16:10,.92,3.7);
  g.ball(0,57,-85,49,44,22,mouth,12,7);
  for(const s of sides){
    const x=s*(big?42:34);
    g.ball(x,128,-91,29,18,16,soot,10,6,[0,-s*.24,-s*.26]);
    g.ball(x,126,-102,21,11,11,dark,10,6,[0,-s*.24,s*.11]);
    g.ball(x,126,-112,10,6.2,5.4,light[v],8,5,[0,-s*.26,s*.14]);
    g.ball(s*(r*.66),96,-76,28,22,26,skin[v],8,5,[0,-s*.36,-s*.35]);
    g.ball(x,143,-90,37,15,21,runner?bark[v]:skin[v],10,6,[0,-s*.27,s*.24]);
    if(g.detail){
      g.ball(x,126,-117,2.3,3.5,1.9,dark,6,4);
      g.hose([[s*16,125,-111],[s*31,132,-114],[s*43,133,-111],[s*57,137,-95]],3.9,soot,6);
      g.hose([[s*12,122,-112],[s*31,119,-112],[s*46,119,-100],[s*59,123,-92]],3,skin[v],6);
      g.hose([[s*19,106,-110],[s*37,94,-102],[s*49,75,-93],[s*49,47,-82]],4.3,soot,6);
      g.hose([[s*72,127,-66],[s*72,111,-73],[s*57,99,-93],[s*59,77,-88]],2.1,bark[v],5);
      g.ball(s*46,72,-86,13,17,14,sore[v],7,5);
      g.ball(s*r,107,-4,13,28,16,skin[v],8,5,[.27,0,s*.1]);
      g.hose([[s*r,127,-3],[s*(r+7),113,-11],[s*(r+2),94,-4]],4.8,bark[v],5);
      g.hose([[s*62,118,-88],[s*64,103,-81],[s*52,82,-91],[s*57,57,-77]],4.7,bark[v],5);
      g.ball(s*12,93,-107,12,10,8,soot,7,4);
      g.ball(s*8,91,-115,5,4,3,dark,6,4);
    }
  }
  g.loft([[88,0,-99,13,17],[101,0,-101,21,22],[115,0,-94,14,17],[142,0,-91,10,15]],skin[v],8,.79);
  g.ball(0,74,-92,49,12,22,bark[v],10,5);
  if(g.detail)for(let j=-4;j<=4;j++){
    const x=j*10,y=76-Math.abs(j)*.74,z=-112+Math.abs(j)**1.44*1.52;
    g.tube([x,y,z],[x*1.04,y-13-(Math.abs(j)===3?9:j%2?4:0),z-2],5.57,ivory,5,runner?1.1:2.8);
  }
  if(v===0){
    g.under([0,193,12],[.11,.07,.22],h=>{
      h.loft([[-19,0,6,102,124],[-9,0,4,107,128],[19,0,0,94,111],[42,0,3,69,93],[56,0,4,52,64]],cloths[v],12,.85);
      h.ball(0,-17,-55,107,10,95,cloths[v],14,5,[-.1,0,0]);
      h.box(0,38,0,61,38,136,cloths[v],g.detail?7:0);
      if(g.detail){
        h.box(0,1,-123,65,23,11,web,3);
        h.label(0,2,-129,53,13,20,yellow,front);
        h.loft([[-24,0,0,108,127],[-18,0,2,109,127],[-11,0,0,107,124]],web,14,.89);
        h.box(0,46,-13,57,26,134,cloths[v],7);
        for(const s of sides){
          h.hose([[s*39,29,-96],[s*47,49,-37],[s*44,43,43],[s*36,25,91]],5.5,web,6);
          h.box(s*97,8,6,17,33,66,web,5);
          h.box(s*105,9,6,13,17,45,rust,2);
        }
      }
    });
    node(g,v,-68,165,-54,29);
    if(g.detail){node(g,v,-78,128,-56,17);node(g,v,-69,139,-78,10);}
  }else if(runner){
    for(let i=0;i<5;i++){
      const z=-56+i*34;
      horn(g,v,[0,208,z],[0,237+(4-i)*7,z+88],19);
    }
    for(const s of sides){
      g.hose([[s*32,156,-95],[s*48,189,-69],[s*49,218,13],[s*29,194,94]],[12,18,17,11],bark[v],7);
      node(g,v,s*61,170,-49,15);
    }
  }else{
    g.loft([[134,0,2,102,109],[145,0,0,111,122],[192,0,9,110,117],[231,0,13,85,102],[248,0,4,44,59]],
      bark[v],12,.77,6);
    for(const s of sides){
      horn(g,v,[s*72,182,17],[s*147,284,61],40);
      node(g,v,s*78,181,-63,22);
      horn(g,v,[s*64,94,-71],[s*101,67,-133],17);
    }
  }
}
function mandible(g,v){
  const big=v===2;
  g.hose([[-57,23,9],[-52,-19,-13],[-32,-39,-36],[0,-43,-46],[32,-39,-36],[52,-19,-13],[57,23,9]],
    big?[21,25,25,29,25,25,21]:[14,17,18,19,18,17,14],big?bark[v]:skin[v],g.detail?9:6);
  g.ball(0,-22,-29,46,16,30,mouth,9,5);
  if(g.detail)for(let i=-3;i<=3;i++){
    const x=i*11,z=-57+Math.abs(i)*5;
    g.tube([x,-31,z],[x,-17+(Math.abs(i)===3?11:0),z-4],6,ivory,5,2.1);
  }
  if(big)for(const s of sides)g.tube([s*46,-27,-33],[s*52,19,-66],12,ivory,7,1.6);
}

const cache=[];
export function infectedPattern(type,detail){
  const key=type*4+detail;
  if(cache[key])return cache[key];
  const t=new Tailor(detail<2,detail===3?1:0);
  t.mesh.detail=detail;
  t.part('hip',null,[0,990,0],g=>pelvis(g,type));
  for(const s of sides){
    const tag=s<0?'L':'R';
    t.part('leg'+tag,'hip',[s*104,990,0],g=>thigh(g,type,s));
    t.part('shin'+tag,'leg'+tag,[s*104,545,0],g=>shank(g,type,s));
    t.part('boot'+tag,'shin'+tag,[s*104,112,0],g=>foot(g,type,s));
  }
  const bodyJoint=t.nodes.length;
  t.part('body','hip',[0,1030,0],g=>spine(g,type));
  t.part('head','body',[0,1520,-56],g=>cranium(g,type));
  t.part('jaw','head',[0,1585,-115],g=>mandible(g,type));
  for(const s of sides){
    const tag=s<0?'L':'R',x=s*[185,172,228][type];
    t.part('upper'+tag,'body',[x,1440,0],g=>shoulder(g,type,s,bodyJoint));
    t.part('lower'+tag,'upper'+tag,[x,1132,0],g=>forearm(g,type,s));
    t.part('hand'+tag,'lower'+tag,[x,1132-[298,361,323][type],0],g=>claw(g,type,s));
  }
  const result=t.complete();
  result.geometry.name=['Shambler','Runner','Colossus'][type]+' LOD '+detail;
  return cache[key]=result;
}
