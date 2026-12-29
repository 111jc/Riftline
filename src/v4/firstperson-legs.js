// A camera-safe lower body, with the same rest positions as op-rig's plant,
// prone and vault solvers. Mesh dimensions are in millimetres. Front is -Z.
// Parts which could block the first-person camera are intentionally absent.
import {EventDispatcher} from 'three';
import {ramp,surface,tone,rubber,cloth,iron} from '../op-geometry.js';
import {viewGeometry} from './firstperson.js';

const sides=[-1,1];
const rubberEdge=rubber(0x24252a),nylon=cloth(0x2c2d30),dark=iron(0x494c4c),steel=iron(0x858589);
const textile=color=>({...cloth(color),f:12});

function chest(g,k,carrier){
  const relief=tone(carrier,.62),edge=tone(carrier,1.36);
  const rescue=k.id==='OP02'||k.id==='OP10',tactical=k.id==='OP01'||k.id==='V4OP01';
  g.under([0,328,-100],[.141,Math.PI,0],seat=>seat.wrap(414,w=>{
    w.patch(0,0,0,282,152,14,relief);
    w.patch(0,1,6,271,143,7,carrier);
    for(const x of [-117,117]){
      w.patch(x,6,11,29,152,8,edge);
      w.patch(x,-18,16,38,34,7,nylon);
      w.patch(x,-18,20,24,14,3,dark);
      if(g.tier)for(const s of sides)w.seam([[x+10*s,-60,15.42],[x+10*s,77,15.42]],relief,.66,5.5);
    }
    if(k.id==='OP12'){
      const ivory=surface(k.accent,.5,.24);
      w.patch(0,-3,14,68,134,15,ivory);
      w.patch(0,45,18,138,44,12,ivory);
      w.patch(0,15,24,78,8,7,dark);
      w.box(0,47,26,51,38,14,nylon,4.41);
      w.cyl('z',0,47,33,11,5,dark,14);
      w.cyl('z',0,47,35,8,4,surface(0x27233b,.17,.55),14);
      return;
    }
    for(let j=0;j<3;j++){
      const y=-46+j*46;
      w.patch(0,y,11,198,31,4,relief);
      w.patch(0,y,14,198,25,3,edge);
      for(let i=-2;i<=2;i++){
        w.patch(i*38,y,15,3.7,26,2.1,relief);
        if(g.tier>1)w.seam([[i*38,y-11,16.2],[i*38,y+11,16.2]],carrier,.46,4);
      }
      if(g.tier)w.seam([[-98,y-8,15.8],[98,y-8,15.8]],tone(edge,1.22),.55,5.9);
    }
    if(rescue){
      const red=k.id==='OP02';
      w.box(0,19,19,78,71,8,red?cloth(0x99403a):nylon,4.1);
      for(const a of [-Math.PI/3,0,Math.PI/3])w.box(0,19,24,11,48,2.1,cloth(0xdcdcd4),.5,[0,0,a]);
      if(!red)for(const x of [62,89]){
        w.cyl('y',x,-3,24,13,104,cloth(0xc65b2b),11);
        for(const y of [-36,24])w.cyl('y',x,y,24,13.7,12,nylon,11);
      }
    }else if(k.id==='OP07'){
      w.patch(0,0,21,18,146,7,rubberEdge);
      for(let j=0;j<18;j++)w.patch(0,-66+j*7.6,25,10,2.6,1.8,dark);
      w.box(0,-41,27,13,23,6,cloth(0xd4652e),2);
    }else if(k.id==='OP08'){
      w.patch(57,4,18,59,132,7,nylon);
      w.patch(66,0,23,17,124,4,steel);
      for(let i=0;i<14;i++)w.patch(60,-51+i*8,25.3,i%3?5:11,1.17,1,dark);
      w.cyl('y',43,3,23,5,124,cloth(0xc18e43),9);
      w.patch(57,-10,28,61,20,6,carrier);
    }else if(k.id==='OP09'||k.id==='OP11'){
      const leaf=k.id==='OP09',strap=leaf?cloth(0x917c53):cloth(0x553827);
      for(const s of leaf?sides:[-1]){
        const z=s>0?27:19;
        w.box(0,-5,z,39,241,7,strap,2,[0,0,-.814*s]);
        w.box(42*s,34,z+5,53,28,7,dark,2,[0,0,-.814*s]);
        w.box(42*s,34,z+9,36,15,4,strap,1.5,[0,0,-.814*s]);
      }
    }else if(tactical||k.id==='OP04'){
      w.box(0,38,18,83,42,9,nylon,3.7);
      w.label(0,38,23,64,15,39,edge,[0,0,Math.PI]);
    }
  }));
}

function waist(g,k){
  const carrier=cloth(k.ChestRig),belt=cloth(k.Belt),metal=iron(0x686b6c);
  const shirt=cloth(k.id==='OP02'?0xe2dcca:k.Yoke);
  g.loft([[-152,0,5,101,99,.65],[-116,0,5,157,113],[-69,0,6,178,117],
    [-11,0,0,182,119],[37,0,0,180,114]],textile(k.Trousers),18,.82,2.1);
  // Slope the jacket back from the near plane when leaning over the boots.
  g.loft([[0,0,0,175,110],[55,0,0,168,111],[90,0,5,179,111],[155,0,20,178,113],
    [198,0,31,181,115],[274,0,41,190,123],[428,0,55,202,134]],shirt,19,.84,3.1);
  g.loft([[95,0,24,182,123],[129,0,20,192,134],[154,0,24,196,134],
    [277,0,36,203,139],[410,0,54,212,137]],carrier,18,.66);
  g.loft([[0,0,0,182,120,.59],[5,0,0,188,125],[55,0,0,187,125],
    [59,0,0,182,120,.61]],belt,20,.79);
  g.box(0,31,-127,73,46,12,rubberEdge,3.3);
  g.box(0,31,-134,57,37,8,metal,2.7);
  g.box(0,31,-139,39,23,4,belt,1.7);
  if(!k.bracer)chest(g,k,carrier);
  const bags=k.bracer?0:k.id==='OP06'?1:['OP02','OP04','OP12'].includes(k.id)?2:3;
  for(let i=0;i<bags;i++){
    const x=(i-(bags-1)*.5)*(bags===2?104:79),rescue=k.id==='OP02'||k.id==='OP10';
    const cover=k.id==='OP03'?cloth(0x926042):k.id==='OP09'?cloth(0x918058):carrier;
    g.box(x,184,-126,bags===2?91:74,134,59,cover,9,[-.14,0,0]);
    g.box(x,218,-150,bags===2?94:76,64,27,tone(cover,.86),6,[-.14,0,0]);
    g.box(x,178,-161,19,61,9,belt,2.75,[-.14,0,0]);
    g.box(x,169,-167,25,20,7,dark,2.4);
    g.box(x,169,-172,13,9,3,belt,1.47);
    if(k.id==='OP04'||k.id==='OP12'){
      const tab=cloth(k.id==='OP12'?0x976dad:0xb2c945);
      g.box(x,152,-177,14,23,5,tab,1.3);
    }
    g.hose([[x-16,242,-138],[x-13,263,-138],[x,267,-138],[x+13,263,-138],[x+16,242,-138]],
      3.15,rescue?cloth(0xd7582f):tone(cover,1.34),6);
    if(g.tier)g.seam([[x-30,198,-166],[x+30,198,-166]],tone(cover,1.55),.64,4.7);
  }
  if(k.bracer)for(let i=0;i<3;i++){
    const y=145+i*78;
    g.box(0,y,-119+i*4,236+14*i,98,41,surface(k.bracer,.63,.18),12,[-.087,0,0]);
    g.box(0,y-42,-142+i*4,202+i*12,4.1,4.1,nylon,1.1);
  }
  for(const s of sides){
    g.box(s*129,29,-103,82,85,49,carrier,7,[0,-s*.51,0]);
    g.box(s*137,43,-121,84,51,31,tone(carrier,.9),5,[0,-s*.51,0]);
    g.box(s*145,26,-136,22,20,6,nylon,1.5,[0,-s*.51,0]);
    g.box(s*171,16,32,63,109,75,belt,8);
    g.box(s*161,179,-74,52,165,122,carrier,7,[.087,-s*.37,0]);
    g.box(s*175,195,-99,42,92,88,nylon,6,[.074,-s*.37,0]);
    if(k.id==='OP02'&&s>0)g.ring(177,-19,-132,19,3.9,iron(0x2979ac),24,7,[.18,.7,0]);
  }
}

function strap(g,h,rx,rz){
  g.loft([[h-14,0,1,rx-3,rz-3,.65],[h-12,0,1,rx,rz],[h+12,0,1,rx+.84,rz+1],
    [h+14,0,1,rx-2,rz-3,.71]],nylon,18,.91);
  g.box(0,h,-rz,34,20,9,rubberEdge,2.2);
  g.box(0,h,-rz-5,24,13,4,dark,1.4);
}

function pocket(g,k,s){
  const holster=(k.holster||k.id==='OP11')&&s>0,tool=k.id==='OP08'&&s<0;
  const medic=k.id==='OP10'&&s<0,water=k.id==='OP07'&&s>0;
  const utility=holster||tool||medic||water;
  const material=medic?cloth(0xc95821):holster?rubberEdge:cloth(k.Pockets);
  if(k.id==='OP11'&&!holster)return;
  if(utility||k.bracer){
    strap(g,-157,101,118);strap(g,-288,91,104);
  }
  if(k.bracer){
    const m=surface(k.bracer,.58,.28),rim=tone(m,1.37);
    g.under([s*75,-226,-74],[-.087,-s*.59,0],w=>{
      w.box(0,0,0,134,198,35,nylon,11);
      w.box(0,0,-13,127,192,26,m,10);
      for(const y of [-46,-5,37]){
        w.box(0,y,-27,85,9,4,tone(m,.43),1.84);
        w.box(0,y-5.3,-27,83,2.37,4,rim,.85);
      }
    });
    return;
  }
  if(k.id==='OP12'){
    // Hem follows its own thigh, the top is sewn into the belt. The leaves
    // can separate on a step without a rigid board across both legs.
    const joint=g.joint,indigo=cloth(k.Yoke),welt=cloth(0x96799d);
    g.skinRegion('v4Coat'+(s<0?'L':'R'),(x,y)=>[joint,0,ramp(.889,.997,y)],p=>{
      p.under([s*6,-114,-114],[.109,Math.PI-s*.091,s*.085],m=>m.wrap(148,l=>{
        l.patch(0,0,-3.5,191,244,11,tone(indigo,.61));
        l.patch(0,0,2,186,239,6,indigo);
        for(const side of sides){
          l.patch(side*89,0,5.3,3.3,236,2,welt);
          if(g.tier)l.seam([[side*84,-116,5.5],[side*84,113,5.5]],tone(indigo,1.67),.48,4);
        }
        l.patch(0,-116,5.45,181,3.32,2,welt);
        l.patch(s*21,0,5.1,2.2,222,1.35,tone(indigo,.63));
      }));
    });
  }
  if(k.id==='OP09'&&s>0){
    for(let i=0;i<5;i++)g.ring(s*(98+i*4),-113,-6,57-i*1.3,5.4,cloth(0x586235),24,6,[0,1.25,.4]);
    g.box(115,-73,-38,32,31,64,cloth(0x927957),4);
  }
  if(holster){
    // The active sidearm is in the player's hands, so the carrier is empty.
    g.under([105,-222,-24],[-.12,-.24,.03],w=>{
      w.box(0,0,0,49,167,113,material,9);
      w.box(14,0,-14,38,137,83,dark,6);
      w.box(0,85,0,47,10,107,dark,4);
      w.box(0,91,0,29,3,84,surface(0x0e1013,.84,.05),1);
      for(let i=0;i<4;i++)w.box(34,-39+i*24,-17,5,8,57,material,1.8);
      for(const y of [-62,58])w.cyl('z',0,y,-57,4,5,steel,8);
    });
    return;
  }
  if(k.id==='OP12'||k.id==='OP07'&&!water||k.id==='OP10'&&!medic)return;
  const x=s*(utility?89:78),z=utility?-35:-4;
  g.under([x,-210,z],[.057,-s*.278,0],p=>{
    p.box(0,0,0,64,155,133,material,10);
    p.box(0,47,0,73,67,137,tone(material,.86),7);
    p.box(0,17,-69,28,35,7,nylon,2);
    p.box(0,13,-74,26,14,6,dark,1.9);
    p.box(0,13,-77.5,13,7,3.7,rubberEdge,.9);
    if(medic){
      p.box(0,-31,-67,58,21,5,surface(0xcecbbe,.48,.29),1.94);
      for(const d of sides){
        p.ring(11*d,106,-32,10.4,3.2,cloth(0xf27032),17,5);
        p.tube([10*d,96,-32],[-6*d,57,-28],2.72,steel,7);
      }
    }else if(tool){
      p.box(-6,89,-28,15,86,13,steel,3);
      p.box(-6,117,-28,31,28,23,dark,4);
      p.box(-6,119,-40,15,14,3,steel,1.4);
      for(const d of sides)p.tube([12,58,d*11+24],[11,122,d*15+24],6,rubber(0xbd4531),8);
    }
    if(p.tier)for(const d of sides)p.seam([[d*21,-68,-68],[d*21,8,-68]],tone(material,1.66),.56,5);
  });
}

function pants(g,k,s){
  const denim=k.id==='OP11',snow=!!k.gaiter,tight=k.id==='OP07'||denim;
  const joint=g.joint,mid=joint+3;
  const rows=[[-839,0,4,51,58,.57],[-822,0,4,58,61],[-806,0,3,61,65],[-791,0,3,55,61,.67],
    [-776,0,2,58,67],[-754,0,1,56,64,.8],[-737,0,3,64,68],[-714,0,2,58,67,.74],
    [-697,0,5,63,72],[-663,0,7,65,72],[-624,0,11,71,77],[-580,0,9,74,81],
    [-551,0,7,69,76,.73],[-535,0,6,75,78],[-512,0,4,68,73,.76],[-489,0,2,73,77],
    [-463,0,1,72,76],[-445,0,2,73,81],[-425,0,1,76,83],[-400,s*2,1,74,84,.76],
    [-382,s*2,4,78,91],[-365,s*2,2,75,86,.76],[-338,s*2,5,80,93],[-289,s*3,5,83,99],
    [-237,0,3,86,101,.82],[-153,0,0,93,113],[-74,0,-3,98,122],[-18,-s*3,2,101,124,.89],
    [32,-s*4,3,83,103,.58]];
  const skinny=k.sex==='女'?.944:tight?.955:1;
  g.skinRegion('v4Trousers'+(s<0?'L':'R'),(x,y)=>{
    if(y>.91)return [joint,0,ramp(.91,1.025,y)*.92];
    if(y<.545)return [joint+1,mid,ramp(.45,.545,y)];
    return [mid,joint,ramp(.545,.653,y)];
  },m=>m.loft(rows.map(([y,x,z,rx,rz,oc])=>[y,x,z,rx*skinny,rz*skinny,oc]),
    textile(k.Trousers),20,.93,tight?1.83:snow?2.59:3.28));
  pocket(g,k,s);
  if(!denim&&!k.bracer&&k.id!=='OP03')strap(g,-345,85,96);
}

function kneepad(g,k,s){
  if(k.id==='OP11')return;
  const soft=['OP02','OP03','OP04','OP06','OP07','OP09'].includes(k.id);
  const m=soft?cloth(k.Kneepads):surface(k.Kneepads,.61,.18);
  const edge=tone(m,.59),welt=tone(m,1.42);
  g.loft([[-111,0,-58,37,24,.63],[-88,0,-63,51,28],[-46,0,-66,63,33],
    [-10,0,-69,69,36],[27,0,-64,66,36],[53,0,-57,51,31],[63,0,-48,37,22]],edge,15,.68);
  if(soft){
    g.loft([[-95,0,-72,36,18,.7],[-76,0,-75,51,22],[-17,0,-84,62,24],
      [23,0,-78,60,27],[49,0,-73,44,18]],m,14,.8,1.54);
    for(const d of sides){
      const line=[[29*d,44,-87],[50*d,23,-93],[57*d,-20,-95],[44*d,-65,-91],[27*d,-87,-87]];
      g.hose(line,1.85,edge,5);
      if(g.tier)g.seam(line,welt,.59,5.1);
    }
  }else{
    const heavy=!!k.bracer,w=heavy?126:108,h=heavy?139:111;
    g.under([0,-16,-93],[.015,Math.PI-s*.037,0],p=>p.wrap(121,worn=>{
      worn.patch(0,0,2,w,h,20,m);
      worn.patch(0,0,11,w-16,h-21,8,tone(m,1.11));
      for(const d of sides)for(const e of sides)worn.cyl('z',d*(w*.5-14),e*(h*.5-16),15,3.8,5,dark,9);
      if(k.id==='OP12'||heavy)for(const x of sides)worn.patch(x*32,0,16,5,41,3,edge);
    }));
  }
}

function shin(g,k,s){
  if(k.id!=='OP11'&&k.id!=='OP03'){
    g.loft([[-140,0,8,74,82,.59],[-134,0,8,79,86],[-111,0,8,77,84],[-104,0,8,71,79,.72]],
      nylon,17,.89);
  }
  if(k.gaiter){
    const m=cloth(k.gaiter),strap=tone(m,.58);
    g.loft([[-382,0,0,55,66,.61],[-373,0,-3,65,73],[-358,0,-2,67,72],
      [-342,0,1,61,66,.69],[-326,0,0,65,73],[-302,0,3,69,72],[-277,0,4,66,75,.81],
      [-254,0,4,72,77],[-225,0,4,73,79],[-213,0,4,71,75,.66]],m,18,.91,2.51);
    g.loft([[-236,0,3,73,81],[-230,0,3,76,83],[-213,0,3,76,81],[-210,0,4,70,79]],strap,17,.94);
    g.box(12,-224,-81,26,16,6,dark,1.46);
  }
  if(k.bracer){
    const m=surface(k.bracer,.54,.33);
    g.under([s*5,-208,-88],[.091,-s*.107,0],w=>{
      w.box(0,0,0,127,219,31,m,10);
      for(const d of sides)w.box(36*d,-1,-17,10,143,8,tone(m,.48),3.2);
      w.box(0,92,-16,72,5,5,tone(m,1.37),1.34);
    });
  }
}

function boot(g,k,s){
  const joint=g.joint;
  const face=cloth(k.Boots),edge=tone(face,.63),stitch=tone(face,1.97);
  const light=['OP04','OP10','OP11','OP12'].includes(k.id);
  const sole=rubber(k.id==='OP08'?0xb88541:light?0xc5b7a2:0x282829);
  const cap=rubber(k.id==='OP12'?0xc2b9ac:k.id==='OP08'?0x302e2a:k.id==='OP02'||k.id==='OP10'?0x383c41:k.Boots);
  const laces=cloth(k.lace||0x82776b);
  // The same toe weighting applies to the sole, upper, reinforcement,
  // eyelets and laces. Nothing is attached to the view camera itself.
  g.skinRegion('v4Boot'+(s<0?'L':'R'),(x,y,z)=>[joint,joint+2,ramp(-.092,-.166,z)],q=>{
    q.loft([[-111,0,-53,51,131,.48],[-106,s*2,-53,57,138,.87],[-91,s*3,-54,59,140],
      [-82,s*3,-54,57,138],[-79,s*4,-53,54,134,.77]],sole,23,.68);
    q.loft([[-85,s*4,-54,56,135,.6],[-78,s*4,-54,58,137],[-59,s*4,-55,56,134],
      [-44,s*3,-48,55,124],[-31,s*2,-33,53,111],[-17,s,-18,52,90],
      [3,0,-7,52,75],[32,0,3,54,66,.84],[66,0,4,55,66],[84,0,5,57,67],
      [113,0,5,61,69,.65],[123,0,4,51,60,.48]],face,22,.81,1.25);
    q.loft([[-79,s*3,-130,56,64,.68],[-67,s*4,-132,57,65],[-53,s*3,-132,55,62],
      [-42,s*3,-126,51,58],[-36,s*2,-119,44,45],[-34,s*3,-107,37,38]],cap,19,.74);
    q.loft([[51,0,4,57,66,.66],[58,0,5,59,68],[82,0,5,60,69],[90,0,6,57,65,.57]],edge,19,.95);

    const rows=[[-34,-145],[-27,-129],[-18,-109],[-5,-90],[9,-76],[23,-68],[39,-65],[54,-65],[70,-65]];
    const path=rows.map(([y,z])=>[0,y,z+14]);
    q.hose(path,19,edge,10);
    for(const side of sides){
      const instep=rows.map(([y,z])=>[side*27,y,z+8]);
      q.hose(instep,5,tone(face,.79),7);
      for(let i=0;i<rows.length;i++){
        const [x,y,z]=instep[i];
        q.cyl('z',x,y,z-2,4.21,6.3,iron(k.id==='OP03'?0xc3aa81:0x6a6763),8);
        if(!i)continue;
        const [a,b]=rows[i-1],lift=side>0?9:6;
        q.hose([[x,y,z-5],[0,(a+y)/2,(z-8+b)/2-lift],[-x,a,b+3]],2.26,laces,6);
      }
      if(q.tier){
        q.seam([[side*47,-56,-166],[side*33,-42,-172],[0,-40,-174]],stitch,.84,5.8);
        for(let i=0;i<8;i++)q.box(side*54,-100,-137+25*i,11,14,15,sole,1.34);
      }
    }
    q.box(0,65,-65,33,13,5,edge,2);
    q.hose([[-16,62,-69],[-8,61,-80],[0,58,-76],[8,61,-80],[16,62,-69]],2.74,laces,7);
  });
}

export function legwear(k,tailor){
  const owner=new EventDispatcher();
  const get=viewGeometry(owner,'legs/'+k.id,tier=>{
    const t=tailor(tier);
    t.part('hip',null,[0,990,0],g=>waist(g,k));
    for(const s of sides){
      const id=s<0?'L':'R';
      t.part('leg'+id,'hip',[s*104,990,0],g=>pants(g,k,s));
      t.part('shin'+id,'leg'+id,[s*104,545,0],g=>shin(g,k,s));
      t.part('boot'+id,'shin'+id,[s*104,112,0],g=>boot(g,k,s));
      t.part('knee'+id,'leg'+id,[s*104,545,0],g=>kneepad(g,k,s));
      t.part('toe'+id,'boot'+id,[s*104,54,-112],()=>{});
    }
    const spec=t.complete();
    spec.geometry.name=k.id+' | first-person lower body';
    spec.geometry.userData.kit=k.id;
    return spec;
  });
  return {get,release:()=>owner.dispatchEvent({type:'dispose'})};
}

export function settleLegwear(bones,prone=0){
  for(const id of ['L','R']){
    const knee=bones['knee'+id],shin=bones['shin'+id],boot=bones['boot'+id];
    knee.quaternion.identity().slerp(shin.quaternion,.5);
    const pitch=bones.hip.rotation.x+bones['leg'+id].rotation.x+shin.rotation.x+boot.rotation.x;
    // The toe points almost straight into the ground in prone. Reserve the
    // larger toe break for an airborne boot rather than lifting a loaded toe.
    bones['toe'+id].rotation.x=Math.min(.26-.244*prone,Math.max(0,-pitch*.77));
  }
}
